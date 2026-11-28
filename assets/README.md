# Game Assets Directory

This folder follows the project asset organization:

- `images/player/` — Hero pixel sprite sheets (`pip_sprites.svg`)
- `images/enemies/` — Enemy & Boss pixel sprite sheets (`enemies_sprites.svg`)
- `images/tiles/` — World tile sets (`tiles_sheet.svg`)
- `images/items/` — Collectibles & power-ups (`items_sheet.svg`)
- `images/backgrounds/` — Parallax backdrop themes (`parallax_layers.svg`)
- `images/effects/` — Particle & firework sprite notes (`effects_notes.txt`)
- `audio/music/` — Procedural Web Audio API chiptune score notes (`chiptune_tracks.txt`)
- `audio/sfx/` — Procedural Web Audio API SFX parameters (`sfx_presets.txt`)
- `fonts/` — Typography configuration (`fonts_info.txt`)

All sprites and chiptune audio are also pre-baked directly at runtime in `js/sprites.js` and `js/audio.js` for zero-latency offline playback in VS Code Live Server without external asset loading errors.
