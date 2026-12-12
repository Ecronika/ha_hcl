"""Browser tests of hcl-curve-card.js: scenario chips, the "now" line with setpoints and environmental notes, the end of a timed scenario."""
from __future__ import annotations

import pytest

from card_support import _hass, frames, _set_hass, _active_chips, _points, _status, _setpoint_hass, _ha_like, _until_hass, _show


async def test_b12_mode_chips_follow_select_state(page):
    await _set_hass(page, "sleep")
    assert await _active_chips(page) == ["sleep"]
    await _set_hass(page, "auto")
    assert await _active_chips(page) == ["auto"]
    assert page.errors == []


async def test_rm_r12_no_chip_for_the_removed_scenario_guest(page):
    await _set_hass(page, "auto")
    chips = await page.evaluate("() => [...card.shadowRoot.querySelectorAll('.chip')].map(c => c.dataset.mode)")
    assert sorted(chips) == ["auto", "cleaning", "focus", "night_light", "relax", "sleep"]


async def test_b12_chip_click_still_calls_select_service(page):
    await _set_hass(page, "auto")
    await page.evaluate("() => card.shadowRoot.querySelector('.chip[data-mode=relax]').click()")
    calls = await page.evaluate("() => window.__calls")
    assert calls[-1] == ["select", "select_option", {"entity_id": "select.mode", "option": "relax"}]
    # 0.7.0 (B-43): the active chip follows the confirmed state of the select
    assert await _active_chips(page) == ["auto"]
    await _set_hass(page, "relax")
    assert await _active_chips(page) == ["relax"]


async def test_b19_active_scenario_line_is_drawn(page):
    await page.evaluate(
        """() => {
            window.__lines = [];
            const orig = card._drawOverrideLine.bind(card);
            card._drawOverrideLine = (chart, value, color) => { window.__lines.push([chart.canvas.id, value]); orig(chart, value, color); };
        }"""
    )
    await _set_hass(page, "focus")
    await page.evaluate("() => { card._chartB.update('none'); card._chartK.update('none'); }")
    lines = await page.evaluate("() => window.__lines")
    assert ["chartB", 100] in lines and ["chartK", 5500] in lines
    await page.evaluate("() => { window.__lines = []; }")
    await _set_hass(page, "auto")
    await page.evaluate("() => { card._chartB.update('none'); card._chartK.update('none'); }")
    assert await page.evaluate("() => window.__lines") == []
    assert page.errors == []


async def test_a07_scenario_line_uses_configured_values(page):
    await page.evaluate(
        """() => {
            window.__lines = [];
            const orig = card._drawOverrideLine.bind(card);
            card._drawOverrideLine = (chart, value, color) => { window.__lines.push([chart.canvas.id, value]); orig(chart, value, color); };
        }"""
    )
    await _set_hass(page, "focus", extra={"scenarios": {"focus": {"b": 80, "k": 5000}}})
    await page.evaluate("() => { card._chartB.update('none'); card._chartK.update('none'); }")
    lines = await page.evaluate("() => window.__lines")
    assert ["chartB", 80] in lines and ["chartK", 5000] in lines


async def test_b43_failed_mode_change_is_reported_and_not_shown_active(page):
    await _set_hass(page, "auto")
    await page.evaluate("""() => { card._hass.callService = () => Promise.reject(new Error('not allowed'));
        card.shadowRoot.querySelector('.chip[data-mode=focus]').click(); }""")
    await frames(page)
    assert await _active_chips(page) == ["auto"]
    assert await page.evaluate("() => card.shadowRoot.querySelector('.chip.pending')") is None
    status = await _status(page)
    assert status["error"] and "not allowed" in status["text"]
    assert page.errors == []


async def test_b45_curve_editable_in_every_mode_with_hint(page):
    await _set_hass(page, "relax")
    await page.evaluate("""() => card.shadowRoot.querySelector('#handles-b .handle-input[data-idx="1"]')
        .dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}))""")
    assert (await _points(page))[1][1] == 51
    assert await page.evaluate("() => card.shadowRoot.querySelector('.charts.disabled')") is None
    assert "applies in Auto" in (await _status(page))["text"]


async def test_b49_now_shows_the_active_setpoint(page):
    extra = {"scenarios": {"focus": {"b": 80, "k": 5000}},
             "target_brightness_entity_id": "sensor.tb", "target_color_temp_entity_id": "sensor.tk"}
    h = _hass("focus", extra=extra)
    h["states"]["sensor.tb"] = {"state": "80", "attributes": {}}
    h["states"]["sensor.tk"] = {"state": "5000", "attributes": {}}
    await page.evaluate("(h) => { h.callService = () => 0; card.hass = h; }", h)
    await frames(page)
    info = await page.evaluate("() => card.shadowRoot.getElementById('now-info').textContent")
    assert "Focus" in info and "80 %" in info and "5,000 K" in info
    # a draft is shown separately
    await _set_hass(page, "auto")
    await page.evaluate("() => { card._points.forEach(p => p.b = 5); card._markChanged(); }")
    assert (await page.evaluate("() => card.shadowRoot.getElementById('draft-info').textContent")).startswith("Draft")


async def test_k7_night_light_chip_and_clipped_effective_curve(page):
    # 0.7.0b9 (RM-R02): min/max only clip; an old scaling attribute is ignored
    await _set_hass(page, "night_light", extra={"min_brightness": 20, "max_brightness": 60, "brightness_scaling": True})
    assert await _active_chips(page) == ["night_light"]
    effective = await page.evaluate("() => card._chartB.data.datasets[1].data.find(p => p.x === 750).y")
    assert round(effective) == 50  # within min/max: the curve value, same as the integration
    clipped = await page.evaluate("() => card._chartB.data.datasets[1].data.find(p => p.x === 1320).y")
    assert round(clipped) == 20  # 10 % at 22:00 clipped to the minimum
    assert page.errors == []


async def _now_info(page, h) -> str:
    await page.evaluate("(h) => { h.callService = () => 0; card.hass = h; }", h)
    await frames(page)
    return await page.evaluate("() => card.shadowRoot.getElementById('now-info').textContent")


@pytest.mark.parametrize("mode", ["focus", "night_light", "auto"])
@pytest.mark.parametrize("value", ["unknown", "unavailable"])
async def test_b57_unavailable_setpoint_sensors_show_no_substitute_values(page, mode, value):
    info = await _now_info(page, _setpoint_hass(mode, value, value))
    assert "%" not in info and " K" not in info
    assert "not available" in info


async def test_b57_one_unavailable_setpoint_sensor_is_enough(page):
    info = await _now_info(page, _setpoint_hass("focus", "80", "unavailable"))
    assert "%" not in info and "not available" in info


@pytest.mark.parametrize("mode,expected", [("focus", ["80 %", "5,000 K"]), ("night_light", ["3 %", "2,200 K"])])
async def test_b57_fallback_without_setpoint_sensors_uses_the_scenario(page, mode, expected):
    # sensors disabled (not in the states) or older integration without references
    for h in (_setpoint_hass(mode, None, None), _hass(mode, extra={"scenarios": {"focus": {"b": 80, "k": 5000},
                                                                                  "night_light": {"b": 3, "k": 2200}}})):
        info = await _now_info(page, h)
        for text in expected:
            assert text in info, info


async def test_b57_fallback_in_auto_uses_the_curve(page):
    info = await _now_info(page, _setpoint_hass("auto", None, None))
    assert "%" in info and "K" in info and "not available" not in info


async def _expected_clock(page) -> str:
    return await page.evaluate("() => card._fmt.clock(card._nowMinutes(new Date(card._modeUntil)))")


async def test_rm_f04_end_of_the_scenario_within_a_day(page):
    info = await _show(page, _until_hass("night_light", 3))
    assert f"Night light · until {await _expected_clock(page)} · 3 %" in info
    info = await _show(page, _until_hass("night_light", 3, language="de"))
    assert f"Nachtlicht · bis {await _expected_clock(page)} · 3 %" in info
    assert page.errors == []


async def test_rm_f04_end_more_than_a_day_ahead_shows_the_date(page):
    info = await _show(page, _until_hass("focus", 30, language="de"))
    clock = await _expected_clock(page)
    date = await page.evaluate(
        "() => new Intl.DateTimeFormat('de', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric'})"
        ".format(new Date(card._modeUntil))"
    )
    assert f"Fokus · bis {date} {clock} · " in info


@pytest.mark.parametrize("mode,hours", [("night_light", None), ("auto", 3), ("night_light", -1)])
async def test_rm_f04_no_end_shown(page, mode, hours):
    """No end (duration 0), Auto, or an end that has just passed."""
    info = await _show(page, _until_hass(mode, hours))
    assert "until" not in info


async def test_rm_f04_new_end_with_the_same_scenario_arrives(page):
    await _show(page, _until_hass("night_light", None))
    await _ha_like(page, await page.evaluate("() => window.h"))
    now = lambda: page.evaluate("() => card.shadowRoot.getElementById('now-info').textContent")  # noqa: E731
    assert "until" not in await now()
    await page.evaluate(
        "() => next({'select.mode': {state: 'night_light', attributes: {until: new Date(Date.now() + 2 * 3600e3).toISOString()}}})"
    )
    assert f"until {await _expected_clock(page)}" in await now()
    await page.evaluate("() => next({'select.mode': {state: 'night_light', attributes: {until: null}}})")
    assert "until" not in await now()
    # foreign changes still cost no DOM work (RM-F03)
    await page.evaluate("() => record()")
    await page.evaluate("() => { for (let i = 0; i < 100; i++) next(); }")
    assert await page.evaluate("() => stop()") == {"mutations": 0, "formats": 0}
    assert page.errors == []


async def test_rm_b25_end_a_full_day_ahead_shows_the_date(page):
    await page.evaluate("(h) => { h.callService = () => 0; card.hass = h; }", _until_hass("night_light", None, language="de"))
    now = await page.evaluate("() => Date.parse('2026-10-03T18:27:00Z')")
    # duration 1440: the end is set on the server a moment before the card renders
    day = await page.evaluate(f"() => card._untilText({now} + 1440 * 60000 - 2000, {now})")
    assert day.startswith("bis ") and "." in day.split(" ")[1]  # with the date
    before = await page.evaluate(f"() => card._untilText({now} + 1440 * 60000 - 61000, {now})")
    assert before.count(":") == 1 and "." not in before  # time only (reads as tomorrow)


def _environment_hass(base: str, value: str, status: str, reason: str) -> dict:
    h = _setpoint_hass("auto", value, "4000")
    h["states"]["sensor.tb"]["attributes"] = {
        "base_value": float(base), "environment_status": status, "environment_reason": reason,
    }
    return h


async def test_rm_e01_now_shows_base_and_effective_with_the_reason(page):
    info = await _now_info(page, _environment_hass("80", "35", "active", "daylight_reducing"))
    assert "80 % → 35 %" in info and "daylight" in info, info
    info = await _now_info(page, _environment_hass("80", "35", "hold", "daylight_hold_manual_control"))
    assert "80 % → 35 %" in info and "daylight held" in info, info
    info = await _now_info(page, _environment_hass("80", "60", "fallback", "daylight_sensor_fallback"))
    assert "daylight sensor without value" in info, info


async def test_rm_e01_no_note_when_the_effective_value_is_the_base(page):
    info = await _now_info(page, _environment_hass("80", "80", "active", "daylight_within_deadband"))
    assert "→" not in info and "daylight" not in info and "80 %" in info, info


async def test_rm_e01_older_backend_without_environment_attributes(page):
    info = await _now_info(page, _setpoint_hass("auto", "55", "4000"))
    assert "55 %" in info and "→" not in info and "daylight" not in info, info


async def test_rm_e04_now_shows_the_colour_temperature_of_visual_harmony(page):
    h = _environment_hass("80", "20", "active", "daylight_reducing")
    h["states"]["sensor.tk"]["state"] = "4860"
    h["states"]["sensor.tk"]["attributes"] = {
        "base_value": 6000, "environment_status": "active", "environment_reason": "harmony_warming",
    }
    info = await _now_info(page, h)
    assert "80 % → 20 %" in info and "6,000 K → 4,860 K" in info and "visual harmony" in info, info
    h["states"]["sensor.tk"]["state"] = "6000"
    h["states"]["sensor.tk"]["attributes"]["environment_reason"] = "harmony_no_reduction"
    info = await _now_info(page, h)
    assert "→ 4" not in info and "visual harmony" not in info, info


# ---------------------------------------------------------------- RM-B62
@pytest.mark.parametrize("reason,en,de", [
    ("daylight_hold_sample_old", "daylight held (reading older than 10 min)", "Tageslicht gehalten (Messwert älter als 10 min)"),
    ("daylight_hold_sample_budget", "daylight held (reduction for this reading used up)",
     "Tageslicht gehalten (Absenkung für diesen Messwert ausgeschöpft)"),
])
async def test_rm_b62_hold_of_a_rarely_reporting_sensor_is_named(page, reason, en, de):
    """Review 30.10.2026: the b3 reasons come with status active; the card
    showed only "daylight"."""
    h = _environment_hass("80", "55", "active", reason)
    assert en in await _now_info(page, h)
    h["language"] = "de"
    h["locale"]["language"] = "de"
    assert de in await _now_info(page, h)
    info = await _now_info(page, _environment_hass("80", "80", "active", reason))
    assert "held" not in info and "daylight" not in info, info  # no reduction against the curve


# ---------------------------------------------------------------- RM-F06, RM-B63
def _control_hass(mode="auto", hcl="on", adapt_b="on", adapt_k="on", manual=()):
    h = _environment_hass("80", "80", "active", "daylight_within_deadband")
    h["states"]["select.mode"]["state"] = mode
    h["states"]["sensor.hcl_curve_data"]["attributes"].update({
        "switch_entity_id": "switch.hcl", "adapt_brightness_entity_id": "switch.hcl_adapt_brightness",
        "adapt_color_entity_id": "switch.hcl_adapt_color",
    })
    h["states"]["switch.hcl"] = {"state": hcl, "attributes": {"manual_control": list(manual)}}
    h["states"]["switch.hcl_adapt_brightness"] = {"state": adapt_b, "attributes": {}}
    h["states"]["switch.hcl_adapt_color"] = {"state": adapt_k, "attributes": {}}
    return h


@pytest.mark.parametrize("kwargs,expected", [
    ({}, None),
    ({"hcl": "off"}, "HCL off"),
    ({"hcl": "off", "manual": ["light.a"]}, "HCL off"),
    ({"adapt_b": "off"}, "colour temperature only"),
    ({"adapt_k": "off"}, "brightness only"),
    ({"adapt_b": "off", "adapt_k": "off"}, "adaptation off"),
    ({"manual": ["light.a"]}, "1 light manual"),
    ({"manual": ["light.a", "light.b"]}, "2 lights manual"),
])
async def test_rm_f06_now_shows_whether_the_setpoint_can_take_effect(page, kwargs, expected):
    """User review 30.10.2026 (O18 = A): HCL off, an adapt switch off and
    lights under manual control are shown in the now line."""
    info = await _now_info(page, _control_hass(**kwargs))
    notes = ["HCL off", "only", "adaptation off", "manual"]
    if expected is None:
        assert not any(n in info for n in notes), info
    else:
        assert expected in info, info
        assert "80 %" in info  # the setpoint itself is still shown
    if kwargs.get("hcl") == "off":
        assert "manual" not in info, info


async def test_rm_f06_a_change_of_a_switch_alone_updates_the_line(page):
    await _now_info(page, _control_hass())
    await page.evaluate("""() => {
        const h = card._hass;
        card.hass = { ...h, states: { ...h.states, "switch.hcl": { state: "off", attributes: {} } } };
    }""")
    await frames(page)
    info = await page.evaluate("() => card.shadowRoot.getElementById('now-info').textContent")
    assert "HCL off" in info, info


async def test_rm_f06_older_integration_without_switch_references(page):
    h = _control_hass(hcl="off")
    for key in ("switch_entity_id", "adapt_brightness_entity_id", "adapt_color_entity_id"):
        del h["states"]["sensor.hcl_curve_data"]["attributes"][key]
    info = await _now_info(page, h)
    assert "HCL off" not in info and "80 %" in info, info


async def test_rm_b63_sleep_states_the_setpoint_not_the_lights(page):
    """Sleep: manually controlled lights stay on (by design) - the line names
    the setpoint, not "lights off", and shows the manual exception."""
    info = await _now_info(page, _control_hass(mode="sleep", manual=["light.a"]))
    assert "Sleep" in info and "setpoint off" in info and "1 light manual" in info, info
    assert "lights off" not in info, info


# ---------------------------------------------------------------- RM-O21, RM-F08
async def _release_button(page) -> dict:
    return await page.evaluate("""() => { const b = card.shadowRoot.getElementById('btn-release');
        return {hidden: b.hidden, visible: b.offsetParent !== null, text: b.textContent,
                label: b.getAttribute('aria-label') || ''}; }""")


async def _show_with_calls(page, h: dict) -> str:
    await page.evaluate("(h) => { h.callService = (...a) => window.__calls.push(a); card.hass = h; }", h)
    await frames(page)
    return await page.evaluate("() => card.shadowRoot.getElementById('now-info').textContent")


async def test_rm_o21_manual_note_hands_the_lights_back_after_a_confirmation(page):
    """Persona review 0.9.1 (R6, O21 = B): "N lights manual" is a button; after
    a confirmation it hands all lights back with the existing action."""
    info = await _show_with_calls(page, _control_hass(manual=["light.a", "light.b"]))
    button = await _release_button(page)
    assert not button["hidden"] and button["visible"] and button["text"] == "2 lights manual", button
    assert "back to HCL" in button["label"], button
    assert "2 lights manual" in info and "80 %" in info, info
    # declined: no call
    await page.evaluate("() => { window.confirm = () => false; card.shadowRoot.getElementById('btn-release').click(); }")
    await frames(page)
    assert await page.evaluate("() => window.__calls.length") == 0
    # confirmed: set_manual_control for the whole instance, addressed through
    # the HCL switch (same permissions as releasing it anywhere else)
    await page.evaluate("() => { window.confirm = () => true; card.shadowRoot.getElementById('btn-release').click(); }")
    await page.wait_for_function("() => window.__calls.length === 1")
    assert await page.evaluate("() => window.__calls[0]") == [
        "hcl_lighting", "set_manual_control", {"entity_id": "switch.hcl", "manual_control": False},
    ]
    assert page.errors == []


@pytest.mark.parametrize("kwargs", [{}, {"hcl": "off", "manual": ["light.a"]}])
async def test_rm_o21_no_button_without_manual_control(page, kwargs):
    await _show_with_calls(page, _control_hass(**kwargs))
    button = await _release_button(page)
    assert button["hidden"] and not button["visible"], button


async def test_rm_o21_a_failed_hand_back_is_shown(page):
    h = _control_hass(manual=["light.a"])
    await page.evaluate("""(h) => { h.callService = async () => { throw new Error('Unauthorized'); };
        card.hass = h; window.confirm = () => true; }""", h)
    await frames(page)
    await page.evaluate("() => card.shadowRoot.getElementById('btn-release').click()")
    await page.wait_for_function("() => card.shadowRoot.getElementById('status').textContent.includes('Unauthorized')")
    status = await _status(page)
    assert "Handing back to HCL failed: Unauthorized" in status["text"], status


async def test_rm_f08_instance_without_lights(page):
    """Persona review 0.9.1 (R5): a target that resolves to no light (e.g. an
    empty area) is shown; an older integration without the attribute shows nothing."""
    h = _control_hass()
    h["states"]["switch.hcl"]["attributes"]["target_entities"] = []
    info = await _now_info(page, h)
    assert "no lights" in info, info
    h["states"]["switch.hcl"]["attributes"]["target_entities"] = ["light.a"]
    assert "no lights" not in await _now_info(page, h)
    del h["states"]["switch.hcl"]["attributes"]["target_entities"]
    assert "no lights" not in await _now_info(page, h)


@pytest.mark.parametrize("mode,shown", [("focus", True), ("cleaning", True), ("night_light", False), ("auto", False)])
async def test_rm_f08_scenario_with_fixed_values_names_the_paused_daylight_control(page, mode, shown):
    """Persona review 0.9.1 (R3): Focus has fixed values, the daylight
    compensation does not act - the now line says so (only when it is set up)."""
    h = _environment_hass("80", "80", "bypassed", "daylight_scenario_bypass")
    h["states"]["select.mode"]["state"] = mode
    info = await _now_info(page, h)
    assert ("without daylight control" in info) is shown, info
    h["language"] = "de"
    h["locale"]["language"] = "de"
    assert ("ohne Tageslichtregelung" in await _now_info(page, h)) is shown
    # without the daylight compensation (no environment attributes): nothing
    plain = _setpoint_hass(mode, "80", "4000")
    assert "daylight control" not in await _now_info(page, plain)


async def test_rm_f08_preview_tooltip_names_what_ends_the_preview(page):
    await _set_hass(page, "auto")
    title = await page.evaluate("() => card.shadowRoot.getElementById('btn-test').title")
    assert "reload of the integration" in title and "Save" in title, title


_EDITOR = """async ([h, fail]) => {
    window.__edCalls = [];
    h.callService = async (...a) => { window.__edCalls.push(a); if (fail) throw new Error('Unauthorized'); };
    const ed = window.__ed || (window.__ed = customElements.get('hcl-curve-card').getConfigElement());
    document.body.appendChild(ed);
    ed.setConfig({type: 'custom:hcl-curve-card', entity: 'sensor.hcl_curve_data'});
    ed.hass = h;
}"""


async def _editor_toggle(page, h, fail=False):
    await page.evaluate(_EDITOR, [h, fail])
    return page.locator("hcl-curve-card-editor #brightness-only")


async def test_brightness_only_toggle_in_card_config_follows_confirmed_state(page):
    h = _control_hass(adapt_k="on")
    switch = h["states"]["sensor.hcl_curve_data"]["attributes"]["adapt_color_entity_id"]
    toggle = await _editor_toggle(page, h)
    assert not await toggle.is_checked()
    assert "all lights" in await page.locator("hcl-curve-card-editor #brightness-only-help").text_content()
    await toggle.click()
    assert await page.evaluate("() => window.__edCalls") == [["switch", "turn_off", {"entity_id": switch}]]
    # the switch state has not changed yet: the checkbox follows the confirmed state
    assert not await toggle.is_checked()
    assert not await page.evaluate("() => card.shadowRoot.getElementById('brightness-only')")  # not in the card
    off = _control_hass(adapt_k="off")
    toggle = await _editor_toggle(page, off)
    assert await toggle.is_checked()
    await _show_with_calls(page, off)
    assert not await page.locator("#chartK").is_visible()
    assert not await page.locator("#in-k").is_visible()
    assert not await page.locator("#color-bar-gradient").is_visible()
    assert "K" not in await page.locator("#now-info").text_content()
    warnings = await page.evaluate("() => card._validationResult.warnings")
    assert not any(w.get("targetChart") == "k" for w in warnings)
    await _show_with_calls(page, _control_hass(adapt_k="on"))
    assert await page.locator("#chartK").is_visible()
    assert page.errors == []


async def test_brightness_only_toggle_error_is_visible(page):
    toggle = await _editor_toggle(page, _control_hass(adapt_k="on"), fail=True)
    await toggle.click()
    await page.wait_for_function("""() => document.querySelector('hcl-curve-card-editor').shadowRoot
        .getElementById('brightness-only-error').textContent.includes('Unauthorized')""")
    assert not await page.locator("hcl-curve-card-editor #brightness-only").is_checked()
    assert page.errors == []


@pytest.mark.parametrize("mode,expected", [
    ("auto", "Hand the manually controlled lights (2) back to HCL now? They get the HCL values at once."),
    ("sleep", "Hand the manually controlled lights (2) back to HCL now? In Sleep they are switched off."),
])
async def test_rm_f09_hand_back_question_names_number_and_sleep_consequence(page, mode, expected):
    """Neubewertung 0.9.2 (B2): in Sleep handing back switches the lights off -
    the question says so and names the number of lights."""
    await _show_with_calls(page, _control_hass(mode=mode, manual=["light.a", "light.b"]))
    await page.evaluate("""() => { window.__asked = null;
        window.confirm = (q) => { window.__asked = q; return false; };
        card.shadowRoot.getElementById('btn-release').click(); }""")
    assert await page.evaluate("() => window.__asked") == expected
    assert await page.evaluate("() => window.__calls.length") == 0
