# All on Diamond: Neon Survivors (ehem. 10/24 SURVIVOR – Neon Terminal) – Prototyp-Spec

Desktop-Browserspiel (Chrome, Safari, Firefox), Genre wie Vampire Survivors, aber EIGENSTÄNDIG (keine Namen/Assets/Look-Kopien fremder Spiele). Pixel-Art, dystopischer Neon-Cyberpunk, erste Map: Flughafen bei Nacht. Alle Texte im Spiel auf Deutsch.
Kein Build-Step, keine Libraries, kein fetch zu fremden Hosts. Fonts nur über Google Fonts (Press Start 2P, Silkscreen). Läuft als statische Seite (später GitHub Pages) und in einem sandboxed iframe (kein alert/confirm/prompt; localStorage immer in try/catch).

## Dateien
- `index.html` – Canvas `#c`, DOM-Menüs/Overlays, CSS, lädt `js/audio.js`, `js/sprites.js`, `js/game.js` (in dieser Reihenfolge, normale `<script src>`, kein module).
- `js/audio.js` – setzt `window.AUD` (nur Web Audio, alles synthetisiert).
- `js/sprites.js` – setzt `window.SPR` (alle Pixel-Grafiken prozedural per Canvas).
- `js/game.js` – Spiellogik, Rendering, Menüs.
- `assets/logo.png` (192×192, rundes 10/24-Abzeichen: Rabe mit Karten 10-2-4, rot, "ALL ON DIAMOND"), `assets/logo_px.png` (20×20).

## Schnittstelle `window.AUD` (audio.js)
Alle Funktionen sind No-ops, solange `init()` nicht lief. Interne Drosselung (Throttling), damit hunderte Treffer pro Sekunde nicht clippen. Master: DynamicsCompressor.
- `AUD.init()` – im Klick-Handler aufrufen, idempotent, resumed suspended Context.
- `AUD.setVol(music, sfx)` – 0..1.
- `AUD.music(mode)` – `'menu' | 'game' | 'boss' | 'off'`. Synthwave, ~118 BPM, Moll, Bass-Arp, Pads, Gated Snare, Delay. Menu ohne Drums/ruhiger, boss intensiver.
- `AUD.sfx.slash()` Katana-Swoosh
- `AUD.sfx.hit(n, crit)` – n = Anzahl Treffer in diesem Frame (Lautstärke/Wucht skaliert log), crit = bool. DAS WICHTIGSTE: wuchtiger, "impactful" Treffer (Vorbild Action-MMO-Hits): Transient-Click + Crunch + tiefer Thump mit Pitch-Drop + leichte Distortion; Crit zusätzlich metallisches Klingen + Sub-Boom + Hall.
- `AUD.sfx.light()` leichter Treffer (Drohnen/Aura), `zap()` Blitz, `boom(big)` Explosion, `gem()` XP-Aufsammeln (Tonhöhe steigt bei schneller Folge), `pickup()` Item, `hurt()` Spieler getroffen, `levelup()`, `siren()` Boss-Warnung, `ultCharge()` Ulti-Aufladung (~0.5 s), `shing()` Ulti-Teleport-Schnitt, `ultBoom()` riesige Ulti-Explosion, `finisher()` Finale, `click()` UI, `death()`, `win()`. Rarity: `evolve(tier)` (2 = Legendär, 3 = Ultra; Höhepunkt nach ~1 s), `chest()`, `raven()`, `slashBig()`, `rage()`, `toxic()`.

## Schnittstelle `window.SPR` (sprites.js)
Alle Grafiken als Offscreen-Canvases in Spielpixeln (werden vom Spiel mit ganzzahligem Faktor skaliert, imageSmoothing aus). Blickrichtung der Sprites: nach rechts.
- `SPR.ready` – Promise (Logo geladen bzw. Fehler abgefangen → trotzdem resolve).
- `SPR.get(name, frame, flip, white)` → Canvas. `frame` modulo Frame-Anzahl, `flip` = horizontal gespiegelt, `white` = weiße Silhouette (Treffer-Flash). Alles vorab gecacht.
  Namen und ungefähre Größen:
  - `apu` 14×20, 2 Lauf-Frames. Apu: männlich, kurze dunkle Haare, Dreitagebart, schwarze Lederjacke mit gelbem hohem Kragen und Neon-Akzenten, dunkle Hose, Stiefel. Katana NICHT im Sprite (zeichnet das Spiel).
  - Gegner (Flughafen): `drone` (Sicherheitsdrohne, 10×8), `junkie` (Kerosin-Junkie, grün glühend, 9×13), `cyborg` (Zoll-Cyborg mit Visier, 10×16), `bag` (Gepäck-Bot, Koffer mit Rädern/Auge, 12×12), `tdrone` (Geschütz-Drohne, schießt, 11×9), `mech` (Sicherheits-Mech, 18×20). Je 2 Frames.
  - Bosse "BjörN": `bjorn0` Gepäck-Titan (orange), `bjorn1` BjörN.EXE (magenta, glitchig), `bjorn2` Turbo-BjörN (giftgrün), `bjorn3` Mega-BjörN (rot) – je ca. 24×26, eigenständiger Cyber-Wikinger-Look (Hörnerhelm, Visier, Bart, Panzer, glühender Kern), je 2 Frames, unterscheidbar nicht nur per Farbe.
  - Pickups: `gem1` (blau, klein), `gem2` (grün), `gem3` (rot, groß), `heal` (Ramen-Box), `magnet`, `core` (Boss-Datenkern). 1–2 Frames.
- `SPR.icon(id)` → 16×16 Icon-Canvas für Upgrades: `katana, drone, emp, nade, chain, laser, kraft, ziel, ueber, linse, takt, servo, panzer, nanit, magnet, lern, heal, credits` sowie Rarity-Waffen `dagger, arrow, club, sling, knife, rapier, mond, axt, fluch, donner, lanze, dolch, terror, stecher, rache, darm, hass` und `chest`.
  - Zusätzlich `SPR.get('chest')` (Diamant-Truhe, 2 Frames).
- `SPR.portrait` – Canvas ~48×64, Apu-Halbfigur von vorn/3/4 mit Katana über der Schulter, Neon-Rimlight (für Charakterauswahl/Ulti-Cut-in).
- `SPR.back` – Canvas ~48×64, Apu von hinten, Logo-Abzeichen (pixelisiert aus `assets/logo.png`) groß auf dem Jackenrücken (für Ulti-Cut-in/Menü).
- `SPR.logo` – Image/Canvas des Logos (oder null).
- `SPR.tile` – 256×256 nahtlos kachelbarer Flughafen-Boden bei Nacht (dunkle Platten, gelbe Rollweg-Linien, Pfützen mit Neon-Reflexion, Gitter, Schmutz).
- `SPR.drawDecor(ctx, camX, camY, vw, vh, t)` – zeichnet deterministische Welt-Deko im sichtbaren Bereich (Weltkoordinaten, ctx ist bereits transformiert): Neon-Gate-Schilder ("GATE 7", "10/24 AIR"), Gepäckwagen, Rollfeld-Lichter (blinkend über t), Absperrungen. Darf nicht zu voll sein (Spielfläche bleibt lesbar), performant.

## Spielregeln (game.js)
- Steuerung: Linksklick/halten = zu Mauspunkt laufen (Klick setzt Ziel mit Marker), Cursor = Zielrichtung. Rechtsklick oder Leertaste = Ulti. ESC/P = Pause. 1–3 Level-up-Auswahl.
- 10:00 Minuten. Gegner skalieren mit der Zeit, Schwarm-Events. BjörN-Bosse bei 2:00, 4:00, 6:00, 8:00 (verschiedene Muster: Charge-Dash, Projektilringe+Teleport, Dash+Drohnen beschwören, alles kombiniert). Boss-HP-Leiste mit Name.
- 10:00: Finisher-Ulti-Animation ("FINALER SCHNITT"), alle Gegner sterben, dann Screen "YOU SURVIVED" mit Statistik.
- Katana Lv1–8: Bogenhieb → Dmg/Reichweite → Doppelschnitt → Dmg/Tempo → Wirbelsturm (jeder 3. Angriff 360°) → Dmg/Reichweite → Klingenwelle (Projektil) → Neon-Sensei (Krit). Weitere Waffen (je 5 Stufen): Drohnen-Klingen (Orbit), EMP-Feld (Aura), Plasma-Granate (AoE), Kettenblitz, Orbital-Laser. 10 Passive (je 5 Stufen). Max 5 Waffen, 5 Passive.
- Schadenszahlen; Crits größer, gelb/magenta mit "!", Pop-Animation. Hitstop + Screenshake + Weißblitz bei Treffern.
- Ulti "NEON-IAIDO": lädt über Kills; Cut-in-Banner, Apu teleportiert durch bis zu 10 Gegner (Schnittlinien), dann gewaltige Explosion.
- XP-Gems, Magnet-Radius, Level-up wie im Genre üblich (3 Karten).
- Meta-Währung "Credits" (localStorage), Upgrade-Shop, lokale Bestenliste (gemeinsame folgt später), Charakterauswahl (Apu + 3 gesperrte Slots), Optionen (Lautstärke, Spielername).

## Waffen-Seltenheit & Evolution
- Stufen: Basis (cyan) → **Selten** (blau) → **Legendär** (gold) → **ULTRA TURBO TRANSZENDIERT** (rot). Max 6 Waffen, 6 Module.
- Selten (Level-up-Karten): Heiko's Halbdolch, Paul's Pippipfeil, Nico's Nagelkeule, Sören's Streitschleuder, Justyn's Jagdmesser, Daniel's Degen.
- Legendär = Evolution (Waffe auf Max-Stufe + Modul ≥1, beim Öffnen von Datenkern/Diamant-Truhe): Katana+Überladung → Moritz's Mondsichel, Drohnen-Klingen+Nanopanzer → Ludwig's Langaxt, EMP-Feld+Reparatur-Naniten → Felix's Fluch, Kettenblitz+Servobeine → Dennis's Donnerfaust, Orbital-Laser+Turbotakt → Lennart's Lanze, Halbdolch+Zielsensor → Dominik's Dolch, Nagelkeule+Kraftkern → Tom's Terrorkeule, Degen+Lernchip → Philipp's Panzerstecher.
- Rot = Transzendenz (Legendär + zweites Modul Stufe 4, ab Minute 6): Mondsichel+Kraftkern → **Rojhat's Rache** (stärkste Waffe), Fluch+Fokuslinse → Dean's Darmbakterien, Lanze+Zielsensor → Henk's Hass.
- Diamant-Truhen erscheinen bei 3:00/5:00/7:00/9:00; Boss-Datenkerne bei 2/4/6/8 min. Ohne mögliche Evolution: Kern = +1 Level, Truhe = Credits/Heilung/XP-Sog.
- Enthüllungs-Screen (`#scr-evo`), Waffenarchiv (`#scr-codex`, gespeichert in `save.codex`), Seltenheitsrahmen + Tooltip im HUD, Ausrüstung in Pause/Endscreen.
