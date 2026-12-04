// tools/common.mjs — constants and helpers shared by the level tools.
export const WORLDS = 20, PER_WORLD = 50, TOTAL = WORLDS * PER_WORLD;
export const WORLD_NAMES = [
  "Meadow", "Orchard", "Brook", "Grove", "Harbor", "Dunes", "Canyon", "Glacier", "Lantern Town", "Monastery",
  "Clockwork", "Lagoon", "Savanna", "Volcano", "Starlight", "Labyrinth", "Citadel", "Storm Peak", "Void", "Summit",
];
/** Pegs at the start of global level index i (0..999): a steady climb that never goes down. */
export const START_PEGS = 2;
export let MAX_PEGS = 26;
export const setMaxPegs = (n) => { MAX_PEGS = n; };
export const pegsFor = (i, max = MAX_PEGS) => START_PEGS + Math.round((max - START_PEGS) * Math.pow(i / (TOTAL - 1), 0.8));

const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
/** Solution as 2 chars per move: flat cell index (row*width+col) of the start and the landing cell. */
export const encodeSolution = (sol, w) => sol.map((m) => ALPHA[m.from[0] * w + m.from[1]] + ALPHA[m.to[0] * w + m.to[1]]).join("");

/** Replay a solution on a board (0/1/2 arrays); true if it is legal and ends on `target` pegs. */
export function verifySolution(board, solution, target = 1) {
  const b = board.map((r) => [...r]);
  for (const { from, over, to } of solution) {
    if (b[from[0]]?.[from[1]] !== 2 || b[over[0]]?.[over[1]] !== 2 || b[to[0]]?.[to[1]] !== 1) return false;
    if (Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) !== 2) return false;
    b[from[0]][from[1]] = 1; b[over[0]][over[1]] = 1; b[to[0]][to[1]] = 2;
  }
  return b.flat().filter((v) => v === 2).length === target;
}
