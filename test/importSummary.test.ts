import { describe, expect, it } from 'vitest';
import { appendRestoredAnalysisSummary, formatRestoredAnalysisSuffix } from '../src/utils/importSummary';

describe('import summary helpers', () => {
  it('formats restored analysis counts for loaded SGFs', () => {
    expect(formatRestoredAnalysisSuffix(0)).toBe('');
    expect(formatRestoredAnalysisSuffix(0.9)).toBe('');
    expect(formatRestoredAnalysisSuffix(Number.NaN)).toBe('');
    expect(formatRestoredAnalysisSuffix(1)).toBe('含 1 条已恢复的分析');
    expect(formatRestoredAnalysisSuffix(2)).toBe('含 2 条已恢复的分析');
    expect(formatRestoredAnalysisSuffix(2.9)).toBe('含 2 条已恢复的分析');
  });

  it('appends restored analysis summaries without double punctuation', () => {
    expect(appendRestoredAnalysisSummary('Loaded SGF.', 0)).toBe('Loaded SGF.');
    expect(appendRestoredAnalysisSummary('Loaded SGF.', 1)).toBe('Loaded SGF 含 1 条已恢复的分析.');
    expect(appendRestoredAnalysisSummary('Downloaded OGS game 123.', 3)).toBe(
      'Downloaded OGS game 123 含 3 条已恢复的分析.'
    );
  });
});
