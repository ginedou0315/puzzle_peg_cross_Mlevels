import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";
import { levels, worlds } from "./levelsData";
import { analyze, findHint } from "./lib/pegSolver.mjs";
import { getHint } from "./lib/hints";
import { loadProgress } from "./lib/storage";

beforeEach(() => localStorage.clear());

describe("level data", () => {
  test("1000 levels in 20 worlds with sequential ids", () => {
    expect(levels).toHaveLength(1000);
    expect(worlds).toHaveLength(20);
    levels.forEach((l, i) => expect(l.id).toBe(i + 1));
  });

  test("every stored solution is legal and reaches the target", () => {
    for (const l of levels) {
      const b = l.boardSetup.map((r) => [...r]);
      for (const { from, over, to } of l.solution) {
        expect([b[from[0]][from[1]], b[over[0]][over[1]], b[to[0]][to[1]]]).toEqual([2, 2, 1]);
        b[from[0]][from[1]] = 1; b[over[0]][over[1]] = 1; b[to[0]][to[1]] = 2;
      }
      expect(b.flat().filter((v) => v === 2).length).toBe(l.targetPegsRemaining);
    }
  });
});

describe("solver + hints", () => {
  test("solves a small cross", () => {
    expect(analyze(levels[10].boardSetup).solved).toBe(true);
  });
  test("detects an unsolvable position", () => {
    expect(findHint([[2, 1, 1, 2, 1, 1, 2]]).status).toBe("dead-end");
  });
  test("hint on a fresh level is the first stored move", () => {
    const l = levels[300];
    expect(getHint(l, l.boardSetup).move).toEqual(l.solution[0]);
  });
});

describe("progress", () => {
  test("migrates a v1 save onto the new level order", () => {
    localStorage.setItem("pegPuzzleCross_currentLevelIndex", "5"); // v1: was on the 6th original level
    const p = loadProgress();
    const completedOriginals = levels.filter((l) => p.stars[l.id]).map((l) => l.originalId).sort((a, b) => a - b);
    expect(completedOriginals).toEqual([1, 2, 3, 4, 5]);
    expect(levels[p.lastLevel].originalId).toBe(6);
    expect(p.maxUnlocked).toBeGreaterThanOrEqual(p.lastLevel);
  });
});

describe("app", () => {
  test("starts on level 1 and opens the level map", () => {
    render(<App />);
    expect(screen.getByText(/Level 1:/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Levels/ })[0]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(/Level 2, .*locked/)).toBeDisabled();
  });

  test("solving level 1 awards stars and unlocks level 2", () => {
    render(<App />);
    const cells = () => screen.getAllByRole("button").filter((b) => /Peg|Empty hole/.test(b.getAttribute("aria-label") || ""));
    // level 1 board is a 3x1 column: peg, peg, hole -> jump the top peg into the hole
    const [top, , bottom] = cells();
    fireEvent.click(top);
    fireEvent.click(bottom);
    expect(screen.getByText(/Level 1 Complete!/)).toBeInTheDocument();
    expect(screen.getByLabelText("3 of 3 stars")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("pegPuzzleCross_progress_v2")).stars[1]).toBe(3);
  });
});
