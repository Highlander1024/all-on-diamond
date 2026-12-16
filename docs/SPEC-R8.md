# Runde 8 – Schnittstellen zwischen den Agenten

Drei Agenten arbeiten parallel. Dateibesitz:
- `js/audio.js` → Audio-Agent
- `js/sprites.js` → Grafik-Agent
- `js/game.js`, `index.html` → Kern-Agent
Niemand ändert die Dateien der anderen. Alle Aufrufe über die vorhandenen Guards (fehlende Funktion/Sprite = Fallback, nie Exception).
Später kommt ein Mobil-Agent (Hochformat + Touch) – nichts bauen, was das verbaut (z. B. keine festen Pixelbreiten in DOM-Screens).

## Maps (Map-IDs)
| id | Name | Classic-Dauer | Gimmick | Freischaltung |
|---|---|---|---|---|
| `airport` | Flughafen · Terminal Zero | 10:00 | – (bestehend) | immer |
| `karaoke` | Karaoke-Bar „Falscher Ton" | 15:00 | Spotlight-Kreis wandert über die Bühne: darin +50 % Schaden; alle ~60 s „Ohrwurm-Refrain": Schallwellen-Ringe der Gegner | Airport Classic geschafft |
| `disco` | Disco „Inferno 1024" | 15:00 | Ziel-Gimmick: nacheinander 5 Plattenteller (Checkpoints, mit Pfeil) erreichen und kurz halten; alle 5 bis 15:00 nötig für den Sieg-Finisher; Tanzfläche pulsiert im Takt | Karaoke Classic geschafft |
| `casino` | Diamond Casino | 15:00 | Roulette alle ~90 s: zufälliger Modifikator für 30 s (z. B. doppelte XP, Gegner ×2 schnell, Gold-Regen, Krit-Fieber) | Disco Classic geschafft |
Modus: `classic` (Zeitlimit, Finisher, YOU SURVIVED) oder `endless` (kein Ende, Bosse rotieren mit steigender HP, Wertung Kills+Zeit, eigene Bestenlisten-Einträge). Auswahl: Charakter → Map-Auswahl (mit Modus-Umschalter Classic/Endless) → Start.

## Sprites (SPR, sprites.js)
- Kacheln: `SPR.tiles = {airport, karaoke, disco, casino}` (je 256×256, nahtlos). `SPR.tile` bleibt = airport.
- Deko: `SPR.drawDecor(ctx, camX, camY, vw, vh, t, mapId)` – mapId optional, Standard airport.
- Gegner je Map (je 2 Frames, Blickrichtung rechts, wie bestehende): 
  - karaoke: `k_drunk` Schief-Sänger (torkelt), `k_mic` Mikro-Drohne (schießt Schallringe), `k_shot` Shotglas (winzig, schnell, Schwarm), `k_groupie` Groupie (Horde), `k_stool` Barhocker-Bot (springt), `k_bouncer` Türsteher (groß, Tank)
  - disco: `d_zombie` Tanz-Zombie (bewegt sich im Takt), `d_ball` Discokugel-Drohne (Lichtstrahlen), `d_influ` Glitzer-Influencer (Selfie-Blitz, blendet kurz), `d_fog` Nebelmaschine (legt Nebel), `d_roller` Rollschuh-Gang (schnell), `d_bouncer` VIP-Türsteher (Tank)
  - casino: `c_chip` Jetonstapel, `c_dealer` Croupier-Android (wirft Karten), `c_slot` Einarmiger Bandit (spuckt Münzen), `c_dice` Würfel-Bot (rollt), `c_shark` Kredithai (schnell, beißt), `c_vault` Tresor-Golem (Tank)
- Map-Bosse (je ~24–34 px, 2 Frames, BjörN-Familie mit Map-Requisiten, unterscheidbar in Form): 
  - karaoke `kb0..kb4`: Schnulzen-Barde, Auto-Tune-BjörN, Bierkönig-BjörN, Duett-BjörN (zwei Köpfe), Final: „BjörN Superstar · Der Falsche Ton"
  - disco `db0..db4`: Bassgewitter-BjörN, Glitzer-BjörN, BjörN Fever, Laser-BjörN, Final: „DJ BjörN · Drop des Todes"
  - casino `cb0..cb4`: BjörN · Hausvorteil, Jackpot-BjörN, All-In-BjörN, Pokerface-BjörN, Final: „BjörN · Der Croupier"
  - Bosszeiten in 15-Min-Maps: 3:00, 6:00, 9:00, 12:00, Final 14:30.
- Urek (zweiter spielbarer Charakter, Arbeitsname): `urek` 14×20, 2 Frames – eigene Figur: muskulöser Faustkämpfer, oberkörperfrei, Kappe rückwärts, goldene Kampfhandschuhe/Bandagen, dunkle Hose; `SPR.portraitUrek` 48×64, `SPR.backUrek` 48×64 mit großem eigenem Neon-Rückentattoo (z. B. Leuchtturm mit Blitzen und Gravitationsringen – originell, keine Kopie). Icons: `SPR.icon('fist')`, `'gravity'`, `'thunder'`.
- Charakter-Auswahl-Icons für Maps: `SPR.mapPreview(mapId)` → Canvas ~96×54 (Mini-Ansicht).

## Sounds (AUD.sfx, audio.js)
- Rojhat's Rache: `greatSwing()`/`greatHit(n)` elektrischer und etwas tiefer (Stromknistern, Lichtbogen-Zap im Hit); neues `thunderStrike()` = Blitzeinschlag + rollender Donner für die große Rache-AoE (ersetzt dort holyBlast).
- Urek: `punch(n, crit)` tief, verzerrt, wuchtig (schwere Faust-Treffer, cineastisch); `goldFist()` Durchschlag-Schlag; `quake()` Bodenbeben-Stampf; `lightning()` Blitz-Kombo-Treffer; `thunder()` Donnerschlag-AoE; `gravity()` Gravitations-Sog (tiefes Ziehen) + `gravityCrush()` Zerquetschen; `lighthouse(stage)` Ulti „Leuchtturm-Sturz" (0 Aufladen, 1 Einschlag der Energiekugel).
- Aura-Stufen: `auraUp(level)` (40 Blitze, 50 Flammen+Blitze, 60, 70 … steigernd).
- Maps: `spotlight()`, `roulette()`, `checkpoint()`, `disco()` (kurzer Disco-Stinger).
