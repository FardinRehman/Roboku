// Roboku puzzle engine — pure TypeScript, no React Native imports.
// Rules: the board is split into n coloured zones. Place exactly one robot
// in every row, every column and every zone, and no two robots may touch —
// not even diagonally (their signals jam).
//
// Generator strategy:
//   1. Pick a random valid robot placement (the intended solution).
//   2. Grow connected zones outward from each robot cell.
//   3. Repair loop: while an alternate solution exists, recolour one cell
//      of that alternate solution into a neighbouring zone. This breaks the
//      alternate solution, keeps every zone connected, and never touches the
//      intended solution's cells — so the intended solution stays valid.
//      The loop ends only when a solver proves no alternate solution exists,
//      i.e. the puzzle has a UNIQUE solution.
//   4. Quality pass: several candidate boards are generated and the one most
//      solvable by basic human logic rules (singles + confinement) wins.

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Puzzle {
  size: number;
  /** zones[row][col] = zone id 0..size-1 */
  zones: number[][];
  /** solution[row] = column of the robot in that row */
  solution: number[];
  difficulty: Difficulty;
  seed: number;
  /** fraction of robots basic logic rules can place unaided, 0..1 */
  logicScore: number;
}

export const DIFFICULTY_SIZE: Record<Difficulty, number> = {
  easy: 6,
  medium: 8,
  hard: 9,
};

// Medium alternates 7x7 / 8x8 for variety.
export function sizeForDifficulty(d: Difficulty, seed: number): number {
  if (d === 'medium') return seed % 2 === 0 ? 7 : 8;
  return DIFFICULTY_SIZE[d];
}

// ---------- seeded RNG (mulberry32) ----------
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], r: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// ---------- solver (bitmask, most-constrained-row first) ----------
interface SolverState {
  n: number;
  zones: number[][];
  placed: number[]; // row -> col or -1
  colMask: number;
  zoneMask: number;
}

/** Candidate columns for a row given current placements. */
function rowCandidates(s: SolverState, row: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < s.n; c++) {
    if (s.colMask & (1 << c)) continue;
    if (s.zoneMask & (1 << s.zones[row][c])) continue;
    // no touching: neighbours in adjacent rows
    if (row > 0 && s.placed[row - 1] >= 0 && Math.abs(s.placed[row - 1] - c) <= 1) continue;
    if (row < s.n - 1 && s.placed[row + 1] >= 0 && Math.abs(s.placed[row + 1] - c) <= 1) continue;
    out.push(c);
  }
  return out;
}

/**
 * Find up to `cap` solutions. If `exclude` is given, that exact solution is
 * skipped (used by the generator to hunt for alternate solutions).
 */
export function findSolutions(
  n: number,
  zones: number[][],
  cap = 2,
  exclude?: number[],
): number[][] {
  const s: SolverState = {
    n,
    zones,
    placed: new Array(n).fill(-1),
    colMask: 0,
    zoneMask: 0,
  };
  const results: number[][] = [];

  function bt(filled: number): void {
    if (results.length >= cap) return;
    if (filled === n) {
      if (!exclude || s.placed.some((c, i) => c !== exclude[i])) {
        results.push([...s.placed]);
      }
      return;
    }
    // pick unfilled row with fewest candidates (MRV)
    let bestRow = -1;
    let bestCands: number[] | null = null;
    for (let row = 0; row < n; row++) {
      if (s.placed[row] >= 0) continue;
      const cands = rowCandidates(s, row);
      if (cands.length === 0) return; // dead end
      if (!bestCands || cands.length < bestCands.length) {
        bestRow = row;
        bestCands = cands;
        if (cands.length === 1) break;
      }
    }
    const row = bestRow;
    for (const c of bestCands as number[]) {
      s.placed[row] = c;
      s.colMask |= 1 << c;
      s.zoneMask |= 1 << zones[row][c];
      bt(filled + 1);
      s.colMask &= ~(1 << c);
      s.zoneMask &= ~(1 << zones[row][c]);
      s.placed[row] = -1;
      if (results.length >= cap) return;
    }
  }

  bt(0);
  return results;
}

export function countSolutions(n: number, zones: number[][], cap = 2): number {
  return findSolutions(n, zones, cap).length;
}

/** Validate a full placement against every rule. */
export function isValidSolution(n: number, zones: number[][], sol: number[]): boolean {
  if (sol.length !== n) return false;
  const cols = new Set<number>();
  const zs = new Set<number>();
  for (let row = 0; row < n; row++) {
    const c = sol[row];
    if (c < 0 || c >= n || cols.has(c) || zs.has(zones[row][c])) return false;
    if (row > 0 && Math.abs(sol[row - 1] - c) <= 1) return false;
    cols.add(c);
    zs.add(zones[row][c]);
  }
  return true;
}

/** Is a zone orthogonally connected? Optionally ignoring one cell. */
export function zoneConnected(
  n: number,
  zones: number[][],
  zone: number,
  exclude?: readonly [number, number],
): boolean {
  let total = 0;
  let start: [number, number] | null = null;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (zones[i][j] === zone && !(exclude && exclude[0] === i && exclude[1] === j)) {
        total++;
        if (!start) start = [i, j];
      }
  if (!start) return false;
  const seen = new Set<string>([start.join(',')]);
  const stack: Array<[number, number]> = [start];
  while (stack.length) {
    const [i, j] = stack.pop() as [number, number];
    for (const [di, dj] of DIRS) {
      const ni = i + di;
      const nj = j + dj;
      const k = ni + ',' + nj;
      if (
        ni >= 0 && ni < n && nj >= 0 && nj < n &&
        zones[ni][nj] === zone &&
        !(exclude && exclude[0] === ni && exclude[1] === nj) &&
        !seen.has(k)
      ) {
        seen.add(k);
        stack.push([ni, nj]);
      }
    }
  }
  return seen.size === total;
}

// ---------- basic human-logic solver (for quality scoring + hints) ----------
export interface LogicResult {
  /** robots the logic rules managed to place, row -> col or -1 */
  placed: number[];
  placedCount: number;
  solved: boolean;
}

/**
 * Solve with textbook rules only: singles (a row/column/zone with one
 * candidate left) and confinement (a zone's candidates trapped in one
 * row/column clears the rest of that line, and vice versa).
 * `blocked` cells (player X marks / wrong guesses) start eliminated.
 */
export function logicSolve(
  n: number,
  zones: number[][],
  initialPlaced?: number[],
  blocked?: boolean[][],
): LogicResult {
  const cand: boolean[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => !(blocked && blocked[i][j])),
  );
  const placed: number[] = initialPlaced ? [...initialPlaced] : new Array(n).fill(-1);

  const eliminate = (i: number, j: number): boolean => {
    if (placed[i] === j) return false;
    if (cand[i][j]) {
      cand[i][j] = false;
      return true;
    }
    return false;
  };

  const applyPlacement = (i: number, j: number) => {
    placed[i] = j;
    for (let k = 0; k < n; k++) {
      eliminate(i, k);
      eliminate(k, j);
    }
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) if (zones[a][b] === zones[i][j]) eliminate(a, b);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const a = i + di;
        const b = j + dj;
        if (a >= 0 && a < n && b >= 0 && b < n) eliminate(a, b);
      }
    cand[i][j] = true;
  };

  for (let i = 0; i < n; i++) if (placed[i] >= 0) applyPlacement(i, placed[i]);

  let progress = true;
  let rounds = 0;
  while (progress && rounds++ < 300) {
    progress = false;
    if (placed.every((c) => c >= 0)) break;

    const trySingle = (cells: Array<[number, number]>): boolean => {
      const open = cells.filter(([i, j]) => cand[i][j] && placed[i] === -1);
      if (open.length === 1) {
        applyPlacement(open[0][0], open[0][1]);
        return true;
      }
      return false;
    };

    for (let i = 0; i < n; i++)
      if (placed[i] === -1)
        progress = trySingle(Array.from({ length: n }, (_, j) => [i, j] as [number, number])) || progress;
    for (let j = 0; j < n; j++)
      if (!placed.includes(j))
        progress = trySingle(Array.from({ length: n }, (_, i) => [i, j] as [number, number])) || progress;
    for (let g = 0; g < n; g++) {
      const cells: Array<[number, number]> = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) if (zones[i][j] === g) cells.push([i, j]);
      if (!cells.some(([i, j]) => placed[i] === j)) progress = trySingle(cells) || progress;
    }
    if (progress) continue;

    // confinement: zone candidates trapped in one row/column
    for (let g = 0; g < n; g++) {
      const cells: Array<[number, number]> = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (zones[i][j] === g && cand[i][j] && placed[i] === -1) cells.push([i, j]);
      if (!cells.length) continue;
      const rows = new Set(cells.map((c) => c[0]));
      const cols = new Set(cells.map((c) => c[1]));
      if (rows.size === 1) {
        const i = [...rows][0];
        for (let j = 0; j < n; j++)
          if (zones[i][j] !== g && placed[i] === -1) progress = eliminate(i, j) || progress;
      }
      if (cols.size === 1) {
        const j = [...cols][0];
        for (let i = 0; i < n; i++)
          if (zones[i][j] !== g && placed[i] === -1) progress = eliminate(i, j) || progress;
      }
    }
    // confinement: row/column candidates trapped in one zone
    for (let i = 0; i < n; i++) {
      if (placed[i] !== -1) continue;
      const cells = Array.from({ length: n }, (_, j) => j).filter((j) => cand[i][j]);
      const regs = new Set(cells.map((j) => zones[i][j]));
      if (cells.length && regs.size === 1) {
        const g = [...regs][0];
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++)
            if (zones[a][b] === g && a !== i && placed[a] === -1)
              progress = eliminate(a, b) || progress;
      }
    }
    for (let j = 0; j < n; j++) {
      if (placed.includes(j)) continue;
      const cells = Array.from({ length: n }, (_, i) => i).filter(
        (i) => cand[i][j] && placed[i] === -1,
      );
      const regs = new Set(cells.map((i) => zones[i][j]));
      if (cells.length && regs.size === 1) {
        const g = [...regs][0];
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++)
            if (zones[a][b] === g && b !== j && placed[a] === -1)
              progress = eliminate(a, b) || progress;
      }
    }
  }

  const placedCount = placed.filter((c) => c >= 0).length;
  return { placed, placedCount, solved: placedCount === n };
}

// ---------- generator ----------
function randomSolution(n: number, r: () => number): number[] | null {
  const sol = new Array(n).fill(-1);
  const used = new Set<number>();
  const bt = (row: number): boolean => {
    if (row === n) return true;
    for (const c of shuffle(Array.from({ length: n }, (_, i) => i), r)) {
      if (used.has(c)) continue;
      if (row > 0 && Math.abs(sol[row - 1] - c) <= 1) continue;
      sol[row] = c;
      used.add(c);
      if (bt(row + 1)) return true;
      used.delete(c);
      sol[row] = -1;
    }
    return false;
  };
  return bt(0) ? sol : null;
}

function growZones(n: number, solution: number[], r: () => number): number[][] {
  const zones: number[][] = Array.from({ length: n }, () => new Array(n).fill(-1));
  solution.forEach((c, row) => {
    zones[row][c] = row;
  });
  const sizes = new Array(n).fill(1);
  let remaining = n * n - n;
  while (remaining > 0) {
    const perZone: Array<Array<[number, number]>> = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (zones[i][j] === -1) {
          const neigh = new Set<number>();
          for (const [di, dj] of DIRS) {
            const ni = i + di;
            const nj = j + dj;
            if (ni >= 0 && ni < n && nj >= 0 && nj < n && zones[ni][nj] !== -1)
              neigh.add(zones[ni][nj]);
          }
          neigh.forEach((g) => perZone[g].push([i, j]));
        }
    const active = Array.from({ length: n }, (_, g) => g).filter((g) => perZone[g].length);
    // smaller zones grow faster -> reasonably balanced zone sizes
    const weights = active.map((g) => 1 / Math.pow(sizes[g], 0.6));
    let x = r() * weights.reduce((a, b) => a + b, 0);
    let pick = active[0];
    for (let k = 0; k < active.length; k++) {
      x -= weights[k];
      if (x <= 0) {
        pick = active[k];
        break;
      }
    }
    const cells = perZone[pick];
    const [i, j] = cells[Math.floor(r() * cells.length)];
    zones[i][j] = pick;
    sizes[pick]++;
    remaining--;
  }
  return zones;
}

/** One generation attempt. Returns null if the repair loop gets stuck. */
function generateOnce(n: number, r: () => number): { zones: number[][]; solution: number[] } | null {
  const solution = randomSolution(n, r);
  if (!solution) return null;
  const zones = growZones(n, solution, r);

  for (let step = 0; step < 400; step++) {
    const alt = findSolutions(n, zones, 1, solution)[0];
    if (!alt) return { zones, solution }; // proven unique

    const rows = shuffle(
      Array.from({ length: n }, (_, i) => i).filter((i) => alt[i] !== solution[i]),
      r,
    );
    let moved = false;
    for (const row of rows) {
      const c = alt[row];
      const g = zones[row][c];
      const neigh = new Set<number>();
      for (const [di, dj] of DIRS) {
        const ni = row + di;
        const nj = c + dj;
        if (ni >= 0 && ni < n && nj >= 0 && nj < n && zones[ni][nj] !== g)
          neigh.add(zones[ni][nj]);
      }
      for (const h of shuffle([...neigh], r)) {
        // Recolouring this cell into zone h makes the alternate solution use
        // zone h twice (invalid), while the intended solution is untouched.
        // Keep zone g connected; zone h stays connected via the neighbour.
        if (zoneConnected(n, zones, g, [row, c])) {
          zones[row][c] = h;
          moved = true;
          break;
        }
      }
      if (moved) break;
    }
    if (!moved) return null;
  }
  return null;
}

export interface GenerateOptions {
  /** wall-clock budget for hunting a logic-friendly board */
  budgetMs?: number;
}

/**
 * Generate a fresh puzzle with a solver-proven unique solution.
 * Keeps trying candidates within the budget and returns the most
 * logic-solvable one (early-exits on a fully logic-solvable board).
 */
export function generatePuzzle(
  difficulty: Difficulty,
  seed: number,
  options: GenerateOptions = {},
): Puzzle {
  const n = sizeForDifficulty(difficulty, seed);
  const budgetMs = options.budgetMs ?? (n <= 6 ? 400 : n <= 8 ? 900 : 1600);
  const r = makeRng(seed);
  const start = Date.now();
  let best: Puzzle | null = null;

  // Always produce at least one board, whatever the budget.
  for (let attempt = 0; ; attempt++) {
    const res = generateOnce(n, r);
    if (res) {
      const logic = logicSolve(n, res.zones);
      const puzzle: Puzzle = {
        size: n,
        zones: res.zones,
        solution: res.solution,
        difficulty,
        seed,
        logicScore: logic.placedCount / n,
      };
      if (!best || puzzle.logicScore > best.logicScore) best = puzzle;
      if (logic.solved) break;
    }
    if (best && Date.now() - start >= budgetMs) break;
    if (attempt > 500) break; // safety net; practically unreachable
  }

  if (!best) throw new Error('Roboku: puzzle generation failed');
  return best;
}

// ---------- hints ----------
export interface Hint {
  row: number;
  col: number;
  message: string;
}

/**
 * Explainable hint from the player's current board.
 * `placed` = robots the player has put down (row -> col or -1),
 * `marks` = cells the player crossed out.
 * Prefers a textbook single; otherwise points at the most constrained
 * remaining robot and explains why the other spots fail.
 */
export function findHint(
  puzzle: Puzzle,
  placed: number[],
  marks: boolean[][],
): Hint | null {
  const { size: n, zones, solution } = puzzle;

  // candidate cells per zone, respecting placed robots and X marks
  const eliminated = (i: number, j: number): boolean => {
    if (marks[i][j]) return true;
    for (let row = 0; row < n; row++) {
      const c = placed[row];
      if (c < 0) continue;
      if (row === i || c === j || zones[row][c] === zones[i][j]) return true;
      if (Math.abs(row - i) <= 1 && Math.abs(c - j) <= 1) return true;
    }
    return false;
  };

  // 1) a zone / row / column with exactly one candidate left
  for (let g = 0; g < n; g++) {
    const cells: Array<[number, number]> = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (zones[i][j] === g && placed[i] === -1 && !eliminated(i, j)) cells.push([i, j]);
    if (cells.length === 1) {
      const [i, j] = cells[0];
      return {
        row: i,
        col: j,
        message:
          'Only one cell is left in this zone that does not clash with your robots — the robot must go here.',
      };
    }
  }
  for (let i = 0; i < n; i++) {
    if (placed[i] !== -1) continue;
    const cells = Array.from({ length: n }, (_, j) => j).filter((j) => !eliminated(i, j));
    if (cells.length === 1) {
      return {
        row: i,
        col: cells[0],
        message: `Row ${i + 1} has only one cell left that works — place the robot here.`,
      };
    }
  }
  for (let j = 0; j < n; j++) {
    if (placed.includes(j)) continue;
    const cells = Array.from({ length: n }, (_, i) => i).filter(
      (i) => placed[i] === -1 && !eliminated(i, j),
    );
    if (cells.length === 1) {
      return {
        row: cells[0],
        col: j,
        message: `Column ${j + 1} has only one cell left that works — place the robot here.`,
      };
    }
  }

  // 2) otherwise reveal the robot in the most constrained zone
  let bestRow = -1;
  let bestCount = Infinity;
  for (let row = 0; row < n; row++) {
    if (placed[row] !== -1) continue;
    const g = zones[row][solution[row]];
    let count = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (zones[i][j] === g && placed[i] === -1 && !eliminated(i, j)) count++;
    if (count < bestCount) {
      bestCount = count;
      bestRow = row;
    }
  }
  if (bestRow === -1) return null;
  return {
    row: bestRow,
    col: solution[bestRow],
    message:
      'Tricky one. In this zone, every other spot would jam a signal or leave another zone with nowhere to go — this cell is the only one that keeps the whole board solvable.',
  };
}
