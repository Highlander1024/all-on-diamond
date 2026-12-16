# Charakter-Kits · Perks · Legendär-Evolutionen · Aktive Fähigkeiten (Runde 13)

Alles, was einen Charakter ausmacht, steht datengetrieben in `CHAR_KITS` (`js/game.js`, direkt nach `CHARS`).
Werte (HP, Tempo, Krit …) bleiben in `CHARS`; das Kit beschreibt Ausrüstung und Fähigkeiten.

```js
var CHAR_KITS = {
  apu:  { weapon: 'katana', perk: 'rabe',   legendary: 'kuro',   ult: 'Neon-Iaido',        aura: ['cy', 'mg'], skills: [] },
  urek: { weapon: 'fist',   perk: 'leucht', legendary: 'flut',   ult: 'Leuchtturm-Sturz',  aura: ['au', 'wh'], skills: [] },
  kyra: { weapon: 'hammer', perk: 'kampf',  legendary: 'himmel', ult: "Kyra's Karatekick", aura: ['ic', 'eb'], skills: [] }
};
```

| Feld | Bedeutung |
|---|---|
| `weapon` | Startwaffe (Schlüssel in `WEAPONS`). Für Urek/Kyra „Charakterwaffe“: rote Waffen ersetzen sie nicht (`charWep()`). |
| `perk` | Exklusives Modul (Schlüssel in `PASSIVES`, Feld `char` gesetzt). Wird nur diesem Charakter angeboten (`pasOk()`). 5 Stufen. |
| `legendary` | Charakter-eigene Legendär-Evolution (Waffe Stufe max + Perk ≥ 1, über Datenkern / Diamant-Truhe). |
| `ult` | Anzeigename der Ulti (die Ulti-Logik selbst bleibt in `ultTiers()` / `startUrekUlt` / `startKyraUlt`). |
| `aura` | Zwei Farbschlüssel aus `COL` für Randlicht, Bodenschein und Idle-Energie (`drawPresenceBack`, `drawAuraLight`). |
| `skills` | Liste von Fähigkeits-IDs (max. 3 Slots, Reihenfolge = Slot 1–3). Leer = keine Knöpfe / kein HUD. |

Hilfsfunktion: `kitOf(id?)` → Kit des Charakters (Standard: aktueller Lauf).

## Perks und Legendäre (aktueller Stand)

| Charakter | Perk (5 Stufen) | Legendär | Voraussetzung | Neue Angriffe |
|---|---|---|---|---|
| Apu | **Raben-Instinkt** – +3 % Krit, +10 % Krit-Schaden je Stufe; Rabenkonter: nach erlittenem Treffer 2 s +5 % Krit je Stufe | **Kurohane** | Katana 8 + Raben-Instinkt | Schattenschritt (Linien-Schnitt + 3 Nachbilder), Federsturm (7 Neon-Federn), Rabenkreis (360° + Federring), Mitternachts-Iai (X-Schnitte auf bis zu 3 Ziele) |
| Urek | **Leuchtturm-Herz** – +12 Max-HP, +5 % Schaden je Stufe; unter 40 % HP +0,6 HP/s je Stufe | **Sturmflut-Fäuste** | Fäuste 8 + Leuchtturm-Herz | Sturmflut-Welle bei jedem Finisher (schiebt, Donner + Kettenblitz am Ende), Leuchtfeuer-Strahl alle ~5 s (rotierender Doppelstrahl), Gravitationsfeld +25 % mit Blitzschlag |
| Kyra | **Kampfgeist** – +5 % Schaden, −5 % Abklingzeit je Stufe; jeder 25. Kill +1 % Ulti | **Himmelsbrecher** | Kampfhammer 8 + Kampfgeist | Himmelsblitz bei jedem Einschlag, Kettendonner 5 Sprünge, Donnerkreise alle ~6 s (3 wachsende Ringe, lähmen), 3 Bumerang-Hämmer |

**Apu – Designentscheidung:** Das Katana hat zwei Evolutionspfade (`evo` + `evo2`):
Katana 8 + Überladung → Moritz's Mondsichel, Katana 8 + Raben-Instinkt → Kurohane. Beide Legendären transzendieren mit
Kraftkern Stufe 4 (ab Minute 6) zu **Rojhat's Rache**, die die stärkste Stufe bleibt. Besitzt man beide Module, bietet die
Truhe beide Evolutionen zur Wahl an. Mondsichel wurde bewusst nicht an den Perk gebunden, damit alte Builds/Erfahrung gültig bleiben.

Balance (Puppen-Test `__dbg.dps`, t = 6:40, 80 Ziele / 1 Ziel): Katana 6,8k / 0,8k · Mondsichel 24k / 1,8k · Kurohane ≈ 23k / 2,0k ·
Rache 570k · Fäuste 24k / 2,6k · Sturmflut 69k / 5,3k · Hammer 24k / 1,2k · Himmelsbrecher 61k / 2,6k · rote Waffen bei Urek/Kyra 165–205k.
Stellschrauben: `KURO_DK`, `FLUT_DK/RK/CK`, `HIM_DK/RK/CK`.

### Neues Legendär hinzufügen
1. `WEAPONS.<id> = { name, icon, max: 1, rar: 2, from: '<basis>', char: '<charId>', desc: ['…'] }` (+ optional `trans`).
2. In der Basiswaffe `evo: { to: '<id>', pas: '<perk>' }` (zweiter Pfad: `evo2`). Alle Stellen (Level-up-Hinweise,
   „Entwickelt mit:“, Truhe, HUD, Waffenarchiv, Endbildschirm) lesen die Pfade über `evoL(W0)`.
3. `CODEX_ORDER` ergänzen, Icon in `sprites.js` (`r13Icon`) oder Platzhalter.
4. Angriffslogik: Basiswaffe läuft mit Stufe max weiter (`fistLv()`, `hamLv()`, `katLv()`), Legendär-Flag (`isFlut()` …)
   schaltet Extra-Angriffe frei; Schadensquelle `SRC = '<id>'` setzen, damit Statistik/DPS-Anzeige stimmen.

## Aktive Fähigkeiten (Skill-Slots)

Definition in `SKILLS` (oder zur Laufzeit `registerSkill(def)`):

```js
SKILLS.wirbel = {
  id: 'wirbel', name: 'Rabenwirbel', icon: 'rabe', // Icon-ID für sicon()
  cd: 8,               // Abklingzeit in s
  cdScale: true,       // true: Abklingzeit folgt Turbotakt/Kampfgeist (ST.cd)
  desc: 'Kurzer 360°-Wirbel.',
  cast: function (S) { /* Effekt auslösen; return false = nicht ausgelöst (keine Abklingzeit) */ },
  update: function (S, dt) { /* optional, jeden Frame */ },
  draw: function (S) { /* optional, Lichtpass (additiv, Weltkoordinaten) */ },
  dark: function (S) { /* optional, normaler Pass */ }
};
CHAR_KITS.apu.skills = ['wirbel'];
```

Slot-Zustand `S`: `{ id, def, i, cd, t, st }` – `t` = Sekunden seit dem Auslösen (−1 = nie), `st` = freier Speicher der Fähigkeit.
Laufzeit: `skInit()` (bei Laufstart), `skCast(i)`, `skUpdate(dt)` (im Update-Loop nach den Waffen), `skDraw(dark)`.
Schaden innerhalb von `cast`/`update`: `SRC = '<eigene Quelle>'; roll(dmg, cb, cmb); hitEnemy(e, rD, rC, winkel, rückstoß, schwer)`.
Fähigkeiten werden während Ulti, Finisher, Pause, Level-up und Tod nicht ausgelöst.

**Eingabe:** Desktop `Q` / `E` / `Umschalt` = Slot 1/2/3 (`SKILL_KEYS`). Mobil: runde Knöpfe im Bogen links neben ULTI
(`skTouchPos`), nur sichtbar, wenn der Charakter Fähigkeiten hat. **Anzeige:** Desktop-Slots rechts neben der Ulti-Leiste
(`skHUD`) mit Taste, Abdeckung + Sekunden während der Abklingzeit, Rahmen blitzt beim Auslösen, rot bei „nicht bereit“.

Ausgeliefert: `skills: []` für alle. `SKILLS.demoDash` (Neon-Schritt) ist ein deaktiviertes Beispiel.

## Debug (`window.__dbg`)
`kits()`, `skills(['demoDash'])` (Slots für den laufenden Lauf setzen), `cast(i)`, `legend()` (Voraussetzungen der eigenen
Legendär-Evolution herstellen), `legFx('shadow'|'storm'|'circle'|'iai'|'wave'|'beam'|'rings'|'sky', t)`,
`offer(['p:rabe','w:katana','p:ueber'])` (Level-up mit festen Karten), `lvAura()` / `auraAt(ph)` (Phase der Blitz-Aura erzwingen).

## Aura (Runde 13)
Blitz-Aura ab Lv 40 in Phasen (`auraBurst()`): Pause 4,4 s → 1,45 s, Entladung 0,3–0,55 s, 2–6 dünne Blitze, Helligkeit
steigt mit `auraStage()`; ab Lv 70 ein kleiner Nachschlag. Dauerhaft nur die Präsenz (`auraPres()`): Randlicht in
Kit-Farben, Bodenschein, Idle-Energie (Apu Neon-Federn, Urek Gravitations-Ring, Kyra Statik). Rate/Anzahl folgen `QP`/`QG`.
