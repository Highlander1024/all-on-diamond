# Online-Bestenliste einrichten (Supabase)

Das Spiel hat schon alles eingebaut. Ohne Konfiguration nutzt es nur die lokale Bestenliste.
Sobald `js/config.js` ausgefüllt ist, zeigt das Menü **Bestenliste** pro Map und Modus (Classic, Endlos, Boss-Rush, Nightmare, Tagesflug) die Online-Top-20.
Nach jeder Runde kann man sich dann mit Namen eintragen.
Ist Supabase nicht erreichbar (offline, Artifact-Version mit strenger CSP, Server-Fehler), fällt das Spiel automatisch auf die lokale Liste zurück.

Stand der Anleitung: Dezember 2026. Supabase hat seine Schlüssel umbenannt:

- Der frühere **anon key** heißt jetzt **Publishable key** (`sb_publishable_…`).
- Der frühere **service_role key** heißt jetzt **Secret key** (`sb_secret_…`).
- Die alten Schlüssel (`anon`/`service_role`, beginnen mit `eyJ…`) funktionieren noch, werden aber Anfang 2027 abgeschaltet. Nimm deshalb den **Publishable key**.

---

## 1. Account und Projekt anlegen

1. Auf <https://supabase.com> auf **Start your project** klicken und mit GitHub oder E-Mail registrieren.
2. Im Dashboard auf **New project** klicken.
3. Folgende Angaben machen:
   - **Name**: z. B. `all-on-diamond`
   - **Database Password**: ein sicheres Passwort, gut aufbewahren. Das Spiel braucht es nicht.
   - **Region**: z. B. *Central EU (Frankfurt)*
   - **Plan**: *Free* reicht völlig.
4. Bei der Projekterstellung gibt es eventuell die Option **„Automatically expose new tables“**. Die Einstellung ist egal, weil das SQL unten die nötigen Rechte selbst vergibt.
5. Auf **Create new project** klicken und 1–2 Minuten warten.

## 2. Tabelle anlegen (SQL Editor)

1. Links im Menü **SQL Editor** öffnen und auf **New query** klicken.
2. Den folgenden Block komplett einfügen und auf **Run** klicken:

```sql
-- Tabelle für die Bestenliste
create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 16),
  map        text not null check (map in ('airport', 'karaoke', 'disco', 'casino', 'bahn', 'raben')),
  mode       text not null check (mode in ('classic', 'endless', 'rush', 'nightmare', 'daily')),
  "char"     text not null check ("char" in ('apu', 'urek', 'kyra')),
  kills      int  not null check (kills between 0 and 200000),
  time_s     int  not null check (time_s between 10 and 36000),
  level      int  not null check (level between 1 and 999),
  -- Plausibilität: Classic, Nightmare und Tagesflug dauern höchstens 10 Minuten, nicht mehr als ~120 Kills pro Sekunde
  constraint scores_classic_len check (mode in ('endless', 'rush') or time_s <= 900),
  constraint scores_kill_rate  check (kills <= time_s * 120 + 500)
);

-- Schneller Abruf pro Map + Modus, sortiert nach Kills
create index if not exists scores_map_mode_kills on public.scores (map, mode, kills desc);

-- Row Level Security einschalten
alter table public.scores enable row level security;

-- Policies: jeder darf lesen und eintragen, aber nichts ändern oder löschen
drop policy if exists "scores lesen" on public.scores;
create policy "scores lesen" on public.scores
  for select to anon, authenticated using (true);

drop policy if exists "scores eintragen" on public.scores;
create policy "scores eintragen" on public.scores
  for insert to anon, authenticated with check (true);
-- Für update und delete gibt es absichtlich KEINE Policy, dadurch sind beide verboten.

-- Rechte für die Data API. Seit 2026 vergibt Supabase diese Rechte für neue Tabellen
-- nicht mehr automatisch, deshalb hier ausdrücklich:
revoke all on public.scores from anon, authenticated;
grant select, insert on public.scores to anon, authenticated;
```

3. Unten sollte **Success. No rows returned** stehen.
4. Zur Kontrolle links **Table Editor** öffnen. Dort muss die Tabelle `scores` mit dem Hinweis **RLS enabled** stehen.

> Optional: Unter **Advisors → Security Advisor** prüfen, ob Supabase Warnungen zur Tabelle zeigt. Erwartet sind keine.

## 3. Schlüssel kopieren

1. Links unten auf **Project Settings** (Zahnrad) gehen und dann auf **API Keys**.
   Alternativ oben im Projekt auf **Connect** klicken.
2. Diese beiden Werte kopieren:
   - die **Project URL**, z. B. `https://abcdefghijklmnop.supabase.co`. Sie steht im **Connect**-Dialog oder unter **Project Settings → Data API**.
   - den **Publishable key** (`sb_publishable_…`)
3. **Niemals** den **Secret key** (`sb_secret_…`) oder den alten **service_role** Key ins Spiel eintragen.
   Diese Schlüssel umgehen alle Sicherheitsregeln. Wer sie hat, kann die ganze Datenbank löschen.

Der Publishable key **darf öffentlich sein**: Er steht im Quelltext der Webseite und ist für den Browser gedacht.
Geschützt wird die Tabelle durch Row Level Security und die Policies aus Schritt 2.
Mit dem Key kann man nur lesen und neue Einträge anlegen.

## 4. In das Spiel eintragen

Die Datei `js/config.js` öffnen und die beiden Werte einsetzen:

```js
window.LB_CONFIG = {
  url: 'https://abcdefghijklmnop.supabase.co',
  anonKey: 'sb_publishable_xxxxxxxxxxxxxxxxxxxx'
};
```

Danach committen und pushen. GitHub Pages ist nach ca. 1 Minute aktualisiert.
Statt selbst einzutragen, kannst du die URL und den **Publishable key** auch einfach schicken.

Hinweis: Auch ein alter `anon`-Key (`eyJ…`) funktioniert. Das Spiel erkennt den Typ automatisch und schickt ihn passend mit.

## 5. Testen

1. Das Spiel öffnen und eine Runde spielen, die mindestens 10 Sekunden dauert.
2. Auf dem Endbildschirm den Namen eingeben und auf **Online eintragen** klicken. Danach erscheint „Eingetragen! ✓“.
3. Im Hauptmenü **Bestenliste** öffnen. Unter der Tabelle steht „Online · Top 20 · …“.
4. In Supabase unter **Table Editor → scores** erscheint der neue Eintrag.

Wenn unter der Tabelle „Online-Bestenliste nicht erreichbar – lokale Einträge“ steht, prüfe Folgendes:

- **URL ohne Schrägstrich am Ende**, mit `https://`.
- **Key vollständig kopiert.**
- **SQL komplett ausgeführt.** Ein `grant` oder eine Policy fehlt? Dann den Block oben einfach erneut ausführen, er ist wiederholbar.
- **Projekt pausiert?** Kostenlose Projekte pausieren nach längerer Inaktivität. Im Dashboard auf **Restore project** klicken.

## Was das Spiel abfragt (zur Info)

- Lesen: `GET /rest/v1/scores?select=name,kills,time_s,char,level,created_at&map=eq.<map>&mode=eq.<classic|endless|rush|nightmare|daily>&order=kills.desc,time_s.asc&limit=20`
  - Boss-Rush sortiert mit `order=time_s.asc`.
  - Tagesflug zeigt nur heute: zusätzlich `created_at=gte.<Datum>T00:00:00Z` (UTC).
- Eintragen: `POST /rest/v1/scores` mit `{name, map, mode, char, kills, time_s, level}`

Mitgeschickt wird der Header `apikey: <Publishable key>`. Bei einem alten `anon`-JWT kommt zusätzlich `Authorization: Bearer <key>` dazu.
Debug-/Cheat-Läufe und unplausible Werte schickt das Spiel gar nicht erst.
Die Datenbank prüft die Werte zusätzlich über die CHECK-Constraints.

**Grenzen dieses Schutzes:** Jemand mit Entwicklerwerkzeugen kann trotzdem einen erfundenen, aber plausiblen Wert eintragen.
Wenn das passiert, lässt sich der Eintrag im **Table Editor** löschen. Als Admin bist du dort ohne Einschränkung angemeldet.
