# Context Switch Champion: source

The game at `/games/context-switch-champion/` is built from this folder (React 19, bundled with esbuild).
The built files in `games/context-switch-champion/game/` are what the site serves; this source is only
needed to change the game.

- `src/core/rng.js` named seeded random streams (Daily and Benchmark give everyone the same run)
- `src/tasks/` the challenges: Number Cruncher, Rule Roulette, Color Conflict, Memory Vault, Notification Ninja, AI Quality Control (a fixed, hand-checked bank)
- `src/engine/` `config.js` (phases, scoring, titles; bump `CONFIG_VERSION` when changing numbers), `session.js` (task state, interruptions, scoring), `analytics.js` (switch cost and other measures), `gym.js`, `storage.js` (`contextSwitchChampion.v1` in localStorage)
- `src/share/card.js` the standalone Story image (on putik.ai the site's `assets/js/share/story.js` draws it instead)
- `src/ui/` the React screens; `src/embed.jsx` is the putik.ai entry (`ContextSwitch.mount`), `src/main.jsx` the standalone page

## Build
```
node tools/build.mjs          # dist/index.html (standalone) and dist/site/game.js + game.css
cp dist/site/game.* ../../games/context-switch-champion/game/
```
`build.mjs` loads React and esbuild from `/opt/npm-tools/node_modules`; change `nodePaths` and the
esbuild require if they live elsewhere (`npm i react react-dom esbuild`).

## Balance
`node tools/bots.mjs rush 30` (also `overload`, `boss`) runs simulated players of different skill,
plus a random tapper, a constant tab-switcher and a notification-ignorer, through the real engine.

## Artwork
`python3 tools/cover/shoot.py <folder>` draws cover.webp, cover-800.webp and og.jpg from `cover.html`.

## Rules
Science-inspired practice only: no claims about intelligence, productivity or real-world multitasking.
All notifications are fictional. References are in the game's Science screen.
