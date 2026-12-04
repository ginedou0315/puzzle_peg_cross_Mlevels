// tools/build-levels.mjs — merge generated worlds + your original handmade levels into src/levels.generated.json
//   node tools/build-levels.mjs
import { readFileSync, writeFileSync } from "fs";
import { analyze } from "../src/lib/pegSolver.mjs";
import { levels as ORIGINALS } from "./original-levels.mjs";
import { WORLDS, PER_WORLD, TOTAL, WORLD_NAMES, pegsFor, encodeSolution, verifySolution } from "./generate-levels.mjs";

const generated = [];
for (let w = 0; w < WORLDS; w++) generated.push(...JSON.parse(readFileSync(`tools/out/world-${String(w).padStart(2, "0")}.json`, "utf8")));
if (generated.length !== TOTAL) throw new Error(`expected ${TOTAL} generated levels, got ${generated.length}`);

// --- your handmade levels: compute a stored solution, then slot each in by difficulty ---
const originals = ORIGINALS.map((l, idx) => {
  const board = l.boardSetup;
  const a = analyze(board, { target: l.targetPegsRemaining, maxStates: 3_000_000, full: false });
  if (!a.solved) throw new Error(`original level "${l.name}" has no solution found`);
  const pegs = board.flat().filter((v) => v === 2).length;
  const sol = a.path;
  if (!verifySolution(board, sol) && l.targetPegsRemaining === 1) throw new Error("bad solution for " + l.name);
  return { idx, name: l.name, description: l.description, board, target: l.targetPegsRemaining, pegs, states: a.states, sol };
});
originals.sort((a, b) => a.pegs - b.pegs || a.states - b.states);

const slots = Array.from({ length: TOTAL }, (_, i) => ({ i, pegs: pegsFor(i), taken: false }));
const placed = new Map(); // slot -> original
for (const o of originals) {
  const band = slots.filter((s) => !s.taken).map((s) => ({ s, d: Math.abs(Math.min(24, s.pegs) - o.pegs) }));
  const best = Math.min(...band.map((b) => b.d));
  const cand = band.filter((b) => b.d === best).map((b) => b.s);
  const pick = o.pegs <= 2 ? cand[0] : cand[Math.floor(cand.length / 2)]; // tutorial level first, others mid-band
  pick.taken = true;
  placed.set(pick.i, o);
}

const out = [];
for (let i = 0; i < TOTAL; i++) {
  const q = 1 + Math.floor((5 * i) / TOTAL); // difficulty tier 1..5
  const o = placed.get(i);
  if (o) {
    const w = o.board[0].length;
    out.push({ n: o.name, d: o.description, w: Math.floor(i / PER_WORLD), r: o.board.map((r) => r.join("")), s: encodeSolution(o.sol, w), t: o.target, q, o: o.idx + 1 });
  } else {
    const g = generated[i];
    out.push({ n: g.name, w: g.world, r: g.rows, s: g.sol, q });
  }
}
const worlds = WORLD_NAMES.map((name, w) => ({ name, from: w * PER_WORLD + 1, to: (w + 1) * PER_WORLD }));
writeFileSync("src/levels.generated.json", JSON.stringify({ worlds, levels: out }));
const kb = (JSON.stringify({ worlds, levels: out }).length / 1024).toFixed(0);
console.log(`wrote src/levels.generated.json: ${out.length} levels (${placed.size} handmade + ${out.length - placed.size} generated), ${kb} KB`);
console.log("handmade level -> new position:", [...placed.entries()].sort((a, b) => a[0] - b[0]).map(([i, o]) => `#${o.idx + 1} ${o.name}→${i + 1}`).join(", "));
