import React from 'react';
import {
  FaBars,
  FaChevronDown,
  FaChevronLeft,
  FaCopy,
  FaFolderOpen,
  FaVolumeUp,
  FaVolumeMute,
  FaPaste,
  FaSlidersH,
  FaRobot,
  FaPlay,
  FaPlus,
  FaSearch,
  FaStop,
  FaSyncAlt,
  FaTimes,
  FaCog,
  FaSave,
  FaKeyboard,
  FaEllipsisV,
  FaCamera,
  FaTrash,
  FaInfoCircle,
  FaBook,
  FaBolt,
  FaCheck,
  FaPalette,
} from 'react-icons/fa';
import type { GameSettings, RegionOfInterest } from '../../types';
import type { AnalysisControlsState } from './types';
import { EngineStatusBadge, IconButton } from './ui';
import { LanguageSwitcher } from './LanguageSwitcher';
import { EditToolbar } from '../EditToolbar';
import { BOARD_THEME_OPTIONS, getBoardTheme } from '../../utils/boardThemes';
import { UI_THEME_OPTIONS } from '../../utils/uiThemes';
import { useShortcutLabels } from '../../hooks/useShortcutLabels';
import { isFullscreenActive, subscribeFullscreenChange, toggleAppFullscreen } from '../../utils/fullscreen';
import { getQuickNewGameWarning } from '../../utils/quickNewGame';
import { publicUrl } from '../../utils/publicUrl';
import {
  KATAGO_RECOMMENDED_MODEL_ANDROID_PATH,
  KATAGO_RECOMMENDED_MODEL_NAME,
  KATAGO_RECOMMENDED_MODEL_URL,
  KATAGO_SMALL_MODEL_ANDROID_PATH,
  KATAGO_SMALL_MODEL_PATH,
} from '../../engine/katago/modelDefaults';
import { useTranslation } from 'react-i18next';

const TOP_CONTROL_SHORTCUT_IDS = [
  'settings-modal',
  'command-palette',
  'keyboard-help',
  'copy-sgf',
  'paste-sgf',
  'new-game',
  'save-sgf',
  'save-library',
  'open-sgf',
  'toggle-analysis',
  'toggle-children',
  'toggle-eval',
  'toggle-hints',
  'toggle-policy',
  'toggle-territory',
  'toggle-coordinates',
  'toggle-sound',
  'toggle-next-move-preview',
  'toggle-move-numbers',
  'fullscreen',
  'continuous-analysis',
  'analysis-extra',
  'analysis-equalize',
  'analysis-sweep',
  'analysis-alternative',
  'select-region',
  'reset-analysis',
  'ai-move',
  'escape',
  'rotate-board',
  'toggle-insert',
  'selfplay',
  'game-analysis-modal',
  'game-report-modal',
] as const;

type TopControlShortcutId = (typeof TOP_CONTROL_SHORTCUT_IDS)[number];

const stripShortcutSuffix = (title: string): string => title.replace(/\s*\([^)]+\)\s*$/, '');
const VIEW_MENU_UI_THEME_ID = 'top-control-ui-theme';
const VIEW_MENU_BOARD_THEME_ID = 'top-control-board-theme';

interface TopControlBarProps {
  settings: GameSettings;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  regionOfInterest: RegionOfInterest | null;
  setRegionOfInterest: (r: null) => void;
  isInsertMode: boolean;
  isEditMode: boolean;
  isAnalysisMode: boolean;
  toggleAnalysisMode: () => void;
  engineDot: string;
  analysisMenuOpen: boolean;
  setAnalysisMenuOpen: (v: boolean) => void;
  viewMenuOpen: boolean;
  setViewMenuOpen: (v: boolean) => void;
  // Analysis actions
  analyzeExtra: (action: 'extra' | 'equalize' | 'sweep' | 'alternative' | 'stop') => void;
  startSelectRegionOfInterest: () => void;
  resetCurrentAnalysis: () => void;
  clearAnalysisCache: () => void;
  analysisCacheSize: number;
  toggleInsertMode: () => void;
  selfplayToEnd: () => void;
  toggleContinuousAnalysis: () => void;
  makeAiMove: () => void;
  rotateBoard: () => void;
  toggleTeachMode: () => void;
  isTeachMode: boolean;
  // Game analysis
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  gameAnalysisDone: number;
  gameAnalysisTotal: number;
  startQuickGameAnalysis: () => void;
  startFastGameAnalysis: (opts?: { moveRange?: [number, number] | null }) => void;
  stopGameAnalysis: () => void;
  setIsGameAnalysisOpen: (v: boolean) => void;
  setIsGameReportOpen: (v: boolean) => void;
  // Menu callbacks
  onOpenMenu: () => void;
  onQuickNewGame: () => void;
  onNewGame: () => void;
  onSaveSgf: () => void;
  saveTitle?: string;
  onSaveToLibrary: () => void;
  onLoadSgf: () => void;
  onOpenSidePanel: () => void;
  onCopySgf: () => void;
  onPasteSgf: () => void;
  onScanBoard: () => void;
  onSettings: () => void;
  onCommandPalette: () => void;
  onKeyboardHelp: () => void;
  onAbout: () => void;
  winRateLabel?: string | null;
  scoreLeadLabel?: string | null;
  pointsLostLabel?: string | null;
  engineMeta?: string | null;
  engineMetaTitle?: string;
  engineError?: string | null;
  isMobile?: boolean;
}

export const TopControlBar: React.FC<TopControlBarProps> = ({
  settings,
  updateControls,
  updateSettings,
  regionOfInterest,
  setRegionOfInterest,
  isInsertMode,
  isEditMode,
  isAnalysisMode,
  toggleAnalysisMode,
  engineDot,
  analysisMenuOpen,
  setAnalysisMenuOpen,
  viewMenuOpen,
  setViewMenuOpen,
  analyzeExtra,
  startSelectRegionOfInterest,
  resetCurrentAnalysis,
  clearAnalysisCache,
  analysisCacheSize,
  toggleInsertMode,
  selfplayToEnd,
  toggleContinuousAnalysis,
  makeAiMove,
  rotateBoard,
  toggleTeachMode,
  isTeachMode,
  isGameAnalysisRunning,
  gameAnalysisType,
  gameAnalysisDone,
  gameAnalysisTotal,
  startQuickGameAnalysis,
  startFastGameAnalysis,
  stopGameAnalysis,
  setIsGameAnalysisOpen,
  setIsGameReportOpen,
  onOpenMenu,
  onQuickNewGame,
  onNewGame,
  onSaveSgf,
  saveTitle,
  onSaveToLibrary,
  onLoadSgf,
  onOpenSidePanel,
  onCopySgf,
  onPasteSgf,
  onScanBoard,
  onSettings,
  onCommandPalette,
  onKeyboardHelp,
  onAbout,
  winRateLabel,
  scoreLeadLabel,
  pointsLostLabel,
  engineMeta = null,
  engineMetaTitle,
  engineError,
  isMobile = false,
}) => {
  const { t } = useTranslation();
  saveTitle = saveTitle ?? t('library.saveSGF');
  const topIconClass = 'ui-control';
  const shortcutLabels = useShortcutLabels(TOP_CONTROL_SHORTCUT_IDS);
  const withShortcut = (label: string, id: TopControlShortcutId) => `${label} (${shortcutLabels[id]})`;
  const saveControlTitle = withShortcut(stripShortcutSuffix(saveTitle), 'save-sgf');
  const quickNewGameTitle = getQuickNewGameWarning(settings.defaultBoardSize);
  const boardThemeIndex = BOARD_THEME_OPTIONS.findIndex((theme) => theme.value === settings.boardTheme);
  const activeBoardThemeIndex = boardThemeIndex >= 0 ? boardThemeIndex : 0;
  const activeBoardThemeOption = BOARD_THEME_OPTIONS[activeBoardThemeIndex] ?? BOARD_THEME_OPTIONS[0]!;
  const nextBoardThemeOption =
    BOARD_THEME_OPTIONS[(activeBoardThemeIndex + 1) % BOARD_THEME_OPTIONS.length] ?? activeBoardThemeOption;
  const activeBoardTheme = getBoardTheme(activeBoardThemeOption.value);
  const mobileHeaderToggleClass = [
    topIconClass,
    'relative flex items-center justify-center rounded-lg transition-colors touch-manipulation',
    'border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)]',
    'hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');
  const viewMenuButtonRef = React.useRef<HTMLButtonElement>(null);
  const actionsMenuButtonRef = React.useRef<HTMLButtonElement>(null);
  const engineModelButtonRef = React.useRef<HTMLButtonElement>(null);
  const engineModelMenuRef = React.useRef<HTMLDivElement>(null);
  const mobileToolsCloseRef = React.useRef<HTMLButtonElement>(null);
  const viewPopoverId = React.useId();
  const viewPopoverTitleId = React.useId();
  const mobileToolsTitleId = React.useId();
  const actionsPopoverId = React.useId();
  const actionsPopoverTitleId = React.useId();
  const engineModelMenuId = React.useId();
  const [isFullscreen, setIsFullscreen] = React.useState(() => {
    if (typeof document === 'undefined') return false;
    return isFullscreenActive();
  });
  const [engineModelMenuOpen, setEngineModelMenuOpen] = React.useState(false);

  const closeViewMenuWithFocus = React.useCallback((restoreFocus = false) => {
    setViewMenuOpen(false);
    if (restoreFocus && typeof window !== 'undefined') {
      window.setTimeout(() => viewMenuButtonRef.current?.focus({ preventScroll: true }), 0);
    }
  }, [setViewMenuOpen]);

  const closeAnalysisMenuWithFocus = React.useCallback((restoreFocus = false) => {
    setAnalysisMenuOpen(false);
    if (restoreFocus && typeof window !== 'undefined') {
      window.setTimeout(() => actionsMenuButtonRef.current?.focus({ preventScroll: true }), 0);
    }
  }, [setAnalysisMenuOpen]);

  const closeEngineModelMenuWithFocus = React.useCallback((restoreFocus = false) => {
    setEngineModelMenuOpen(false);
    if (restoreFocus && typeof window !== 'undefined') {
      window.setTimeout(() => engineModelButtonRef.current?.focus({ preventScroll: true }), 0);
    }
  }, []);

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const handle = () => setIsFullscreen(isFullscreenActive());
    return subscribeFullscreenChange(handle);
  }, []);

  React.useEffect(() => {
    if (!viewMenuOpen && !analysisMenuOpen && !engineModelMenuOpen) return;
    if (isMobile && viewMenuOpen) {
      mobileToolsCloseRef.current?.focus({ preventScroll: true });
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (analysisMenuOpen) closeAnalysisMenuWithFocus(true);
      if (viewMenuOpen) closeViewMenuWithFocus(true);
      if (engineModelMenuOpen) closeEngineModelMenuWithFocus(true);
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!engineModelMenuOpen) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (engineModelMenuRef.current?.contains(target) || engineModelButtonRef.current?.contains(target)) return;
      closeEngineModelMenuWithFocus(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [
    analysisMenuOpen,
    closeAnalysisMenuWithFocus,
    closeEngineModelMenuWithFocus,
    closeViewMenuWithFocus,
    engineModelMenuOpen,
    isMobile,
    viewMenuOpen,
  ]);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    void toggleAppFullscreen().catch(() => {});
  };
  const cycleBoardTheme = () => updateSettings({ boardTheme: nextBoardThemeOption.value });
  const closeViewMenu = () => setViewMenuOpen(false);
  const closeViewMenuIfMobile = () => {
    if (isMobile) setViewMenuOpen(false);
  };
  const strongModelUrl = __ANDROID_APK_BUILD__
    ? publicUrl(KATAGO_RECOMMENDED_MODEL_ANDROID_PATH)
    : KATAGO_RECOMMENDED_MODEL_URL;
  const smallModelUrl = publicUrl(__ANDROID_APK_BUILD__ ? KATAGO_SMALL_MODEL_ANDROID_PATH : KATAGO_SMALL_MODEL_PATH);
  const activeModelUrl = settings.katagoModelUrl.trim();
  const isKnownEngineModel = activeModelUrl === strongModelUrl || activeModelUrl === smallModelUrl;
  const customModelName = React.useMemo(() => {
    if (activeModelUrl.startsWith('blob:')) return t('engine.uploadedWeights');
    const cleanUrl = activeModelUrl.split('#')[0]?.split('?')[0] ?? activeModelUrl;
    const name = cleanUrl.split('/').pop();
    return name || t('engine.customModel');
  }, [activeModelUrl, t]);
  const engineModelOptions = [
    {
      label: __ANDROID_APK_BUILD__ ? t('common.bundledB18') : t('common.strongB18'),
      description: __ANDROID_APK_BUILD__ ? `APK bundled ${KATAGO_RECOMMENDED_MODEL_NAME}` : t('engine.officialKatagoB18DownloadURL'),
      url: strongModelUrl,
    },
    {
      label: t('engine.smallModel'),
      description: t('engine.bundledLightweightSmokeTestWeights'),
      url: smallModelUrl,
    },
    ...(!isKnownEngineModel
      ? [{
          label: t('common.currentCustom'),
          description: customModelName,
          url: activeModelUrl,
        }]
      : []),
  ];
  const switchEngineModel = (url: string) => {
    updateSettings({ katagoModelUrl: url });
    closeEngineModelMenuWithFocus(true);
  };
  const desktopViewMenu = (
    <div className="grid grid-cols-1 sm:grid-cols-2">
      {/* Settings column */}
      <div className="flex flex-col border-r border-[var(--ui-border)]">
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { toggleFullscreen(); closeViewMenuIfMobile(); }}
        >
          <span>{t('common.fullscreen')}</span><span className="text-xs ui-text-faint">{isFullscreen ? t('common.on') : t('common.off')} · {shortcutLabels.fullscreen}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onCommandPalette(); }}
        >
          <span className="flex items-center gap-2"><FaSearch /> {t('shortcuts.commandPalette')}</span><span className="text-xs ui-text-faint">{shortcutLabels['command-palette']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onSettings(); }}
        >
          <span className="flex items-center gap-2"><FaCog /> {t('common.settings')}</span><span className="text-xs ui-text-faint">{shortcutLabels['settings-modal']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onKeyboardHelp(); }}
        >
          <span className="flex items-center gap-2"><FaKeyboard /> {t('shortcuts.keyboardShortcuts')}</span><span className="text-xs ui-text-faint">{shortcutLabels['keyboard-help']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onAbout(); }}
        >
          <span className="flex items-center gap-2"><FaInfoCircle /> {t('common.about')}</span><span className="text-xs ui-text-faint">{t('common.build')}</span>
        </button>
        <div className="h-px bg-[var(--ui-border)] w-full" />
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { onCopySgf(); closeViewMenuIfMobile(); }}
        >
          <span className="flex items-center gap-2"><FaCopy /> {t('library.copySGF')}</span><span className="text-xs ui-text-faint">{shortcutLabels['copy-sgf']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onPasteSgf(); }}
        >
          <span className="flex items-center gap-2"><FaPaste /> {t('library.pasteSGFOGS2')}</span><span className="text-xs ui-text-faint">{shortcutLabels['paste-sgf']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { onScanBoard(); closeViewMenu(); }}
        >
          <span className="flex items-center gap-2"><FaCamera /> {t('board.photoBoard')}</span><span className="text-xs ui-text-faint">—</span>
        </button>
        <div className="h-px bg-[var(--ui-border)] w-full" />
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ showCoordinates: !settings.showCoordinates }); closeViewMenuIfMobile(); }}
          aria-label={t('settings.coordinatesToggleAria', { state: settings.showCoordinates ? t('common.on2') : t('common.close'), shortcut: shortcutLabels['toggle-coordinates'] })}
        >
          <span>{t('common.coordinates')}</span><span className="text-xs ui-text-faint">{settings.showCoordinates ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-coordinates']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ showNextMovePreview: !settings.showNextMovePreview }); closeViewMenuIfMobile(); }}
          aria-label={t('settings.nextMovePreviewToggleAria', { state: settings.showNextMovePreview ? t('common.on') : t('common.off'), shortcut: shortcutLabels['toggle-next-move-preview'] })}
        >
          <span>{t('common.nextMovePreview')}</span><span className="text-xs ui-text-faint">{settings.showNextMovePreview ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-next-move-preview']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ showMoveNumbers: !settings.showMoveNumbers }); closeViewMenuIfMobile(); }}
          aria-label={t('settings.moveNumbersToggleAria', { state: settings.showMoveNumbers ? t('common.on2') : t('common.close'), shortcut: shortcutLabels['toggle-move-numbers'] })}
        >
          <span>{t('board.moveNumbers')}</span><span className="text-xs ui-text-faint">{settings.showMoveNumbers ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-move-numbers']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ showBoardControls: !settings.showBoardControls }); closeViewMenuIfMobile(); }}
        >
          <span>{t('board.boardControls')}</span><span className="text-xs ui-text-faint">{settings.showBoardControls ? t('common.on') : t('common.off')}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ showAnalysisBar: !settings.showAnalysisBar }); closeViewMenuIfMobile(); }}
          aria-label={t('settings.analysisBarToggleAria', { state: settings.showAnalysisBar ? t('common.on2') : t('common.close') })}
        >
          <span>{t('analysis.analysisBar')}</span><span className="text-xs ui-text-faint">{settings.showAnalysisBar ? t('common.on') : t('common.off')}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateSettings({ soundEnabled: !settings.soundEnabled }); closeViewMenuIfMobile(); }}
          aria-label={t('settings.soundToggleAria', { state: settings.soundEnabled ? t('common.on2') : t('common.close'), shortcut: shortcutLabels['toggle-sound'] })}
        >
          <span className="flex items-center gap-2">{settings.soundEnabled ? <FaVolumeUp /> : <FaVolumeMute />} {t('settings.sound')}</span>
          <span className="text-xs ui-text-faint">{settings.soundEnabled ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-sound']}</span>
        </button>
      </div>

      {/* Overlays and Themes column */}
      <div className="flex flex-col">
        <div className="px-3 py-2 text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider bg-[var(--ui-surface-2)]">{t('analysis.analysisOverlays')}</div>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateControls({ analysisShowChildren: !settings.analysisShowChildren }); closeViewMenuIfMobile(); }}
        >
          <span>{t('common.children')}</span><span className="text-xs ui-text-faint">{settings.analysisShowChildren ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-children']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateControls({ analysisShowEval: !settings.analysisShowEval }); closeViewMenuIfMobile(); }}
        >
          <span>{t('common.dots')}</span><span className="text-xs ui-text-faint">{settings.analysisShowEval ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-eval']}</span>
        </button>
        <button type="button"
          className={['w-full px-3 py-2 text-left flex items-center justify-between', settings.analysisShowPolicy ? 'opacity-50 cursor-not-allowed' : 'hover:bg-[var(--ui-surface-2)]'].join(' ')}
          disabled={settings.analysisShowPolicy}
          onClick={() => { updateControls({ analysisShowHints: !settings.analysisShowHints }); closeViewMenuIfMobile(); }}
        >
          <span>{t('common.topMoves')}</span><span className="text-xs ui-text-faint">{settings.analysisShowHints ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-hints']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateControls({ analysisShowPolicy: !settings.analysisShowPolicy }); closeViewMenuIfMobile(); }}
        >
          <span>{t('analysis.heatmap')}</span><span className="text-xs ui-text-faint">{settings.analysisShowPolicy ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-policy']}</span>
        </button>
        <button type="button"
          className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { updateControls({ analysisShowOwnership: !settings.analysisShowOwnership }); closeViewMenuIfMobile(); }}
        >
          <span>{t('common.territory')}</span><span className="text-xs ui-text-faint">{settings.analysisShowOwnership ? t('common.on') : t('common.off')} · {shortcutLabels['toggle-territory']}</span>
        </button>

        <div className="border-t border-[var(--ui-border)] w-full mt-auto" />
        <div className="px-3 py-2 text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider bg-[var(--ui-surface-2)] w-full">{t('settings.themes')}</div>
        <div className="flex flex-col p-3 gap-3">
          <div>
            <label htmlFor={VIEW_MENU_UI_THEME_ID} className="text-xs ui-text-faint mb-1 block">{t('settings.uiTheme')}</label>
            <select
              id={VIEW_MENU_UI_THEME_ID}
              value={settings.uiTheme}
              onChange={(e) => { updateSettings({ uiTheme: e.target.value as GameSettings['uiTheme'] }); closeViewMenuIfMobile(); }}
              className="w-full ui-input border rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              {UI_THEME_OPTIONS.map((theme) => <option key={theme.value} value={theme.value}>{theme.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={VIEW_MENU_BOARD_THEME_ID} className="text-xs ui-text-faint mb-1 block">{t('board.boardTheme')}</label>
            <select
              id={VIEW_MENU_BOARD_THEME_ID}
              value={settings.boardTheme}
              onChange={(e) => { updateSettings({ boardTheme: e.target.value as GameSettings['boardTheme'] }); closeViewMenuIfMobile(); }}
              className="w-full ui-input border rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              {BOARD_THEME_OPTIONS.map((theme) => <option key={theme.value} value={theme.value}>{theme.label}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  );

  const mobileToolsGridBtn = "flex flex-col items-center justify-center p-3 gap-1.5 hover:bg-[var(--ui-surface-2)] text-center transition-colors";
  const mobileToolsMenu = (
    <div className="flex flex-col gap-4 p-4">
      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-xl overflow-hidden shadow-sm">
        <div className="px-3 py-2 bg-[var(--ui-surface-2)] border-b border-[var(--ui-border)] text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.aiTools')}</div>
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y divide-[var(--ui-border)] [&>button:nth-child(-n+2)]:border-t-0">
          <button type="button" className={mobileToolsGridBtn} onClick={() => { analyzeExtra('extra'); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('analysis.extraAnalysis')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['analysis-extra']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { analyzeExtra('equalize'); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('common.equalize')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['analysis-equalize']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { analyzeExtra('sweep'); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('common.sweep')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['analysis-sweep']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { analyzeExtra('alternative'); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('common.alternative')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['analysis-alternative']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { startSelectRegionOfInterest(); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('common.selectRegion')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['select-region']}</span>
          </button>
          {regionOfInterest && (
            <button type="button" className={`${mobileToolsGridBtn} text-[var(--ui-danger)]`} onClick={() => { setRegionOfInterest(null); closeViewMenu(); }}>
              <FaTimes size={18} />
              <span className="text-sm font-medium">{t('common.clearRegion')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-xl overflow-hidden shadow-sm">
        <div className="px-3 py-2 bg-[var(--ui-surface-2)] border-b border-[var(--ui-border)] text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.gameControl')}</div>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--ui-border)] [&>button:nth-child(-n+2)]:border-t-0">
          <button type="button" className={mobileToolsGridBtn} onClick={() => { toggleContinuousAnalysis(); closeViewMenu(); }}>
            <FaRobot size={18} className={isAnalysisMode ? "text-[var(--ui-accent)]" : "text-[var(--ui-text-muted)]"} />
            <span className="text-sm font-medium">{t('analysis.continuousAnalysis')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['continuous-analysis']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { makeAiMove(); closeViewMenu(); }}>
            <FaPlay size={18} className="text-[var(--ui-success)]" />
            <span className="text-sm font-medium">{t('common.aiMove')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['ai-move']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { toggleInsertMode(); closeViewMenu(); }}>
            <FaPlay size={18} className={isInsertMode ? "text-[var(--ui-accent)]" : "text-[var(--ui-text-muted)]"} />
            <span className="text-sm font-medium">{t('common.insertMode')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['toggle-insert']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { selfplayToEnd(); closeViewMenu(); }}>
            <FaPlay size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('engine.selfplayToEnd')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels.selfplay}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { rotateBoard(); closeViewMenu(); }}>
            <FaSyncAlt size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('board.rotateBoard')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['rotate-board']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { onScanBoard(); closeViewMenu(); }}>
            <FaCamera size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('board.photoBoard')}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { toggleTeachMode(); closeViewMenu(); }}>
            <FaRobot size={18} className={isTeachMode ? "text-[var(--ui-accent)]" : "text-[var(--ui-text-muted)]"} />
            <span className="text-sm font-medium">{t('lessons.teachMode')}</span>
          </button>
        </div>
      </div>

      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-xl overflow-hidden shadow-sm">
        <div className="px-3 py-2 bg-[var(--ui-surface-2)] border-b border-[var(--ui-border)] text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.report')}</div>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--ui-border)] [&>button:nth-child(-n+2)]:border-t-0">
          <button type="button" className={mobileToolsGridBtn} onClick={() => { if (isGameAnalysisRunning && gameAnalysisType === 'quick') stopGameAnalysis(); else startQuickGameAnalysis(); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{isGameAnalysisRunning && gameAnalysisType === 'quick' ? t('common.stop') : t('common.quickGraph')}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { if (isGameAnalysisRunning && gameAnalysisType === 'fast') stopGameAnalysis(); else startFastGameAnalysis(); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{isGameAnalysisRunning && gameAnalysisType === 'fast' ? t('common.stop') : t('common.fastReview')}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { setIsGameAnalysisOpen(true); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">Re-analyze</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['game-analysis-modal']}</span>
          </button>
          <button type="button" className={mobileToolsGridBtn} onClick={() => { setIsGameReportOpen(true); closeViewMenu(); }}>
            <FaRobot size={18} className="text-[var(--ui-text-muted)]" />
            <span className="text-sm font-medium">{t('analysis.gameReport')}</span>
            <span className="text-[11px] ui-text-faint">{shortcutLabels['game-report-modal']}</span>
          </button>
        </div>
      </div>

      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-xl overflow-hidden shadow-sm">
        <div className="px-3 py-2 bg-[var(--ui-surface-2)] border-b border-[var(--ui-border)] text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('layout.viewOptions')}</div>
        <div className="flex flex-col">
          {desktopViewMenu}
        </div>
      </div>
    </div>
  );

  return (
    <div className="ui-bar ui-bar-height ui-bar-pad border-b flex flex-nowrap items-center gap-1 sm:gap-2 select-none overflow-visible min-w-0 w-full max-w-full">
      {/* Mobile menu */}
      <div className="lg:hidden shrink-0">
        <IconButton title={t('common.menu')} onClick={onOpenMenu} className={topIconClass}>
          <FaBars />
        </IconButton>
      </div>

      {/* Desktop file actions */}
      <div className="hidden lg:flex items-center gap-1 shrink-0">
        <IconButton title={quickNewGameTitle} onClick={onQuickNewGame} className={topIconClass}>
          <FaBolt />
        </IconButton>
        <IconButton title={withShortcut(t('newGame.newGame'), 'new-game')} onClick={onNewGame} className={topIconClass}>
          <FaPlus />
        </IconButton>
        <IconButton title={saveControlTitle} onClick={onSaveSgf} className={topIconClass}>
          <FaSave />
        </IconButton>
        <IconButton title={withShortcut(t('library.saveCopyToLibrary'), 'save-library')} onClick={onSaveToLibrary} className={topIconClass}>
          <FaBook />
        </IconButton>
        <IconButton title={withShortcut(t('engine.loadSGFBoardPhotoOrModelWeights'), 'open-sgf')} onClick={onLoadSgf} className={topIconClass}>
          <FaFolderOpen />
        </IconButton>
        <IconButton title={withShortcut(t('library.pasteSGFOGS'), 'paste-sgf')} onClick={onPasteSgf} className={topIconClass}>
          <FaPaste />
        </IconButton>
        <IconButton title={t('board.photoBoard')} onClick={onScanBoard} className={topIconClass}>
          <FaCamera />
        </IconButton>
      </div>

      {/* Divider */}
      <div className="hidden lg:block h-6 w-px bg-[var(--ui-border)] shrink-0" />

      <div className="hidden lg:block flex-1 min-w-2" />

      {/* Engine status */}
      <div className="relative hidden xl:block shrink min-w-0 max-w-[220px]">
        <EngineStatusBadge
          label={engineMeta}
          title={engineMetaTitle ? `${engineMetaTitle}\n\nClick to switch KataGo model.` : t('engine.switchKatagoModel')}
          dotClass={engineDot}
          tone={engineError ? 'error' : 'default'}
          variant="pill"
          showErrorTag={!!engineError}
          className="flex w-full min-w-0"
          maxWidthClassName="max-w-[170px]"
          onClick={() => setEngineModelMenuOpen((open) => !open)}
          ariaControls={engineModelMenuId}
          ariaExpanded={engineModelMenuOpen}
          buttonRef={engineModelButtonRef}
          trailing={<FaChevronDown className={['h-2.5 w-2.5 shrink-0 transition-transform', engineModelMenuOpen ? 'rotate-180' : ''].join(' ')} aria-hidden="true" />}
        />
        {engineModelMenuOpen ? (
          <div
            ref={engineModelMenuRef}
            id={engineModelMenuId}
            role="menu"
            aria-label={t('engine.switchKatagoModel')}
            className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] text-sm text-[var(--ui-text)] shadow-2xl"
          >
            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-muted)] bg-[var(--ui-surface-2)]">
              {t('engine.katagoModel')}
                          </div>
            {engineModelOptions.map((option) => {
              const active = option.url === activeModelUrl;
              return (
                <button
                  key={option.url}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  className={[
                    'w-full px-3 py-2 text-left flex items-start gap-2 hover:bg-[var(--ui-surface-2)]',
                    active ? 'text-[var(--ui-text)] bg-[var(--ui-surface)]' : 'text-[var(--ui-text-muted)]',
                  ].join(' ')}
                  onClick={() => switchEngineModel(option.url)}
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[var(--ui-accent)]">
                    {active ? <FaCheck aria-hidden="true" /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{option.label}</span>
                    <span className="block truncate text-xs text-[var(--ui-text-faint)]" title={option.description}>
                      {option.description}
                    </span>
                  </span>
                </button>
              );
            })}
            <div className="h-px bg-[var(--ui-border)]" />
            <button
              type="button"
              role="menuitem"
              className="w-full px-3 py-2 text-left text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
              onClick={() => {
                closeEngineModelMenuWithFocus(false);
                onSettings();
              }}
            >
              More model settings
            </button>
          </div>
        ) : null}
      </div>

      {/* Analysis badges */}
      <div className="hidden 2xl:flex items-center gap-1.5 text-xs shrink-0">
        {winRateLabel && (
          <div className="px-2 py-0.5 rounded-md ui-success-soft border text-[var(--ui-success)] font-medium">
            Win {winRateLabel}
          </div>
        )}
        {scoreLeadLabel && (
          <div className="px-2 py-0.5 rounded-md bg-[var(--ui-warning-soft)] border border-[var(--ui-warning)] text-[var(--ui-warning)] font-medium">
            Score {scoreLeadLabel}
          </div>
        )}
        {pointsLostLabel && (
          <div className="px-2 py-0.5 rounded-md ui-danger-soft border text-[var(--ui-danger)] font-medium">
            Δ {pointsLostLabel}
          </div>
        )}
      </div>

      {/* Mode badges */}
      <div className="hidden 2xl:flex items-center gap-1.5 shrink-0">
        {regionOfInterest && (
          <button
            type="button"
            className="px-2 py-0.5 rounded-md border ui-success-soft text-xs font-semibold hover:brightness-110 transition-colors"
            title={t('common.regionOfInterestActiveClickToClear')}
            onClick={() => setRegionOfInterest(null)}
          >
            ROI
          </button>
        )}
        {isInsertMode && (
          <div className="px-2 py-0.5 rounded-md border ui-accent-soft text-xs font-semibold">
            {t('common.insert')}
                      </div>
        )}
        {isEditMode && (
          <div className="px-2 py-0.5 rounded-md border border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] text-[var(--ui-warning)] text-xs font-semibold">
            {t('common.edit')}
                      </div>
        )}
      </div>

      <div className="flex items-center gap-1.5" style={{ marginLeft: "auto" }}>
        {isMobile && (
          <EditToolbar isMobile topbar />
        )}
        {isMobile && (
          <button
            type="button"
            className={[
              'min-h-11 px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors',
              isAnalysisMode
                ? 'bg-[var(--ui-accent-soft)] border border-[var(--ui-accent)] text-[var(--ui-accent)] shadow-sm shadow-black/20'
                : 'bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
            ].join(' ')}
            title={withShortcut(t('analysis.toggleAnalysisMode'), 'toggle-analysis')}
            onClick={toggleAnalysisMode}
          >
            <span className={['inline-block h-2 w-2 rounded-full', engineDot].join(' ')} />
            {t('common.analysis')}
                      </button>
        )}
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {isMobile && (
          <>
            <button
              type="button"
              className={mobileHeaderToggleClass}
              onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={settings.soundEnabled ? t('settings.soundOnTapToMuteShortcutAria', { shortcut: shortcutLabels['toggle-sound'] }) : t('settings.soundOffTapToTurnOnShortcutAria', { shortcut: shortcutLabels['toggle-sound'] })}
              aria-pressed={settings.soundEnabled}
              title={settings.soundEnabled ? withShortcut(t('settings.soundOnTapToMute'), 'toggle-sound') : withShortcut(t('settings.soundOffTapToTurnOn'), 'toggle-sound')}
              data-mobile-sound-toggle="true"
            >
              {settings.soundEnabled ? <FaVolumeUp aria-hidden="true" /> : <FaVolumeMute aria-hidden="true" />}
            </button>
            <button
              type="button"
              className={mobileHeaderToggleClass}
              onClick={cycleBoardTheme}
              aria-label={`Board theme: ${activeBoardThemeOption.label}. Tap for ${nextBoardThemeOption.label}.`}
              title={`Board theme: ${activeBoardThemeOption.label}. Tap for ${nextBoardThemeOption.label}.`}
              data-mobile-board-theme-cycle="true"
              data-current-board-theme={activeBoardThemeOption.value}
              data-next-board-theme={nextBoardThemeOption.value}
            >
              <FaPalette aria-hidden="true" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full border shadow-sm"
                style={{
                  backgroundColor: activeBoardTheme.board.backgroundColor,
                  borderColor: activeBoardTheme.board.foregroundColor ?? 'var(--ui-border-strong)',
                }}
              />
            </button>
          </>
        )}
        {!isMobile && (
          <IconButton
            title={t('layout.openSidePanel')}
            onClick={onOpenSidePanel}
            className={[topIconClass, 'lg:hidden'].join(' ')}
          >
            <FaChevronLeft />
          </IconButton>
        )}
        <div className="hidden 2xl:flex items-center gap-1.5">
          <IconButton title={withShortcut(t('shortcuts.commandPalette'), 'command-palette')} onClick={onCommandPalette} className={topIconClass}>
            <FaSearch />
          </IconButton>
          <IconButton title={withShortcut(t('common.settings'), 'settings-modal')} onClick={onSettings} className={topIconClass}>
            <FaCog />
          </IconButton>
          <IconButton title={withShortcut(t('shortcuts.keyboardShortcuts'), 'keyboard-help')} onClick={onKeyboardHelp} className={topIconClass}>
            <FaKeyboard />
          </IconButton>
        </div>
        {!isMobile && (
          <LanguageSwitcher
            appLocale={settings.appLocale}
            onLocaleChange={(appLocale) => updateSettings({ appLocale })}
          />
        )}
        <div className="relative" data-menu-popover>
          {isMobile ? (
            <IconButton
              title={t('common.tools')}
              buttonRef={viewMenuButtonRef}
              onClick={() => {
                setViewMenuOpen(!viewMenuOpen);
                setAnalysisMenuOpen(false);
              }}
              ariaControls={viewPopoverId}
              ariaExpanded={viewMenuOpen}
              ariaHasPopup="dialog"
              className={[topIconClass, 'bg-[var(--ui-surface)] border border-[var(--ui-border)]'].join(' ')}
            >
              <FaEllipsisV size={16} />
            </IconButton>
          ) : (
            <button
              ref={viewMenuButtonRef}
              type="button"
              className="px-2 py-1 rounded-lg sm:px-2.5 sm:py-1.5 bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap"
              onClick={() => {
                setViewMenuOpen(!viewMenuOpen);
                setAnalysisMenuOpen(false);
              }}
              title={t('layout.viewOptions')}
              aria-haspopup="dialog"
              aria-expanded={viewMenuOpen}
              aria-controls={viewPopoverId}
            >
              <FaSlidersH size={14} /> {t('common.view')} <FaChevronDown size={10} className="opacity-80" />
            </button>
          )}
          {viewMenuOpen && (
            isMobile ? (
              <div
                id={viewPopoverId}
                className="fixed inset-0 z-50"
                role="dialog"
                aria-modal="true"
                aria-labelledby={mobileToolsTitleId}
                data-mobile-tools-dialog="true"
              >
                <button type="button"
                  className="absolute inset-0 bg-black/70"
                  onClick={() => closeViewMenuWithFocus(true)}
                  aria-label={t('common.closeTools')}
                />
                <div className="absolute inset-0 ui-panel overflow-y-auto overscroll-contain mobile-safe-inset mobile-safe-area-bottom">
                  <div className="ui-bar ui-bar-height ui-bar-pad border-b flex items-center justify-between">
                    <div id={mobileToolsTitleId} className="text-sm font-semibold">{t('common.tools')}</div>
                    <button
                      ref={mobileToolsCloseRef}
                      type="button"
                      className="ui-control flex items-center justify-center rounded-lg hover:bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                      onClick={() => closeViewMenuWithFocus(true)}
                      aria-label={t('common.closeTools')}
                      title={t('common.closeTools')}
                    >
                      <FaTimes />
                    </button>
                  </div>
                  <div className="pb-6">
                    {mobileToolsMenu}
                  </div>
                </div>
              </div>
            ) : (
              <div
                id={viewPopoverId}
                className="absolute right-0 top-full mt-2 w-[512px] ui-panel border rounded-lg shadow-xl overflow-hidden z-50"
                role="dialog"
                aria-modal="false"
                aria-labelledby={viewPopoverTitleId}
                data-top-view-menu="true"
              >
                <div id={viewPopoverTitleId} className="sr-only">{t('layout.viewOptions')}</div>
                {desktopViewMenu}
              </div>
            )
          )}
        </div>
        {!isMobile && (
          <EditToolbar topbar />
        )}
        {!isMobile && (
          <button
            type="button"
            className={[
              'px-2 py-1 rounded-lg sm:px-2.5 sm:py-1.5 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap',
              isAnalysisMode
                ? 'bg-[var(--ui-accent-soft)] border border-[var(--ui-accent)] text-[var(--ui-accent)] shadow-sm shadow-black/20'
                : 'bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
            ].join(' ')}
            title={withShortcut(t('analysis.toggleAnalysisMode'), 'toggle-analysis')}
            onClick={toggleAnalysisMode}
          >
            <span className={['inline-block h-2 w-2 rounded-full', engineDot].join(' ')} />
            {t('common.analysis')}
                      </button>
        )}

        {!isMobile && (
          <div className="relative" data-menu-popover>
            <button
              ref={actionsMenuButtonRef}
              type="button"
              className="px-2 py-1 rounded-lg sm:px-2.5 sm:py-1.5 bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap"
              onClick={() => {
                setAnalysisMenuOpen(!analysisMenuOpen);
                setViewMenuOpen(false);
              }}
              title={t('analysis.analysisActions')}
              aria-haspopup="dialog"
              aria-expanded={analysisMenuOpen}
              aria-controls={actionsPopoverId}
            >
              {t('common.actions')} <FaChevronDown size={10} className="opacity-80" />
            </button>
            {analysisMenuOpen && (
              <div
                id={actionsPopoverId}
                className="absolute right-0 top-full mt-2 w-[480px] ui-panel border rounded-lg shadow-xl overflow-hidden z-50 grid grid-cols-2 divide-x divide-[var(--ui-border)]"
                role="dialog"
                aria-modal="false"
                aria-labelledby={actionsPopoverTitleId}
                data-top-actions-menu="true"
              >
                <div id={actionsPopoverTitleId} className="sr-only">{t('analysis.analysisActions')}</div>
                {/* Column 1 */}
                <div className="flex flex-col">
                  <div className="border-b border-[var(--ui-border)] px-3 py-2 bg-[var(--ui-surface-2)]">
                    <div className="text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.aiTools')}</div>
                  </div>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { analyzeExtra('extra'); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('analysis.extraAnalysis')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['analysis-extra']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { analyzeExtra('equalize'); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.equalize')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['analysis-equalize']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { analyzeExtra('sweep'); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.sweep')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['analysis-sweep']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { analyzeExtra('alternative'); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.alternative')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['analysis-alternative']}</span>
                  </button>

                  <div className="h-px bg-[var(--ui-border)] w-full mt-auto" />
                  <div className="border-b border-[var(--ui-border)] px-3 py-2 bg-[var(--ui-surface-2)]">
                    <div className="text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.regionControl')}</div>
                  </div>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { startSelectRegionOfInterest(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.selectRegion')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['select-region']}</span>
                  </button>
                  {regionOfInterest && (
                    <button type="button"
                      className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                      onClick={() => { setRegionOfInterest(null); setAnalysisMenuOpen(false); }}
                    >
                      <span className="flex items-center gap-2"><FaTimes /> {t('common.clearRegion')}</span>
                      <span className="text-xs ui-text-faint">—</span>
                    </button>
                  )}

                  <div className="h-px bg-[var(--ui-border)] w-full" />
                  <div className="border-b border-[var(--ui-border)] px-3 py-2 bg-[var(--ui-surface-2)]">
                    <div className="text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('engine.engineControl')}</div>
                  </div>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { toggleContinuousAnalysis(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('analysis.continuousAnalysis')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['continuous-analysis']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { makeAiMove(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaPlay /> {t('common.aiMove')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['ai-move']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { analyzeExtra('stop'); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaStop /> {t('analysis.stopAnalysis')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels.escape}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { rotateBoard(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaSyncAlt /> {t('board.rotateBoard')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['rotate-board']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { toggleTeachMode(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('lessons.teachMode')}</span>
                    <span className="text-xs ui-text-faint">{isTeachMode ? t('common.on') : t('common.off')}</span>
                  </button>
                </div>

                {/* Column 2 */}
                <div className="flex flex-col">
                  <div className="border-b border-[var(--ui-border)] px-3 py-2 bg-[var(--ui-surface-2)]">
                    <div className="text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('analysis.gameAnalysis')}</div>
                  </div>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { resetCurrentAnalysis(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaStop /> {t('analysis.resetAnalysis')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['reset-analysis']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={() => { clearAnalysisCache(); setAnalysisMenuOpen(false); }}
                    disabled={analysisCacheSize === 0 || isGameAnalysisRunning}
                    title={
                      analysisCacheSize > 0
                        ? `Clear ${analysisCacheSize} cached ${analysisCacheSize === 1 ? 'analysis' : 'analyses'}`
                        : t('analysis.noCachedAnalysis')
                    }
                  >
                    <span className="flex items-center gap-2"><FaTrash /> {t('analysis.clearAnalysisCache')}</span>
                    <span className="text-xs ui-text-faint">{analysisCacheSize > 0 ? analysisCacheSize : '—'}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { toggleInsertMode(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaPlay /> {t('common.insertMode')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['toggle-insert']} · {isInsertMode ? t('common.on') : t('common.off')}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { selfplayToEnd(); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaPlay /> {t('engine.selfplayToEnd')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels.selfplay}</span>
                  </button>

                  <div className="h-px bg-[var(--ui-border)] w-full mt-auto" />
                  <div className="border-b border-[var(--ui-border)] px-3 py-2 bg-[var(--ui-surface-2)]">
                    <div className="text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider">{t('common.report')}</div>
                  </div>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => {
                      if (isGameAnalysisRunning && gameAnalysisType === 'quick') stopGameAnalysis();
                      else startQuickGameAnalysis();
                      setAnalysisMenuOpen(false);
                    }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {isGameAnalysisRunning && gameAnalysisType === 'quick' ? t('analysis.stopQuickAnalysis') : t('analysis.analyzeGameQuickGraph')}</span>
                    <span className="text-xs ui-text-faint">{isGameAnalysisRunning && gameAnalysisType === 'quick' ? `${gameAnalysisDone}/${gameAnalysisTotal}` : '—'}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => {
                      if (isGameAnalysisRunning && gameAnalysisType === 'fast') stopGameAnalysis();
                      else startFastGameAnalysis();
                      setAnalysisMenuOpen(false);
                    }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {isGameAnalysisRunning && gameAnalysisType === 'fast' ? t('analysis.stopFastAnalysis') : t('analysis.analyzeGameFastReview')}</span>
                    <span className="text-xs ui-text-faint">{isGameAnalysisRunning && gameAnalysisType === 'fast' ? `${gameAnalysisDone}/${gameAnalysisTotal}` : '—'}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { setIsGameAnalysisOpen(true); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.reanalyzeGame')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['game-analysis-modal']}</span>
                  </button>
                  <button type="button"
                    className="w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
                    onClick={() => { setIsGameReportOpen(true); setAnalysisMenuOpen(false); }}
                  >
                    <span className="flex items-center gap-2"><FaRobot /> {t('common.gameReportMenu')}</span>
                    <span className="text-xs ui-text-faint">{shortcutLabels['game-report-modal']}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
