import type { AnalysisCoverageSummary } from './analysisCoverage';
import i18n from '../i18n';

type GameProgressButtonSummary = {
  buttonLabel?: string;
  title?: string;
} | null;

export interface FastReviewButtonState {
  state: 'ready' | 'running' | 'complete';
  label: string;
  title: string;
  disabled: boolean;
  ariaLabel: string;
}

function analysisTypeName(type: string | null): string {
  if (type === 'quick') return i18n.t('analysis.quickGraph');
  if (type === 'fast') return i18n.t('analysis.fastReviewShortLabel');
  if (type === 'full') return i18n.t('analysis.fullGameAnalysis') || type;
  return type ?? i18n.t('common.analysis');
}

export function getFastReviewButtonState({
  isGameAnalysisRunning,
  gameProgress,
  analysisCoverage,
  readyLabel = i18n.t('analysis.fastReviewReady'),
  readyTitle = i18n.t('analysis.fastReviewReadyTitle'),
}: {
  isGameAnalysisRunning: boolean;
  gameProgress: GameProgressButtonSummary;
  analysisCoverage: AnalysisCoverageSummary;
  readyLabel?: string;
  readyTitle?: string;
}): FastReviewButtonState {
  if (isGameAnalysisRunning) {
    const title = gameProgress?.title ?? i18n.t('analysis.fastReviewStopGlobal');
    return {
      state: 'running',
      label: gameProgress?.buttonLabel ? i18n.t('analysis.fastReviewRunningLabel') : i18n.t('common.stop'),
      title,
      disabled: false,
      ariaLabel: title,
    };
  }

  if (analysisCoverage.total > 1 && analysisCoverage.tone === 'complete') {
    return {
      state: 'complete',
      label: i18n.t('analysis.fastReviewReviewed'),
      title: i18n.t('analysis.fastReviewLineCompleteTitle', { value: analysisCoverage.valueLabel }),
      disabled: true,
      ariaLabel: i18n.t('analysis.fastReviewLineCompleteAria'),
    };
  }

  return {
    state: 'ready',
    label: readyLabel,
    title: readyTitle,
    disabled: false,
    ariaLabel: readyTitle,
  };
}

export type FastMctsPanelButtonState = Omit<FastReviewButtonState, 'state'> & {
  state: FastReviewButtonState['state'] | 'blocked';
};

export function getFastMctsPanelButtonState({
  isGameAnalysisRunning,
  gameAnalysisType,
  gameAnalysisDone,
  gameAnalysisTotal,
  analysisCoverage,
}: {
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  gameAnalysisDone: number;
  gameAnalysisTotal: number;
  analysisCoverage: AnalysisCoverageSummary;
}): FastMctsPanelButtonState {
  const isFastReviewRunning = isGameAnalysisRunning && gameAnalysisType === 'fast';
  if (isGameAnalysisRunning && !isFastReviewRunning) {
    const typeLabel = analysisTypeName(gameAnalysisType);
    return {
      state: 'blocked',
      label: i18n.t('analysis.fastReviewReady'),
      title: i18n.t('analysis.fastReviewBlockedTitle', { type: typeLabel }),
      disabled: true,
      ariaLabel: i18n.t('analysis.fastReviewBlockedAria', { type: typeLabel }),
    };
  }

  return getFastReviewButtonState({
    isGameAnalysisRunning: isFastReviewRunning,
    gameProgress: {
      buttonLabel:
        gameAnalysisTotal > 0
          ? i18n.t('analysis.fastReviewProgressLabel', { done: gameAnalysisDone, total: gameAnalysisTotal })
          : i18n.t('analysis.fastReviewShortLabel'),
      title: i18n.t('analysis.fastReviewStopFast'),
    },
    analysisCoverage,
    readyLabel: i18n.t('analysis.fastReviewReady'),
    readyTitle: i18n.t('analysis.fastReviewReadyLineTitle'),
  });
}
