# Inertia Runner

An endless runner where movement has inertia: dodge sideways, jump, and shrink to avoid obstacles.

Open `index.html` in a browser to play. No build step, no dependencies.

## Controls

| Action | Keys | Use it for |
| --- | --- | --- |
| Steer | `A` / `D` or `←` / `→` | Teal walls: slide through the gap |
| Jump | `Space`, `W` or `↑` | Amber hurdles |
| Shrink (hold) | `S`, `↓` or `Shift` | Pink beams |
| Pause / mute | `P` / `M` | |

On touch screens, on-screen buttons appear instead.

## How it plays

- You keep sliding after you let go, and you barely steer in the air, so line up early.
- Small is light: while shrunk you steer harder and fall faster.
- The track edges bounce you back rather than killing you.
- Sparks are worth 25 points each; distance does the rest. Your best score is kept in the browser.

## Files

- `index.html` – page, menu and touch buttons
- `style.css` – layout and menu styling
- `game.js` – physics, obstacle spawning and canvas rendering
