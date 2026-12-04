// src/levelsData.js
// 1000 levels in 20 worlds. The data lives in levels.generated.json (built by
// tools/build-levels.mjs); this file decodes it into the shape the game uses.
//   boardSetup: 0 = not playable, 1 = empty hole, 2 = peg
import data from "./levels.generated.json";

const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";

/** Stored solution: 2 chars per move = flat index (row*width+col) of the start and landing cell. */
function decodeSolution(str, width) {
  const moves = [];
  for (let k = 0; k < str.length; k += 2) {
    const f = ALPHA.indexOf(str[k]);
    const t = ALPHA.indexOf(str[k + 1]);
    const from = [Math.floor(f / width), f % width];
    const to = [Math.floor(t / width), t % width];
    moves.push({ from, over: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to });
  }
  return moves;
}

export const WORLD_BLURBS = [
  "Learn to jump.",
  "Small shapes, new tricks.",
  "Corners start to matter.",
  "Plan two moves ahead.",
  "Watch your back row.",
  "Longer chains, tighter boards.",
  "Few moves left to make mistakes.",
  "Cold, careful play.",
  "Every peg counts.",
  "Patience pays off.",
  "Precision under pressure.",
  "Symmetry hides the answer.",
  "Wide boards, narrow paths.",
  "One wrong jump and it's over.",
  "Think in sequences.",
  "Dead ends everywhere.",
  "Master-level boards.",
  "Almost no slack.",
  "Only the sharpest finish.",
  "The final climb.",
];

export const worlds = data.worlds.map((w, i) => ({ ...w, index: i, blurb: WORLD_BLURBS[i] }));

export const levels = data.levels.map((l, i) => {
  const boardSetup = l.r.map((row) => [...row].map(Number));
  const target = l.t ?? 1;
  return {
    id: i + 1,
    name: l.n,
    description: l.d || `Leave ${target} peg${target === 1 ? "" : "s"}.`,
    boardSetup,
    targetPegsRemaining: target,
    world: l.w,
    difficulty: l.q, // tier 1 (easy) .. 5 (expert)
    solution: decodeSolution(l.s, boardSetup[0].length),
    originalId: l.o ?? null, // position in the original 36-level list, if this is one of the handmade levels
  };
});

// Function to count initial pegs for a given board setup
export const countInitialPegs = (boardSetup) =>
  boardSetup.reduce((n, row) => n + row.filter((cell) => cell === 2).length, 0);
