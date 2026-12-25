# All on Diamond: Neon Survivors

Neon-Cyberpunk-Survivor-Spiel im Browser (Desktop mit Maus, Handy mit Touch im Hoch- und Querformat).

- Spielen: `index.html` über einen Webserver öffnen (z. B. GitHub Pages oder `python3 -m http.server`).
- Code: `js/game.js` (Spiel), `js/sprites.js` (prozedurale Pixel-Art), `js/audio.js` (Web-Audio-Sounds und Musik).
- Sprachen: Deutsch und Englisch, Übersetzungen in `js/i18n.js` (Anleitung im Dateikopf).
- Soundeffekte: `sfx/sounds.mp3` + `js/sfxmap.js`, erzeugt mit `python3 tools/sounds/alle.py .` (Rezepte und Pegel dort, Zuordnung in `js/audio.js` unter `SMP`). Alles selbst erzeugt, CC0.
- Musik in `music/`: eigene Kompositionen, CC0 (siehe `music/LICENSE.txt`).
- Design-Notizen: `docs/`.
