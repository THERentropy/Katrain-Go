import { describe, expect, it } from 'vitest';
import {
  getPolicyHeatmapMetricLabel,
  getTopMoveMetricLabel,
  nextPolicyHeatmapMetric,
  nextTopMoveMetric,
  POLICY_HEATMAP_METRIC_OPTIONS,
  TOP_MOVE_METRIC_OPTIONS,
} from '../src/utils/topMoveMetric';

describe('top move metric helpers', () => {
  it('cycles through every supported hint metric', () => {
    const visited = new Set<string>();
    let current = TOP_MOVE_METRIC_OPTIONS[0]!.value;

    for (let i = 0; i < TOP_MOVE_METRIC_OPTIONS.length; i += 1) {
      visited.add(current);
      current = nextTopMoveMetric(current);
    }

    expect([...visited]).toEqual(TOP_MOVE_METRIC_OPTIONS.map((option) => option.value));
    expect(current).toBe(TOP_MOVE_METRIC_OPTIONS[0]!.value);
  });

  it('provides compact labels for the analysis command bar', () => {
    expect(getTopMoveMetricLabel('top_move_delta_score', 'short')).toBe('变化');
    expect(getTopMoveMetricLabel('top_move_delta_winrate', 'short')).toBe('胜率变化');
    expect(getTopMoveMetricLabel('top_move_nothing', 'short')).toBe('关闭');
  });

  it('cycles through every supported policy heatmap metric', () => {
    const visited = new Set<string>();
    let current = POLICY_HEATMAP_METRIC_OPTIONS[0]!.value;

    for (let i = 0; i < POLICY_HEATMAP_METRIC_OPTIONS.length; i += 1) {
      visited.add(current);
      current = nextPolicyHeatmapMetric(current);
    }

    expect([...visited]).toEqual(POLICY_HEATMAP_METRIC_OPTIONS.map((option) => option.value));
    expect(current).toBe(POLICY_HEATMAP_METRIC_OPTIONS[0]!.value);
  });

  it('provides compact labels for the policy heatmap metric control', () => {
    expect(getPolicyHeatmapMetricLabel('policy', 'short')).toBe('概率');
    expect(getPolicyHeatmapMetricLabel('delta_score', 'short')).toBe('目差');
    expect(getPolicyHeatmapMetricLabel('delta_winrate', 'short')).toBe('胜率');
  });
});
