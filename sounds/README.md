# Eigene Ansagen einbauen

Ohne Dateien spielt die Seite kurze Hinweistöne. Für eigene Ansagen (zum Beispiel aus ElevenLabs):

1. MP3-Dateien in diesen Ordner legen.
2. In `manifest.json` eintragen, welche Datei zu welchem Schlüssel gehört, zum Beispiel `{"enter_red": "enter_red.mp3"}`.

Nicht eingetragene Schlüssel behalten ihren Ton. `turn_left` und `turn_right` werden direkt nach einer Warnung angehängt. Am besten je unter 2 Sekunden.

| Schlüssel | Wann | Textvorschlag |
| --- | --- | --- |
| `enter_yellow` | in gelber Zone | Warning. Entering yellow zone. |
| `enter_red` | in roter Zone | Warning. Entering red zone. |
| `enter_deepred` | in tiefroter Zone | Warning. Entering deep red zone. |
| `ahead_yellow` | gelbe Zone voraus | Heading to yellow zone. |
| `ahead_red` | rote Zone voraus | Warning. Heading to red zone. |
| `ahead_deepred` | tiefrote Zone voraus | Warning. Heading to deep red zone. |
| `turn_left` | Ausweichen links | Turn left. |
| `turn_right` | Ausweichen rechts | Turn right. |
| `too_high` | SAM-Radar sieht dich | Too high. Descend. |
| `clear` | wieder grün | Clear. |
| `bandit` | Gegnerjäger nah | Bandit close. |
| `new_sam` | neue Flugabwehr in der Nähe | New air defence nearby. |
| `new_fighter` | neuer Jäger in der Nähe | New bandit nearby. |
| `target_down` | Stellung zerstört | Target destroyed. |
| `site_back` | Radar steht wieder | Radar is back. |
| `connected` | Verbindung steht | Connected. |
| `choose_enemy` | Gegnerseite wählen | Select enemy SAM type. |
