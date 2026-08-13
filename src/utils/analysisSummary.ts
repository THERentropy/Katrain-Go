import { formatResultScoreLead } from './manualScore';
import i18n from '../i18n';

export function formatAnalysisWinRate(winRate: number | null | undefined): string {
  return typeof winRate === 'number' && Number.isFinite(winRate)
    ? `${(winRate * 100).toFixed(1)}%`
    : '-';
}

export function formatAnalysisScoreLead(scoreLead: number | null | undefined): string {
  return typeof scoreLead === 'number' && Number.isFinite(scoreLead)
    ? formatResultScoreLead(scoreLead)
    : '-';
}

export type PointsLostSummary = {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'muted';
};

export function summarizePointsLost(pointsLost: number | null | undefined): PointsLostSummary {
  if (typeof pointsLost !== 'number' || !Number.isFinite(pointsLost)) {
    return { label: '-', tone: 'muted' };
  }

  const absolute = Math.abs(pointsLost);
  if (absolute < 0.05) return { label: i18n.t('common.best'), tone: 'success' };
  if (pointsLost < 0) return { label: i18n.t('analysis.gainPoints', { points: absolute.toFixed(1) }), tone: 'success' };
  if (pointsLost < 1) return { label: i18n.t('analysis.lostPoints', { points: absolute.toFixed(1) }), tone: 'warning' };
  return { label: i18n.t('analysis.lostPoints', { points: absolute.toFixed(1) }), tone: 'danger' };
}
