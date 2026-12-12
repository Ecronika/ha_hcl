from __future__ import annotations

import logging
from collections.abc import Iterable, Mapping
from datetime import date, datetime, time
from typing import Any, NotRequired, TypedDict, List
from homeassistant.util import dt as dt_util
from homeassistant.core import HomeAssistant
from homeassistant.helpers.sun import get_astral_event_date
import astral.sun

from ..const import (
    CONF_CURVE_CONFIG,
    CONF_SLEEP_TIME,
    CONF_WAKE_TIME,
    DEFAULT_MIN_BRIGHTNESS, 
    DEFAULT_MAX_BRIGHTNESS,
    DEFAULT_WAKE_TIME,
    DEFAULT_SLEEP_TIME,
    MIN_ACTIVE_SPAN_MINUTES,
    MIN_NIGHT_MINUTES,
    anchor_time,
)
from .daylight_estimator import get_astral_observer

_LOGGER = logging.getLogger(__name__)

MINUTES_PER_DAY = 1440
SUN_EVENTS = (
    "sunrise", "sunset", "dawn", "dusk", "noon", "midnight",
    "nautical_dawn", "nautical_dusk", "astronomical_dawn", "astronomical_dusk",
)
# dawn and dusk are civil twilight (6 degrees, as in Home Assistant); the others
# use the depression of the sun below the horizon of their kind.
TWILIGHT_DEPRESSIONS = {"nautical": 12, "astronomical": 18}
# Which point gives way when a sun-anchored point crosses a fixed point:
# "sun" ignores the fixed point, "fixed" ignores the anchored point.
CONFLICT_CHOICES = ("sun", "fixed")
DEFAULT_CONFLICTS = {"morning": "sun", "evening": "sun"}

class HCLPoint(TypedDict):
    """Control point for HCL curve."""
    t: int # Minutes from midnight (0..1439)
    b: int # Brightness (0..100)
    k: int # Kelvin (2000..7000)
    sun_event: NotRequired[str]
    offset: NotRequired[int] # Minutes before/after the sun event

class CurveConfig(TypedDict):
    """Curve saved in the card (option curve_config). Version 4 adds solar
    anchors; version 3 stores the wake and sleep time it was drawn for (RM-E05);
    version 2 has none and counts as drawn for the current times."""
    points: List[HCLPoint]
    version: int
    wake_time: NotRequired[str]
    sleep_time: NotRequired[str]
    conflicts: NotRequired[dict[str, str]]


def normalize_conflicts(conflicts: Mapping[str, Any] | None) -> dict[str, str]:
    """Conflict preferences with defaults for missing or unknown values."""
    conflicts = conflicts or {}
    return {
        key: conflicts.get(key) if conflicts.get(key) in CONFLICT_CHOICES else default
        for key, default in DEFAULT_CONFLICTS.items()
    }


def saved_conflicts(options: Mapping[str, Any]) -> dict[str, str]:
    """Conflict preferences stored with the saved curve."""
    return normalize_conflicts((options.get(CONF_CURVE_CONFIG) or {}).get("conflicts"))


def sun_times_on(hass: HomeAssistant, day: date) -> dict[str, int | None]:
    """Solar times of a day in HA's local time zone (minutes; None when the
    event does not occur, e.g. polar day or night)."""
    times: dict[str, int | None] = {}
    for event in SUN_EVENTS:
        instant = _sun_event_instant(hass, event, day)
        local = dt_util.as_local(instant) if instant is not None else None
        times[event] = local.hour * 60 + local.minute if local is not None else None
    return times


def _sun_event_instant(hass: HomeAssistant, event: str, day: date) -> datetime | None:
    kind, _, base = event.partition("_")
    if kind not in TWILIGHT_DEPRESSIONS:
        return get_astral_event_date(hass, event, day)
    try:
        return getattr(astral.sun, base)(get_astral_observer(hass), day, depression=TWILIGHT_DEPRESSIONS[kind])
    except ValueError:  # the sun does not get that low, e.g. summer nights
        return None


def resolve_curve(
    points: List[HCLPoint], times: Mapping[str, int | None], conflicts: Mapping[str, Any] | None = None
) -> tuple[List[HCLPoint], dict[int, int]]:
    """Today's time of every point (same order as points) and the points
    ignored today: {index: index of the point that crossed it}.

    The stored t of a point is its reference time: the time the anchor had
    when the curve was drawn. A point whose anchor moved past another point
    (or onto it) relative to that reference order crosses it; one of the two
    is ignored until the anchor moves back. Between a fixed and an anchored
    point the preference of the fixed point's half of the day decides (morning
    before 12:00, else evening); of two anchored points (rare, e.g. offsets
    that overlap) the later one in the reference order gives way. The card
    mirrors this (hclIgnored).
    """
    conflicts = normalize_conflicts(conflicts)
    resolved: List[HCLPoint] = []
    shifts: List[int] = []
    anchored: List[bool] = []
    for p in points:
        point: HCLPoint = {**p}
        minute = times.get(p["sun_event"]) if p.get("sun_event") else None
        if minute is not None:
            point["t"] = (minute + p.get("offset", 0)) % MINUTES_PER_DAY
        resolved.append(point)
        shifts.append((point["t"] - p["t"] + 720) % MINUTES_PER_DAY - 720)
        anchored.append(minute is not None)
    ignored: dict[int, int] = {}
    order = sorted(range(len(points)), key=lambda i: points[i]["t"])
    for a, i in enumerate(order):
        for j in order[a + 1:]:
            if i in ignored or j in ignored or not (anchored[i] or anchored[j]):
                continue
            gap = (points[j]["t"] - points[i]["t"]) % MINUTES_PER_DAY + shifts[j] - shifts[i]
            if 0 < gap < MINUTES_PER_DAY:
                continue
            if anchored[i] and anchored[j]:
                loser = j
            else:
                fixed = j if anchored[i] else i
                half = "morning" if points[fixed]["t"] < 720 else "evening"
                loser = fixed if conflicts[half] == "sun" else (i if fixed == j else j)
            ignored[loser] = j if loser == i else i
    return resolved, ignored


def normalize_points(points: Iterable[Mapping[str, Any]]) -> List[HCLPoint]:
    """Control points as the curve uses them: 24:00 (t=1440) is the same
    moment as 00:00 and becomes t=0; if both are given, the 00:00 point wins
    (the value the lights got at midnight before 0.7.0, RM-B41). Sorted, each
    time once (the first point of a time wins)."""
    points = list(points)
    normalized = []
    has_midnight = any(int(p['t']) % MINUTES_PER_DAY == 0 and int(p['t']) != MINUTES_PER_DAY for p in points)
    for p in points:
        t = int(p['t'])
        if t == MINUTES_PER_DAY:
            if has_midnight:
                _LOGGER.warning(
                    "Curve has points at 00:00 and 24:00 (the same moment); using the 00:00 point"
                )
                continue
            t = 0
        point: HCLPoint = {"t": t, "k": p['k'], "b": p['b']}
        if "sun_event" in p:
            point["sun_event"] = p["sun_event"]
            point["offset"] = p.get("offset", 0)
        normalized.append(point)

    unique_points = []
    seen = set()
    for p in sorted(normalized, key=lambda p: p['t']):
        if p['t'] not in seen:
            unique_points.append(p)
            seen.add(p['t'])
    return unique_points


class HCLCalculator:
    """Calculator for HCL values using Free-hand Interpolation."""

    def __init__(self, hass: HomeAssistant | None = None):
        """Initialize with default curve."""
        self.active_curve: List[HCLPoint] = []
        # True while the lights follow unsaved points (preview/apply from the card)
        self.preview_active = False
        self._hass = hass
        self._sun_key = None
        self._sun_times: dict[str, int | None] = {}
        self._resolution_warning = None
        self.conflicts = dict(DEFAULT_CONFLICTS)
        # Boot with default config
        self.generate_curve(DEFAULT_WAKE_TIME, DEFAULT_SLEEP_TIME)

    def sun_event_times(self, now: datetime) -> dict[str, int | None]:
        """Today's solar times in HA's local time zone, cached per location/day."""
        if self._hass is None:
            return {}
        config = self._hass.config
        key = (now.date(), config.latitude, config.longitude, config.elevation, config.time_zone)
        if key != self._sun_key:
            self._sun_times = sun_times_on(self._hass, now.date())
            self._sun_key = key
        return dict(self._sun_times)

    def resolve(self, now: datetime) -> tuple[List[HCLPoint], dict[int, int]]:
        """Today's times of the active curve and the points ignored today
        (see resolve_curve); unavailable events keep their stored time."""
        if not any("sun_event" in p for p in self.active_curve):
            return self.active_curve, {}
        times = self.sun_event_times(now)
        resolved, ignored = resolve_curve(self.active_curve, times, self.conflicts)
        missing = sorted({p["sun_event"] for p in self.active_curve if p.get("sun_event") and times.get(p["sun_event"]) is None})
        crossed = sorted(self.active_curve[i]["t"] for i in ignored)
        warning = (now.date(), tuple(missing), tuple(crossed))
        if warning != self._resolution_warning and (missing or crossed):
            _LOGGER.info(
                "Solar curve: unavailable events %s use their stored times; "
                "points %s are crossed by a sun anchor and ignored today",
                missing, crossed,
            )
        self._resolution_warning = warning
        return resolved, ignored

    def resolved_points(self, now: datetime) -> List[HCLPoint]:
        """The points that apply today: solar anchors resolved, ignored points
        left out, sorted by today's time."""
        resolved, ignored = self.resolve(now)
        if not ignored and resolved is self.active_curve:
            return self.active_curve
        return normalize_points(p for i, p in enumerate(resolved) if i not in ignored)

    def calculate_curve_from_points(
        self, points: List[HCLPoint], conflicts: Mapping[str, Any] | None = None
    ):
        """Set the control points of the active curve.

        The curve is cyclic over one day. 24:00 (t=1440) is the same moment as
        00:00 and is stored as t=0; if both are given, the 00:00 point wins
        (the value the lights got at midnight before 0.7.0). Points are sorted
        and each time is kept once. get_hcl_values() interpolates them with
        PCHIP at runtime (same algorithm as the dashboard card).
        """
        if not points:
             _LOGGER.error("No points provided for curve calculation!")
             return

        self.active_curve = normalize_points(points)
        self.conflicts = normalize_conflicts(conflicts)
        _LOGGER.debug("Calculated HCL Curve with %d control points", len(self.active_curve))

    def generate_curve(self, wake_str: str, sleep_str: str):
        """Set the default curve for the wake and sleep time (RM-R06/R07)."""
        self.calculate_curve_from_points(default_points(wake_str, sleep_str))

    def get_hcl_values(
        self, now, min_brightness: int, max_brightness: int
    ) -> tuple[int, int]:
        """Calculate target Brightness and Color Temp using PCHIP Interpolation (Monotone).
        
        Args:
            now: datetime object
            min_brightness: User configured minimum brightness (0-100)
            max_brightness: User configured maximum brightness (0-100)
            
        Returns:
            tuple(brightness, kelvin)
        """
        # Defensive Input Validation & Coercion
        try:
            min_brightness = int(float(min_brightness)) if min_brightness is not None else DEFAULT_MIN_BRIGHTNESS
            max_brightness = int(float(max_brightness)) if max_brightness is not None else DEFAULT_MAX_BRIGHTNESS
        except (ValueError, TypeError):
             _LOGGER.error("Invalid config types for brightness. Using defaults.")
             min_brightness = DEFAULT_MIN_BRIGHTNESS
             max_brightness = DEFAULT_MAX_BRIGHTNESS

        min_brightness = max(0, min(100, min_brightness))
        max_brightness = max(0, min(100, max_brightness))

        if min_brightness >= max_brightness:
             _LOGGER.error("Invalid brightness bounds (min=%d >= max=%d), check config! Using defaults.", min_brightness, max_brightness)
             min_brightness = DEFAULT_MIN_BRIGHTNESS
             max_brightness = DEFAULT_MAX_BRIGHTNESS

        current_minutes = now.hour * 60 + now.minute
        points = self.resolved_points(now)
        
        if not points:
            return min_brightness, 2700

        # Guard: Need at least 2 points for PCHIP
        if len(points) < 2:
            # Fallback to single point value or default
            val = points[0]
            # Use clamping logic for result
            b = max(1, min(100, val['b']))
            k = max(2000, min(7000, val['k']))
            
            # Apply user bounds to brightness
            out_b = max(min_brightness, min(max_brightness, b))
            return out_b, k

        # PCHIP requires context of the whole curve or at least neighbors.
        # Since we have relatively few points (e.g. 10-20), we can just PCHIP the whole 24h cycle
        # effectively or find the segment + slopes.
        # For efficient on-the-fly calculation without full pre-calc:
        # PCHIP slope at point i depends on points i-1, i, i+1.
        
        # 1. Find segment
        # Default to last segment (wrapping to start)
        idx = len(points) - 1
        
        # Check normal segments
        for i in range(len(points) - 1):
            if points[i]['t'] <= current_minutes < points[i+1]['t']:
                idx = i
                break
        
        # 2. Extract Neighbors for PCHIP
        # We need p[i-1], p[i], p[i+1], p[i+2] to calculate slopes at p[i] and p[i+1]
        n_points = len(points)
        
        curr_pt = points[idx]
        next_pt = points[(idx + 1) % n_points]
        
        # Calculate Slopes (m0 at curr_pt, m1 at next_pt)
        # Slope depends on left and right neighbors
        prev_pt = points[(idx - 1) % n_points]
        next_next_pt = points[(idx + 2) % n_points]
        
        # Slopes (_pchip_slope handles the wrap-around of the times itself)
        # Slope at Current Point
        mk_curr = self._pchip_slope(
            prev_pt['t'], prev_pt['k'], 
            curr_pt['t'], curr_pt['k'], 
            next_pt['t'], next_pt['k']
        )
        mb_curr = self._pchip_slope(
            prev_pt['t'], prev_pt['b'], 
            curr_pt['t'], curr_pt['b'], 
            next_pt['t'], next_pt['b']
        )

        # Slope at Next Point (idx+1)
        mk_next = self._pchip_slope(
            curr_pt['t'], curr_pt['k'], 
            next_pt['t'], next_pt['k'], 
            next_next_pt['t'], next_next_pt['k']
        )
        mb_next = self._pchip_slope(
            curr_pt['t'], curr_pt['b'], 
            next_pt['t'], next_pt['b'], 
            next_next_pt['t'], next_next_pt['b']
        )

        # 3. Cubic Hermite Interpolation using PCHIP slopes
        # Valid for interval [curr_pt, next_pt]
        
        # Normalized Time t (0..1)
        t0 = curr_pt['t']
        t1 = next_pt['t']
        dt = t1 - t0
        if dt < 0: dt += MINUTES_PER_DAY
        
        if dt == 0: return curr_pt['b'], curr_pt['k'] # Fail safe

        # Current time relative to t0
        dist = current_minutes - t0
        if dist < 0: dist += MINUTES_PER_DAY
        
        t = dist / dt
        
        # Evaluate
        kelvin = self._evaluate_hermite(t, dt, curr_pt['k'], next_pt['k'], mk_curr, mk_next)
        brightness = self._evaluate_hermite(t, dt, curr_pt['b'], next_pt['b'], mb_curr, mb_next)
        
        # 4. Clamp Results
        # Clamping (WYSIWYG)
        
        # User min/max are limits: curve values outside are clipped
        brightness = max(min_brightness, min(max_brightness, brightness))
        
        # Global bounds
        brightness = max(1, min(100, int(round(brightness))))
        kelvin = max(2000, min(7000, int(round(kelvin))))
        
        return brightness, kelvin

    def _pchip_slope(self, t_prev, y_prev, t_curr, y_curr, t_next, y_next):
        """Calculate PCHIP (Piecewise Cubic Hermite Interpolating Polynomial) slope.
        
        Uses weighted harmonic mean to ensure monotonicity (no overshoots).
        
        Args:
            t_prev, t_curr, t_next: Time in minutes (0-1439, wraps at midnight)
            y_prev, y_curr, y_next: Values (Brightness 0-100 or Kelvin 2000-7000)
        
        Returns:
            float: Slope (dy/dt) at t_curr, zero if local extremum detected
            
        Edge Cases:
            - Midnight wrap: 1430 -> 10 is a forward distance of 20 min
            - Gaps longer than 12 h stay positive (the curve is cyclic, the
              neighbours are always the previous/next point in time)
            - Flat segments: Returns 0 if |slope| < 1e-9
        """
        # Forward distances on the 24 h circle (prev -> curr -> next)
        dt_left = (t_curr - t_prev) % MINUTES_PER_DAY
        dt_right = (t_next - t_curr) % MINUTES_PER_DAY
        
        # Secants
        if dt_left == 0 or dt_right == 0: return 0
        
        d_left = (y_curr - y_prev) / dt_left
        d_right = (y_next - y_curr) / dt_right
        
        # PCHIP Logic:
        # If signs differ (peak/valley), slope is 0 to enforce monotonicity
        if d_left * d_right <= 0:
            return 0
            
        # PCHIP Zero-Division Guard (Flat lines)
        if abs(d_left) < 1e-9 or abs(d_right) < 1e-9:
            return 0
        
        # Harmonic Mean for slope (Weighted by interval lengths)
        # w1 = 2*h_rate + h_left
        # w2 = h_right + 2*h_rate
        # This is the standard PCHIP formula for non-uniform grids
        
        w1 = 2 * dt_right + dt_left
        w2 = dt_right + 2 * dt_left
        
        return (w1 + w2) / (w1 / d_left + w2 / d_right)

    def _evaluate_hermite(self, t, h, y0, y1, m0, m1):
        """Evaluate Cubic Hermite Spline at normalized time t."""
        # t: 0..1
        # h: interval length (x1 - x0) - needed because m0/m1 are dy/dx
        # y0, y1: values
        # m0, m1: slopes
        
        t2 = t*t
        t3 = t2*t
        
        h00 = 2*t3 - 3*t2 + 1
        h10 = t3 - 2*t2 + t
        h01 = -2*t3 + 3*t2
        h11 = t3 - t2
        
        # Standard Hermite formula uses derivatives w.r.t t (0..1), so scale slopes by h
        return h00*y0 + h10*h*m0 + h01*y1 + h11*h*m1


# Default curve (RM-R06/R07): (minutes from the anchor, kelvin, brightness %).
# Day: from the wake time - a gentle start, activation within 20 minutes, a
# bright plateau, cooler towards midday (wake + 5 h) ...
_FROM_WAKE = ((0, 3000, 30), (20, 4500, 90), (60, 5000, 100), (300, 6000, 100))
# ... back to 5000 K, from 3 h before the sleep time down to 10 % / 2200 K
_TO_SLEEP = ((-240, 5000, 100), (-180, 5000, 100), (0, 2200, 10))
# Night (sleep to wake time): dim and warm for orientation; the rise starts at
# the wake time, not before
_NIGHT = (2200, 5)
_NIGHT_AFTER_SLEEP = 15
_NIGHT_MIN_MINUTES = 30
# The day needs this span for the points above (wake + 5 h < sleep - 4 h);
# a shorter day (> 6 h, checked by the config flow) gets the reference day
# (07:00-22:00) scaled to its span.
_FULL_DAY_MINUTES = 300 + 240 + 1
_REFERENCE_DAY_MINUTES = 900
_FALLBACK = ("07:00", "22:00")


def _minutes(value: str | None, default: str) -> int:
    parsed = dt_util.parse_time(str(value)) if value else None
    parsed = parsed or dt_util.parse_time(default)
    return parsed.hour * 60 + parsed.minute


def default_points(wake_str: str | None, sleep_str: str | None) -> List[HCLPoint]:
    """Control points of the default curve for a wake and sleep time (RM-R06/R07)."""
    wake = _minutes(wake_str, DEFAULT_WAKE_TIME)
    sleep = _minutes(sleep_str, DEFAULT_SLEEP_TIME)
    span = (sleep - wake) % MINUTES_PER_DAY
    if span <= MIN_ACTIVE_SPAN_MINUTES:  # rejected by the config flow; old or invalid data
        _LOGGER.warning("Wake-sleep span (%d min) too short; using 07:00-22:00", span)
        wake, sleep = _minutes(_FALLBACK[0], DEFAULT_WAKE_TIME), _minutes(_FALLBACK[1], DEFAULT_SLEEP_TIME)
        span = (sleep - wake) % MINUTES_PER_DAY
    day = [(t, k, b) for t, k, b in _FROM_WAKE] + [(span + t, k, b) for t, k, b in _TO_SLEEP]
    if span < _FULL_DAY_MINUTES:
        scale = span / _REFERENCE_DAY_MINUTES
        reference = [(t, k, b) for t, k, b in _FROM_WAKE] + [
            (_REFERENCE_DAY_MINUTES + t, k, b) for t, k, b in _TO_SLEEP
        ]
        day = [(round(t * scale), k, b) for t, k, b in reference]
    night = MINUTES_PER_DAY - span
    if night >= _NIGHT_MIN_MINUTES:
        day += [(span + _NIGHT_AFTER_SLEEP, *_NIGHT), (night + span - 1, *_NIGHT)]
    return [{"t": (wake + t) % MINUTES_PER_DAY, "k": k, "b": b} for t, k, b in day]


def anchor_pair_error(wake: time, sleep: time) -> str | None:
    """Error key of a wake/sleep pair: the day (wake to sleep) must be longer
    than 6 h and the night at least 3 h (RM-O24). Used by the setup and the
    time entities; stored pairs are not checked again."""
    day = ((sleep.hour * 60 + sleep.minute) - (wake.hour * 60 + wake.minute)) % MINUTES_PER_DAY
    if day <= MIN_ACTIVE_SPAN_MINUTES:
        return "active_span_too_short"
    if MINUTES_PER_DAY - day < MIN_NIGHT_MINUTES:
        return "night_too_short"
    return None


def stretch_points(points: Iterable[HCLPoint], w0: int, s0: int, w1: int, s1: int) -> List[HCLPoint]:
    """Normalized reference curve drawn for wake/sleep W0/S0, stretched to
    W1/S1 (minutes 0-1439, RM-E05).

    Day (wake <= t < sleep) and night are each mapped linearly; the same shift
    of both times is a pure shift. A point on an anchor stays on it, any other
    point lands inside its part of the day and never on an anchor (a part
    without a free minute drops its inner points). Points falling on the same
    minute: the smallest distance to the exact position wins, then the point
    that comes first from the reference wake time. Values b and k are kept.
    Returns the points sorted by time.
    """
    d0, d1 = (s0 - w0) % MINUTES_PER_DAY, (s1 - w1) % MINUTES_PER_DAY
    n0, n1 = MINUTES_PER_DAY - d0, MINUTES_PER_DAY - d1
    best: dict[int, tuple[float, int, HCLPoint]] = {}
    for p in points:
        rel = (int(p["t"]) - w0) % MINUTES_PER_DAY  # minutes since the reference wake time
        if rel < d0:  # day
            t, lo, hi = w1 + rel * d1 / d0, w1 + 1, w1 + d1 - 1
        else:  # night
            t, lo, hi = s1 + (rel - d0) * n1 / n0, s1 + 1, s1 + n1 - 1
        minute = round(t)
        if rel not in (0, d0):  # not on an anchor: never onto an anchor
            if lo > hi:
                continue
            minute = min(max(minute, lo), hi)
        key = minute % MINUTES_PER_DAY
        candidate = (abs(t - minute), rel, {**p, "t": key})
        if key not in best or candidate[:2] < best[key][:2]:
            best[key] = candidate
    return sorted((c[2] for c in best.values()), key=lambda p: p["t"])


def saved_points(options: Mapping[str, Any]) -> List[HCLPoint]:
    """Effective saved curve of an instance (RM-E05): the curve saved in the
    card stretched from the times it was drawn for to the current times, else
    the default curve of the current times. The one source for setup, revert,
    a time change, get_curve and the diagnostics."""
    wake, sleep = anchor_time(options, CONF_WAKE_TIME), anchor_time(options, CONF_SLEEP_TIME)
    curve = options.get(CONF_CURVE_CONFIG)
    if not curve:
        return default_points(wake, sleep)
    if any("sun_event" in p for p in curve.get("points", [])):
        # Solar curves follow the sun, not the wake/sleep reference span.
        return normalize_points(curve["points"])
    w1, s1 = _minutes(wake, DEFAULT_WAKE_TIME), _minutes(sleep, DEFAULT_SLEEP_TIME)
    # Version 2 (without reference times) counts as drawn for the current times
    w0 = _minutes(curve.get("wake_time"), wake)
    s0 = _minutes(curve.get("sleep_time"), sleep)
    if w0 == s0:  # invalid reference times
        w0, s0 = w1, s1
    points = stretch_points(normalize_points(curve.get("points") or []), w0, s0, w1, s1)
    if len(points) < 2:
        _LOGGER.warning("Stretched curve has fewer than 2 points; using the default curve")
        return default_points(wake, sleep)
    return points
