<!-- FLUX FORGE :: readme :: authored source. -->
<!-- revision 2: annotation verified, executable bytes unchanged. -->
# FLUX FORGE

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mroisxyz/fluxforge/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mroisxyz/fluxforge/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built for [make.fun](https://make.fun) — [bounty details](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

A physics sandbox where gravity is something you **paint**. Brush glowing ATTRACT, REPEL and VORTEX zones into the world and watch particles, liquids and rigid bodies react differently. No external fonts, sounds or assets — everything is drawn procedurally from a deterministic seed.

## Run

Open `game/index.html` through any static file server (ES modules require HTTP), for example:

```
npx serve game
```

Then open the served URL. Add `?shot=cover&seed=1` (or `action`, `build`, `field`) for deterministic screenshot staging; `window.__shotReady` becomes `true` once the staged frame is drawn.

`node --check main.ts` verifies the builder entry, and `node main.ts` copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json`.

## Controls

- `1` paint material, `2` erase, `3` spawn body, `4` drag/throw, `5` blast, `6` paint field
- `Q` / `W` / `E` select attract / repel / vortex field
- `SPACE` pause, `S` slow motion (0.25x), `R` reset, `Ctrl+Z` undo
- Bottom sliders adjust gravity and brush size. Mouse and touch both work.

## Features

- Fixed 60 Hz physics with spatial hashing, object pooling, restitution, friction and joint constraints (rope, spring, hinge).
- Ten materials — sand, water, fire, wood, metal, oil, ice, explosive, acid, stone — with a data-driven property and reaction table.
- Four dense preset scenes: BRIDGE COLLAPSE, VORTEX TOWER, FIREWORK and CRANE LIFT, plus goal challenges with a score.
- Save/load to `localStorage`, sparks, shockwaves, screen shake, trails and an always-on auto-demo.

## Original twist

Fields are persistent world objects, not temporary forces. Water swirls fastest in a vortex, fire is pulled strongly into attract zones, and metal barely moves in repel zones — so the same painted field reshapes materials in visibly different ways.
