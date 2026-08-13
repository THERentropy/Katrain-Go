import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalysisPanel, AnalysisQualityLegend } from '../src/components/AnalysisPanel';
import { defaultUiState } from '../src/components/layout/types';

const noop = () => undefined;

const baseProps = {
  analysisControls: defaultUiState().analysisControls.analyze,
  updateControls: noop,
  statusText: 'Ready',
  engineDot: 'bg-green-400',
  engineMeta: 'Ready · WebGPU',
  engineMetaTitle: 'Ready',
  engineStatus: 'ready' as const,
  engineError: null,
  engineBackend: 'webgpu',
  engineModelLabel: 'kata1-b18',
  requestedBackend: 'webgpu',
  modelUrl: '/models/kata1-b18.bin.gz',
  isGameAnalysisRunning: false,
  gameAnalysisType: null,
  gameAnalysisDone: 0,
  gameAnalysisTotal: 0,
  startQuickGameAnalysis: noop,
  startFastGameAnalysis: noop,
  stopGameAnalysis: noop,
  clearAnalysisCache: noop,
  analysisCacheSize: 0,
  onOpenGameAnalysis: noop,
  onOpenGameReport: noop,
  currentMoveNumber: 0,
  winRate: null,
  scoreLead: null,
  pointsLost: null,
};

describe('AnalysisPanel', () => {
  it('labels compact toolbar actions for keyboard and screen-reader users', () => {
    const html = renderToStaticMarkup(<AnalysisPanel {...baseProps} />);

    expect(html).toContain('aria-label="运行快速图表分析"');
    expect(html).toContain('aria-label="停止全局分析"');
    expect(html).toContain('aria-label="没有可清空的缓存分析"');
    expect(html).toContain('aria-label="隐藏子变化标记"');
    expect(html).toContain('aria-label="隐藏着手评估圆点"');
    expect(html).toContain('aria-label="隐藏最佳着手提示"');
    expect(html).toContain('aria-label="显示着手热力图"');
    expect(html).toContain('aria-label="隐藏地域归属"');
    expect(html).toContain('aria-label="显示分析图例"');
    expect(html).toContain('aria-label="打开分析选项"');
    expect(html).toContain('aria-label="打开对局报告"');
    expect(html).toContain('data-analysis-panel-fast-review-state="ready"');
    expect(html).toContain('data-engine-reason="true"');
    expect(html).toContain('浏览器 GPU 加速已启用。');
    expect(html).toContain('>热力图</span>');
  });

  it('explains when top move hints are hidden by the heatmap overlay', () => {
    const html = renderToStaticMarkup(
      <AnalysisPanel
        {...baseProps}
        analysisControls={{
          ...baseProps.analysisControls,
          analysisShowPolicy: true,
        }}
      />,
    );

    expect(html).toContain('aria-label="显示热力图时会隐藏最佳着手提示"');
    expect(html).toContain('title="当前正在显示落点热力图；最佳着手提示已隐藏"');
    expect(html).toContain('aria-label="隐藏着手热力图"');
  });

  it('uses beginner-friendly heatmap wording in the overlay legend', () => {
    const html = renderToStaticMarkup(<AnalysisQualityLegend items={[]} />);

    expect(html).toContain('>落点概率</span>');
    expect(html).toContain('>可能着手</span>');
  });
});
