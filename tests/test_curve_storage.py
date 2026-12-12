"""Saving, previewing and reverting the curve (update_curve, options) and its validation."""
from __future__ import annotations

import pytest
import voluptuous as vol

from datetime import datetime
from unittest.mock import patch
from homeassistant.core import Context, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er

from custom_components.hcl_lighting.const import CONF_CURVE_CONFIG, CONF_MAX_BRIGHTNESS, CONF_MIN_BRIGHTNESS, CONF_SLEEP_TIME, CONF_WAKE_TIME, DOMAIN
from custom_components.hcl_lighting.logic.hcl_math import HCLCalculator
from custom_components.hcl_lighting.services import UPDATE_CURVE_SCHEMA

from .support.curves import CUSTOM_POINTS
from .support.entries import CT_ATTRS, DIM, SENSOR, SWITCH, core, hcl_on, set_light, setup_entry
from .support.lights import FakeLights


async def _two_lights(hass, switch_on=True):
    lights = FakeLights(hass)
    for eid in ("light.a", "light.b"):
        set_light(hass, eid, "on", **DIM)
    entry = await setup_entry(hass, ["light.a", "light.b"])
    if switch_on:
        await hcl_on(hass)
    lights.calls.clear()
    return lights, entry


POINTS = [{"t": 0, "b": 20, "k": 2200}, {"t": 720, "b": 90, "k": 5500}, {"t": 1200, "b": 40, "k": 3000}]


async def test_solar_point_save_preview_revert_and_reload(hass, no_frontend_registration):
    from homeassistant.util import dt as dt_util

    entry = await setup_entry(hass, ["light.a"])
    points = [dict(p) for p in POINTS]
    points[1].update(sun_event="sunset", offset=-30)
    data = {"entity_id": SENSOR, "points": points}
    await hass.services.async_call(DOMAIN, "update_curve", {**data, "mode": "save"}, blocking=True)
    assert entry.options[CONF_CURVE_CONFIG]["version"] == 4
    assert entry.options[CONF_CURVE_CONFIG]["points"] == points
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    calc = core(hass, entry).calculator
    calc._sun_key = None
    sunset = dt_util.now().replace(hour=18, minute=0)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=sunset):
        sensor_entity = hass.data["entity_components"]["sensor"].get_entity(SENSOR)
        sensor_entity._handle_solar_update(dt_util.now())
        attrs = hass.states.get(SENSOR).attributes
        # The sensor sends the stored points; the card resolves them with sun_event_times
        assert attrs["control_points"] == points
        assert attrs["sun_event_times"]["sunset"] == 1080
        assert attrs["sun_conflicts"] == {"morning": "sun", "evening": "sun"}
        assert next(p for p in calc.resolved_points(dt_util.now()) if p.get("sun_event")) == {**points[1], "t": 1050}
        preview = [{**p, "b": 25} for p in points]
        await hass.services.async_call(DOMAIN, "update_curve", {**data, "points": preview, "mode": "preview"}, blocking=True)
        assert calc.preview_active
        await hass.services.async_call(DOMAIN, "update_curve", {"entity_id": SENSOR, "mode": "revert"}, blocking=True)
        assert not calc.preview_active
        assert calc.active_curve == points


@pytest.mark.parametrize("metadata", [
    {"sun_event": "moonrise"}, {"sun_event": "sunrise", "offset": 1440},
    {"sun_event": "dusk", "offset": -1440}, {"offset": 30},
])
def test_invalid_solar_metadata_is_rejected(metadata):
    points = [dict(p) for p in POINTS]
    points[1].update(metadata)
    with pytest.raises(vol.Invalid):
        UPDATE_CURVE_SCHEMA({"entity_id": SENSOR, "mode": "save", "points": points})


def test_midnight_alias_cannot_discard_a_different_solar_anchor():
    points = [
        {"t": 0, "b": 20, "k": 2200},
        {"t": 1440, "b": 20, "k": 2200, "sun_event": "midnight"},
    ]
    with pytest.raises(vol.Invalid, match="same values and time anchor"):
        UPDATE_CURVE_SCHEMA({"entity_id": SENSOR, "mode": "save", "points": points})


def test_solar_points_resolve_daily_wrap_and_fallback(hass, caplog):
    from datetime import timedelta
    from homeassistant.util import dt as dt_util
    from custom_components.hcl_lighting.logic.hcl_math import SUN_EVENTS, TWILIGHT_DEPRESSIONS

    civil = [e for e in SUN_EVENTS if e.partition("_")[0] not in TWILIGHT_DEPRESSIONS]
    calc = HCLCalculator(hass)
    points = [
        {"t": 60, "b": 20, "k": 2200, "sun_event": "sunrise", "offset": -90},
        {"t": 720, "b": 90, "k": 5500, "sun_event": "sunset", "offset": 90},
    ]
    calc.calculate_curve_from_points(points)
    now = dt_util.now().replace(hour=12, minute=0)

    def event(_hass, name, date):
        return now.replace(year=date.year, month=date.month, day=date.day,
                           hour=1 if name == "sunrise" else 23, minute=0)

    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", side_effect=event) as sun:
        assert [p["t"] for p in calc.resolved_points(now)] == [30, 1410]
        assert calc.get_hcl_values(now.replace(hour=0, minute=30), 1, 100) == (90, 5500)
        calc.resolved_points(now)
        assert sun.call_count == len(civil)
        calc.resolved_points(now + timedelta(days=1))
        assert sun.call_count == 2 * len(civil)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=None):
        assert calc.resolved_points(now + timedelta(days=2)) == points
        assert "unavailable events" in caplog.text
        assert calc.active_curve == points


async def test_nautical_and_astronomical_twilight(hass):
    from datetime import date
    from custom_components.hcl_lighting.logic.hcl_math import sun_times_on

    await hass.config.async_update(latitude=52.37, longitude=4.9, elevation=0, time_zone="Europe/Amsterdam")
    winter = sun_times_on(hass, date(2026, 12, 21))
    assert winter["astronomical_dawn"] < winter["nautical_dawn"] < winter["dawn"] < winter["sunrise"]
    assert winter["sunset"] < winter["dusk"] < winter["nautical_dusk"] < winter["astronomical_dusk"]
    assert winter["sunrise"] - winter["astronomical_dawn"] > 100
    summer = sun_times_on(hass, date(2026, 6, 21))
    assert summer["astronomical_dawn"] is None and summer["astronomical_dusk"] is None
    assert summer["nautical_dawn"] is not None and summer["nautical_dusk"] is not None


def test_coincident_solar_point_ignores_the_fixed_point(hass, caplog):
    import logging
    from homeassistant.util import dt as dt_util

    caplog.set_level(logging.INFO)
    calc = HCLCalculator(hass)
    calc.calculate_curve_from_points([
        {"t": 60, "b": 20, "k": 2200, "sun_event": "sunrise"},
        {"t": 720, "b": 90, "k": 5500},
    ])
    now = dt_util.now().replace(hour=12, minute=0)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=now):
        assert calc.resolve(now)[1] == {1: 0}
        assert len(calc.resolved_points(now)) == 1
        assert calc.get_hcl_values(now, 1, 100) == (20, 2200)
        assert "points [720] are crossed" in caplog.text


# Fixed point 07:00 (50 %) and a sunrise point drawn at 07:30 (60 %)
MORNING = [
    {"t": 420, "b": 50, "k": 3000},
    {"t": 450, "b": 60, "k": 4000, "sun_event": "sunrise", "offset": 0},
    {"t": 1200, "b": 20, "k": 2200},
]


@pytest.mark.parametrize(("sunrise", "conflicts", "ignored"), [
    (440, None, {}),  # still after 07:00: normal flow
    (420, None, {0: 1}),  # onto the fixed point
    (405, None, {0: 1}),  # before 07:00: the fixed point gives way
    (405, {"morning": "fixed"}, {1: 0}),  # the fixed time wins
    (405, {"evening": "fixed"}, {0: 1}),  # only the morning setting counts
])
def test_sun_anchor_crossing_a_fixed_point(sunrise, conflicts, ignored):
    from custom_components.hcl_lighting.logic.hcl_math import resolve_curve

    resolved, result = resolve_curve(MORNING, {"sunrise": sunrise}, conflicts)
    assert result == ignored
    assert resolved[1]["t"] == sunrise


def test_crossing_in_both_directions_and_between_anchors():
    from custom_components.hcl_lighting.logic.hcl_math import resolve_curve

    # sunset point drawn before a fixed 20:00 point moves past it
    evening = [{"t": 1140, "b": 40, "k": 2700, "sun_event": "sunset"}, {"t": 1200, "b": 20, "k": 2200}]
    assert resolve_curve(evening, {"sunset": 1170}, None)[1] == {}
    assert resolve_curve(evening, {"sunset": 1230}, None)[1] == {1: 0}
    assert resolve_curve(evening, {"sunset": 1230}, {"evening": "fixed"})[1] == {0: 1}
    # across midnight: solar midnight drawn at 23:50 moves to 00:20, past a fixed 00:10
    night = [{"t": 10, "b": 5, "k": 2200}, {"t": 1430, "b": 3, "k": 2200, "sun_event": "midnight"}]
    assert resolve_curve(night, {"midnight": 20}, None)[1] == {0: 1}
    # two anchors: the later one as drawn gives way; a missing event never crosses
    anchors = [{"t": 360, "b": 10, "k": 2200, "sun_event": "dawn"}, {"t": 400, "b": 50, "k": 4000, "sun_event": "sunrise"}]
    assert resolve_curve(anchors, {"dawn": 410, "sunrise": 400}, None)[1] == {1: 0}
    assert resolve_curve(MORNING, {"sunrise": None}, None)[1] == {}


async def test_get_curve_returns_the_sun_times_of_a_given_day(hass, no_frontend_registration):
    from homeassistant.util import dt as dt_util

    await setup_entry(hass, ["light.a"])

    def event_at(_hass, event, day):
        # every event at 05:00 in June, 09:00 otherwise; noon never occurs
        hour = 5 if day.month == 6 else 9
        return None if event == "noon" else dt_util.start_of_local_day(day).replace(hour=hour)

    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", side_effect=event_at):
        response = await hass.services.async_call(
            DOMAIN, "get_curve", {"entity_id": SENSOR, "date": "2026-06-21"}, blocking=True, return_response=True)
        assert response["date"] == "2026-06-21"
        assert response["sun_event_times"]["sunrise"] == 300
        assert response["sun_event_times"]["noon"] is None
        response = await hass.services.async_call(DOMAIN, "get_curve", {"entity_id": SENSOR}, blocking=True, return_response=True)
        assert response["date"] == dt_util.now().date().isoformat()
        assert response["sun_event_times"]["sunrise"] == (300 if dt_util.now().month == 6 else 540)
    with pytest.raises(vol.Invalid):
        await hass.services.async_call(
            DOMAIN, "get_curve", {"entity_id": SENSOR, "date": "21.06."}, blocking=True, return_response=True)


async def test_conflict_preferences_are_saved_and_exposed(hass, no_frontend_registration):
    from homeassistant.util import dt as dt_util

    entry = await setup_entry(hass, ["light.a"])
    calc = core(hass, entry).calculator
    data = {"entity_id": SENSOR, "points": MORNING, "mode": "save"}
    await hass.services.async_call(DOMAIN, "update_curve", {**data, "conflicts": {"morning": "fixed"}}, blocking=True)
    assert entry.options[CONF_CURVE_CONFIG]["conflicts"] == {"morning": "fixed", "evening": "sun"}
    # without preferences the saved ones stay
    await hass.services.async_call(DOMAIN, "update_curve", data, blocking=True)
    assert calc.conflicts == {"morning": "fixed", "evening": "sun"}
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    calc = core(hass, entry).calculator
    assert calc.conflicts == {"morning": "fixed", "evening": "sun"}
    calc._sun_key = None
    sunrise = dt_util.now().replace(hour=6, minute=45)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=sunrise):
        sensor_entity = hass.data["entity_components"]["sensor"].get_entity(SENSOR)
        sensor_entity._handle_solar_update(sunrise)
        attrs = hass.states.get(SENSOR).attributes
        assert attrs["sun_conflicts"] == {"morning": "fixed", "evening": "sun"}
        # every event at 06:45: the sunrise point crossed 07:00 and gives way
        assert attrs["ignored_points"] == [{"t": 450, "by": 420}]
        assert calc.get_hcl_values(sunrise.replace(hour=7, minute=0), 1, 100) == (50, 3000)
    with pytest.raises(vol.Invalid):
        UPDATE_CURVE_SCHEMA({**data, "conflicts": {"morning": "never"}})


@pytest.mark.parametrize("instant", ["2026-03-28T05:00:00+00:00", "2026-03-29T04:00:00+00:00"])
async def test_solar_times_use_ha_timezone_across_dst(hass, instant):
    from homeassistant.util import dt as dt_util

    await hass.config.async_set_time_zone("Europe/Berlin")
    utc = datetime.fromisoformat(instant)
    calc = HCLCalculator(hass)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=utc):
        assert calc.sun_event_times(dt_util.as_local(utc))["sunrise"] == 360


async def test_fixed_curve_refreshes_sun_times_for_new_anchors(hass, no_frontend_registration):
    from homeassistant.util import dt as dt_util

    entry = await setup_entry(hass, ["light.a"])
    calc = core(hass, entry).calculator
    calc._sun_key = None
    instant = dt_util.now().replace(hour=6, minute=7)
    with patch("custom_components.hcl_lighting.logic.hcl_math.get_astral_event_date", return_value=instant):
        sensor_entity = hass.data["entity_components"]["sensor"].get_entity(SENSOR)
        sensor_entity._handle_solar_update(instant)
    assert hass.states.get(SENSOR).attributes["sun_event_times"]["sunrise"] == 367


def _hcl_entities(hass):

    return {e.entity_id for e in er.async_get(hass).entities.values() if e.platform == DOMAIN}


async def _run_options_flow(hass, entry, **changes):
    result = await hass.config_entries.options.async_init(entry.entry_id)
    current = {
        "target": {"entity_id": ["light.a"]},
        "smart_transition": False,
        CONF_MIN_BRIGHTNESS: 10,
        CONF_MAX_BRIGHTNESS: 100,
    }
    current.update(changes)
    result = await hass.config_entries.options.async_configure(result["flow_id"], current)
    # Steps "behavior", "scenarios" and "daylight" with their defaults
    sections = {"behavior": {"advanced": {}}, "daylight": {"daylight_advanced": {}}}
    while result["type"] == "form" and result["step_id"] in ("behavior", "scenarios", "daylight"):
        page = sections.get(result["step_id"], {})
        result = await hass.config_entries.options.async_configure(result["flow_id"], page)
    await hass.async_block_till_done()
    return result


# ---------------------------------------------------------------- B-37
@pytest.mark.usefixtures("evening")
async def test_b37_duplicate_times_are_rejected(hass, no_frontend_registration):
    await setup_entry(hass, ["light.a"])
    before = hass.states.get("sensor.hcl_curve_data").attributes.get("control_points")
    points = [
        {"t": 420, "b": 30, "k": 3000},
        {"t": 600, "b": 100, "k": 6000},
        {"t": 600, "b": 10, "k": 2200},
        {"t": 1320, "b": 10, "k": 2200},
    ]
    with pytest.raises((vol.Invalid, HomeAssistantError)):
        await hass.services.async_call(
            DOMAIN, "update_curve",
            {"entity_id": "sensor.hcl_curve_data", "mode": "save", "points": points},
            blocking=True,
        )
    await hass.async_block_till_done()
    assert hass.states.get("sensor.hcl_curve_data").attributes.get("control_points") == before


# ---------------------------------------------------------------- B-41
@pytest.mark.usefixtures("evening")
def test_b41_stored_contradictory_midnight_points_keep_the_00_00_value():
    calc = HCLCalculator()
    calc.calculate_curve_from_points(
        [{"t": 0, "b": 10, "k": 2200}, {"t": 720, "b": 50, "k": 4000}, {"t": 1440, "b": 90, "k": 6500}]
    )
    assert [p["t"] for p in calc.active_curve] == [0, 720]
    assert calc.get_hcl_values(datetime(2026, 1, 1, 0, 0), 1, 100) == (10, 2200)


@pytest.mark.usefixtures("evening")
async def test_b41_service_rejects_contradictory_midnight_points(hass, no_frontend_registration):
    await setup_entry(hass, ["light.a"])
    points = [{"t": 0, "b": 10, "k": 2200}, {"t": 720, "b": 50, "k": 4000}, {"t": 1440, "b": 90, "k": 6500}]
    with pytest.raises((vol.Invalid, HomeAssistantError)):
        await hass.services.async_call(
            DOMAIN, "update_curve",
            {"entity_id": "sensor.hcl_curve_data", "mode": "preview", "points": points}, blocking=True,
        )
    same = [{"t": 0, "b": 10, "k": 2200}, {"t": 720, "b": 50, "k": 4000}, {"t": 1440, "b": 10, "k": 2200}]
    await hass.services.async_call(
        DOMAIN, "update_curve",
        {"entity_id": "sensor.hcl_curve_data", "mode": "preview", "points": same}, blocking=True,
    )
    await hass.async_block_till_done()
    assert [p["t"] for p in hass.states.get("sensor.hcl_curve_data").attributes["control_points"]] == [0, 720]


# ---------------------------------------------------------------- RM-H06
async def test_rm_h06_update_curve_reports_wrong_input_as_validation_error(
    hass, no_frontend_registration
):
    await _two_lights(hass)
    hass.states.async_set("sensor.other", "1")
    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(
            DOMAIN, "update_curve", {"entity_id": "sensor.other", "mode": "revert"}, blocking=True
        )
    assert err.value.translation_key == "not_hcl_entity"
    assert str(err.value) == "sensor.other is not an HCL Lighting entity"


# ---------------------------------------------------------------- RM-B40
async def test_rm_b40_update_curve_stores_only_t_b_k(hass, no_frontend_registration):
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    points = [dict(p) for p in CUSTOM_POINTS]
    points[0]["note"] = "x" * 50
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": "sensor.hcl_curve_data", "mode": "save", "points": points},
        blocking=True,
    )
    await hass.async_block_till_done()
    assert entry.options[CONF_CURVE_CONFIG]["points"] == CUSTOM_POINTS


# ---------------------------------------------------------------- RM-T13
async def test_rm_t13_saving_the_curve_does_not_reload(hass, no_frontend_registration):
    lights = FakeLights(hass)
    set_light(hass, "light.a", "on", brightness=3, color_temp_kelvin=2000, **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    await hcl_on(hass)
    calc = core(hass, entry).calculator
    ours = _hcl_entities(hass)
    unavailable = []
    unsub = hass.bus.async_listen(
        "state_changed",
        callback(lambda e: unavailable.append(e.data["entity_id"])
                 if e.data["entity_id"] in ours and e.data["new_state"] is not None
                 and e.data["new_state"].state == "unavailable" else None),
    )
    reloads = []
    real_reload = hass.config_entries.async_reload

    async def _reload(entry_id):
        reloads.append(entry_id)
        return await real_reload(entry_id)

    hass.config_entries.async_reload = _reload
    lights.calls.clear()
    context = Context()
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": SENSOR, "mode": "save", "points": POINTS},
        blocking=True, context=context,
    )
    await hass.async_block_till_done()
    unsub()
    assert reloads == []
    assert unavailable == []
    # saved, active and shown
    # reference curve with the times it was drawn for (RM-E05)
    assert entry.options[CONF_CURVE_CONFIG] == {
        "points": POINTS, "version": 3, CONF_WAKE_TIME: "07:00", CONF_SLEEP_TIME: "22:00"
    }
    assert calc.active_curve == POINTS
    assert calc.preview_active is False
    attrs = hass.states.get(SENSOR).attributes
    assert attrs["control_points"] == POINTS
    assert attrs["preview_active"] is False
    # the lights follow the saved curve at once (command linked to the call)
    assert lights.for_light("light.a")
    assert lights.for_light("light.a")[-1].context.parent_id == context.id


async def test_rm_t13_saved_curve_survives_a_reload(hass, no_frontend_registration):
    FakeLights(hass)
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": SENSOR, "mode": "save", "points": POINTS}, blocking=True
    )
    await hass.async_block_till_done()
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert core(hass, entry).calculator.active_curve == POINTS
    assert hass.states.get(SENSOR).attributes["control_points"] == POINTS


async def test_rm_t13_other_option_changes_still_reload(hass, no_frontend_registration):
    FakeLights(hass)
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    first = core(hass, entry)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "transition": 7})
    await hass.async_block_till_done()
    assert core(hass, entry) is not first  # set up again
    # options and curve saved one after the other: the options still reload
    second = core(hass, entry)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "transition": 9})
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": SENSOR, "mode": "save", "points": POINTS}, blocking=True
    )
    await hass.async_block_till_done()
    assert core(hass, entry) is not second
    assert entry.options["transition"] == 9
    assert entry.options[CONF_CURVE_CONFIG]["points"] == POINTS
    assert core(hass, entry).calculator.active_curve == POINTS


async def test_rm_t13_save_ends_a_running_transition_protection(hass, no_frontend_registration):
    """Like the reload before (RM-B22): the saved curve reaches the light at once."""
    lights = FakeLights(hass)
    set_light(hass, "light.a", "on", brightness=3, color_temp_kelvin=2000, **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    await hcl_on(hass)
    await hass.services.async_call(DOMAIN, "apply", {"entity_id": SWITCH, "transition": 120}, blocking=True)
    om = core(hass, entry).override_manager
    assert om.is_reengaging("light.a")
    lights.calls.clear()
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": SENSOR, "mode": "save", "points": POINTS}, blocking=True
    )
    await hass.async_block_till_done()
    assert lights.for_light("light.a")
    assert not om.is_reengaging("light.a")


# ---------------------------------------------------------------- B-03
async def test_b03_options_save_keeps_custom_curve(hass, no_frontend_registration):
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(
        hass,
        ["light.a"],
        options={
            CONF_WAKE_TIME: "07:00:00",
                CONF_SLEEP_TIME: "22:00:00",
            CONF_CURVE_CONFIG: {"points": CUSTOM_POINTS, "version": 2},
        },
    )
    await _run_options_flow(hass, entry, **{CONF_MAX_BRIGHTNESS: 80})
    assert entry.options[CONF_MAX_BRIGHTNESS] == 80
    assert entry.options.get(CONF_CURVE_CONFIG, {}).get("points") == CUSTOM_POINTS


async def test_e05_t15_options_flow_has_no_times_and_keeps_the_curve(hass, no_frontend_registration):
    """The times are entities (RM-E05): the options dialog neither shows nor
    checks them, and saving it keeps the curve and the times."""
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(
        hass,
        ["light.a"],
        options={
            CONF_WAKE_TIME: "06:00:00",
            CONF_SLEEP_TIME: "21:00:00",
            CONF_CURVE_CONFIG: {"points": CUSTOM_POINTS, "version": 2},
        },
    )
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    fields = {str(k) for k in flow["data_schema"].schema}
    assert not fields & {CONF_WAKE_TIME, CONF_SLEEP_TIME}
    hass.config_entries.options.async_abort(flow["flow_id"])
    await _run_options_flow(hass, entry, **{CONF_MAX_BRIGHTNESS: 80})
    assert entry.options[CONF_MAX_BRIGHTNESS] == 80
    assert (entry.options[CONF_WAKE_TIME], entry.options[CONF_SLEEP_TIME]) == ("06:00:00", "21:00:00")
    assert entry.options[CONF_CURVE_CONFIG] == {"points": CUSTOM_POINTS, "version": 2}
    assert core(hass, entry).calculator.active_curve == CUSTOM_POINTS


# ---------------------------------------------------------------- B-21
async def test_b21_update_curve_service_validates_input(hass, no_frontend_registration):
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    for bad in (
        {"entity_id": "sensor.hcl_curve_data", "mode": "save"},  # no points
        {"entity_id": "sensor.hcl_curve_data", "mode": "save", "points": [{"t": 5000, "b": 50, "k": 3000}] * 2},
        {"entity_id": "sensor.hcl_curve_data", "mode": "preview", "points": [{"t": 60, "b": 50}]},
        {"entity_id": "sensor.hcl_curve_data", "mode": "bogus", "points": CUSTOM_POINTS},
    ):
        with pytest.raises((vol.Invalid, HomeAssistantError)):
            await hass.services.async_call(DOMAIN, "update_curve", bad, blocking=True)
    assert CONF_CURVE_CONFIG not in entry.options


async def test_b21_update_curve_valid_calls_still_work(hass, no_frontend_registration):
    set_light(hass, "light.a", "off", **CT_ATTRS)
    entry = await setup_entry(hass, ["light.a"])
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": "sensor.hcl_curve_data", "mode": "preview", "points": CUSTOM_POINTS}, blocking=True
    )
    await hass.services.async_call(DOMAIN, "update_curve", {"entity_id": "sensor.hcl_curve_data", "mode": "revert"}, blocking=True)
    await hass.services.async_call(
        DOMAIN, "update_curve", {"entity_id": "sensor.hcl_curve_data", "mode": "save", "points": CUSTOM_POINTS}, blocking=True
    )
    await hass.async_block_till_done()
    assert entry.options[CONF_CURVE_CONFIG]["points"] == CUSTOM_POINTS
