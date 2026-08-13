import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ManualScorePanel } from '../src/components/ManualScorePanel';
import type { ManualScoreEstimate } from '../src/utils/scoring';

const score: ManualScoreEstimate = {
  territory: [
    [1, 0, -1],
    [1, 0, -1],
    [0, 0, 0],
  ],
  blackTerritory: 2,
  whiteTerritory: 2,
  neutralPoints: 5,
  blackDeadStones: 1,
  whiteDeadStones: 0,
  blackScore: 4,
  whiteScore: 9.5,
  scoreLead: -5.5,
  result: 'W+5.5',
};

const baseProps = {
  active: true,
  score,
  blackName: 'Black',
  whiteName: 'White',
  capturedBlack: 1,
  capturedWhite: 2,
  komi: 6.5,
  deadStoneCount: 1,
  onToggle: () => undefined,
  onClear: () => undefined,
  onDone: () => undefined,
};

describe('ManualScorePanel', () => {
  it('renders neutral points in the score breakdown', () => {
    const html = renderToStaticMarkup(<ManualScorePanel {...baseProps} />);

    expect(html).toContain('手动数目');
    expect(html).toContain('中立');
    expect(html).toContain('aria-label="5 个单官"');
    expect(html).toContain('W+5.5');
    expect(html).toContain('data-manual-score-result-detail="true"');
    expect(html).toContain('White 领先 5.5 目');
    expect(html).toContain('data-manual-score-status="true"');
    expect(html).toContain('data-manual-score-status-item="mode"');
    expect(html).toContain('数目模式：手动');
    expect(html).toContain('data-manual-score-status-item="dead"');
    expect(html).toContain('data-manual-score-status-item="neutral"');
    expect(html).toContain('data-manual-score-help="true"');
    expect(html).toContain('点击棋盘棋子切换死子链 - 1 个已标记死子');
  });

  it('marks ownership estimates as approximate', () => {
    const html = renderToStaticMarkup(
      <ManualScorePanel
        {...baseProps}
        scoreMode="estimate"
        onAutoEstimate={() => undefined}
        canAutoEstimate
        estimateSource="ownership"
      />,
    );

    expect(html).toContain('manual-score-estimate-mark');
    expect(html).toContain('≈');
    expect(html).toContain('data-score-estimate-source="ownership"');
    expect(html).toContain('归属');
  });

  it('exposes local playout estimates when ownership is unavailable', () => {
    const html = renderToStaticMarkup(
      <ManualScorePanel
        {...baseProps}
        scoreMode="estimate"
        onAutoEstimate={() => undefined}
        canAutoEstimate
        estimateSource="playout"
      />,
    );

    expect(html).toContain('使用本地模拟估算死子');
    expect(html).toContain('data-score-estimate-source="playout"');
    expect(html).toContain('模拟');
  });

  it('keeps final scoring unavailable when no manual handler is wired', () => {
    const html = renderToStaticMarkup(
      <ManualScorePanel
        {...baseProps}
        scoreMode="estimate"
        onAutoEstimate={() => undefined}
        canAutoEstimate
        estimateSource="ownership"
      />,
    );

    expect(html).toContain('<button type="button" class="" disabled=""');
  });

  it('explains black leads and even scores in beginner-friendly language', () => {
    const blackLeadHtml = renderToStaticMarkup(
      <ManualScorePanel
        {...baseProps}
        score={{
          ...score,
          scoreLead: 3,
          result: 'B+3.0',
        }}
      />,
    );

    const jigoHtml = renderToStaticMarkup(
      <ManualScorePanel
        {...baseProps}
        score={{
          ...score,
          scoreLead: 0,
          result: 'Jigo',
        }}
      />,
    );

    expect(blackLeadHtml).toContain('Black 领先 3 目');
    expect(jigoHtml).toContain('和棋');
  });
});
