# Today – Tagesplanung

Tagesplaner für **Android** und als **Web-Interface**, gebaut mit Expo (React Native) aus einer Codebasis.

## Funktionen

- **Menü** (vom linken Rand wischen oder ☰): Hinzufügen, Tag, Woche, Monat, Einstellungen
- **Hinzufügen/Bearbeiten**: Titel, Kommentar, Datum (aufklappbarer Kalender), Uhrzeit (aufklappbare Uhr) oder **„Keine Uhrzeit“** für allgemeine Todos, Erinnerungen (Tag vorher, 3 h, 1 h, 30 min vorher), Wiederholung (täglich, wöchentlich, monatlich, jährlich)
- **Tagesansicht**: Todos ohne Uhrzeit oben (orange), Termine chronologisch (blau). Haken = erledigt (ausgegraut, bleibt an seinem Platz). Antippen = bearbeiten, nach links wischen = löschen (bei Wiederholungen: nur dieser Tag oder alle)
- **Wochen- und Monatsansicht**: kompakt, Antippen eines Tages öffnet die Tagesansicht
- **Benachrichtigungen** (Android): jeden Tag um 9 Uhr eine Zusammenfassung. Bis du in der App auf **Bestätigen** tippst, kommt alle 30 Minuten (bis 18 Uhr) eine Erinnerung. Jede Erinnerung **ersetzt** die vorherige, es bleibt also immer nur eine sichtbar. Die Bestätigung gilt nur für den aktuellen Tag. Unerledigte Todos werden nicht verändert.
- **Synchronisierung** zwischen Handy und Web über Supabase (Konto mit E-Mail und Passwort)
- **KI** (über Supabase Edge Function, Schlüssel bleibt auf dem Server):
  - **Schnelleingabe** per Schreiben oder Sprechen: „Zahnarzt morgen 15 Uhr, 1 h vorher erinnern“. Die KI füllt die Felder aus, danach **Eingabe übernehmen** oder **Korrigieren**.
  - **Smarte Zusammenfassung** des Tages unter allen Einträgen
  - Anbieter in den Einstellungen wählbar: **Gemini** (kostenloser Schlüssel) oder **Claude**
- **Sprache**: Deutsch oder Englisch (Einstellungen)

## Lokal starten

```bash
npm install
cp .env.example .env      # Supabase-Werte eintragen (siehe unten), optional
npm run web               # Web-Interface im Browser
npm test                  # Logik-Tests
npm run typecheck
```

## Auf dem Android-Handy installieren

Benachrichtigungen, Hintergrund-Aufgaben und Spracheingabe brauchen eine eigene App-Installation (Expo Go reicht dafür nicht). Am einfachsten baust du eine APK in der Expo-Cloud, ohne Android Studio:

1. Kostenloses Konto auf [expo.dev](https://expo.dev) anlegen.
2. Im Projektordner:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init          # verknüpft das Projekt mit deinem Expo-Konto
   npx eas-cli@latest build -p android --profile preview
   ```
   Die Supabase-Werte aus `.env` kommen nicht automatisch in den Cloud-Build. Lege sie vorher einmal an:
   ```bash
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://DEIN-PROJEKT.supabase.co --environment preview --visibility plaintext
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value DEIN-KEY --environment preview --visibility plaintext
   ```
3. Nach dem Build (ca. 10–15 Minuten) bekommst du einen Link und QR-Code. Auf dem Handy öffnen, APK herunterladen und installieren (Installation aus unbekannten Quellen erlauben).
4. Beim ersten Start Benachrichtigungen erlauben. In den Einstellungen kannst du „Pünktliche Erinnerungen erlauben“ antippen, damit Android die Erinnerungen nicht verzögert, und eine Test-Benachrichtigung schicken.

Tipp: Nimm die App in den Akku-Einstellungen von Android aus der Akku-Optimierung aus. Dann laufen die 30-Minuten-Erinnerungen auch bei geschlossener App zuverlässig weiter.

## Web-Interface veröffentlichen

```bash
npm run build:web      # erzeugt den Ordner dist/
```

`dist/` kannst du bei jedem statischen Hoster hochladen (z. B. Netlify, Vercel, Cloudflare Pages oder `npx eas-cli@latest deploy`). Die Supabase-Werte müssen beim Bauen in `.env` stehen.

## Supabase einrichten (Sync und KI)

1. Kostenloses Projekt auf [supabase.com](https://supabase.com) anlegen.
2. **Tabelle anlegen**: Im Dashboard unter *SQL Editor* den Inhalt von `supabase/migrations/20261215000000_items.sql` ausführen. Jeder Nutzer sieht nur seine eigenen Einträge (Row Level Security).
3. **Werte eintragen**: Unter *Project Settings → API* die *Project URL* und den *anon/publishable key* in `.env` eintragen.
4. Optional: Unter *Authentication → Providers → Email* „Confirm email“ ausschalten, dann kannst du dich ohne Bestätigungsmail sofort anmelden.
5. In der App unter **Einstellungen → Synchronisieren** registrieren bzw. anmelden. Auf Handy und im Web mit demselben Konto anmelden. Synchronisiert wird beim Start, nach jeder Änderung, wenn die App wieder geöffnet wird, mit „Jetzt synchronisieren“ und auf Android zusätzlich im Hintergrund.

## KI einrichten

Die KI läuft in der Supabase Edge Function `supabase/functions/ai`. Die App ruft sie nur für angemeldete Nutzer auf.

```bash
npx supabase login
npx supabase link --project-ref DEIN-PROJEKT-REF
npx supabase functions deploy ai

# Gemini (kostenlos): Schlüssel unter https://aistudio.google.com/apikey
npx supabase secrets set GEMINI_API_KEY=...

# Claude (optional, kostenpflichtig): Schlüssel unter https://console.anthropic.com
npx supabase secrets set ANTHROPIC_API_KEY=...
```

Optionale Secrets:

| Secret | Standard | Hinweis |
| --- | --- | --- |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` | schnell, eigenes Gratis-Tageskontingent; `gemini-flash-latest` ist klüger, aber langsamer |
| `CLAUDE_MODEL` | `claude-opus-5-5` | `claude-haiku-5-5` ist deutlich günstiger |

In der App wählst du unter **Einstellungen → KI-Anbieter** zwischen Gemini und Claude.

## Aufbau

```
src/app/           Bildschirme (Expo Router): day, week, month, add, edit/[id], settings
src/components/    Formular, Kalender, Uhr, Schnelleingabe, Zusammenfassung, …
src/lib/           Daten, Wiederholungen, Benachrichtigungen, Sync, KI, Übersetzungen
supabase/          Datenbank-Migration und Edge Function für die KI
tests/             Tests für Sortierung, Wiederholungen, Erinnerungsplan und Sync
```

### Wie die Erinnerungen funktionieren

Es gibt immer genau **eine** geplante „daily“-Benachrichtigung (gleiche ID, Android ersetzt sie): vor 9 Uhr die Zusammenfassung, danach bis zur Bestätigung die nächste halbe Stunde bis 18 Uhr, nach der Bestätigung die Zusammenfassung am nächsten Morgen. Eine Hintergrund-Aufgabe (etwa alle 15–30 Minuten, Android bestimmt den genauen Zeitpunkt) synchronisiert und plant die nächste Erinnerung neu. Als Rückfallebene sind die 9-Uhr-Zusammenfassungen für die nächsten 7 Tage vorgeplant.
