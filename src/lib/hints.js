// src/lib/hints.js — hint = next move of the level's stored solution if the player is still on it,
// otherwise ask the solver to find a winning move from the current position.
import { findHint } from "./pegSolver.mjs";

const sameBoard = (a, b) => a.every((row, r) => row.every((v, c) => v === b[r][c]));

function applyMove(board, { from, over, to }) {
  const b = board.map((r) => [...r]);
  b[from[0]][from[1]] = 1;
  b[over[0]][over[1]] = 1;
  b[to[0]][to[1]] = 2;
  return b;
}

/** Returns { status: "ok" | "dead-end" | "unknown" | "solved", move } */
export function getHint(level, board) {
  let b = level.boardSetup;
  for (let k = 0; k <= level.solution.length; k++) {
    if (sameBoard(b, board)) {
      return k < level.solution.length ? { status: "ok", move: level.solution[k] } : { status: "solved", move: null };
    }
    if (k < level.solution.length) b = applyMove(b, level.solution[k]);
  }
  return findHint(board, { target: level.targetPegsRemaining });
}
