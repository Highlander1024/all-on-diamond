# Charakter-Kits · Perks · Legendär-Evolutionen · Aktive Fähigkeiten (Runde 13/14)

Alles, was einen Charakter ausmacht, steht datengetrieben in `CHAR_KITS` (`js/game.js`, direkt nach `CHARS`).
Werte (HP, Tempo, Krit …) bleiben in `CHARS`; das Kit beschreibt Ausrüstung und Fähigkeiten.

```js
var CHAR_KITS = {
  apu:  { weapon: 'katana', perk: 'rabe',   legendary: 'kuro',   ult: 'Neon-Iaido',        aura: ['cy', 'mg'], skills: ['iaido', null, 'dash'] },
  urek: { weapon: 'fist',   perk: 'leucht', legendary: 'flut',   ult: 'Leuchtturm-Sturz',  aura: ['au', 'wh'], skills: ['brecher', null, 'dash'] },
  kyra: { weapon: 'hammer', perk: 'kampf',  legendary: 'himmel', ult: "Kyra's Karatekick", aura: ['ic', 'eb'], skills: ['sprung', null, 'dash'] }
};
```

| Feld | Bedeutung |
|---|---|
| `weapon` | Startwaffe (Schlüssel in `WEAPONS`). Für Urek/Kyra „Charakterwaffe“: rote Waffen ersetzen sie nicht (`charWep()`). |
| `perk` | Exklusives Modul (Schlüssel in `PASSIVES`, Feld `char` gesetzt). Wird nur diesem Charakter angeboten (`pasOk()`). 5 Stufen. |
| `legendary` | Charakter-eigene Legendär-Evolution (Waffe Stufe max + Perk ≥ 1, über Datenkern / Diamant-Truhe). |
| `ult` | Anzeigename der Ulti (die Ulti-Logik selbst bleibt in `ultTiers()` / `startUrekUlt` / `startKyraUlt`). |
| `aura` | Zwei Farbschlüssel aus `COL` für Randlicht, Bodenschein und Idle-Energie (`drawPresenceBack`, `drawAuraLight`). |
| `skills` | Slots `[Q, E, Leertaste]` als Fähigkeits-IDs, `null` = leerer Slot. E ist vorbereitet und derzeit frei; Leertaste = `dash` (alle). |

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
| E-Slot | `E` (vorbereitet, leer) | – |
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
| Q · Apu | `iaido` | **Iaido-Schnitt** | 8 s | 0,14 s Einstecken (Ziellinie), dann Blitzschnitt bis 130 px Richtung Cursor (Apu gleitet mit, 0,3 s unverwundbar): (60 + 6·Lv) × 0,55. 0,32 s später reißt die Linie auf: (60 + 6·Lv) × 1,5, 0,35 s Betäubung, Hitstop 50 ms. |
| Q · Urek | `brecher` | **Brandungsbrecher** | 9 s | Wellenbrecher-Haltung: 3 s −40 % erlittener Schaden (`G.skDR`, in `hurt()`), nach 0,16 s Faust-Stoß mit Druckkegel (118 px, ±0,52 rad): (85 + 9·Lv) × 1,6 → 1,1 nach außen, Nahbereich 30 px rundum × 0,7, Rückstoß, 0,4 s Betäubung. |
| Q · Kyra | `sprung` | **Donnersprung** | 8 s | Sprung bis 105 px Richtung Cursor (0,34 s, unverwundbar, `P.skLift`), Hammer-Smash bei der Landung: Radius 64 px, (70 + 8·Lv) × 1,4 mit Abfall, 0,9 s Betäubung; ab Q-Stufe 3 zusätzlich ein Blitz. |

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
CHAR_KITS.apu.skills = ['iaido', 'wirbel', 'dash']; // E-Slot belegen
```

Slot-Zustand `S`: `{ id, def, i (0 = Q, 1 = E, 2 = Leertaste), cd, t, st }` – `t` = Sekunden seit dem Auslösen (−1 = nie), `st` = freier Speicher.
Laufzeit: `skInit()` (bei Laufstart), `skCast(slot)`, `skSlot(slot)`, `skUpdate(dt)` (nach den Waffen, stellt `SRC` wieder her), `skDraw(dark)`.
Hilfen: `skSeg(ax, ay, bx, by, w, fn)` (Gegner auf einer Linie), `skAimPt(D, out)` (Cursor / Touch-Auto-Ziel), `skBase(b, k)`.
Fähigkeiten werden während Ulti, Finisher, Hitstop, Pause, Level-up und Tod nicht ausgelöst. `P.skI` unterdrückt das Treffer-Blinken während Dash/Sprung.

**Anzeige:** Desktop-Slots rechts neben der Ulti-Leiste (`skHUD`: Icon, Taste `Q`/`SPC`, Abdeckung + Sekunden, `+n` = Q-Stufe), links an der
Ulti-Leiste ein kleines `R`. Mobil: `skTouchDraw` (Icon, Beschriftung Q/DASH, Abklingzeit als Tortenstück).

## Ultis: Pop-up und Impact (Runde 14)

- **Teil 2** (Urek Inferno-Faust, Kyras Karatekick) hat kein großes diagonales Cut-in mehr, sondern `ultPop(text, farbe)`: kleine dunkle Box
  mit dünnem Neon-Rand unten im Bild (Mobil bei 73 % Höhe über den Knöpfen), ein Satz, 1,5 s, z. B. „Urek entfacht die Inferno-Faust!",
  „Kyra entfesselt den Sturmtritt!". Das Cut-in zu Beginn der Ulti und das Banner „ULTI ENTWICKELT" bleiben.
- **Haupttreffer** aller Ultis über `ultImpact(x, y, R, farbe, stufe)`: Hitstop 65–85 ms, kurzer weißer + farbiger Blitz, EIN weicher
  Schockwellen-Ring (`sshock`), tiefer Bass (`AUD.sfx.ultImpact`). Mehrfach-Ringe (`shockRings`) und große Partikel-Bursts in den
  Einschlägen wurden entfernt bzw. stark reduziert (Mobil weniger).
- **Apu Stufe II/SHIN:** Ein-/Schnitt-/Halte-/Auslaufzeiten ×0,55–0,7 und kürzere Zeitlupe (`ULT_FAST`) → gemessen ≈ −38 % Dauer
  (Stufe II 2,7 → 1,6 s, SHIN 3,5 → 2,2 s); Schaden und Zielzahl unverändert. Emblem/Kreuz-Timings skalieren mit.

## Rollen

Apu 130 HP · Rüstung 0 · Schaden ×1,0 (Krit/Mobilität) · Urek **Hyper-DPS-Offtank** 160 HP · Rüstung 1 · Schaden ×1,3 · Faust-Lebensraub
wie Katana (1/70) + Brandungsbrecher (−40 % Schaden) · Kyra 140 HP · Rüstung 1 · Schaden ×1,1.

## Debug (`window.__dbg`)
`kits()`, `skills(['iaido', null, 'dash'])` (Slots setzen, ohne Argument = Kit), `cast(slot)`, `skLv(n)` (Q-Stufe 0–4), `skState()`, `pop()` (aktuelles Ulti-Pop-up), `legend()` (Voraussetzungen der eigenen
Legendär-Evolution herstellen), `legFx('shadow'|'storm'|'circle'|'iai'|'wave'|'beam'|'rings'|'sky', t)`,
`offer(['p:rabe','w:katana','p:ueber'])` (Level-up mit festen Karten), `lvAura()` / `auraAt(ph)` (Phase der Blitz-Aura erzwingen).

## Aura (Runde 13)
Blitz-Aura ab Lv 40 in Phasen (`auraBurst()`): Pause 4,4 s → 1,45 s, Entladung 0,3–0,55 s, 2–6 dünne Blitze, Helligkeit
steigt mit `auraStage()`; ab Lv 70 ein kleiner Nachschlag. Dauerhaft nur die Präsenz (`auraPres()`): Randlicht in
Kit-Farben, Bodenschein, Idle-Energie (Apu Neon-Federn, Urek Gravitations-Ring, Kyra Statik). Rate/Anzahl folgen `QP`/`QG`.
