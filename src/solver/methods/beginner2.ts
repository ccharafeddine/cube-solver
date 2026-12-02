/**
 * Beginner 2x2 method: three steps a learner can follow.
 *
 *  1. First layer: the four bottom corners home, with matching sides.
 *  2. Top corners: turn the top corners until the whole top face is one colour
 *     (the "sune" algorithms plus U turns, first layer untouched).
 *  3. Swap last pieces: move the top corners to their spots with a corner-swap
 *     algorithm plus U turns, which also lines the top layer up and finishes.
 *
 * The 2x2 has no centres, so the DBL corner is the anchor (see solver2.ts) and
 * every move here is U, R or F: the cube is never rotated, and the finished
 * cube is solved exactly as it sits on screen.
 *
 * A step that is already true comes back with `done: true` and no moves, so
 * the three rows keep their places while the cube is being solved.
 */
import { solvabilityError, type Cubie } from '../../cube/cubie';
import {
  AUF, C, SUNE, cornerOk, cubieMovesToText, faces, llCO, macro, macroSearch, pieceSearch, run,
  type MethodResult, type Piece, type Step,
} from './common';

const URF = faces('URF');
const BOTTOM = [4, 5, 6, 7];

/** Corner-swap algorithms that only use U, R and F: two neighbours (T and Jb), two opposite corners (Y). */
export const CORNER_SWAPS = [
  "R U R' U' R' F R2 U' R' U' R U R' F'",
  "R U R' F' R U R' U' R' F R2 U' R'",
  "F R U' R' U' R U R' F' R U R' U' R' F R F'",
];

export const BEGINNER2_STEPS = [
  { name: 'First layer', hint: 'Fix the bottom layer: each bottom corner goes home with its sides matching.' },
  { name: 'Top corners', hint: 'Twist the top corners until the whole top face is one colour.' },
  { name: 'Swap last pieces', hint: 'Swap the top corners into their spots, then turn the top layer to finish.' },
];

export const bottomDone = (x: Cubie) => BOTTOM.every((i) => cornerOk(x, i));
export const allHome = (x: Cubie) => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => cornerOk(x, i));

/** Bottom layer, one corner at a time, each placed in the fewest turns while keeping the ones before. */
function firstLayer(c: Cubie): number[] {
  const done: Piece[] = [];
  const ms: number[] = [];
  let x = c;
  for (const k of [4, 5, 7]) {
    done.push(C(k));
    const r = pieceSearch(x, done, URF, 11);
    if (!r) throw new Error('first layer: no solution found');
    ms.push(...r);
    x = run(x, r);
  }
  return ms;
}

export function solveBeginner2(start: Cubie): MethodResult {
  const err = solvabilityError(start, false);
  if (err) return { ok: false, error: err };
  if (!cornerOk(start, 6)) return { ok: false, error: 'The 2x2 must be read with its back-left-bottom corner in place.' };
  if (allHome(start)) return { ok: true, steps: [] };
  try {
    const plan: ((x: Cubie) => number[] | null)[] = [
      firstLayer,
      (x) => macroSearch(x, (y) => bottomDone(y) && llCO(y), [...AUF, ...SUNE.map((a) => macro(a))], 7),
      (x) => macroSearch(x, allHome, [...AUF, ...CORNER_SWAPS.map((a) => macro(a))], 6),
    ];
    let x = start;
    const steps: Step[] = plan.map((solve, i) => {
      const ms = solve(x);
      if (!ms) throw new Error(`${BEGINNER2_STEPS[i].name}: no solution found`);
      x = run(x, ms);
      return { ...BEGINNER2_STEPS[i], moves: ms.length ? cubieMovesToText(ms) : '', done: !ms.length };
    });
    if (!allHome(x)) throw new Error('2x2 method did not finish the cube');
    return { ok: true, steps };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}