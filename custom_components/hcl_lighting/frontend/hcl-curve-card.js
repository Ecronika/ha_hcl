/*
 * HCL Curve Card – status and daily-curve editor for HCL Lighting.
 *
 * Structure of this file:
 *   1. texts and constants
 *   2. curve maths (same algorithm as the integration, logic/hcl_math.py)
 *   3. formatting (Home Assistant language, time and number format)
 *   4. loading Chart.js (own, versioned copy; a foreign global Chart is not used)
 *   5. the card: state model (saved curve, preview, draft), rendering, editing
 *   6. the card configuration editor
 *
 * The card is loaded as a JavaScript module (Lovelace resource type "module").
 */

// ---------------------------------------------------------------- 1. texts
const HCL_STRINGS = {
    en: {
        title: "HCL Configurator",
        load_default: "Default curve",
        load_default_title: "Load the default curve for the wake and sleep time (not saved yet)",
        revert: "Revert",
        revert_title: "Discard unsaved changes and load the saved curve",
        preview: "Preview",
        preview_title: "Apply unsaved changes to the lights until Save, Revert or a reload of the integration",
        save: "Save",
        save_title: "Save the curve",
        undo_title: "Undo last change (Ctrl+Z)",
        add_title: "Add point (or double-click the chart)",
        delete_title: "Delete selected point (Del)",
        edit_curve: "Edit curve",
        close_editor: "Close editor",
        brightness: "Brightness",
        color_temp: "Colour temperature",
        brightness_only: "Brightness only",
        color_failed: "Changing colour adaptation failed: {msg}",
        time_anchor: "Time anchor",
        fixed_time: "Fixed time",
        offset: "Offset (min)",
        sun_sunrise: "Sunrise",
        sun_sunset: "Sunset",
        sun_dawn: "Civil dawn",
        sun_dusk: "Civil dusk",
        sun_nautical_dawn: "Nautical dawn",
        sun_nautical_dusk: "Nautical dusk",
        sun_astronomical_dawn: "Astronomical dawn",
        sun_astronomical_dusk: "Astronomical dusk",
        sun_noon: "Solar noon",
        sun_midnight: "Solar midnight",
        sun_missing: "{event} does not occur {day}. Using the stored point time.",
        sun_collision: "Two points have the same time. Change their anchors or offsets.",
        anchored_to: "follows {event}",
        ignored_short: "ignored {day}",
        ignored_by: "Ignored {day}: {event} ({time}) crossed this point. It applies again when {event} moves back.",
        ignored_warning: "The point at {point} is ignored {day}: {event} ({time}) crossed it.",
        ignored_by_fixed: "Ignored {day}: its sun time crossed the fixed point at {time}. It applies again when the sun time moves back.",
        ignored_warning_fixed: "The {event} point ({point}) is ignored {day}: it crossed the fixed point at {time}.",
        day_today: "today",
        day_on: "on {date}",
        preview_date: "Preview sun times for",
        preview_today: "Today",
        preview_failed: "Could not get the sun times of that day.",
        conflict_title: "When a sun time crosses a fixed point:",
        conflict_morning: "Morning",
        conflict_evening: "Afternoon/evening",
        conflict_sun: "Prefer sun times over fixed times",
        conflict_fixed: "Prefer fixed times over sun times",
        brightness_only_help: "Applies at once to all lights of this instance: they get brightness only, no colour temperature.",
        invalid_offset: "Enter an offset between -1439 and 1439 minutes.",
        time: "Time",
        now: "Now",
        anchor_times: "Wake {wake} · Sleep {sleep}",
        until: "until {time}",
        draft: "Draft",
        no_selection: "Select a point to edit it",
        mode_auto: "Auto",
        mode_focus: "Focus",
        mode_relax: "Relax",
        mode_cleaning: "Cleaning",
        mode_sleep: "Sleep",
        mode_night_light: "Night light",
        setpoint_unavailable: "target values not available",
        env_daylight: "daylight",
        env_daylight_hold: "daylight held",
        env_daylight_hold_old: "daylight held (reading older than 10 min)",
        env_daylight_hold_budget: "daylight held (reduction for this reading used up)",
        env_daylight_sensor: "daylight sensor without value",
        env_harmony: "visual harmony",
        sleep_now: "setpoint off",
        hcl_off: "HCL off",
        adapt_off: "adaptation off",
        adapt_brightness_only: "brightness only",
        adapt_color_only: "colour temperature only",
        manual_one: "1 light manual",
        manual_many: "{n} lights manual",
        no_lights: "no lights",
        env_scenario_fixed: "without daylight control",
        release_title: "Hand the manually controlled lights back to HCL",
        confirm_release: "Hand the manually controlled lights ({n}) back to HCL now? They get the HCL values at once.",
        confirm_release_sleep: "Hand the manually controlled lights ({n}) back to HCL now? In Sleep they are switched off.",
        confirm_revert: "Discard all unsaved changes and load the saved curve?",
        preview_active: "Preview active – not saved. Save keeps it, Revert discards it.",
        curve_applies_auto: "The curve applies in Auto; active now: {mode}. Changes take effect in Auto.",
        server_changed: "The curve was changed elsewhere. Your changes are kept.",
        adopt_server: "Load that curve",
        save_failed: "Saving failed: {msg}",
        preview_failed: "Preview failed: {msg}",
        revert_failed: "Revert failed: {msg}",
        mode_failed: "Changing the scenario failed: {msg}",
        release_failed: "Handing back to HCL failed: {msg}",
        data_loading: "Waiting for data from {entity} …",
        data_missing: "Entity {entity} not found. Choose the HCL curve sensor in the card settings.",
        data_unavailable: "{entity} is unavailable (is the integration loaded?).",
        data_invalid: "{entity} is not an HCL curve sensor.",
        invalid_time: "Enter a complete time (hh:mm).",
        invalid_number: "Enter a number.",
        point_b: "Brightness point {n}",
        point_k: "Colour temperature point {n}",
        handle_help: "Up/Down: value, Page Up/Down: large steps, Home/End: minimum/maximum, Left/Right: time, Delete: remove point. With a screen reader: adjust the value of the point, or enter time and values in the fields below the charts.",
        chart_b_desc: "Brightness over the day: lowest {min} at {tmin}, highest {max} at {tmax}.",
        chart_k_desc: "Colour temperature over the day: lowest {min} at {tmin}, highest {max} at {tmax}.",
        color_bar: "Colour over the day",
        val_min_points: "The curve needs at least 2 points.",
        val_slope_b: "Brightness changes too steeply (>6 %/min) at {time}.",
        val_slope_k: "Colour temperature changes too steeply (>200 K/min) at {time}.",
        val_peak_k: "Active phase: colour temperature too low here, raise it above 5000 K.",
        val_peak_b: "Active phase: brightness too low here, raise it above 70 %.",
        val_peak_short: "Active phase too short (<4 h). Try high brightness and colour temperature around noon.",
        val_night_b: "At night (sleep to wake time) brighter than 10 %: {from}–{to}. The default curve keeps the night dim.",
        val_night_k: "At night (sleep to wake time) colder than 3000 K: {from}–{to}.",
        chart_error: "Error loading Chart.js: {msg}. Check the integration installation.",
        editor_entity: "HCL curve sensor",
        editor_view: "View",
        editor_title: "Title (empty: name of the instance)",
        view_full: "Full (editor always visible)",
        view_compact: "Compact (status; editor on demand)",
        editor_none: "No HCL instance found",
    },
    de: {
        title: "HCL-Konfigurator",
        load_default: "Standardkurve",
        load_default_title: "Standardkurve für Aufwach- und Schlafenszeit laden (noch nicht gespeichert)",
        revert: "Verwerfen",
        revert_title: "Ungespeicherte Änderungen verwerfen und gespeicherte Kurve laden",
        preview: "Vorschau",
        preview_title: "Ungespeicherte Änderungen bis Speichern, Verwerfen oder Neuladen der Integration an die Lichter senden",
        save: "Speichern",
        save_title: "Kurve speichern",
        undo_title: "Letzte Änderung rückgängig (Strg+Z)",
        add_title: "Punkt hinzufügen (oder Doppelklick ins Diagramm)",
        delete_title: "Ausgewählten Punkt löschen (Entf)",
        edit_curve: "Kurve bearbeiten",
        close_editor: "Bearbeitung schließen",
        brightness: "Helligkeit",
        color_temp: "Farbtemperatur",
        brightness_only: "Nur Helligkeit",
        color_failed: "Farbanpassung ändern fehlgeschlagen: {msg}",
        time_anchor: "Zeitbezug",
        fixed_time: "Feste Uhrzeit",
        offset: "Versatz (Min)",
        sun_sunrise: "Sonnenaufgang",
        sun_sunset: "Sonnenuntergang",
        sun_dawn: "Bürgerliche Morgendämmerung",
        sun_dusk: "Bürgerliche Abenddämmerung",
        sun_nautical_dawn: "Nautische Morgendämmerung",
        sun_nautical_dusk: "Nautische Abenddämmerung",
        sun_astronomical_dawn: "Astronomische Morgendämmerung",
        sun_astronomical_dusk: "Astronomische Abenddämmerung",
        sun_noon: "Sonnenhöchststand",
        sun_midnight: "Sonnenmitternacht",
        sun_missing: "{event} findet {day} nicht statt. Die gespeicherte Punktzeit wird verwendet.",
        sun_collision: "Zwei Punkte liegen zur selben Zeit. Zeitbezug oder Versatz ändern.",
        anchored_to: "folgt {event}",
        ignored_short: "{day} ignoriert",
        ignored_by: "{Day} ignoriert: {event} ({time}) hat diesen Punkt überholt. Er gilt wieder, wenn {event} zurückwandert.",
        ignored_warning: "Der Punkt um {point} wird {day} ignoriert: {event} ({time}) hat ihn überholt.",
        ignored_by_fixed: "{Day} ignoriert: Seine Sonnenzeit hat den festen Punkt um {time} überholt. Er gilt wieder, wenn die Sonnenzeit zurückwandert.",
        ignored_warning_fixed: "Der {event}-Punkt ({point}) wird {day} ignoriert: Er hat den festen Punkt um {time} überholt.",
        day_today: "heute",
        day_on: "am {date}",
        preview_date: "Sonnenzeiten anzeigen für",
        preview_today: "Heute",
        preview_failed: "Die Sonnenzeiten dieses Tages konnten nicht abgerufen werden.",
        conflict_title: "Wenn eine Sonnenzeit einen festen Punkt überholt:",
        conflict_morning: "Morgens",
        conflict_evening: "Nachmittags/abends",
        conflict_sun: "Sonnenzeiten vor festen Zeiten bevorzugen",
        conflict_fixed: "Feste Zeiten vor Sonnenzeiten bevorzugen",
        brightness_only_help: "Gilt sofort für alle Lichter dieser Instanz: Sie erhalten nur Helligkeit, keine Farbtemperatur.",
        invalid_offset: "Versatz zwischen -1439 und 1439 Minuten eingeben.",
        time: "Uhrzeit",
        now: "Jetzt",
        anchor_times: "Aufwachen {wake} · Schlafen {sleep}",
        until: "bis {time}",
        draft: "Entwurf",
        no_selection: "Punkt auswählen, um ihn zu bearbeiten",
        mode_auto: "Auto",
        mode_focus: "Fokus",
        mode_relax: "Entspannen",
        mode_cleaning: "Putzen",
        mode_sleep: "Schlafen",
        mode_night_light: "Nachtlicht",
        setpoint_unavailable: "Sollwerte nicht verfügbar",
        env_daylight: "Tageslicht",
        env_daylight_hold: "Tageslicht gehalten",
        env_daylight_hold_old: "Tageslicht gehalten (Messwert älter als 10 min)",
        env_daylight_hold_budget: "Tageslicht gehalten (Absenkung für diesen Messwert ausgeschöpft)",
        env_daylight_sensor: "Tageslichtsensor ohne Wert",
        env_harmony: "visuelle Harmonie",
        sleep_now: "Sollwert aus",
        hcl_off: "HCL aus",
        adapt_off: "Anpassung aus",
        adapt_brightness_only: "nur Helligkeit",
        adapt_color_only: "nur Farbtemperatur",
        manual_one: "1 Licht manuell",
        manual_many: "{n} Lichter manuell",
        no_lights: "keine Lichter",
        env_scenario_fixed: "ohne Tageslichtregelung",
        release_title: "Manuell gesteuerte Lichter an HCL zurückgeben",
        confirm_release: "Manuell gesteuerte Lichter ({n}) jetzt an HCL zurückgeben? Sie bekommen sofort die HCL-Werte.",
        confirm_release_sleep: "Manuell gesteuerte Lichter ({n}) jetzt an HCL zurückgeben? In „Schlafen“ werden sie ausgeschaltet.",
        confirm_revert: "Alle ungespeicherten Änderungen verwerfen und die gespeicherte Kurve laden?",
        preview_active: "Vorschau aktiv – nicht gespeichert. Speichern übernimmt sie, Verwerfen verwirft sie.",
        curve_applies_auto: "Die Kurve gilt im Modus Auto; aktiv ist gerade {mode}. Änderungen wirken in Auto.",
        server_changed: "Die Kurve wurde an anderer Stelle geändert. Deine Änderungen bleiben erhalten.",
        adopt_server: "Diese Kurve laden",
        save_failed: "Speichern fehlgeschlagen: {msg}",
        preview_failed: "Vorschau fehlgeschlagen: {msg}",
        revert_failed: "Verwerfen fehlgeschlagen: {msg}",
        mode_failed: "Szenario-Wechsel fehlgeschlagen: {msg}",
        release_failed: "Rückgabe an HCL fehlgeschlagen: {msg}",
        data_loading: "Warte auf Daten von {entity} …",
        data_missing: "Entität {entity} nicht gefunden. In den Karteneinstellungen den HCL-Kurvensensor wählen.",
        data_unavailable: "{entity} ist nicht verfügbar (Integration geladen?).",
        data_invalid: "{entity} ist kein HCL-Kurvensensor.",
        invalid_time: "Vollständige Uhrzeit eingeben (hh:mm).",
        invalid_number: "Zahl eingeben.",
        point_b: "Helligkeitspunkt {n}",
        point_k: "Farbtemperaturpunkt {n}",
        handle_help: "Hoch/Runter: Wert, Bild auf/ab: große Schritte, Pos1/Ende: Minimum/Maximum, Links/Rechts: Uhrzeit, Entf: Punkt löschen. Mit Screenreader: Wert des Punkts anpassen oder Uhrzeit und Werte in den Feldern unter den Diagrammen eingeben.",
        chart_b_desc: "Helligkeit über den Tag: niedrigster Wert {min} um {tmin}, höchster {max} um {tmax}.",
        chart_k_desc: "Farbtemperatur über den Tag: niedrigster Wert {min} um {tmin}, höchster {max} um {tmax}.",
        color_bar: "Farbverlauf des Tages",
        val_min_points: "Die Kurve braucht mindestens 2 Punkte.",
        val_slope_b: "Helligkeit ändert sich zu steil (>6 %/min) um {time}.",
        val_slope_k: "Farbtemperatur ändert sich zu steil (>200 K/min) um {time}.",
        val_peak_k: "Aktivphase: Farbtemperatur hier zu niedrig, über 5000 K anheben.",
        val_peak_b: "Aktivphase: Helligkeit hier zu niedrig, über 70 % anheben.",
        val_peak_short: "Aktivphase zu kurz (<4 h). Um die Mittagszeit hohe Helligkeit und Farbtemperatur wählen.",
        val_night_b: "Nachts (Schlafens- bis Aufwachzeit) heller als 10 %: {from}–{to}. Die Standardkurve hält die Nacht dunkel.",
        val_night_k: "Nachts (Schlafens- bis Aufwachzeit) kälter als 3000 K: {from}–{to}.",
        chart_error: "Chart.js konnte nicht geladen werden: {msg}. Installation der Integration prüfen.",
        editor_entity: "HCL-Kurvensensor",
        editor_view: "Ansicht",
        editor_title: "Titel (leer: Name der Instanz)",
        view_full: "Voll (Editor immer sichtbar)",
        view_compact: "Kompakt (Status; Editor bei Bedarf)",
        editor_none: "Keine HCL-Instanz gefunden",
    },
};

// Fallback values of the scenarios (the curve sensor provides the configured ones)
// Time a removed card waits before it releases its charts (ms)
const HCL_RELEASE_DELAY = 1000;

const HCL_SCENARIO_DEFAULTS = {
    focus: { b: 100, k: 5500 },
    relax: { b: 40, k: 2700 },
    cleaning: { b: 100, k: 4000 },
    sleep: { b: 0, k: 2000 },
    night_light: { b: 3, k: 2200 },
};

const HCL_MODES = [
    ["auto", "mdi:chart-bell-curve"],
    ["focus", "mdi:brain"],
    ["relax", "mdi:coffee"],
    ["cleaning", "mdi:broom"],
    ["night_light", "mdi:weather-night"],
    ["sleep", "mdi:bed"],
];

const HCL_UNDO_LIMIT = 50;
const HCL_CHART_VERSION = "4.5.1";

// ---------------------------------------------------------------- 2. curve maths
const HCL_STEP = 15; // minutes
const HCL_DAY = 1440;
// In the order of the day (the anchor list shows them like this)
const HCL_SUN_EVENTS = ["astronomical_dawn", "nautical_dawn", "dawn", "sunrise", "noon",
    "sunset", "dusk", "nautical_dusk", "astronomical_dusk", "midnight"];
// Icons of the sun triggers in Home Assistant (Material Design Icons, Apache-2.0)
const HCL_MDI_SUNSET_UP = "M3,12H7A5,5 0 0,1 12,7A5,5 0 0,1 17,12H21A1,1 0 0,1 22,13A1,1 0 0,1 21,14H3A1,1 0 0,1 2,13A1,1 0 0,1 3,12M15,12A3,3 0 0,0 12,9A3,3 0 0,0 9,12H15M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M12.71,16.3L15.82,19.41C16.21,19.8 16.21,20.43 15.82,20.82C15.43,21.21 14.8,21.21 14.41,20.82L12,18.41L9.59,20.82C9.2,21.21 8.57,21.21 8.18,20.82C7.79,20.43 7.79,19.8 8.18,19.41L11.29,16.3C11.5,16.1 11.74,16 12,16C12.26,16 12.5,16.1 12.71,16.3Z";
const HCL_MDI_SUNSET_DOWN = "M3,12H7A5,5 0 0,1 12,7A5,5 0 0,1 17,12H21A1,1 0 0,1 22,13A1,1 0 0,1 21,14H3A1,1 0 0,1 2,13A1,1 0 0,1 3,12M15,12A3,3 0 0,0 12,9A3,3 0 0,0 9,12H15M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M12.71,20.71L15.82,17.6C16.21,17.21 16.21,16.57 15.82,16.18C15.43,15.79 14.8,15.79 14.41,16.18L12,18.59L9.59,16.18C9.2,15.79 8.57,15.79 8.18,16.18C7.79,16.57 7.79,17.21 8.18,17.6L11.29,20.71C11.5,20.9 11.74,21 12,21C12.26,21 12.5,20.9 12.71,20.71Z";
const HCL_SUN_ICONS = {
    sunrise: HCL_MDI_SUNSET_UP,
    dawn: HCL_MDI_SUNSET_UP,
    nautical_dawn: HCL_MDI_SUNSET_UP,
    astronomical_dawn: HCL_MDI_SUNSET_UP,
    sunset: HCL_MDI_SUNSET_DOWN,
    dusk: HCL_MDI_SUNSET_DOWN,
    nautical_dusk: HCL_MDI_SUNSET_DOWN,
    astronomical_dusk: HCL_MDI_SUNSET_DOWN,
    noon: "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z",
    midnight: "M17.75,4.09L15.22,6.03L16.13,9.09L13.5,7.28L10.87,9.09L11.78,6.03L9.25,4.09L12.44,4L13.5,1L14.56,4L17.75,4.09M21.25,11L19.61,12.25L20.2,14.23L18.5,13.06L16.8,14.23L17.39,12.25L15.75,11L17.81,10.95L18.5,9L19.19,10.95L21.25,11M18.97,15.95C19.8,15.87 20.69,17.05 20.16,17.8C19.84,18.25 19.5,18.67 19.08,19.07C15.17,23 8.84,23 4.94,19.07C1.03,15.17 1.03,8.83 4.94,4.93C5.34,4.53 5.76,4.17 6.21,3.85C6.96,3.32 8.14,4.21 8.06,5.04C7.79,7.9 8.75,10.87 10.95,13.06C13.14,15.26 16.1,16.22 18.97,15.95M17.33,17.97C14.5,17.81 11.7,16.64 9.53,14.5C7.36,12.31 6.2,9.5 6.04,6.68C3.23,9.82 3.34,14.64 6.35,17.66C9.37,20.67 14.19,20.78 17.33,17.97Z",
};

// Control points: 24:00 (t=1440) is the same moment as 00:00 and becomes t=0
// (if both exist, 00:00 wins), sorted, each time once (as the integration does).
function hclNormalize(points) {
    if (!Array.isArray(points)) return null;
    const valid = points.filter(p => p && [p.t, p.b, p.k].every(v => Number.isFinite(Number(v))));
    const hasMidnight = valid.some(p => Number(p.t) === 0);
    const out = [];
    const seen = new Set();
    valid
        .map(p => ({ t: Math.round(Number(p.t)), b: Number(p.b), k: Number(p.k),
            ...(HCL_SUN_EVENTS.includes(p.sun_event) ? { sun_event: p.sun_event, offset: Number(p.offset || 0),
                ...(Number.isFinite(p.ref) ? { ref: p.ref } : {}) } : {}) }))
        .filter(p => !(p.t === HCL_DAY && hasMidnight))
        .map(p => ({ ...p, t: p.t === HCL_DAY ? 0 : p.t }))
        .filter(p => p.t >= 0 && p.t < HCL_DAY)
        .sort((a, c) => a.t - c.t)
        .forEach(p => {
            if (!seen.has(p.t) || p.sun_event || out.some(q => q.t === p.t && q.sun_event)) {
                seen.add(p.t); out.push(p);
            }
        });
    return out;
}

// Stored time of a point: anchored points keep it in ref, t is today's time
const hclRef = (p) => (Number.isFinite(p.ref) ? p.ref : p.t);

// Compares curves as stored; the conflict preferences only count with anchors
function hclKey(points, conflicts) {
    const rows = (points || []).map(p => p.sun_event
        ? [hclRef(p), p.b, p.k, p.sun_event, p.offset || 0] : [hclRef(p), p.b, p.k])
        .sort((a, c) => a[0] - c[0]);
    const anchored = rows.some(row => row.length > 3);
    return JSON.stringify(anchored ? [rows, hclConflicts(conflicts)] : rows);
}

const hclMod = (x) => ((x % HCL_DAY) + HCL_DAY) % HCL_DAY;

// Which point gives way when a sun anchor crosses another point (see resolve_curve)
const HCL_CONFLICTS = { morning: "sun", evening: "sun" };
const HCL_CONFLICT_CHOICES = ["sun", "fixed"];
function hclConflicts(conflicts) {
    const c = conflicts || {};
    const pick = (key) => (HCL_CONFLICT_CHOICES.includes(c[key]) ? c[key] : HCL_CONFLICTS[key]);
    return { morning: pick("morning"), evening: pick("evening") };
}

const hclHalf = (minute) => (minute < 720 ? "morning" : "evening");

// Halves of the day whose preference can matter: a fixed point and a sun
// point in the same half, or a fixed point of that half crossed today
function hclConflictHalves(points, ignored) {
    const halves = new Set();
    const sunHalves = new Set(points.filter(p => p.sun_event).flatMap(p => [hclHalf(hclRef(p)), hclHalf(p.t)]));
    points.forEach(p => { if (!p.sun_event && sunHalves.has(hclHalf(hclRef(p)))) halves.add(hclHalf(hclRef(p))); });
    (ignored || new Map()).forEach((j, i) => {
        const fixed = [points[i], points[j]].find(p => p && !p.sun_event);
        if (fixed) halves.add(hclHalf(hclRef(fixed)));
    });
    return halves;
}

// Today's time of the anchored points (in place, sorted); the stored time
// stays in ref and is the fallback while the event does not occur
function hclApplySun(points, sunTimes) {
    points.forEach(p => {
        if (!p.sun_event) { delete p.ref; return; }
        if (!Number.isFinite(p.ref)) p.ref = p.t;
        const minute = (sunTimes || {})[p.sun_event];
        p.t = Number.isFinite(minute) ? hclMod(minute + (p.offset || 0)) : p.ref;
    });
    return points.sort((a, c) => a.t - c.t);
}

// Points as the integration stores them (t = stored time, no ref)
function hclStored(points) {
    return hclNormalize((points || []).map(({ ref, ...p }) => ({ ...p, t: Number.isFinite(ref) ? ref : p.t })));
}

// Points crossed by a sun anchor today: Map index → index of the crossing
// point. Mirrors resolve_curve of the integration (same order, same rules).
function hclIgnored(points, sunTimes, conflicts) {
    const c = hclConflicts(conflicts);
    const ignored = new Map();
    const anchored = points.map(p => !!p.sun_event && Number.isFinite((sunTimes || {})[p.sun_event]));
    if (!anchored.some(Boolean)) return ignored;
    const shift = points.map(p => hclMod(p.t - hclRef(p) + 720) - 720);
    const order = points.map((_, i) => i).sort((a, b) => hclRef(points[a]) - hclRef(points[b]) || a - b);
    order.forEach((i, pos) => {
        order.slice(pos + 1).forEach(j => {
            if (ignored.has(i) || ignored.has(j) || !(anchored[i] || anchored[j])) return;
            const gap = hclMod(hclRef(points[j]) - hclRef(points[i])) + shift[j] - shift[i];
            if (gap > 0 && gap < HCL_DAY) return;
            // of two sun points the later one as drawn gives way
            let loser = j;
            if (!(anchored[i] && anchored[j])) {
                const fixed = anchored[i] ? j : i;
                loser = c[hclHalf(hclRef(points[fixed]))] === "sun" ? fixed : (fixed === j ? i : j);
            }
            ignored.set(loser, loser === i ? j : i);
        });
    });
    return ignored;
}

// The points the curve follows today
function hclActive(points, sunTimes, conflicts) {
    const ignored = hclIgnored(points, sunTimes, conflicts);
    return ignored.size ? points.filter((_, i) => !ignored.has(i)) : points;
}

function hclSlope(tPrev, yPrev, tCurr, yCurr, tNext, yNext) {
    const dtL = hclMod(tCurr - tPrev);
    const dtR = hclMod(tNext - tCurr);
    if (dtL === 0 || dtR === 0) return 0;
    const dL = (yCurr - yPrev) / dtL;
    const dR = (yNext - yCurr) / dtR;
    if (dL * dR <= 0) return 0;
    if (Math.abs(dL) < 1e-9 || Math.abs(dR) < 1e-9) return 0;
    const w1 = 2 * dtR + dtL;
    const w2 = dtR + 2 * dtL;
    return (w1 + w2) / (w1 / dL + w2 / dR);
}

function hclHermite(t, h, y0, y1, m0, m1) {
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0
        + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
}

// Unrounded curve value at a minute of the day (PCHIP on the 24-h circle)
function hclValueAt(points, minute) {
    points = points.filter((p, i) => i === 0 || p.t !== points[i - 1].t);
    const n = points.length;
    if (!n) return { b: 0, k: 2700 };
    if (n < 2) return { b: points[0].b, k: points[0].k };
    const now = hclMod(minute);
    let idx = n - 1;
    for (let i = 0; i < n - 1; i++) {
        if (points[i].t <= now && now < points[i + 1].t) { idx = i; break; }
    }
    const prev = points[(idx - 1 + n) % n], curr = points[idx];
    const next = points[(idx + 1) % n], next2 = points[(idx + 2) % n];
    const dt = hclMod(next.t - curr.t) || HCL_DAY;
    const t = hclMod(now - curr.t) / dt;
    const value = (key) => hclHermite(
        t, dt, curr[key], next[key],
        hclSlope(prev.t, prev[key], curr.t, curr[key], next.t, next[key]),
        hclSlope(curr.t, curr[key], next.t, next[key], next2.t, next2[key]),
    );
    return { b: value('b'), k: value('k') };
}

// Brightness the lights get: the curve clipped to min/max
function hclEffectiveB(b, limits) {
    return Math.max(limits.minB, Math.min(limits.maxB, b));
}

function hclSamples(points) {
    const res = { t: [], b: [], k: [] };
    for (let i = 0; i <= HCL_DAY / HCL_STEP; i++) {
        const t = i * HCL_STEP;
        const v = hclValueAt(points, t);
        res.t.push(t); res.b.push(v.b); res.k.push(v.k);
    }
    return res;
}

// ---------------------------------------------------------------- 3. formatting
// DOM writes only on a change (a write of the same value is still a DOM mutation)
function hclSetText(el, text) {
    if (el.textContent !== text) el.textContent = text;
}

// Text with " · " separators: shown as is, read by screen readers with pauses
// instead of "dot" (RM-B29). Writes the DOM only when the text changes (RM-F03).
function hclSetSpoken(el, visible, spoken) {
    if (el._hclText === visible && el._hclSpoken === spoken) return;
    el._hclText = visible;
    el._hclSpoken = spoken;
    el.textContent = "";
    if (!visible) return;
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    shown.textContent = visible;
    const read = document.createElement("span");
    read.className = "sr-only";
    read.textContent = spoken;
    el.append(shown, read);
}

function hclSetDisabled(el, disabled) {
    if (el.disabled !== disabled) el.disabled = disabled;
}

class HclFormat {
    constructor(hass) {
        const locale = (hass && hass.locale) || {};
        this.language = (locale.language || (hass && hass.language) || "en");
        const timeFormat = locale.time_format || "language";
        let hour12;
        if (timeFormat === "12") hour12 = true;
        else if (timeFormat === "24") hour12 = false;
        else {
            try {
                const loc = timeFormat === "system" ? undefined : this.language;
                hour12 = !!new Intl.DateTimeFormat(loc, { hour: "numeric" }).resolvedOptions().hour12;
            } catch (e) { hour12 = false; }
        }
        this.hour12 = hour12;
        const numberFormat = locale.number_format || "language";
        const numLocale = {
            comma_decimal: "en-US", decimal_comma: "de", space_comma: "fr", system: undefined, none: "en-US",
        }[numberFormat];
        try {
            this._num = new Intl.NumberFormat(numberFormat === "language" ? this.language : numLocale, {
                maximumFractionDigits: 0, useGrouping: numberFormat !== "none",
            });
        } catch (e) {
            this._num = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
        }
    }

    key() { return `${this.language}|${this.hour12}|${this._num.format(5500)}`; }

    // minute of the day (0..1440) as text; 1440 is only used as the axis end
    time(minute) {
        const m = Math.round(minute);
        const h = Math.floor(m / 60), min = m % 60;
        if (!this.hour12) return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
        const h12 = h % 12 === 0 ? 12 : h % 12;
        const suffix = h % 24 < 12 ? "AM" : "PM";
        return `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
    }

    clock(minute) { return this.time(hclMod(minute)); }
    percent(v) { return `${this._num.format(Math.round(v))} %`; }
    kelvin(v) { return `${this._num.format(Math.round(v))} K`; }
}

function minToTime(m) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// ---------------------------------------------------------------- 4. Chart.js
// The card uses its own Chart.js (same folder, versioned like the card). A
// Chart.js set globally by another card is only reused if it is the same
// version; otherwise it is restored after loading ours.
let hclChartPromise = null;

function hclChartUrl() {
    try {
        const own = new URL(import.meta.url);
        const url = new URL("chart.js", own);
        const version = own.searchParams.get("v");
        if (version) url.searchParams.set("v", version);
        return url.href;
    } catch (e) {
        return "/hcl_lighting_static/chart.js";
    }
}

function hclLoadChart() {
    if (window.Chart && window.Chart.version === HCL_CHART_VERSION) return Promise.resolve(window.Chart);
    if (!hclChartPromise) {
        hclChartPromise = (async () => {
            const foreign = window.Chart;
            await import(hclChartUrl());
            const ours = window.Chart;
            if (foreign && foreign !== ours) window.Chart = foreign;
            if (!ours || ours === foreign) throw new Error("Chart.js did not load");
            return ours;
        })().catch((err) => { hclChartPromise = null; throw err; });
    }
    return hclChartPromise;
}

// ---------------------------------------------------------------- 5. the card
class HCLCurveCard extends HTMLElement {
    static getStubConfig(hass) {
        return { entity: hclCurveSensors(hass)[0] || "sensor.hcl_lighting_curve_data" };
    }

    static getConfigElement() {
        return document.createElement("hcl-curve-card-editor");
    }

    getGridOptions() {
        // Height follows the content (no fixed rows); at least half width
        // Height follows the content ("auto"); a fixed height is filled and scrolls (RM-B26)
        return { columns: 12, rows: "auto", min_columns: this.config && this.config.view === "compact" ? 4 : 6 };
    }

    getCardSize() {
        const height = this.getBoundingClientRect ? this.getBoundingClientRect().height : 0;
        if (height > 0) return Math.max(2, Math.ceil(height / 50));
        return this.config && this.config.view === "compact" && !this._editorOpen ? 4 : 12;
    }

    constructor() {
        super();
        this._initialized = false;
        this._Chart = null;
        this._chartB = null;
        this._chartK = null;
        this._drag = null;
        this._lang = "en";
        this._fmt = new HclFormat(null);
        this._themeKey = null;
        this._timeZone = null;

        // State model: saved curve from the sensor ("server"), local draft
        // (_points, shown and edited) and whether the lights follow a preview.
        this._server = { points: null, key: null, ref: null, conflicts: hclConflicts() };
        this._points = [];
        this._conflicts = hclConflicts();
        this._undo = [];
        this._selected = -1;
        this._revision = 0;
        this._isDirty = false;
        this._previewActive = false;
        this._pending = null;             // running curve action: {type, key}
        this._savedKey = null;            // confirmed save of the current draft
        this._adoptRevision = null;       // after a revert: adopt the next server curve
        this._serverChanged = false;      // the sensor curve changed while the draft is unsaved
        this._serviceError = null;
        this._inputError = null;
        this._dataState = "loading";      // loading | missing | unavailable | invalid | ready

        this._currentMode = null;         // confirmed mode (select entity)
        this._modeUntil = null;           // end of the scenario (ms) or null
        this._pendingMode = null;
        this._scenarios = JSON.parse(JSON.stringify(HCL_SCENARIO_DEFAULTS));
        this._limits = { minB: 0, maxB: 100 };
        this._targetIds = { b: null, k: null };
        this._switchIds = { hcl: null, b: null, k: null };  // HCL active and adapt switches (RM-F06)
        this._editorOpen = false;

        this._validationResult = { errors: [], warnings: [] };
        this._valSettings = {
            // Night = sleep time → wake time (sensor attributes, defaults 22:00–07:00)
            nightStart: 1320,
            nightEnd: 420,
            minDailyPeakDuration: 240, // 4 hours
            // above the default curve of the integration (quick rise after
            // waking, RM-R06: up to 5.3 %/min and 143 K/min between the 15-min
            // samples, wake time a minute after a quarter hour), which must
            // not warn about itself (RM-B66)
            maxSlopeB: 6.0,            // % per min
            maxSlopeK: 200,            // K per min
        };
        // Default curve for the anchor times of the instance (sensor attribute, RM-R08)
        this._defaultPoints = null;

        this._boundCardKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
                e.preventDefault();
                this._undoLast();
            }
        };
    }

    // ------------------------------------------------------------ i18n
    _t(key, params = {}) {
        const table = HCL_STRINGS[this._lang] || HCL_STRINGS.en;
        let text = table[key] ?? HCL_STRINGS.en[key] ?? key;
        if (text.includes("{day}") || text.includes("{Day}")) {
            // "today", or the previewed date
            const day = this._previewSun ? this._t("day_on", { date: this._previewLabel() }) : this._t("day_today");
            params = { day, Day: day.charAt(0).toUpperCase() + day.slice(1), ...params };
        }
        Object.entries(params).forEach(([name, value]) => {
            text = text.split(`{${name}}`).join(value);
        });
        return text;
    }

    _applyTexts() {
        if (!this.shadowRoot) return;
        this.shadowRoot.querySelectorAll("[data-i18n]").forEach(el => {
            el.textContent = this._t(el.dataset.i18n);
        });
        this.shadowRoot.querySelectorAll("[data-i18n-title]").forEach(el => {
            el.title = this._t(el.dataset.i18nTitle);
            el.setAttribute("aria-label", el.title);
        });
        this._lastValidationSig = null;
        [this._chartB, this._chartK].forEach(chart => { if (chart) chart.options.locale = this._fmt.language; });
        this._renderAll();
    }

    // ------------------------------------------------------------ configuration
    setConfig(config) {
        if (!config || !config.entity) {
            throw new Error("You need to define an entity (sensor.<name>_curve_data)");
        }
        const entityChanged = this.config && this.config.entity !== config.entity;
        this.config = { view: "full", ...config };
        if (!this.shadowRoot) this.attachShadow({ mode: "open" });
        if (entityChanged) this._resetData();
        if (this._initialized) this._renderAll();
        if (this._hass) this.hass = this._hass;
    }

    _resetData() {
        this._server = { points: null, key: null, ref: null, conflicts: hclConflicts() };
        this._points = [];
        this._conflicts = hclConflicts();
        this._undo = [];
        this._selected = -1;
        this._isDirty = false;
        this._savedKey = null;
        this._adoptRevision = null;
        this._serverChanged = false;
        this._previewActive = false;
        this._serviceError = null;
        this._inputError = null;
        this._currentMode = null;
        this._modeUntil = null;
        this._dataState = "loading";
        this._targetIds = { b: null, k: null };
        this._switchIds = { hcl: null, b: null, k: null };
    }

    // ------------------------------------------------------------ Home Assistant state
    set hass(hass) {
        this._hass = hass;
        // Home Assistant sets hass on every state change of any entity. Only
        // the objects read below matter; HA replaces them when they change
        // (unchanged state objects keep their identity).
        const deps = this._hassDepsOf(hass);
        const last = this._hassDeps;
        if (last && last.length === deps.length && deps.every((dep, i) => dep === last[i])) return;
        this._hassDeps = deps;

        const lang = ((hass.locale && hass.locale.language) || hass.language || "en").split("-")[0];
        const newLang = HCL_STRINGS[lang] ? lang : "en";
        let fmt = this._fmt;
        if (!this._fmtFromHass || hass.locale !== this._fmtLocale || hass.language !== this._fmtLanguage) {
            // Intl formatters are expensive: only when the locale settings change
            fmt = new HclFormat(hass);
            this._fmtFromHass = true;
            this._fmtLocale = hass.locale;
            this._fmtLanguage = hass.language;
        }
        const langChanged = newLang !== this._lang || fmt.key() !== this._fmt.key();
        this._lang = newLang;
        this._fmt = fmt;
        const themeKey = JSON.stringify([hass.themes && hass.themes.darkMode, hass.themes && hass.themes.theme, hass.selectedTheme]);
        if (themeKey !== this._themeKey) {
            this._themeKey = themeKey;
            // Theme variables are applied to the DOM after this setter; read them afterwards
            requestAnimationFrame(() => this._applyTheme());
        }
        const timeZone = (hass.config && hass.config.time_zone) || null;
        let visualsChanged = langChanged || timeZone !== this._timeZone;
        this._timeZone = timeZone;
        if (langChanged) this._applyTexts();
        if (!this.config || !this.config.entity) return;

        const stateObj = hass.states[this.config.entity];
        const dataState = this._dataStateOf(stateObj);
        if (dataState !== this._dataState) {
            // The last server curve stays the comparison base while the sensor
            // is missing or unavailable (e.g. during a reload): an unsaved draft
            // is kept and a different curve on return is offered, not adopted.
            this._dataState = dataState;
            visualsChanged = true;
        }

        if (dataState === "ready") {
            const attrs = stateObj.attributes;
            if (this._syncAnchors(attrs)) visualsChanged = true;
            const previewActive = attrs.preview_active === true;
            if (previewActive !== this._previewActive) { this._previewActive = previewActive; visualsChanged = true; }
            if (attrs.scenarios) this._scenarios = { ...HCL_SCENARIO_DEFAULTS, ...attrs.scenarios };
            const limits = {
                minB: attrs.min_brightness !== undefined ? Number(attrs.min_brightness) : 0,
                maxB: attrs.max_brightness !== undefined ? Number(attrs.max_brightness) : 100,
            };
            if (JSON.stringify(limits) !== JSON.stringify(this._limits)) { this._limits = limits; visualsChanged = true; }
            this._targetIds = { b: attrs.target_brightness_entity_id || null, k: attrs.target_color_temp_entity_id || null };
            this._switchIds = {
                hcl: attrs.switch_entity_id || null,
                b: attrs.adapt_brightness_entity_id || null,
                k: attrs.adapt_color_entity_id || null,
            };
            const colorOff = this._colorDisabled();
            if (colorOff !== this._colorOff) { this._colorOff = colorOff; visualsChanged = true; }
            const sunTimes = attrs.sun_event_times || {};
            if (JSON.stringify(sunTimes) !== JSON.stringify(this._todaySun)) {
                this._todaySun = sunTimes;
                // a date preview keeps its own sun times
                if (!this._previewSun) {
                    this._sunTimes = sunTimes;
                    this._applySunTimes();
                    visualsChanged = true;
                }
            }
            const defaults = Array.isArray(attrs.default_points) && attrs.default_points.length >= 2 ? attrs.default_points : null;
            if (JSON.stringify(defaults) !== JSON.stringify(this._defaultPoints)) { this._defaultPoints = defaults; visualsChanged = true; }
            if (this._syncMode(hass, attrs)) visualsChanged = true;
            if (this._onServerPoints(attrs.control_points, attrs.sun_conflicts)) visualsChanged = true;
        }
        if (visualsChanged) this._renderAll();
        else this._renderStatus();
    }

    // Everything set hass reads from hass (see there); compared by identity
    _hassDepsOf(hass) {
        const states = hass.states || {};
        const entity = this.config && this.config.entity;
        const stateObj = entity ? states[entity] : undefined;
        const attrs = (stateObj && stateObj.attributes) || {};
        const related = [attrs.mode_entity_id, attrs.target_brightness_entity_id, attrs.target_color_temp_entity_id,
            attrs.switch_entity_id, attrs.adapt_brightness_entity_id, attrs.adapt_color_entity_id]
            .map(id => (id ? states[id] : undefined));
        let loaded = false;
        if (!stateObj) for (const _ in states) { loaded = true; break; } // loading → missing
        return [this.config, hass.locale, hass.language, hass.themes, hass.selectedTheme, hass.config,
            stateObj, ...related, loaded];
    }

    _dataStateOf(stateObj) {
        if (!stateObj) return this._hass && Object.keys(this._hass.states || {}).length ? "missing" : "loading";
        // Old attributes of an unavailable sensor are not current data
        if (["unavailable", "unknown"].includes(stateObj.state)) return "unavailable";
        const attrs = stateObj.attributes || {};
        if (!Array.isArray(attrs.control_points)) return "invalid";
        const points = hclNormalize(attrs.control_points);
        return points && points.length >= 2 ? "ready" : "invalid";
    }

    // Mirrors the mode select (the mode can also change via automations or restarts)
    _syncMode(hass, attrs) {
        const modeId = attrs.mode_entity_id;
        const modeState = modeId ? hass.states[modeId] : null;
        const mode = modeState ? modeState.state : null;
        // End of the scenario (attribute "until" of the select, ISO time or null):
        // only the status line uses it, so a new end alone needs no redraw
        const until = modeState && modeState.attributes ? Date.parse(modeState.attributes.until) : NaN;
        this._modeUntil = Number.isFinite(until) ? until : null;
        if (mode === this._currentMode) return false;
        this._currentMode = mode;
        return true;
    }

    // Night window of the validation from the anchor times (sleep → wake)
    _syncAnchors(attrs) {
        const toMin = (v) => {
            const m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
            return m ? (Number(m[1]) % 24) * 60 + Number(m[2]) : null;
        };
        const start = toMin(attrs.sleep_time);
        const end = toMin(attrs.wake_time);
        // shown in the editor (RM-E05); the times are set with their entities
        const anchors = start === null || end === null ? null : { wake: end, sleep: start };
        const anchorsChanged = JSON.stringify(anchors) !== JSON.stringify(this._anchorTimes || null);
        this._anchorTimes = anchors;
        if (start === null || end === null || start === end) return anchorsChanged;
        if (start === this._valSettings.nightStart && end === this._valSettings.nightEnd) return anchorsChanged;
        this._valSettings.nightStart = start;
        this._valSettings.nightEnd = end;
        this._lastValidationSig = null;
        return true;
    }

    // A new curve from the sensor. Returns true if the draft was replaced.
    _onServerPoints(raw, rawConflicts) {
        // Never replace points under the finger; the next update is processed
        // (even if nothing else changes until then)
        if (this._drag) { this._hassDeps = null; return false; }
        const conflicts = hclConflicts(rawConflicts);
        if (raw === this._server.ref && JSON.stringify(conflicts) === JSON.stringify(this._server.conflicts)) return false;
        // The sensor sends the stored times; anchored points move to today's time
        const points = hclApplySun(hclNormalize(raw), this._sunTimes);
        const key = hclKey(points, conflicts);
        this._server.ref = raw;
        if (key === this._server.key) return false;
        const previousKey = this._server.key;
        this._server.points = points;
        this._server.conflicts = conflicts;
        this._server.key = key;
        const draftKey = this._draftKey();
        if (this._savedKey === key) this._savedKey = null;

        const adoptAfterRevert = this._adoptRevision !== null && this._adoptRevision === this._revision;
        const clean = !this._points.length || (previousKey === null ? !this._undo.length : draftKey === previousKey);
        if (adoptAfterRevert || clean) {
            this._adoptRevision = null;
            this._adopt(points, adoptAfterRevert);
            return true;
        }
        const ownAction = this._pending && this._pending.key === key;
        if (draftKey !== key && !ownAction) this._serverChanged = true;
        this._recomputeDirty();
        return false;
    }

    _adopt(points, keepUndo = false) {
        if (!keepUndo) this._undo = [];
        this._points = points.map(p => ({ ...p }));
        this._conflicts = { ...this._server.conflicts };
        this._selected = -1;
        this._serverChanged = false;
        this._recomputeDirty();
        this._afterEdit(true);
    }

    _draftKey() {
        return hclKey(this._points, this._conflicts);
    }

    // New solar times (next day, location): anchored points of the saved
    // curve and the draft move with them; the selection stays on its point
    _applySunTimes() {
        if (this._server.points) hclApplySun(this._server.points, this._sunTimes);
        const selected = this._points[this._selected];
        hclApplySun(this._points, this._sunTimes);
        if (selected) this._selected = this._points.indexOf(selected);
    }

    _recomputeDirty() {
        const key = this._draftKey();
        this._isDirty = this._server.key !== null && key !== this._server.key && key !== this._savedKey;
    }

    // ------------------------------------------------------------ lifecycle
    // Dashboards may detach and re-attach a card while it is loading (masonry
    // moves cards into columns). What counts is whether the card is attached
    // when Chart.js has loaded; a detached card initialises on its next attach.
    async connectedCallback() {
        if (!this.shadowRoot) this.attachShadow({ mode: "open" });
        if (this._releaseTimer) { clearTimeout(this._releaseTimer); this._releaseTimer = null; }
        this.addEventListener("keydown", this._boundCardKey);
        if (this._initialized) {
            this._startTimers();
            this._renderAll();
            return;
        }
        if (this._initPromise) return;
        this._initPromise = (async () => {
            let ChartCtor;
            try {
                ChartCtor = await hclLoadChart();
            } catch (e) {
                if (!this.isConnected) return;
                this.shadowRoot.innerHTML = `<ha-card style="padding:16px; color:var(--error-color, #db4437);"></ha-card>`;
                this.shadowRoot.querySelector("ha-card").textContent = this._t("chart_error", { msg: e.message });
                return;
            }
            // The card may have been removed while Chart.js was loading
            if (!this.isConnected) return;
            this._Chart = ChartCtor;
            this.render();
            this._initCharts();
            this._bindEvents();
            this._initialized = true;
            this._applyTexts();
            this._applyTheme();
            this._startTimers();
            this._renderAll();
        })().finally(() => { this._initPromise = null; });
    }

    disconnectedCallback() {
        this._endDrag(false);
        this.removeEventListener("keydown", this._boundCardKey);
        if (this._resizeObserver) { this._resizeObserver.disconnect(); this._resizeObserver = null; }
        if (this._nowTimer) { clearInterval(this._nowTimer); this._nowTimer = null; }
        if (this._rafHandle) { cancelAnimationFrame(this._rafHandle); this._rafHandle = null; }
        // A card that stays removed releases its charts (Chart.js keeps every
        // instance registered until destroy()). Dashboards also detach cards
        // for a moment when they move them; those keep their charts.
        if (this._releaseTimer) clearTimeout(this._releaseTimer);
        this._releaseTimer = setTimeout(() => {
            this._releaseTimer = null;
            if (!this.isConnected) this._releaseCharts();
        }, HCL_RELEASE_DELAY);
    }

    // The draft, undo and server state stay; the next attach rebuilds the view
    _releaseCharts() {
        if (this._chartB) { this._chartB.destroy(); this._chartB = null; }
        if (this._chartK) { this._chartK.destroy(); this._chartK = null; }
        this._initialized = false;
        this._lastValidationSig = null;
    }

    _startTimers() {
        if (!this._resizeObserver) {
            this._resizeObserver = new ResizeObserver((entries) => {
                if (!entries.length || entries[0].contentRect.width === 0) return;
                if (this._rafHandle) cancelAnimationFrame(this._rafHandle);
                this._rafHandle = requestAnimationFrame(() => {
                    this._rafHandle = null;
                    if (this._initialized && !this._drag) {
                        if (this._chartB) this._chartB.resize();
                        if (this._chartK) this._chartK.resize();
                        this._updateVisuals();
                    }
                });
            });
            const container = this.shadowRoot.querySelector(".charts");
            if (container) this._resizeObserver.observe(container);
        }
        // The "now" marker moves once per minute
        if (!this._nowTimer) this._nowTimer = setInterval(() => this._updateVisuals(), 60000);
    }

    // ------------------------------------------------------------ static DOM
    render() {
        const chips = HCL_MODES.map(([mode, icon]) =>
            `<button class="chip" data-mode="${mode}" aria-pressed="false"><ha-icon icon="${icon}" aria-hidden="true"></ha-icon><span data-i18n="mode_${mode}"></span></button>`
        ).join("");

        this.shadowRoot.innerHTML = `
      <style>
          :host {
              display: block;
              /* fills a fixed height in a Sections view (RM-B26); auto otherwise */
              height: 100%;
              container-type: inline-size;
              /* Colours come from the Home Assistant theme */
              --hcl-b-color: var(--amber-color, #ffb300);
              --hcl-k-color: var(--cyan-color, #00acc1);
              --hcl-text: var(--primary-text-color, #212121);
              --hcl-text-2: var(--secondary-text-color, #727272);
              --hcl-divider: var(--divider-color, rgba(127, 127, 127, 0.25));
              --hcl-surface: var(--secondary-background-color, rgba(127, 127, 127, 0.08));
              --hcl-accent: var(--primary-color, #03a9f4);
              --hcl-warning: var(--warning-color, #ffa600);
              --hcl-error: var(--error-color, #db4437);
          }
          ha-card {
              display: block; height: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: auto;
              color: var(--hcl-text); padding-bottom: 12px; position: relative;
          }
          .card-header {
              padding: 16px 16px 8px 16px;
              display: flex; justify-content: space-between; align-items: center;
              flex-wrap: wrap; gap: 8px;
          }
          .title { font-weight: 500; font-size: 1rem; }
          .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
          button, select, input {
              font: inherit; font-size: 0.8125rem; color: var(--hcl-text);
              background: var(--hcl-surface);
              border: 1px solid var(--hcl-divider); border-radius: 16px;
              padding: 6px 12px; min-height: 32px; box-sizing: border-box;
          }
          button { cursor: pointer; }
          button:hover:not(:disabled) { border-color: var(--hcl-accent); }
          button:disabled, input:disabled { opacity: 0.45; cursor: default; }
          :focus-visible { outline: 2px solid var(--hcl-accent); outline-offset: 2px; }
          /* Accent only as border: text keeps the theme text colour (contrast) */
          button.primary { border: 2px solid var(--hcl-accent); font-weight: 600; }
          button.dirty { border-color: var(--hcl-warning); border-width: 2px; }
          button.icon { padding: 4px 10px; min-width: 36px; }
          select option { background: var(--card-background-color, #fff); color: var(--hcl-text); }
          .messages { margin: 0 16px 8px 16px; display: flex; flex-direction: column; gap: 4px; }
          .messages:empty { display: none; }
          .msg {
              border-left: 4px solid var(--hcl-warning);
              background: var(--hcl-surface);
              padding: 6px 8px; font-size: 0.8125rem; border-radius: 4px;
              display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
          }
          .msg.error { border-left-color: var(--hcl-error); }
          .msg.info { border-left-color: var(--hcl-accent); }
          .mode-selector { padding: 0 16px 12px 16px; display: flex; gap: 6px; flex-wrap: wrap; }
          .chip { display: flex; align-items: center; gap: 4px; }
          .chip ha-icon { --mdc-icon-size: 16px; }
          .chip.active {
              border: 2px solid var(--hcl-accent);
              background: var(--hcl-surface);
              background: color-mix(in srgb, var(--hcl-accent) 18%, transparent);
              font-weight: 600;
          }
          .chip.pending { border-style: dashed; border-color: var(--hcl-accent); }
          #now-info { padding: 0 16px 8px 16px; font-size: 0.875rem; }
          #draft-info { padding: 0 16px 8px 16px; font-size: 0.75rem; color: var(--hcl-text-2); }
          #draft-info:empty { display: none; }
          #anchor-info { padding: 0 16px 8px 16px; font-size: 0.75rem; color: var(--hcl-text-2); }
          #anchor-info:empty { display: none; }
          /* RM-O21: "N lights manual" hands the lights back to HCL (after a confirmation) */
          #btn-release { background: none; border: none; padding: 0; margin: 0; font: inherit; color: var(--hcl-accent);
              text-decoration: underline dotted; text-underline-offset: 2px; }
          #btn-release[hidden], #now-info[hidden] { display: none; }
          #btn-release::before { content: " · "; color: var(--hcl-text); text-decoration: none; display: inline-block; white-space: pre; }
          .toggle-row { padding: 0 16px 8px 16px; }
          .editor-section[hidden] { display: none; }
          .color-control[hidden] { display: none; }
          .charts {
              padding: 0 16px; display: grid; gap: 12px;
              grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
          }
          .chart-wrapper {
              position: relative; height: 230px; min-width: 0;
              background: var(--hcl-surface); border-radius: 12px; padding: 12px;
          }
          .chart-label {
              position: absolute; top: 10px; left: 16px;
              font-size: 0.6875rem; color: var(--hcl-text);
              text-transform: uppercase; letter-spacing: 0.5px;
              pointer-events: none; z-index: 5;
          }
          canvas { width: 100%; height: 100%; display: block; }
          .handle-layer {
              position: absolute; top: 12px; left: 12px; right: 12px; bottom: 12px;
              pointer-events: none; overflow: visible;
          }
          .handle {
              position: absolute; width: 12px; height: 12px; border-radius: 50%;
              margin-left: -6px; margin-top: -6px; cursor: grab;
              pointer-events: auto; z-index: 10; touch-action: none;
              border: 2px solid var(--card-background-color, #fff); box-sizing: border-box;
          }
          .handle::after { content: ''; position: absolute; inset: -10px; }
          /* Follows a sun time: ring and sun mark (moves day by day) */
          .handle.anchored { box-shadow: 0 0 0 2px var(--hcl-sun, #f9a825); }
          .sun-icon {
              position: absolute; left: 50%; top: -23px; width: 18px; height: 18px;
              transform: translateX(-50%); fill: var(--hcl-sun, #f9a825); pointer-events: none;
          }
          /* Crossed by a sun time: not used today */
          .handle.ignored {
              background: var(--card-background-color, #fff) !important; opacity: 0.6;
              border: 2px dashed var(--hcl-text-2);
          }
          .ignored-hint { color: var(--warning-color, #ffa600); }
          #conflict-row select { max-width: 100%; }
          #conflict-row[hidden], #preview-row[hidden] { display: none; }
          .point-editor #in-preview-date { width: auto; min-width: 9.5rem; }
          /* larger touch target, same visible point (RM-B27) */
          @media (pointer: coarse) { .handle::after { inset: -16px; } }
          /* Native slider per point for keyboard and screen readers (RM-B28);
             invisible, on top of the point, the point itself takes the pointer */
          .handle-input {
              position: absolute; left: 0; top: 0; width: 12px; height: 12px;
              margin: -6px 0 0 -6px; padding: 0; border: 0; opacity: 0;
              pointer-events: none; -webkit-appearance: none; appearance: none; background: transparent;
          }
          .handle-input:focus-visible + .handle { outline: 2px solid var(--hcl-text); outline-offset: 2px; }
          .handle-input:focus + .handle .handle-info { opacity: 1; }
          .handle:active { cursor: grabbing; }
          .handle.type-b { background: var(--hcl-b-color); }
          .handle.type-k { background: var(--hcl-k-color); }
          .handle.selected, .handle:focus-visible { outline: 2px solid var(--hcl-text); outline-offset: 2px; }
          .handle-info {
              position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%);
              background: var(--card-background-color, #fff); color: var(--hcl-text);
              border: 1px solid var(--hcl-divider); padding: 3px 6px; border-radius: 6px;
              font-size: 0.6875rem; font-family: monospace; white-space: nowrap;
              opacity: 0; pointer-events: none; transition: opacity 0.2s; z-index: 100;
          }
          .handle:hover .handle-info, .handle:active .handle-info, .handle:focus .handle-info { opacity: 1; }
          @media (prefers-reduced-motion: reduce) { .handle-info { transition: none; } }
          .point-editor {
              display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
              padding: 12px 16px 0 16px; font-size: 0.8125rem; color: var(--hcl-text-2);
          }
          .point-editor label { display: flex; gap: 4px; align-items: center; }
          .point-editor label[hidden] { display: none; }
          .point-editor input { width: 5.5em; border-radius: 8px; }
          .point-editor input[type=time] { width: 7.5em; }
          .point-editor input[aria-invalid=true] { border-color: var(--hcl-error); border-width: 2px; }
          .point-editor .hint { flex: 1 1 auto; }
          .actions { padding: 12px 16px 0 16px; justify-content: flex-end; }
          .footer-section { margin-top: 12px; padding: 0 16px; }
          .color-caption { font-size: 0.6875rem; color: var(--hcl-text-2); margin-bottom: 2px; }
          .color-bar { height: 8px; border-radius: 4px; width: 100%; border: 1px solid var(--hcl-divider); }
          .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
          @container (max-width: 360px) {
              .card-header, .messages, .mode-selector, .charts, .point-editor, .actions, .footer-section, #now-info, #draft-info, .toggle-row {
                  padding-left: 8px; padding-right: 8px; margin-left: 0; margin-right: 0;
              }
              .chart-wrapper { padding: 8px; height: 200px; }
              .handle-layer { top: 8px; left: 8px; right: 8px; bottom: 8px; }
          }
      </style>
      <ha-card>
          <div class="card-header">
              <span class="title" id="card-title"></span>
          </div>
          <div id="status" class="messages" role="status" aria-live="polite"></div>
          <div class="mode-selector" id="mode-chips" role="group">${chips}</div>
          <div id="now-info"><span id="now-text"></span><button id="btn-release" class="link" hidden></button></div>
          <div class="toggle-row"><button id="btn-toggle-editor" aria-expanded="false"></button></div>
          <div class="editor-section" id="editor-section">
              <div class="row actions">
                  <button id="btn-default" data-i18n="load_default" data-i18n-title="load_default_title"></button>
                  <button id="btn-revert" data-i18n="revert" data-i18n-title="revert_title"></button>
                  <button id="btn-test" data-i18n-title="preview_title"></button>
                  <button id="btn-save" class="primary" data-i18n="save" data-i18n-title="save_title"></button>
              </div>
              <div id="validation-area" class="messages"></div>
              <div id="draft-info"></div>
              <div id="anchor-info"></div>
              <div class="charts">
                  <div class="chart-wrapper">
                      <span class="chart-label" data-i18n="brightness" aria-hidden="true"></span>
                      <canvas id="chartB" role="img"></canvas>
                      <div class="handle-layer" id="handles-b"></div>
                  </div>
                  <div class="chart-wrapper color-control">
                      <span class="chart-label" data-i18n="color_temp" aria-hidden="true"></span>
                      <canvas id="chartK" role="img"></canvas>
                      <div class="handle-layer" id="handles-k"></div>
                  </div>
              </div>
              <span id="handle-help" class="sr-only" data-i18n="handle_help"></span>
              <div class="point-editor">
                  <button id="btn-add" class="icon" data-i18n-title="add_title">+</button>
                  <button id="btn-delete" class="icon" data-i18n-title="delete_title">−</button>
                  <button id="btn-undo" class="icon" data-i18n-title="undo_title">↶</button>
                  <label><span data-i18n="time"></span><input id="in-t" type="time" step="900"></label>
                  <label><span data-i18n="time_anchor"></span><select id="in-anchor">
                      <option value="" data-i18n="fixed_time"></option>
                      ${HCL_SUN_EVENTS.map(event => `<option value="${event}" data-i18n="sun_${event}"></option>`).join("")}
                  </select></label>
                  <label id="offset-label" hidden><span data-i18n="offset"></span><input id="in-offset" type="number" min="-1439" max="1439" step="1"></label>
                  <label><span data-i18n="brightness"></span><input id="in-b" type="number" min="0" max="100" step="1" inputmode="numeric">%</label>
                  <label class="color-control"><span data-i18n="color_temp"></span><input id="in-k" type="number" min="2000" max="7000" step="50" inputmode="numeric">K</label>
                  <span class="hint" id="editor-hint" data-i18n="no_selection"></span>
                  <span class="hint ignored-hint" id="ignored-hint" hidden></span>
              </div>
              <div class="point-editor" id="preview-row" hidden>
                  <label><span data-i18n="preview_date"></span><input id="in-preview-date" type="date"></label>
                  <button id="btn-preview-today" data-i18n="preview_today" hidden></button>
              </div>
              <div class="point-editor" id="conflict-row" hidden>
                  <span data-i18n="conflict_title"></span>
                  ${["morning", "evening"].map(half => `<label><span data-i18n="conflict_${half}"></span><select id="in-conflict-${half}">
                      <option value="sun" data-i18n="conflict_sun"></option>
                      <option value="fixed" data-i18n="conflict_fixed"></option>
                  </select></label>`).join("")}
              </div>
              <div class="footer-section color-control" aria-hidden="true">
                  <div class="color-caption" data-i18n="color_bar"></div>
                  <div class="color-bar" id="color-bar-gradient"></div>
              </div>
          </div>
      </ha-card>
    `;
    }

    _bindEvents() {
        const $ = (id) => this.shadowRoot.getElementById(id);
        $("btn-save").addEventListener("click", () => this._saveCurve());
        $("btn-test").addEventListener("click", () => this._testCurve());
        $("btn-revert").addEventListener("click", () => this._revertCurve());
        $("btn-undo").addEventListener("click", () => this._undoLast());
        $("btn-add").addEventListener("click", () => this._addPoint());
        $("btn-delete").addEventListener("click", () => this._deletePoint(this._selected));
        $("btn-toggle-editor").addEventListener("click", () => this._toggleEditor());
        $("btn-default").addEventListener("click", () => this._loadDefaultCurve());
        $("btn-release").addEventListener("click", () => this._releaseManual());
        ["in-anchor", "in-offset"].forEach(id => $(id).addEventListener("change", () => this._applyAnchor()));
        $("in-preview-date").addEventListener("change", (e) => this._setPreviewDate(e.target.value));
        $("btn-preview-today").addEventListener("click", () => this._setPreviewDate(""));
        ["morning", "evening"].forEach(half => $(`in-conflict-${half}`)
            .addEventListener("change", (e) => this._setConflict(half, e.target.value)));
        ["in-t", "in-b", "in-k"].forEach(id => $(id).addEventListener("change", () => this._applyNumeric()));
        $("chartB").addEventListener("dblclick", (e) => this._onChartDblClick(e));
        $("chartK").addEventListener("dblclick", (e) => this._onChartDblClick(e));
        this.shadowRoot.querySelectorAll(".chip").forEach(chip => {
            chip.addEventListener("click", () => this._setMode(chip.dataset.mode));
        });
    }

    _toggleEditor() {
        this._editorOpen = !this._editorOpen;
        this._renderLayout();
        if (this._editorOpen) requestAnimationFrame(() => this._refreshCharts());
    }

    // ------------------------------------------------------------ theme
    _readTheme() {
        const style = getComputedStyle(this);
        const v = (name, fallback) => (style.getPropertyValue(name) || "").trim() || fallback;
        return {
            b: v("--hcl-b-color", "#ffb300"),
            k: v("--hcl-k-color", "#00acc1"),
            // axis labels on the chart surface: primary text colour (contrast)
            text: v("--hcl-text", "#212121"),
            grid: v("--hcl-divider", "rgba(127,127,127,0.25)"),
            accent: v("--hcl-accent", "#03a9f4"),
            warning: v("--hcl-warning", "#ffa600"),
        };
    }

    _withAlpha(color, alpha) {
        const probe = document.createElement("canvas").getContext("2d");
        probe.fillStyle = "#000";
        probe.fillStyle = color;
        const c = probe.fillStyle;
        if (c.startsWith("#") && c.length === 7) {
            const n = parseInt(c.slice(1), 16);
            return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
        }
        return c.replace(/rgba?\(([^)]+)\)/, (m, inner) => {
            const parts = inner.split(",").slice(0, 3).map(s => s.trim());
            return `rgba(${parts.join(", ")}, ${alpha})`;
        });
    }

    _applyTheme() {
        if (!this._chartB || !this._chartK || !this.isConnected) return;
        const th = this._readTheme();
        this._theme = th;
        [[this._chartB, th.b], [this._chartK, th.k]].forEach(([chart, color]) => {
            chart.options.scales.y.grid.color = th.grid;
            chart.options.scales.y.ticks.color = th.text;
            chart.options.scales.x.ticks.color = th.text;
            chart.data.datasets[0].borderColor = color;
            chart.data.datasets[0].backgroundColor = this._withAlpha(color, 0.12);
        });
        this._chartB.data.datasets[1].borderColor = th.b;
        this._chartB.update("none");
        this._chartK.update("none");
    }

    // ------------------------------------------------------------ charts
    _initCharts() {
        const th = this._readTheme();
        this._theme = th;
        const axisY = (min, max) => ({
            min, max, display: true, position: "right",
            grid: { color: th.grid },
            ticks: { color: th.text, font: { size: 10 } },
        });
        // Each chart has its own time axis (00:00 … 24:00)
        const axisX = () => ({
            type: "linear", min: 0, max: HCL_DAY, display: true,
            grid: { display: false },
            ticks: {
                stepSize: 360, autoSkip: false, maxRotation: 0, color: th.text, font: { size: 10 },
                callback: (value) => (value % 360 === 0 ? this._fmt.time(value) : ""),
            },
        });
        const commonOpts = {
            responsive: true, maintainAspectRatio: false, animation: false,
            layout: { padding: 0 },
            plugins: { legend: false, tooltip: false },
            elements: { point: { radius: 0, hoverRadius: 0 }, line: { borderWidth: 2 } },
        };
        const bandPlugin = {
            id: "hclBands",
            beforeDraw: (chart) => {
                const ctx = chart.ctx;
                const yAxis = chart.scales.y;
                const xAxis = chart.scales.x;
                if (!xAxis || !yAxis) return;
                if (chart.canvas.id === "chartB") {
                    const { minB, maxB } = this._limits;
                    ctx.fillStyle = "rgba(127, 127, 127, 0.18)";
                    if (maxB < 100) ctx.fillRect(xAxis.left, yAxis.getPixelForValue(100), xAxis.width, yAxis.getPixelForValue(maxB) - yAxis.getPixelForValue(100));
                    if (minB > 0) ctx.fillRect(xAxis.left, yAxis.getPixelForValue(minB), xAxis.width, yAxis.getPixelForValue(0) - yAxis.getPixelForValue(minB));
                }
                this._getValidationAnnotations(chart.canvas.id === "chartB" ? "b" : "k").forEach(anno => {
                    ctx.fillStyle = anno.color;
                    const xStart = xAxis.getPixelForValue(anno.xMin);
                    const xEnd = xAxis.getPixelForValue(anno.xMax);
                    if (anno.xMin > anno.xMax) {
                        ctx.fillRect(xStart, yAxis.top, xAxis.right - xStart, yAxis.bottom - yAxis.top);
                        ctx.fillRect(xAxis.left, yAxis.top, xAxis.getPixelForValue(anno.xMax) - xAxis.left, yAxis.bottom - yAxis.top);
                    } else {
                        ctx.fillRect(xStart, yAxis.top, xEnd - xStart, yAxis.bottom - yAxis.top);
                    }
                });
            },
            // Current time and the fixed value of the active scenario
            afterDatasetsDraw: (chart) => {
                this._drawNowLine(chart);
                const scenario = this._scenarios[this._currentMode];
                if (!scenario) return;
                const isB = chart.canvas.id === "chartB";
                const value = isB ? scenario.b : scenario.k;
                if (value === null || value === undefined) return;
                this._drawOverrideLine(chart, value, isB ? this._theme.b : this._theme.k);
            },
        };
        const Chart = this._Chart;
        this._chartB = new Chart(this.shadowRoot.getElementById("chartB").getContext("2d"), {
            type: "line",
            data: { datasets: [
                { data: [], borderColor: th.b, fill: true, backgroundColor: this._withAlpha(th.b, 0.12) },
                // Brightness the lights get (min/max, scaling), shown only when it differs
                { data: [], borderColor: th.b, borderDash: [4, 4], borderWidth: 1.5, fill: false },
            ] },
            options: { ...commonOpts, scales: { x: axisX(), y: axisY(0, 100) } },
            plugins: [bandPlugin],
        });
        this._chartK = new Chart(this.shadowRoot.getElementById("chartK").getContext("2d"), {
            type: "line",
            data: { datasets: [{ data: [], borderColor: th.k, fill: true, backgroundColor: this._withAlpha(th.k, 0.12) }] },
            options: { ...commonOpts, scales: { x: axisX(), y: axisY(2000, 7000) } },
            plugins: [bandPlugin],
        });
    }

    _drawOverrideLine(chart, value, color) {
        if (!chart) return;
        const ctx = chart.ctx;
        const yPixel = chart.scales.y.getPixelForValue(value);
        const xAxis = chart.scales.x;
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.moveTo(xAxis.left, yPixel);
        ctx.lineTo(xAxis.right, yPixel);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = "bold 10px sans-serif";
        ctx.fillText(this._t(`mode_${this._currentMode}`).toUpperCase(), xAxis.left + 5, yPixel - 5);
        ctx.restore();
    }

    _drawNowLine(chart) {
        const xAxis = chart.scales.x;
        const yAxis = chart.scales.y;
        if (!xAxis || !yAxis) return;
        const x = xAxis.getPixelForValue(this._nowMinutes());
        const ctx = chart.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = this._theme ? this._theme.accent : "#03a9f4";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.moveTo(x, yAxis.top);
        ctx.lineTo(x, yAxis.bottom);
        ctx.stroke();
        ctx.restore();
    }

    // Current time of day in the Home Assistant time zone (the integration steers
    // the lights in this zone); falls back to the browser time zone
    _nowMinutes(date = new Date()) {
        if (this._timeZone) {
            try {
                const parts = new Intl.DateTimeFormat("en-US", {
                    timeZone: this._timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23",
                }).formatToParts(date);
                const get = (type) => Number(parts.find(p => p.type === type).value);
                return (get("hour") % 24) * 60 + get("minute");
            } catch (err) {
                // unknown time zone: use the browser time
            }
        }
        return date.getHours() * 60 + date.getMinutes();
    }

    // ------------------------------------------------------------ rendering
    _renderAll() {
        if (!this._initialized) return;
        this._renderLayout();
        this._renderChips();
        this._refreshCharts();
        this._renderStatus();
    }

    _renderLayout() {
        const $ = (id) => this.shadowRoot.getElementById(id);
        const ready = this._dataState === "ready";
        const compact = this.config && this.config.view === "compact";
        const showEditor = ready && (!compact || this._editorOpen);
        $("editor-section").hidden = !showEditor;
        const toggle = $("btn-toggle-editor");
        toggle.parentElement.hidden = !(ready && compact);
        toggle.textContent = this._t(this._editorOpen ? "close_editor" : "edit_curve");
        toggle.setAttribute("aria-expanded", String(showEditor));
        $("mode-chips").hidden = !ready;
    }

    _renderChips() {
        if (!this.shadowRoot) return;
        this.shadowRoot.querySelectorAll(".chip").forEach(chip => {
            const active = chip.dataset.mode === this._currentMode;
            const pending = chip.dataset.mode === this._pendingMode;
            chip.classList.toggle("active", active);
            chip.classList.toggle("pending", pending);
            chip.setAttribute("aria-pressed", String(active));
            chip.setAttribute("aria-busy", String(pending));
        });
    }

    _refreshCharts() {
        if (!this._chartB) return;
        if (this._chartB.canvas.clientWidth > 0 && this._chartB.width !== this._chartB.canvas.clientWidth) this._chartB.resize();
        if (this._chartK.canvas.clientWidth > 0 && this._chartK.width !== this._chartK.canvas.clientWidth) this._chartK.resize();
        this._rebuildHandles();
        this._updateVisuals();
    }

    _updateVisuals(retryCount = 0) {
        if (!this._chartB || !this._chartK || !this.isConnected) return;
        this._renderNowInfo();
        this._renderAnchorInfo();
        if (this._dataState !== "ready" || !this._points.length) {
            this._chartB.data.datasets.forEach(d => { d.data = []; });
            this._chartK.data.datasets[0].data = [];
            this._chartB.update("none");
            this._chartK.update("none");
            return;
        }
        // Skip while the editor is hidden (no layout)
        if (this._chartB.canvas.clientWidth === 0) return;

        this._ignoredNow = hclIgnored(this._points, this._sunTimes, this._conflicts);
        const data = this._calculateCurve();
        const effective = data.b.map(b => hclEffectiveB(b, this._limits));
        const limited = effective.some((b, i) => Math.abs(b - data.b[i]) > 0.5);
        this._chartB.data.datasets[0].data = data.t.map((t, i) => ({ x: t, y: data.b[i] }));
        this._chartB.data.datasets[1].data = limited ? data.t.map((t, i) => ({ x: t, y: effective[i] })) : [];
        this._chartK.data.datasets[0].data = data.t.map((t, i) => ({ x: t, y: data.k[i] }));

        this._runValidation(data);
        this._updateValidationUI();
        this._describeCharts(data);
        this._chartB.update("none");
        this._chartK.update("none");

        const xAxis = this._chartB.scales.x;
        if (!xAxis || xAxis.width <= 0 || xAxis.getPixelForValue(0) === undefined) {
            if (retryCount < 50) requestAnimationFrame(() => this._updateVisuals(retryCount + 1));
            return;
        }
        this._points.forEach((pt, idx) => {
            this._syncHandle(idx, pt, "b", this._chartB);
            this._syncHandle(idx, pt, "k", this._chartK);
        });
        this._updateColorBar(data);
    }

    // Wake and sleep time of the instance (curve sensor), only shown (RM-E05)
    _renderAnchorInfo() {
        const el = this.shadowRoot && this.shadowRoot.getElementById("anchor-info");
        if (!el) return;
        const a = this._dataState === "ready" ? this._anchorTimes : null;
        const text = a ? this._t("anchor_times", { wake: this._fmt.time(a.wake), sleep: this._fmt.time(a.sleep) }) : "";
        if (el.textContent !== text) el.textContent = text;
    }

    // "Now": the value HCL is aiming for (setpoint sensors), not the draft
    _renderNowInfo() {
        const $ = (id) => this.shadowRoot && this.shadowRoot.getElementById(id);
        const info = $("now-info");
        const el = $("now-text");
        const draftEl = $("draft-info");
        if (!el || !info) return;
        if (this._dataState !== "ready" || !this._points.length) {
            hclSetSpoken(el, "", "");
            this._setReleaseButton(null);
            if (info.hidden !== true) info.hidden = true;
            if (draftEl && !this._drag) hclSetSpoken(draftEl, "", "");
            return;
        }
        if (info.hidden !== false) info.hidden = false;
        const now = this._nowMinutes();
        const f = this._fmt;
        const mode = this._currentMode;
        const modeText = mode ? this._t(`mode_${mode}`) : null;
        const parts = [`${this._t("now")} ${f.clock(now)}`];
        if (modeText) parts.push(modeText);
        const untilText = mode && mode !== "auto" ? this._untilText(this._modeUntil) : null;
        if (untilText) parts.push(untilText);
        const states = (this._hass && this._hass.states) || {};
        const control = this._controlNotes(states);
        if (control.state) parts.push(control.state);
        const bState = this._targetIds.b ? states[this._targetIds.b] : undefined;
        const kState = this._targetIds.k ? states[this._targetIds.k] : undefined;
        const valid = (st) => !!st && st.state !== "" && Number.isFinite(Number(st.state));
        if (mode === "sleep") {
            parts.push(this._t("sleep_now"));
        } else if (valid(bState) && (this._colorDisabled() || valid(kState))) {
            // Base -> effective with the reason when an environmental feature
            // changes the value (RM-E01, E01-3); older integrations without
            // these attributes show the value alone
            const attrs = bState.attributes || {};
            const b = Number(bState.state);
            const base = Number(attrs.base_value);
            const changed = Number.isFinite(base) && Math.round(base) !== Math.round(b);
            // colour temperature changed by Visual Harmony (RM-E04)
            const kAttrs = (kState && kState.attributes) || {};
            const k = kState ? Number(kState.state) : NaN;
            const baseK = Number(kAttrs.base_value);
            const kChanged = Number.isFinite(baseK) && Math.round(baseK) !== Math.round(k);
            parts.push(changed ? `${f.percent(base)} → ${f.percent(b)}` : f.percent(b));
            if (!this._colorDisabled()) parts.push(kChanged ? `${f.kelvin(baseK)} → ${f.kelvin(k)}` : f.kelvin(k));
            const note = this._environmentNote(attrs.environment_status, attrs.environment_reason, changed);
            if (note) parts.push(note);
            if (!this._colorDisabled() && kChanged && String(kAttrs.environment_reason || "").startsWith("harmony_")) parts.push(this._t("env_harmony"));
            // a scenario with fixed values while the daylight compensation is set up (RM-F08 b)
            if (["focus", "relax", "cleaning"].includes(mode) && attrs.environment_reason === "daylight_scenario_bypass") {
                parts.push(this._t("env_scenario_fixed"));
            }
        } else if (bState || kState) {
            // The setpoint sensors exist but have no current value: no substitute
            parts.push(this._t("setpoint_unavailable"));
        } else {
            // No setpoint sensors (disabled, or an older integration): computed
            // from the active scenario or the saved curve, like the integration
            const fixed = mode && mode !== "auto" ? this._scenarios[mode] : null;
            if (fixed && Number.isFinite(Number(fixed.b)) && Number.isFinite(Number(fixed.k))) {
                parts.push(f.percent(Number(fixed.b)));
                if (!this._colorDisabled()) parts.push(f.kelvin(Number(fixed.k)));
            } else if (!mode || mode === "auto") {
                const today = this._server.points && this._previewSun
                    ? hclApplySun(this._server.points.map(p => ({ ...p })), this._todaySun)
                    : this._server.points;
                const v = today
                    ? hclValueAt(hclActive(today, this._todaySun, this._server.conflicts), now)
                    : this._calculateCurveAt(now);
                parts.push(f.percent(hclEffectiveB(v.b, this._limits)));
                if (!this._colorDisabled()) parts.push(f.kelvin(v.k));
            } else {
                parts.push(this._t("setpoint_unavailable"));
            }
        }
        hclSetSpoken(el, parts.join(" · "), parts.join(", "));
        // lights under manual control: a button that hands them back (RM-O21)
        this._setReleaseButton(control.manual);
        // The draft line appears with the first change: not while a point is
        // dragged (it would move the charts under the pointer, RM-B27)
        if (draftEl && !this._drag) {
            if (this._isDirty) {
                const v = this._calculateCurveAt(now);
                const head = `${this._t("draft")} ${f.clock(now)}: ${f.percent(hclEffectiveB(v.b, this._limits))}`;
                hclSetSpoken(draftEl, this._colorDisabled() ? head : `${head} · ${f.kelvin(v.k)}`,
                    this._colorDisabled() ? head : `${head}, ${f.kelvin(v.k)}`);
            } else {
                hclSetSpoken(draftEl, "", "");
            }
        }
    }

    // Whether the setpoint can take effect (RM-F06): HCL off, an adapt switch
    // off, lights under manual control. Nothing for an older integration
    // without the switch references.
    _controlNotes(states) {
        const ids = this._switchIds;
        const main = ids.hcl ? states[ids.hcl] : undefined;
        if (!main) return { state: null, manual: null };
        if (main.state === "off") return { state: this._t("hcl_off"), manual: null };
        // the target resolves to no light (e.g. an empty area, RM-F08 a)
        const targets = main.attributes && main.attributes.target_entities;
        if (Array.isArray(targets) && targets.length === 0) return { state: this._t("no_lights"), manual: null };
        const off = (id) => !!id && !!states[id] && states[id].state === "off";
        const bOff = off(ids.b);
        const kOff = off(ids.k);
        const state = bOff && kOff ? this._t("adapt_off")
            : bOff ? this._t("adapt_color_only") : kOff ? this._t("adapt_brightness_only") : null;
        const list = main.attributes && main.attributes.manual_control;
        const n = main.state === "on" && Array.isArray(list) ? list.length : 0;
        const manual = n === 1 ? this._t("manual_one") : n > 1 ? this._t("manual_many", { n }) : null;
        return { state, manual };
    }

    // "N lights manual" as a button (RM-O21); hidden without manual control
    _setReleaseButton(text) {
        const btn = this.shadowRoot && this.shadowRoot.getElementById("btn-release");
        if (!btn) return;
        const hidden = !text;
        if (btn.hidden !== hidden) btn.hidden = hidden;
        if (hidden) return;
        hclSetText(btn, text);
        const title = this._t("release_title");
        if (btn.title !== title) btn.title = title;
        const label = `${text}: ${title}`;
        if (btn.getAttribute("aria-label") !== label) btn.setAttribute("aria-label", label);
    }

    // Hand all lights under manual control back to HCL (RM-O21): the existing
    // action hcl_lighting.set_manual_control, after a confirmation
    async _releaseManual() {
        // addressed through the HCL switch: the permissions are those of
        // releasing manual control anywhere else (switch and lights)
        const switchId = this._switchIds.hcl;
        if (!this._hass || !switchId || this._pendingRelease) return;
        // the question names the number and, in Sleep, the consequence (RM-F09)
        const main = this._hass.states[switchId];
        const list = main && main.attributes && main.attributes.manual_control;
        const n = Array.isArray(list) ? list.length : 0;
        const key = this._currentMode === "sleep" ? "confirm_release_sleep" : "confirm_release";
        if (!confirm(this._t(key, { n }))) return;
        this._pendingRelease = true;
        try {
            await this._callService(
                "hcl_lighting", "set_manual_control",
                { entity_id: switchId, manual_control: false }, "release_failed",
            );
        } finally {
            this._pendingRelease = false;
            this._renderStatus();
        }
    }

    // Short reason of an environmental feature (daylight compensation) for the "now" line
    _environmentNote(status, reason, changed) {
        if (typeof reason !== "string" || !reason.startsWith("daylight_")) return null;
        if (status === "degraded" || status === "fallback") return this._t("env_daylight_sensor");
        // a rarely reporting sensor holds the reduction (RM-E02-33, RM-B62)
        if (reason === "daylight_hold_sample_old" && changed) return this._t("env_daylight_hold_old");
        if (reason === "daylight_hold_sample_budget" && changed) return this._t("env_daylight_hold_budget");
        if (status === "hold" && changed) return this._t("env_daylight_hold");
        if (status === "active" && changed) return this._t("env_daylight");
        return null;
    }

    // "until 07:00" (within 24 h) or "until 5.10. 07:00", in the Home Assistant time zone
    _untilText(ms, nowMs = Date.now()) {
        if (ms === null || ms === undefined || ms <= nowMs) return null;
        const f = this._fmt;
        const time = f.clock(this._nowMinutes(new Date(ms)));
        // The time alone is unambiguous up to one minute short of a day; an end
        // a full day ahead (duration 1440) would read like now (RM-B25)
        if (ms - nowMs < 24 * 3600 * 1000 - 60 * 1000) return this._t("until", { time });
        let date;
        try {
            date = new Intl.DateTimeFormat(f.language, {
                timeZone: this._timeZone || undefined, day: "numeric", month: "numeric",
            }).format(new Date(ms));
        } catch (err) {
            date = new Date(ms).toLocaleDateString();
        }
        return this._t("until", { time: `${date} ${time}` });
    }

    _describeCharts(data) {
        const f = this._fmt;
        const describe = (values, key, fmtValue) => {
            let min = 0, max = 0;
            values.forEach((v, i) => { if (v < values[min]) min = i; if (v > values[max]) max = i; });
            return this._t(key, {
                min: fmtValue(values[min]), tmin: f.clock(data.t[min]),
                max: fmtValue(values[max]), tmax: f.clock(data.t[max]),
            });
        };
        const cb = this.shadowRoot.getElementById("chartB");
        const ck = this.shadowRoot.getElementById("chartK");
        if (cb) cb.setAttribute("aria-label", describe(data.b.map(b => hclEffectiveB(b, this._limits)), "chart_b_desc", v => f.percent(v)));
        if (ck) ck.setAttribute("aria-label", describe(data.k, "chart_k_desc", v => f.kelvin(v)));
    }

    _updateColorBar(data) {
        const bar = this.shadowRoot.getElementById("color-bar-gradient");
        if (!bar) return;
        const stops = [];
        for (let i = 0; i <= 96; i += 8) {
            stops.push(`${this._kelvinToRgb(data.k[i])} ${((i / 96) * 100).toFixed(1)}%`);
        }
        bar.style.background = `linear-gradient(90deg, ${stops.join(", ")})`;
    }

    _kelvinToRgb(k) {
        const temp = k / 100;
        let r, g, b;
        if (temp <= 66) {
            r = 255;
            g = 99.4708025861 * Math.log(temp) - 161.1195681661;
            b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
        } else {
            r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
            g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
            b = 255;
        }
        const c = (x) => Math.min(255, Math.max(0, x));
        return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
    }

    _calculateCurve() {
        return hclSamples(this._activePoints());
    }

    _calculateCurveAt(t) {
        return hclValueAt(this._activePoints(), t);
    }

    _activePoints() {
        return hclActive(this._points, this._sunTimes, this._conflicts);
    }

    // ------------------------------------------------------------ status messages
    // Title: option "title", else the name of the instance, else the default (RM-F05)
    _renderTitle() {
        const el = this.shadowRoot.getElementById("card-title");
        if (!el) return;
        const configured = this.config && typeof this.config.title === "string" ? this.config.title.trim() : "";
        const entity = this.config && this.config.entity;
        const stateObj = this._hass && entity ? (this._hass.states || {})[entity] : null;
        const instance = stateObj && stateObj.attributes && typeof stateObj.attributes.instance === "string"
            ? stateObj.attributes.instance.trim() : "";
        hclSetText(el, configured || instance || this._t("title"));
    }

    _renderStatus() {
        if (!this.shadowRoot) return;
        this._renderTitle();
        const status = this.shadowRoot.getElementById("status");
        if (!status) return;
        const entity = this.config ? this.config.entity : "";
        const messages = [];
        if (this._dataState !== "ready") {
            messages.push({ cls: this._dataState === "loading" ? "info" : "error", text: this._t(`data_${this._dataState}`, { entity }) });
        } else {
            if (this._serviceError) messages.push({ cls: "error", text: this._serviceError });
            if (this._inputError) messages.push({ cls: "error", text: this._inputError });
            if (this._serverChanged) messages.push({ cls: "warning", text: this._t("server_changed"), action: "adopt" });
            if (this._previewActive) messages.push({ cls: "info", text: this._t("preview_active") });
            if (this._currentMode && this._currentMode !== "auto") {
                messages.push({ cls: "info", text: this._t("curve_applies_auto", { mode: this._t(`mode_${this._currentMode}`) }) });
            }
        }
        const sig = JSON.stringify(messages) + this._lang;
        if (sig !== this._statusSig) {
            this._statusSig = sig;
            status.innerHTML = "";
            messages.forEach(m => {
                const div = document.createElement("div");
                div.className = `msg ${m.cls}`;
                const span = document.createElement("span");
                span.textContent = m.text;
                div.appendChild(span);
                if (m.action === "adopt") {
                    const btn = document.createElement("button");
                    btn.id = "btn-adopt";
                    btn.textContent = this._t("adopt_server");
                    btn.addEventListener("click", () => this._adoptServer());
                    div.appendChild(btn);
                }
                status.appendChild(div);
            });
            status.classList.toggle("error", messages.some(m => m.cls === "error"));
        }
        this._updateUIState();
    }

    _updateUIState() {
        if (!this.shadowRoot) return;
        const $ = (id) => this.shadowRoot.getElementById(id);
        const busy = !!this._pending;
        const btnTest = $("btn-test");
        if (btnTest) {
            btnTest.classList.toggle("dirty", this._isDirty);
            hclSetText(btnTest, this._t("preview") + (this._isDirty ? " *" : ""));
            hclSetDisabled(btnTest, busy);
        }
        const btnSave = $("btn-save");
        if (btnSave) {
            // Save stays highlighted while the lights follow an unsaved preview
            btnSave.classList.toggle("dirty", this._isDirty || this._previewActive);
            hclSetDisabled(btnSave, busy || this._validationResult.errors.length > 0);
        }
        const btnRevert = $("btn-revert");
        if (btnRevert) hclSetDisabled(btnRevert, busy);
        const btnDefault = $("btn-default");
        if (btnDefault) hclSetDisabled(btnDefault, busy || !this._defaultPoints);
        const btnUndo = $("btn-undo");
        if (btnUndo) hclSetDisabled(btnUndo, this._undo.length === 0);
        this.shadowRoot.querySelectorAll(".color-control").forEach(el => { el.hidden = this._colorDisabled(); });
        this._renderNowInfo();
    }

    // ------------------------------------------------------------ handles
    _rebuildHandles() {
        // Each point: a native range input (keyboard, screen readers; RM-B28)
        // and the visible point (pointer). Rebuilt only when the number of
        // points changes, so a focused point keeps its focus (screen readers).
        let focusedType = null;
        let focusedIdx = -1;
        const activeEl = this.shadowRoot.activeElement;
        if (activeEl && activeEl.classList && activeEl.classList.contains("handle-input")) {
            focusedType = activeEl.classList.contains("type-b") ? "b" : "k";
            focusedIdx = parseInt(activeEl.dataset.idx, 10);
        }
        let rebuilt = false;
        const count = this._dataState === "ready" ? this._points.length : 0;
        ["b", "k"].forEach(type => {
            const container = this.shadowRoot.getElementById(`handles-${type}`);
            if (!container) return;
            if (container.querySelectorAll(".handle").length !== count) {
                rebuilt = true;
                container.innerHTML = "";
                for (let idx = 0; idx < count; idx++) container.append(...this._createHandle(idx, type));
            }
            container.querySelectorAll(".handle-input").forEach(input => {
                const idx = parseInt(input.dataset.idx, 10);
                input.setAttribute("aria-label", this._t(type === "b" ? "point_b" : "point_k", { n: idx + 1 }));
            });
            container.querySelectorAll(".handle").forEach(el => {
                el.classList.toggle("selected", parseInt(el.dataset.idx, 10) === this._selected);
            });
        });
        if (rebuilt && focusedType !== null && focusedIdx !== -1) {
            requestAnimationFrame(() => {
                const el = this.shadowRoot.querySelector(`#handles-${focusedType} .handle-input[data-idx="${focusedIdx}"]`);
                if (el) el.focus();
            });
        }
    }

    _createHandle(idx, type) {
        const input = document.createElement("input");
        input.type = "range";
        input.className = `handle-input type-${type}`;
        input.dataset.idx = idx;
        input.min = type === "b" ? "0" : "2000";
        input.max = type === "b" ? "100" : "7000";
        input.step = type === "b" ? "1" : "50";
        input.setAttribute("aria-describedby", "handle-help");
        input.addEventListener("keydown", (e) => this._onKeyDown(e, idx, type));
        input.addEventListener("input", () => this._onRangeInput(input, idx, type));
        input.addEventListener("focus", () => this._select(idx, false));
        const el = document.createElement("div");
        el.className = `handle type-${type}`;
        el.dataset.idx = idx;
        el.setAttribute("aria-hidden", "true");
        const tooltip = document.createElement("div");
        tooltip.className = "handle-info";
        el.appendChild(tooltip);
        el.addEventListener("pointerdown", (e) => this._onDragStart(e, idx, type, el));
        return [input, el];
    }

    // Value changed by the native slider itself (screen reader gestures)
    _onRangeInput(input, idx, type) {
        const pt = this._points[idx];
        if (!pt) return;
        const key = type === "b" ? "b" : "k";
        const value = Number(input.value);
        if (!Number.isFinite(value) || value === pt[key]) return;
        this._pushUndo();
        pt[key] = value;
        this._selected = idx;
        this._markChanged();
    }

    _syncHandle(idx, pt, type, chart) {
        const el = this.shadowRoot.querySelector(`#handles-${type} .handle[data-idx="${idx}"]`);
        const input = this.shadowRoot.querySelector(`#handles-${type} .handle-input[data-idx="${idx}"]`);
        if (!el) return;
        const x = chart.scales.x.getPixelForValue(pt.t);
        const yVal = type === "b" ? pt.b : pt.k;
        const y = chart.scales.y.getPixelForValue(yVal);
        el.style.transform = `translate(${x}px, ${y}px)`;
        const f = this._fmt;
        const valText = type === "b" ? f.percent(pt.b) : f.kelvin(pt.k);
        if (input) {
            input.style.transform = el.style.transform;
            const value = String(Math.round(yVal));
            if (input.value !== value) input.value = value;
            input.setAttribute("aria-valuetext", `${f.clock(pt.t)}, ${valText}`);
        }
        const by = this._ignoredNow ? this._ignoredNow.get(idx) : undefined;
        el.classList.toggle("anchored", !!pt.sun_event);
        this._syncSunIcon(el, pt.sun_event);
        el.classList.toggle("ignored", by !== undefined);
        const extra = [
            pt.sun_event ? this._t("anchored_to", { event: this._anchorLabel(pt) }) : null,
            by !== undefined ? this._t("ignored_short") : null,
        ].filter(Boolean);
        const info = [`${f.clock(pt.t)}`, valText, ...extra].join(" | ");
        if (input) input.setAttribute("aria-valuetext", [`${f.clock(pt.t)}, ${valText}`, ...extra].join(", "));
        const tooltip = el.querySelector(".handle-info");
        if (tooltip) tooltip.textContent = info;
    }

    // Icon of the sun event above an anchored point
    _syncSunIcon(el, event) {
        let icon = el.querySelector(".sun-icon");
        const path = HCL_SUN_ICONS[event];
        if (!path) { if (icon) icon.remove(); return; }
        if (!icon) {
            icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            icon.setAttribute("class", "sun-icon");
            icon.setAttribute("viewBox", "0 0 24 24");
            icon.setAttribute("aria-hidden", "true");
            icon.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path"));
            el.appendChild(icon);
        }
        icon.dataset.event = event;
        icon.firstChild.setAttribute("d", path);
    }

    // ------------------------------------------------------------ editing
    _pushUndo() {
        this._undo.push(JSON.stringify({ points: this._points, conflicts: this._conflicts }));
        if (this._undo.length > HCL_UNDO_LIMIT) this._undo.shift();
    }

    _undoLast() {
        if (!this._undo.length) return;
        const state = JSON.parse(this._undo.pop());
        this._points = hclApplySun(state.points, this._sunTimes);
        this._conflicts = state.conflicts;
        if (this._selected >= this._points.length) this._selected = -1;
        this._revision += 1;
        this._recomputeDirty();
        this._afterEdit(true);
    }

    _afterEdit(rebuild) {
        if (!this._initialized) return;
        if (rebuild) this._rebuildHandles();
        this._updateVisuals();
        this._updateEditor();
        this._renderStatus();
    }

    _markChanged(rebuild = false) {
        this._revision += 1;
        this._inputError = null;
        this._recomputeDirty();
        this._afterEdit(rebuild);
    }

    // Neighbour limits keep the points in chronological order (15-min grid)
    _timeBounds(idx) {
        const prev = idx > 0 ? this._points[idx - 1] : null;
        const next = idx < this._points.length - 1 ? this._points[idx + 1] : null;
        return {
            minT: prev ? prev.t + HCL_STEP : 0,
            maxT: next ? next.t - HCL_STEP : HCL_DAY - HCL_STEP,
        };
    }

    _select(idx, rebuild = true) {
        this._selected = idx;
        this.shadowRoot.querySelectorAll(".handle").forEach(el => {
            el.classList.toggle("selected", parseInt(el.dataset.idx, 10) === idx);
        });
        this._updateEditor();
        if (rebuild) this._updateVisuals();
    }

    _updateEditor() {
        if (!this.shadowRoot) return;
        const $ = (id) => this.shadowRoot.getElementById(id);
        const pt = this._points[this._selected];
        const has = !!pt;
        ["in-t", "in-b", "in-k", "in-anchor", "in-offset"].forEach(id => {
            if (!$(id)) return;
            $(id).disabled = !has;
            $(id).removeAttribute("aria-invalid");
        });
        if ($("btn-delete")) $("btn-delete").disabled = !has || this._points.length <= 2;
        if ($("btn-undo")) $("btn-undo").disabled = this._undo.length === 0;
        if ($("editor-hint")) $("editor-hint").style.display = has ? "none" : "";
        if (has) {
            $("in-t").value = minToTime(pt.t);
            $("in-b").value = Math.round(pt.b);
            $("in-k").value = Math.round(pt.k);
            $("in-anchor").value = pt.sun_event || "";
            $("in-offset").value = pt.offset || 0;
        } else if ($("in-t")) {
            $("in-t").value = ""; $("in-b").value = ""; $("in-k").value = "";
        }
        $("in-t").disabled = !has || !!pt.sun_event;
        $("offset-label").hidden = !has || !pt.sun_event;
        const hint = $("ignored-hint");
        const ignored = hclIgnored(this._points, this._sunTimes, this._conflicts);
        const by = has ? this._points[ignored.get(this._selected)] : undefined;
        hint.hidden = !by;
        hint.textContent = by ? this._t(by.sun_event ? "ignored_by" : "ignored_by_fixed",
            { event: this._anchorLabel(by), time: this._fmt.clock(by.t) }) : "";
        const row = $("conflict-row");
        $("preview-row").hidden = !this._previewSun && !this._points.some(p => p.sun_event);
        $("btn-preview-today").hidden = !this._previewSun;
        if (!this._previewSun && $("in-preview-date").value && !this._previewPending) $("in-preview-date").value = "";
        const halves = hclConflictHalves(this._points, ignored);
        row.hidden = halves.size === 0;
        ["morning", "evening"].forEach(half => {
            const select = $(`in-conflict-${half}`);
            select.value = this._conflicts[half];
            select.closest("label").hidden = !halves.has(half);
        });
    }

    // "Sunrise" or "Sunrise −30 min"
    _anchorLabel(pt) {
        if (!pt.sun_event) return this._fmt.clock(pt.t);
        const name = this._t(`sun_${pt.sun_event}`);
        const offset = pt.offset || 0;
        return offset ? `${name} ${offset > 0 ? "+" : "−"}${Math.abs(offset)} min` : name;
    }

    // "21 Dec 2026" in the language of the card
    _previewLabel() {
        if (!this._previewSun) return "";
        const [y, m, d] = this._previewSun.date.split("-").map(Number);
        return new Intl.DateTimeFormat(this._fmt.language, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
            .format(new Date(Date.UTC(y, m - 1, d)));
    }

    // Preview the curve with the sun times of another day (from the
    // integration, like today's); "" returns to today. Nothing is saved.
    async _setPreviewDate(value) {
        const token = (this._previewToken || 0) + 1;
        this._previewToken = token;
        let preview = null;
        if (value) {
            this._previewPending = true;
            try {
                const result = await this._hass.callWS({
                    type: "call_service", domain: "hcl_lighting", service: "get_curve",
                    service_data: { entity_id: this.config.entity, date: value }, return_response: true,
                });
                const times = result && result.response && result.response.sun_event_times;
                if (!times || typeof times !== "object") throw new Error("no sun_event_times");
                preview = { date: value, times };
            } catch (err) {
                if (token !== this._previewToken) return;
                this._inputError = this._t("preview_failed");
            } finally {
                if (token === this._previewToken) this._previewPending = false;
            }
            if (token !== this._previewToken) return;
        }
        this._previewSun = preview;
        this._sunTimes = preview ? preview.times : (this._todaySun || {});
        this._applySunTimes();
        this._afterEdit(true);
    }

    _setConflict(half, value) {
        if (!(half in HCL_CONFLICTS) || !HCL_CONFLICT_CHOICES.includes(value) || this._conflicts[half] === value) return;
        this._pushUndo();
        this._conflicts = { ...this._conflicts, [half]: value };
        this._markChanged();
    }

    _applyAnchor() {
        const pt = this._points[this._selected];
        if (!pt) return;
        const $ = id => this.shadowRoot.getElementById(id);
        const event = $("in-anchor").value;
        const raw = $("in-offset").value.trim();
        const offset = Number(raw);
        if (event && (raw === "" || !Number.isInteger(offset) || Math.abs(offset) > 1439)) {
            this._inputError = this._t("invalid_offset");
            $("in-offset").setAttribute("aria-invalid", "true");
            this._renderStatus();
            return;
        }
        const minute = (this._sunTimes || {})[event];
        const t = event && Number.isFinite(minute) ? hclMod(minute + offset) : pt.t;
        // Stored (reference) time: a new anchor starts at today's time, a new
        // offset moves it by the same amount (the reference order stays)
        const sameEvent = !!event && event === pt.sun_event;
        const ref = !event ? t : sameEvent ? hclMod(hclRef(pt) + offset - (pt.offset || 0)) : t;
        if (this._points.some(p => p !== pt && (p.t === t || hclRef(p) === ref))) {
            this._inputError = this._t("sun_collision");
            this._renderStatus();
            return;
        }
        if (event === (pt.sun_event || "") && (!event || offset === pt.offset)) return;
        this._pushUndo();
        if (event) { pt.sun_event = event; pt.offset = offset; pt.t = t; pt.ref = ref; }
        else { delete pt.sun_event; delete pt.offset; delete pt.ref; }
        this._points.sort((a, b) => a.t - b.t);
        this._selected = this._points.indexOf(pt);
        this._markChanged(true);
    }

    _movePointTime(pt, t) {
        if (pt.sun_event) {
            // Moving an anchored point changes its offset; the stored time moves along
            const offset = pt.offset || 0;
            pt.offset = Math.max(-1439, Math.min(1439, offset + t - pt.t));
            t = pt.t + pt.offset - offset;
            pt.ref = hclMod(hclRef(pt) + pt.offset - offset);
        }
        pt.t = t;
    }

    // Numeric input: invalid or incomplete values change nothing
    _applyNumeric() {
        const idx = this._selected;
        const pt = this._points[idx];
        if (!pt) return;
        const $ = (id) => this.shadowRoot.getElementById(id);
        const timeMatch = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(($("in-t").value || "").trim());
        const number = (id) => {
            const raw = ($(id).value || "").trim();
            const value = raw === "" ? NaN : Number(raw);
            return Number.isFinite(value) ? value : null;
        };
        const b = number("in-b");
        const k = number("in-k");
        const invalid = [];
        if (!timeMatch || Number(timeMatch[1]) > 23 || Number(timeMatch[2]) > 59) invalid.push("in-t");
        if (b === null) invalid.push("in-b");
        if (k === null) invalid.push("in-k");
        if (invalid.length) {
            this._updateEditor();
            invalid.forEach(id => $(id).setAttribute("aria-invalid", "true"));
            this._inputError = this._t(invalid.includes("in-t") ? "invalid_time" : "invalid_number");
            this._renderStatus();
            return;
        }
        const minutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
        const { minT, maxT } = this._timeBounds(idx);
        const t = pt.sun_event ? pt.t : Math.max(minT, Math.min(maxT, Math.round(minutes / HCL_STEP) * HCL_STEP));
        const nb = Math.max(0, Math.min(100, Math.round(b)));
        const nk = Math.max(2000, Math.min(7000, Math.round(k)));
        if (t === pt.t && nb === pt.b && nk === pt.k) { this._inputError = null; this._updateEditor(); this._renderStatus(); return; }
        this._pushUndo();
        pt.t = t; pt.b = nb; pt.k = nk;
        this._markChanged();
    }

    _insertPoint(t) {
        t = Math.max(0, Math.min(HCL_DAY - HCL_STEP, Math.round(t / HCL_STEP) * HCL_STEP));
        const existing = this._points.findIndex(p => p.t === t);
        if (existing !== -1) { this._select(existing); return; }
        const data = this._calculateCurveAt(t);
        this._pushUndo();
        const pt = { t, b: Math.round(data.b), k: Math.round(data.k) };
        this._points.push(pt);
        this._points.sort((a, c) => a.t - c.t);
        this._selected = this._points.indexOf(pt);
        this._markChanged(true);
    }

    // Adds a point in the middle of the largest gap between two points
    _addPoint() {
        if (!this._points.length) return;
        const pts = [...this._points].sort((a, c) => a.t - c.t);
        let best = { gap: -1, t: 0 };
        pts.forEach((p, i) => {
            const next = pts[(i + 1) % pts.length];
            const gap = hclMod(next.t - p.t) || HCL_DAY;
            if (gap > best.gap) best = { gap, t: hclMod(p.t + Math.round(gap / 2 / HCL_STEP) * HCL_STEP) };
        });
        if (best.gap < 2 * HCL_STEP) return;
        this._insertPoint(best.t);
    }

    _deletePoint(idx) {
        if (idx < 0 || idx >= this._points.length || this._points.length <= 2) return;
        this._pushUndo();
        this._points.splice(idx, 1);
        this._selected = -1;
        this._markChanged(true);
    }

    _onChartDblClick(e) {
        const chart = e.currentTarget.id === "chartB" ? this._chartB : this._chartK;
        if (!chart) return;
        const rect = chart.canvas.getBoundingClientRect();
        this._insertPoint(chart.scales.x.getValueForPixel(e.clientX - rect.left));
    }

    // Load the default curve of the instance into the editor (saved with Save)
    _loadDefaultCurve() {
        if (!this._defaultPoints) return;
        this._pushUndo();
        this._points = hclNormalize(this._defaultPoints);
        this._selected = -1;
        this._markChanged(true);
    }

    // Handles: Up/Down value, PageUp/PageDown large steps, Home/End min/max,
    // Left/Right time, Delete remove
    _onKeyDown(e, idx, type) {
        const pt = this._points[idx];
        if (!pt) return;
        const key = type === "b" ? "b" : "k";
        const [min, max, step, big] = type === "b" ? [0, 100, 1, 10] : [2000, 7000, 50, 500];
        const shift = e.shiftKey;
        const { minT, maxT } = this._timeBounds(idx);
        let next = null;
        let nextT = null;
        switch (e.key) {
            case "ArrowUp": next = pt[key] + (shift ? big : step); break;
            case "ArrowDown": next = pt[key] - (shift ? big : step); break;
            case "PageUp": next = pt[key] + big; break;
            case "PageDown": next = pt[key] - big; break;
            case "Home": next = min; break;
            case "End": next = max; break;
            case "ArrowLeft": nextT = pt.t - (shift ? 60 : HCL_STEP); break;
            case "ArrowRight": nextT = pt.t + (shift ? 60 : HCL_STEP); break;
            case "Delete":
            case "Backspace":
                e.preventDefault();
                this._deletePoint(idx);
                return;
            default:
                return;
        }
        e.preventDefault();
        if (next !== null) {
            next = Math.max(min, Math.min(max, next));
            if (next === pt[key]) return;
            this._pushUndo();
            pt[key] = next;
        } else {
            nextT = Math.max(minT, Math.min(maxT, nextT));
            if (nextT === pt.t) return;
            this._pushUndo();
            this._movePointTime(pt, nextT);
        }
        this._selected = idx;
        this._markChanged();
        e.target.focus();
    }

    // Dragging a handle. Every end of the gesture (up, cancel, lost capture,
    // removal of the card) goes through _endDrag.
    _onDragStart(e, idx, type, el) {
        if (this._drag) this._endDrag(false);
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
        const chart = (type === "b") ? this._chartB : this._chartK;
        const layer = this.shadowRoot.getElementById(`handles-${type}`);
        const drag = {
            pointerId: e.pointerId, idx, type, el, chart, moved: false,
        };
        this._drag = drag;
        this._select(idx, false);
        this._pushUndo();

        drag.onMove = (ev) => {
            if (ev.pointerId !== drag.pointerId || this._drag !== drag) return;
            drag.moved = true;
            const pt = this._points[drag.idx];
            if (!pt) return;
            const { minT, maxT } = this._timeBounds(drag.idx);
            // Read the position of the layer on every move: anything above the
            // charts may have moved it since the point was grabbed (RM-B27)
            const rect = layer.getBoundingClientRect();
            const rawT = chart.scales.x.getValueForPixel(ev.clientX - rect.left);
            const yVal = chart.scales.y.getValueForPixel(ev.clientY - rect.top);
            this._movePointTime(pt, Math.max(minT, Math.min(maxT, Math.round(rawT / HCL_STEP) * HCL_STEP)));
            if (type === "b") pt.b = Math.round(Math.max(0, Math.min(100, yVal)));
            else pt.k = Math.round(Math.max(2000, Math.min(7000, yVal)));
            if (!this._dragFrame) {
                this._dragFrame = requestAnimationFrame(() => {
                    this._dragFrame = null;
                    if (this._drag === drag) this._updateVisuals();
                });
            }
            this._revision += 1;
            this._recomputeDirty();
            this._updateUIState();
        };
        drag.onEnd = (ev) => {
            if (ev && ev.pointerId !== undefined && ev.pointerId !== drag.pointerId) return;
            this._endDrag(true);
        };
        el.addEventListener("pointermove", drag.onMove);
        el.addEventListener("pointerup", drag.onEnd);
        el.addEventListener("pointercancel", drag.onEnd);
        el.addEventListener("lostpointercapture", drag.onEnd);
        window.addEventListener("pointermove", drag.onMove);
        window.addEventListener("pointerup", drag.onEnd);
        window.addEventListener("pointercancel", drag.onEnd);
    }

    _endDrag(commit) {
        const drag = this._drag;
        if (!drag) return;
        this._drag = null;
        const { el } = drag;
        el.removeEventListener("pointermove", drag.onMove);
        el.removeEventListener("pointerup", drag.onEnd);
        el.removeEventListener("pointercancel", drag.onEnd);
        el.removeEventListener("lostpointercapture", drag.onEnd);
        window.removeEventListener("pointermove", drag.onMove);
        window.removeEventListener("pointerup", drag.onEnd);
        window.removeEventListener("pointercancel", drag.onEnd);
        try { if (el.hasPointerCapture && el.hasPointerCapture(drag.pointerId)) el.releasePointerCapture(drag.pointerId); } catch (err) { /* ignore */ }
        if (this._dragFrame) { cancelAnimationFrame(this._dragFrame); this._dragFrame = null; }
        if (!drag.moved) this._undo.pop(); // a click only selects the point
        if (commit && drag.moved) this._markChanged();
        else if (this._initialized) { this._updateValidationUI(); this._updateEditor(); this._updateUIState(); }
    }

    // ------------------------------------------------------------ service calls
    async _callService(domain, service, data, errorKey) {
        try {
            await this._hass.callService(domain, service, data);
            this._serviceError = null;
            return true;
        } catch (err) {
            const msg = (err && (err.message || err.code)) || String(err);
            this._serviceError = this._t(errorKey, { msg });
            return false;
        }
    }

    // Curve actions run one at a time; the result belongs to the draft revision
    // that was sent.
    async _curveAction(type, mode, points, errorKey) {
        if (this._pending) return false;
        const key = points ? hclKey(points, this._conflicts) : null;
        this._pending = { type, key };
        this._renderStatus();
        const data = { entity_id: this.config.entity, mode };
        if (points) data.points = points;
        if (points && points.some(p => p.sun_event)) data.conflicts = { ...this._conflicts };
        try {
            return await this._callService("hcl_lighting", "update_curve", data, errorKey);
        } finally {
            this._pending = null;
            this._renderStatus();
        }
    }

    async _saveCurve() {
        const points = hclStored(this._points);
        const key = hclKey(points, this._conflicts);
        if (await this._curveAction("save", "save", points, "save_failed")) {
            // Confirmed: the draft of this revision is saved, even before the
            // sensor reports it (later edits stay unsaved)
            this._savedKey = key;
            this._serverChanged = false;
            this._recomputeDirty();
            this._renderStatus();
        }
    }

    _testCurve() {
        return this._curveAction("preview", "preview", hclStored(this._points), "preview_failed");
    }

    async _revertCurve() {
        if (!confirm(this._t("confirm_revert"))) return;
        const revision = this._revision;
        if (await this._curveAction("revert", "revert", null, "revert_failed")) {
            // Edited while the call was running: keep the newer draft
            if (this._revision !== revision) return;
            // Load the saved curve (the sensor sends it now or with the next update)
            this._pushUndo();
            this._revision += 1;
            this._adoptRevision = this._revision;
            this._savedKey = null;
            if (this._server.points) this._adopt(this._server.points, true);
        }
    }

    _adoptServer() {
        if (!this._server.points) return;
        this._pushUndo();
        this._revision += 1;
        this._adopt(this._server.points, true);
    }

    _colorDisabled() {
        const id = this._switchIds && this._switchIds.k;
        return !!(id && this._hass && this._hass.states[id] && this._hass.states[id].state === "off");
    }

    async _setMode(mode) {
        if (!this.config || !this._hass || this._pendingMode) return;
        const stateObj = this._hass.states[this.config.entity];
        const modeId = stateObj && stateObj.attributes.mode_entity_id;
        if (!modeId || mode === this._currentMode) return;
        this._pendingMode = mode;
        this._renderChips();
        await this._callService("select", "select_option", { entity_id: modeId, option: mode }, "mode_failed");
        // The chips follow the confirmed state of the mode select
        this._pendingMode = null;
        this._renderChips();
        this._renderStatus();
    }

    // ------------------------------------------------------------ validation
    _runValidation(data) {
        this._validationResult = { errors: [], warnings: [] };
        const V = this._validationResult;
        const f = this._fmt;
        if (this._points.length < 2) {
            V.errors.push({ msg: this._t("val_min_points") });
            return;
        }
        // The stored times must differ (the integration keeps one point per time);
        // anchored points meeting today are handled as a crossing
        if (new Set(this._points.map(hclRef)).size !== this._points.length) {
            V.errors.push({ msg: this._t("sun_collision") });
        }
        hclIgnored(this._points, this._sunTimes, this._conflicts).forEach((j, i) => {
            const pt = this._points[i], by = this._points[j];
            V.warnings.push({ type: "ignored", msg: by.sun_event
                ? this._t("ignored_warning", { point: f.clock(pt.t), event: this._anchorLabel(by), time: f.clock(by.t) })
                : this._t("ignored_warning_fixed", { point: f.clock(pt.t), event: this._anchorLabel(pt), time: f.clock(by.t) }) });
        });
        const missing = new Set(this._points.filter(p => p.sun_event && !Number.isFinite((this._sunTimes || {})[p.sun_event])).map(p => p.sun_event));
        missing.forEach(event => V.warnings.push({ msg: this._t("sun_missing", { event: this._t(`sun_${event}`) }) }));
        for (let i = 0; i < data.t.length - 1; i++) {
            const dt = data.t[i + 1] - data.t[i];
            if (dt <= 0) continue;
            const slopeB = Math.abs(data.b[i + 1] - data.b[i]) / dt;
            const slopeK = Math.abs(data.k[i + 1] - data.k[i]) / dt;
            if (slopeB > this._valSettings.maxSlopeB) {
                V.warnings.push({ type: "slope", msg: this._t("val_slope_b", { time: f.clock(data.t[i]) }), xMin: data.t[i], xMax: data.t[i + 1] });
            }
            if (!this._colorDisabled() && slopeK > this._valSettings.maxSlopeK) {
                V.warnings.push({ type: "slope", msg: this._t("val_slope_k", { time: f.clock(data.t[i]) }), xMin: data.t[i], xMax: data.t[i + 1] });
            }
        }
        // one day of samples (00:00 … 23:45; 24:00 is the same as 00:00)
        const day = data.t.slice(0, -1);
        let peakMinutes = 0;
        day.forEach((t, i) => { if (data.b[i] > 70 && data.k[i] > 5000) peakMinutes += HCL_STEP; });
        if (!this._colorDisabled() && peakMinutes < this._valSettings.minDailyPeakDuration) {
            const rangesNeedK = [];
            const rangesNeedB = [];
            const addRange = (list, t) => {
                if (list.length > 0 && t === list[list.length - 1].end) list[list.length - 1].end += HCL_STEP;
                else list.push({ start: t, end: t + HCL_STEP });
            };
            day.forEach((t, i) => {
                const bHigh = data.b[i] > 70;
                const kHigh = data.k[i] > 5000;
                if (bHigh && !kHigh) addRange(rangesNeedK, t);
                if (kHigh && !bHigh) addRange(rangesNeedB, t);
            });
            let hasAdvice = false;
            rangesNeedK.forEach(r => {
                if (r.end - r.start >= 30) {
                    V.warnings.push({ type: "peak", targetChart: "k", msg: this._t("val_peak_k"), xMin: r.start, xMax: r.end });
                    hasAdvice = true;
                }
            });
            rangesNeedB.forEach(r => {
                if (r.end - r.start >= 30) {
                    V.warnings.push({ type: "peak", targetChart: "b", msg: this._t("val_peak_b"), xMin: r.start, xMax: r.end });
                    hasAdvice = true;
                }
            });
            if (!hasAdvice) {
                V.warnings.push({ type: "peak", targetChart: "b", msg: this._t("val_peak_short"), xMin: 600, xMax: 840 });
                V.warnings.push({ type: "peak", targetChart: "k", msg: this._t("val_peak_short"), xMin: 600, xMax: 840 });
            }
        }
        const { nightStart, nightEnd } = this._valSettings;
        const isNight = (t) => {
            const m = hclMod(t);
            return nightStart < nightEnd ? (m >= nightStart && m < nightEnd) : (m >= nightStart || m < nightEnd);
        };
        const nightB = [];
        const nightK = [];
        day.forEach((t, i) => {
            if (!isNight(t)) return;
            if (hclEffectiveB(data.b[i], this._limits) > 10) nightB.push(t);
            if (data.k[i] > 3000) nightK.push(t);
        });
        if (nightB.length > 2) this._addNightWarnings(nightB, "b", "val_night_b");
        if (!this._colorDisabled() && nightK.length > 2) this._addNightWarnings(nightK, "k", "val_night_k");
    }

    // Consecutive night samples as intervals; an interval over midnight is one
    // interval (e.g. 22:15–07:00), times are always valid clock times
    _addNightWarnings(times, chartType, key) {
        const intervals = [];
        times.forEach(t => {
            const last = intervals[intervals.length - 1];
            if (last && t === last.end) last.end += HCL_STEP;
            else intervals.push({ start: t, end: t + HCL_STEP });
        });
        if (intervals.length > 1 && intervals[0].start === 0 && intervals[intervals.length - 1].end === HCL_DAY) {
            const first = intervals.shift();
            intervals[intervals.length - 1].end = HCL_DAY + first.end;
        }
        const f = this._fmt;
        intervals.forEach(({ start, end }) => {
            this._validationResult.warnings.push({
                type: "night", targetChart: chartType,
                msg: this._t(key, { from: f.clock(start), to: f.clock(end) }),
                xMin: hclMod(start), xMax: end === HCL_DAY ? HCL_DAY : hclMod(end),
            });
        });
    }

    _getValidationAnnotations(chartType) {
        const list = [];
        const warn = this._theme ? this._theme.warning : "#ffa600";
        this._validationResult.warnings.forEach(w => {
            if (w.targetChart && w.targetChart !== chartType) return;
            if (w.xMin !== undefined && w.xMax !== undefined) {
                list.push({ xMin: w.xMin, xMax: w.xMax, color: this._withAlpha(warn, w.type === "slope" ? 0.3 : 0.15) });
            }
        });
        return list;
    }

    _updateValidationUI() {
        const area = this.shadowRoot.getElementById("validation-area");
        if (!area) return;
        // No layout change above the charts while a point is dragged (RM-B27);
        // the messages follow when it is released
        if (this._drag) return;
        // Only touch the DOM when the result changed
        const currentSig = JSON.stringify(this._validationResult);
        if (this._lastValidationSig === currentSig) return;
        this._lastValidationSig = currentSig;
        area.innerHTML = "";
        const add = (msg, cls) => {
            const div = document.createElement("div");
            div.className = `msg ${cls}`;
            div.textContent = msg;
            area.appendChild(div);
        };
        this._validationResult.errors.forEach(e => add(e.msg, "error"));
        if (!this._validationResult.errors.length) {
            this._validationResult.warnings.forEach(w => add(w.msg, "warning"));
        }
        this._updateUIState();
    }
}

// ---------------------------------------------------------------- helpers
function hclCurveSensors(hass) {
    if (!hass || !hass.states) return [];
    return Object.keys(hass.states)
        .filter(id => id.startsWith("sensor."))
        .filter(id => {
            const attrs = hass.states[id].attributes || {};
            return Array.isArray(attrs.control_points) && "mode_entity_id" in attrs;
        })
        .sort();
}

// ---------------------------------------------------------------- 6. editor
class HCLCurveCardEditor extends HTMLElement {
    setConfig(config) {
        this._config = { view: "full", ...config };
        this._render();
    }

    set hass(hass) {
        this._hass = hass;
        this._render();
    }

    _t(key) {
        const lang = ((this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en").split("-")[0];
        return (HCL_STRINGS[lang] || HCL_STRINGS.en)[key] || HCL_STRINGS.en[key];
    }

    // adapt_color switch of the selected instance: "Brightness only" turns it off
    _colorSwitch() {
        const sensor = this._hass && this._config.entity && this._hass.states[this._config.entity];
        const id = sensor && sensor.attributes.adapt_color_entity_id;
        const state = id && this._hass.states[id];
        return id ? { id, state: state ? state.state : null } : null;
    }

    _render() {
        if (!this._config) return;
        if (!this.shadowRoot) this.attachShadow({ mode: "open" });
        const sensors = hclCurveSensors(this._hass);
        const color = this._colorSwitch();
        const sig = JSON.stringify([sensors, this._config, this._t("editor_entity"), color, !!this._pendingColor, this._colorError || null]);
        if (sig === this._sig) return;
        this._sig = sig;
        const current = this._config.entity || "";
        const options = sensors.map(id => {
            const attrs = this._hass.states[id].attributes;
            return { id, name: attrs.instance || attrs.friendly_name || id };
        });
        this.shadowRoot.innerHTML = `
          <style>
              .form { display: flex; flex-direction: column; gap: 12px; }
              label { display: flex; flex-direction: column; gap: 4px; font-size: 0.875rem; }
              select, input { font: inherit; padding: 8px; border-radius: 6px; border: 1px solid var(--divider-color, #ccc);
                       background: var(--card-background-color, #fff); color: var(--primary-text-color, #212121); }
              label.check { flex-direction: row; align-items: center; gap: 8px; }
              .help { font-size: 0.75rem; color: var(--secondary-text-color, #727272); }
              .error { font-size: 0.75rem; color: var(--error-color, #db4437); }
          </style>
          <div class="form">
              <label><span id="l-entity"></span><select id="entity"></select></label>
              <label><span id="l-view"></span><select id="view"></select></label>
              <label><span id="l-title"></span><input id="title" type="text"></label>
              <div>
                  <label class="check"><input id="brightness-only" type="checkbox"><span id="l-brightness-only"></span></label>
                  <div class="help" id="brightness-only-help"></div>
                  <div class="error" id="brightness-only-error" role="alert"></div>
              </div>
          </div>`;
        const $ = (id) => this.shadowRoot.getElementById(id);
        $("l-entity").textContent = this._t("editor_entity");
        $("l-view").textContent = this._t("editor_view");
        $("l-title").textContent = this._t("editor_title");
        $("l-brightness-only").textContent = this._t("brightness_only");
        $("brightness-only-help").textContent = this._t("brightness_only_help");
        $("brightness-only-error").textContent = this._colorError || "";
        const only = $("brightness-only");
        only.checked = !!color && color.state === "off";
        only.disabled = !color || !["on", "off"].includes(color.state) || !!this._pendingColor;
        only.addEventListener("change", () => this._setBrightnessOnly(only.checked));
        const entitySelect = $("entity");
        if (!options.length) {
            const opt = document.createElement("option");
            opt.value = current;
            opt.textContent = current || this._t("editor_none");
            entitySelect.appendChild(opt);
        }
        if (current && !sensors.includes(current) && options.length) {
            const opt = document.createElement("option");
            opt.value = current;
            opt.textContent = current;
            entitySelect.appendChild(opt);
        }
        options.forEach(({ id, name }) => {
            const opt = document.createElement("option");
            opt.value = id;
            opt.textContent = `${name} (${id})`;
            entitySelect.appendChild(opt);
        });
        entitySelect.value = current;
        const viewSelect = $("view");
        [["full", "view_full"], ["compact", "view_compact"]].forEach(([value, key]) => {
            const opt = document.createElement("option");
            opt.value = value;
            opt.textContent = this._t(key);
            viewSelect.appendChild(opt);
        });
        viewSelect.value = this._config.view || "full";
        entitySelect.addEventListener("change", () => this._changed({ entity: entitySelect.value }));
        viewSelect.addEventListener("change", () => this._changed({ view: viewSelect.value }));
        const titleInput = $("title");
        titleInput.value = this._config.title || "";
        // "change" (leaving the field): the form is not rebuilt while typing
        titleInput.addEventListener("change", () => {
            const title = titleInput.value.trim();
            const update = { ...this._config };
            if (title) update.title = title; else delete update.title;
            this._config = update;
            this.dispatchEvent(new CustomEvent("config-changed", {
                detail: { config: this._config }, bubbles: true, composed: true,
            }));
        });
    }

    // Not part of the card configuration: switches the instance's colour
    // adaptation at once (the integration then sends brightness only)
    async _setBrightnessOnly(only) {
        const color = this._colorSwitch();
        if (!color || this._pendingColor) return;
        this._pendingColor = true;
        this._colorError = null;
        this._render();
        try {
            await this._hass.callService("switch", only ? "turn_off" : "turn_on", { entity_id: color.id });
        } catch (err) {
            const msg = (err && (err.message || err.code)) || String(err);
            this._colorError = this._t("color_failed").replace("{msg}", msg);
        } finally {
            this._pendingColor = false;
            // The checkbox follows the confirmed switch state
            this._sig = null;
            this._render();
        }
    }

    _changed(update) {
        this._config = { ...this._config, ...update };
        this.dispatchEvent(new CustomEvent("config-changed", {
            detail: { config: this._config }, bubbles: true, composed: true,
        }));
    }
}

// Curve maths for tests and tools (same results as the integration)
HCLCurveCard.curve = { normalize: hclNormalize, valueAt: hclValueAt, effectiveB: hclEffectiveB, samples: hclSamples,
    applySun: hclApplySun, ignored: hclIgnored, active: hclActive };

if (!customElements.get("hcl-curve-card")) customElements.define("hcl-curve-card", HCLCurveCard);
if (!customElements.get("hcl-curve-card-editor")) customElements.define("hcl-curve-card-editor", HCLCurveCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === "hcl-curve-card")) {
    window.customCards.push({
        type: "hcl-curve-card",
        name: "HCL Curve Card",
        preview: true,
        description: "Status and daily curve editor for HCL Lighting",
        documentationURL: "https://github.com/Ecronika/ha_hcl",
    });
}
