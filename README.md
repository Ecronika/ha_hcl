# HCL Lighting for Home Assistant

A **Human Centric Lighting (HCL)** custom integration for Home Assistant that adjusts your lights' brightness and colour temperature throughout the day along a daily curve, inspired by the recommendations of DIN SPEC 67600 / DIN/TS 67600.

🇩🇪 [Deutsche Kurzanleitung](README.de.md)

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Ecronika/ha_hcl.svg)](https://github.com/Ecronika/ha_hcl/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

![The HCL curve card: scenario chips, the values HCL sends now (here lowered by daylight) and the daily curve of brightness and colour temperature](https://raw.githubusercontent.com/Ecronika/ha_hcl/main/docs/images/card_en.png)

## ⚡ Quick start
1. **Install** with HACS: search for **HCL Lighting**, download it, restart Home Assistant (details: [Installation](#-installation)).
2. **Add an instance** per room or zone: Settings → Devices & services → Add integration → **HCL Lighting**; choose the lights (entities, areas, labels …) and your wake and sleep time.
3. **Add the card** to a dashboard (**HCL Curve Card**) to see what HCL does and to edit the curve.
4. **Done**: lights that are on follow the curve; switched on, they get the current values at once. Changing a light yourself pauses HCL for that light.
5. **Optional**: a lux sensor for the [daylight compensation](#4-daylight-compensation-optional), scenarios (Focus, Relax, Night light …) on the card or in automations.

**Coming from Adaptive Lighting?** See [Switching from Adaptive Lighting](#-switching-from-adaptive-lighting).

## 💡 What HCL Lighting does differently
- **Your own daily curve**: drawn and checked in the card instead of a fixed formula; the default curve comes from your wake and sleep time.
- **Real daylight control**: an indoor lux sensor dims the lights when there is daylight (a closed loop with limits, not an on/off threshold).
- **Manual control you can follow**: a light you change yourself stays as you set it and returns to HCL later; the card shows how many lights are paused.
- **Never switches a light on**: presence, buttons and automations decide *when* there is light, HCL decides *how* it looks – it works next to any presence automation.
- **Setpoint sensors** for KNX/DALI gateways and other systems, German and English, Home Assistant 2024.12 or newer.

## ✨ Features

### 🎨 Interactive Dashboard Card
- **Visual Editor**: Edit brightness and colour temperature on an interactive, touch-friendly chart.
- **Editing**: Drag points, add points (➕ button or double-click in the chart), delete the selected point (➖ button or Del key), enter exact values (time, %, K) and undo changes (↶ button or Ctrl+Z). Points always stay in chronological order.
- **Brightness only**: the checkbox in the card configuration (dashboard edit mode → edit the card) turns off the instance's **Adapt colour temperature** switch at once (it is not part of the card configuration, *Cancel* does not undo it). It hides colour-temperature editing, the colour bar and colour-related validation; the saved colour curve is kept for when you enable colour adaptation again. This applies to all lights in the instance.
- **Sun-relative points**: select a point and choose its **Time anchor**: fixed time, sunrise, sunset, civil, nautical or astronomical dawn and dusk, solar noon or solar midnight. **Offset (min)** moves it before (negative) or after (positive) the event, including across midnight. Sun times are recalculated daily from Home Assistant's configured location and time zone, also during Preview. Dragging a sun-relative point changes its offset. Sun-relative points show a sun mark and ring. If an event does not occur that day (e.g. polar night, or astronomical twilight on summer nights from about 49° latitude, nautical from about 55°), the point uses its stored time and the card warns.
- **Crossing points**: a sun-relative point keeps its order relative to the other points as drawn. When its sun time moves past (or onto) another point, e.g. a fixed point at 07:00 and a point at sunrise drawn after it while sunrise moves to 06:45, one of the two is ignored until the sun time moves back. The card shows an ignored point hollow and dashed, with a note in the editor and the messages. **When a sun time crosses a fixed point** decides which one stays, separately for the morning (fixed point before 12:00) and the afternoon/evening: *Prefer sun times over fixed times* (default, the fixed point is ignored) or *Prefer fixed times over sun times*. Each choice is only shown when it can matter: that half of the day has both a fixed point and a sun-relative point (or one of its fixed points is crossed today). The settings are saved with the curve. If two sun-relative points ever cross (only possible with large offsets), the later one as drawn is ignored. **Preview sun times for** (shown with sun-relative points) picks another day, e.g. in winter, and shows the curve with that day's sun times, including which points would be ignored; *Today* returns to today. This is only a preview: the lights keep following today's sun times and nothing needs to be saved.
- **Now marker**: A line shows the current time (in the Home Assistant time zone); below the scenario chips the active scenario with its end (e.g. "until 07:00") and the values HCL sends now are shown (scenario and brightness limits included; from the setpoint sensors, "target values not available" while they have no value). With the daylight compensation the line shows the curve or scenario value and the effective value, e.g. "80 % → 35 % · 4000 K · daylight" (also "daylight held", with the reason for a sensor that reports rarely, and "daylight sensor without value"). It also says whether the values can take effect: "HCL off", "brightness only" or "colour temperature only" (an adapt switch off), "adaptation off" (both off), "no lights" (the target resolves to no controllable light right now, e.g. an empty area) and the number of lights under manual control (e.g. "2 lights manual" – a tap hands them back to HCL after a confirmation); in Sleep it shows "setpoint off" (manually controlled lights stay on), in Focus, Relax and Cleaning with the daylight compensation set up "without daylight control" (fixed values).
- **Scenario chips**: switch the scenario directly in the card. The curve can be edited in every scenario; it only applies in Auto.
- **Views**: full (default) or compact (`view: compact`: status and scenario chips, the editor opens on demand). The card has a visual editor and adapts to narrow columns (from 240 px) and Sections dashboards. In Sections dashboards keep the height on "auto": the height of the card changes with its content (editor open or closed, hints); with a fixed height the card scrolls inside.
- **Title**: the name of the instance (rename the entry under Settings → Devices & services, e.g. "Kitchen"), or `title:` in the card configuration.
- **Keyboard**: selected point: ↑/↓ value (PgUp/PgDn in larger steps), ←/→ time, Home/End minimum/maximum value, Shift = larger steps, Del/Backspace delete.
- **Screen readers**: every point is a slider ("Brightness point 1, 07:00, 30 %"); adjust its value with the slider gesture of the screen reader, or select it and enter time and values in the fields below the charts.
- **Preview, Save, Revert**: **Preview** sends the unsaved curve to the lights until it is saved or reverted or the integration is reloaded (reloading the browser page does not end it), **Save** stores it (without reloading the integration), **Revert** loads the saved curve. Save is confirmed by Home Assistant; errors are shown in the card and the changes stay marked as unsaved. While the lights follow an unsaved preview, the card shows a hint.
- **Default curve**: the button **Default curve** loads the default curve for the wake and sleep time of the instance into the editor. Saving it unchanged removes your own curve: the default curve then follows the wake and sleep time again. Up to 0.7 the card had fixed presets instead.
- **Wake and sleep time**: the editor shows them ("Wake 07:00 · Sleep 22:00"); they are set with their entities, not in the card (see [Wake and sleep time](#wake-and-sleep-time)).
- **Live Validation**: Immediate hints on implausible curves (e.g. bright, cold light at night; night = sleep time to wake time).
- **Language and theme**: German/English texts following the Home Assistant language, time and number format of the Home Assistant profile; colours follow the active (light or dark) theme.
- **Unsaved changes are kept**: if the curve is changed elsewhere (another browser, a service call) while you edit, the card keeps your draft and offers to load the other curve.

### 🧬 Curve
- **PCHIP Interpolation**: Monotone cubic interpolation for smooth transitions without overshooting.
- **Default curve** (generated from the wake and sleep time; values for 07:00 / 22:00):
    - **Morning**: 30 % / 3000 K at wake time, 90 % / 4500 K 20 minutes later, 100 % / 5000 K after one hour – the morning light is bright soon.
    - **Day**: 100 %, the colour temperature rises to 6000 K five hours after wake time and returns to 5000 K four hours before sleep time. No midday dip.
    - **Evening**: from three hours before sleep time down to 10 % / 2200 K at sleep time.
    - **Night**: 5 % / 2200 K from 15 minutes after sleep time until wake time (orientation light; HCL never switches a light on).
    - The values are engineering choices between glare and effect; no standard defines them. A day shorter than about 9 hours gets the curve scaled to its span.

### 🧠 Control
- **Manual control**: HCL pauses a light when you change it yourself and resumes later (see [Manual control](#manual-control)).
- **Brightness and colour temperature separately**: Two switches per instance let HCL adapt only the colour temperature, only the brightness or both.
- **Traffic Control**: Updates are only sent when the values change noticeably (brightness > 1 %, colour temperature > 50 K); a light that cannot reach a value gets it at most three times (then every 15 minutes).
- **Instant-On**: Lights receive the HCL values right after they are switched on, without transition (a light switched on during Sleep counts as manual control).
- **Daylight compensation** (optional): an indoor lux sensor lowers the brightness in Auto when there is enough daylight; with *Visual harmony* (optional) the colour temperature then gets softly warmer (see [Daylight compensation](#4-daylight-compensation-optional)).
- **Setpoint sensors**: the values HCL sends now, as sensors for automations and gateways (see [Recipes](#recipes)).
- **Services**: apply now, set or release manual control, set a scenario with a duration, read the curve (see [Services](#services)).
- **Diagnostics and logbook**: diagnostics download on the integration page (without the instance name; entity, device, area, floor and label IDs replaced by pseudonyms such as `light.redacted_1`, manual control as its age in minutes; curve and wake/sleep times remain for troubleshooting; from Home Assistant 2025.8 on, Home Assistant adds the repair issues of the integration, whose IDs and texts can contain light or lux sensor IDs and instance names – review the download before sharing it publicly); logbook entries and an event when a light starts or stops being under manual control.
- **Capabilities**: Lights with colour temperature are always driven by it, limited to the range they can reach (also RGBCCT lights: no colour jump at the range limit, no RGB white; a light that is in a colour mode, e.g. left there by the XY simulation up to 0.7, is brought back to colour temperature). Lights with colour but without colour temperature (XY, HS, RGB, RGBW, RGBWW) get it through an XY simulation (supported range of the curve: 2000–7000 K).

---

## 🚀 Installation

### 1. Install via HACS
HCL Lighting is in the HACS default list:

[![Open HCL Lighting in HACS in your Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Ecronika&repository=ha_hcl&category=integration)

1. Open HACS in Home Assistant (or use the button above).
2. Search for **HCL Lighting**, open it and click **Download** (older HACS versions: **Install**).
3. **Restart Home Assistant**.

An installation added earlier as a custom repository needs no change.

### 2. Add Integration
1. Go to **Settings** → **Devices & Services** → **Add Integration**.
2. Search for **"HCL Lighting"**.
3. Name your instance (e.g. "Living Room"), select the lights (at least one target) and set the wake and sleep time. Targets can be entities, devices, areas, floors or labels; light groups are expanded to their members. Lights that are added to a selected area, device, floor or label later are picked up automatically. Areas, devices, floors and labels are resolved by Home Assistant itself, with the rules of the installed version (the same as for light actions). Typically hidden lights and configuration/diagnostic lights reached through a device or area (e.g. status LEDs of wall switches) are skipped, a light assigned to its own area belongs to that area, not to the area of its device, and on versions with child devices a device includes them. Details follow the installed version, e.g. whether a configuration/diagnostic light that carries a selected label itself is included. Lights given directly are always used (light groups and Hue room/zone groups that list their lights are expanded to their members; Hue groups without a member list are skipped).

**Requirements**: Home Assistant **2024.12** or newer.

### 3. Setup Dashboard Card
Edit a dashboard → **Add card** → search for **HCL Curve Card**. The visual editor lets you pick the instance and the view. After an instance has been added, a one-time notification shows the YAML with the exact entity ID.

**YAML**:
```yaml
type: custom:hcl-curve-card
entity: sensor.hcl_lighting_curve_data
```
The sensor is named `sensor.<instance name>_curve_data` (e.g. `sensor.living_room_curve_data`). Optional: `view: compact`, `title: Kitchen` (default: name of the instance).

**Card resource**: registered automatically when Lovelace resources are managed in the UI (storage mode), as `/hcl_lighting_static/hcl-curve-card.js?v=<version>`; an update replaces the entry. In YAML mode add it yourself:
```yaml
lovelace:
  resources:
    - url: /hcl_lighting_static/hcl-curve-card.js
      type: module
```
**Manual installation without HACS**: copy `custom_components/hcl_lighting` into the `custom_components` folder of your configuration and restart Home Assistant.

**Removing the integration**: the card resource stays in the dashboard resources (Settings → Dashboards → ⋮ → Resources); delete it there if you no longer use the card.

**After an update** of the integration, reload the dashboard page in the browser without cache (Ctrl+F5, on a Mac Cmd+Shift+R; in the companion app, reset the frontend cache in the app settings) so the new card version is loaded.

**Verify a local installation**: download diagnostics from the integration entry and check `integration_manifest.version`; it should be `0.10.0b6`. If the version is older, copy the complete `custom_components/hcl_lighting` folder again, restart Home Assistant and clear the frontend cache. HACS updates can overwrite a manual installation.

---

## ⚙️ Configuration

Open **Configure** on the integration entry. The options have four pages.

### 1. HCL Lighting options (curve and lights)
*   **Lights to control**: at least one target (entities, devices, areas, floors, labels).
*   **Minimum/Maximum brightness**: Global limits for the curve (1–100 %, minimum lower than maximum; default 3–100 %; instances set up before 0.8.0 keep their minimum, 10 % if it was never changed). Curve values outside the limits are clipped to them; the dashboard card shades the clipped ranges and shows the effective brightness as a dashed line. Focus, Relax and Cleaning also stay within the limits; Sleep and Night light do not (they are meant to be darker than a daytime minimum).
*   **Compatibility mode (slow/complex lights)**: Enable this if your lights flash or stutter during updates, e.g. IKEA TRÅDFRI (they fade only one value per command and ignore further commands during a colour fade). It sends brightness and colour in two separate commands: lights with colour temperature get it without transition (transition 0, so no default transition of a light profile or of the light's integration applies; if the colour temperature changes more than the brightness, the whole update is sent without transition), lights driven by the XY simulation fade only the larger of the two changes; the second command is only sent if the light is still on and was not changed by hand meanwhile. If that fails, the values are sent once without transition (logged once as a warning until the two-step command works again). It applies to updates with a transition; the values sent right after a light is switched on and updates without transition are always one command.

The **wake time** (start of the active day, default 07:00) and the **sleep time** (end of the day, default 22:00) are asked for when an instance is added; afterwards they are entities of the instance and no longer part of the options (see [Wake and sleep time](#wake-and-sleep-time)). Saving the options keeps the times and a curve saved in the card. **REVERT** in the card only discards unsaved card edits and reloads the last saved curve.

### 2. Updates and manual control
| Option | Default | Meaning |
|---|---|---|
| Return to HCL after manual control | 240 min | 0–1440 min; 0 = HCL never takes a paused light back automatically |
| Switching a light off ends manual control | on | Off: a paused light stays paused when it is switched off and on again. A light that is unavailable for up to 5 minutes (restart, radio dropout) stays paused; a longer gap counts as switched off |
| Keep manual control across restarts | off | On: paused lights stay paused after a Home Assistant restart |
| Keep values of turn-on commands | off | On: a light switched on through Home Assistant with its own brightness or colour (scene, automation, voice, app) keeps these values; it then counts as manually controlled (back to HCL after the return time or when switched off and on) |


The collapsed section **Advanced: timing** holds the timing options; they rarely need a change:

| Option | Default | Meaning |
|---|---|---|
| Update interval | 27 s | Time between two update cycles (15–300 s) |
| Transition of updates | 20 s | 0–300 s, must be shorter than the update interval; lights without transition support ignore it |
| Transition when the scenario changes | = transition of updates | 0–300 s; also used when a timed scenario ends; may be longer than the update interval (the lights are left alone until it has finished) |

A light that is switched on gets the values at once, without transition (the option "Transition when switched on" of 0.6/0.7 was removed in 0.8.0).

### 3. Scenarios
Brightness (1–100 %) and colour temperature (2000–7000 K) of **Focus** (100 % / 5500 K), **Relax** (40 % / 2700 K), **Cleaning** (100 % / 4000 K) and **Night light** (3 % / 2200 K), plus a **duration** (0–1440 min) after which Focus, Relax and Cleaning return to **Auto** (0 = until changed). Sleep and Night light return to Auto at the next wake time. A `duration` given to `hcl_lighting.set_scenario` replaces the default end of any scenario (`duration: 0`: until changed).

### 4. Daylight compensation (optional)
An indoor **lux sensor** lowers the brightness in **Auto** when there is enough daylight (measured closed loop). It controls the total illuminance at the sensor (daylight plus the lights), so it also dims when the lights alone exceed the target; the target is not always reached (see the limits below). Off after an update or a new installation.

*   **Lux sensor** (device class illuminance) and **target illuminance at the sensor** (50–2000 lx) are required when it is on. The target is a control value at the sensor position, not a lighting standard value (a workplace still has to be planned and measured on its own).
*   The brightness is **never above the curve** and **never below the minimum brightness**; the **colour temperature is not changed** (except by the optional *Visual harmony*, below). HCL still never switches a light on or off.
*   **Only in Auto**: in a scenario (Focus, Relax, Cleaning, Night light, Sleep) the scenario values apply; the reduction is kept and used again when Auto returns within 2 hours.
*   The reduction changes **at most 11 % points per minute** (independent of the update interval up to 60 s; with a longer interval at most 11 % points per update, so it follows more slowly), less for small deviations; a **smoothing** of the sensor value (60 s) and a **dead band above the target** (5 % of the target, at least 20 lx) prevent small reductions. Below the target the brightness is raised again (too dark is worse than a little too bright); only if raising just below the target made the room too bright at once (a sensor that sees the lights strongly), HCL does not repeat it until the room is clearly darker.
*   **No change while it has no effect**: while all lights that are on are manually controlled (or returning to HCL), while *Adapt brightness* is off and while *HCL active* is off, the reduction is held. After more than 2 hours it starts again (from the brightness the lights had in Auto, or from the curve). Lights that are off keep following the daylight, so a light switched on starts dimmed.
*   **Sensor without a value** (unavailable, unknown, not a number, or no report for 60 min): the reduction is held for 5 minutes, then the brightness returns slowly to the curve. A single bad value changes nothing. For sensors that report only on a change, set *Sensor stale after* to 0.
*   **Sensor that reports rarely**: a reduction needs a fresh value – a report older than 10 minutes lowers the brightness no further, and one report lowers it by at most 25 % points (a lower curve does not count); a new report continues, raising is always possible. A repeated identical value counts as a new report only if Home Assistant records it (MQTT sensors such as Zigbee2MQTT record only a changed value). So a short bright spell does not darken the room for as long as the sensor stays silent (some motion sensors report the illuminance only about every 50 minutes without motion). With such a sensor the light follows lasting daylight in steps, and a reduction is undone only by a new, darker report (without one only after *Sensor stale after*, 60 minutes, plus the 5-minute grace); a sensor that reports at least every few minutes, in steps smaller than the dead band, works best. *Sensor stale after* 0 switches off both the stale check and these two limits.
*   **Restart and reload**: the reduction is stored (at most every 5 minutes, and when Home Assistant stops) and used again if it is at most 2 hours old; otherwise HCL starts from the brightness the lights had in Auto (after a reload or a long pause) or from the curve (after a restart, as the origin of the light values is not stored). No jump to the curve after saving the options.
*   **Sensor position**: the sensor should see the room, not the lights directly. A sensor the lights shine on strongly (e.g. 100 lx more per percent of brightness) can make the brightness swing by a few percent; a slow sensor makes this worse. One instance per lighting zone with its own sensor; a sensor used by several active instances shows a repair issue.
*   The target sensors show the effective value; their attributes `base_value` (curve or scenario), `environment_status` and `environment_reason` explain it, the target brightness also has `reason_codes`, `measured_lux`, `filtered_lux`, `target_lux`, `cap_pct` and `sensor_age` (not stored in the history). The card shows e.g. "80 % → 35 % · 4000 K · daylight".

**Visual harmony** (optional, beta, only with the daylight compensation): when the daylight has lowered the brightness far below the curve, the cool colour temperature of the curve would look odd with the little electric light left. *Visual harmony* (*Balanced* or *Strong*, default *Off*) then limits the colour temperature softly towards warmer light – a comfort heuristic, not a lighting standard or health function.

*   It acts only on a **real reduction** by the daylight compensation (brightness relative to the curve; from about 15 % reduction on, fully from 70 %); a room that is dark by its own curve or limits is not made warmer. **Never cooler than the curve**, only in **Auto**, not at night.
*   Only its own correction changes slowly (towards warmer at most 5 mired per minute, back at most 10; with an update interval above 60 s at most this per update, so more slowly); the curve itself is followed at once. Example: curve 100 % / 6500 K, daylight reduction to 20 %, *Balanced*: about 4850 K.
*   **Weather entity** (optional): the outdoor light (position of the sun and weather: sun, clouds, fog, rain) refines the influence – a clear sky strengthens it, twilight or a low sun weakens it. Empty: the only weather entity, if there is exactly one, otherwise only the position of the sun. The weather of the provider describes the region, not a cloud in front of your window; with many weather providers an overcast winter day counts as *dark overcast*. No forecast is requested and no network access is made.
*   While *Adapt brightness* is off it does nothing; while *Adapt colour temperature* is off the correction is held. Saving the options continues with the current correction (no jump); after a restart it starts at the current target.
*   The target colour temperature shows `base_value`, `environment_reason` (e.g. `harmony_warming`), `harmony_delta_mired`, `daylight_character`, `outdoor_quality` and `outdoor_confidence` (not stored in the history); the card shows e.g. "100 % → 20 % · 6500 K → 4850 K · daylight · visual harmony".

The collapsed section **Advanced: daylight control** holds dead band, smoothing, response band (deviation that uses the full rate; empty: the target, at least 50 and at most 300 lx – an entered value is used instead), maximum rate, *sensor stale after* (3600 s) and the grace for a missing sensor value (300 s).

### Notes on lights
Some bulbs have firmware limits that HCL cannot fix, but the options can work around them:
*   **IKEA TRÅDFRI** (and similar): enable the **compatibility mode** (see above).
*   **Lights that keep glowing after Sleep**: Sleep switches the lights off with the *transition when the scenario changes*. Some bulbs stay at their minimum level when switched off with a transition (reported for IKEA and AwoX/EGLO) while Home Assistant shows them off. Set this transition to 0 s.
*   **Lights that switch themselves back on** (reported for Sengled): switched off during a long transition, they may continue it. Use a short *transition of updates*.
*   **Previous colour visible when switching on**: HCL sends its values when the light reports on, so the light shows its previous values for a moment. To avoid that, switch it on with the HCL values (see *Recipes*). With ZHA, the option "Enhanced light transition" keeps such a command with a transition from fading from the previous colour.
*   **Actuators with their own dimming limits** (KNX/DALI dimming actuators, dimmer modules with a minimum or maximum dimming value): set *Minimum brightness*, *Maximum brightness* and *Night light: brightness* to these limits. A light that cannot reach a value gets the same command at most three times in a row (the command and two repeats, so a lost radio command is sent again), then HCL waits until the value or the light changes and only tries again every 15 minutes. A command that fails with an error is tried again in every update, as before.
*   **Smart bulbs behind a normal wall switch**: if the bulb loses power while Home Assistant still shows it on (Zigbee2MQTT without availability check or before its timeout, ZHA before the timeout for mains-powered devices), it reports its power-on values when power returns. HCL cannot tell that from someone changing the light and treats it as manual control until the return time (default 4 hours). Remedies: enable availability with a short timeout (a gap of more than 5 minutes then counts as switched off, and the bulb gets the HCL values when it comes back), keep the bulb powered (smart switch in detached mode) or use a shorter return time. Bulbs that come back on together get the HCL values at once; a command a bulb misses while it starts up is sent again in the next update.
*   **Emergency and safety lighting**: do not include it in the targets. With areas, floors or labels, hide such a light in Home Assistant (hidden lights reached through an area or device are skipped) or select the lights individually or with a label of their own. HCL never switches a light on, but it would dim one that is on.
*   **Sleep or Night light in children's and care rooms**: a light switched on during Sleep stays on (manual control) until the return time or – without *Keep manual control across restarts* – until Home Assistant restarts; HCL then switches it off. Where light may be wanted at night, use Night light or enable that option.
*   **Lights that can only be switched** (relay actuators, plugs, a switch shown as a light): HCL adapts nothing on them – the curve, Night light and the scenarios do not change them; Sleep switches them off like every light (since 0.9.3). Likewise, *Adapt colour temperature* alone does nothing on lights that can only be dimmed. The card shows "no lights" only when the target resolves to no light at all.
*   **Hue room and zone groups** that list their lights are expanded to them; groups without a member list (Hue bridges with the older v1 API) are skipped – select their lights or their area. A skipped group is named in the log.

---

## 📖 Usage

Each instance is a device with these entities (IDs of new installations; existing installations keep their entity IDs, only the displayed names change):

| Entity | Example ID | Purpose |
|---|---|---|
| HCL active | `switch.living_room_hcl_active` | HCL on/off. Disabling this entity stops the instance (the actions `apply`, `set_manual_control` and `set_scenario` then report it). Attribute `manual_control` lists the paused lights. Its attributes (`manual_control`, `target_entities`, `calculated_*`) are live values and not stored in the history; the history of the values is in the target sensors, manual control in the logbook. |
| Adapt brightness | `switch.living_room_adapt_brightness` | Off: HCL leaves the brightness alone (Sleep still switches lights off) |
| Adapt colour temperature | `switch.living_room_adapt_colour_temperature` | Off: HCL leaves the colour temperature alone |
| Scenario | `select.living_room_scenario` | Auto, Sleep, Night light, Focus, Relax, Cleaning (also the chips of the card). Attribute `until`: end of a timed scenario. |
| Wake time | `time.living_room_wake_time` | Start of the active day (configuration entity, see [Wake and sleep time](#wake-and-sleep-time)) |
| Sleep time | `time.living_room_sleep_time` | End of the day (configuration entity) |
| Target brightness | `sensor.living_room_target_brightness` | Brightness HCL sends now (%, scenario, limits and daylight compensation included; Sleep 0 %) |
| Target colour temperature | `sensor.living_room_target_colour_temperature` | Colour temperature HCL sends now (K; Visual harmony included) |
| Curve data | `sensor.living_room_curve_data` | Data for the card (state: time of the last change of the curve, the scenario or an adapt switch). Attributes include `instance` (name of the instance, card title), `preview_active` (the lights follow an unsaved preview), `wake_time`, `sleep_time` and `default_points` (default curve for these times, used by the card's **Default curve** button). |

The name part of the IDs follows the language Home Assistant used when the entity was created (e.g. `_hcl_aktiv` in German).

### Scenarios
*   **Auto**: follow the curve.
*   **Focus / Relax / Cleaning**: fixed values (configurable, optionally with a duration), within the min/max brightness.
*   **Guest** was removed in 0.9.0 (deprecated since 0.8.0): switch *HCL active* off instead. An instance that was left in Guest starts in Auto with *HCL active* off.
*   **Sleep**: lights that are on when Sleep is selected are faded off. A light switched on manually during Sleep counts as manual control and stays on until it is switched off (or the timeout expires).
*   **Night light**: dim, warm light (default 3 % / 2200 K). Lights that are on, or are switched on during the night, get these values; HCL never switches a light on or off.

Sleep and Night light end at the next wake time (back to Auto); a new wake time moves this end (an end given with `duration` stays). The setpoint sensors show the values independently of the adapt switches and of manual control. A scenario change is sent with the *transition when the scenario changes*.

### Manual control
HCL pauses a light (only this light; the HCL switch stays on) when
*   Home Assistant changes its brightness or colour with a command that does not come from HCL (app, dashboard, scene, automation, voice assistant), or
*   the light reports values that differ from HCL's values (e.g. changed with a wall switch or the manufacturer's app): brightness > 2 %, colour temperature > 100 K, XY colour > 0.05.

Changes of an attribute that HCL does not adapt (see the two adapt switches) do not pause the light. A light that is unavailable or unknown for up to 5 minutes (restart, radio dropout, bridge restart) stays paused; a longer gap counts as switched off.

A paused light returns to HCL when it is switched off and on again (with "Switching a light off ends manual control", the default), or automatically after the configured time (default 4 hours, counted from the last change by hand; reports of the light without a change, e.g. link quality, do not restart it) if it is still on, with a smooth 3-minute transition during which the normal updates leave the light alone (a scenario change, a curve change or switching the light off end it early); HCL never switches a light on. Paused lights stay paused when the curve or the options are saved, and optionally across restarts.

By default a light that is switched on receives the HCL values immediately, even if the turn-on command contained its own values (HCL decides the turn-on values). Enable **Keep values of turn-on commands** to keep them instead (scenes and automations take precedence); the light then counts as manually controlled. The card hands all manually controlled lights back with a tap on "N lights manual" (after a confirmation); single lights with `hcl_lighting.apply` or `hcl_lighting.set_manual_control` with `lights`.

### Services
| Service | Fields | Effect |
|---|---|---|
| `hcl_lighting.apply` | `entity_id` (any entity of the instance), `lights` (optional), `transition` (s, optional), `release_manual_control` | Sends the current values now to the lights that are on. The lights of the instance are resolved at the time of the call (areas, devices, labels, groups), also while *HCL active* is off. Never switches a light on; paused lights are skipped unless `release_manual_control: true`. A transition longer than the update transition is not interrupted by the update cycles. Sends the values at the time of the call; ends with an error if a light command failed or a light did not answer within 10 s (the other lights are updated). |
| `hcl_lighting.set_manual_control` | `entity_id`, `lights` (optional, default all), `manual_control` (default `true`) | Pauses the lights or hands them back to HCL |
| `hcl_lighting.set_scenario` | `entity_id`, `scenario`, `duration` (min, optional; 0 = until changed) | Sets the scenario; a duration overrides the configured end |
| `hcl_lighting.get_curve` | `entity_id`, `date` (optional) | Response data: `points` (active curve), `saved_points` (own curve saved in the card, stretched to the current wake and sleep time; `null` without an own curve), `preview_active`, `wake_time`, `sleep_time`, `date` and `sun_event_times` (solar times of `date`, default today; `null` for an event that does not occur) |
| `hcl_lighting.update_curve` | see [Technical Details](#-technical-details) | Used by the card |

**Permissions**: changing the wake or sleep time needs control of the time entity (checked by Home Assistant) and of every light of the instance, like an adapt switch. For a user with restricted permissions, the writing actions (`apply`, `set_manual_control`, `set_scenario`, `update_curve`) need control of the given HCL entity, of the instance's *HCL active* switch (and of the scenario select for `set_scenario`) and of the lights given in `lights`; `get_curve` needs read access. An action that sends the HCL values to the lights at once also needs control of every light of the instance, as if the user switched them directly: `apply` without `lights`, `set_manual_control` with `manual_control: false` (it updates the instance at once), `set_scenario`, `update_curve`, and choosing a scenario, switching *HCL active* on, an adapt switch on/off or handing manually controlled lights back in the dashboard. Pausing lights (`manual_control: true`) and switching HCL off send no command. Automations are not restricted (they run without a user); a script started by a user runs with that user's permissions, as Home Assistant's own actions do. The light commands HCL sends for an action are linked to it (parent context) and run as the user who caused them, so logbook and traces show where they came from; the periodic updates and the automatic end of a scenario run without a user.

Event `hcl_lighting_manual_control` (`entity_id`, `manual_control`, `instance`, `config_entry_id`) is fired when a light starts or stops being under manual control. If the same light is adapted by two instances for the same attribute, a repair issue names the light and the instances.

### Wake and sleep time
The two time entities of an instance (device page → *Configuration*) can be changed in the dashboard or by an automation, e.g. for weekdays and weekends, an alarm or holidays; HCL itself has no weekly or alarm schedule. A change applies at once with the *transition of updates*, without reloading the integration; manual control, scenarios and the daylight compensation stay.
*   **Regular times**: regular sleep times are recommended (sleep regularity consensus of the National Sleep Foundation; Brown et al. 2022). HCL makes no claim about effects on health.
*   **Check**: a pair needs a day (wake to sleep time) of more than 6 hours and a night of at least 3 hours. A value that breaks this rule fails visibly (error in the automation trace) and the old value stays.
*   **Your own curve is stretched**: day and night of a curve saved in the card are each stretched to the new times. If both times move by the same amount, the shape stays exactly the same. If only the wake time changes, the morning moves and day and evening are compressed or stretched in proportion – e.g. a default curve saved for 06:30 / 22:30 with the wake time 08:30: 90 % at 08:48 (instead of 20 minutes after waking), evening from 19:52 instead of 19:30. Fixed spans (rise 20 minutes, evening 3 hours) come with the default curve that follows the times.
*   **Back to the default curve**: load **Default curve** in the card and save it. To freeze the default curve on purpose, move one point before saving.
*   **Back and forth**: changing the times back and forth is lossless as long as no curve is saved in between; saving stores the visible points as the new reference. Points that fell on the same minute in a strongly compressed curve and are saved like that do not come back.
*   **Sun-relative curves**: a curve containing sun-relative points follows those events instead of being stretched when wake/sleep times change. Fixed-time points in that curve keep their clock times; wake/sleep still determine the night validation window and scenario ends.
*   **Large shifts**: every intermediate pair must pass the check. For a shift of less than (day − 6 hours), set first the time that moves away from the other one; larger shifts (with a 15-hour day from 9 hours on) need intermediate steps.
*   **Several instances**: list the time entities in the target one by one. Home Assistant does not reach configuration entities through an area, device or floor, and in 2024.12 and 2025.8 not through labels either (newer versions include labels set on the entity itself).
*   **"At the wake time"**: the time trigger of Home Assistant does not take `time` entities (only `input_datetime` and timestamp sensors); use a template trigger, see the recipe below.

Weekdays at 06:30, at the weekend at 08:30:
```yaml
triggers:
  - trigger: time
    at: "21:00:00"
conditions:
  - condition: time
    weekday: [fri, sun]
actions:
  - action: time.set_value
    target:
      entity_id: time.living_room_wake_time
    data:
      time: "{{ '08:30:00' if now().weekday() == 4 else '06:30:00' }}"
```

### Recipes
The examples use the current YAML syntax (`action:`, `triggers:`, `actions:`).

**Switch a light on with the HCL values** (e.g. for bulbs that cannot take values while off, or a KNX/DALI gateway):
```yaml
action: light.turn_on
target:
  entity_id: light.bedside
data:
  brightness_pct: "{{ states('sensor.living_room_target_brightness') | int(50) }}"
  color_temp_kelvin: "{{ states('sensor.living_room_target_colour_temperature') | int(3000) }}"
```
In Sleep the target brightness is 0 % (the light is switched off); while the sensors are not available (e.g. during a restart) the defaults in `int(...)` are used.

With **Keep values of turn-on commands** a light switched on like this counts as manually controlled and no longer follows the curve. To keep adapting it, hand it back to HCL afterwards (this switches nothing on):
```yaml
action: hcl_lighting.apply
data:
  entity_id: switch.living_room_hcl_active
  lights: light.bedside
  release_manual_control: true
```

**Hand all lights back to HCL at the wake time** (follows the wake time entity):
```yaml
triggers:
  - trigger: template
    value_template: "{{ now().strftime('%H:%M') == states('time.living_room_wake_time')[:5] }}"
actions:
  - action: hcl_lighting.set_manual_control
    data:
      entity_id: switch.living_room_hcl_active
      manual_control: false
```

**Copy the curve to another instance**:
```yaml
- action: hcl_lighting.get_curve
  data:
    entity_id: sensor.living_room_curve_data
  response_variable: curve
- action: hcl_lighting.update_curve
  data:
    entity_id: sensor.bedroom_curve_data
    mode: save
    points: "{{ curve.points }}"
```

**Daylight (lux)**: the daylight compensation (*Configuration*, section 4) lowers the brightness with a lux sensor. Switching lights off when there is enough daylight stays an automation: pause them with `set_manual_control` before switching them off (with *Switching a light off ends manual control*, the default, the pause ends when they are off; otherwise hand them back afterwards).

---

## 🔁 Switching from Adaptive Lighting

Both integrations adapt brightness and colour temperature, with a different idea behind them:

*   **Curve**: Adaptive Lighting follows the sun (sunrise and sunset, optionally fixed or limited times), so the light changes with the seasons. HCL follows your daily rhythm: the default curve comes from your wake and sleep time and is the same all year; you can reshape it freely in the card. Daylight is handled by the optional [daylight compensation](#4-daylight-compensation-optional) with an indoor lux sensor instead of the sun's position.
*   **Never switches a light on**: HCL only adapts lights that are on; switching on stays with your switches, presence and automations.
*   **Manual control is always on**: a light changed by hand or by another source is paused – and returns to HCL after 4 hours by default (Adaptive Lighting: never, `autoreset_control_seconds: 0`).

**Steps**
1. Note your Adaptive Lighting settings (brightness limits, sleep values, reset time).
2. Install HCL Lighting and add one instance per Adaptive Lighting instance (room or zone) with the same lights; set your wake and sleep time.
3. **Stop Adaptive Lighting for these lights**: remove them from its instance or delete the instance. If both control the same light, each sees the other's commands as manual changes and pauses the light.
4. Adjust the curve in the card and set *Night light* to your former sleep values.
5. Update automations and dashboards that use the Adaptive Lighting switches or actions (table below).

| Adaptive Lighting | HCL Lighting |
|---|---|
| `lights` | *Lights to control* – also areas, devices, floors and labels; light groups are expanded |
| `min_brightness` / `max_brightness` | *Minimum/Maximum brightness* (default 3–100 %) |
| `min_color_temp` / `max_color_temp` | The colour temperatures of the curve points (2000–7000 K); each light is limited to the range it can reach |
| `sunrise_time`, `sunset_time` (with `min_…`, `max_…`, `…_offset`) | The *wake time* and *sleep time* entities (an automation can set them); the curve does not follow the sun |
| `brightness_mode` (`default`, `linear`, `tanh`) | The shape of the curve: move, add or delete points in the card |
| `transition_until_sleep` | The evening part of the curve (down to the sleep time) |
| Sleep mode switch, `sleep_brightness`, `sleep_color_temp` | Scenario **Night light** (dim, warm light; default 3 % / 2200 K, from 2000 K) in the scenario select; **Sleep** switches the lights off. Both end at the next wake time |
| `sleep_rgb_color`, `prefer_rgb_color` | Not available: HCL always uses colour temperature (lights without it get it through an XY simulation) |
| `interval` / `transition` | *Update interval* (27 s) / *Transition of updates* (20 s), under *Advanced: timing* |
| `initial_transition` | Not needed: a light switched on gets the values at once, without transition |
| `sleep_transition` | *Transition when the scenario changes* |
| `take_over_control`, `detect_non_ha_changes` | Always on: commands from other sources and reported values that differ from HCL's values pause the light (without polling) |
| `take_over_control_mode` | HCL pauses the whole light (like `pause_all`); changes of an attribute it does not adapt (adapt switches) do not pause it |
| `autoreset_control_seconds` | *Return to HCL after manual control* (minutes, default 240; 0 = never) |
| `adapt_only_on_bare_turn_on` | *Keep values of turn-on commands* (the light then counts as manually controlled) |
| `separate_turn_on_commands`, `send_split_delay` | *Compatibility mode* |
| `skip_redundant_commands` | Always: updates only on a noticeable change |
| `intercept`, `multi_light_intercept` | Not available: HCL does not intercept `light.turn_on` (it would override the values of the caller); it sends its values when the light reports on. To avoid the previous colour for a moment, switch on with the HCL values ([Recipes](#recipes)) |
| `only_once`, `adapt_delay`, `include_config_in_attributes` | No equivalent (pause single lights with `hcl_lighting.set_manual_control`; settings are in the diagnostics) |
| Main switch / *Adapt brightness* / *Adapt color* | *HCL active* / *Adapt brightness* / *Adapt colour temperature* |
| `adaptive_lighting.apply` | `hcl_lighting.apply` (never switches a light on; to switch on with the HCL values use `light.turn_on` with the target sensors) |
| `adaptive_lighting.set_manual_control` | `hcl_lighting.set_manual_control` (always the whole light) |
| `adaptive_lighting.change_switch_settings` | Options under *Configure* (kept across restarts); scenarios with `hcl_lighting.set_scenario` |

---

## 🔧 Technical Details

*   **Update Loop**: every 27 seconds by default (configurable). Only one update runs at a time: a timer tick is skipped while an update is still sending, while updates requested by a scenario change, a curve preview/revert, the release of manual control or `apply` wait for it and are then sent (several requests are combined).
*   **Environmental controller**: the only place where the effective setpoint is derived from the curve or scenario value (base). Each regular update advances it once (`step`); the target sensors, `apply`, the card and a light switched on read it without changing it (`peek`). Rates are per time: changes use the real time since the last update, at most 60 s. An error in a feature falls back to the value without it and is logged once. Without a configured feature the values are exactly the base values.
*   **Interpolation**: **PCHIP** (Piecewise Cubic Hermite Interpolating Polynomial) - guarantees monotonicity.
*   **Manual Detection**: HCL sends its commands with its own context; commands with another context that change brightness or colour mark the light as manually controlled. State changes that are not caused by a Home Assistant command are compared with the thresholds above. A report "on" with brightness 0 (e.g. a KNX light whose brightness status arrives just before or after its switching status) carries no brightness and is not compared for brightness. Home Assistant assigns the context of the last command to state changes of a light within 5 seconds, also to a change on the device itself (e.g. a wall dimmer). A state report with HCL's context therefore counts as HCL's own only if it fits the command (at the HCL value or moving towards it); a change beyond the light's previous value is manual control at once, a change back towards it is decided when the command's transition has ended (a light that has not reached the HCL value by then is manually controlled).
*   **Traffic Optimization**:
    *   Brightness: Updates only if delta > 1%
    *   Kelvin: Updates only if delta > 50K (compared with the temperature the light can reach; lights in XY mode are compared by colour)
*   **Colour temperature range**: lights with native colour temperature get the value they can reach (limited to their min/max), also when they support colour (since 0.8.0); lights with colour but without colour temperature get it through the XY simulation.
*   **One command per light**: HCL sends each light its own command, so a failing light does not hide the success of the others.
*   **Failed commands**: a light whose command failed is not treated as updated (no transition protection, no false manual control on its next report; this also applies to the command right after a light is switched on); the next update tries again. A light that keeps failing is logged once as a warning and once when it accepts commands again (repeats at debug level).
*   **Slow lights**: an update waits at most 10 s for its light commands and then goes on; the command is not cancelled. A light gets no further command while one is still running (also across a reload of the integration and when it is switched on).
*   **Service `hcl_lighting.update_curve`** (used by the card): `entity_id` (any entity of the instance), `mode` (default `preview`; `preview`/`apply`: use the points until the next reload (a change of the wake or sleep time keeps a running preview), `save`: store them with the current wake and sleep time as reference (without reloading the integration; exactly the default curve of these times stores no own curve), `revert`: reload the saved curve) and `points` (at least 2 × `{t: 0–1440 min, b: 0–100 %, k: 2000–7000 K}` with different times, not needed for `revert`; 1440 counts as 00:00). Optional per-point `sun_event` is `sunrise`, `sunset`, `dawn`, `dusk` (civil twilight, sun 6° below the horizon), `nautical_dawn`, `nautical_dusk` (12°), `astronomical_dawn`, `astronomical_dusk` (18°), `noon` or `midnight`; `offset` is -1439–1439 minutes (default 0, requires `sun_event`). For example, `{t: 1080, b: 40, k: 2700, sun_event: sunset, offset: -30}` means 30 minutes before sunset; `t` is its reference time (the order against the other points, see *Crossing points*) and the fallback when sunset does not occur. Optional `conflicts: {morning: sun|fixed, evening: sun|fixed}` decides which point is ignored when a sun time crosses a fixed point (default `sun`, the fixed point); omitted keeps the saved setting. The curve sensor provides the stored points (`control_points`), today's `sun_event_times`, `sun_conflicts` and today's `ignored_points`. Other keys are ignored. Invalid input is rejected.
*   **RGBW/RGBWW lights without a colour temperature mode** get the colour temperature through the XY simulation (lights that also support colour temperature are driven by it, see above). Home Assistant's own conversion to the white channels was checked for 0.7.0 and not used: the white-channel range of such lights is not available and values outside it produce invalid channel values.

---

## 🧪 Development

Tests use `pytest-homeassistant-custom-component` (Home Assistant tests) and Playwright with Chromium (dashboard card):

```bash
pip install pytest-homeassistant-custom-component playwright
python -m playwright install chromium
pytest tests            # Home Assistant / logic tests
pytest tests_frontend   # card tests (skipped without Playwright/Chromium)
```

The curve parity test (`tests/test_curve_parity.py`) runs the card's curve maths in Node.js and is skipped without Node.js. In CI, `HCL_TEST_REQUIRE_NODE=1` and `HCL_TEST_REQUIRE_BROWSER=1` turn a missing Node.js or Chromium into an error; with `HCL_TEST_TRACE_DIR` the card tests save a Playwright trace of each failed test (CI uploads them as the artifact `playwright-traces`). The card tests share one Chromium for the whole run, every test gets its own browser context.

`tests/` is organised by responsibility (e.g. `test_manual_control_detection.py`, `test_light_commands.py`, `test_config_flow.py`); the roadmap IDs stay in the test names (`test_rm_b41_…`). Shared helpers live in `tests/support/` (entries and entity IDs, the light test double `FakeLights`, curves, `timer_cycle()` for an update cycle); test modules do not import each other and do not call the scheduling internals of the switch.

GitHub Actions (`.github/workflows/tests.yml`) runs Ruff (rules in `ruff.toml`), hassfest, the HACS validation, the Home Assistant tests against the minimum supported release (2024.12.0), the two releases at the boundary of Home Assistant's target helpers (2025.7.0, 2025.8.0) and the current release (2026.10.4), each with the matching pinned `pytest-homeassistant-custom-component`, plus the card tests in Chromium (pytest, pytest-asyncio and Playwright pinned). When a new Home Assistant release should be covered, update the `ha`/`python`/`phcc` values of the "current" matrix entry.

---

## 🤝 Contributing & Support

*   **Issues**: [GitHub Issue Tracker](https://github.com/Ecronika/ha_hcl/issues)
*   **Discussion**: [Home Assistant Community](https://community.home-assistant.io/)

### License
MIT License. Copyright (c) 2026.
