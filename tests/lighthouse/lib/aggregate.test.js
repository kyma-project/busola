import { describe, it, expect } from 'vitest';
import { summarizeSamples } from './aggregate.js';

describe('summarizeSamples', () => {
  const s = (fcp, lcp, tbt, cls, speedIndex, performanceScore) => ({
    fcp,
    lcp,
    tbt,
    cls,
    speedIndex,
    performanceScore,
  });

  it('computes the per-metric median across samples', () => {
    expect(
      summarizeSamples([
        s(100, 200, 10, 0.01, 1500, 90),
        s(300, 400, 30, 0.03, 2500, 70),
        s(200, 300, 20, 0.02, 2000, 80),
      ]),
    ).toEqual(s(200, 300, 20, 0.02, 2000, 80));
  });

  it('throws on an empty sample set', () => {
    expect(() => summarizeSamples([])).toThrow();
  });

  it('throws when a sample is missing a metric', () => {
    expect(() =>
      summarizeSamples([{ fcp: 1, lcp: 2, tbt: 3, cls: 0.1 }]),
    ).toThrow();
    expect(() =>
      summarizeSamples([
        { fcp: 1, lcp: 2, tbt: 3, cls: 0.1, performanceScore: 90 },
      ]),
    ).toThrow('sample is missing required metric: speedIndex');
  });
});
