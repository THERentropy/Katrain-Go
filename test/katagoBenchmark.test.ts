import { describe, expect, it } from 'vitest';
import { resolveKataGoBenchmarkModelUrl, summarizeKataGoBenchmark } from '../src/engine/katago/benchmark';

describe('KataGo benchmark helpers', () => {
  it('summarizes average, nearest-rank percentiles, and throughput', () => {
    const result = summarizeKataGoBenchmark([10, 20, 30, 40, 50, 60, 70, 80]);

    expect(result).toEqual({
      runs: 8,
      averageMs: 45,
      p50Ms: 40,
      p95Ms: 80,
      positionsPerSecond: 1000 / 45,
    });
  });

  it('rejects empty or invalid samples', () => {
    expect(() => summarizeKataGoBenchmark([])).toThrow(/at least one sample/i);
    expect(() => summarizeKataGoBenchmark([10, Number.NaN])).toThrow(/finite/i);
    expect(() => summarizeKataGoBenchmark([-1])).toThrow(/non-negative/i);
  });

  it('leaves absolute model URLs unchanged during server rendering', () => {
    expect(resolveKataGoBenchmarkModelUrl(' https://example.com/model.bin.gz ')).toBe(
      'https://example.com/model.bin.gz'
    );
    expect(resolveKataGoBenchmarkModelUrl('models/model.bin.gz')).toBe('models/model.bin.gz');
  });
});
