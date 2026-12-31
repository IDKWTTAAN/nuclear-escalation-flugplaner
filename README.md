# Nuclear Escalation Flugplaner

Flugplaner für den Modus **Nuclear Escalation** in War Thunder. Du wählst dein Flugzeug im Forschungsbaum und bekommst Bewaffnung, Flares und Düppel, Flughöhe und eine Route, die SAM-Stellungen und typische Jägerwege umgeht.

## Benutzung

1. Flugzeug im Forschungsbaum anklicken oder suchen.
2. Karte, Lage deines Hauptflugfelds, Art der Gegner-SAMs, Match-BR und Spielphase einstellen.
3. Unter „Waffe für dieses Ziel“ steht die Empfehlung mit Alternativen. Ein Klick rechnet die Route für die andere Waffe.
4. Dem Flugplan rechts folgen. Ein Klick auf eine Stellung berechnet eine Route dorthin.

## Wo kann ich fliegen?

Die zweite Ansicht färbt die Karte für den Tiefflug grün, gelb, rot und tiefrot. Ein Klick nennt Mindest- und Höchsthöhe, die Stellungen, die dort stören, und das nächste Tal oder Flussbett. Zerstörte Stellungen abhaken, dann färbt sich die Karte neu. An freien Stellen lassen sich eigene Beobachtungen wie Konvoi, Schiff oder SAM eintragen und direkt anfliegen.

Das Gelände ist mit 64 m (kleine Karten) bzw. 128 m Auflösung hinterlegt. Raketen mit eigenem Suchkopf gelten auch hinter Bergen als Gefahr, wenn ein anderes Radar das Flugzeug sieht. Gefahrenwerte sind Schätzungen.

## Garage, Vorschlag, Rang

In der Garage stehen die eigenen Flugzeuge. „Ich starte hier“ auf einem eigenen Flugfeld vergleicht sie für den gewählten Einsatz und schlägt Ziel, Flugzeug und Waffen vor. Gerade sichtbare fahrende Ziele haben Vorrang. Der Rang zählt eigene Treffer aus dem Kampfprotokoll mit Punkten dieser Seite. Alles liegt im lokalen Speicher des Browsers.

## Warnungen und Ansagen

Vier Modi unter Live: Sprache (ganze Sätze), Military Codes (kurze NATO-Begriffe), nur Töne, aus. Die Ansagen sind Bausteine aus `js/voice.js`. Ohne Aufnahmen spricht eine Stimme des Geräts. Eigene Aufnahmen: `node tools/voice.mjs text` gibt sechs Textblöcke für ElevenLabs aus (Modell Multilingual v2). Die sechs MP3 unter den angegebenen Namen nach `sounds/` legen und `python3 tools/cut_voice.py sounds/voice1.mp3 …` ausführen, das findet die einzelnen Ansagen und schreibt `sounds/voice.json`.

## Sprachen

Englisch ist Standard, Deutsch über den Knopf oben oder `?lang=de`. Texte stehen im Code als `_t('deutsch','englisch')`, in den HTML-Seiten als `data-de` oder `data-en`. `tools/i18n/` hat die Quelle der ersten Übersetzung.

## Live

„Live verbinden“ liest die Schnittstelle, die War Thunder während eines Gefechts selbst unter `localhost:8111` anbietet. Der Browser fragt beim ersten Mal nach Zugriff auf Apps auf diesem Gerät. Danach laufen von selbst:

- Flugzeug, Karte, Seite und Match-BR einstellen, eigene Position und sichtbare Gegner zeigen
- Zonen überwachen und mit Ton und Text warnen (Zone hier, Zone voraus, zu hoch, Gegnerjäger, neue Flugabwehr in der Nähe)
- zerstörte Stellungen aus dem Kampfprotokoll übernehmen und die Zonen neu rechnen. Frühwarnradare und Depots kommen nach 15, Flak an Depots und SAMs nach 12 Minuten zurück. SAM-Stellungen haben keinen Zeitgeber.
- den eigenen Punkt von der Spielkarte (Mitteltaste, `point_of_interest`) übernehmen: als Ziel samt Route, dazu Uhrzeit, Kurs, Entfernung und Flugzeit

Das Protokoll nennt keinen Ort. Eigene Treffer werden über die eigene Position zugeordnet (dafür den Spielernamen eintragen), Treffer anderer nur, wenn es eindeutig genug ist. Sonst fragt die Seite nach. Angezeigt wird nur, was auch die Spielkarte zeigt. Die Daten bleiben im Browser.

`tools/build_names.py` erzeugt die Einheitennamen des Protokolls in allen Spielsprachen.

## Eigene Angaben

Zerstörte SAMs lassen sich abhaken, eigene Abschüsse eintragen. Beides ändert die Routen sofort. Der Link in der Adresszeile speichert den ganzen Einsatz.

## Was aus dem Spiel kommt und was geschätzt ist

| Aus den Spieldaten | Geschätzt |
|---|---|
| Positionen und Zusammensetzung aller Stellungen je BR | Risiko einer Route |
| Reichweiten, Lenkverfahren, Abstände in den Stellungen | Wege der gegnerischen Jäger |
| Pylone, Waffen, Radarbänder der Anti-Radar-Raketen | Abwurfentfernungen von Bomben |
| Geländehöhen und Sichtlinien | Aufteilung Flares und Düppel |

## Lokal starten

```
python -m http.server
```

## Daten aktualisieren

Braucht Python mit `numpy` und `Pillow` sowie Klone von [War-Thunder-Datamine](https://github.com/gszabi99/War-Thunder-Datamine) und [nuclear-thunder-interactive-map](https://github.com/majorlier/nuclear-thunder-interactive-map).

```
python tools/build_maps.py <nuclear-thunder-interactive-map> <War-Thunder-Datamine> .
python tools/build_planes.py <War-Thunder-Datamine> .
node tools/test_engine.js
```

## Quellen

- Spieldaten und Bilder: War Thunder Datamine von gszabi99. Rechte bei Gaijin Entertainment.
- Idee, aufbereitete Kartendaten und Geländehöhen: [majorlier](https://github.com/majorlier/nuclear-thunder-interactive-map).
- Schrift: Barlow, SIL Open Font License.

Inoffizielles Fanprojekt ohne Verbindung zu Gaijin Entertainment.

## Höhenraster

Zeile 0 der Rasterdateien `data/h_*.webp` ist **Norden**. `setMap` in `js/engine.js` dreht sie beim Laden um. Geprüft mit einem aufgezeichneten Flug: Flughöhe minus Radarhöhe weicht 1 bis 6 m vom Raster ab.

## 3D-Garage

`js/hangar.js` (Halle, Kamera) und `js/models.js` (Flugzeuge) laden erst, wenn die Garage offen ist. Detaillierte Modelle liegen in `models/` (FlightGear, GPL, Nachweise in `lizenzen.html`) und werden von `js/detail.js` einzeln geladen; Baureihen ohne Datei nutzen `js/models.js`. Neu bauen: Pakete nach `aircraft/` klonen, dann `tools/models/conv.py` und `tools/models/glb.mjs`. Nur Pakete mit GPL oder freierer Lizenz nehmen (nicht CC BY-NC). `data/shapes.json` baut `tools/build_shapes.py`. Three.js liegt als kleiner Auszug in `js/vendor`. Beim Erhöhen von `?v=` auch die Importzeilen in `js/hangar.js` und `js/detail.js` anpassen.

## Abgeschossene Munition, Schiffe, Träger

`data/maps.json` enthält je Luftabwehr unter `i`, welche Waffe anfliegende Munition beschießt: Art, Reichweite, Schutzradius um die Einheit (aus `targetMsl`, `AttackShellMaxRadius`, `shellGroundRangeMax`). `Engine.guard`, `pass` und `shoot` schätzen daraus, wie viel durchkommt. Die Faktoren in `pass` sind an Spielerberichten geeicht, nicht aus den Spieldaten. Werfer mit mehreren Raketentypen (Mk 13 auf Schiffen) zählen mit der weitesten Rakete. Nur die Luftabwehr neu bauen: `tools/build_maps.py <karten> <datamine> . --nur-aa`.

Flugzeuge mit dem Merkmal `carrier_take_off` (`cv` in `planes.json`) dürfen von eigenen Trägern starten und dort landen. Träger fahren, die Planung nimmt ihren ersten Wegpunkt.

Zerstörte Flugfelder fehlen in `map_obj.json` (nur Bahnen über 1 km zählen, kürzere sind Träger, Hubschrauberplätze oder Depotpisten). `fields()` in `js/live.js` nimmt sie nach drei Abfragen von der Karte und holt sie zurück, wenn sie wieder auftauchen. Die kurzen Bahnen auf Trägerrouten liefern die echte Position der eigenen Träger.

Eroberungen: Depots und Flugfelder, deren Lager oder Bahn die Farbe wechselt, wechseln auch auf der Seite den Besitzer (`o.t0` = Besitzer am Anfang). Eskalationsstufe: `tally()` zählt die Punkte aus dem Kampfprotokoll, Schwellen 2500, 6000 und 15000 aus der Missionsdatei. Für die Zeit vor dem Verbinden rechnet `RATE`, das ist ein Schätzwert. Die Stufe stellt die Spielphase ein (0 Early, 1 Mid, 2 und 3 Late).

Eigene Modelle (`js/models.js`) bekommen ihre Außenhaut aus `js/skin.js`: eine Zeichnung je Flugzeug mit Tarnung, Blechen, Rudern, Hoheitszeichen und Nummer. Die Halle (`js/hangar.js`) zeichnet nur bei Bewegung, senkt dabei bei Bedarf die Auflösung, rechnet Schatten nur bei Änderungen neu und zeigt entfernte Flugzeuge mit der Fernstufe (Netz `lo` in den GLB-Dateien).

Die Aufnahmen in `sounds/` stammen von elevenlabs.io (Multilingual v2, Stimme Jacob L., Gratis-Tarif): nur nicht kommerziell und mit Nennung. Vor einem Verkauf mit bezahltem Tarif neu erzeugen.

## Lernen aus Abschüssen

`js/learn.js`: Verschwindet das eigene Flugzeug im Flug, sucht die Seite im Kampfprotokoll den Schützen. SAM oder Jäger: Stelle wird je Karte und Seite gemerkt (`nefp-learn` im Browser). Steht nichts im Protokoll, fragt sie nach. Die Stelle zählt danach wie eine Stellung mit gut 5 km Wirkung, in jeder Spielphase, stärker mit jedem weiteren Abschuss, nach sechs Wochen halb, und nicht, solange die schuldige Stellung zerstört ist. War die Stellung fälschlich als zerstört markiert, wird das korrigiert. Dazu merkt sie sich Flugabwehr, die in zwei Gefechten am selben Fleck stand.

## Zusammen spielen

Der Reiter Team gibt jedem im Team einen eigenen Auftrag mit Uhrzeit. Er braucht den Server und läuft deshalb nur auf der Vercel-Adresse, nicht auf GitHub Pages.

- **Team bilden:** Code oder Link weitergeben (`?team=CODE`), bis 32 Spieler. Mit eingeschalteter Suche findet die Seite Mitspieler selbst: gleiche Karte, gleiche Seite und mindestens vier gleiche Spielernamen im Kampfprotokoll, verglichen als Hashes.
- **Rollen:** Sättigen, Angreifen, Radar ausschalten, Ködern, Decken. `js/engine.js` (`team`) rechnet für jeden Mitspieler alle Waffen gegen das Ziel durch, `js/plan.js` wählt die beste Kombination. Annahme: Eine Flugabwehr schafft je Welle nur eine begrenzte Zahl Waffen, was darüber hinausgeht, kommt durch. Das sind Schätzungen.
- **Commander:** Sein Browser rechnet für alle. Er wählt das Ziel, kann Rollen festlegen, Gruppen auf Ziele ansetzen und die Führung abgeben. Ab fünf Spielern entstehen Gruppen mit eigenen Zielen. Ist er 30 Sekunden weg, übernimmt der nächste.
- **Zeiten:** Der Zeitpunkt richtet sich nach dem Langsamsten. Kurz vorher wird nichts mehr umgestellt. Es piept 10 Sekunden vorher und beim Auslösen.

## Lernen aus allen Flügen

Bei verbundenem Spiel zählt `js/flights.js` jeden Flug mit: den eigenen, die der Mitspieler und die der sichtbaren Gegner. Gespeichert werden nur Summen je Karte, Startseite und Feld (Raster 48x48), keine Namen und keine einzelnen Wege.

- **Gegner:** Ihre gezählten Wege ersetzen nach und nach die geschätzten Jägerrouten (orange Pfeile). Flüge von Mitspielern gelten für die andere Seite der Karte als Gegnerwege.
- **Verluste:** Verschwindet ein Mitspieler von der Karte und nennt das Kampfprotokoll zur selben Zeit einen Abschuss oder Absturz, zählt das als Verlust an dieser Stelle. Wo mehr verloren gehen als sonst auf der Karte, planen Routen vorsichtiger.
- **Sichere Wege:** Wo viele im Tiefflug durchkamen, sinkt das Risiko um höchstens ein Drittel. Nur eigene Flughöhen sind bekannt, deshalb zählen dafür nur eigene Tiefflüge, und nicht dort, wo die Flugabwehr schon zerstört war.
- **Gemeinsam:** Mit Zustimmung gehen die Summen an `/api/flights` und helfen allen. Alte Werte verlieren am Tag 1 %. Nur auf der Vercel-Adresse.

Die Warntöne in `sounds/rwr` stammen aus [ALR-67-Sounds](https://github.com/Lv100Latios/ALR-67-Sounds) (MIT-Lizenz).

## Kurs- und Teamansagen

`js/guide.js` sagt auf Wunsch Kurs und Höhe an, immer zusammen, und zwar bei jeder Änderung oder alle 20 Sekunden. Das ist getrennt von den Warnungen einstellbar, genau wie die Teamansagen (neuer Auftrag, Countdown, auslösen, ködern, zu früh, zu spät). Warnungen haben Vorrang. Wer weit von der Route abkommt, bekommt eine neue ab der eigenen Position. Neue Texte stehen in `js/voice.js`, die Blöcke für ElevenLabs heißen `nav1` und `team1`.

## Gesichtete Flugabwehr

Die Spielkarte zeigt Fahrzeuge nur, solange sie jemand sieht. `js/seen.js` merkt sich jede gesichtete Flugabwehr einzeln, bis das Kampfprotokoll sie eindeutig als zerstört meldet, jemand sie abhakt oder das Gefecht wechselt.

## Karte über dem Spiel

`js/overlay.js` öffnet über „Karte im Spiel“ ein kleines Fenster, das Chrome und Edge (ab 116) immer im Vordergrund halten (Document Picture-in-Picture). Es zeigt Position, Route und Zonen, bewusst ohne Textanzeige. Am Spiel wird nichts verändert. War Thunder muss dafür randlos im Fenster laufen, im echten Vollbild verdeckt es andere Fenster.

`js/listen.js` enthält die Hörproben aller Ansagen und Töne mit Erklärung.

## Flugzeug automatisch erkennen

Bei Live-Verbindung stellt die Seite das Flugzeug ein, das du gerade fliegst, auch wenn es nicht in der Garage ist. Nuke-Flugzeuge heißen im Spiel `<Muster>_<Nation>_killstreak`. `js/nukes.js` ordnet alle 65 aus dem Datamine zu, plant mit ihrer einen Atombombe (Abwurf ab 2.500 m) und legt sie nicht in die Garage. Fehlt ein Flugzeug in den Daten, steht das im Live-Reiter.

## Gelände

Im Auftrag lässt sich wählen, ob Routen lieber über Wasser und flaches Land führen (Voreinstellung) oder auch durch Berge. `st.ter` in `js/engine.js` gibt Bergen im Tiefflug zusätzliche Kosten. Auf allen vier Karten sinkt der Bergflug damit auf 0 bis 2 km je Route, bei etwas höherem Risiko durch SAMs.

## Garage in 3D

- `js/hangar.js`: Halle, Kamera, Schilder. Die Schilder stehen fest vor jedem Flugzeug; alle Ständer sind ein einziger Zeichenaufruf.
- `js/finish.js`: gemeinsamer Lack für alle Modelle (Blechstöße, Nieten, Schlieren, Glanz). Ein Muster von 512 × 512 wird im Browser gezeichnet, es wird nichts zusätzlich geladen.
- Schärfe beim Bewegen: Zuerst werden die Modelle im Hintergrund vereinfacht, erst danach sinkt die Auflösung, im Normalfall nie unter 74 %, nur auf sehr langsamen Karten bis 62 %. Die nötige Stufe wird gemerkt (`nefp-hq`). Läuft es wieder flüssig, geht sie zurück auf voll.
- Beim Verlassen der Garage wird nach 40 s alles freigegeben, im Gefecht sofort. Läuft gerade ein Gefecht, zeichnet die Halle höchstens 30 Bilder je Sekunde.
- `tools/models/fern.mjs` baut die Fernstufen der Modelle und vergleicht sie mit dem vollen Modell (Tiefenbild aus fünf Richtungen, höchstens 1,2 % Abweichung).

## Eigener Punkt aus dem Spiel

Liegt der Punkt höchstens 500 m neben einem bekannten Gegnerziel, wird dieses Ziel angegriffen und die Route endet in Waffenreichweite. Sonst führt sie genau über den Punkt.

## Strecke nochmal, Rückweg egal, Atombombe (`js/again.js`)

- **Rückweg:** Im Auftrag lässt sich einstellen, dass der Heimflug nicht mitzählt (`st.eg = 0`). Risiko, Zielliste und Startfeld gelten dann nur bis zum Abwurf.
- **Strecke nochmal:** Während Live läuft, wird der wirklich geflogene Weg des laufenden Einsatzes gemerkt (nur im Arbeitsspeicher). Nach Tod oder Landung sucht `again` im Rechner Ziele bis 15 km neben dem Weg, die höchstens etwa so gefährlich sind wie das letzte. Der neue Einsatz startet von einem anderen Feld, weil das benutzte eine Weile gesperrt ist, und führt auf den bekannten Weg. Mit Atombombe ist jedes Feld erlaubt.
- **Atombombe:** `nukes` vergleicht Flugfelder, SAM-Gruppen und Konvois ab vier Fahrzeugen, samt bestem Startfeld und Anteil über Wasser. Schnelle Jets kommen tief an und ziehen gut 6 km vorher hoch, Bomber unter 800 km/h steigen früher. Der Umkreis von 3 km für Nebenziele ist angenommen, die Spieldaten nennen keinen Wirkradius.

## Eigene Strecke und Lücken (`js/draw.js`)

- **Strecke zeichnen:** Über der Karte grob ziehen oder Punkte tippen (Enter fertig, Esc abbrechen). `st.path` macht Wege ab 4 km neben der Linie teuer, der Rechner sucht im Streifen den besten Weg. Beginnt die Linie an einem eigenen Feld, wird dort gestartet, endet sie an einem Gegnerziel, wird das der Auftrag. Zum Vergleich kommt immer die automatische Route mit.
- **Lücken:** Zusätzlich zur normalen Planung läuft eine mit dreifach teurer roter Zone (`st.gap`). Ist sie sicherer oder deutlich kürzer in Rot, erscheint sie als eigene Route. `gaps` meldet Stellen, an denen es links und rechts rot ist, der Weg selbst aber grün oder gelb. Das Raster ist 1,2 km fein, schmalere Lücken werden nicht angezeigt.
- Beides ändert nur die Wegsuche. Das angezeigte Risiko rechnet immer mit den echten Werten.

## Auftragshelfer (`js/mission.js`)

- **Punkte pro Minute:** Umschalter über der Zielliste. `ppm` = Punkte × Wirkung der Waffe × Chance anzukommen, geteilt durch Anflug und 2,5 min für Spawn und Start. Zählt der Rückweg, kommen Heimflug und 1,5 min Nachladen dazu. Flugfelder bringen erst ab 4 t Bomben die vollen Punkte. Die drei Zeiten und die 4 t sind geschätzt.
- **Mehrere Ziele:** `chain` hängt bis zu zwei weitere Ziele an, solange dieselbe Waffe reicht und die Punkte pro Minute nicht spürbar sinken. Im Flug springt der Auftrag nach Treffer oder Abwurf zum nächsten Ziel.
- **Was zuerst:** Nahbereichsabwehr im Umkreis von 1,5 km um das Ziel, mit rechts/links/davor/dahinter aus Sicht des Anflugs. Plätze und Mindestreichweiten stammen aus den Spieldaten.
- **Weg öffnen:** `openers` lässt jede gefährliche Stellung auf dem Weg einmal weg und plant neu.
- **Auswertung:** Aus dem Live-Weg: größte Abweichung, Zeit im Schussfeld, Höhe, ein Tipp. Bleibt im Arbeitsspeicher.
- **Speichern und teilen:** Gespeichert wird nur im Browser (`nefp-saved`). Der Link (`#r=`) enthält Flugzeug, Waffe, Karte und Wegpunkte, sonst nichts. Fremde Links prüft `svOk`.

Die Zusatzrechnungen laufen im zweiten Worker aus `js/team.js`.

## Radar, Stealth und Meldungen (`js/rwr.js`)

- **Stealth:** `st` in `planes.json` sind die Faktoren vorn, Seite, hinten aus dem Flugmodell. `rb` in `maps.json` ist die Radarreichweite auf 1 m². Daraus folgt über die vierte Wurzel, ab wo ein Radar aufschaltet (`low` im Rechner). Innerhalb davon gibt es keinen Vorteil. Die Grundfläche von 5 m² und 35 % Zuschlag sind geschätzt.
- **Meldungen:** Tasten „Gepingt“ und „Gelockt“ unter Live und im Kartenfenster, Fragen nach dem Flug, dazu Abschüsse durch Radar-SAMs von selbst. Gespeichert unter `nefp-locks`. `rcFit` passt daraus die Entfernung je Stealth-Baureihe an. Gelockte Stellen zählen für Routen und Zonen ab der damaligen Flugebene.
- Das Spiel gibt sein Radarwarngerät über `localhost:8111` nach heutigem Stand nicht aus, darum die Tasten. Der Fehlerbericht listet die Namen aller Instrumente auf.

## Speicher und Rechenzeit

- Höchstens zwei Karten im Speicher, Sichtlinien höchstens 64 MB je Rechner, der zweite Rechner endet nach drei Minuten ohne Arbeit.
- Die große Karte wird nur gezeichnet, wenn sie zu sehen ist.

## Fahrzeuge verfolgen (`js/units.js`)

- Jedes gesichtete Bodenfahrzeug des Gegners steht einzeln in `live.gv`, bis das Protokoll es als zerstört meldet, es abgehakt wird oder das Gefecht wechselt. Fahrende werden bis zum wahrscheinlichen Ziel weitergerechnet (gestrichelt, „geschätzt“) und nach 45 Minuten ohne Sicht vergessen, stehende nie.
- **Abschüsse:** Das Protokoll nennt keinen Ort. Verschwindet im selben Moment an genau einer Stelle ein passendes Symbol, ist es sicher. Sonst entscheidet bei eigenen Abschüssen die Entfernung. Bei fremden bleibt die Stellung stehen und bekommt ein Fragezeichen.
- **Punkte:** Symbole, die auf dem Bildschirm näher als 20 px liegen, werden zu einem Punkt mit Zahl. Der Zoom geht bis 1 px je Meter.
- **Patch 2.63.0.54:** Die Orte der SAM-Stellungen sind unverändert, nur die Fahrzeuge darin sind gedreht und weiter verteilt (`dyn_sam_site_wide_arragement`, `shouldRandomRotation`). `ma` in `maps.json` sind die möglichen Plätze von Raketenwerfern, taktischen Raketen und Küstenbatterien aus der Mission.
- `veh` in `names.json`: Lkw und Panzer im Protokoll mit Art und Team.

## Schiffe (`js/ships.js`)

- Die Kartendaten kennen nur den Rundkurs. Zeigt die Spielkarte ein Schiff, wird es dem passenden Kurs zugeordnet (Symbol, Abstand, erwartete Stelle) und danach mit gemessenem Tempo weitergerechnet.
- `S.mv[i][3] = 1`: Stelle bekannt, der Rechner nimmt nur diesen Punkt als Gefahr statt des ganzen Kurses. Nach 15 Minuten ohne Sicht wieder den ganzen Kurs.
- Noch nicht gesichtete Schiffe sind bei laufendem Live blass.

## Commander-Modus, Flugfeldsperre und Nuke-Alarm

- `js/locks.js`: Nach einem Tod ist dasselbe Flugzeug 480 s auf seinem Startfeld gesperrt (`afterRespawnDelaySec`). `st().not` nimmt diese Felder aus der Planung. Ob die Zeit ab Start oder Tod zählt, ist nicht belegt: angenommen wird der Tod, bis ein früherer Start am selben Feld das Gegenteil zeigt (`nefp-lockb`).
- `js/command.js`: Vorschlag vor jedem Start (Feld, Flugzeug, Beladung, Ziel), allein über die Garage, im Team zum Auftrag des Commanders. Rechnet nur am Boden und auf dem zweiten Rechenkern.
- `js/icept.js`: Abfangrechnung ohne Oberfläche, `ICP.assign` verteilt die Aufgaben. Tempo, Schussweiten und der Abwurfabstand von 4 km sind Schätzungen.
- `js/alarm.js`: Erkennung (Kartensymbol, ☢ im Protokoll, Teamchat, Knopf, Mitspieler), Spuren der Gegnerflugzeuge, Anzeige und Ansagen. Im Team steht der Plan in `plan.nk`, die Meldung eines Mitspielers in `state.nk`.
- Ansagen `w_*`/`x_*` stehen im Block `nuke1` von `tools/voice.mjs`. Ohne Aufnahme spielt der Alarmton.
