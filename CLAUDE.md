# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"All on Diamond: Neon Survivors" – a survivor-genre browser game (own IP, neon-cyberpunk pixel art). Desktop (mouse) and mobile (touch, portrait + landscape). All in-game text, code comments and docs are **German**; keep it that way. Live via GitHub Pages from `main` (root): https://highlander1024.github.io/all-on-diamond/

## Running / testing

- No build step, no package.json, no dependencies, no test suite. Plain ES5-style JS loaded via `<script src>` (no modules, no bundler).
- Serve statically (MP3s and the logo need HTTP, not `file://`): `python3 -m http.server 8000` → http://localhost:8000/
- Syntax check: `node --check js/game.js` (same for `audio.js`, `sprites.js`).
- Verification is done in a headless browser (Playwright/Chromium) through the debug API `window.__dbg` (end of `js/game.js`), e.g.:
  - `__dbg.go('disco', 'endless', 'urek')` start a run directly (map, mode, character); `__dbg.unlockAll()` unlocks all maps
  - `__dbg.sim(sec, autoAim)` deterministic fast-forward without rendering; `__dbg.speed(k)`, `__dbg.skip(sec)`
  - `__dbg.state()` / `__dbg.run()` run state; `__dbg.dps(id, sec, n, R, t)` single-weapon DPS vs. dummies (balancing)
  - `__dbg.god()`, `give(id, lv)`, `evo(id)`, `ult()`, `win()`, `killAll()`, `mobile(true)`, `bench(frames)`, `perf('start'|'stop')`
  - Runtime errors in `update`/`render` are caught by the frame loop and counted in `window.__dbgErr` / `window.__dbgLastErr` – check these after a run instead of relying on the console.
  - Any debug action sets `G.cheat` (blocks achievements); `__dbg.cheat(false)` re-enables.

## Architecture

Three scripts, loaded in this order by `index.html`, each exposing one global:

- `js/audio.js` → `window.AUD`: all SFX synthesized with Web Audio (`AUD.sfx.*`); music from `music/*.mp3` (one track per map + menu + boss, table `TRACKS`, selected via `AUD.setMap(id)` / `AUD.music('menu'|'game'|'boss'|'off')`), with a synthesized fallback if a file fails. Everything is a no-op until `AUD.init()` runs from a user gesture.
- `js/sprites.js` → `window.SPR`: **all graphics are procedural** (drawn to offscreen canvases at game-pixel size, pre-cached; facing right). Access via `SPR.get(name, frame, flip, white)`, `SPR.icon(id)`, `SPR.tiles[mapId]`, `SPR.drawDecor(...)`, portraits. Only real image asset is `assets/logo.png`.
- `js/game.js` → one IIFE with all game logic, rendering, DOM menus. Defines no-op stubs for `AUD`/`SPR` and placeholder sprites (`PHS`), so it runs even if the other files are missing or a sprite/sound name doesn't exist.

Key rule (from `docs/SPEC-R8.md`): **cross-file calls never throw** – game.js calls sounds through `sfx(name, ...)` and sprites through guarded lookups. When adding a sprite or sound, add it in its own file and call it by name from game.js; missing names must fall back silently.

game.js structure (big file, navigate by searching):
- Data tables near the top: `ETYPES`, `WEAPONS`, `PASSIVES`, `CHARS` (`apu`, `urek`), `MAPS` (`airport`, `karaoke`, `disco`, `casino`), `MAP_BOSS`, `MAP_RBOSS`, `RAR`/`RED` (rarity tiers; red "ULTRA TURBO TRANSZENDIERT" weapons `rache`, `darm`, `hass` replace all other weapons via `takeover`).
- Run state: `G` (current run), `P` (player), `ST` (derived stats via `recalc()`), arrays `en`, `gems`, projectiles, particles (pooled, `PCAP`).
- Per-system `updateX(dt)` functions called from `update(dt)`; drawing in `render(dt)`; loop in `frame()` (`requestAnimationFrame`, `dbgSpeed` sub-steps).
- Timings per map are set in `setupMapTimes()` (`BOSS_TIMES`, chests, swarms). Modes: `classic` (time limit → finisher → "YOU SURVIVED") and `endless`.
- Persistence: single `localStorage` key `ns1024_save_v1` (`save` object; credits, shop, codex, achievements, skins, settings). Loading validates every field; when adding a field, add a default to `save` and a typed check in `load()`. Always wrap storage in try/catch.
- Comments tagged `Runde N` / `Playtest N` mark which feedback round introduced a change.

`index.html` holds the canvas `#c`, all DOM screens/overlays (`scr-*` ids) and the CSS.

## Constraints

- No external libraries, no fetch to foreign hosts (only Google Fonts: Press Start 2P, Silkscreen). Must also run inside a sandboxed iframe: no `alert`/`confirm`/`prompt`.
- Mobile must keep working (touch, scaling, performance; `lowQ` low-quality path). No fixed pixel widths in DOM screens.
- Music in `music/` must stay license-free (own CC0 tracks, see `music/LICENSE.txt`); don't add third-party songs.
- Game design is original: don't copy names, assets or look of existing games. Weapon and character names refer to the owner's friends and are intentional.
- Design specs and interface contracts: `docs/SPEC.md`, `docs/SPEC-R8.md`.
