# HCL Lighting für Home Assistant

Die Integration führt Helligkeit und Farbtemperatur deiner Lichter über den Tag einer Kurve nach, angelehnt an die Empfehlungen der DIN SPEC 67600 / DIN/TS 67600. English version: [README.md](README.md).

![Die HCL-Kurvenkarte: Szenario-Chips, die Werte, die HCL jetzt sendet (hier durch Tageslicht abgesenkt), und die Tageskurve von Helligkeit und Farbtemperatur](https://raw.githubusercontent.com/Ecronika/ha_hcl/main/docs/images/card_de.png)

**Schnellstart:** über HACS installieren (siehe *Installation*), je Raum eine Instanz anlegen (Lichter, Aufwach- und Schlafenszeit), die Karte **HCL Curve Card** ins Dashboard setzen – fertig: eingeschaltete Lichter folgen der Kurve, beim Einschalten sofort. Wer ein Licht selbst ändert, pausiert HCL für dieses Licht. **Umstieg von Adaptive Lighting:** siehe [Umstieg von Adaptive Lighting](#umstieg-von-adaptive-lighting).

**Was HCL Lighting anders macht:** eigene Tageskurve, in der Karte gezeichnet und geprüft; echte Tageslichtregelung mit Luxsensor (Regelkreis mit Grenzen, keine Ein/Aus-Schwelle); nachvollziehbare manuelle Steuerung; HCL schaltet nie ein Licht ein – Präsenz, Taster und Automationen entscheiden, *wann* Licht ist, HCL, *wie* es aussieht; Sollwert-Sensoren für KNX/DALI-Gateways.

## Funktionen
- **Dashboard-Karte** zum Bearbeiten der Tageskurve (Helligkeit und Farbtemperatur), mit Vorschau, Standardkurve, Plausibilitäts-Hinweisen und Szenario-Chips.
- **Kurve** mit monotoner PCHIP-Interpolation (keine Überschwinger) aus Aufwach- und Schlafenszeit oder aus eigenen Punkten.
- **Szenarien** Auto, Fokus, Entspannen, Putzen, Nachtlicht und Schlafen.
- **Manuelle Steuerung**: Wer ein Licht selbst ändert, pausiert HCL für dieses Licht; HCL übernimmt es später wieder.
- **Helligkeit und Farbtemperatur getrennt**: zwei Schalter je Instanz.
- **Sofort beim Einschalten**: Lichter bekommen die HCL-Werte direkt nach dem Einschalten, ohne Übergang (wer während „Schlafen“ einschaltet, steuert manuell).
- **Sparsame Befehle**: Aktualisiert wird nur bei spürbarer Änderung (Helligkeit > 1 %, Farbtemperatur > 50 K); ein Licht, das einen Wert nicht erreicht, bekommt ihn höchstens dreimal (danach alle 15 Minuten).
- **Tageslichtkompensation** (optional): Ein Luxsensor im Raum senkt in Auto die Helligkeit, wenn genug Tageslicht da ist; mit der *visuellen Harmonie* (optional) wird die Farbtemperatur dann sanft wärmer.
- **Sollwert-Sensoren**, **Aktionen**, **Logbuch und Event** bei manueller Steuerung, **Diagnose** und **Reparatur-Hinweis** bei Doppelsteuerung.
- **Farbfähigkeiten** werden erkannt: Lichter mit Farbtemperatur bekommen sie immer direkt, begrenzt auf ihren Bereich (auch RGBCCT-Leuchten: kein Farbsprung an der Bereichsgrenze, kein RGB-Weiß; eine Leuchte im Farbmodus, z. B. aus der XY-Simulation bis 0.7, wird in den Farbtemperatur-Modus zurückgeholt); Farbleuchten ohne Farbtemperatur (XY, HS, RGB, RGBW, RGBWW) bekommen sie über XY (Kurvenbereich 2000–7000 K).

## Installation
HCL Lighting steht in der HACS-Standardliste:

[![HCL Lighting in HACS in deinem Home Assistant öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Ecronika&repository=ha_hcl&category=integration)

1. In HACS nach **HCL Lighting** suchen (oder den Knopf oben nutzen), öffnen und **Herunterladen** (ältere HACS-Versionen: Installieren), Home Assistant neu starten. Eine früher als benutzerdefiniertes Repository hinzugefügte Installation muss nichts ändern.
2. Einstellungen → Geräte & Dienste → Integration hinzufügen → **HCL Lighting**.
3. Name vergeben (z. B. „Wohnzimmer“), Lichter wählen (mindestens ein Ziel: Entitäten, Geräte, Bereiche, Etagen oder Labels; Lichtgruppen werden in ihre Mitglieder aufgelöst) und Aufwach- und Schlafenszeit festlegen. Bereiche, Geräte, Etagen und Labels löst Home Assistant selbst auf, mit den Regeln der installierten Version (wie bei Licht-Aktionen). In der Regel zählen ausgeblendete Lichter und Konfigurations-/Diagnose-Lichter, die über ein Gerät oder einen Bereich erreicht werden (z. B. Status-LEDs von Tastern), nicht mit; ein Licht mit eigenem Bereich gehört zu diesem und nicht zum Bereich seines Geräts; bei Versionen mit Unter-Geräten schließt ein Gerät diese ein. Details richten sich nach der installierten Version, z. B. ob ein Konfigurations-Licht mit dem gewählten Label selbst mitzählt. Direkt gewählte Lichter zählen immer (Lichtgruppen und Hue-Raum-/Zonengruppen mit Mitgliederliste werden in ihre Mitglieder aufgelöst, Hue-Gruppen ohne Mitgliederliste übersprungen). Lichter, die später in einen gewählten Bereich, ein Gerät, eine Etage oder ein Label kommen, werden automatisch übernommen.
4. Dashboard-Karte hinzufügen: Dashboard bearbeiten → **Karte hinzufügen** → **HCL Curve Card** (visueller Editor mit Instanz und Ansicht). Nach dem Anlegen einer Instanz zeigt eine einmalige Benachrichtigung das YAML mit der genauen Entity-ID, z. B.
   ```yaml
   type: custom:hcl-curve-card
   entity: sensor.wohnzimmer_curve_data
   ```
   Optional: `view: compact`, `title: Küche` (Standard: Name der Instanz).

Voraussetzung: Home Assistant **2024.12** oder neuer.

Die Karten-Ressource wird im UI-Modus der Dashboards automatisch als `/hcl_lighting_static/hcl-curve-card.js?v=<Version>` eingetragen; ein Update ersetzt den Eintrag. Im YAML-Modus selbst ergänzen:
```yaml
lovelace:
  resources:
    - url: /hcl_lighting_static/hcl-curve-card.js
      type: module
```
Ohne HACS: `custom_components/hcl_lighting` in den Ordner `custom_components` der Konfiguration kopieren und neu starten. Nach dem Entfernen der Integration bleibt die Ressource stehen (Einstellungen → Dashboards → ⋮ → Ressourcen); dort löschen, wenn die Karte nicht mehr gebraucht wird.

**Nach einem Update** die Dashboard-Seite im Browser ohne Cache neu laden (Strg+F5, am Mac Cmd+Shift+R; in der Companion-App den Frontend-Cache in den App-Einstellungen zurücksetzen), damit die neue Karte geladen wird.

**Lokale Installation prüfen**: Die Diagnose des Integrationseintrags herunterladen und `integration_manifest.version` prüfen; dort muss `0.10.0b6` stehen. Ist die Version älter, den vollständigen Ordner `custom_components/hcl_lighting` erneut kopieren, Home Assistant neu starten und den Frontend-Cache leeren. HACS-Updates können eine manuelle Installation überschreiben.

## Standardkurve
Aus Aufwach- und Schlafenszeit erzeugt (Werte für 07:00 / 22:00):
- **Morgen**: 30 % / 3000 K zur Aufwachzeit, 90 % / 4500 K 20 Minuten später, 100 % / 5000 K nach einer Stunde – morgens wird es schnell hell.
- **Tag**: 100 %; die Farbtemperatur steigt bis fünf Stunden nach der Aufwachzeit auf 6000 K und sinkt bis vier Stunden vor der Schlafenszeit auf 5000 K. Kein Mittagstief.
- **Abend**: ab drei Stunden vor der Schlafenszeit abfallend auf 10 % / 2200 K zur Schlafenszeit.
- **Nacht**: 5 % / 2200 K ab 15 Minuten nach der Schlafenszeit bis zur Aufwachzeit (Orientierungslicht; HCL schaltet nie ein Licht ein).
- Die Werte sind ingenieurmäßige Annahmen zwischen Blendung und Wirkung; keine Norm legt sie fest. Ist der Tag kürzer als etwa 9 Stunden, wird die Kurve auf die Spanne gestaucht.

Aufwach- und Schlafenszeit fragt die Einrichtung ab; danach sind sie Entitäten der Instanz (siehe [Aufwach- und Schlafenszeit](#aufwach--und-schlafenszeit)). Ohne eigene Kurve wandert die Standardkurve mit den Zeiten; eine in der Karte gespeicherte Kurve wird bei einer Änderung gestreckt. Speichern der Optionen behält Zeiten und Kurve.

## Optionen (Integration → Konfigurieren)
**1. HCL Lighting Optionen** (Kurve und Lichter)
- **Zu steuernde Lichter** (mindestens ein Ziel).
- **Minimale/Maximale Helligkeit** (1–100 %, Minimum kleiner als Maximum; Standard 3–100 %; Instanzen von vor 0.8.0 behalten ihr Minimum, 10 %, wenn es nie geändert wurde): Kurvenwerte außerhalb werden abgeschnitten; die Karte schattiert diese Bereiche und zeigt die wirksame Helligkeit gestrichelt. Fokus, Entspannen und Putzen bleiben ebenfalls in den Grenzen, Schlafen und Nachtlicht nicht.
- **Kompatibilitätsmodus (langsame/komplexe Lichter)**: für Lichter, die bei Aktualisierungen flackern oder stocken, z. B. IKEA TRÅDFRI (sie blenden je Befehl nur einen Wert über und ignorieren während eines Farbübergangs weitere Befehle). Helligkeit und Farbe gehen in zwei getrennten Befehlen: Lichter mit Farbtemperatur bekommen sie ohne Übergang (Übergang 0, damit kein Standardübergang eines Lichtprofils oder der Integration der Leuchte greift; ändert sich die Farbtemperatur stärker als die Helligkeit, geht die ganze Aktualisierung ohne Übergang), bei Farbleuchten mit XY-Simulation blendet nur der größere Teil der Änderung über; der zweite Befehl geht nur raus, wenn das Licht noch an ist und nicht zwischendurch von Hand geändert wurde. Scheitert das, werden die Werte einmal ohne Übergang gesendet (einmal als Warnung im Log, bis der zweiteilige Befehl wieder klappt). Gilt für Aktualisierungen mit Übergang; die Werte direkt nach dem Einschalten und Aktualisierungen ohne Übergang sind immer ein Befehl.

**2. Aktualisierung und manuelle Steuerung**
| Option | Standard | Bedeutung |
|---|---|---|
| Rückkehr zu HCL nach manueller Steuerung | 240 min | 0–1440 min; 0 = nie automatisch |
| Ausschalten beendet die manuelle Steuerung | an | Aus: ein pausiertes Licht bleibt pausiert, auch nach Aus- und Einschalten |
| Manuelle Steuerung über Neustarts behalten | aus | An: pausierte Lichter bleiben nach einem Neustart pausiert |
| Werte von Einschaltbefehlen behalten | aus | An: Ein Licht, das über Home Assistant mit eigener Helligkeit oder Farbe eingeschaltet wird (Szene, Automation, Sprache, App), behält diese Werte; es gilt dann als manuell gesteuert (zurück zu HCL nach der Rückkehrzeit oder nach Aus- und Einschalten) |


Im eingeklappten Abschnitt **Erweitert: Zeiten** (meist unverändert lassen):

| Option | Standard | Bedeutung |
|---|---|---|
| Aktualisierungsintervall | 27 s | Abstand der Aktualisierungen (15–300 s) |
| Übergangszeit der Aktualisierungen | 20 s | 0–300 s, kürzer als das Intervall; Lichter ohne Übergänge ignorieren sie |
| Übergang bei Szenario-Wechsel | wie Übergangszeit | 0–300 s; gilt auch, wenn ein zeitlich begrenztes Szenario endet; darf länger als das Intervall sein (die Lichter bleiben bis zum Ende in Ruhe) |

Ein eingeschaltetes Licht bekommt die Werte sofort, ohne Übergang (die Option „Übergangszeit beim Einschalten“ aus 0.6/0.7 entfällt mit 0.8.0).

**3. Szenarien**: Helligkeit (1–100 %) und Farbtemperatur (2000–7000 K) von **Fokus** (100 % / 5500 K), **Entspannen** (40 % / 2700 K), **Putzen** (100 % / 4000 K) und **Nachtlicht** (3 % / 2200 K) sowie die **Dauer** von Fokus/Entspannen/Putzen (0–1440 min, danach zurück zu Auto; 0 = bis zur Änderung).

**4. Tageslichtkompensation (optional)**: Ein **Luxsensor** im Raum senkt in **Auto** die Helligkeit, wenn genug Tageslicht da ist (gemessener Regelkreis). Geregelt wird die gesamte Beleuchtungsstärke am Sensor (Tageslicht und Leuchten) – sie dimmt also auch, wenn die Leuchten allein über dem Zielwert liegen; der Zielwert wird nicht immer erreicht (Grenzen siehe unten). Nach einem Update oder einer Neuinstallation aus.
- **Luxsensor** (Geräteklasse Beleuchtungsstärke) und **Ziel-Beleuchtungsstärke am Sensor** (50–2000 lx) sind bei eingeschalteter Funktion Pflicht. Der Zielwert ist ein Regelwert an der Sensorposition, kein Normwert (Arbeitsplätze weiterhin eigens planen und messen).
- Die Helligkeit liegt **nie über der Kurve** und **nie unter der Mindesthelligkeit**; die **Farbtemperatur bleibt unverändert** (außer durch die optionale *Visuelle Harmonie*, unten). HCL schaltet weiterhin nie ein oder aus.
- **Nur in Auto**: In einem Szenario (Fokus, Entspannen, Putzen, Nachtlicht, Schlafen) gelten die Szenario-Werte; die Absenkung bleibt erhalten und wird bei der Rückkehr zu Auto innerhalb von 2 Stunden weiterverwendet.
- Die Absenkung ändert sich **höchstens um 11 Prozentpunkte pro Minute** (unabhängig vom Intervall bis 60 s; bei längerem Intervall höchstens 11 Prozentpunkte je Aktualisierung, also langsamer), bei kleinen Abweichungen langsamer; eine **Glättung** des Messwerts (60 s) und ein **Totband über dem Zielwert** (5 % des Zielwerts, mindestens 20 lx) verhindern kleine Absenkungen. Unter dem Zielwert wird wieder angehoben (zu dunkel ist schlimmer als etwas zu hell); nur wenn das Anheben knapp unter dem Zielwert den Raum sofort zu hell gemacht hat (Sensor sieht die Leuchten stark), wiederholt HCL es erst, wenn es deutlich dunkler ist.
- **Keine Änderung ohne Wirkung**: Solange alle eingeschalteten Lichter manuell gesteuert werden (oder zu HCL zurückkehren), „Helligkeit anpassen“ aus ist oder „HCL aktiv“ aus ist, wird die Absenkung gehalten. Nach mehr als 2 Stunden beginnt sie neu (bei der Helligkeit, die die Lichter in Auto hatten, oder bei der Kurve). Ausgeschaltete Lichter folgen weiter dem Tageslicht – ein eingeschaltetes Licht startet gedimmt.
- **Sensor ohne Wert** (nicht verfügbar, unbekannt, keine Zahl oder 60 min ohne Meldung): Die Absenkung wird 5 Minuten gehalten, danach geht die Helligkeit langsam zur Kurve zurück. Ein einzelner ungültiger Wert ändert nichts. Für Sensoren, die nur bei Änderung melden, „Sensorwert veraltet nach“ auf 0 stellen.
- **Selten meldender Sensor**: Eine Absenkung braucht einen frischen Wert – eine Meldung, die älter als 10 Minuten ist, senkt nicht weiter, und eine Meldung senkt um höchstens 25 Prozentpunkte (eine niedrigere Kurve zählt nicht mit); eine neue Meldung setzt fort, Anheben ist immer möglich. Ein wiederholter gleicher Wert zählt nur als neue Meldung, wenn Home Assistant ihn erfasst (MQTT-Sensoren, z. B. Zigbee2MQTT, erfassen nur geänderte Werte). So verdunkelt eine kurze helle Phase den Raum nicht, solange der Sensor schweigt (manche Bewegungsmelder melden die Helligkeit ohne Bewegung nur etwa alle 50 Minuten). Mit einem solchen Sensor folgt das Licht anhaltendem Tageslicht in Stufen, und eine Absenkung geht erst mit einer neuen, dunkleren Meldung zurück (ohne sie erst nach „Sensorwert veraltet nach“, 60 Minuten, plus 5 Minuten Haltezeit); am besten eignet sich ein Sensor, der mindestens alle paar Minuten meldet, in Schritten kleiner als das Totband. „Sensorwert veraltet nach“ 0 schaltet die Altersprüfung und diese beiden Grenzen ab.
- **Neustart und Neuladen**: Die Absenkung wird gespeichert (höchstens alle 5 Minuten und beim Beenden von Home Assistant) und weiterverwendet, wenn sie höchstens 2 Stunden alt ist; sonst startet HCL bei der Helligkeit, die die Lichter in Auto hatten (nach Neuladen oder langer Pause), oder bei der Kurve (nach einem Neustart, weil die Herkunft der Lichtwerte nicht gespeichert wird). Kein Sprung auf die Kurve nach dem Speichern der Optionen.
- **Sensorposition**: Der Sensor soll den Raum sehen, nicht direkt die Leuchten. Ein Sensor, den die Leuchten stark anstrahlen (z. B. 100 lx mehr je Prozent Helligkeit), kann die Helligkeit um einige Prozent pendeln lassen; ein träger Sensor verstärkt das. Je Lichtzone eine Instanz mit eigenem Sensor; nutzen mehrere aktive Instanzen denselben Sensor, erscheint eine Reparaturmeldung.
- Die Sollwert-Sensoren zeigen den wirksamen Wert; ihre Attribute `base_value` (Kurve oder Szenario), `environment_status` und `environment_reason` erklären ihn, die Sollhelligkeit zusätzlich `reason_codes`, `measured_lux`, `filtered_lux`, `target_lux`, `cap_pct` und `sensor_age` (nicht im Verlauf). Die Karte zeigt z. B. „80 % → 35 % · 4000 K · Tageslicht“.

**Visuelle Harmonie** (optional, Beta, nur mit Tageslichtkompensation): Hat das Tageslicht die Helligkeit weit unter die Kurve gesenkt, wirkt die kühle Farbtemperatur der Kurve mit dem wenigen Kunstlicht unpassend. *Visuelle Harmonie* (*Ausgewogen* oder *Stark*, Standard *Aus*) begrenzt die Farbtemperatur dann sanft in Richtung wärmeres Licht – eine Komfort-Heuristik, keine Norm- oder Gesundheitsfunktion.
- Sie wirkt nur bei einer **tatsächlichen Absenkung** durch die Tageslichtkompensation (Helligkeit relativ zur Kurve; ab etwa 15 % Absenkung, voll ab 70 %); ein Raum, der durch die eigene Kurve oder Grenzen dunkel ist, wird nicht wärmer. **Nie kälter als die Kurve**, nur in **Auto**, nicht nachts.
- Nur die eigene Korrektur ändert sich langsam (wärmer höchstens 5 Mired pro Minute, zurück höchstens 10; bei einem Intervall über 60 s höchstens so viel je Aktualisierung, also langsamer); der Kurve folgt sie sofort. Beispiel: Kurve 100 % / 6500 K, Tageslicht senkt auf 20 %, *Ausgewogen*: etwa 4850 K.
- **Wetter-Entität** (optional): Das Außenlicht (Sonnenstand und Wetter: Sonne, Wolken, Nebel, Regen) verfeinert den Einfluss – klarer Himmel verstärkt, Dämmerung oder tiefe Sonne schwächen ab. Leer: die einzige Wetter-Entität, wenn es genau eine gibt, sonst nur der Sonnenstand. Das Wetter des Anbieters beschreibt die Region, nicht die Wolke vor dem Fenster; bei vielen Anbietern zählt ein bedeckter Wintertag als *dunkel bedeckt*. Keine Vorhersage-Abfrage, kein Netzwerkzugriff.
- Bei ausgeschaltetem „Helligkeit anpassen“ wirkt sie nicht; bei ausgeschaltetem „Farbtemperatur anpassen“ wird die Korrektur gehalten. Speichern der Optionen setzt mit der aktuellen Korrektur fort (kein Sprung); nach einem Neustart beginnt sie beim aktuellen Zielwert.
- Die Sollfarbtemperatur zeigt `base_value`, `environment_reason` (z. B. `harmony_warming`), `harmony_delta_mired`, `daylight_character`, `outdoor_quality` und `outdoor_confidence` (nicht im Verlauf); die Karte z. B. „100 % → 20 % · 6500 K → 4850 K · Tageslicht · visuelle Harmonie“.

Im eingeklappten Abschnitt **Erweitert: Tageslichtregelung**: Totband, Glättung, Regelband (Abweichung mit voller Geschwindigkeit; leer: der Zielwert, mindestens 50 und höchstens 300 lx – ein eingetragener Wert gilt stattdessen), maximale Geschwindigkeit, „Sensorwert veraltet nach“ (3600 s) und Haltezeit bei fehlendem Sensorwert (300 s).

**Hinweise zu Leuchtmitteln**: Manche Leuchtmittel haben Firmware-Grenzen, die HCL nicht beheben kann; die Optionen helfen dabei:
- **IKEA TRÅDFRI** (und ähnliche): **Kompatibilitätsmodus** einschalten (siehe oben).
- **Lichter glimmen nach „Schlafen“ weiter**: „Schlafen“ schaltet mit dem *Übergang bei Szenario-Wechsel* aus. Manche Leuchtmittel bleiben beim Ausschalten mit Übergang auf ihrer kleinsten Stufe stehen (berichtet für IKEA und AwoX/EGLO), während Home Assistant sie als aus zeigt. Diesen Übergang auf 0 s stellen.
- **Lichter schalten sich selbst wieder ein** (berichtet für Sengled): Während eines langen Übergangs ausgeschaltet, setzen sie ihn fort. Eine kurze *Übergangszeit der Aktualisierungen* wählen.
- **Alte Farbe beim Einschalten sichtbar**: HCL sendet seine Werte, sobald das Licht „an“ meldet; bis dahin zeigt es kurz seine vorherigen Werte. Abhilfe: das Licht mit den HCL-Werten einschalten (siehe *Rezepte*). Mit ZHA verhindert die Option „Enhanced light transition“, dass ein solcher Befehl mit Übergang von der alten Farbe aus überblendet.
- **Aktoren mit eigener Dimmgrenze** (KNX-/DALI-Dimmaktoren, Dimmermodule mit minimalem oder maximalem Dimmwert): *Minimale Helligkeit*, *Maximale Helligkeit* und *Nachtlicht: Helligkeit* auf diese Grenzen stellen. Ein Licht, das einen Wert nicht erreicht, bekommt denselben Befehl höchstens dreimal hintereinander (Befehl und zwei Wiederholungen, damit ein verlorener Funkbefehl nachgesendet wird); danach wartet HCL, bis sich der Wert oder das Licht ändert, und versucht es nur alle 15 Minuten erneut. Ein Befehl, der mit einem Fehler scheitert, wird wie bisher bei jeder Aktualisierung wiederholt.
- **Smarte Leuchtmittel an normalen Lichtschaltern**: Verliert das Leuchtmittel den Strom, während Home Assistant es weiter als „an“ zeigt (Zigbee2MQTT ohne Verfügbarkeitsprüfung oder vor deren Zeitlimit, ZHA vor dem Zeitlimit für netzbetriebene Geräte), meldet es beim Wiedereinschalten seine Einschaltwerte. HCL kann das nicht von einer Bedienung unterscheiden und wertet es als manuelle Steuerung bis zur Rückkehrzeit (Standard 4 Stunden). Abhilfe: Verfügbarkeit mit kurzem Zeitlimit einschalten (dann zählt eine Lücke über 5 Minuten als ausgeschaltet, und das Leuchtmittel bekommt beim Wiederkommen die HCL-Werte), das Leuchtmittel dauerhaft mit Strom versorgen (smarter Taster im entkoppelten Modus) oder eine kürzere Rückkehrzeit wählen. Mehrere Leuchtmittel, die gemeinsam wiederkommen, bekommen die HCL-Werte sofort; einen Befehl, den ein Leuchtmittel beim Hochfahren verpasst, sendet HCL bei der nächsten Aktualisierung erneut.
- **Not- und Sicherheitsbeleuchtung** nicht in die Ziele aufnehmen. Bei Bereichen, Etagen oder Labels eine solche Leuchte in Home Assistant ausblenden (ausgeblendete Lichter zählen über Bereich oder Gerät nicht mit) oder die Lichter einzeln bzw. über ein eigenes Label wählen. HCL schaltet nie ein, würde eine eingeschaltete Leuchte aber dimmen.
- **Schlafen oder Nachtlicht in Kinder- und Pflegeräumen**: Ein während „Schlafen“ eingeschaltetes Licht bleibt an (manuelle Steuerung) bis zur Rückkehrzeit oder – ohne „Manuelle Steuerung über Neustarts behalten“ – bis Home Assistant neu startet; dann schaltet HCL es aus. Wo nachts Licht gewollt sein kann, Nachtlicht verwenden oder die Option einschalten.
- **Lichter nur mit Ein/Aus** (Schaltaktor, Zwischenstecker, als Licht eingebundener Schalter): HCL passt an ihnen nichts an – Kurve, Nachtlicht und Szenarien ändern sie nicht; „Schlafen“ schaltet sie aus wie alle Lichter (seit 0.9.3). Ebenso bewirkt bei nur dimmbaren Lichtern „Farbtemperatur anpassen“ allein nichts. Die Karte zeigt „keine Lichter“ nur, wenn das Ziel gar kein Licht ergibt.
- **Hue-Raum- und Zonengruppen**, die ihre Lichter auflisten, werden in diese aufgelöst; Gruppen ohne Mitgliederliste (Hue-Bridges mit der älteren v1-API) werden übersprungen – ihre Lichter oder ihren Bereich wählen. Eine übersprungene Gruppe nennt das Log.

## Entitäten je Instanz
Jede Instanz ist ein Gerät mit diesen Entitäten (Entity-IDs neuer Installationen; bestehende Installationen behalten ihre IDs, nur die Anzeigenamen ändern sich; der Namensteil der ID folgt der Sprache beim Anlegen, z. B. `_hcl_aktiv`):

| Entität | Beispiel-ID | Zweck |
|---|---|---|
| **HCL aktiv** (Schalter) | `switch.wohnzimmer_hcl_aktiv` | HCL ein/aus. Wird diese Entität deaktiviert, steht die Instanz still (die Aktionen `apply`, `set_manual_control` und `set_scenario` melden das). Attribut `manual_control`: manuell gesteuerte Lichter. Die Attribute (`manual_control`, `target_entities`, `calculated_*`) sind Live-Werte und stehen nicht im Verlauf; den Verlauf zeigen die Sollwert-Sensoren, die manuelle Steuerung das Logbuch |
| **Helligkeit anpassen** (Schalter) | `switch.wohnzimmer_helligkeit_anpassen` | Aus: HCL lässt die Helligkeit unverändert (Schlafen schaltet trotzdem aus) |
| **Farbtemperatur anpassen** (Schalter) | `switch.wohnzimmer_farbtemperatur_anpassen` | Aus: HCL lässt die Farbtemperatur unverändert |
| **Szenario** (Auswahl) | `select.wohnzimmer_szenario` | Auto, Schlafen, Nachtlicht, Fokus, Entspannen, Putzen (auch die Chips der Karte). Attribut `until`: Ende eines zeitlich begrenzten Szenarios |
| **Aufwachzeit** (Zeit) | `time.wohnzimmer_aufwachzeit` | Beginn des aktiven Tages (Konfigurations-Entität, siehe [Aufwach- und Schlafenszeit](#aufwach--und-schlafenszeit)) |
| **Schlafenszeit** (Zeit) | `time.wohnzimmer_schlafenszeit` | Ende des Tages (Konfigurations-Entität) |
| **Sollhelligkeit** / **Sollfarbtemperatur** (Sensoren) | `sensor.wohnzimmer_sollhelligkeit` | Werte, die HCL jetzt sendet (Szenario, Min/Max, Tageslichtkompensation und visuelle Harmonie berücksichtigt; Schlafen 0 %), unabhängig von den Anpassungs-Schaltern und der manuellen Steuerung |
| **Curve Data** (Sensor) | `sensor.wohnzimmer_curve_data` | Daten für die Karte (Zustand: Zeit der letzten Änderung von Kurve, Szenario oder Anpassungs-Schalter). Attribute u. a. `instance` (Name der Instanz, Kartentitel), `preview_active` (Lichter folgen einer ungespeicherten Vorschau), `wake_time`, `sleep_time`, `default_points` (Standardkurve zu diesen Zeiten, für die Schaltfläche **Standardkurve** der Karte) |

## Szenarien
- **Auto**: Lichter folgen der Kurve.
- **Fokus / Entspannen / Putzen**: feste Werte (in den Optionen einstellbar, optional mit Dauer), innerhalb der minimalen/maximalen Helligkeit.
- **Gast** ist mit 0.9.0 entfallen (abgekündigt seit 0.8.0): stattdessen „HCL aktiv“ ausschalten. Eine Instanz, die in Gast stand, startet in Auto mit „HCL aktiv“ aus.
- **Schlafen**: Eingeschaltete Lichter werden ausgeblendet. Wer währenddessen ein Licht einschaltet, steuert es manuell; es bleibt an, bis es ausgeschaltet wird (oder die Rückkehrzeit abläuft).
- **Nachtlicht**: gedimmtes, warmes Licht (Standard 3 % / 2200 K). Eingeschaltete und nachts eingeschaltete Lichter bekommen diese Werte; HCL schaltet nichts ein oder aus.

Schlafen und Nachtlicht enden zur nächsten Aufwachzeit (zurück zu Auto); eine neue Aufwachzeit verschiebt dieses Ende (ein mit `duration` gesetztes Ende bleibt). Eine `duration` bei `hcl_lighting.set_scenario` ersetzt das Standardende jedes Szenarios (`duration: 0`: bis zur Änderung). Ein Szenario-Wechsel wird mit dem „Übergang bei Szenario-Wechsel“ gesendet.

## Manuelle Steuerung
HCL pausiert ein einzelnes Licht (der Schalter „HCL aktiv“ bleibt an), wenn
- Home Assistant Helligkeit oder Farbe mit einem Befehl ändert, der nicht von HCL stammt (App, Dashboard, Szene, Automation, Sprachassistent), oder
- das Licht Werte meldet, die von den HCL-Werten abweichen (z. B. Wandtaster, Hersteller-App): Helligkeit > 2 %, Farbtemperatur > 100 K, XY-Farbe > 0,05. Eine Meldung „an“ mit Helligkeit 0 (z. B. KNX, wenn der Helligkeitsstatus kurz vor oder nach dem Schaltstatus kommt) enthält keine Helligkeit und zählt dafür nicht.

Änderungen an einem Attribut, das HCL nicht anpasst (Anpassungs-Schalter), pausieren nicht. Home Assistant ordnet Meldungen eines Lichts bis 5 Sekunden nach einem Befehl diesem Befehl zu, auch eine Bedienung am Gerät (z. B. Dimmen am Tastdimmer direkt nach dem Einschalten). Solche Meldungen bewertet HCL nach ihren Werten: Weicht das Licht über seinen vorigen Wert hinaus ab, ist es sofort manuell gesteuert; bewegt es sich zurück Richtung vorigen Wert, entscheidet HCL am Ende des Übergangs (hat das Licht den HCL-Wert bis dahin nicht erreicht, ist es manuell gesteuert).

Das Licht kehrt zu HCL zurück, wenn es aus- und wieder eingeschaltet wird (mit „Ausschalten beendet die manuelle Steuerung“, Standard), oder nach der eingestellten Zeit (Standard 4 Stunden, gezählt ab der letzten Änderung von Hand; Meldungen des Lichts ohne Änderung, z. B. Funkqualität, starten sie nicht neu), wenn es noch an ist – mit einem sanften Übergang über 3 Minuten, den die normalen Aktualisierungen nicht unterbrechen (ein Szenario-Wechsel, eine Kurvenänderung oder Ausschalten beenden ihn). HCL schaltet nie ein Licht ein. Ein Licht, das bis zu 5 Minuten nicht erreichbar ist (`unavailable`/`unknown`, z. B. Neustart oder Funkaussetzer), bleibt manuell gesteuert; eine längere Lücke zählt wie Ausschalten. Pausierte Lichter bleiben pausiert, wenn Kurve oder Optionen gespeichert werden, auf Wunsch auch über Neustarts.

Standardmäßig bekommt ein eingeschaltetes Licht sofort die HCL-Werte, auch wenn der Einschaltbefehl eigene Werte enthielt (HCL bestimmt die Einschaltwerte); mit **Werte von Einschaltbefehlen behalten** bleiben sie erhalten (Szenen und Automationen haben Vorrang, das Licht gilt dann als manuell gesteuert). Manuell gesteuerte Lichter gibt die Karte mit einem Tippen auf „N Lichter manuell“ (mit Rückfrage) alle zurück, einzelne `hcl_lighting.apply` oder `hcl_lighting.set_manual_control` mit `lights`.

## Aktionen (Services)
| Aktion | Felder | Wirkung |
|---|---|---|
| `hcl_lighting.apply` | `entity_id` (beliebige Entität der Instanz), `lights` (optional), `transition` (s, optional), `release_manual_control` | Sendet die aktuellen Werte sofort an eingeschaltete Lichter. Die Lichter der Instanz werden beim Aufruf aufgelöst (Bereiche, Geräte, Labels, Gruppen), auch bei ausgeschaltetem *HCL aktiv*. Schaltet nie ein; manuell gesteuerte nur mit `release_manual_control: true`. Ein Übergang länger als der der Aktualisierungen wird nicht unterbrochen. Scheitert ein Lichtbefehl oder antwortet ein Licht nicht innerhalb von 10 s, endet die Aktion mit einem Fehler; die übrigen Lichter sind aktualisiert |
| `hcl_lighting.set_manual_control` | `entity_id`, `lights` (optional, Standard alle), `manual_control` (Standard `true`) | Lichter pausieren oder an HCL zurückgeben |
| `hcl_lighting.set_scenario` | `entity_id`, `scenario`, `duration` (min, optional; 0 = bis zur Änderung) | Setzt das Szenario; eine Dauer ersetzt das eingestellte Ende |
| `hcl_lighting.get_curve` | `entity_id`, `date` (optional) | Antwortdaten: `points` (aktive Kurve), `saved_points` (in der Karte gespeicherte eigene Kurve, gestreckt auf die aktuelle Aufwach- und Schlafenszeit; `null` ohne eigene Kurve), `preview_active`, `wake_time`, `sleep_time`, `date` und `sun_event_times` (Sonnenzeiten von `date`, Standard heute; `null` für ein Ereignis, das nicht stattfindet) |
| `hcl_lighting.update_curve` | `entity_id`, `mode`, `points` | Von der Karte genutzt: `mode` `preview`/`apply` (Punkte bis zum nächsten Neuladen, Standard `preview`; eine Änderung von Aufwach- oder Schlafenszeit lässt eine laufende Vorschau bestehen), `save` (dauerhaft mit der aktuellen Aufwach- und Schlafenszeit als Bezug, ohne die Integration neu zu laden; genau die Standardkurve dieser Zeiten legt keine eigene Kurve ab), `revert` (gespeicherte Kurve laden); `points`: mindestens 2 × `{t: 0–1440 min, b: 0–100 %, k: 2000–7000 K}` mit verschiedenen Zeiten (1440 = 00:00, andere Schlüssel werden ignoriert, für `revert` nicht nötig) |

**Berechtigungen**: Aufwach- oder Schlafenszeit ändern braucht die Steuerberechtigung für die Zeit-Entität (prüft Home Assistant) und für alle Lichter der Instanz, wie ein Anpassungs-Schalter. Benutzer mit eingeschränkten Rechten brauchen für die schreibenden Aktionen (`apply`, `set_manual_control`, `set_scenario`, `update_curve`) die Steuerberechtigung für die angegebene HCL-Entität, den Schalter „HCL aktiv“ (bei `set_scenario` auch die Szenario-Auswahl) und die unter `lights` genannten Lichter; `get_curve` braucht Leserechte. Sendet eine Aktion die HCL-Werte sofort an die Lichter, braucht sie zusätzlich die Steuerberechtigung für alle Lichter der Instanz – wie beim direkten Schalten: `apply` ohne `lights`, `set_manual_control` mit `manual_control: false` (aktualisiert sofort die ganze Instanz), `set_scenario`, `update_curve` sowie im Dashboard Szenario wählen, „HCL aktiv“ einschalten, die Anpassungs-Schalter und manuell gesteuerte Lichter zurückgeben. Lichter pausieren (`manual_control: true`) und HCL ausschalten senden keinen Befehl. Automationen sind nicht eingeschränkt (sie laufen ohne Benutzer); ein Skript, das ein Benutzer startet, läuft mit dessen Rechten – wie bei den Aktionen von Home Assistant selbst. Die Lichtbefehle einer Aktion laufen als der Benutzer, der sie ausgelöst hat (Logbuch, Traces); die regelmäßigen Aktualisierungen und das automatische Ende eines Szenarios laufen ohne Benutzer.

Beginnt oder endet die manuelle Steuerung eines Lichts, erscheinen ein Logbuch-Eintrag und das Event `hcl_lighting_manual_control` (`entity_id`, `manual_control`, `instance`, `config_entry_id`). Steuern zwei Instanzen dasselbe Licht für dasselbe Attribut, meldet eine Reparatur das. Diagnosedaten lassen sich auf der Integrationsseite herunterladen – ohne Namen der Instanz, Entitäts-, Geräte-, Bereichs-, Etagen- und Label-IDs als Pseudonyme (z. B. `light.redacted_1`), manuelle Steuerung als Alter in Minuten. Kurve und Aufwach- und Schlafenszeit bleiben für die Fehlersuche enthalten. Ab Home Assistant 2025.8 fügt Home Assistant die Reparaturmeldungen der Integration hinzu; deren IDs und Texte können Licht- oder Luxsensor-IDs und Instanznamen enthalten. Vor dem Veröffentlichen (z. B. in einem Issue) bitte prüfen.

## Aufwach- und Schlafenszeit
Die beiden Zeit-Entitäten einer Instanz (Geräteseite → *Konfiguration*) lassen sich im Dashboard oder per Automation ändern, z. B. für Werktag und Wochenende, einen Wecker oder den Urlaub; HCL selbst hat keine Wochen- oder Weckerlogik. Eine Änderung wirkt sofort mit dem „Übergang bei Aktualisierungen“, ohne die Integration neu zu laden; manuelle Steuerung, Szenarien und Tageslichtkompensation bleiben.
- **Regelmäßige Zeiten**: Regelmäßige Schlafenszeiten werden empfohlen (Konsens der National Sleep Foundation zur Schlafregelmäßigkeit; Brown et al. 2022). HCL macht keine Aussage zur Gesundheitswirkung.
- **Prüfregel**: Ein Zeitpaar braucht einen Tag (Aufwach- bis Schlafenszeit) von mehr als 6 Stunden und eine Nacht von mindestens 3 Stunden. Ein Wert, der die Regel verletzt, scheitert sichtbar (Fehler im Trace der Automation), der alte Wert bleibt.
- **Eigene Kurve wird gestreckt**: Tag und Nacht einer in der Karte gespeicherten Kurve werden je auf die neuen Zeiten gestreckt. Verschieben sich beide Zeiten um denselben Betrag, bleibt die Form exakt. Ändert sich nur die Aufwachzeit, verschiebt sich der Morgen, Tag und Abend werden anteilig gestaucht oder gedehnt – z. B. eine für 06:30 / 22:30 gespeicherte Standardkurve mit Aufwachzeit 08:30: 90 % um 08:48 (statt 20 Minuten nach dem Aufwachen), Abend ab 19:52 statt 19:30. Feste Abstände (Anstieg 20 Minuten, Abendphase 3 Stunden) bietet die mitwandernde Standardkurve.
- **Zurück zur Standardkurve**: in der Karte **Standardkurve** laden und speichern. Wer die Standardkurve absichtlich einfrieren will, verschiebt vor dem Speichern einen Punkt.
- **Hin und Her**: Zeiten hin und her zu ändern ist verlustfrei, solange dazwischen keine Kurve gespeichert wird; Speichern legt die sichtbaren Punkte als neuen Bezug ab. Punkte, die in einer stark gestauchten Kurve auf dieselbe Minute fielen und so gespeichert werden, kehren nicht zurück.
- **Große Verschiebungen**: Jedes Zwischenpaar muss die Prüfregel erfüllen. Bei einer Verschiebung unter (Tag − 6 Stunden) zuerst die Zeit setzen, die sich von der anderen entfernt; größere Verschiebungen (bei einem 15-Stunden-Tag ab 9 Stunden) brauchen Zwischenschritte.
- **Mehrere Instanzen**: die Zeit-Entitäten im Ziel einzeln aufzählen. Konfigurations-Entitäten erfasst Home Assistant nicht über Bereich, Gerät oder Etage, in 2024.12 und 2025.8 auch nicht über Labels (neuere Versionen nehmen direkt an der Entität gesetzte Labels mit).
- **„Zur Aufwachzeit“**: Der Zeit-Trigger von Home Assistant nimmt keine `time`-Entitäten (nur `input_datetime` und Zeitstempel-Sensoren); stattdessen ein Template-Trigger, siehe Rezept unten.

Werktags 06:30, am Wochenende 08:30:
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
      entity_id: time.wohnzimmer_aufwachzeit
    data:
      time: "{{ '08:30:00' if now().weekday() == 4 else '06:30:00' }}"
```

## Rezepte
Die Beispiele nutzen die aktuelle YAML-Schreibweise (`action:`, `triggers:`, `actions:`).

**Licht mit den HCL-Werten einschalten** (z. B. für Leuchten, die im ausgeschalteten Zustand keine Werte annehmen, oder für ein KNX-/DALI-Gateway):
```yaml
action: light.turn_on
target:
  entity_id: light.nachttisch
data:
  brightness_pct: "{{ states('sensor.wohnzimmer_sollhelligkeit') | int(50) }}"
  color_temp_kelvin: "{{ states('sensor.wohnzimmer_sollfarbtemperatur') | int(3000) }}"
```
Bei „Schlafen“ ist die Sollhelligkeit 0 % (das Licht wird ausgeschaltet); solange die Sensoren nicht verfügbar sind (z. B. beim Neustart), gelten die Werte in `int(...)`.

Mit **Werte von Einschaltbefehlen behalten** gilt ein so eingeschaltetes Licht als manuell gesteuert und folgt der Kurve nicht weiter. Soll es weiter angepasst werden, danach an HCL zurückgeben (schaltet selbst nichts ein):
```yaml
action: hcl_lighting.apply
data:
  entity_id: switch.wohnzimmer_hcl_aktiv
  lights: light.nachttisch
  release_manual_control: true
```

**Alle Lichter zur Aufwachzeit an HCL zurückgeben** (folgt der Aufwachzeit-Entität):
```yaml
triggers:
  - trigger: template
    value_template: "{{ now().strftime('%H:%M') == states('time.wohnzimmer_aufwachzeit')[:5] }}"
actions:
  - action: hcl_lighting.set_manual_control
    data:
      entity_id: switch.wohnzimmer_hcl_aktiv
      manual_control: false
```

**Kurve in eine andere Instanz kopieren**:
```yaml
- action: hcl_lighting.get_curve
  data:
    entity_id: sensor.wohnzimmer_curve_data
  response_variable: curve
- action: hcl_lighting.update_curve
  data:
    entity_id: sensor.schlafzimmer_curve_data
    mode: save
    points: "{{ curve.points }}"
```

**Tageslicht (Lux)**: Die Tageslichtkompensation (Optionen, Abschnitt 4) senkt die Helligkeit mit einem Luxsensor. Lichter bei genug Tageslicht ausschalten bleibt eine Automation: vor dem Ausschalten mit `set_manual_control` pausieren (mit „Ausschalten beendet die manuelle Steuerung“, Standard, endet die Pause beim Ausschalten; sonst danach an HCL zurückgeben).

## Umstieg von Adaptive Lighting
Beide Integrationen passen Helligkeit und Farbtemperatur an, mit unterschiedlicher Idee:
- **Kurve**: Adaptive Lighting folgt der Sonne (Sonnenauf- und -untergang, wahlweise feste oder begrenzte Zeiten); das Licht ändert sich also mit den Jahreszeiten. HCL folgt dem Tagesrhythmus: Die Standardkurve entsteht aus Aufwach- und Schlafenszeit und ist das ganze Jahr gleich; in der Karte lässt sie sich frei formen. Tageslicht berücksichtigt die optionale Tageslichtkompensation mit einem Luxsensor im Raum statt des Sonnenstands.
- **Schaltet nie ein**: HCL passt nur eingeschaltete Lichter an; das Einschalten bleibt bei Tastern, Präsenz und Automationen.
- **Manuelle Steuerung immer aktiv**: Ein von Hand oder von anderer Seite geändertes Licht wird pausiert – und kehrt standardmäßig nach 4 Stunden zu HCL zurück (Adaptive Lighting: nie, `autoreset_control_seconds: 0`).

**Vorgehen**
1. Einstellungen von Adaptive Lighting notieren (Helligkeitsgrenzen, Schlafwerte, Rückkehrzeit).
2. HCL Lighting installieren und je Adaptive-Lighting-Instanz (Raum oder Zone) eine Instanz mit denselben Lichtern anlegen; Aufwach- und Schlafenszeit festlegen.
3. **Adaptive Lighting für diese Lichter beenden**: die Lichter aus seiner Instanz entfernen oder die Instanz löschen. Steuern beide dasselbe Licht, wertet jede die Befehle der anderen als manuelle Änderung und pausiert das Licht.
4. Die Kurve in der Karte anpassen und *Nachtlicht* auf die bisherigen Schlafwerte stellen.
5. Automationen und Dashboards umstellen, die Schalter oder Aktionen von Adaptive Lighting nutzen (Tabelle).

| Adaptive Lighting | HCL Lighting |
|---|---|
| `lights` | *Zu steuernde Lichter* – auch Bereiche, Geräte, Etagen und Labels; Lichtgruppen werden aufgelöst |
| `min_brightness` / `max_brightness` | *Minimale/Maximale Helligkeit* (Standard 3–100 %) |
| `min_color_temp` / `max_color_temp` | Die Farbtemperaturen der Kurvenpunkte (2000–7000 K); jedes Licht wird auf seinen erreichbaren Bereich begrenzt |
| `sunrise_time`, `sunset_time` (mit `min_…`, `max_…`, `…_offset`) | Die Entitäten *Aufwachzeit* und *Schlafenszeit* (per Automation setzbar); die Kurve folgt nicht der Sonne |
| `brightness_mode` (`default`, `linear`, `tanh`) | Die Form der Kurve: Punkte in der Karte verschieben, hinzufügen oder löschen |
| `transition_until_sleep` | Der Abendteil der Kurve (bis zur Schlafenszeit) |
| Schalter Schlafmodus, `sleep_brightness`, `sleep_color_temp` | Szenario **Nachtlicht** (gedimmtes, warmes Licht; Standard 3 % / 2200 K, ab 2000 K) in der Szenario-Auswahl; **Schlafen** schaltet die Lichter aus. Beide enden zur nächsten Aufwachzeit |
| `sleep_rgb_color`, `prefer_rgb_color` | Nicht vorhanden: HCL nutzt immer die Farbtemperatur (Lichter ohne sie bekommen sie über eine XY-Simulation) |
| `interval` / `transition` | *Aktualisierungsintervall* (27 s) / *Übergangszeit der Aktualisierungen* (20 s), unter *Erweitert: Zeiten* |
| `initial_transition` | Nicht nötig: Ein eingeschaltetes Licht bekommt die Werte sofort, ohne Übergang |
| `sleep_transition` | *Übergang bei Szenario-Wechsel* |
| `take_over_control`, `detect_non_ha_changes` | Immer aktiv: Befehle von anderer Seite und gemeldete Werte, die von den HCL-Werten abweichen, pausieren das Licht (ohne Abfragen) |
| `take_over_control_mode` | HCL pausiert das ganze Licht (wie `pause_all`); Änderungen an einem Attribut, das es nicht anpasst (Anpassungs-Schalter), pausieren nicht |
| `autoreset_control_seconds` | *Rückkehr zu HCL nach manueller Steuerung* (Minuten, Standard 240; 0 = nie) |
| `adapt_only_on_bare_turn_on` | *Werte von Einschaltbefehlen behalten* (das Licht gilt dann als manuell gesteuert) |
| `separate_turn_on_commands`, `send_split_delay` | *Kompatibilitätsmodus* |
| `skip_redundant_commands` | Immer: Aktualisierung nur bei spürbarer Änderung |
| `intercept`, `multi_light_intercept` | Nicht vorhanden: HCL fängt `light.turn_on` nicht ab (es würde die Werte des Aufrufers überschreiben); es sendet seine Werte, sobald das Licht „an“ meldet. Damit die alte Farbe nicht kurz zu sehen ist, mit den HCL-Werten einschalten (*Rezepte*) |
| `only_once`, `adapt_delay`, `include_config_in_attributes` | Keine Entsprechung (einzelne Lichter mit `hcl_lighting.set_manual_control` pausieren; die Einstellungen stehen in den Diagnosedaten) |
| Hauptschalter / *Adapt brightness* / *Adapt color* | *HCL aktiv* / *Helligkeit anpassen* / *Farbtemperatur anpassen* |
| `adaptive_lighting.apply` | `hcl_lighting.apply` (schaltet nie ein; zum Einschalten mit HCL-Werten `light.turn_on` mit den Sollwert-Sensoren) |
| `adaptive_lighting.set_manual_control` | `hcl_lighting.set_manual_control` (immer das ganze Licht) |
| `adaptive_lighting.change_switch_settings` | Optionen unter *Konfigurieren* (bleiben über Neustarts erhalten); Szenarien mit `hcl_lighting.set_scenario` |

## Dashboard-Karte
**Nur Helligkeit** in der Kartenkonfiguration (Dashboard bearbeiten → Karte bearbeiten) deaktiviert „Farbtemperatur anpassen“ sofort für die ganze Instanz (nicht Teil der Kartenkonfiguration, *Abbrechen* macht es nicht rückgängig). Farbdiagramm, Farbfeld, Farbverlauf und farbbezogene Hinweise werden ausgeblendet; die gespeicherte Farbkurve bleibt erhalten.

**Zeitbezug** am ausgewählten Punkt: feste Uhrzeit, Sonnenaufgang, Sonnenuntergang, bürgerliche (Sonne 6° unter dem Horizont), nautische (12°) oder astronomische (18°) Morgen- oder Abenddämmerung, Sonnenhöchststand oder Sonnenmitternacht. **Versatz (Min)** ist negativ davor und positiv danach, auch über Mitternacht. Die Zeiten folgen täglich dem Standort und der Zeitzone von Home Assistant, auch in der Vorschau. Ziehen verändert den Versatz. Punkte mit Sonnenbezug tragen ein Sonnensymbol und einen Ring. Findet ein Ereignis nicht statt (z. B. Polarnacht oder in Sommernächten die astronomische Dämmerung ab etwa 49° Breite, die nautische ab etwa 55°), gilt die gespeicherte Punktzeit mit Hinweis in der Karte.

**Überholte Punkte**: Ein Punkt mit Sonnenbezug behält seine gezeichnete Reihenfolge zu den anderen Punkten. Wandert seine Sonnenzeit über (oder auf) einen anderen Punkt – z. B. fester Punkt um 07:00 und ein danach gezeichneter Sonnenaufgangspunkt, während der Sonnenaufgang auf 06:45 rückt –, wird einer der beiden ignoriert, bis die Sonnenzeit zurückwandert. Die Karte zeigt ignorierte Punkte hohl und gestrichelt, mit Hinweis im Editor und in den Meldungen. **Wenn eine Sonnenzeit einen festen Punkt überholt** legt fest, welcher bleibt, getrennt für morgens (fester Punkt vor 12:00) und nachmittags/abends: *Sonnenzeiten vor festen Zeiten bevorzugen* (Standard, der feste Punkt wird ignoriert) oder *Feste Zeiten vor Sonnenzeiten bevorzugen*. Jede Auswahl erscheint nur, wenn sie wirken kann: In dieser Tageshälfte gibt es einen festen Punkt und einen Punkt mit Sonnenbezug (oder ein fester Punkt dieser Hälfte wird heute überholt). Die Einstellungen werden mit der Kurve gespeichert. Überholen sich zwei Sonnenpunkte (nur mit großen Versätzen möglich), wird der gezeichnet spätere ignoriert. **Sonnenzeiten anzeigen für** (sichtbar bei Punkten mit Sonnenbezug) wählt einen anderen Tag, z. B. im Winter, und zeigt die Kurve mit dessen Sonnenzeiten, einschließlich der Punkte, die dann ignoriert würden; *Heute* kehrt zu heute zurück. Das ist nur eine Vorschau: Die Lichter folgen weiter den heutigen Sonnenzeiten, gespeichert werden muss nichts. Kurven mit Sonnenbezug werden bei Änderungen der Aufwach-/Schlafenszeit nicht gestreckt; feste Punkte behalten ihre Uhrzeit.

Punkte ziehen, mit ➕ oder Doppelklick hinzufügen, mit ➖, Entf oder Rücktaste löschen, Uhrzeit/Helligkeit/Farbtemperatur direkt eingeben, mit ↶ oder Strg+Z rückgängig machen; die Punkte bleiben zeitlich sortiert. **Vorschau** sendet die ungespeicherte Kurve an die Lichter, bis sie gespeichert oder verworfen oder die Integration neu geladen wird (Neuladen der Browserseite beendet sie nicht) (die Karte zeigt dann „Vorschau aktiv – nicht gespeichert“), **Speichern** übernimmt sie dauerhaft (ohne die Integration neu zu laden), **Verwerfen** lädt die gespeicherte Kurve. Schlägt Speichern fehl, zeigt die Karte den Fehler und die Änderungen bleiben als ungespeichert markiert. Die gestrichelte senkrechte Linie zeigt die aktuelle Uhrzeit (Zeitzone von Home Assistant), darunter stehen das aktive Szenario mit seinem Ende (z. B. „bis 07:00“) und die Werte, die HCL jetzt sendet (aus den Sollwert-Sensoren; „Sollwerte nicht verfügbar“, solange sie keinen Wert haben). Mit Tageslichtkompensation zeigt die Zeile Kurven- bzw. Szenario-Wert und wirksamen Wert, z. B. „80 % → 35 % · Tageslicht“ (auch „Tageslicht gehalten“, bei einem selten meldenden Sensor mit Grund, und „Tageslichtsensor ohne Wert“). Sie zeigt auch, ob die Werte wirken können: „HCL aus“, „nur Helligkeit“ oder „nur Farbtemperatur“ (ein Anpassungs-Schalter aus), „Anpassung aus“ (beide aus), „keine Lichter“ (das Ziel ergibt gerade kein steuerbares Licht, z. B. ein leerer Bereich) und die Zahl manuell gesteuerter Lichter (z. B. „2 Lichter manuell“ – antippen gibt sie nach einer Rückfrage an HCL zurück); bei Schlafen steht „Sollwert aus“ (manuell gesteuerte Lichter bleiben an), bei Fokus, Entspannen und Putzen mit eingerichteter Tageslichtkompensation „ohne Tageslichtregelung“ (feste Werte). Hinweise warnen vor unplausiblen Kurven, z. B. hellem oder kaltem Licht nachts (von der Schlafens- bis zur Aufwachzeit).

Die Szenario-Chips wechseln das Szenario; die Kurve lässt sich in jedem Szenario bearbeiten, wirkt aber nur in Auto. Wird die Kurve woanders geändert, während du bearbeitest, bleibt dein Entwurf erhalten und die Karte bietet „Diese Kurve laden“ an. **Standardkurve** lädt die Standardkurve zu Aufwach- und Schlafenszeit der Instanz in den Editor; unverändert gespeichert entfernt sie die eigene Kurve, die Standardkurve wandert dann wieder mit den Zeiten. Der Editor zeigt die Zeiten an („Aufwachen 07:00 · Schlafen 22:00“); eingestellt werden sie über ihre Entitäten. Bis 0.7 gab es stattdessen feste Vorlagen. Tastatur am gewählten Punkt: ↑/↓ Wert (Bild↑/Bild↓ in größeren Schritten), ←/→ Uhrzeit, Pos1/Ende Minimum/Maximum, Umschalt = größere Schritte, Entf/Rücktaste löschen. Sprache, Uhrzeit- und Zahlenformat folgen dem Home-Assistant-Profil, die Farben dem aktiven (hellen oder dunklen) Theme. Mit `view: compact` zeigt die Karte nur Status und Szenario-Chips, der Editor klappt bei Bedarf auf. Titel der Karte ist der Name der Instanz (Eintrag unter Einstellungen → Geräte & Dienste umbenennen, z. B. „Küche“) oder `title:` in der Kartenkonfiguration. Die Karte passt sich schmalen Spalten (ab 240 px) an. In Sections-Dashboards die Höhe auf „automatisch“ lassen: Die Höhe der Karte ändert sich mit ihrem Inhalt (Editor auf/zu, Hinweise); bei fester Höhe scrollt die Karte innen. Mit Screenreader ist jeder Punkt ein Schieberegler („Helligkeitspunkt 1, 07:00, 30 %“): Wert mit der Schieberegler-Geste des Screenreaders anpassen oder Punkt wählen und Uhrzeit und Werte in den Feldern unter den Diagrammen eingeben.

## Technische Details
- **Aktualisierung**: standardmäßig alle 27 s. Es läuft immer nur eine Aktualisierung: Ein Takt entfällt, solange noch gesendet wird; angeforderte Aktualisierungen (Szenario-Wechsel, Kurvenvorschau/-verwerfen, Rückgabe der manuellen Steuerung, `apply`) warten und werden danach gesendet (mehrere werden zusammengefasst).
- **Umgebungsregler**: einzige Stelle, an der aus dem Kurven- bzw. Szenario-Wert (Basis) der wirksame Sollwert wird. Jede reguläre Aktualisierung schreitet ihn einmal fort; Sollwert-Sensoren, `apply`, Karte und ein eingeschaltetes Licht lesen ihn, ohne ihn zu verändern. Geschwindigkeiten gelten je Zeit (echte Zeit seit der letzten Aktualisierung, höchstens 60 s). Ein Fehler in einer Funktion fällt auf den Wert ohne sie zurück und steht einmal im Log. Ohne konfigurierte Funktion sind die Werte genau die Basiswerte.
- **Ein Befehl je Licht**, damit ein fehlschlagendes Licht den Erfolg der anderen nicht verdeckt. Eine Aktualisierung wartet höchstens 10 s auf ihre Lichtbefehle; der Befehl wird nicht abgebrochen. Ein Licht bekommt keinen weiteren Befehl, solange einer läuft (auch über ein Neuladen der Integration und beim Einschalten).
- **Fehlgeschlagene Befehle** zählen nicht als gesendet (kein Übergangsschutz, keine falsche manuelle Steuerung bei der nächsten Meldung); die nächste Aktualisierung versucht es erneut. Ein dauerhaft fehlschlagendes Licht steht einmal als Warnung im Log und einmal, wenn es wieder Befehle annimmt (Wiederholungen auf Debug-Ebene).
- **Farbtemperatur**: Lichter mit eigener Farbtemperatur bekommen den Wert, den sie erreichen (begrenzt auf ihr Minimum/Maximum), auch wenn sie Farbe können (seit 0.8.0); Farblichter ohne Farbtemperatur erhalten sie über die XY-Simulation. Verglichen wird mit dem erreichbaren Wert (Lichter im XY-Modus nach Farbe). RGBW- und RGBWW-Leuchten werden wie Farbleuchten über XY gesteuert: Die Umrechnung von Home Assistant auf die Weißkanäle braucht deren Bereich, den diese Leuchten nicht melden.

Entwicklung und Tests: siehe [README (englisch), Development](README.md#-development).
