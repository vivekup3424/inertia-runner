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
| Shrink (hold) | `Shift` or `C` | Go light; also the only way under pink beams |
| Pause / mute | `P` / `M` | |

On a phone there are no buttons; wherever a thumb lands becomes its centre. How you hold the phone picks the scheme.

**Sideways (two thumbs)**

| Thumb | Gesture | Action |
| --- | --- | --- |
| Right | Slide up | Run: further up is faster |
| Right | Slide below where you started | Ease off |
| Right | Lift | Coast |
| Left | Drag sideways | Steer: further is harder |
| Left | Flick up | Jump |
| Left | Flick down and hold | Shrink |

**Upright (one thumb, anywhere on screen)**

| Gesture | Action |
| --- | --- |
| Slide up | Run: further up is faster |
| Slide below where you started | Ease off |
| Drag sideways | Steer |
| Fast flick up | Jump |
| Fast flick down and hold | Shrink |

## How it plays

- Nothing moves unless you run. Let go and you coast to a stop over a few seconds.
- The dark follows you up the track, a little faster all the time. The Lead bar shows how far ahead you are; if it empties, you're caught.
- Walk into an obstacle slowly and you just stop. Hit it at speed and you crash.
- You keep sliding sideways after you let go, and you barely steer or change speed in the air, so line up early.
- Size is weight. Shrunk, you are light: quicker to speed up, slow down and turn, but bends throw you twice as wide, you shed speed as soon as you let go, you top out a little slower and you hang in the air longer. Full size is heavy: slow to get going, but it carries speed, holds its line and gains more from descents.
- Every 700 units is a new level (Dusk, Neon Night, Ember, Glacier, Dawn, then round again). Each has its own colours and its own music, the dark gets faster, and you get a little lead back.
- The techno soundtrack is generated in the browser (no audio files) and adds layers as you speed up. Level music changes on the bar, after a one-bar fill, so the beat never breaks.
- The camera pulls in and widens as you speed up, so fast looks fast.
- The route is built from named sections: straights, sweeps, tight bends, S-bends, crests, climbs, descents and gauntlets. Each places its obstacles where its shape makes them interesting (a gap on the way out of a sweep, a hurdle just over a crest), tight bends are left clear, and every hard section is followed by an empty straight.
- Each level draws on its own mix: Dusk is gentle bends and hurdles, Neon Night twists, Ember is hills, Glacier is long bends and gauntlets, Dawn is everything. Levels end at a finish arch, and you are told how long the level took.
- Bends throw you outward, harder the faster you go, so steer into them; climbs cost speed and descents give it back.
- A line of sparks marks the inside of a bend: the fast line, and the hard one to hold.
- The runner is an original character seen from behind: cream jacket, long red scarf, arms swept back. Shrinking turns it into a baby with a huge head, stubby arms and tiny fast feet. Its face, with the random expressions, is in a panel in the top-left corner.
- The look is inked comic-book: flat saturated colour, ink outlines, hatched shadows, halftone in the sky, focus lines closing in at speed, slanted lettering, and a beat of swapped colours on a pickup or a crash.
- Power-ups sit on the quiet straights after hard sections and switch on when you run through them: **ram** (orange, 4 seconds flat out, smashing through obstacles for 50 each), **shield** (blue, takes one crash for you) and **magnet** (purple, 8 seconds of pulling sparks in).
- Combo: sparks, close calls and smashes in a row build a multiplier, one step every five, up to ×5. It lapses after three seconds without one.
- Press `B`, or "Watch a bot play" on the menu, to hand the controls to an autopilot. It plays by the same rules, restarts itself after a crash, and its scores do not count. Press `B` again to take over mid-run.
- Press `O` to switch obstacles and the dark on or off (obstacles are on by default).
- Squeeze past or just clear an obstacle at speed for a "Close!" bonus of 15; sparks are worth 25. Distance does the rest. Your best score is kept in the browser.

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
| `spawn.js` | Builds the rows, spark lines and finish arches the route asks for |
| `bot.js` | The autopilot |
| `path.js` | The route: sections, their shapes and where their obstacles go |
| `input.js` | Keyboard and the menu button |
| `touch.js` | Touch controls and their on-screen guides |
| `audio.js` | Sound effects and the generated music |
| `ui.js` | HUD, banner and menu overlay |
| `render.js` | Draws one frame, far to near |
| `camera.js` | Canvas, camera, projection, drawing primitives |
| `palette.js` | Current colours and the blend between levels |
| `scenery.js` | Sky, hills, land and track, roadside scenery, the dark |
| `entities.js` | Obstacles, sparks and the runner |
| `runner.js` | The runner's body, grown and baby, and the face panel |
| `faces.js` | The runner's expressions |
| `util.js` | Small maths helpers |
