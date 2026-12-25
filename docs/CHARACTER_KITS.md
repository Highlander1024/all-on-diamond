# Charakter-Kits · Perks · Legendär-Evolutionen · Aktive Fähigkeiten (Runde 13/14)

Alles, was einen Charakter ausmacht, steht datengetrieben in `CHAR_KITS` (`js/game.js`, direkt nach `CHARS`).
Werte (HP, Tempo, Krit …) bleiben in `CHARS`; das Kit beschreibt Ausrüstung und Fähigkeiten.

```js
var CHAR_KITS = {
  apu:  { weapon: 'katana', perk: 'rabe',   legendary: 'kuro',   ult: 'Neon-Iaido',        aura: ['cy', 'mg'], skills: ['sturm', 'tausch', 'dash'] },
  urek: { weapon: 'fist',   perk: 'leucht', legendary: 'flut',   ult: 'Leuchtturm-Sturz',  aura: ['au', 'wh'], skills: ['brecher', 'aura', 'dash'] },
  kyra: { weapon: 'hammer', perk: 'kampf',  legendary: 'himmel', ult: "Kyra's Karatekick", aura: ['ic', 'eb'], skills: ['eiszeit', 'eiswall', 'dash'] }
};
```

| Feld | Bedeutung |
|---|---|
| `weapon` | Startwaffe (Schlüssel in `WEAPONS`). Für Urek/Kyra „Charakterwaffe“: rote Waffen ersetzen sie nicht (`charWep()`). |
| `perk` | Exklusives Modul (Schlüssel in `PASSIVES`, Feld `char` gesetzt). Wird nur diesem Charakter angeboten (`pasOk()`). 5 Stufen. |
| `legendary` | Charakter-eigene Legendär-Evolution (Waffe Stufe max + Perk ≥ 1, über Datenkern / Diamant-Truhe). |
| `ult` | Anzeigename der Ulti (die Ulti-Logik selbst bleibt in `ultTiers()` / `startUrekUlt` / `startKyraUlt`). |
| `aura` | Zwei Farbschlüssel aus `COL` für Randlicht, Bodenschein und Idle-Energie (`drawPresenceBack`, `drawAuraLight`). |
| `skills` | Slots `[Q, E, Leertaste]` als Fähigkeits-IDs, `null` = leerer Slot. Leertaste = `dash` (alle). |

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

## Steuerung (Runde 14)

| Aktion | Desktop | Mobil |
|---|---|---|
| Laufen / Zielen | Linksklick halten oder WASD / Maus | Stick links (schwebend) / Auto-Zielen |
| Q-Fähigkeit (Charakter) | `Q` | runder Knopf oben links neben ULTI („Q") |
| E-Fähigkeit | `E` (zweites `E` = Stufe 2) | Knopf `E` |
| Neon-Dash (alle) | `Leertaste` | runder Knopf direkt links neben ULTI („DASH") |
| Ulti | `R` oder Rechtsklick | großer ULTI-Knopf rechts unten |
| Pause / DPS | `ESC`/`P` · `T` | ❚❚ |

Umschalt wird nicht mehr gebraucht. In Level-up/Evolution bleiben `1–3`, `R` (neu würfeln) und `Enter`/`Leertaste` (erste Evolution) wie gehabt –
diese Dialoge fangen die Tasten ab, bevor Dash/Ulti greifen. Mobil liegen DASH (Winkel π) und Q (π + 0,74) im Daumenbogen um ULTI
(`SK_ANG`, Abstand `uR + 42`, Radius 25 px, Trefferfläche +7 px), getestet bei 390×844 ohne Überlappung.

## Aktive Fähigkeiten

| Slot | ID | Name | Abklingzeit | Wirkung (Schaden = `(Basis + k·Level) × Q-Upgrades × ST.dmg`) |
|---|---|---|---|---|
| Leertaste (alle) | `dash` | **Neon-Dash** | 3 s (fest) | 76 px Sprint in 0,14 s in Laufrichtung (steht man: Ziel-/Cursorrichtung), 0,25 s unverwundbar, Nachbilder + Leuchtspur, leiser Luftstoß. |
| Q · Apu | `sturm` | **Sturmklinge** | 9 s (erst nach Stufe 3) | Drei Nutzungen ohne Abklingzeit, Fenster 4 s je Stufe (`SK_STURM_WIN`; verfällt es, startet die Abklingzeit). **1** Dash-Schnitt bis 125 px Richtung Cursor (0,12 s, 0,3 s unverwundbar, Nachbilder): (60 + 6·Lv) × 0,95 auf der Linie. **2** 360°-Kreisschnitt (62 px): × 1,05, Rückstoß, 0,3 s Betäubung. **3** Neon-Wirbelsturm (Radius 36 px, 1,7 s, wandert Richtung Cursor): saugt Gegner an, hebt bis zu 14 kleine Gegner hoch (`e.hz`, kreisen im Trichter, betäubt), Treffer alle 0,15 s × 0,27, Schlussexplosion × 1,15 (1,6 R). HUD: Pips 1/2/3 + Fenster-Leiste unter dem Slot, mobil Punkte + Ring + „2/3". Mehrstufig über `S.hold = true` in `cast()` (keine Abklingzeit setzen). Sounds `sturm` 0–4. |
| Q · Urek | `brecher` | **Bruchpunkt** | 9 s | Faust in den Boden: 2,5 s −40 % erlittener Schaden (`G.skDR`, in `hurt()`), 0,24 s Telegraph (Risse, Zielkreis), dann violette Kreis-Detonation (74 px × Fläche): (95 + 10·Lv) × 1,9 → 1,0 nach außen, Rückstoß, 0,6 s Betäubung; danach Energiering (0,5 → 1,6 R in 0,55 s) × 0,45 auf jeden Gegner einmal. **Titanenbruch** (`G.qCh`, `QCH` = 3): jede normale Q lädt einen Punkt, voll: 0,34 s Ausholen, dann drei Aura-Wellen (0 / 0,12 / 0,24 s) im Kegel (±0,96 rad, 260 px × Fläche), je (95 + 10·Lv) × 2,4. HUD: drei Punkte am Q-Feld (`qChHud`, gemeinsam mit Kyra). |
| Q · Kyra | `eiszeit` | **Eiszeit** | 8 s | Kristallgrat in einem geraden Korridor Richtung Cursor (240 × 60 px, × Fläche; Front läuft in 0,42 s durch): (70 + 8·Lv) × 1,25, 0,9 s eingefroren (`e.ice`), lange verlangsamt; nach `EZ_POP` 0,6 s sprengt die Glut die Kristalle: × 0,6. **Glut & Frost** (`G.qCh`, 3 Punkte, nur durch normale Eiszeiten): 0,2 s Ausholen, Eisdrache im Kegel (±0,64 rad, 270 px × Fläche), 0,5 s später Feuerdrache im selben Kegel. Schaden wie Karatekick-Basis `(380 + 30·Lv) × Ulti-Stufe` × 1,3 (Eis) bzw. × 1,9 (Feuer), `SRC = 'ulti'`, Boss-Bonus 10 % + 15 % Max-HP (Eliten anteilig wie Ulti, Prime-Sperre beachtet). Sounds `eiszeit` 0 Schlag / 1 Glut-Knall / 2 geladen, `kyraQ2` 0 Ausholen / 1 Eis / 2 Feuer. |
| E · Urek | `aura` | **Königsaura** | 11 s | Aura bricht aus und begleitet Urek bis `AU_MAX` 4 s: alle 0,45 s Puls, bremst, schluckt Geschosse. Zweites E (oder Ablauf): zieht sich zusammen und entlädt sich, stärker je länger sie stand. Sounds `urekE` 0 Ausbruch / 1 Puls / 2 Entladung / 3 Zusammenziehen. |
| E · Apu | `tausch` | **Rabentausch** | 12 s | Rabe fliegt zum Cursor (185 px), krallt sich fest, hackt. Zweites E in 4 s: Plätze tauschen, an beiden Enden (80 + 9·Lv) × 1,7, Ziel × 2,4, 0,6 s unverwundbar, `G.camO` gleitet die Kamera nach. |
| E · Kyra | `eiswall` | **Eiswall** | 12 s | Bogen 2,1 rad, 56 px vor Kyra, 3,6 s: schiebt Gegner weg, löscht `ebul`. Zweites E: Splitter (80 + 9·Lv) × 2,4, friert ein. Boss-Kontakt × 0,8, Ablauf × 0,5. |

**Ketten E → Q** (`skChainSet`/`skChainUse`, 1,6 s, Q-Feld leuchtet, +6 % Ulti): Urek zweiter Bruchpunkt am Einschlagort, Apu zwei stehende Wirbel an den Tauschpunkten, Kyra Eiszeit sprengt den Wall und trifft × 1,45. Mit roter Waffe zählen Q und E × 4 (`SK_RED`).

**Q-Upgrades:** Level-up-Karte „FÄHIGKEIT · Q" (Typ `t: 's'`, ab Level 3, Gewicht 1,5) in 4 Stufen (`SK_UP`, Stufe 2–5):
+30 % Schaden → −15 % Abklingzeit → +25 % Fläche & +15 % Schaden → Meisterschaft (+40 % Schaden, −10 % Abklingzeit, +10 % Fläche).
**Shop:** „Skill-Training" (`skl`, 3 Stufen, Basis 260 → 570 / 1.300 / 3.070 CR): je Stufe +10 % Schaden, −6 % Abklingzeit der Q-Fähigkeit.
Fähigkeiten mit `up: true` nutzen die Upgrades (`skDmgK()`, `skAreaK()`, `skCdMax()`); der Dash nicht. Schadensquelle `SRC = 'skill'`
(Statistik: „<Name> (Q)").

Definition in `SKILLS` (oder zur Laufzeit `registerSkill(def)`):

```js
SKILLS.wirbel = {
  id: 'wirbel', name: 'Rabenwirbel', icon: 'rabe', // Icon-ID für sicon()
  cd: 8,               // Abklingzeit in s
  cdScale: false,      // true: Abklingzeit folgt Turbotakt/Kampfgeist (ST.cd)
  up: true,            // Q-Upgrades (Level-up + Shop) wirken
  desc: 'Kurzer 360°-Wirbel.',
  cast: function (S) { /* Effekt auslösen; return false = nicht ausgelöst (keine Abklingzeit) */ },
  update: function (S, dt) { /* optional, jeden Frame */ },
  draw: function (S) { /* optional, Lichtpass (additiv, Weltkoordinaten) */ },
  dark: function (S) { /* optional, normaler Pass */ }
};
CHAR_KITS.apu.skills = ['sturm', 'wirbel', 'dash']; // E-Slot belegen
```

Slot-Zustand `S`: `{ id, def, i (0 = Q, 1 = E, 2 = Leertaste), cd, t, st }` – `t` = Sekunden seit dem Auslösen (−1 = nie), `st` = freier Speicher.
Laufzeit: `skInit()` (bei Laufstart), `skCast(slot)`, `skSlot(slot)`, `skUpdate(dt)` (nach den Waffen, stellt `SRC` wieder her), `skDraw(dark)`.
Hilfen: `skSeg(ax, ay, bx, by, w, fn)` (Gegner auf einer Linie), `skAimPt(D, out)` (Cursor / Touch-Auto-Ziel), `skBase(b, k)`.
Optional: `hud(S, x, y, touch, B)` zeichnet Zusatz-Anzeigen am Slot (Desktop: Slot-Ecke, mobil: Knopf `B`).
Fähigkeiten werden während Ulti, Finisher, Hitstop, Pause, Level-up und Tod nicht ausgelöst. `P.skI` unterdrückt das Treffer-Blinken während Dash/Sprung.

**Anzeige:** Desktop-Slots rechts neben der Ulti-Leiste (`skHUD`: Icon, Taste `Q`/`SPC`, Abdeckung + Sekunden, `+n` = Q-Stufe), links an der
Ulti-Leiste ein kleines `R`. Mobil: `skTouchDraw` (Icon, Beschriftung Q/DASH, Abklingzeit als Tortenstück).

## Ultis: Pop-up und Impact (Runde 14)

- **Teil 2** (Urek Inferno-Phönix, Kyras Karatekick) hat kein großes diagonales Cut-in mehr, sondern `ultPop(text, farbe)`: kleine dunkle Box
  mit dünnem Neon-Rand unten im Bild (Mobil bei 73 % Höhe über den Knöpfen), ein Satz, 1,5 s, z. B. „Urek entfesselt den Inferno-Phönix!",
  „Kyra entfesselt den Sturmtritt!". Das Cut-in zu Beginn der Ulti und das Banner „ULTI ENTWICKELT" bleiben.
- **Haupttreffer** aller Ultis über `ultImpact(x, y, R, farbe, stufe)`: Hitstop 65–85 ms, kurzer weißer + farbiger Blitz, EIN weicher
  Schockwellen-Ring (`sshock`), tiefer Bass (`AUD.sfx.ultImpact`). Mehrfach-Ringe (`shockRings`) und große Partikel-Bursts in den
  Einschlägen wurden entfernt bzw. stark reduziert (Mobil weniger).
- **Apu Stufe II/SHIN:** Ein-/Schnitt-/Halte-/Auslaufzeiten ×0,55–0,7 und kürzere Zeitlupe (`ULT_FAST`) → gemessen ≈ −38 % Dauer
  (Stufe II 2,7 → 1,6 s, SHIN 3,5 → 2,2 s); Schaden und Zielzahl unverändert. Emblem/Kreuz-Timings skalieren mit.

## Rollen

Apu 130 HP · Rüstung 0 · Schaden ×1,0 (Krit/Mobilität) · Urek **Hyper-DPS-Offtank** 160 HP · Rüstung 1 · Schaden ×1,3 · Faust-Lebensraub
wie Katana (1/70) + Bruchpunkt (−40 % Schaden) · Kyra 140 HP · Rüstung 1 · Schaden ×1,1.

## Debug (`window.__dbg`)
`kits()`, `skills(['sturm', null, 'dash'])` (Slots setzen, ohne Argument = Kit), `cast(slot)`, `skSt()` (Q-Zustand: Sturmklinge-Stufe/Fenster/Wirbel, Eiszeit-Ladung/Wellen, eingefrorene/angehobene Gegner), `qCh(v)` (Q-Ladung 0–3 setzen, Urek + Kyra), `hammer('gsmash')`, `skLv(n)` (Q-Stufe 0–4), `skState()`, `pop()` (aktuelles Ulti-Pop-up), `legend()` (Voraussetzungen der eigenen
Legendär-Evolution herstellen), `legFx('shadow'|'storm'|'circle'|'iai'|'wave'|'beam'|'rings'|'sky', t)`,
`offer(['p:rabe','w:katana','p:ueber'])` (Level-up mit festen Karten), `lvAura()` / `auraAt(ph)` (Phase der Blitz-Aura erzwingen).

## Aura (Runde 13)
Blitz-Aura ab Lv 40 in Phasen (`auraBurst()`): Pause 4,4 s → 1,45 s, Entladung 0,3–0,55 s, 2–6 dünne Blitze, Helligkeit
steigt mit `auraStage()`; ab Lv 70 ein kleiner Nachschlag. Dauerhaft nur die Präsenz (`auraPres()`): Randlicht in
Kit-Farben, Bodenschein, Idle-Energie (Apu Neon-Federn, Urek Gravitations-Ring, Kyra Statik). Rate/Anzahl folgen `QP`/`QG`.

## Runde 15: Waffen- und Design-Änderungen
- **Aufgewertete Katana** (Mondsichel/Kurohane, nicht Rache): Der normale Hieb und sein Nachschlag werden zur schnellen **1-2-3-Kombo** (`katCombo`/`katCut`). Es sind drei Schnitte nach 0 / 0,07 / 0,15 s in wechselnden Winkeln (−0,34 / +0,34 / 0 rad, Bogen 1,6 / 1,6 / 2,6). Der dritte ist größer (Reichweite ×1,18). Schaden 0,55 + 0,55 + 0,75 = 1,85× (vorher 1 + 0,85). Jeder Schnitt hat eine scharfe Schnittsehne, und `katCut` klingt hell mit steigender Tonhöhe. Wirbel-Züge und Spezialzüge bleiben unverändert.
- **Kampfhammer:** Reichweite +30 % (`HAM_RK`). **Himmelsbrecher:** Schaden ×1,45 → ×1,65 (`HIM_DK`). Smash und Sweep werden zum **Überkopf-Schmetterschlag** `gsmash`: Der Hammer geht hoch über den Kopf und schlägt dann ein. Danach folgen Lichtsäule und Eis-Schockwelle mit Kristallzacken. Der Treffer hat 34 px × 1,3 Radius, ×1,2 Schaden und 0,35 s Betäubung, das Nachbeben 1,9 R und ×0,55. Spin und Erdbeben bleiben gleich.
- **Kyra als Eiskönigin:** Über dem Kopf schwebt eine Eiskrone (`crownSpr`, wippt, Glitzer im Lichtpass). Dazu kommen leichte Frostpartikel, ein Haargummi aus Eiskristall, ein kurzer Frost-Umhang und eine Schneeflocke auf dem Top (sprites.js). Die Krone wird im `dark`-Hook der Eiszeit gezeichnet.
