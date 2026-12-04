# Peg Puzzle Cross — 1000 Levels

A peg-solitaire puzzle game (React + Capacitor). Jump a peg over a neighbour into an empty hole to remove it;
clear the board down to a single peg. **1000 levels · 20 worlds · every level provably solvable.**

## Features
- **1000 levels in 20 worlds** (50 each), growing from a 2-peg tutorial to 33-peg boards. Your 36 handmade levels are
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
Every level is a **picture drawn in pegs**, like the Tree, Question-mark and Omega levels you built by hand:

| Peg count | Pictures |
|---|---|
| 2 – 8 | polyominoes (domino, tetrominoes, pentominoes "F I L N P T U V W X Y Z", bigger "clusters") and "broken" versions with a peg missing |
| 8 – 20 | letters and digits, plus shapes filled with patterns |
| 10 – 33 | shapes (Elbow, Tee, Diamond, Ring, Bridge, Stairs, Cross…) and symmetric Butterflies / Mandalas / Swiss boards, filled with **Solid, Checker, Stripes, Pillars, Lattice, Outline, Core, Wide Checker, Zigzag, Bands, Crosshatch, Double Rows/Columns** |

Each picture is placed on boards with different amounts of empty space (and some boards are the shape itself, like your
Tree level). A solver then keeps **only the boards that can really be won**, and scores their difficulty (how many pegs
random play leaves behind). `tools/build-levels.mjs` assembles the final 1000: **the peg count never goes down from one
level to the next (2 → 33)**, and within each peg count the puzzles get harder. Your 36 handmade levels are slotted in by
peg count.

Quality checks: the solver's solution is replayed move by move for every level, and `tools/verify-levels.mjs` rejects
duplicates (including rotated/mirrored copies). It runs automatically before every build.

### Regenerating or extending levels
```bash
npm run levels            # build pools -> assemble 1000 levels -> verify (≈ 6 minutes)
npm run levels:build && npm run levels:verify    # re-assemble from the existing pools only (seconds)
node tools/generate-levels.mjs --only blob --tag blob3 --seed 5 --count 7000 --states 60000   # add more boards
```
Add pictures in `tools/glyphs.mjs` (fonts, patterns) and shapes in `tools/shapes.mjs`; tune the peg curve in
`tools/common.mjs`. Output is deterministic for a given seed.

## Colour theme
Candy-bright and playful: a multicolour gradient background, an indigo board, glossy pegs in six colours, a different
colour per button, and a unique hue for each of the 20 worlds on the level map. All colours live in the `v3 THEME`
block at the end of `src/App.css` (CSS variables at the top of that block).

## Project layout
```
src/levels.generated.json   all 1000 levels (compact; built by tools/)
src/levelsData.js           decodes the JSON for the game
src/lib/pegSolver.mjs       solver shared by the game (hints) and the generator
src/lib/{storage,hints,sound}.js
src/components/LevelMap.js  world / level picker
tools/                      level generator, builder, verifier, picture library (+ tools/out/ candidate pools)
```
