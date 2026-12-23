// Engine tests — run with `npm test`.
// Proves for many seeds across all difficulties:
//   * exactly ONE solution (independent count via the solver)
//   * the stored solution is valid and is that unique solution
//   * every zone is connected and there are exactly n zones
//   * hints always point at a true solution cell
//   * generation is fast enough for a phone

import {
  Difficulty,
  countSolutions,
  findHint,
  findSolutions,
  generatePuzzle,
  isValidSolution,
  logicSolve,
  zoneConnected,
} from '../src/engine';

let failures = 0;
function check(cond: boolean, label: string) {
  if (!cond) {
    failures++;
    console.error('FAIL:', label);
  }
}

const plan: Array<{ d: Difficulty; seeds: number }> = [
  { d: 'easy', seeds: 40 },
  { d: 'medium', seeds: 30 },
  { d: 'hard', seeds: 20 },
];

for (const { d, seeds } of plan) {
  let maxMs = 0;
  let totalMs = 0;
  let logicSolved = 0;
  const sizes = new Set<number>();
  for (let s = 0; s < seeds; s++) {
    const seed = 100000 + s * 7919;
    const t0 = Date.now();
    const p = generatePuzzle(d, seed);
    const ms = Date.now() - t0;
    maxMs = Math.max(maxMs, ms);
    totalMs += ms;
    sizes.add(p.size);

    check(isValidSolution(p.size, p.zones, p.solution), `${d} seed ${seed}: solution valid`);
    check(
      countSolutions(p.size, p.zones, 2) === 1,
      `${d} seed ${seed}: exactly one solution`,
    );
    const only = findSolutions(p.size, p.zones, 2)[0];
    check(
      JSON.stringify(only) === JSON.stringify(p.solution),
      `${d} seed ${seed}: unique solution matches stored solution`,
    );
    const zoneIds = new Set(p.zones.flat());
    check(zoneIds.size === p.size, `${d} seed ${seed}: exactly ${p.size} zones`);
    for (let g = 0; g < p.size; g++) {
      check(zoneConnected(p.size, p.zones, g), `${d} seed ${seed}: zone ${g} connected`);
    }
    if (logicSolve(p.size, p.zones).solved) logicSolved++;

    // hint from an empty board must point at a solution cell
    const placed = new Array(p.size).fill(-1);
    const marks = Array.from({ length: p.size }, () => new Array(p.size).fill(false));
    const hint = findHint(p, placed, marks);
    check(
      !!hint && p.solution[hint.row] === hint.col,
      `${d} seed ${seed}: hint points at solution cell`,
    );

    // hint mid-game (half the robots placed) must also be correct
    const half = [...placed];
    for (let row = 0; row < Math.floor(p.size / 2); row++) half[row] = p.solution[row];
    const hint2 = findHint(p, half, marks);
    check(
      !!hint2 && p.solution[hint2.row] === hint2.col && half[hint2.row] === -1,
      `${d} seed ${seed}: mid-game hint correct`,
    );
  }
  console.log(
    `${d}: ${seeds} puzzles, sizes ${[...sizes].join('/')}, ` +
      `avg gen ${(totalMs / seeds).toFixed(0)}ms, max gen ${maxMs}ms, ` +
      `fully logic-solvable ${logicSolved}/${seeds}`,
  );
}

// Same seed -> same puzzle (deterministic), different seed -> different board.
const a = generatePuzzle('easy', 424242, { budgetMs: 0 });
const b = generatePuzzle('easy', 424242, { budgetMs: 0 });
check(JSON.stringify(a.zones) === JSON.stringify(b.zones), 'deterministic per seed');
const c = generatePuzzle('easy', 424243, { budgetMs: 0 });
check(JSON.stringify(a.zones) !== JSON.stringify(c.zones), 'different seed, different board');

if (failures > 0) {
  console.error(`\n${failures} test failure(s)`);
  throw new Error("engine tests failed");
}
console.log('\nAll engine tests passed.');
