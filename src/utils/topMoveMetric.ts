import type { GameSettings } from '../types';
import i18n from '../i18n';

export type TopMoveMetric = GameSettings['trainerTopMovesShow'];
export type PolicyHeatmapMetric = GameSettings['analysisPolicyMetric'];

export const TOP_MOVE_METRIC_OPTIONS: Array<{ value: TopMoveMetric; label: string; shortLabel: string }> = [
  { value: 'top_move_delta_score', label: i18n.t('analysis.deltaScore'), shortLabel: i18n.t('common.branch') },
  { value: 'top_move_visits', label: i18n.t('common.visits'), shortLabel: i18n.t('common.visits') },
  { value: 'top_move_score', label: i18n.t('common.score'), shortLabel: i18n.t('common.score') },
  { value: 'top_move_winrate', label: i18n.t('common.winRate'), shortLabel: i18n.t('common.winRate') },
  { value: 'top_move_delta_winrate', label: i18n.t('common.deltaWin'), shortLabel: i18n.t('common.deltaWin') },
  { value: 'top_move_nothing', label: i18n.t('common.nothing'), shortLabel: i18n.t('common.close') },
];

export const TOP_MOVE_METRIC_SELECT_OPTIONS: Array<{ value: TopMoveMetric; label: string }> = [
  { value: 'top_move_delta_score', label: i18n.t('analysis.deltaScorePointsLost') },
  { value: 'top_move_visits', label: i18n.t('common.visits') },
  { value: 'top_move_score', label: i18n.t('common.score') },
  { value: 'top_move_winrate', label: i18n.t('common.winRate') },
  { value: 'top_move_delta_winrate', label: i18n.t('common.deltaWin') },
  { value: 'top_move_nothing', label: i18n.t('common.nothing') },
];

export const POLICY_HEATMAP_METRIC_OPTIONS: Array<{ value: PolicyHeatmapMetric; label: string; shortLabel: string }> = [
  { value: 'policy', label: i18n.t('common.moveProbability'), shortLabel: i18n.t('common.moveProbabilityShort') },
  { value: 'delta_score', label: i18n.t('analysis.deltaScore'), shortLabel: i18n.t('common.score') },
  { value: 'delta_winrate', label: i18n.t('common.deltaWin'), shortLabel: i18n.t('common.winRate') },
];

export const POLICY_HEATMAP_METRIC_SELECT_OPTIONS: Array<{ value: PolicyHeatmapMetric; label: string }> = [
  { value: 'policy', label: i18n.t('common.moveProbability') },
  { value: 'delta_score', label: i18n.t('analysis.deltaScore') },
  { value: 'delta_winrate', label: i18n.t('common.deltaWin') },
];

export function getTopMoveMetricLabel(metric: TopMoveMetric, variant: 'long' | 'short' = 'long'): string {
  const option = TOP_MOVE_METRIC_OPTIONS.find((item) => item.value === metric) ?? TOP_MOVE_METRIC_OPTIONS[0]!;
  return variant === 'short' ? option.shortLabel : option.label;
}

export function nextTopMoveMetric(metric: TopMoveMetric): TopMoveMetric {
  const index = TOP_MOVE_METRIC_OPTIONS.findIndex((item) => item.value === metric);
  return TOP_MOVE_METRIC_OPTIONS[(index + 1) % TOP_MOVE_METRIC_OPTIONS.length]!.value;
}

export function getPolicyHeatmapMetricLabel(
  metric: PolicyHeatmapMetric | undefined,
  variant: 'long' | 'short' = 'long'
): string {
  const option = POLICY_HEATMAP_METRIC_OPTIONS.find((item) => item.value === metric) ?? POLICY_HEATMAP_METRIC_OPTIONS[0]!;
  return variant === 'short' ? option.shortLabel : option.label;
}

export function nextPolicyHeatmapMetric(metric: PolicyHeatmapMetric | undefined): PolicyHeatmapMetric {
  const index = POLICY_HEATMAP_METRIC_OPTIONS.findIndex((item) => item.value === metric);
  return POLICY_HEATMAP_METRIC_OPTIONS[(index + 1) % POLICY_HEATMAP_METRIC_OPTIONS.length]!.value;
}
