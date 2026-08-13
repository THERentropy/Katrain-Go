import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalysisCacheClearConfirmModal } from '../src/components/AnalysisCacheClearConfirmModal';

const noop = () => undefined;

describe('AnalysisCacheClearConfirmModal', () => {
  it('explains the cache clear risk and labels the dialog actions', () => {
    const html = renderToStaticMarkup(
      <AnalysisCacheClearConfirmModal count={2} onCancel={noop} onConfirm={noop} />
    );

    expect(html).toContain('data-analysis-cache-clear-confirm="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="analysis-cache-clear-title"');
    expect(html).toContain('aria-describedby="analysis-cache-clear-description"');
    expect(html).toContain('这会从当前对局中移除 2 条缓存分析');
    expect(html).toContain('棋步和笔记不会改变');
    expect(html).toContain('已恢复的 SGF 分析不会再次导出');
    expect(html).toContain('aria-label="取消清空分析缓存"');
    expect(html).toContain('清空 2 条缓存分析');
  });
});
