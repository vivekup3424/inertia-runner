# Inertia Runner

An endless runner where movement has inertia: dodge sideways, jump, and shrink to avoid obstacles.

No build step, no dependencies. The code is split into JavaScript modules, which browsers only load over HTTP, so serve the folder rather than opening `index.html` directly:

```
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Controls

| Action | Keys | Notes |
| --- | --- | --- |
| Run (hold) | `W` or `↑` | Speed builds the longer you hold |
| Ease off (hold) | `S` or `↓` | Slows you sooner than coasting, never instantly |
| Steer | `A` / `D` or `←` / `→` | Teal walls: slide through the gap |
| Jump | `Space` | Amber hurdles |
| Shrink (hold) | `Shift` or `C` | Pink beams |
| Pause / mute | `P` / `M` | |

On touch screens, on-screen buttons appear instead.

## How it plays

- Nothing moves unless you run. Let go and you coast to a stop over a few seconds.
- The dark follows you up the track, a little faster all the time. The Lead bar shows how far ahead you are; if it empties, you're caught.
- Walk into an obstacle slowly and you just stop. Hit it at speed and you crash.
- You keep sliding sideways after you let go, and you barely steer or change speed in the air, so line up early.
- Small is light: while shrunk you steer harder and fall faster.
- Every 700 units is a new level (Dusk, Neon Night, Ember, Glacier, Dawn, then round again). Each has its own colours and its own music, the dark gets faster, and you get a little lead back.
- The techno soundtrack is generated in the browser (no audio files) and adds layers as you speed up. Level music changes on the bar, after a one-bar fill, so the beat never breaks.
- The camera pulls in and widens as you speed up, so fast looks fast.
- The track bends and rolls over hills. Bends throw you outward, harder the faster you go, so steer into them; climbs cost speed and descents give it back.
- Press `O` to switch obstacles and the dark on or off (free run is currently the default).
- Squeeze past or just clear an obstacle at speed for a "Close!" bonus of 15.
- Sparks are worth 25 points each; distance does the rest. Your best score is kept in the browser.

## Files

- `index.html` – page, menu and touch buttons
- `style.css` – layout and menu styling
- `js/` – the game, one module per concern:

| Module | What it holds |
| --- | --- |
| `main.js` | Entry point and the frame loop |
| `config.js` | Tuning numbers, level themes, obstacle colours |
| `state.js` | The shared game state, input flags, best score |
| `game.js` | Rules and simulation: start, crash, physics, levels, scoring |
| `spawn.js` | Obstacle rows and sparks |
| `path.js` | The shape of the route (bends and hills) |
| `input.js` | Keyboard and touch |
| `audio.js` | Sound effects and the generated music |
| `ui.js` | HUD, banner and menu overlay |
| `render.js` | Draws one frame, far to near |
| `camera.js` | Canvas, camera, projection, drawing primitives |
| `palette.js` | Current colours and the blend between levels |
| `scenery.js` | Sky, hills, land and track, roadside scenery, the dark |
| `entities.js` | Obstacles, sparks and the runner |
| `faces.js` | The runner's expressions |
| `util.js` | Small maths helpers |
