// tools/build-levels.mjs — assemble the final 1000 levels from the pools + your handmade levels.
//   node tools/build-levels.mjs
// Rules: peg count never decreases from level to level; within a peg count, difficulty rises; pictures vary.
import { readFileSync, readdirSync, writeFileSync } from "fs";
import { analyze, randomPlayoutStats } from "../src/lib/pegSolver.mjs";
import { canonical } from "./shapes.mjs";
import { levels as ORIGINALS } from "./original-levels.mjs";
import { PER_WORLD, TOTAL, WORLD_NAMES, pegsFor, encodeSolution, verifySolution, START_PEGS } from "./common.mjs";

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rng = mulberry32(99);

// --- your handmade levels (keep names/descriptions; compute a stored solution + hardness) ---
const originals = ORIGINALS.map((l, idx) => {
  const board = l.boardSetup;
  const a = analyze(board, { target: l.targetPegsRemaining, maxStates: 3_000_000, full: false });
  if (!a.solved) throw new Error(`original level "${l.name}" has no solution`);
  const pegs = board.flat().filter((v) => v === 2).length;
  const po = randomPlayoutStats(board, mulberry32(idx + 1), 150);
  return { kind: "orig", idx, name: l.name, description: l.description, board, target: l.targetPegsRemaining, pegs,
    sol: a.path, hard: Math.min(1, (po.meanLeft - 1) / Math.max(1, pegs - 1)) };
});
const origKeys = new Set(originals.map((o) => canonical(o.board.map((r) => r.join("")))));

// --- pools (de-duplicated across files and against your levels) ---
const seen = new Set(origKeys);
const pool = [];
for (const f of readdirSync("tools/out").filter((f) => f.startsWith("pool-"))) {
  for (const p of JSON.parse(readFileSync("tools/out/" + f, "utf8"))) {
    const k = canonical(p.rows);
    if (!seen.has(k)) { seen.add(k); pool.push(p); }
  }
}
const byPegs = {};
pool.forEach((p) => (byPegs[p.pegs] ||= []).push(p));
Object.values(byPegs).forEach((a) => a.sort((x, y) => x.hard - y.hard));

// --- how many levels each peg count gets, for a given top peg count ---
function plan(max) {
  const need = {};
  for (let i = 0; i < TOTAL; i++) need[pegsFor(i, max)] = (need[pegsFor(i, max)] || 0) + 1;
  originals.forEach((o) => { const n = Math.min(max, Math.max(START_PEGS, o.pegs)); need[n] = Math.max(0, (need[n] || 0) - 1); });
  const take = {}; let carry = 0;
  for (let n = START_PEGS; n <= max + 4; n++) {
    const want = (need[n] || 0) + carry, have = (byPegs[n] || []).length;
    take[n] = Math.min(want, have); carry = want - take[n];
  }
  return { take, deficit: carry, need };
}
let max = 32, P;
for (; max >= 20; max--) { P = plan(max); if (P.deficit === 0) break; }
console.log(`top peg count: ${max} (pool has ${pool.length} boards)`);

// --- choose boards: evenly spread over each peg count's difficulty range ---
const chosen = [];
for (const [n, k] of Object.entries(P.take)) {
  const arr = byPegs[n] || [];
  const picked = new Set();
  for (let j = 0; j < k; j++) {
    let idx = Math.round(k === 1 ? arr.length / 2 : (j * (arr.length - 1)) / (k - 1));
    while (picked.has(idx)) idx = (idx + 1) % arr.length;
    picked.add(idx);
    chosen.push({ kind: "gen", ...arr[idx] });
  }
}
// top up if rounding left us short (shouldn't happen) -> hardest unused boards of the top peg counts
const all = [...originals, ...chosen];
if (all.length !== TOTAL) throw new Error(`have ${all.length} levels, need ${TOTAL}`);

// --- order: peg count ascending, then difficulty ascending (with a little noise so pictures mix) ---
all.forEach((l) => { l.key = l.pegs * 10 + l.hard + (rng() - 0.5) * 0.25; });
all.forEach((l) => { if (l.kind === "orig" && l.pegs <= 2) l.key = -1; }); // your tutorial level ("First Jump") stays level 1
all.sort((a, b) => a.pegs - b.pegs || a.key - b.key);
const prettyName = (n) => n.replace(/^(Broken )?\d+-Block #(\d+)$/, (_, b, k) => `${b || ""}Cluster ${k}`);

const out = all.map((l, i) => {
  const q = 1 + Math.floor((5 * i) / TOTAL);
  const w = Math.floor(i / PER_WORLD);
  if (l.kind === "orig") {
    return { n: l.name, d: l.description, w, r: l.board.map((r) => r.join("")), s: encodeSolution(l.sol, l.board[0].length), t: l.target, q, o: l.idx + 1 };
  }
  return { n: prettyName(l.name), w, r: l.rows, s: l.sol, q };
});
const worlds = WORLD_NAMES.map((name, w) => ({ name, from: w * PER_WORLD + 1, to: (w + 1) * PER_WORLD }));
writeFileSync("src/levels.generated.json", JSON.stringify({ worlds, levels: out }));

// --- report ---
console.log(`wrote src/levels.generated.json: ${out.length} levels (${originals.length} handmade + ${chosen.length} new), ${(JSON.stringify({ worlds, levels: out }).length / 1024).toFixed(0)} KB`);
for (let w = 0; w < 20; w += 1) {
  const s = all.slice(w * PER_WORLD, (w + 1) * PER_WORLD);
  const fams = [...new Set(s.map((l) => (l.name || "").split(" ")[0]))].length;
  console.log(`world ${String(w + 1).padStart(2)} ${WORLD_NAMES[w].padEnd(12)} pegs ${String(s[0].pegs).padStart(2)}-${String(s[s.length - 1].pegs).padStart(2)}  ${fams} different picture types`);
}
console.log("sample:", [1, 60, 150, 300, 500, 700, 900, 1000].map((n) => `#${n} ${all[n - 1].name} (${all[n - 1].pegs})`).join(" | "));
