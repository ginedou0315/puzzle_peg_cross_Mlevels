# Peg Puzzle Cross — 1000 Levels

A peg-solitaire puzzle game (React + Capacitor). Jump a peg over a neighbour into an empty hole to remove it;
clear the board down to a single peg. **1000 levels · 20 worlds · every level provably solvable.**

## Features
- **1000 levels in 20 worlds** (50 each), ramping from a 2-peg tutorial to 24-peg boards. Your 36 handmade levels are
  kept (names and descriptions intact) and slotted into the curve by difficulty.
- **Level map** with world tabs, locks, and star ratings. Levels unlock in order.
- **Stars:** 3 = solved with no help, 2 = up to two helps, 1 = more. *Helps* = undo, hammer, or hint.
  (Every solution takes exactly `pegs − 1` jumps, so move count can't rate a run.)
- **Hint button** — shows the next move of a winning line, even after you've strayed from the planned solution.
- **Dead-end warning** — on boards of ≤ 16 pegs the game tells you when the current position can no longer be won.
- Undo, restart, hammer power-up (your original mechanics, unchanged).
- Progress saved in the browser; **old saves are migrated** automatically.
- Responsive board (fits phones), sound effects (mute toggle), win animation, keyboard + screen-reader support,
  reduced-motion support, offline play (service worker).

## Run it
```bash
npm install
npm start            # dev server on http://localhost:3000
npm test             # unit tests
npm run build        # production build (also re-verifies all 1000 levels first)
```
Tip: open `http://localhost:3000/?unlockAll` to make every level selectable while testing.

## Deploy to GitHub Pages
`.github/workflows/deploy.yml` builds and publishes on every push to `master`.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions.**
The site appears at `https://<your-username>.github.io/puzzle_peg_cross_levels/`.

## Android / iOS (Capacitor)
```bash
npm run build && npx cap sync
npx cap open android   # or: npx cap open ios
```

## How the levels are made
Hand-designing 1000 boards isn't realistic, and random boards are often unsolvable. Instead the generator plays
**backwards**: it starts from one peg on an empty board and repeatedly "un-jumps" until it has the target number of
pegs. Played forward, those moves are a guaranteed solution, which is stored with the level (powering instant hints).

For each level the generator builds ~12 candidate boards and picks one by **hardness**: the average number of pegs
left by random play, blended with the share of reachable positions that are dead ends. Hardness rises through each
world and resets at the next one, so every world opens gently with a new board shape.

Three independent checks guard quality: (1) the construction proof is replayed during generation, (2) an exhaustive
solver cross-checks every board small enough to search, (3) `tools/verify-levels.mjs` replays all stored solutions
from scratch and rejects duplicates (including rotated/mirrored copies). It runs automatically before every build.

### Regenerating or extending levels
```bash
npm run levels                      # generate → merge → verify (≈ 6 minutes)
node tools/generate-levels.mjs --worlds 3-5 --seed 7   # regenerate only some worlds / use another seed
npm run levels:build && npm run levels:verify
```
Tune the curve in `tools/generate-levels.mjs` (`pegsFor`, `WORLD_NAMES`, `PER_WORLD`) and add board shapes in
`tools/shapes.mjs`. Output is deterministic for a given seed.

## Project layout
```
src/levels.generated.json   all 1000 levels (compact; built by tools/)
src/levelsData.js           decodes the JSON for the game
src/lib/pegSolver.mjs       solver shared by the game (hints) and the generator
src/lib/{storage,hints,sound}.js
src/components/LevelMap.js  world / level picker
tools/                      generator, merger, verifier, shape library (+ tools/out/ per-world output)
```
