export const KATAGO_BENCHMARK_RUNS = 8;

export interface KataGoBenchmarkSummary {
  runs: number;
  averageMs: number;
  p50Ms: number;
  p95Ms: number;
  positionsPerSecond: number;
}

const nearestRankPercentile = (sortedSamples: number[], percentile: number): number => {
  const index = Math.max(0, Math.ceil(percentile * sortedSamples.length) - 1);
  return sortedSamples[index]!;
};

export const summarizeKataGoBenchmark = (samplesMs: number[]): KataGoBenchmarkSummary => {
  if (samplesMs.length === 0) {
    throw new Error('KataGo benchmark requires at least one sample.');
  }
  if (samplesMs.some((sample) => !Number.isFinite(sample) || sample < 0)) {
    throw new Error('KataGo benchmark samples must be finite, non-negative durations.');
  }

  const sortedSamples = [...samplesMs].sort((a, b) => a - b);
  const averageMs = samplesMs.reduce((total, sample) => total + sample, 0) / samplesMs.length;

  return {
    runs: samplesMs.length,
    averageMs,
    p50Ms: nearestRankPercentile(sortedSamples, 0.5),
    p95Ms: nearestRankPercentile(sortedSamples, 0.95),
    positionsPerSecond: averageMs === 0 ? Number.POSITIVE_INFINITY : 1000 / averageMs,
  };
};

export const resolveKataGoBenchmarkModelUrl = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (/^(blob:|data:|https?:|file:)/i.test(trimmed) || trimmed.startsWith('//')) return trimmed;
  if (typeof window === 'undefined') return trimmed;
  return new URL(trimmed, trimmed.startsWith('/') ? window.location.origin : window.location.href).toString();
};
