// tools/generate-levels.mjs
// Generates guaranteed-solvable Peg Cross levels by playing BACKWARDS from a solved board.
//   node tools/generate-levels.mjs --worlds 0-19 [--seed 2026] [--candidates 12]
// Output: tools/out/world-XX.json  (one file per world, so long runs are resumable)
import { mkdirSync, writeFileSync, existsSync } from "fs";
import { analyze, randomPlayoutStats } from "../src/lib/pegSolver.mjs";
import { catalog, randomMask, canonical, cellCount, FAMILY_ORDER, FAMILY_LABEL } from "./shapes.mjs";
import { levels as ORIGINALS } from "./original-levels.mjs";

export const WORLDS = 20, PER_WORLD = 50, TOTAL = WORLDS * PER_WORLD;
export const WORLD_NAMES = [
  "Meadow", "Orchard", "Brook", "Grove", "Harbor", "Dunes", "Canyon", "Glacier", "Lantern Town", "Monastery",
  "Clockwork", "Lagoon", "Savanna", "Volcano", "Starlight", "Labyrinth", "Citadel", "Storm Peak", "Void", "Summit",
];

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith("--") ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const SEED = Number(args.seed ?? 2026);
const K = Number(args.candidates ?? 12);

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Pegs scheduled for global level index i (0..999): gentle ramp 2 -> 24. */
export const pegsFor = (i) => 2 + Math.round(22 * Math.pow(i / (TOTAL - 1), 0.85));

/** Reverse play: start with one peg, "un-jump" until we have n pegs. Returns {board, solution} or null. */
function reverseBuild(mask, n, rng) {
  const h = mask.length, w = mask[0].length;
  const ok = (r, c) => r >= 0 && c >= 0 && r < h && c < w && mask[r][c] === "#";
  const cells = [];
  mask.forEach((row, r) => [...row].forEach((ch, c) => ch === "#" && cells.push([r, c])));
  const peg = Array.from({ length: h }, () => Array(w).fill(false));
  const [sr, sc] = cells[Math.floor(rng() * cells.length)];
  peg[sr][sc] = true;
  const rev = []; // reverse moves; forward solution is this list reversed
  for (let count = 1; count < n; count++) {
    const opts = [];
    for (const [r, c] of cells) {
      if (!peg[r][c]) continue;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (ok(r + dr, c + dc) && ok(r + 2 * dr, c + 2 * dc) && !peg[r + dr][c + dc] && !peg[r + 2 * dr][c + 2 * dc]) opts.push([r, c, dr, dc]);
      }
    }
    if (!opts.length) return null;
    const [r, c, dr, dc] = opts[Math.floor(rng() * opts.length)];
    peg[r][c] = false; peg[r + dr][c + dc] = true; peg[r + 2 * dr][c + 2 * dc] = true;
    // forward: peg at (r+2dr) jumps over (r+dr) and lands on (r,c)
    rev.push({ from: [r + 2 * dr, c + 2 * dc], over: [r + dr, c + dc], to: [r, c] });
  }
  const board = mask.map((row, r) => [...row].map((ch, c) => (ch !== "#" ? 0 : peg[r][c] ? 2 : 1)));
  return { board, solution: rev.reverse() };
}

/** Independent check: replay the stored solution on the board; must end with exactly 1 peg. */
export function verifySolution(board, solution) {
  const b = board.map((r) => [...r]);
  for (const { from, over, to } of solution) {
    if (b[from[0]]?.[from[1]] !== 2 || b[over[0]]?.[over[1]] !== 2 || b[to[0]]?.[to[1]] !== 1) return false;
    if (Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) !== 2) return false;
    b[from[0]][from[1]] = 1; b[over[0]][over[1]] = 1; b[to[0]][to[1]] = 2;
  }
  return b.flat().filter((v) => v === 2).length === 1;
}

const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
/** Encode solution as 2 chars per move: flat cell index of `from`, `to` (row*width+col). */
export const encodeSolution = (sol, w) => sol.map((m) => ALPHA[m.from[0] * w + m.from[1]] + ALPHA[m.to[0] * w + m.to[1]]).join("");

function pickMask(world, i, n, rng, CAT) {
  const fams = FAMILY_ORDER.slice(0, Math.min(FAMILY_ORDER.length, 2 + world));
  const featured = fams[fams.length - 1];
  const within = i % PER_WORLD;
  const extras = world >= 11 ? ["swiss", "blob", "blob4"] : [];
  const newest = world >= 10 ? extras[(world - 10) % 3] : featured;
  const pool = [...fams, ...extras];
  let fam = rng() < (within < 20 ? 0.5 : 0.2) ? newest ?? featured : pool[Math.floor(rng() * pool.length)];
  const T = Math.min(49, Math.max(n + 2, Math.round(n * (1.7 + rng() * 1.0)) + 1));
  if (["swiss", "blob", "blob4"].includes(fam)) {
    const m = randomMask(fam, T, rng);
    return m && cellCount(m) >= n + 1 ? { mask: m, fam } : null;
  }
  const list = CAT[fam].filter((m) => { const c = cellCount(m); return c >= n + 1 && c >= T - 4 && c <= T + 6; });
  const fallback = CAT[fam].filter((m) => cellCount(m) >= n + 1 && cellCount(m) <= 49);
  const use = list.length ? list : fallback;
  if (!use.length) return null;
  return { mask: use[Math.floor(rng() * use.length)], fam };
}

export function generateWorld(world, seen) {
  const CAT = catalog();
  const out = [];
  for (let j = 0; j < PER_WORLD; j++) {
    const i = world * PER_WORLD + j;
    const n = Math.min(24, pegsFor(i));
    const rng = mulberry32(SEED * 1000003 + i * 7919);
    const hTarget = Math.min(1, 0.1 + 0.85 * (j / (PER_WORLD - 1)) + (rng() - 0.5) * 0.08); // sawtooth within each world
    const cands = [];
    let attempts = 0;
    while (cands.length < K && attempts++ < K * 40) {
      const pm = pickMask(world, i, n, rng, CAT);
      if (!pm) continue;
      let built = null;
      for (let t = 0; t < 25 && !built; t++) built = reverseBuild(pm.mask, n, rng);
      if (!built) continue;
      const key = canonical(built.board.map((r) => r.join("")));
      if (seen.has(key) || cands.some((c) => c.key === key)) continue;
      if (!verifySolution(built.board, built.solution)) throw new Error("construction proof failed at level " + (i + 1));
      const a = analyze(built.board, { target: 1, maxStates: 120000 });
      if (!a.capped && !a.solved) throw new Error("solver disagrees with construction at level " + (i + 1));
      const deadRatio = a.capped ? 0.999 : 1 - a.winStates / a.states;
      const po = randomPlayoutStats(built.board, rng, 150);
      // hardness 0..1: how many pegs random play leaves behind, blended with how many branches are dead ends
      const dead = 0.7 * Math.min(1, (po.meanLeft - 1) / Math.max(1, n - 1)) + 0.3 * deadRatio;
      cands.push({ ...built, key, fam: pm.fam, dead, states: a.states, capped: a.capped, winRate: po.winRate });
    }
    if (!cands.length) throw new Error(`could not generate level ${i + 1} (n=${n})`);
    cands.sort((a, b) => a.dead - b.dead || a.states - b.states);
    const pick = cands[Math.round(hTarget * (cands.length - 1))];
    seen.add(pick.key);
    const w = pick.board[0].length;
    out.push({
      slot: i, world, pegs: n,
      name: `${FAMILY_LABEL[pick.fam]} ${n}`,
      rows: pick.board.map((r) => r.join("")),
      sol: encodeSolution(pick.solution, w),
      dead: Number(pick.dead.toFixed(4)), states: pick.states, capped: pick.capped,
    });
  }
  return out;
}

if (process.argv[1].endsWith("generate-levels.mjs")) {
  const [a, b] = (args.worlds ?? `0-${WORLDS - 1}`).split("-").map(Number);
  mkdirSync("tools/out", { recursive: true });
  const seen = new Set(ORIGINALS.map((l) => canonical(l.boardSetup.map((r) => r.join("")))));
  // keep already-generated worlds in the de-dup set so partial reruns stay unique
  for (let w = 0; w < a; w++) {
    const f = `tools/out/world-${String(w).padStart(2, "0")}.json`;
    if (existsSync(f)) for (const l of JSON.parse(readFileSyncSafe(f))) seen.add(canonical(l.rows));
  }
  for (let w = a; w <= (b ?? a); w++) {
    const t0 = Date.now();
    const lv = generateWorld(w, seen);
    writeFileSync(`tools/out/world-${String(w).padStart(2, "0")}.json`, JSON.stringify(lv));
    console.log(`world ${w + 1} (${WORLD_NAMES[w]}): ${lv.length} levels, pegs ${lv[0].pegs}-${lv[lv.length - 1].pegs}, ${((Date.now() - t0) / 1000).toFixed(1)}s, capped ${lv.filter((l) => l.capped).length}`);
  }
}
import { readFileSync } from "fs";
function readFileSyncSafe(f) { return readFileSync(f, "utf8"); }
