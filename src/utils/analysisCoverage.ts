import type { GameNode } from '../types';
import i18n from '../i18n';

export type AnalysisCoverageTone = 'empty' | 'partial' | 'complete';

export interface AnalysisCoverageSummary {
  analyzed: number;
  total: number;
  percent: number;
  valueLabel: string;
  stateLabel: string;
  title: string;
  tone: AnalysisCoverageTone;
}

export function isReportReadyAnalysis(analysis: GameNode['analysis']): boolean {
  if (!analysis) return false;
  if (!Number.isFinite(analysis.rootScoreLead) || !Number.isFinite(analysis.rootWinRate)) return false;
  if (analysis.moves.length > 0) return true;
  return typeof analysis.rootVisits === 'number' && Number.isFinite(analysis.rootVisits) && analysis.rootVisits > 1;
}

export function summarizeAnalysisCoverage(
  nodes: readonly Pick<GameNode, 'analysis'>[],
  options: { isAnalyzed?: (node: Pick<GameNode, 'analysis'>) => boolean } = {}
): AnalysisCoverageSummary {
  const total = nodes.length;
  const isAnalyzed = options.isAnalyzed ?? ((node: Pick<GameNode, 'analysis'>) => !!node.analysis);
  const analyzed = nodes.reduce((count, node) => count + (isAnalyzed(node) ? 1 : 0), 0);
  const percent = total > 0 ? analyzed / total : 0;
  const tone: AnalysisCoverageTone =
    total === 0 || analyzed === 0 ? 'empty' : analyzed === total ? 'complete' : 'partial';
  const stateLabel =
    total === 0
      ? i18n.t('analysis.noLine')
      : analyzed === 0
        ? i18n.t('analysis.noAnalysis')
        : analyzed === total
          ? i18n.t('analysis.complete')
          : i18n.t('common.partial');

  return {
    analyzed,
    total,
    percent,
    valueLabel: total > 0 ? `${analyzed}/${total}` : '-',
    stateLabel,
    title:
      total > 0
        ? i18n.t('analysis.coverageLineTitle', { analyzed, total })
        : i18n.t('analysis.coverageUnavailableTitle'),
    tone,
  };
}
