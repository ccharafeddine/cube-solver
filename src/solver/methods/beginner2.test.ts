import { describe, it, expect } from 'vitest';
import { applyCubieMove, solvedCubie, type Cubie } from '../../cube/cubie';
import { solveBeginner2, allHome, bottomDone, CORNER_SWAPS, BEGINNER2_STEPS } from './beginner2';
import { run, toCubieMoves, llCO, cornerOk } from './common';
import { analyze } from '../analyze';
import { cubie2 } from '../solver2';
import { applyMoves, solved } from '../../cube/facelets';
import { parseMoves } from '../../cube/notation';
import type { AnalyzeResponse } from '../protocol';

// A 2x2 is solved with U, R and F only (the DBL corner stays put): moves 0-2, 3-5, 6-8.
const URF = [0, 1, 2, 3, 4, 5, 6, 7, 8];
let seed = 99;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const scramble = (len = 25): Cubie => {
  let c = solvedCubie();
  for (let k = 0; k < len; k++) c = applyCubieMove(c, URF[Math.floor(rnd() * URF.length)]);
  return c;
};
const play = (c: Cubie, text: string) => run(c, toCubieMoves(text));

/** Apply the steps in order, checking each step reaches its own goal and keeps the earlier ones. */
function checkSteps(c: Cubie) {
  const r = solveBeginner2(c);
  if (!r.ok) throw new Error(r.error);
  if (allHome(c)) {
    expect(r.steps).toEqual([]);
    return [];
  }
  expect(r.steps.map((s) => s.name)).toEqual(BEGINNER2_STEPS.map((s) => s.name));
  const goals = [bottomDone, (x: Cubie) => bottomDone(x) && llCO(x), allHome];
  let x = c;
  r.steps.forEach((s, i) => {
    // Already-done steps carry no moves, and only those.
    expect(s.done === true).toBe(s.moves === '');
    expect(s.hint).toBeTruthy();
    if (s.moves) x = play(x, s.moves);
    expect(goals[i](x)).toBe(true);
  });
  expect(allHome(x)).toBe(true);
  return r.steps;
}

describe('beginner 2x2 method', () => {
  it('returns no steps for a solved cube', () => {
    const r = solveBeginner2(solvedCubie());
    expect(r).toEqual({ ok: true, steps: [] });
  });

  it('solves 150 random scrambles, each step reaching its subgoal', () => {
    for (let i = 0; i < 150; i++) checkSteps(scramble());
  });

  it('first layer done: step 1 is already done and the rest finish the cube', () => {
    let seen = 0;
    for (let i = 0; i < 60; i++) {
      // Scramble only the top layer around a finished bottom: U turns plus a sune or a corner swap.
      let c = solvedCubie();
      const algs = ["R U R' U R U2 R'", "R U2 R' U' R U' R'", ...CORNER_SWAPS];
      for (let k = 0; k < 1 + (i % 3); k++) c = play(play(c, ['U', 'U2', "U'"][Math.floor(rnd() * 3)]), algs[Math.floor(rnd() * algs.length)]);
      expect(bottomDone(c)).toBe(true);
      if (allHome(c)) continue;
      const steps = checkSteps(c)!;
      expect(steps[0]).toMatchObject({ done: true, moves: '' });
      seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('top face already one colour: steps 1 and 2 are done, step 3 does the swaps', () => {
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      let c = solvedCubie();
      for (let k = 0; k < 1 + (i % 3); k++) c = play(play(c, ['U', 'U2', "U'"][Math.floor(rnd() * 3)]), CORNER_SWAPS[Math.floor(rnd() * CORNER_SWAPS.length)]);
      expect(llCO(c) && bottomDone(c)).toBe(true);
      if (allHome(c)) continue;
      const steps = checkSteps(c)!;
      expect(steps.map((s) => !!s.done)).toEqual([true, true, false]);
      seen++;
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('only a turn of the top layer away: finishes in the last step alone', () => {
    const steps = checkSteps(play(solvedCubie(), 'U'))!;
    expect(steps.map((s) => !!s.done)).toEqual([true, true, false]);
    expect(steps[2].moves).toBe("U'");
  });

  it('every top-layer case (all 24 orders x 27 twists) is solved with steps 2 and 3 only', () => {
    const perms: number[][] = [];
    const permute = (a: number[], rest: number[]) => (rest.length ? rest.forEach((r, i) => permute([...a, r], rest.filter((_, j) => j !== i))) : perms.push(a));
    permute([], [0, 1, 2, 3]);
    let count = 0, maxMoves = 0;
    for (const p of perms) {
      for (let t = 0; t < 27; t++) {
        const c = solvedCubie();
        const tw = [t % 3, Math.floor(t / 3) % 3, Math.floor(t / 9) % 3];
        tw.push((3 - (tw[0] + tw[1] + tw[2]) % 3) % 3);
        p.forEach((piece, pos) => { c.cp[pos] = piece; c.co[pos] = tw[pos]; });
        const steps = checkSteps(c);
        count++;
        if (steps.length) expect(steps[0].done).toBe(true);
        maxMoves = Math.max(maxMoves, steps.reduce((a, s) => a + (s.moves ? s.moves.split(' ').length : 0), 0));
      }
    }
    expect(count).toBe(648);
    expect(maxMoves).toBeLessThan(80);
  });

  it('algorithms keep the first layer; swaps keep the top face colour', () => {
    for (const a of CORNER_SWAPS) {
      const c = play(solvedCubie(), a);
      expect(bottomDone(c)).toBe(true);
      expect(llCO(c)).toBe(true);
      expect(allHome(c)).toBe(false);
    }
  });

  it('rejects a twisted corner and a cube without its anchor corner', () => {
    const twisted = { ...solvedCubie(), co: [1, 0, 0, 0, 0, 0, 0, 0] };
    expect(solveBeginner2(twisted).ok).toBe(false);
    const moved = play(solvedCubie(), 'D');
    expect(cornerOk(moved, 6)).toBe(false);
    expect(solveBeginner2(moved).ok).toBe(false);
  });

  it('is fast: 150 solves in well under a second each', () => {
    const t0 = performance.now();
    for (let i = 0; i < 150; i++) solveBeginner2(scramble());
    const per = (performance.now() - t0) / 150;
    expect(per).toBeLessThan(250);
  });
});

describe('analyze on a 2x2 sends the beginner steps', () => {
  const run2 = (state: number[]) => {
    const out: AnalyzeResponse[] = [];
    analyze({ id: 1, n: 2, state, mode: 'fast', timeMs: 1500, method: 'lbl' }, (r) => out.push(r));
    return out[out.length - 1];
  };

  it('solved: no steps', () => {
    const r = run2(Array.from(solved(2)));
    expect(r.kind === 'result' && r.method).toEqual([]);
  });

  it('a scramble: three named steps that solve the stickers', () => {
    const s0 = applyMoves(solved(2), 2, parseMoves("R U F' R U2 F U' R'"));
    const r = run2(Array.from(s0));
    if (r.kind !== 'result') throw new Error('invalid');
    expect(r.method).toHaveLength(3);
    const all = r.method!.map((m) => m.moves).filter(Boolean).join(' ');
    const end = applyMoves(s0, 2, parseMoves(all));
    expect(Array.from(end)).toEqual(Array.from(solved(2)));
  });

  it('a cube held in another orientation, and painted by hand, is solved in place', () => {
    const s0 = applyMoves(solved(2), 2, parseMoves("x y2 R U' F R U2"));
    const parsed = cubie2(s0);
    expect(parsed.ok).toBe(true);
    const r = run2(Array.from(s0));
    if (r.kind !== 'result') throw new Error('invalid');
    const all = r.method!.map((m) => m.moves).filter(Boolean).join(' ');
    const end = applyMoves(s0, 2, parseMoves(all));
    // Every face is one colour again (not necessarily the colour a 3x3 would show).
    for (let f = 0; f < 6; f++) expect(new Set(Array.from(end.slice(f * 4, f * 4 + 4))).size).toBe(1);
  });

  it('an invalid 2x2 gives no steps', () => {
    const s = Array.from(solved(2));
    [s[0], s[4]] = [s[4], s[0]];
    expect(run2(s).kind).toBe('invalid');
  });

});