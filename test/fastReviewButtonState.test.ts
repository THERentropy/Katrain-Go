import { describe, expect, it } from 'vitest';
import { isReportReadyAnalysis, summarizeAnalysisCoverage } from '../src/utils/analysisCoverage';
import {
  getFastMctsPanelButtonState,
  getFastReviewButtonState,
} from '../src/utils/fastReviewButtonState';
import type { GameNode } from '../src/types';

const analyzedNode = (): Pick<GameNode, 'analysis'> => ({
  analysis: {
    rootWinRate: 0.5,
    rootScoreLead: 0,
    moves: [{ x: 3, y: 3, winRate: 0.55, scoreLead: 1, visits: 8, pointsLost: 0, order: 0 }],
    territory: [],
    policy: undefined,
    ownershipStdev: undefined,
  },
});

const quickValueNode = (): Pick<GameNode, 'analysis'> => ({
  analysis: {
    rootWinRate: 0.5,
    rootScoreLead: 0,
    moves: [],
    territory: [],
    policy: undefined,
    ownershipStdev: undefined,
  },
});

const unanalyzedNode = (): Pick<GameNode, 'analysis'> => ({
  analysis: null,
});

describe('fast review button state', () => {
  it('keeps the command-bar ready state customizable but actionable', () => {
    const state = getFastReviewButtonState({
      isGameAnalysisRunning: false,
      gameProgress: null,
      analysisCoverage: summarizeAnalysisCoverage([analyzedNode(), unanalyzedNode()]),
      readyLabel: 'Fast review',
      readyTitle: 'Run a fast review of the current line',
    });

    expect(state).toEqual({
      state: 'ready',
      label: 'Fast review',
      title: 'Run a fast review of the current line',
      disabled: false,
      ariaLabel: 'Run a fast review of the current line',
    });
  });

  it('marks the panel Fast review action reviewed when the current line is complete', () => {
    const state = getFastMctsPanelButtonState({
      isGameAnalysisRunning: false,
      gameAnalysisType: null,
      gameAnalysisDone: 0,
      gameAnalysisTotal: 0,
      analysisCoverage: summarizeAnalysisCoverage([analyzedNode(), analyzedNode()]),
    });

    expect(state).toEqual({
      state: 'complete',
      label: '已复盘',
      title: '当前路线已完整分析（2/2）。如需更深入的分析，请使用重新分析对局。',
      disabled: true,
      ariaLabel: '当前路线已完整分析',
    });
  });

  it('keeps Fast review actionable after quick value-only analysis', () => {
    const state = getFastMctsPanelButtonState({
      isGameAnalysisRunning: false,
      gameAnalysisType: null,
      gameAnalysisDone: 0,
      gameAnalysisTotal: 0,
      analysisCoverage: summarizeAnalysisCoverage([quickValueNode(), quickValueNode()], {
        isAnalyzed: (node) => isReportReadyAnalysis(node.analysis),
      }),
    });

    expect(state).toMatchObject({
      state: 'ready',
      label: '快速复盘',
      disabled: false,
    });
  });

  it('turns the panel Fast review action into stop while fast review is running', () => {
    const state = getFastMctsPanelButtonState({
      isGameAnalysisRunning: true,
      gameAnalysisType: 'fast',
      gameAnalysisDone: 3,
      gameAnalysisTotal: 8,
      analysisCoverage: summarizeAnalysisCoverage([unanalyzedNode(), unanalyzedNode()]),
    });

    expect(state).toEqual({
      state: 'running',
      label: '快速复盘中',
      title: '停止快速复盘',
      disabled: false,
      ariaLabel: '停止快速复盘',
    });
  });

  it('blocks panel Fast review while a different analysis job is active', () => {
    const state = getFastMctsPanelButtonState({
      isGameAnalysisRunning: true,
      gameAnalysisType: 'quick',
      gameAnalysisDone: 1,
      gameAnalysisTotal: 4,
      analysisCoverage: summarizeAnalysisCoverage([unanalyzedNode(), unanalyzedNode()]),
    });

    expect(state).toEqual({
      state: 'blocked',
      label: '快速复盘',
      title: '请先停止快速图表分析，再开始快速复盘。',
      disabled: true,
      ariaLabel: '快速图表分析运行时无法使用快速复盘',
    });
  });
});
