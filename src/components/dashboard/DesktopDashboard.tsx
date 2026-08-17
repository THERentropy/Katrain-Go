import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './dashboard.css';
import { Icon, type IconName } from './icons';
import type { GameNode, GameSettings, Player } from '../../types';
import type { BranchInfo } from '../../utils/branchNavigation';
import type { LibraryFile } from '../../utils/library';
import type { AnalysisControlsState } from '../layout/types';
import { formatMoveLabel } from '../layout/ui-utils';
import { MoveTree } from '../MoveTree';
import { ScoreWinrateGraph } from '../ScoreWinrateGraph';
import { NotesPanel } from '../NotesPanel';
import { EditToolbar } from '../EditToolbar';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';
import { getDashboardLayoutMode, type DashboardLayoutMode } from '../../utils/dashboardLayout';
import { LIBRARY_OPEN_STORAGE_KEY } from '../../utils/layoutPreferences';
import { readLocalStorage, writeLocalStorage } from '../../utils/storage';
import { APP_BUILD_LABEL, APP_COMMIT_URL, APP_INFO, APP_ISSUE_REPORT_URL } from '../../utils/appInfo';
import { formatEngineBackendLabel } from '../../utils/engineStatusSummary';
import { useTranslation } from 'react-i18next';

type EngineState = 'ready' | 'running' | 'loading' | 'error';

export interface DesktopDashboardProps {
  // ---- slots (heavy components, read from the store themselves) ----
  board: React.ReactNode;
  boardControls?: React.ReactNode;

  // ---- game meta ----
  blackName: string;
  whiteName: string;
  blackRank: string;
  whiteRank: string;
  capturedBlack: number;
  capturedWhite: number;
  komi: number;
  boardSize: number;
  handicap: number;
  rules: string;
  result: string | null;
  currentPlayer: Player;
  moveCount: number;
  totalMoves: number;
  loadedFileName: string | null;
  dirty: boolean;
  currentNode: GameNode;
  branchInfo: BranchInfo;

  // ---- analysis ----
  showAnalysis: boolean;
  winRate: number | null;
  scoreLead: number | null;
  pointsLost: number | null;
  pointsLostLabel: string | null;

  // ---- engine ----
  engineState: EngineState;
  enginePillLabel: string;
  engineMeta: string;
  engineMetaTitle: string;
  engineBackend: string;
  engineModelLabel: string;
  analysisCacheSize: number;

  // ---- modes / settings ----
  mode: 'play' | 'analyze';
  setMode: (m: 'play' | 'analyze') => void;
  isContinuousAnalysis: boolean;
  toggleContinuousAnalysis: () => void;
  settings: GameSettings;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  isInsertMode: boolean;
  toggleInsertMode: () => void;
  isSelectingRegionOfInterest: boolean;
  startSelectRegionOfInterest: () => void;

  // ---- panel open state (owned by Layout for keyboard shortcuts) ----
  libraryOpen: boolean;
  setLibraryOpen: (open: boolean) => void;
  libraryPanel?: React.ReactNode;
  libraryWidth?: number;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  focusMode?: boolean;

  // ---- game analysis ----
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  gameAnalysisDone: number;
  gameAnalysisTotal: number;
  startQuickGameAnalysis: () => void;
  startFastGameAnalysis: () => void;
  stopGameAnalysis: () => void;
  onClearAnalysisCache: () => void;
  onOpenGameReport: () => void;

  // ---- navigation / play ----
  navigateBack: () => void;
  navigateForward: () => void;
  navigateStart: () => void;
  navigateEnd: () => void;
  navigateToMove: (n: number) => void;
  jumpBack: () => void;
  jumpForward: () => void;
  findMistake: (dir: 1 | -1) => void;
  rotateBoard: () => void;
  switchBranch: (dir: 1 | -1) => void;
  undoToBranchPoint: () => void;
  makeCurrentNodeMainBranch: () => void;
  makeCurrentMoveFirst: () => void;
  passTurn: () => void;
  onUndo: () => void;
  onAiMove: () => void;
  onResign: () => void;
  onPlayBest: () => void;

  // ---- file / header actions ----
  onNewGame: () => void;
  onSaveSgf: () => void;
  onCopySgf: () => void;
  onSaveToLibrary: () => void;
  onLoadSgf: () => void;
  onPasteSgf: () => void;
  onScanBoard: () => void;
  onSettings: () => void;
  onCommandPalette: () => void;
  onKeyboardHelp: () => void;
  onAbout: () => void;

  // ---- library ----
  recentItems: LibraryFile[];
  loadedFileId: string | null;
  onOpenRecent: (item: LibraryFile) => void;

  toast: (message: string, type?: 'info' | 'error' | 'success') => void;
}

function evalColorForPointsLost(pl: number): string {
  if (pl >= 5) return 'var(--eval-blunder)';
  if (pl >= 2) return 'var(--eval-mistake)';
  if (pl >= 1) return 'var(--eval-inaccuracy)';
  if (pl >= 0.5) return 'var(--eval-slight)';
  if (pl >= 0.1) return 'var(--eval-good)';
  return 'var(--eval-best)';
}

function formatVisitCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 100_000) return `${(n / 1000).toFixed(1)}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n / 1_000_000)}M`;
}

type PopoverId = 'engine' | 'view' | 'file' | 'help' | null;

const HERO_DISMISSED_KEY = 'wk-getting-started-dismissed';
type DashboardOverlayKey = keyof Pick<
  GameSettings,
  'analysisShowChildren' | 'analysisShowEval' | 'analysisShowHints' | 'analysisShowPolicy' | 'analysisShowOwnership'
>;

const DASHBOARD_OVERLAY_NAME_KEYS: Record<DashboardOverlayKey, string> = {
  analysisShowChildren: 'analysis.overlayChildMoveMarkers',
  analysisShowEval: 'analysis.overlayEvalDots',
  analysisShowHints: 'analysis.overlayTopMoveHints',
  analysisShowPolicy: 'analysis.overlayHeatmap',
  analysisShowOwnership: 'analysis.overlayOwnership',
};

export const DesktopDashboard: React.FC<DesktopDashboardProps> = (props) => {
  const { t } = useTranslation();
  const {
    board,
    boardControls,
    blackName, whiteName, blackRank, whiteRank,
    capturedBlack, capturedWhite, komi, boardSize, handicap, rules, result,
    currentPlayer, moveCount, totalMoves, loadedFileName, dirty, currentNode, branchInfo,
    showAnalysis, winRate, scoreLead, pointsLost, pointsLostLabel,
    engineState, enginePillLabel, engineMetaTitle, engineBackend, engineModelLabel, analysisCacheSize,
    mode, setMode, isContinuousAnalysis, toggleContinuousAnalysis,
    settings, updateControls, updateSettings,
    isInsertMode, toggleInsertMode, isSelectingRegionOfInterest, startSelectRegionOfInterest,
    libraryOpen, setLibraryOpen, libraryPanel, libraryWidth, sidebarOpen, setSidebarOpen, focusMode = false,
    isGameAnalysisRunning, gameAnalysisType, gameAnalysisDone, gameAnalysisTotal,
    startQuickGameAnalysis, startFastGameAnalysis, stopGameAnalysis, onClearAnalysisCache, onOpenGameReport,
    navigateBack, navigateForward, navigateStart, navigateEnd, navigateToMove,
    jumpBack, jumpForward, findMistake, rotateBoard, switchBranch, undoToBranchPoint, makeCurrentNodeMainBranch,
    makeCurrentMoveFirst,
    passTurn, onUndo, onAiMove, onResign, onPlayBest,
    onNewGame, onSaveSgf, onCopySgf, onSaveToLibrary, onLoadSgf, onPasteSgf, onScanBoard,
    onSettings, onCommandPalette, onKeyboardHelp, onAbout,
    recentItems, loadedFileId, onOpenRecent,
    toast,
  } = props;

  const [sections, setSections] = useState({ info: false, tree: true, analysis: true, notes: true });
  // Top game-info strip and bottom metrics bar collapse like the side panels so
  // the board can take the full column; reopen handles mirror the edge toggles.
  const [gamestripOpen, setGamestripOpen] = useState(() => {
    return readLocalStorage('web-katrain:dash_gamestrip_open:v1') !== 'false';
  });
  const [commandbarOpen, setCommandbarOpen] = useState(() => {
    return readLocalStorage('web-katrain:dash_commandbar_open:v1') !== 'false';
  });
  const [controlbarOpen, setControlbarOpen] = useState(() => {
    return readLocalStorage('web-katrain:dash_controlbar_open:v1') !== 'false';
  });
  useEffect(() => {
    writeLocalStorage('web-katrain:dash_gamestrip_open:v1', String(gamestripOpen));
  }, [gamestripOpen]);
  useEffect(() => {
    writeLocalStorage('web-katrain:dash_commandbar_open:v1', String(commandbarOpen));
  }, [commandbarOpen]);
  useEffect(() => {
    writeLocalStorage('web-katrain:dash_controlbar_open:v1', String(controlbarOpen));
  }, [controlbarOpen]);
  const [legend, setLegend] = useState({ winrate: true, score: true });
  const [legendOpen, setLegendOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [layoutMode, setLayoutMode] = useState<DashboardLayoutMode>(() => {
    if (typeof window === 'undefined') return 'wide';
    return getDashboardLayoutMode(window.innerWidth);
  });
  const [initialWideLibraryOpen] = useState(() => {
    const stored = readLocalStorage(LIBRARY_OPEN_STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return libraryOpen;
  });
  const layoutModeRef = useRef<DashboardLayoutMode>(layoutMode);
  const libraryOpenRef = useRef(libraryOpen);
  const wideLibraryOpenRef = useRef(initialWideLibraryOpen);
  const [pop, setPop] = useState<{ id: PopoverId; rect: DOMRect } | null>(null);
  const [moveInputDraft, setMoveInputDraft] = useState<string | null>(null);
  const [moveOptionsOpen, setMoveOptionsOpen] = useState(false);
  const moveInputValue = moveInputDraft ?? String(moveCount);

  useEffect(() => {
    if (!controlbarOpen) setMoveOptionsOpen(false);
  }, [controlbarOpen]);

  // ---- first-run hero ----
  const [heroDismissed, setHeroDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(HERO_DISMISSED_KEY) === 'true';
    } catch {
      return true;
    }
  });
  const dismissHero = useCallback(() => {
    setHeroDismissed(true);
    try {
      window.localStorage.setItem(HERO_DISMISSED_KEY, 'true');
    } catch {
      // ignore storage failures
    }
  }, []);
  // Only on a fresh, untouched game: the board stays playable underneath, and
  // the card hides itself as soon as a move exists or the game has edits.
  const showHero = !heroDismissed && totalMoves === 0 && !dirty;

  useEffect(() => {
    libraryOpenRef.current = libraryOpen;
    if (layoutMode === 'wide') {
      wideLibraryOpenRef.current = libraryOpen;
    }
  }, [layoutMode, libraryOpen]);

  // ---- responsive mode ----
  useEffect(() => {
    const apply = () => {
      const nextMode = getDashboardLayoutMode(window.innerWidth);
      const previousMode = layoutModeRef.current;
      layoutModeRef.current = nextMode;
      setLayoutMode(nextMode);
      if (nextMode === previousMode) return;
      if (previousMode === 'wide') {
        wideLibraryOpenRef.current = libraryOpenRef.current;
      }
      setLibraryOpen(nextMode === 'wide' ? wideLibraryOpenRef.current : false);
    };
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [setLibraryOpen]);

  const libDrawer = layoutMode !== 'wide';
  const sideDrawer = layoutMode === 'narrow';
  const drawerOpen = (libDrawer && libraryOpen) || (sideDrawer && sidebarOpen);

  const gridTemplateColumns = useMemo(() => {
    const libCol = (!libDrawer && libraryOpen) ? 'var(--library-w)' : '0px';
    const sideCol = (!sideDrawer && sidebarOpen) ? 'var(--sidebar-w)' : '0px';
    return `${libCol} minmax(0,1fr) ${sideCol}`;
  }, [libDrawer, libraryOpen, sideDrawer, sidebarOpen]);
  const dashboardStyle = libraryWidth
    ? ({ '--library-w': `${libraryWidth}px` } as React.CSSProperties)
    : undefined;

  const toggleLibrary = () => {
    const next = !libraryOpen;
    setLibraryOpen(next);
    if (next && layoutMode === 'narrow') setSidebarOpen(false);
  };
  const toggleSidebar = () => {
    const next = !sidebarOpen;
    setSidebarOpen(next);
    if (next && layoutMode === 'narrow') setLibraryOpen(false);
  };

  // ---- popovers ----
  const openPop = (id: Exclude<PopoverId, null>, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPop((cur) => (cur?.id === id ? null : { id, rect }));
  };
  const closePop = useCallback(() => setPop(null), []);
  useEffect(() => {
    if (!pop) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closePop(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pop, closePop]);

  // ---- command bar metrics ----
  const bestMove = currentNode.analysis?.moves?.[0] ?? null;
  // "快速复盘" matches the command bar's name for the same operation;
  // avoid exposing MCTS jargon in one surface and not the other.
  const dashboardFastMctsTitle = isGameAnalysisRunning
    ? t('common.stopGameReview')
    : t('common.runFastReviewTitle');
  const dashboardFastMctsLabel = isGameAnalysisRunning ? t('analysis.stopGameAnalysis') : t('common.runFastReview');

  const sectionHead = (
    key: keyof typeof sections,
    title: string,
    iconName: IconName,
    actions?: React.ReactNode
  ) => (
    <div
      role="button"
      tabIndex={0}
      className="section-head"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('.saction')) return;
        setSections((s) => ({ ...s, [key]: !s[key] }));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSections((s) => ({ ...s, [key]: !s[key] }));
        }
      }}
    >
      <span className="chev"><Icon name="chevR" size={13} /></span>
      <span style={{ color: 'var(--muted)', display: 'inline-flex' }}><Icon name={iconName} size={13} /></span>
      <span className="stitle"><span className="seyebrow">{title}</span></span>
      {actions ? <span className="saction">{actions}</span> : null}
    </div>
  );

  // ---- overlay toggle helper ----
  const overlayBtn = (
    keyName: DashboardOverlayKey,
    label: string,
    iconName: IconName,
    disabled?: boolean
  ) => {
    const on = !!settings[keyName];
    const overlayName = t(DASHBOARD_OVERLAY_NAME_KEYS[keyName]);
    const overlayActionLabel = on ? t('analysis.hideOverlay', { name: overlayName }) : t('analysis.showOverlay', { name: overlayName });
    const topMovesHiddenByPolicy = keyName === 'analysisShowHints' && disabled;
    const overlayLabel = topMovesHiddenByPolicy
      ? t('analysis.heatmapHidesTopMoveHints')
      : overlayActionLabel;
    const overlayTitle = topMovesHiddenByPolicy
      ? t('analysis.heatmapShownTopMoveHintsHidden')
      : overlayActionLabel;
    return (
      <button
        type="button"
        className={`pbtn${on ? ' on' : ''}`}
        disabled={disabled}
        aria-pressed={on}
        aria-label={overlayLabel}
        title={overlayTitle}
        onClick={() => updateControls({ [keyName]: !on } as Partial<AnalysisControlsState>)}
      >
        <Icon name={iconName} size={12} />{label}
      </button>
    );
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const items = recentItems.filter((it) => it.type === 'file');
    if (!q) return items;
    return items.filter((it) => it.name.toLowerCase().includes(q));
  }, [recentItems, search]);

  return (
    <div
      className="wk-dashboard"
      data-layout={layoutMode}
      data-library={libraryOpen ? 'open' : 'closed'}
      data-sidebar={sidebarOpen ? 'open' : 'closed'}
      data-focus={focusMode ? t('common.on') : t('common.off')}
      data-gamestrip={gamestripOpen ? 'open' : 'closed'}
      data-commandbar={commandbarOpen ? 'open' : 'closed'}
      data-controlbar={controlbarOpen ? 'open' : 'closed'}
      style={dashboardStyle}
    >
      {/* ============ Header ============ */}
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Katrain <b>Go</b></span>
          {APP_COMMIT_URL ? (
            <a
              href={APP_COMMIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="build-chip"
              title={`Open build commit: ${APP_BUILD_LABEL}`}
              aria-label={`Open build commit ${APP_BUILD_LABEL}`}
              data-dashboard-build-chip="true"
            >
              v{APP_INFO.version}
            </a>
          ) : (
            <span className="build-chip" title={APP_BUILD_LABEL} data-dashboard-build-chip="true">
              v{APP_INFO.version}
            </span>
          )}
        </div>
        <div className="header-divider" />
        <div className="iconcluster" id="wk-file-actions">
          <button type="button" className="iconbtn" title={t('newGame.newGame')} aria-label={t('newGame.newGame')} onClick={onNewGame}><Icon name="plus" /></button>
          <button type="button" className="iconbtn" title={t('engine.openSGFPhotoWeights')} aria-label={t('engine.loadSGFBoardPhotoOrModelWeights')} onClick={onLoadSgf}><Icon name="folder" /></button>
          <button type="button" className="iconbtn" title={t('library.saveSGF')} aria-label={t('library.saveSGF')} onClick={onSaveSgf}><Icon name="save" /></button>
          <button
            type="button"
            className={`iconbtn${pop?.id === 'file' ? ' active' : ''}`}
            title={t('data.moreFileActions')}
            aria-label={t('data.moreFileActions')}
            aria-haspopup="menu"
            aria-expanded={pop?.id === 'file'}
            onClick={(e) => openPop('file', e)}
          >
            <Icon name="dots" />
          </button>
        </div>
        <div className="header-divider shed" />
        <div className="iconcluster" id="wk-util-actions">
          <button type="button" className="iconbtn" title={t('shortcuts.commandPalette')} aria-label={t('shortcuts.commandPalette')} onClick={onCommandPalette}><Icon name="search" /></button>
          <button type="button" className="iconbtn" title={t('common.settings')} aria-label={t('common.settings')} onClick={onSettings}><Icon name="settings" /></button>
          <button
            type="button"
            className={`iconbtn${pop?.id === 'help' ? ' active' : ''}`}
            title={t('common.help')}
            aria-label={t('common.help')}
            aria-haspopup="menu"
            aria-expanded={pop?.id === 'help'}
            onClick={(e) => openPop('help', e)}
          >
            <Icon name="help" />
          </button>
        </div>

        <div className="header-spacer" />

        <LanguageSwitcher
          appLocale={settings.appLocale}
          onLocaleChange={(appLocale) => updateSettings({ appLocale })}
          className="dashboard-language-switcher"
        />

        <button
          type="button"
          className="engine-pill"
          id="wk-engine-pill"
          data-state={engineState}
          aria-haspopup="dialog"
          title={engineMetaTitle}
          onClick={(e) => openPop('engine', e)}
        >
          <span className="dot" />
          <span id="wk-engine-pill-label">{enginePillLabel}</span>
          {/* Model name and hash are developer detail; the pill stays at
              "status · backend" and the popover carries the full identity. */}
          {engineBackend ? (
            <span className="meta" id="wk-engine-pill-meta">
              {formatEngineBackendLabel(engineBackend)}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="analyze-toggle"
          aria-pressed={isContinuousAnalysis}
          onClick={() => {
            if (!isContinuousAnalysis) setMode('analyze');
            toggleContinuousAnalysis();
          }}
        >
          <span className="dot" />
          {t('common.analysis')}
                  </button>
        <EditToolbar topbar />
        <button type="button" className="tbtn" id="wk-view-menu-btn" onClick={(e) => openPop('view', e)}>
          <Icon name="sliders" size={14} /> <span className="vlabel">{t('common.view')}</span>
        </button>
      </header>

      {/* ============ Body ============ */}
      <div className="body" style={{ gridTemplateColumns }}>
        {/* Library */}
        <aside className={`library${libraryPanel ? ' full-library' : ''}${libDrawer ? ' drawer' : ''}${libraryOpen ? ' open' : ''}`}>
          {libraryPanel ?? (
            <>
              <div className="library-head">
                <span className="eyebrow">{t('common.library')}</span>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button type="button" className="iconbtn" title={t('newGame.newGame')} aria-label={t('newGame.newGame')} onClick={onNewGame}><Icon name="plus" size={14} /></button>
                  <button type="button" className="iconbtn drawer-close" title={t('common.close')} aria-label={t('library.closeLibrary')} onClick={() => setLibraryOpen(false)}><Icon name="x" size={14} /></button>
                </div>
              </div>
              <div className="library-search">
                <Icon name="search" />
                <input
                  type="text"
                  placeholder={t('common.searchGames2')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="library-list">
                <div className="library-group">
                  <span className="eyebrow">{t('common.recent')}</span>
                  {filteredItems.length === 0 && (
                    <div className="li-sub" style={{ padding: '6px 8px' }}>{t('common.noSavedGamesYet')}</div>
                  )}
                  {filteredItems.map((it) => {
                    const active = it.id === loadedFileId;
                    const reviewed = !!it.metadata?.result;
                    const grade = reviewed ? 'green' : 'none';
                    return (
                      <button
                        key={it.id}
                        type="button"
                        className={`lib-item${active ? ' active' : ''}`}
                        onClick={() => onOpenRecent(it)}
                      >
                        <div className="li-main">
                          <div className="li-name">{it.name}</div>
                          <div className="li-sub">{it.moveCount} moves{reviewed ? ' · reviewed' : ''}</div>
                        </div>
                        <span className={`grade-chip ${grade}`}>{grade === 'none' ? '—' : grade}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Board column */}
        <main className="board-col">
          {gamestripOpen && (
          <div className="gamestrip">
            <div className="gs-players">
              <div className={`gs-player${currentPlayer === 'black' ? ' to-move' : ''}`}>
                <span className="stone-mini b" />
                <span className="nm">{blackName || t('common.black')}</span>
                {blackRank ? <span className="rk">{blackRank}</span> : null}
                <span className="cap">{capturedWhite} cap</span>
              </div>
              <div className={`gs-player${currentPlayer === 'white' ? ' to-move' : ''}`}>
                <span className="stone-mini w" />
                <span className="nm">{whiteName || t('common.white')}</span>
                {whiteRank ? <span className="rk">{whiteRank}</span> : null}
                <span className="cap">{capturedBlack} cap</span>
              </div>
            </div>
            <span className="gs-sep" />
            <span className="gs-fact gs-fact-primary">{boardSize}×{boardSize}</span>
            <span className="gs-fact">komi <b>{komi}</b></span>
            {handicap > 0 ? <span className="gs-fact">H{handicap}</span> : null}
            <span className="gs-fact">{rules}</span>
            {result ? <span className="gs-result">{result}</span> : null}
            <span className="gs-sep" />
            <div className="gs-file">
              <Icon name="book" size={13} />
              <span className="fn">{loadedFileName || 'Untitled'}</span>
            </div>
            <span className={`gs-save ${dirty ? 'dirty' : 'saved'}`}>
              <Icon name={dirty ? 'alert' : 'check'} size={11} />{dirty ? t('common.unsaved') : 'Saved'}
            </span>
          </div>
          )}

          <div className="board-stage">
            <button
              type="button"
              className={`edge-toggle left${libraryOpen ? ' open' : ''}`}
              title={libraryOpen ? t('library.hideLibrary') : t('library.showLibrary')}
              aria-label={libraryOpen ? t('library.hideLibrary') : t('library.showLibrary')}
              aria-pressed={libraryOpen}
              onClick={toggleLibrary}
            >
              <Icon name={libraryOpen ? 'chevL' : 'chevR'} size={13} />
            </button>
            <button
              type="button"
              className={`edge-toggle top${gamestripOpen ? ' open' : ''}`}
              title={gamestripOpen ? t('common.hideGameInfo') : t('common.showGameInfo')}
              aria-label={gamestripOpen ? t('common.hideGameInfo') : t('common.showGameInfo')}
              aria-pressed={gamestripOpen}
              onClick={() => setGamestripOpen((v) => !v)}
            >
              <Icon name={gamestripOpen ? 'chevU' : 'chevD'} size={13} />
            </button>
            <div className="board-wrap">
              <div className="goban-frame">{board}</div>
            </div>
            {showHero && (
              <div className="hero-card" data-dashboard-hero="true" role="region" aria-label={t('common.getStarted')}>
                <button
                  type="button"
                  className="iconbtn hero-close"
                  title={t('common.close')}
                  aria-label={t('common.dismissGetStarted')}
                  onClick={dismissHero}
                >
                  <Icon name="x" size={13} />
                </button>
                <div className="hero-title">{t('common.getStarted')}</div>
                <div className="hero-sub">{t('board.playAMoveRightOnTheBoardOrBringInAGame')}</div>
                <div className="hero-actions">
                  <button type="button" className="tbtn" onClick={() => { dismissHero(); onNewGame(); }}>
                    <Icon name="plus" size={14} /> {t('newGame.newGame')}
                                      </button>
                  <button type="button" className="tbtn" onClick={() => { dismissHero(); onLoadSgf(); }}>
                    <Icon name="folder" size={14} /> Open SGF
                  </button>
                  <button type="button" className="tbtn" onClick={() => { dismissHero(); onPasteSgf(); }}>
                    <Icon name="clipboard" size={14} /> {t('library.pasteSGFOGS')}
                                      </button>
                  <button type="button" className="tbtn" onClick={() => { dismissHero(); onScanBoard(); }}>
                    <Icon name="camera" size={14} /> From photo
                  </button>
                </div>
                <div className="hero-tips">
                  <span className="hero-tip">
                    Press <kbd>Space</kbd> to start live analysis
                  </span>
                  <span className="hero-tip"><kbd>Tab</kbd> {t('analysis.analysisMode')}</span>
                  <span className="hero-tip"><kbd>?</kbd> {t('shortcuts.allShortcuts')}</span>
                </div>
              </div>
            )}
            <button
              type="button"
              className={`edge-toggle right${sidebarOpen ? ' open' : ''}`}
              title={sidebarOpen ? t('analysis.hideAnalysis') : t('analysis.showAnalysis')}
              aria-label={sidebarOpen ? t('analysis.hideAnalysis') : t('analysis.showAnalysis')}
              aria-pressed={sidebarOpen}
              onClick={toggleSidebar}
            >
              <Icon name={sidebarOpen ? 'chevR' : 'chevL'} size={13} />
            </button>
            <button
              type="button"
              className={`edge-toggle bottom${commandbarOpen ? ' open' : ''}`}
              title={commandbarOpen ? t('common.hideMetrics') : t('common.showMetrics')}
              aria-label={commandbarOpen ? t('common.hideMetrics') : t('common.showMetrics')}
              aria-pressed={commandbarOpen}
              onClick={() => setCommandbarOpen((v) => !v)}
            >
              <Icon name={commandbarOpen ? 'chevD' : 'chevU'} size={13} />
            </button>
          </div>

          {/* Command bar */}
          {commandbarOpen && (
          <div className="commandbar">
            <div className="cb-metrics">
              {showAnalysis ? (
                <>
                  <div className="cb-metric">
                    <div className="k">{t('common.winRate')}</div>
                    <div className="v win">{winRate != null ? `${(winRate * 100).toFixed(1)}%` : '—'}</div>
                    <div className="sub">{winRate != null ? t('analysis.favored', { side: winRate >= 0.5 ? t('common.black') : t('common.white') }) : ''}</div>
                  </div>
                  <div className="cb-metric">
                    <div className="k">{t('common.score')}</div>
                    <div className="v score">{scoreLead != null ? `${scoreLead >= 0 ? 'B+' : 'W+'}${Math.abs(scoreLead).toFixed(1)}` : '—'}</div>
                    <div className="sub">{t('analysis.lead')}</div>
                  </div>
                  <div className="cb-metric">
                    <div className="k">{t('common.bestMove')}</div>
                    <div className="v best">{bestMove ? formatMoveLabel(bestMove.x, bestMove.y, boardSize) : '—'}</div>
                    <div className="sub" title={bestMove ? t('analysis.winRateVisitsTitle', { winRate: (bestMove.winRate * 100).toFixed(1), visits: bestMove.visits }) : undefined}>
                      {bestMove ? t('analysis.winRateVisitsShort', { winRate: (bestMove.winRate * 100).toFixed(0), visits: formatVisitCount(bestMove.visits) }) : ''}
                    </div>
                  </div>
                  <div className="cb-metric">
                    <div className="k">{t('common.played')}</div>
                    <div className="v">
                      {pointsLost != null ? (
                        <><span className="cb-quality-dot" style={{ background: evalColorForPointsLost(pointsLost) }} />{pointsLostLabel}</>
                      ) : '—'}
                    </div>
                    <div className={`sub ${pointsLost != null && pointsLost > 1.5 ? 'delta-bad' : 'delta-good'}`}>
                      {pointsLost != null ? (pointsLost > 0.05 ? t('analysis.pointsLostDelta', { points: pointsLost.toFixed(1) }) : t('analysis.optimal')) : ''}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="cb-metric"><div className="k">{t('common.analysis')}</div><div className="v">{t('common.close')}</div><div className="sub">{t('common.enableToEvaluate')}</div></div>
                  <div className="cb-metric"><div className="k">{t('common.engine')}</div><div className="v">{engineState === 'ready' ? 'Idle' : enginePillLabel}</div><div className="sub">{enginePillLabel}</div></div>
                  <div className="cb-metric"><div className="k">{t('common.captures')}</div><div className="v">{capturedBlack}·{capturedWhite}</div><div className="sub">B · W</div></div>
                </>
              )}
            </div>
          </div>
          )}

          {/* Nav bar */}
          <div className="navbar" data-controlbar={controlbarOpen ? 'open' : 'closed'}>
            <button type="button" className="pass-btn" title={t('common.passLabel')} onClick={passTurn}>{t('common.pass')}</button>
            <div className="navgroup">
              <button type="button" className="navbtn navbtn-pair" title={t('analysis.previousMistake')} aria-label={t('analysis.previousMistake')} onClick={() => findMistake(-1)}><Icon name="chevL" size={11} /><span className="mistake-dot" /></button>
            </div>
            <span className="nav-divider" />
            <div className="navgroup">
              <button type="button" className="navbtn" title={t('common.toStart')} onClick={navigateStart}><Icon name="skipBack" size={15} /></button>
              <button type="button" className="navbtn navbtn-skip" title={t('common.back10')} onClick={jumpBack}><Icon name="fastBack" size={15} /></button>
              <button type="button" className="navbtn" title={t('common.back')} onClick={navigateBack}><Icon name="chevL" size={15} /></button>
            </div>
            <div className="move-counter">
              <span className="mc-label">{t('common.move')}</span>
              <input
                type="number"
                value={moveInputValue}
                aria-label={t('common.move')}
                inputMode="numeric"
                min={0}
                max={totalMoves}
                onChange={(e) => setMoveInputDraft(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const trimmedMove = moveInputValue.trim();
                    const n = Number(trimmedMove);
                    if (trimmedMove && Number.isInteger(n) && n >= 0) navigateToMove(n);
                    setMoveInputDraft(null);
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setMoveInputDraft(null);
                    e.currentTarget.blur();
                  }
                }}
                onBlur={() => setMoveInputDraft(null)}
                onFocus={(e) => {
                  setMoveInputDraft(String(moveCount));
                  e.currentTarget.select();
                }}
              />
              <span>/ {totalMoves}</span>
            </div>
            <div className="navgroup">
              <button type="button" className="navbtn" title={t('common.forward')} onClick={navigateForward}><Icon name="chevR" size={15} /></button>
              <button type="button" className="navbtn navbtn-skip" title={t('common.forward10')} onClick={jumpForward}><Icon name="fastFwd" size={15} /></button>
              <button type="button" className="navbtn" title={t('common.toEnd')} onClick={navigateEnd}><Icon name="skipFwd" size={15} /></button>
            </div>
            <span className="nav-divider" />
            <div className="navgroup">
              <button type="button" className="navbtn navbtn-pair" title={t('analysis.nextMistake')} aria-label={t('analysis.nextMistake')} onClick={() => findMistake(1)}><span className="mistake-dot" /><Icon name="chevR" size={11} /></button>
              <button type="button" className="navbtn" title={t('board.rotateBoard')} onClick={rotateBoard}><Icon name="rotate" size={15} /></button>
              <div className="move-options">
                <button
                  type="button"
                  className={`navbtn move-options-toggle${moveOptionsOpen ? ' active' : ''}`}
                  title={t('common.moveOptions')}
                  aria-label={t('common.moveOptions')}
                  aria-haspopup="dialog"
                  aria-expanded={moveOptionsOpen}
                  onClick={() => setMoveOptionsOpen((open) => !open)}
                >
                  <Icon name="list" size={14} />
                  <span>{t('common.move')}</span>
                </button>
                {moveOptionsOpen && (
                  <div className="move-options-popover" role="dialog" aria-label={t('common.moveOptions')}>
                    <div className="move-options-status">{t('common.moveOf', { current: moveCount, total: totalMoves })}</div>
                    <button
                      type="button"
                      className="move-options-action"
                      disabled={!currentNode.parent}
                      title={t('common.setCurrentMoveAsFirst')}
                      onClick={() => {
                        setMoveOptionsOpen(false);
                        makeCurrentMoveFirst();
                      }}
                    >
                      <Icon name="skipBack" size={13} />
                      <span>{t('common.setCurrentMoveAsFirst')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
            <span className="nav-divider" />
            <div className="board-tools">
              <button
                type="button"
                className={`board-chip${isSelectingRegionOfInterest ? ' on' : ''}`}
                title={t('analysis.selectABoardRegionToAnalyze')}
                onClick={startSelectRegionOfInterest}
              >
                <Icon name="target" size={13} /><span className="bc-label">{t('common.region')}</span>
              </button>
              <button
                type="button"
                className={`board-chip${isInsertMode ? ' on' : ''}`}
                title={t('common.insertMovesIntoTheGameRecord')}
                onClick={toggleInsertMode}
              >
                <Icon name="layers" size={13} /><span className="bc-label">{t('common.insert')}</span>
              </button>
              {boardControls ? <div className="board-extra-tools">{boardControls}</div> : null}
            </div>
            <span className="navbar-spacer" />
            <div className="playactions">
              {mode === 'play' ? (
                <>
                  <button type="button" className="tbtn" title={t('common.undo')} onClick={onUndo}><Icon name="undo" size={14} /><span className="tbtn-label">{t('common.undo')}</span></button>
                  <button type="button" className="tbtn" title={t('common.aiMove')} onClick={onAiMove}><Icon name="bot" size={14} /><span className="tbtn-label">{t('common.aiMove')}</span></button>
                  <button type="button" className="tbtn" style={{ color: 'var(--red)', borderColor: '#f0c4c4' }} title={t('common.resign')} onClick={onResign}><Icon name="flag" size={14} /><span className="tbtn-label">{t('common.resign')}</span></button>
                </>
              ) : (
                <>
                  <button type="button" className="tbtn" title={t('common.aiMove')} onClick={onAiMove}><Icon name="bot" size={14} /><span className="tbtn-label">{t('common.aiMove')}</span></button>
                  <button type="button" className="tbtn primary" title={t('common.playBest')} onClick={onPlayBest}><Icon name="play" size={14} /><span className="tbtn-label">{t('common.playBest')}</span></button>
                </>
              )}
            </div>
            <button
              type="button"
              className="navbar-toggle"
              title={controlbarOpen ? t('common.hideBottomControls') : t('common.showBottomControls')}
              aria-label={controlbarOpen ? t('common.hideBottomControls') : t('common.showBottomControls')}
              aria-expanded={controlbarOpen}
              onClick={() => setControlbarOpen((open) => !open)}
            >
              <Icon name={controlbarOpen ? 'chevD' : 'chevU'} size={13} />
            </button>
          </div>
        </main>

        {/* Analysis sidebar */}
        <aside className={`sidebar${sideDrawer ? ' drawer' : ''}${sidebarOpen ? ' open' : ''}`}>
          <div className="mode-tabs">
            <button type="button" className={`mode-tab${mode === 'play' ? ' active' : ''}`} onClick={() => setMode('play')}>{t('common.play')}</button>
            <button type="button" className={`mode-tab${mode === 'analyze' ? ' active' : ''}`} onClick={() => setMode('analyze')}>{t('common.analysis')}</button>
            <button type="button" className="iconbtn drawer-close" title={t('common.close')} style={{ margin: '6px 6px 6px 0' }} onClick={() => setSidebarOpen(false)}><Icon name="x" size={14} /></button>
          </div>
          <div className="sidebar-scroll">
            {/* Game info */}
            <div className={`section${sections.info ? ' open' : ''}`}>
              {sectionHead('info', t('common.gameInfo'), 'info')}
              <div className="section-body">
                <div className="info-card">
                  <div className="info-title">{loadedFileName || t('common.currentGame')}</div>
                  <div className="info-sub">{boardSize}×{boardSize} · {rules}</div>
                  <div className="info-row"><span className="stone-mini b" /><div><div className="ir-k">{t('common.black')}</div><div className="ir-v">{blackName || t('common.black')} {blackRank}</div></div></div>
                  <div className="info-row"><span className="stone-mini w" /><div><div className="ir-k">{t('common.white')}</div><div className="ir-v">{whiteName || t('common.white')} {whiteRank}</div></div></div>
                  <dl className="info-grid">
                    <div><dt>{t('newGame.komi')}</dt><dd>{komi}</dd></div>
                    <div><dt>{t('common.result')}</dt><dd>{result || '—'}</dd></div>
                  </dl>
                </div>
              </div>
            </div>

            {/* Game tree */}
            <div className={`section${sections.tree ? ' open' : ''}`}>
              {sectionHead('tree', t('common.gameTree'), 'sitemap')}
              <div className="section-body flush">
                {/* Branch switching only appears once the position actually has
                    sibling branches; permanent disabled chevrons read as broken. */}
                <div className="panel-toolbar">
                  {branchInfo.hasBranches && (
                    <>
                      <button type="button" className="pbtn pico" title={t('board.previousBranch')} aria-label={t('board.previousBranch')} onClick={() => switchBranch(-1)}><Icon name="chevD" size={12} /></button>
                      <button type="button" className="pbtn pico" title={t('board.nextBranch')} aria-label={t('board.nextBranch')} onClick={() => switchBranch(1)}><Icon name="chevR" size={12} /></button>
                      <span className="pbtn" style={{ pointerEvents: 'none' }}>
                        <span style={{ color: 'var(--faint)' }}>{t('common.branch')}</span>{' '}
                        <span className="mono" style={{ color: 'var(--ink)' }}>{branchInfo.currentIndex}/{branchInfo.totalBranches}</span>
                      </span>
                    </>
                  )}
                  <button type="button" className="pbtn pico" title={t('board.backToBranchPoint')} aria-label={t('board.backToBranchPoint')} onClick={undoToBranchPoint}><Icon name="levelUp" size={12} /></button>
                  {currentNode.parent ? (
                    <button type="button" className="pbtn pico" title={t('board.makeCurrentBranchMain')} aria-label={t('board.makeCurrentMoveTheMainBranch')} onClick={() => { makeCurrentNodeMainBranch(); toast('Set as main branch', 'success'); }}><Icon name="star" size={12} /></button>
                  ) : null}
                </div>
                <div className="tree-region">
                  <MoveTree />
                </div>
              </div>
            </div>

            {/* Analysis */}
            <div className={`section${sections.analysis ? ' open' : ''}`}>
              {sectionHead('analysis', t('common.analysis'), 'chart', (
                <button
                  type="button"
                  className={`pbtn pico${legendOpen ? ' on' : ''}`}
                  title={legendOpen ? t('common.hideMoveQualityLegend') : t('common.showMoveQualityLegend')}
                  aria-label={legendOpen ? t('common.hideMoveQualityLegend') : t('common.showMoveQualityLegend')}
                  aria-expanded={legendOpen}
                  aria-controls="dashboard-analysis-quality-legend"
                  onClick={(e) => { e.stopPropagation(); setLegendOpen((v) => !v); }}
                ><Icon name="info" size={12} /></button>
              ))}
              <div className="section-body flush">
                {isGameAnalysisRunning && (
                  <div className="progress-wrap" style={{ paddingTop: 12 }}>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${gameAnalysisTotal ? Math.round((gameAnalysisDone / gameAnalysisTotal) * 100) : 0}%` }} />
                    </div>
                    <div className="progress-label">{gameAnalysisDone}/{gameAnalysisTotal} positions · {gameAnalysisType ?? 'analysis'}</div>
                  </div>
                )}
                <div className="graph-wrap">
                  <ScoreWinrateGraph showScore={legend.score} showWinrate={legend.winrate} />
                </div>
                <div className="graph-legend">
                  <button
                    type="button"
                    className="lg"
                    style={{ opacity: legend.winrate ? 1 : 0.4 }}
                    aria-pressed={legend.winrate}
                    aria-label={legend.winrate ? t('analysis.hideWinRateGraph') : t('analysis.showWinRateGraph')}
                    title={legend.winrate ? t('analysis.hideWinRateGraph') : t('analysis.showWinRateGraph')}
                    onClick={() => setLegend((l) => ({ ...l, winrate: !l.winrate }))}
                  >
                    <span className="sw" style={{ background: 'var(--green)' }} />{t('common.winRate')}
                                      </button>
                  <button
                    type="button"
                    className="lg"
                    style={{ opacity: legend.score ? 1 : 0.4 }}
                    aria-pressed={legend.score}
                    aria-label={legend.score ? t('analysis.hideScoreGraph') : t('analysis.showScoreGraph')}
                    title={legend.score ? t('analysis.hideScoreGraph') : t('analysis.showScoreGraph')}
                    onClick={() => setLegend((l) => ({ ...l, score: !l.score }))}
                  >
                    <span className="sw" style={{ background: 'var(--amber)' }} />{t('common.score')}
                                      </button>
                </div>
                {/* Overlay toggles and review actions are analyst tooling; the
                    Play tab stays focused on the game itself. */}
                {mode === 'analyze' && (
                <div className="overlay-row">
                  {overlayBtn('analysisShowChildren', t('common.children'), 'sitemap')}
                  {overlayBtn('analysisShowEval', t('common.dots'), 'circle')}
                  {overlayBtn('analysisShowHints', t('common.topMoves'), 'layers', settings.analysisShowPolicy)}
                  {overlayBtn('analysisShowPolicy', t('analysis.heatmap'), 'grid')}
                  {overlayBtn('analysisShowOwnership', t('common.territory'), 'map')}
                </div>
                )}
                {legendOpen && (
                  <div id="dashboard-analysis-quality-legend" className="qlegend">
                    <div className="eyebrow">{t('analysis.moveQualityPointsLost')}</div>
                    <div className="qgrid">
                      {[
                        [t('analysis.blunder'), 'var(--eval-blunder)', t('analysis.legendRange', { range: '5+' })],
                        [t('analysis.mistake'), 'var(--eval-mistake)', t('analysis.legendRange', { range: '2–5' })],
                        [t('analysis.inaccuracy'), 'var(--eval-inaccuracy)', t('analysis.legendRange', { range: '1–2' })],
                        [t('analysis.slightLoss'), 'var(--eval-slight)', t('analysis.legendRange', { range: '.5–1' })],
                        [t('analysis.good'), 'var(--eval-good)', t('analysis.legendRange', { range: '0–.5' })],
                        [t('common.best'), 'var(--eval-best)', t('analysis.legendRange', { range: '0' })],
                      ].map(([label, color, range]) => (
                        <div className="qi" key={label}>
                          <span className="qd" style={{ background: color }} />
                          <span className="ql">{label}</span>
                          <span className="qr">{range}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {mode === 'analyze' && (
                <div className="overlay-row" style={{ paddingTop: 8 }}>
                  <button
                    type="button"
                    className="pbtn"
                    aria-label={t('analysis.runQuickGraphAnalysis')}
                    title={t('analysis.runQuickGraphAnalysis')}
                    onClick={startQuickGameAnalysis}
                  >
                    <Icon name="chart" size={12} />{t('analysis.quickGraph')}
                  </button>
                  <button
                    type="button"
                    className={`pbtn${isGameAnalysisRunning ? ' danger' : ''}`}
                    aria-label={dashboardFastMctsLabel}
                    title={dashboardFastMctsTitle}
                    onClick={() => (isGameAnalysisRunning ? stopGameAnalysis() : startFastGameAnalysis())}
                  >
                    <Icon name="gauge" size={12} />{isGameAnalysisRunning ? t('common.stop') : t('common.fastReview')}
                  </button>
                  <button
                    type="button"
                    className="pbtn"
                    aria-label={t('analysis.openGameReport')}
                    title={t('analysis.openGameReport')}
                    onClick={onOpenGameReport}
                  >
                    <Icon name="file" size={12} />{t('common.report')}
                                        </button>
                </div>
                )}
                {!showAnalysis && (
                  <div className="coach-card">
                    <div className="cc-title">{t('analysis.analysisIsOff')}</div>
                    Engine evaluation, board overlays and the win-rate graph are paused.
                    <div style={{ paddingTop: 8 }}>
                      <button
                        type="button"
                        className="pbtn"
                        onClick={() => {
                          setMode('analyze');
                          if (!isContinuousAnalysis) toggleContinuousAnalysis();
                        }}
                      >
                        <Icon name="chart" size={12} />Turn on analysis
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Comment / notes */}
            <div className={`section${sections.notes ? ' open' : ''}`}>
              {sectionHead('notes', t('common.comment'), 'comment')}
              <div className="section-body flush">
                <NotesPanel showInfo detailed showNotes />
              </div>
            </div>
          </div>
        </aside>

        {/* drawer scrim */}
        {drawerOpen && (
          <div className="drawer-scrim" onClick={() => { setLibraryOpen(false); setSidebarOpen(false); }} />
        )}
      </div>

      {/* ============ Popovers ============ */}
      {pop && <div className="scrim" onClick={closePop} />}
      {pop?.id === 'engine' && (
        <EnginePopover
          rect={pop.rect}
          engineState={engineState}
          backend={engineBackend}
          model={engineModelLabel}
          cacheSize={analysisCacheSize}
          onClearCache={() => { closePop(); onClearAnalysisCache(); }}
        />
      )}
      {pop?.id === 'file' && (
        <div className="popover menu" style={popoverStyle(pop.rect, 230)} onClick={(e) => e.stopPropagation()}>
          <div className="menu-section-label">{t('common.export')}</div>
          <button type="button" className="menu-item" onClick={() => { closePop(); onCopySgf(); }}>
            <Icon name="copy" size={14} /><span className="mi-label">{t('library.copySGF')}</span>
          </button>
          <button type="button" className="menu-item" onClick={() => { closePop(); onSaveToLibrary(); }}>
            <Icon name="book" size={14} /><span className="mi-label">{t('library.saveToLibrary')}</span>
          </button>
          <div className="menu-divider" />
          <div className="menu-section-label">{t('common.import')}</div>
          <button type="button" className="menu-item" onClick={() => { closePop(); onPasteSgf(); }}>
            <Icon name="clipboard" size={14} /><span className="mi-label">{t('library.pasteSGFOGS')}</span>
          </button>
          <button type="button" className="menu-item" aria-label={t('board.photoBoard')} onClick={() => { closePop(); onScanBoard(); }}>
            <Icon name="camera" size={14} /><span className="mi-label">{t('board.boardFromPhoto')}</span>
          </button>
        </div>
      )}
      {pop?.id === 'help' && (
        <div className="popover menu" style={popoverStyle(pop.rect, 230)} onClick={(e) => e.stopPropagation()}>
          <button type="button" className="menu-item" onClick={() => { closePop(); onKeyboardHelp(); }}>
            <Icon name="keyboard" size={14} /><span className="mi-label">{t('shortcuts.keyboardShortcuts')}</span>
          </button>
          <button type="button" className="menu-item" onClick={() => { closePop(); onAbout(); }}>
            <Icon name="info" size={14} /><span className="mi-label">{t('common.aboutWebKatrain')}</span>
          </button>
          <div className="menu-divider" />
          <a
            className="menu-item"
            href={APP_ISSUE_REPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={t('common.reportAnIssueOnGithub')}
            aria-label={t('common.reportAnIssueOnGithub')}
            data-dashboard-report-issue="true"
            onClick={closePop}
          >
            <Icon name="bug" />
            <span className="mi-label">{t('common.reportAnIssue')}</span>
          </a>
        </div>
      )}
      {pop?.id === 'view' && (
        <ViewMenu
          rect={pop.rect}
          showCoords={settings.showCoordinates}
          onToggleCoords={() => updateSettings({ showCoordinates: !settings.showCoordinates })}
          libraryOpen={libraryOpen}
          sidebarOpen={sidebarOpen}
          onToggleLibrary={toggleLibrary}
          onToggleSidebar={toggleSidebar}
          onSettings={() => { closePop(); onSettings(); }}
          onAbout={() => { closePop(); onAbout(); }}
        />
      )}
    </div>
  );
};

function popoverStyle(rect: DOMRect, width: number): React.CSSProperties {
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  // best-effort: keep on screen
  if (top + 320 > window.innerHeight - 8) top = Math.max(8, rect.top - 326);
  return { left, top };
}

const EnginePopover: React.FC<{
  rect: DOMRect;
  engineState: EngineState;
  backend: string;
  model: string;
  cacheSize: number;
  onClearCache: () => void;
}> = ({ rect, engineState, backend, model, cacheSize, onClearCache }) => {
  const { t } = useTranslation();
  const states: Record<EngineState, [string, string]> = {
    ready: ['Ready', 'var(--green)'],
    running: ['Analyzing', 'var(--live)'],
    loading: ['Loading', 'var(--live)'],
    error: ['Error', 'var(--red)'],
  };
  const [label, color] = states[engineState];
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - 300 - 8));
  return (
    <div className="popover" style={{ left, top: rect.bottom + 6 }} onClick={(e) => e.stopPropagation()}>
      <div className="pop-head"><div className="pop-eyebrow">{t('common.engine')}</div><div className="pop-title">KataGo · in-browser</div></div>
      <div className="engine-detail">
        <dl className="ed-grid">
          <div><dt>{t('common.state')}</dt><dd style={{ color }}>{label}</dd></div>
          <div><dt>{t('engine.backend')}</dt><dd>{backend || 'WebGPU'}</dd></div>
          <div><dt>{t('common.model')}</dt><dd>{model || '—'}</dd></div>
          <div><dt>{t('common.source')}</dt><dd>{t('common.bundled')}</dd></div>
        </dl>
        <div className="ed-row">
          <span style={{ color: 'var(--faint)', fontSize: 12 }}>{t('analysis.cachedPositions')}</span>
          <button type="button" className="pbtn" onClick={onClearCache}><Icon name="trash" size={12} /> {cacheSize}</button>
        </div>
      </div>
    </div>
  );
};

const ViewMenu: React.FC<{
  rect: DOMRect;
  showCoords: boolean;
  onToggleCoords: () => void;
  libraryOpen: boolean;
  sidebarOpen: boolean;
  onToggleLibrary: () => void;
  onToggleSidebar: () => void;
  onSettings: () => void;
  onAbout: () => void;
}> = ({ rect, showCoords, onToggleCoords, libraryOpen, sidebarOpen, onToggleLibrary, onToggleSidebar, onSettings, onAbout }) => {
  const { t } = useTranslation();
  const item = (label: string, on: boolean | null, kbd: string, onClick: () => void, iconName?: IconName) => (
    <button type="button" className={`menu-item${on ? ' on' : ''}`} onClick={onClick}>
      {iconName ? <Icon name={iconName} size={14} /> : null}
      <span className="mi-label">{label}</span>
      {typeof on === 'boolean' ? <span className="mi-state">{on ? t('common.on') : t('common.off')}</span> : null}
      {kbd ? <span className="mi-kbd">{kbd}</span> : null}
    </button>
  );
  return (
    <div className="popover menu" style={popoverStyle(rect, 230)} onClick={(e) => e.stopPropagation()}>
      <div className="menu-section-label">{t('common.display')}</div>
      {item(t('common.coordinates'), showCoords, 'C', onToggleCoords)}
      <div className="menu-divider" />
      <div className="menu-section-label">{t('common.layout')}</div>
      {item(t('common.libraryPanel'), libraryOpen, '[', onToggleLibrary, 'book')}
      {item(t('common.analysisPanel'), sidebarOpen, ']', onToggleSidebar, 'chart')}
      <div className="menu-divider" />
      <div className="menu-section-label">{t('common.more')}</div>
      {item(t('common.settings'), null, '', onSettings, 'settings')}
      {item(t('common.about'), null, '', onAbout, 'info')}
      <div className="menu-divider" />
      {APP_COMMIT_URL ? (
        <a
          href={APP_COMMIT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="menu-build"
          title={`Open build commit: ${APP_BUILD_LABEL}`}
          aria-label={`Open build commit ${APP_BUILD_LABEL}`}
          data-dashboard-build-link="true"
        >
          <Icon name="info" size={12} />
          <span className="menu-build-text">{APP_BUILD_LABEL}</span>
        </a>
      ) : (
        <div className="menu-build" title={APP_BUILD_LABEL}>
          <Icon name="info" size={12} />
          <span className="menu-build-text">{APP_BUILD_LABEL}</span>
        </div>
      )}
    </div>
  );
};
