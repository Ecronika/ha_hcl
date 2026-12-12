"""Sensor platform for HCL Lighting (Source of Truth)."""
from __future__ import annotations

import logging

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import EntityCategory
from homeassistant.util import dt as dt_util
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_time_interval
from datetime import timedelta

from .const import (
    DOMAIN,
    ATTR_CURVE_VERSION,
    ATTR_SAMPLE_COUNT,
    ATTR_SAMPLES,
    CONF_WAKE_TIME,
    CONF_SLEEP_TIME,
    anchor_time,
    signal_environment,
    signal_update,
)
from .logic.daylight_compensation import DAYLIGHT_KEY
from .logic.visual_harmony import HARMONY_KEY
from .logic.hcl_math import HCLCalculator, default_points
from .entity import HCLEntity
from .runtime import HCLConfigEntry

_LOGGER = logging.getLogger(__name__)

# The setpoint sensors are recalculated once a minute (values change slowly)
SETPOINT_UPDATE_INTERVAL = timedelta(seconds=60)

async def async_setup_entry(hass: HomeAssistant, entry: HCLConfigEntry, async_add_entities: AddEntitiesCallback):
    """Set up the HCL Sensor."""
    controller = entry.runtime_data.controller
    sensor = HCLLightingCurveSensor(hass, entry, entry.runtime_data.calculator, controller)

    async_add_entities([
        sensor,
        HCLSetpointSensor(entry, controller, "brightness"),
        HCLSetpointSensor(entry, controller, "color_temp"),
    ])


_SWITCH_KEYS = ("switch_entity_id", "adapt_brightness_entity_id", "adapt_color_entity_id")


class HCLLightingCurveSensor(HCLEntity, SensorEntity):
    """Sensor that exposes the full HCL Curve state."""

    _attr_name = "Curve Data"
    _attr_translation_key = "hcl_curve_sensor"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_should_poll = False # Event driven
    # State: time of the last curve/mode update
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    # The curve data is only needed live by the card, not in the history database
    _unrecorded_attributes = frozenset({ATTR_SAMPLES, "control_points", "default_points", "scenarios", "instance"})
    
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, hcl_calc: HCLCalculator, controller) -> None:
        """Initialize the sensor."""
        super().__init__(entry, "curve")
        self.hass = hass
        self._hcl_calc = hcl_calc
        self._controller = controller
        self._attr_native_value = dt_util.utcnow()
        
    async def async_added_to_hass(self) -> None:
        """Run when entity about to be added."""
        await super().async_added_to_hass()
        
        # Resolve Select Entity ID for Frontend
        self._mode_entity_id = self._resolve_mode_entity_id()

        # The mode select can be registered after this sensor (new entry) or be
        # renamed later; keep mode_entity_id (used by the card) in sync.
        self.async_on_remove(
            self.hass.bus.async_listen(
                er.EVENT_ENTITY_REGISTRY_UPDATED, self._handle_registry_update
            )
        )

        # Subscribe to updates from Switch/Service
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, 
                signal_update(self._entry.entry_id),
                self._handle_update
            )
        )
        self.async_on_remove(
            async_track_time_interval(self.hass, self._handle_solar_update, SETPOINT_UPDATE_INTERVAL)
        )
        
        # Initial Update
        self._update_attributes()

    def _resolve_mode_entity_id(self) -> str | None:
        """Entity ID of the scenario select of this entry (by its unique ID, RM-T30)."""
        return er.async_get(self.hass).async_get_entity_id(
            "select", DOMAIN, f"{self._entry.entry_id}_mode"
        )

    @callback
    def _handle_registry_update(self, event) -> None:
        """Re-resolve the mode select and the switches when such an entity is
        added, renamed or removed (the card reads them)."""
        entity_id = str(event.data.get("entity_id", ""))
        if entity_id.startswith("select."):
            mode_entity_id = self._resolve_mode_entity_id()
            if mode_entity_id != self._mode_entity_id:
                self._mode_entity_id = mode_entity_id
                self._update_attributes()
                self.async_write_ha_state()
        elif entity_id.startswith("switch."):
            if self._switch_ids() != {k: self._attr_extra_state_attributes.get(k) for k in _SWITCH_KEYS}:
                self._update_attributes()
                self.async_write_ha_state()

    @callback
    def _handle_update(self, *_args):
        """Handle signal from switch/service."""
        # Retry finding Mode Entity if logic failed during startup (Race Condition)
        if not self._mode_entity_id:
            self._mode_entity_id = self._resolve_mode_entity_id()

        self._update_attributes()
        # Update state to trigger push
        self._attr_native_value = dt_util.utcnow()
        self.async_write_ha_state()


    @callback
    def _handle_solar_update(self, _now) -> None:
        # Today's solar times moved (new day or location): resolve again
        if self._hcl_calc.sun_event_times(dt_util.now()) != self._attr_extra_state_attributes.get(
            "sun_event_times"
        ):
            self._handle_update()

    def _update_attributes(self):
        """Regenerate attributes from hcl_calc."""
        base_date = dt_util.now()
        # Stored points: anchored points keep their reference time t, the card
        # resolves them with sun_event_times like resolve_curve does
        points = [dict(p) for p in self._hcl_calc.active_curve]
        sun_times = self._hcl_calc.sun_event_times(base_date)
        _resolved, ignored = self._hcl_calc.resolve(base_date)
        
        # Generate 97 samples (00:00 to 24:00 every 15m)
        samples = []
        
        min_b, max_b = self._controller.brightness_limits()
        
        for i in range(97): # 0 to 96
            minutes = i * 15
            if minutes > 1440: minutes = 1440
            
            # Construct time object
            h = minutes // 60
            m = minutes % 60
            if h == 24: h = 0 # wrap for datetime construction, but logic handles 1440 logic if needed
            
            t_obj = base_date.replace(hour=h, minute=m, second=0, microsecond=0)
            
            b, k = self._hcl_calc.get_hcl_values(t_obj, min_b, max_b)
            samples.append([minutes, int(k), int(b)])

        self._attr_extra_state_attributes = {
            ATTR_SAMPLE_COUNT: len(samples),
            "control_points": points, # The explicit list
            "sun_event_times": sun_times,
            "sun_conflicts": dict(self._hcl_calc.conflicts),
            # Points crossed by a sun anchor today: stored time and the crossing point's
            "ignored_points": [{"t": points[i]["t"], "by": points[j]["t"]} for i, j in sorted(ignored.items())],
            ATTR_SAMPLES: samples,    # The interpolated curve
            ATTR_CURVE_VERSION: 2,
            "mode_entity_id": getattr(self, "_mode_entity_id", None),
            # Name of the instance (title of the entry), shown as the card title
            "instance": self._entry.title,
            # Brightness limits, shaded in the dashboard card
            "min_brightness": min_b,
            "max_brightness": max_b,
            # Fixed values of the scenarios (drawn as lines in the card)
            "scenarios": self._controller.scenario_values(),
            # Setpoint sensors (the card shows the active values from them)
            "target_brightness_entity_id": self._related_entity_id("target_brightness"),
            "target_color_temp_entity_id": self._related_entity_id("target_color_temp"),
            # Switches: the card shows whether the setpoint can take effect (RM-F06)
            **self._switch_ids(),
            # Anchor times (HH:MM); the card's night checks use sleep → wake
            "wake_time": self._anchor(CONF_WAKE_TIME),
            "sleep_time": self._anchor(CONF_SLEEP_TIME),
            # Default curve for these anchor times ("Load default curve" in the card, RM-R08)
            "default_points": default_points(self._anchor(CONF_WAKE_TIME), self._anchor(CONF_SLEEP_TIME)),
            # The lights follow unsaved points (preview) until save, revert or reload
            "preview_active": bool(self._hcl_calc.preview_active),
        }

    def _anchor(self, key: str) -> str:
        return anchor_time(self._entry.options, key)[:5]

    def _related_entity_id(self, key: str) -> str | None:
        return er.async_get(self.hass).async_get_entity_id(
            "sensor", DOMAIN, f"{self._entry.entry_id}_{key}"
        )

    def _switch_ids(self) -> dict[str, str | None]:
        """HCL active and the adapt switches of this entry (by unique ID)."""
        registry = er.async_get(self.hass)
        entry_id = self._entry.entry_id
        unique_ids = (entry_id, f"{entry_id}_adapt_brightness", f"{entry_id}_adapt_color")
        return {
            key: registry.async_get_entity_id("switch", DOMAIN, unique_id)
            for key, unique_id in zip(_SWITCH_KEYS, unique_ids)
        }


class HCLSetpointSensor(HCLEntity, SensorEntity):
    """Brightness or colour temperature HCL is currently aiming for.

    The value HCL sends to the lights now (curve or scenario, min/max and
    scaling applied), independent of the adapt switches, so it can also be
    passed on to other systems (e.g. KNX/DALI gateways).
    """

    _attr_should_poll = False
    _attr_suggested_display_precision = 0
    # Environmental details change with every cycle: live only (EC §14, E01-8)
    _unrecorded_attributes = frozenset({
        "base_value", "environment_status", "environment_reason", "reason_codes",
        "measured_lux", "filtered_lux", "target_lux", "cap_pct", "sensor_age",
        "harmony_delta_mired", "daylight_character", "outdoor_quality", "outdoor_confidence",
    })

    def __init__(self, entry: ConfigEntry, controller, kind: str) -> None:
        key = "target_brightness" if kind == "brightness" else "target_color_temp"
        super().__init__(entry, key)
        self._controller = controller
        self._kind = kind
        self._attr_translation_key = key
        self._attr_native_unit_of_measurement = "%" if kind == "brightness" else "K"

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, signal_update(self._entry.entry_id), self._handle_update
            )
        )
        # after every update cycle with environmental features (RM-E01)
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, signal_environment(self._entry.entry_id), self._handle_update
            )
        )
        self.async_on_remove(
            async_track_time_interval(self.hass, self._handle_update, SETPOINT_UPDATE_INTERVAL)
        )
        self._refresh()

    @callback
    def _handle_update(self, *_args) -> None:
        self._refresh()
        self.async_write_ha_state()

    def _refresh(self) -> None:
        now = dt_util.now()
        result = self._controller.target_result(now)
        if result is None:  # no environmental feature: the base
            brightness, kelvin = self._controller.calculate_target_values(now)
            self._attr_native_value = brightness if self._kind == "brightness" else kelvin
            self._attr_extra_state_attributes = {}
            return
        brightness = self._kind == "brightness"
        dim = "brightness" if brightness else "kelvin"
        self._attr_native_value = getattr(result.effective, dim)
        attrs = {
            "base_value": getattr(result.base, dim),
            "environment_status": result.status,
            "environment_reason": result.reason,
        }
        # status and reason of the modifier of this dimension: the daylight
        # compensation for the brightness, Visual Harmony for the colour
        # temperature (RM-E04; the global status may come from the other one)
        own = result.modifier(DAYLIGHT_KEY if brightness else HARMONY_KEY)
        if own is not None:
            attrs["environment_status"] = own.status
            attrs["environment_reason"] = own.reason
        harmony = result.modifier(HARMONY_KEY)
        if not brightness and harmony is not None:
            attrs.update({
                "harmony_delta_mired": harmony.details.get("delta_mired"),
                "daylight_character": harmony.details.get("daylight_character"),
                "outdoor_quality": harmony.details.get("outdoor_quality"),
                "outdoor_confidence": harmony.details.get("outdoor_confidence"),
            })
        if brightness:
            attrs["reason_codes"] = list(result.reason_codes)
            daylight = result.modifier(DAYLIGHT_KEY)
            if daylight is not None:
                attrs.update({
                    key: daylight.details.get(key)
                    for key in ("measured_lux", "filtered_lux", "target_lux", "cap_pct", "sensor_age")
                })
        self._attr_extra_state_attributes = attrs
