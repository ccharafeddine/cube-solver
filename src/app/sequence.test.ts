import { describe, expect, it } from 'vitest';
import { analyzeAfterSequence, playPaced } from './pace';

describe('analysis after a sequence stops', () => {
  it('analyses when the sequence finished or nothing else took over', () => {
    expect(analyzeAfterSequence(true, true, false)).toBe(true);
    expect(analyzeAfterSequence(false, true, false)).toBe(true);
  });

  it('leaves the analysis to whatever took over (a new sequence, undo, a reset)', () => {
    expect(analyzeAfterSequence(false, false, false)).toBe(false);
  });

  it('analyses the cube as it stands when Esc stopped the sequence part-way', () => {
    expect(analyzeAfterSequence(false, false, true)).toBe(true);
  });

  it('Esc during playback stops the remaining turns', async () => {
    const played: string[] = [];
    let run = 1;
    const escape = () => { run++; };
    const finished = await playPaced(['R', 'U', 'F', 'D'], {
      play: (m) => { played.push(m); if (played.length === 2) escape(); },
      idle: async () => {},
      gapMs: () => 0,
      cancelled: () => run !== 1,
      sleep: async () => {},
    });
    expect(finished).toBe(false);
    expect(played).toEqual(['R', 'U']);
    expect(analyzeAfterSequence(finished, run === 1, true)).toBe(true);
  });
});
