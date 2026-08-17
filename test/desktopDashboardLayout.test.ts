import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getDashboardLayoutMode } from '../src/utils/dashboardLayout';

describe('desktop dashboard layout', () => {
  it('uses the expected visual layout breakpoints', () => {
    expect(getDashboardLayoutMode(1280)).toBe('wide');
    expect(getDashboardLayoutMode(1200)).toBe('wide');
    expect(getDashboardLayoutMode(1024)).toBe('compact');
    expect(getDashboardLayoutMode(820)).toBe('compact');
    expect(getDashboardLayoutMode(819)).toBe('narrow');
  });

  it('does not reopen persisted panel choices while reacting to viewport changes', () => {
    const source = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const responsiveStart = source.indexOf('// ---- responsive mode ----');
    const responsiveEnd = source.indexOf('const libDrawer', responsiveStart);
    const responsiveBlock = source.slice(responsiveStart, responsiveEnd);

    expect(responsiveBlock).toContain('const nextMode = getDashboardLayoutMode(window.innerWidth)');
    expect(responsiveBlock).toContain('setLayoutMode(nextMode)');
    expect(responsiveBlock).not.toContain('setLibraryOpen(true');
    expect(responsiveBlock).not.toContain('setSidebarOpen(true');
  });

  it('surfaces build metadata from the dashboard view menu', () => {
    const source = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');

    expect(source).toContain('APP_BUILD_LABEL');
    expect(source).toContain('APP_COMMIT_URL');
    expect(source).toContain('data-dashboard-build-link="true"');
    expect(source).toContain('Open build commit');
  });

  it('keeps a compact build identity visible in the dashboard header', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const css = readFileSync('src/components/dashboard/dashboard.css', 'utf8');

    expect(dashboardSource).toContain('APP_INFO');
    expect(dashboardSource).toContain('data-dashboard-build-chip="true"');
    expect(dashboardSource).toContain('v{APP_INFO.version}');
    expect(css).toContain('.wk-dashboard .build-chip');
    expect(css).toContain('max-width: 84px;');
  });

  it('mounts the full library manager inside the desktop dashboard library column', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const layoutSource = readFileSync('src/components/Layout.tsx', 'utf8');
    const librarySource = readFileSync('src/components/LibraryPanel.tsx', 'utf8');

    expect(dashboardSource).toContain('libraryPanel?: React.ReactNode');
    expect(dashboardSource).toContain("libraryPanel ? ' full-library' : ''");
    expect(dashboardSource).toContain('libraryPanel ?? (');
    expect(layoutSource).toContain('libraryPanel={');
    expect(layoutSource).toContain('showCloseButtonOnDesktop');
    expect(librarySource).toContain("aria-label={t('board.importSGFZIPOrBoardImageFiles')}");
  });

  it('lets the dashboard library container own embedded panel width', () => {
    const layoutSource = readFileSync('src/components/Layout.tsx', 'utf8');
    const dashboardLibraryStart = layoutSource.indexOf('libraryPanel={');
    const dashboardLibraryEnd = layoutSource.indexOf('sidebarOpen={showSidebar', dashboardLibraryStart);
    const dashboardLibraryBlock = layoutSource.slice(dashboardLibraryStart, dashboardLibraryEnd);

    expect(layoutSource).toContain('libraryWidth={leftPanelWidth}');
    expect(dashboardLibraryBlock).toContain('<LibraryPanel');
    expect(dashboardLibraryBlock).not.toContain('width={leftPanelWidth}');
  });

  it('keeps Copy SGF access in the desktop dashboard File menu', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const layoutSource = readFileSync('src/components/Layout.tsx', 'utf8');

    expect(dashboardSource).toContain('onCopySgf: () => void');
    expect(dashboardSource).toContain("aria-label={t('data.moreFileActions')}");
    expect(dashboardSource).toContain('<span className="mi-label">{t(\'library.copySGF\')}</span>');
    expect(dashboardSource).toContain('onClick={() => { closePop(); onCopySgf(); }}');
    expect(layoutSource).toContain('onCopySgf={handleCopySgf}');
  });

  it('does not mount the analysis button bar inside the desktop goban frame', () => {
    const layoutSource = readFileSync('src/components/Layout.tsx', 'utf8');
    const dashboardBoardStart = layoutSource.indexOf('board={');
    const dashboardBoardEnd = layoutSource.indexOf('boardControls={', dashboardBoardStart);
    const dashboardBoardSlot = layoutSource.slice(dashboardBoardStart, dashboardBoardEnd);
    const dashboardControlsEnd = layoutSource.indexOf('blackName={blackName}', dashboardBoardEnd);
    const dashboardControlsSlot = layoutSource.slice(dashboardBoardEnd, dashboardControlsEnd);

    expect(dashboardBoardSlot).toContain('<GoBoard');
    expect(dashboardBoardSlot).not.toContain('<AnalysisCommandBar');
    expect(dashboardBoardSlot).not.toContain('<EditToolbar');
    expect(dashboardBoardSlot).not.toContain('<ManualScorePanel');
    expect(dashboardBoardSlot).not.toContain('<NotificationToast');
    expect(dashboardControlsSlot).toContain('<EditToolbar');
    expect(dashboardControlsSlot).toContain('<ManualScorePanel');
    expect(dashboardControlsSlot).toContain('docked');
  });

  it('keeps desktop move-number editing keyboard-local and bounded', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const moveCounterStart = dashboardSource.indexOf('<div className="move-counter">');
    const moveCounterEnd = dashboardSource.indexOf('<div className="navgroup">', moveCounterStart);
    const moveCounterBlock = dashboardSource.slice(moveCounterStart, moveCounterEnd);

    expect(moveCounterBlock).toContain('type="number"');
    expect(moveCounterBlock).toContain("aria-label={t('common.move')}");
    expect(moveCounterBlock).toContain('inputMode="numeric"');
    expect(moveCounterBlock).toContain('min={0}');
    expect(moveCounterBlock).toContain('max={totalMoves}');
    expect(moveCounterBlock).toContain("e.key === 'Escape'");
    expect(moveCounterBlock).toContain('e.stopPropagation()');
    expect(moveCounterBlock).toContain('e.preventDefault()');
    expect(moveCounterBlock).toContain('Number.isInteger(n)');
    expect(moveCounterBlock).toContain('e.currentTarget.blur()');
  });

  it('keeps edit navigation fixed while the topbar tools can scroll', () => {
    const toolbarSource = readFileSync('src/components/EditToolbar.tsx', 'utf8');
    const css = readFileSync('src/components/dashboard/dashboard.css', 'utf8');

    expect(toolbarSource).toContain('data-edit-toolbar-active={isEditMode ? \'true\' : \'false\'}');
    expect(toolbarSource).toContain('edit-toolbar-topbar-tools');
    expect(toolbarSource).toContain('edit-toolbar-topbar-navigation');
    expect(css).toContain('.wk-dashboard .header [data-edit-toolbar-topbar][data-edit-toolbar-active="true"]');
    expect(css).toContain('.wk-dashboard .header .edit-toolbar-topbar-tools');
    expect(css).toContain('.wk-dashboard .header .edit-toolbar-topbar-navigation');
  });

  it('keeps the desktop controlbar collapse affordance available', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const css = readFileSync('src/components/dashboard/dashboard.css', 'utf8');

    expect(dashboardSource).toContain('web-katrain:dash_controlbar_open:v1');
    expect(dashboardSource).toContain('className="navbar-toggle"');
    expect(dashboardSource).toContain("t('common.hideBottomControls')");
    expect(dashboardSource).toContain("t('common.showBottomControls')");
    expect(css).toContain('.wk-dashboard .navbar[data-controlbar="closed"] > :not(.navbar-toggle)');
  });

  it('renders desktop branch indices with the shared one-based branch model', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const gameTreeStart = dashboardSource.indexOf('{/* Game tree */}');
    const gameTreeEnd = dashboardSource.indexOf('{/* Analysis */}', gameTreeStart);
    const gameTreeBlock = dashboardSource.slice(gameTreeStart, gameTreeEnd);

    expect(gameTreeBlock).toContain('{branchInfo.currentIndex}/{branchInfo.totalBranches}');
    expect(gameTreeBlock).not.toContain('branchInfo.currentIndex + 1');
  });

  it('labels visible dashboard tree and analysis toolbar controls', () => {
    const dashboardSource = readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');
    const gameTreeStart = dashboardSource.indexOf('{/* Game tree */}');
    const analysisStart = dashboardSource.indexOf('{/* Analysis */}', gameTreeStart);
    const notesStart = dashboardSource.indexOf('{/* Comment / notes */}', analysisStart);
    const gameTreeBlock = dashboardSource.slice(gameTreeStart, analysisStart);
    const analysisBlock = dashboardSource.slice(analysisStart, notesStart);

    expect(gameTreeBlock).toContain("aria-label={t('board.previousBranch')}");
    expect(gameTreeBlock).toContain("aria-label={t('board.nextBranch')}");
    expect(gameTreeBlock).toContain("aria-label={t('board.backToBranchPoint')}");
    expect(gameTreeBlock).toContain("aria-label={t('board.makeCurrentMoveTheMainBranch')}");
    expect(analysisBlock).toContain("aria-label={legend.winrate ? t('analysis.hideWinRateGraph') : t('analysis.showWinRateGraph')}");
    expect(analysisBlock).toContain("aria-label={legend.score ? t('analysis.hideScoreGraph') : t('analysis.showScoreGraph')}");
    expect(analysisBlock).toContain("aria-label={legendOpen ? t('common.hideMoveQualityLegend') : t('common.showMoveQualityLegend')}");
    expect(analysisBlock).toContain('aria-controls="dashboard-analysis-quality-legend"');
    expect(analysisBlock).toContain("overlayBtn('analysisShowHints', t('common.topMoves'), 'layers', settings.analysisShowPolicy)");
    expect(analysisBlock).toContain("aria-label={t('analysis.runQuickGraphAnalysis')}");
    expect(analysisBlock).toContain('aria-label={dashboardFastMctsLabel}');
    expect(analysisBlock).toContain("aria-label={t('analysis.openGameReport')}");
  });
});
