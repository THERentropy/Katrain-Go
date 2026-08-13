import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsModal } from '../src/components/SettingsModal';
import { useGameStore } from '../src/store/gameStore';

describe('SettingsModal', () => {
  beforeEach(() => {
    const settings = useGameStore.getState().settings;
    useGameStore.setState({ settings: { ...settings, appLocale: 'zh' } });
  });

  it('uses theme-aware tab classes instead of hard-coded dark colors', () => {
    const html = renderToStaticMarkup(<SettingsModal onClose={() => undefined} />);

    expect(html).toContain('settings-modal');
    expect(html).toContain('settings-tabs');
    expect(html).toContain('settings-tab-active');
    expect(html).not.toContain('border-blue-500');
    expect(html).not.toContain('text-white border-b-2');
    expect(html).not.toContain('text-white');
    expect(html).not.toContain('bg-slate-900/60');
    expect(html).not.toContain('bg-slate-800/70');
  });

  it('keeps deep settings labels on theme tokens', () => {
    const source = readFileSync('src/components/SettingsModal.tsx', 'utf8');

    expect(source).not.toContain('text-slate-300');
    expect(source).not.toContain('text-slate-400');
    expect(source).not.toContain('border-slate-700/50');
  });

  it('shows board theme descriptions in the Kaya-style picker', () => {
    const html = renderToStaticMarkup(<SettingsModal onClose={() => undefined} />);

    expect(html).toContain('Kaya 风格预览');
    expect(html).toContain('简体中文 (简体中文)');
    expect(html).toContain('繁體中文 (繁體中文)');
    expect(html).toContain('data-settings-locale="true"');
    expect(html).toContain('贝壳与石板');
    expect(html).toContain('id="settings-board-theme-label"');
    expect(html).toContain('aria-labelledby="settings-board-theme-label"');
    expect(html).not.toContain('<label class="ui-text-muted block">Board Theme</label>');
  });

  it('binds General settings labels to their controls', () => {
    const html = renderToStaticMarkup(<SettingsModal onClose={() => undefined} />);

    [
      ['settings-sound-enabled', '声音效果'],
      ['settings-timer-sound', '计时提示音'],
      ['settings-main-time', '主时间（分钟）'],
      ['settings-byo-length', '读秒长度（秒）'],
      ['settings-byo-periods', '读秒次数'],
      ['settings-minimal-use', '最小用时（秒）'],
      ['settings-show-coordinates', '显示坐标'],
      ['settings-next-move-preview', '下一手预览'],
      ['settings-show-move-numbers', '显示手数编号'],
      ['settings-show-board-controls', '显示棋盘控制'],
      ['settings-fuzzy-stone-placement', '自然落子偏移'],
      ['settings-default-board-size', '默认棋盘大小'],
      ['settings-default-handicap', '默认让子'],
      ['settings-app-locale', 'Language'],
      ['settings-ui-theme', '界面主题'],
      ['settings-ui-density', '界面密度'],
      ['settings-gamepad-navigation', '手柄导航'],
      ['settings-touch-haptics', '触控振动'],
      ['settings-load-sgf-rewind', '加载 SGF 后回到开局'],
      ['settings-load-sgf-fast-analysis', '加载 SGF 后快速分析'],
      ['settings-pv-animation-time', 'PV 动画时间（秒）'],
      ['settings-game-rules', '规则'],
    ].forEach(([id, label]) => {
      expect(html).toContain(`for="${id}"`);
      expect(html).toContain(`id="${id}"`);
      if (id === 'settings-app-locale') {
        expect(html).toMatch(/>(Language|语言)<\/label>/);
        return;
      }
      expect(html).toContain(`>${label}</label>`);
    });
  });

  it('binds Analysis settings labels to their controls', () => {
    const source = readFileSync('src/components/SettingsModal.tsx', 'utf8');

    [
      ['settings-analysis-show-children', "t('settings.showChildrenWithShortcut'"],
      ['settings-analysis-evaluation-dots', "t('settings.evaluationDotsWithShortcut'"],
      ['settings-analysis-top-moves', "t('settings.topMovesHintsWithShortcut'"],
      ['settings-analysis-policy', "t('settings.moveHeatmapWithShortcut'"],
      ['settings-analysis-ownership', "t('settings.ownershipTerritoryWithShortcut'"],
      ['settings-analysis-evaluation-theme', "t('analysis.evaluationTheme')"],
      ['settings-analysis-low-visits-threshold', "t('engine.lowVisitsThreshold')"],
      ['settings-analysis-primary-label', "t('common.primaryLabel')"],
      ['settings-analysis-secondary-label', "t('common.secondaryLabel')"],
      ['settings-analysis-policy-heatmap', "t('settings.heatmapMetricWithShortcut'"],
      ['settings-analysis-extra-precision', "t('common.extraPrecision')"],
      ['settings-analysis-show-ai-dots', "t('common.showAIDots')"],
      ['settings-analysis-save-analysis', "t('analysis.saveAnalysisInSgf')"],
      ['settings-analysis-save-sgf-marks', "t('board.saveSgfMarkers')"],
      ['settings-analysis-lock-ai-details', "t('newGame.lockAIDetailsPlayMode')"],
      ['settings-analysis-last-n-eval-dots', "t('common.showLastNEvalDots')"],
      ['settings-analysis-mistake-threshold', "t('analysis.mistakeThresholdPoints')"],
    ].forEach(([id, label]) => {
      expect(source).toContain(`htmlFor="${id}"`);
      expect(source).toContain(`id="${id}"`);
      expect(source).toContain(label);
    });

    [
      'settings-teach-threshold',
      'settings-teach-undo',
      'settings-teach-show-dots',
      'settings-teach-save-sgf',
    ].forEach((id) => {
      expect(source).toContain(`htmlFor={\`${id}-${'${i}'}\`}`);
      expect(source).toContain(`id={\`${id}-${'${i}'}\`}`);
    });
    expect(source).toContain("t('common.srRowNumber', { n: i + 1 })");
  });

  it('binds AI and engine settings labels to their controls', () => {
    const source = readFileSync('src/components/SettingsModal.tsx', 'utf8');

    [
      'settings-ai-strategy',
      'settings-ai-rank-kyu',
      'settings-ai-scoreloss-strength',
      'settings-ai-jigo-target-score',
      'settings-ai-ownership-max-points-lost',
      'settings-ai-ownership-settled-weight',
      'settings-ai-ownership-opponent-factor',
      'settings-ai-ownership-min-visits',
      'settings-ai-ownership-attach-penalty',
      'settings-ai-ownership-tenuki-penalty',
      'settings-ai-policy-opening-moves',
      'settings-ai-weighted-override',
      'settings-ai-weighted-weaken',
      'settings-ai-weighted-lower',
      'settings-ai-pick-override',
      'settings-ai-pick-n',
      'settings-ai-pick-frac',
      'settings-ai-local-override',
      'settings-ai-local-stddev',
      'settings-ai-local-endgame',
      'settings-ai-local-pick-n',
      'settings-ai-local-pick-frac',
      'settings-ai-tenuki-override',
      'settings-ai-tenuki-stddev',
      'settings-ai-tenuki-endgame',
      'settings-ai-tenuki-pick-n',
      'settings-ai-tenuki-pick-frac',
      'settings-ai-edge-override',
      'settings-ai-edge-threshold',
      'settings-ai-edge-line-weight',
      'settings-ai-edge-pick-n',
      'settings-ai-edge-pick-frac',
      'settings-ai-edge-endgame',
      'settings-katago-model-url',
      'settings-katago-backend',
      'settings-katago-visits',
      'settings-ai-move-visits',
      'settings-katago-fast-review-depth',
      'settings-katago-max-time',
      'settings-ai-move-max-time',
      'settings-katago-batch-size',
      'settings-katago-max-children',
      'settings-katago-top-moves',
      'settings-katago-wide-root-noise',
      'settings-katago-pv-len',
      'settings-katago-ownership',
      'settings-katago-reuse-tree',
      'settings-katago-randomize-symmetry',
      'settings-katago-conservative-pass',
    ].forEach((id) => {
      expect(source).toContain(`htmlFor="${id}"`);
      expect(source).toContain(`id="${id}"`);
    });

    expect(source).not.toContain('aria-label="Fast review visits"');
    expect(source).toContain('{t(\'engine.uploadWeightsBinGz\')}');
    expect(source).toContain('{t(\'engine.officialKatagoModelsDownloadLinks\')}');
    expect(source).toContain('data-katago-uploaded-model-summary="true"');
    expect(source).toContain('data-katago-model-download-progress="true"');
    expect(source).toContain('data-katago-backend-selector="true"');
    expect(source).toContain('data-katago-backend-option={option.value}');
    expect(source).toContain('data-katago-backend-available={available}');
    expect(source).toContain('data-katago-backend-status="true"');
    expect(source).toContain('role="radiogroup"');
    expect(source).toContain('role="radio"');
    expect(source).toContain('aria-disabled={!available}');
    expect(source).toContain('detectWebGpuAvailability');
    expect(source).toContain('isKataGoBackendAvailable(option.value, webGpuAvailability)');
    expect(source).toContain("unavailableDescription: t('engine.notAvailableInThisBrowser')");
    expect(source).toContain('if (!available) return;');
    expect(source).toContain('aria-labelledby="settings-katago-backend-label"');
    expect(source).toContain('FaCheck aria-hidden="true"');
    expect(source).toContain('{t(\'engine.backendFallbackFrom\')} <span className="font-mono">{requestedBackendLabel}</span>');
    expect(source).toContain("event.key === 'ArrowRight'");
    expect(source).toContain("event.key === 'ArrowLeft'");
    expect(source).toContain('tabIndex={active ? 0 : -1}');
    expect(source).toContain('onKeyDown={(event) => handleBackendOptionKeyDown(event, option.value)}');
    expect(source).toContain('getModelFileNameFromUrl(url)');
    expect(source).toContain('role="progressbar"');
    expect(source).toContain("t('data.activeBrowserUpload')");
    expect(source).toContain('id="settings-katago-benchmark"');
    expect(source).toContain('id="settings-katago-benchmark-run"');
    expect(source).toContain('data-katago-benchmark-status={benchmarkPhase}');
    expect(source).toContain('data-katago-benchmark-result="true"');
    expect(source).toContain('KATAGO_BENCHMARK_RUNS');
    expect(source).toContain('summarizeKataGoBenchmark(samplesMs)');
  });
});
