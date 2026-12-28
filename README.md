# Nuclear Escalation Flugplaner

Flugplaner für den Modus **Nuclear Escalation** in War Thunder. Du wählst dein Flugzeug im Forschungsbaum und bekommst Bewaffnung, Flares und Düppel, Flughöhe und eine Route, die SAM-Stellungen und typische Jägerwege umgeht.

## Benutzung

1. Flugzeug im Forschungsbaum anklicken oder suchen.
2. Karte, Lage deines Hauptflugfelds, Art der Gegner-SAMs, Match-BR und Spielphase einstellen.
3. Unter Bewaffnung „Ungelenkt“ (Standard) oder „Gelenkt“ wählen. Ziele und Routen richten sich danach.
4. Dem Flugplan rechts folgen. Ein Klick auf eine Stellung berechnet eine Route dorthin.

Zerstörte SAMs lassen sich abhaken, eigene Abschüsse eintragen. Beides ändert die Routen sofort. Der Link in der Adresszeile speichert den ganzen Einsatz.

## Was aus dem Spiel kommt und was geschätzt ist

| Aus den Spieldaten | Geschätzt |
|---|---|
| Positionen und Zusammensetzung aller Stellungen je BR | Risiko einer Route |
| Reichweiten, Lenkverfahren, 60-m-Grenze für Tiefflug | Wege der gegnerischen Jäger |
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
