# Backend: Konto, Rangliste, Nutzerzahlen

Läuft auf Vercel (Funktionen in `api/`) mit Supabase (Anmeldung und Datenbank). Auf GitHub Pages bleibt alles davon unsichtbar, `main` funktioniert dort unverändert weiter.

## Einrichten

1. **Supabase:** Eigene Organisation und eigenes Projekt anlegen, Region in der EU. Unter SQL Editor den Inhalt von `supabase/migrations/20261228230000_init.sql` ausführen. *Erledigt am 29.12.2026:* Organisation „WTTM“, Projekt `iegofcbyokuxogokttjx`, auch Schritt 5.
   Danach `supabase/migrations/20261229160000_team.sql` ebenso ausführen (Teams). *Noch offen.*
   Danach `supabase/migrations/20261229180000_flights.sql` (gemeinsames Lernen). *Noch offen.*
2. **Discord:** Im [Discord Developer Portal](https://discord.com/developers/applications) eine Anwendung anlegen. Unter OAuth2 > Redirects `https://iegofcbyokuxogokttjx.supabase.co/auth/v1/callback` eintragen. Client ID und Secret in Supabase unter Authentication > Providers > Discord eintragen und einschalten.
3. **Vercel:** Neues Projekt aus diesem Repository, Framework „Other“, kein Build-Befehl. Unter Settings > Environments > Production > Branch Tracking `backend` eintragen, solange der Branch nicht in `main` ist. *Erledigt am 29.12.2026:* Team „WTTM“, Adresse https://nuclear-escalation-flugplaner.vercel.app
4. **Variablen:** In Vercel unter Environment Variables `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` und `SUPABASE_SECRET_KEY` eintragen, dann neu bereitstellen. Der Rest aus `.env.example` ist freiwillig, `ADMIN_EMAILS` braucht es für die Nutzerzahlen. `SUPABASE_SECRET_KEY` gehört nur dorthin, nie in den Code.
5. **Adresse:** In Supabase unter Authentication > URL Configuration die Vercel-Adresse als Site URL und `https://nuclear-escalation-flugplaner.vercel.app/api/auth/callback` als Redirect URL eintragen.
6. **Impressum:** Name, Anschrift und E-Mail in `impressum.html` ergänzen, bevor sich Fremde anmelden. Mit Vercel und Supabase den Vertrag zur Auftragsverarbeitung (DPA) abschließen.

Anmeldung per E-Mail-Code geht zusätzlich mit `AUTH_PROVIDERS=discord,email`. Dafür braucht Supabase einen eigenen SMTP-Versand, und die E-Mail-Vorlagen „Magic Link“ und „Confirm signup“ müssen `{{ .Token }}` enthalten.

## Aufbau

| Adresse | Aufgabe |
| --- | --- |
| `GET /api/config` | sagt der Seite, was verfügbar ist |
| `/api/auth/login`, `callback`, `email`, `logout` | Anmeldung, Sitzung in HttpOnly-Cookies |
| `GET/PUT/DELETE /api/me` | Profil, Garage und Gefechte lesen, speichern, löschen, herunterladen |
| `GET /api/board?zeit=woche\|monat\|gesamt` | öffentliche Rangliste, nur mit Zustimmung |
| `POST /api/team` | Teams, automatische Mitspielersuche und Aufträge des Commanders, ohne Konto |
| `GET/POST /api/flights` | gemeinsame Zählung aller Flüge je Rasterfeld, Beitrag nur mit Zustimmung |
| `POST /api/track` | zählt Besuche ohne Cookies und ohne IP |
| `GET /api/stats` | Nutzerzahlen für Adressen in `ADMIN_EMAILS` |
| `GET /api/cron` | fasst täglich zusammen und löscht Rohdaten |

Die Punkte rechnet die Datenbank (`app_points`). Ändern sich die Werte in `CAT` in `js/garage.js`, dort mitändern. Die Treffer selbst meldet der Browser, sie lassen sich also fälschen. Begrenzt ist das durch höchstens 60 neue Gefechte am Tag und Obergrenzen je Gefecht.

Frontend: `js/account.js` und `css/account.css`. Sie hängen an den Ereignissen `nefp:save`, `nefp:reset` und `nefp:rank` aus `js/garage.js`.

## Testen

```
npm i --prefix /tmp/pg @electric-sql/pglite
PGLITE=/tmp/pg node tests/api.mjs   # alle Prüfungen
PGLITE=/tmp/pg node tests/dev.mjs   # Seite auf http://localhost:8130, Code für jede E-Mail: 123456
```
