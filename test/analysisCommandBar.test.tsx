import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalysisCommandBar } from '../src/components/AnalysisCommandBar';
import { defaultUiState } from '../src/components/layout/types';
import { summarizeAnalysisCoverage } from '../src/utils/analysisCoverage';
import { getFastReviewButtonState } from '../src/utils/fastReviewButtonState';
import type { AnalysisResult } from '../src/types';

const noop = () => undefined;
const baseProps = {
  mode: 'analyze' as const,
  isAnalysisMode: true,
  statusText: 'Analysis mode on (Tab toggles)',
  engineDot: 'bg-green-400',
  engineStatus: 'ready' as const,
  engineError: null,
  engineBackend: 'webgpu',
  engineModelLabel: 'kata1-b18',
  requestedBackend: 'webgpu',
  modelUrl: '/models/kata1-b18.bin.gz',
  winRate: null,
  scoreLead: null,
  pointsLost: null,
  analysisControls: defaultUiState().analysisControls.analyze,
  updateControls: noop,
  toggleAnalysisMode: noop,
  isGameAnalysisRunning: false,
  gameAnalysisType: null,
  gameAnalysisDone: 0,
  gameAnalysisTotal: 0,
  startFastGameAnalysis: noop,
  stopGameAnalysis: noop,
  onOpenGameReport: noop,
};

const analysis = (): AnalysisResult => ({
  rootWinRate: 0.5,
  rootScoreLead: 0,
  rootScoreSelfplay: 0,
  rootScoreStdev: 1,
  rootVisits: 16,
  moves: [],
  territory: Array.from({ length: 19 }, () => Array.from({ length: 19 }, () => 0)),
  ownershipMode: 'none',
});

describe('AnalysisCommandBar', () => {
  it('surfaces a compact engine status pill with backend and model context', () => {
    const html = renderToStaticMarkup(<AnalysisCommandBar {...baseProps} />);

    expect(html).toContain('data-analysis-engine-status="ready"');
    expect(html).toContain('Engine status: Ready · WebGPU');
    expect(html).toContain('analysis-command-bar__status--ready');
    expect(html).toContain('Ready · WebGPU');
    expect(html).toContain('Source: 内置');
    expect(html).toContain('data-analysis-live-depth="true"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/aria-controls="[^"]+"/);
    expect(html).toContain('aria-label="关闭实时分析"');
    expect(html).toContain('aria-label="对整局进行一次快速复盘"');
    expect(html).toContain('aria-label="隐藏最佳点提示"');
    expect(html).toContain('aria-label="切换最佳点提示标签。当前：变化"');
    expect(html).toContain('aria-label="显示落点热力图"');
    expect(html).toContain('aria-label="切换落点热力图指标。当前：概率"');
    expect(html).toContain('aria-label="隐藏实地归属"');
    expect(html).toContain('aria-label="打开完整对局报告"');
  });

  it('keeps fallback and error states visible in the status pill', () => {
    const html = renderToStaticMarkup(
      <AnalysisCommandBar
        {...baseProps}
        engineStatus="error"
        engineError="WebGPU unavailable"
        engineBackend="wasm"
      />,
    );

    expect(html).toContain('data-analysis-engine-status="error"');
    expect(html).toContain('analysis-command-bar__status--error');
    expect(html).toContain('analysis-command-bar__status--fallback');
    expect(html).toContain('Error fallback · CPU (WASM)');
    expect(html).toContain('复制引擎错误详情');
  });

  it('marks fast review complete once the current line is fully analyzed', () => {
    const state = getFastReviewButtonState({
      isGameAnalysisRunning: false,
      gameProgress: null,
      analysisCoverage: summarizeAnalysisCoverage([{ analysis: analysis() }, { analysis: analysis() }]),
    });

    expect(state).toEqual({
      state: 'complete',
      label: '已复盘',
      title: '当前路线已完整分析（2/2）。如需更深入的分析，请使用重新分析对局。',
      disabled: true,
      ariaLabel: '当前路线已完整分析',
    });
  });

  it('keeps fast review as an actionable stop button while review is running', () => {
    const state = getFastReviewButtonState({
      isGameAnalysisRunning: true,
      gameProgress: {
        buttonLabel: '4/10',
        title: 'Analyzing 4 of 10 moves',
      },
      analysisCoverage: summarizeAnalysisCoverage([{ analysis: analysis() }, { analysis: null }]),
    });

    expect(state).toEqual({
      state: 'running',
      label: '快速复盘中',
      title: 'Analyzing 4 of 10 moves',
      disabled: false,
      ariaLabel: 'Analyzing 4 of 10 moves',
    });
  });
});
