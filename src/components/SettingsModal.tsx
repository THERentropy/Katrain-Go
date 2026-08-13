import React from 'react';
import { shallow } from 'zustand/shallow';
import { useGameStore } from '../store/gameStore';
import { FaBolt, FaCheck, FaGlobe, FaMicrochip, FaPlay, FaStop, FaTimes } from 'react-icons/fa';
import type { GameSettings } from '../types';
import { ENGINE_MAX_TIME_MS, ENGINE_MAX_VISITS } from '../engine/katago/limits';
import {
    KATAGO_RECOMMENDED_MODEL_NAME,
    KATAGO_RECOMMENDED_MODEL_ANDROID_PATH,
    KATAGO_RECOMMENDED_MODEL_SIZE,
    KATAGO_RECOMMENDED_MODEL_UPLOADED,
    KATAGO_RECOMMENDED_MODEL_URL,
    KATAGO_SMALL_MODEL_ANDROID_PATH,
    KATAGO_SMALL_MODEL_PATH,
} from '../engine/katago/modelDefaults';
import { publicUrl } from '../utils/publicUrl';
import { BOARD_THEME_OPTIONS, getBoardTheme } from '../utils/boardThemes';
import { getEngineModelLabel } from '../utils/engineLabel';
import { UI_THEME_OPTIONS } from '../utils/uiThemes';
import { APP_LOCALE_OPTIONS } from '../utils/locales';
import { BOARD_SIZES, createEmptyBoard, getMaxHandicap } from '../utils/boardSize';
import { useShortcutLabels } from '../hooks/useShortcutLabels';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { ShortcutSettingsPanel } from './ShortcutSettingsPanel';
import { POLICY_HEATMAP_METRIC_SELECT_OPTIONS, TOP_MOVE_METRIC_SELECT_OPTIONS } from '../utils/topMoveMetric';
import {
    clearUploadedModelUrl,
    createUploadedModelUrl,
    formatUploadedModelSize,
    getModelFileNameFromUrl,
    getUploadedModelInfo,
    isUploadedModelUrl,
    MAX_BROWSER_MODEL_UPLOAD_LABEL,
    MODEL_UPLOAD_ACCEPT,
    revokeUploadedModelUrl,
    savePersistedUploadedModel,
    syncUploadedModelUrl,
    type UploadedModelInfo,
    validateModelUploadFile,
} from '../utils/modelUpload';
import { copyTextToClipboard } from '../utils/clipboard';
import { fetchBlobWithProgress } from '../utils/downloadProgress';
import {
    getNextSettingsTabId,
    readSettingsActiveTab,
    saveSettingsActiveTab,
    type SettingsTabId,
} from '../utils/settingsTabs';
import { formatEngineBackendLabel } from '../utils/engineStatusSummary';
import {
    detectWebGpuAvailability,
    isKataGoBackendAvailable,
    type BrowserBackendAvailability,
} from '../utils/backendAvailability';
import { getKataGoEngineClient } from '../engine/katago/client';
import {
    KATAGO_BENCHMARK_RUNS,
    resolveKataGoBenchmarkModelUrl,
    summarizeKataGoBenchmark,
    type KataGoBenchmarkSummary,
} from '../engine/katago/benchmark';
import { Trans, useTranslation } from 'react-i18next';

const OFFICIAL_MODELS: Array<{
    label?: string;
    labelKey?: string;
    name: string;
    url: string;
    badge?: string;
    badgeKey?: string;
    uploaded: string;
    size: string;
    downloadAndLoad?: boolean;
    browserLoadable?: boolean;
}> = [
    {
        labelKey: 'common.strongBrowserB18',
        name: KATAGO_RECOMMENDED_MODEL_NAME,
        url: KATAGO_RECOMMENDED_MODEL_URL,
        badgeKey: 'common.optional',
        uploaded: KATAGO_RECOMMENDED_MODEL_UPLOADED,
        size: KATAGO_RECOMMENDED_MODEL_SIZE,
        downloadAndLoad: true,
        browserLoadable: true,
    },
    {
        labelKey: 'common.latestStrongestB40',
        name: 'kata1-zhizi-b40c768nbt-fdx6d',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-zhizi-b40c768nbt-fdx6d.bin.gz',
        badgeKey: 'common.strongest',
        uploaded: '2026-05-02',
        size: '~824 MB',
        browserLoadable: false,
    },
    {
        labelKey: 'common.strongestB28',
        name: 'kata1-zhizi-b28c512nbt-muonfd2',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-zhizi-b28c512nbt-muonfd2.bin.gz',
        badge: 'b28',
        uploaded: '2026-03-22',
        size: '~259 MB',
        browserLoadable: false,
    },
    {
        labelKey: 'common.latestB28',
        name: 'kata1-b28c512nbt-s12763923712-d5805955894',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b28c512nbt-s12763923712-d5805955894.bin.gz',
        badgeKey: 'common.latestB283',
        uploaded: '2026-03-28',
        size: '~259 MB',
        browserLoadable: false,
    },
    {
        label: 'Adam（b28）',
        name: 'kata1-b28c512nbt-adam-s11387M-d5458M',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b28c512nbt-adam-s11387M-d5458M.bin.gz',
        badge: 'Adam',
        uploaded: '2025-10-12',
        size: '~280 MB',
        browserLoadable: false,
    },
];

const MIN_ANALYSIS_VISITS = 16;
const FAST_REVIEW_VISIT_PRESETS = [16, 25, 50, 100] as const;
const SETTINGS_TABS = [
    { id: 'general', labelKey: 'common.general' },
    { id: 'analysis', labelKey: 'common.analysis' },
    { id: 'ai', labelKey: 'engine.aiEngine' },
    { id: 'shortcuts', labelKey: 'shortcuts.shortcuts' },
] as const satisfies ReadonlyArray<{ id: SettingsTabId; labelKey: string }>;

function clampSettingsVisits(value: number): number {
    if (!Number.isFinite(value)) return MIN_ANALYSIS_VISITS;
    return Math.max(MIN_ANALYSIS_VISITS, Math.min(ENGINE_MAX_VISITS, Math.floor(value)));
}

interface SettingsModalProps {
    onClose: () => void;
}

type KataGoBenchmarkPhase = 'idle' | 'warming' | 'measuring' | 'completed' | 'canceled' | 'error';

interface KataGoBenchmarkResult extends KataGoBenchmarkSummary {
    requestedBackend: string;
    actualBackend: string;
    modelName: string;
    warmupMs: number;
}

const ANALYSIS_OVERLAY_SHORTCUT_IDS = [
    'toggle-children',
    'toggle-eval',
    'toggle-hints',
    'toggle-policy',
    'cycle-policy-metric',
    'toggle-territory',
] as const;

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const { t } = useTranslation();
    useEscapeToClose(onClose);
    const {
        settings,
        updateSettings,
        engineBackend,
        engineModelName,
        engineStatus,
        isContinuousAnalysis,
        isGameAnalysisRunning,
        isAiPlaying,
        isSelfplayToEnd,
    } = useGameStore(
        (state) => ({
            settings: state.settings,
            updateSettings: state.updateSettings,
            engineBackend: state.engineBackend,
            engineModelName: state.engineModelName,
            engineStatus: state.engineStatus,
            isContinuousAnalysis: state.isContinuousAnalysis,
            isGameAnalysisRunning: state.isGameAnalysisRunning,
            isAiPlaying: state.isAiPlaying,
            isSelfplayToEnd: state.isSelfplayToEnd,
        }),
        shallow
    );
    const engineModelLabel = getEngineModelLabel(engineModelName, settings.katagoModelUrl);
    const modelUploadInputRef = React.useRef<HTMLInputElement>(null);
    const [copiedUrl, setCopiedUrl] = React.useState<string | null>(null);
    const [downloadingUrl, setDownloadingUrl] = React.useState<string | null>(null);
    const [downloadProgress, setDownloadProgress] = React.useState<number | null>(null);
    const [downloadError, setDownloadError] = React.useState<string | null>(null);
    const [modelUploadError, setModelUploadError] = React.useState<string | null>(null);
    const [uploadedModelInfo, setUploadedModelInfo] = React.useState<UploadedModelInfo | null>(() => getUploadedModelInfo());
    const [webGpuAvailability, setWebGpuAvailability] = React.useState<BrowserBackendAvailability>(() => detectWebGpuAvailability());
    const [benchmarkRunning, setBenchmarkRunning] = React.useState(false);
    const [benchmarkPhase, setBenchmarkPhase] = React.useState<KataGoBenchmarkPhase>('idle');
    const [benchmarkCompletedRuns, setBenchmarkCompletedRuns] = React.useState(0);
    const [benchmarkResult, setBenchmarkResult] = React.useState<KataGoBenchmarkResult | null>(null);
    const [benchmarkError, setBenchmarkError] = React.useState<string | null>(null);
    const benchmarkRunIdRef = React.useRef(0);
    const benchmarkActiveRef = React.useRef(false);
    const benchmarkCanceledRef = React.useRef(false);
    const shortcutLabels = useShortcutLabels(ANALYSIS_OVERLAY_SHORTCUT_IDS);

    const [activeTab, setActiveTab] = React.useState<SettingsTabId>(() => {
        if (typeof window === 'undefined') {
            return 'general';
        }
        return readSettingsActiveTab('general');
    });
    React.useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }
        saveSettingsActiveTab(activeTab);
    }, [activeTab]);
    const focusSettingsTab = (tabId: SettingsTabId) => {
        window.requestAnimationFrame(() => {
            document.getElementById(`tab-${tabId}`)?.focus();
        });
    };
    const DEFAULT_EVAL_THRESHOLDS = [12, 6, 3, 1.5, 0.5, 0];
    const DEFAULT_SHOW_DOTS = [true, true, true, true, true, true];
    const DEFAULT_SAVE_FEEDBACK = [true, true, true, true, false, false];
    const DEFAULT_ANIM_PV_TIME = 0.5;
    const SMALL_MODEL_URL = publicUrl(__ANDROID_APK_BUILD__ ? KATAGO_SMALL_MODEL_ANDROID_PATH : KATAGO_SMALL_MODEL_PATH);
    const RECOMMENDED_MODEL_URL = __ANDROID_APK_BUILD__
        ? publicUrl(KATAGO_RECOMMENDED_MODEL_ANDROID_PATH)
        : KATAGO_RECOMMENDED_MODEL_URL;
    const isUploadedModel = isUploadedModelUrl(settings.katagoModelUrl);
    const sectionClass =
        'rounded-2xl border ui-surface p-4 sm:p-5 shadow-[0_14px_40px_rgba(0,0,0,0.35)]';
    const sectionTitleClass = 'text-xs font-semibold ui-text-muted tracking-[0.12em] uppercase';
    const rowClass = 'flex items-center justify-between gap-4 min-h-11';
    const labelClass = 'text-[var(--ui-text)] text-sm sm:text-base';
    const inputClass =
        'w-full ui-input rounded-lg px-3 py-2 border focus:border-[var(--ui-accent)] outline-none text-sm font-mono';
    const selectClass =
        'w-full ui-input rounded-lg px-3 py-2 border focus:border-[var(--ui-accent)] outline-none text-sm';
    const subtextClass = 'text-xs ui-text-faint leading-relaxed';
    const pillButtonClass =
        'px-3 py-2 rounded-lg ui-surface-2 text-xs font-mono text-[var(--ui-text)] border transition-colors hover:brightness-110';
    const modelCardClass =
        'w-full text-left rounded-lg border px-3 py-2 bg-[var(--ui-surface)] border-[var(--ui-border)] text-[var(--ui-text)]';
    const modelBadgeClass =
        'text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border border-[var(--ui-border)]';
    const modelActionClass =
        'px-2 py-1 text-xs rounded bg-[var(--ui-surface-2)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]';
    const backendCardClass = (active: boolean, available: boolean) => [
        'min-h-20 rounded-lg border px-3 py-3 text-left transition-colors',
        'flex items-start gap-3',
        !available
            ? 'cursor-not-allowed border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-faint)] opacity-70'
            : active
            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]'
            : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
    ].join(' ');

    const UI_DENSITY_OPTIONS: Array<{ value: GameSettings['uiDensity']; label: string; description: string }> = [
        { value: 'compact', label: t('common.compact'), description: t('common.tighterBarsAndSmallerControls') },
        { value: 'comfortable', label: t('common.comfortable'), description: t('common.balancedSizingForMostScreens') },
        { value: 'large', label: t('common.large'), description: t('common.roomierControlsAndText') },
    ];
    const uiThemeMeta = UI_THEME_OPTIONS.find((theme) => theme.value === settings.uiTheme);
    const uiDensityMeta = UI_DENSITY_OPTIONS.find((density) => density.value === settings.uiDensity);
    const appLocaleMeta = APP_LOCALE_OPTIONS.find((locale) => locale.value === settings.appLocale);
    const backendOptions: Array<{
        value: GameSettings['katagoBackend'];
        label: string;
        badge?: string;
        description: string;
        unavailableDescription?: string;
        icon: React.ReactNode;
    }> = [
        {
            value: 'webgpu',
            label: 'WebGPU',
            badge: t('engine.recommended'),
            description: t('engine.fastGpuPath'),
            unavailableDescription: t('engine.notAvailableInThisBrowser'),
            icon: <FaBolt aria-hidden="true" />,
        },
        {
            value: 'npu',
            label: 'NPU',
            badge: t('engine.androidOnly'),
            description: t('engine.npuPath'),
            unavailableDescription: t('engine.npuUnavailable'),
            icon: <FaMicrochip aria-hidden="true" />,
        },
        { value: 'wasm', label: 'WASM', description: t('common.reliableCPUPath'), icon: <FaGlobe aria-hidden="true" /> },
        { value: 'cpu', label: 'CPU', description: t('common.compatibilityPath'), icon: <FaMicrochip aria-hidden="true" /> },
    ];
    const activeBackendLabel = formatEngineBackendLabel(engineBackend ?? settings.katagoBackend);
    const requestedBackendLabel = formatEngineBackendLabel(settings.katagoBackend);
    const isBackendFallback = !!engineBackend && engineBackend !== settings.katagoBackend;
    const focusBackendOption = (value: GameSettings['katagoBackend']) => {
        window.setTimeout(() => {
            document.querySelector<HTMLElement>(`[data-katago-backend-option="${value}"]`)?.focus();
        }, 0);
    };
    const handleBackendOptionKeyDown = (
        event: React.KeyboardEvent<HTMLButtonElement>,
        value: GameSettings['katagoBackend']
    ) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (isKataGoBackendAvailable(value, webGpuAvailability)) {
                updateSettings({ katagoBackend: value });
            }
            return;
        }

        const direction =
            event.key === 'ArrowRight' || event.key === 'ArrowDown'
                ? 1
                : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                    ? -1
                    : 0;
        if (!direction) return;

        event.preventDefault();
        const currentIndex = backendOptions.findIndex((option) => option.value === value);
        let nextOption = backendOptions[(currentIndex + direction + backendOptions.length) % backendOptions.length];
        for (let i = 0; nextOption && i < backendOptions.length; i++) {
            if (isKataGoBackendAvailable(nextOption.value, webGpuAvailability)) break;
            nextOption = backendOptions[(backendOptions.indexOf(nextOption) + direction + backendOptions.length) % backendOptions.length];
        }
        if (!nextOption) return;
        updateSettings({ katagoBackend: nextOption.value });
        focusBackendOption(nextOption.value);
    };
    const maxHandicap = getMaxHandicap(settings.defaultBoardSize);
    const boardThemeChoices = React.useMemo(
        () => BOARD_THEME_OPTIONS.map((theme) => ({ ...theme, config: getBoardTheme(theme.value) })),
        []
    );

    React.useEffect(() => {
        syncUploadedModelUrl(settings.katagoModelUrl);
    }, [settings.katagoModelUrl]);

    React.useEffect(() => {
        setWebGpuAvailability(detectWebGpuAvailability());
    }, []);

    React.useEffect(() => {
        setUploadedModelInfo(isUploadedModel ? getUploadedModelInfo() : null);
    }, [isUploadedModel, settings.katagoModelUrl]);

    React.useEffect(() => () => {
        benchmarkCanceledRef.current = true;
        benchmarkActiveRef.current = false;
        benchmarkRunIdRef.current += 1;
    }, []);

    const benchmarkBlocked =
        engineStatus === 'loading' ||
        isContinuousAnalysis ||
        isGameAnalysisRunning ||
        isAiPlaying ||
        isSelfplayToEnd;

    const handleBenchmarkAction = async () => {
        if (benchmarkActiveRef.current) {
            benchmarkCanceledRef.current = true;
            return;
        }
        if (benchmarkBlocked) return;

        benchmarkActiveRef.current = true;
        benchmarkCanceledRef.current = false;
        const runId = benchmarkRunIdRef.current + 1;
        benchmarkRunIdRef.current = runId;
        setBenchmarkRunning(true);
        setBenchmarkPhase('warming');
        setBenchmarkCompletedRuns(0);
        setBenchmarkResult(null);
        setBenchmarkError(null);

        const requestedBackend = settings.katagoBackend;
        const modelUrl = resolveKataGoBenchmarkModelUrl(settings.katagoModelUrl);
        const engine = getKataGoEngineClient();
        const benchmarkBoard = createEmptyBoard(19);
        const evaluate = () => engine.evaluate({
            modelUrl,
            backend: requestedBackend,
            board: benchmarkBoard,
            currentPlayer: 'black',
            moveHistory: [],
            komi: 6.5,
            rules: 'japanese',
        });
        const now = () => performance.now();

        try {
            const warmupStart = now();
            await evaluate();
            const warmupMs = now() - warmupStart;
            if (benchmarkRunIdRef.current !== runId) return;
            if (benchmarkCanceledRef.current) {
                setBenchmarkPhase('canceled');
                return;
            }

            setBenchmarkPhase('measuring');
            const samplesMs: number[] = [];
            for (let index = 0; index < KATAGO_BENCHMARK_RUNS; index += 1) {
                const sampleStart = now();
                await evaluate();
                samplesMs.push(now() - sampleStart);
                if (benchmarkRunIdRef.current !== runId) return;
                setBenchmarkCompletedRuns(index + 1);
                if (benchmarkCanceledRef.current) {
                    setBenchmarkPhase('canceled');
                    return;
                }
            }

            const engineInfo = engine.getEngineInfo();
            setBenchmarkResult({
                ...summarizeKataGoBenchmark(samplesMs),
                requestedBackend: formatEngineBackendLabel(requestedBackend),
                actualBackend: formatEngineBackendLabel(engineInfo.backend ?? requestedBackend),
                modelName: engineInfo.modelName ?? getModelFileNameFromUrl(modelUrl),
                warmupMs,
            });
            setBenchmarkPhase('completed');
        } catch (error) {
            if (benchmarkRunIdRef.current !== runId) return;
            setBenchmarkError(error instanceof Error ? error.message : String(error));
            setBenchmarkPhase('error');
        } finally {
            if (benchmarkRunIdRef.current === runId) {
                benchmarkActiveRef.current = false;
                setBenchmarkRunning(false);
            }
        }
    };

    const uploadedModelSavedLabel = uploadedModelInfo?.updatedAt
        ? new Date(uploadedModelInfo.updatedAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
        : null;

    const handleModelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setModelUploadError(null);
        const error = validateModelUploadFile(file);
        if (error) {
            setModelUploadError(error);
            event.target.value = '';
            return;
        }
        try {
            updateSettings({ katagoModelUrl: createUploadedModelUrl(file, settings.katagoModelUrl) });
            const persisted = await savePersistedUploadedModel(file);
            setUploadedModelInfo(getUploadedModelInfo());
            if (!persisted) {
                setModelUploadError(t('engine.uploadSessionOnlyWarning'));
            }
        } catch (uploadError) {
            setModelUploadError(uploadError instanceof Error ? uploadError.message : t('engine.couldNotLoadThisModelFile'));
        }
        event.target.value = '';
    };

    const handleCopyUrl = async (url: string) => {
        const onCopied = () => {
            setCopiedUrl(url);
            window.setTimeout(() => {
                setCopiedUrl((current) => (current === url ? null : current));
            }, 2000);
        };

        if (await copyTextToClipboard(url)) {
            onCopied();
        }
    };

    const handleClearUpload = () => {
        if (!isUploadedModel) return;
        setModelUploadError(null);
        setUploadedModelInfo(null);
        updateSettings({ katagoModelUrl: clearUploadedModelUrl(SMALL_MODEL_URL) });
    };

    const handleDownloadAndLoad = async (url: string) => {
        if (downloadingUrl) return;
        setDownloadError(null);
        setDownloadProgress(null);
        setDownloadingUrl(url);
        try {
            revokeUploadedModelUrl();
            const blob = await fetchBlobWithProgress(url, ({ percent }) => setDownloadProgress(percent));
            const downloadedFile = new File([blob], getModelFileNameFromUrl(url), { type: blob.type });
            updateSettings({ katagoModelUrl: createUploadedModelUrl(downloadedFile, settings.katagoModelUrl) });
            const persisted = await savePersistedUploadedModel(downloadedFile);
            setUploadedModelInfo(getUploadedModelInfo());
            if (!persisted) {
                setDownloadError(t('engine.downloadSessionOnlyWarning'));
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : t('data.downloadFailed');
            const hint = message.toLowerCase().includes('failed to fetch')
                ? t('engine.downloadBlockedCorsHint')
                : message;
            setDownloadError(hint);
        } finally {
            setDownloadingUrl(null);
            setDownloadProgress(null);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-6 mobile-safe-inset mobile-safe-area-bottom">
            <div
                className="settings-modal w-full max-w-[960px] h-[92dvh] sm:h-auto sm:max-h-[92dvh] ui-panel rounded-2xl shadow-2xl border overflow-hidden flex flex-col"
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-title"
            >
                <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-4 border-b ui-bar backdrop-blur">
                    <h2 id="settings-title" className="text-lg sm:text-xl font-semibold text-[var(--ui-text)]">{t('common.settings')}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="ui-text-muted hover:text-[var(--ui-text)] transition-colors"
                        aria-label={t('settings.closeSettings')}
                    >
                        <FaTimes />
                    </button>
                </div>
                <div className="px-4 sm:px-6 py-5 flex flex-col flex-1 overflow-hidden">  
                    {/* Tab Navigation */}  
                    <div className="settings-tabs flex w-full min-w-0 border-b mb-5"
                        role="tablist"
                        aria-orientation="horizontal"
                    >
                        {SETTINGS_TABS.map((tab) => {
                            const isActive = activeTab === tab.id;
                            return (
                                <button type="button"
                                    key={tab.id}
                                    id={`tab-${tab.id}`}
                                    role="tab"
                                    aria-selected={isActive}
                                    aria-controls={`panel-${tab.id}`}
                                    tabIndex={isActive ? 0 : -1}
                                    onClick={() => setActiveTab(tab.id)}
                                    onKeyDown={(e) => {
                                        const nextTabId = getNextSettingsTabId(tab.id, e.key);
                                        if (!nextTabId) return;
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setActiveTab(nextTabId);
                                        focusSettingsTab(nextTabId);
                                    }}
                                    className={`settings-tab min-w-0 flex-1 whitespace-nowrap px-2 py-2 text-sm font-medium transition-colors sm:px-4 ${
                                        isActive
                                            ? 'settings-tab-active border-b-2'
                                            : ''
                                    }`}
                                >
                                    {t(tab.labelKey)}
                                </button>
                            );
                        })}
                    </div>  
                
                    {/* Tab Content */}  
                    <div className="flex-1 overflow-y-auto space-y-6">  
                        {activeTab === 'general' && (  
                            <div
                                id="panel-general"
                                role="tabpanel"
                                aria-labelledby="tab-general"
                                tabIndex={0}
                            >  
                                {/* Appearance Section */}
                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{t('common.appearance')}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-coordinates" className={labelClass}>{t('board.showCoordinates')}</label>
                                            <input
                                                id="settings-show-coordinates"
                                                type="checkbox"
                                                checked={settings.showCoordinates}
                                                onChange={(e) => updateSettings({ showCoordinates: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-next-move-preview" className={labelClass}>{t('common.nextMovePreview')}</label>
                                            <input
                                                id="settings-next-move-preview"
                                                type="checkbox"
                                                checked={settings.showNextMovePreview}
                                                onChange={(e) => updateSettings({ showNextMovePreview: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-move-numbers" className={labelClass}>{t('board.showMoveNumbers')}</label>
                                            <input
                                                id="settings-show-move-numbers"
                                                type="checkbox"
                                                checked={settings.showMoveNumbers}
                                                onChange={(e) => updateSettings({ showMoveNumbers: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-board-controls" className={labelClass}>{t('board.showBoardControls')}</label>
                                            <input
                                                id="settings-show-board-controls"
                                                type="checkbox"
                                                checked={settings.showBoardControls}
                                                onChange={(e) => updateSettings({ showBoardControls: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-fuzzy-stone-placement" className={labelClass}>{t('board.fuzzyStonePlacement')}</label>
                                                <p className={subtextClass}>{t('board.stableKayaStyleStoneOffsetsForAMoreNaturalBoard')}</p>
                                            </div>
                                            <input
                                                id="settings-fuzzy-stone-placement"
                                                type="checkbox"
                                                checked={settings.fuzzyStonePlacement}
                                                onChange={(e) => updateSettings({ fuzzyStonePlacement: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-3">
                                                <div id="settings-board-theme-label" className="ui-text-muted">{t('board.boardTheme')}</div>
                                                <span className="text-xs ui-text-faint">{t('common.kayaStylePreviews')}</span>
                                            </div>
                                            <div
                                                className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                                                role="radiogroup"
                                                aria-labelledby="settings-board-theme-label"
                                                data-board-theme-picker="true"
                                            >
                                                {boardThemeChoices.map((theme) => {
                                                    const selected = settings.boardTheme === theme.value;
                                                    const lineColor = theme.config.board.foregroundColor ?? '#000000';
                                                    const texture = theme.config.board.texture;
                                                    const backgroundImage = [
                                                        texture ? `url("${texture}")` : null,
                                                        `linear-gradient(${lineColor} 1px, transparent 1px)`,
                                                        `linear-gradient(90deg, ${lineColor} 1px, transparent 1px)`,
                                                    ].filter(Boolean).join(', ');
                                                    const backgroundSize = `${texture ? '100% 100%, ' : ''}20% 20%, 20% 20%`;
                                                    const stoneStyle = (player: 'black' | 'white'): React.CSSProperties => {
                                                        const stone = theme.config.stones[player];
                                                        return {
                                                            backgroundColor: stone.backgroundColor,
                                                            backgroundImage: stone.image ? `url("${stone.image}")` : undefined,
                                                            backgroundPosition: 'center',
                                                            backgroundRepeat: 'no-repeat',
                                                            backgroundSize: 'cover',
                                                            border: stone.borderWidth && stone.borderColor ? `${stone.borderWidth} solid ${stone.borderColor}` : undefined,
                                                            boxShadow: stone.shadowColor && stone.shadowColor !== 'transparent'
                                                                ? `${stone.shadowOffsetX ?? '0'} ${stone.shadowOffsetY ?? '0'} ${stone.shadowBlur ?? '0'} ${stone.shadowColor}`
                                                                : undefined,
                                                        };
                                                    };

                                                    return (
                                                        <button
                                                            key={theme.value}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={selected}
                                                            aria-label={t('board.themeAriaLabel', { label: theme.label })}
                                                            data-board-theme-choice={theme.value}
                                                            onClick={() => updateSettings({ boardTheme: theme.value })}
                                                            className={[
                                                                'group rounded-lg border p-2 text-left transition-colors',
                                                                selected
                                                                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]'
                                                                    : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
                                                            ].join(' ')}
                                                        >
                                                            <span
                                                                className="relative mb-2 block h-16 overflow-hidden rounded-md border"
                                                                style={{
                                                                    backgroundColor: theme.config.board.backgroundColor,
                                                                    backgroundImage,
                                                                    backgroundSize,
                                                                    borderColor: theme.config.board.borderColor ?? lineColor,
                                                                }}
                                                                aria-hidden="true"
                                                            >
                                                                <span className="absolute left-[21%] top-[26%] h-4 w-4 rounded-full" style={stoneStyle('black')} />
                                                                <span className="absolute left-[55%] top-[42%] h-4 w-4 rounded-full" style={stoneStyle('white')} />
                                                                <span className="absolute left-[35%] top-[62%] h-4 w-4 rounded-full" style={stoneStyle('black')} />
                                                            </span>
                                                            <span className="flex min-w-0 items-center justify-between gap-2">
                                                                <span className="truncate text-xs font-semibold">{theme.label}</span>
                                                                {selected ? <span className="text-[10px] font-mono text-[var(--ui-accent)]">On</span> : null}
                                                            </span>
                                                            {theme.config.description ? (
                                                                <span
                                                                    className="mt-1 block truncate text-[10px] leading-tight ui-text-faint"
                                                                    title={theme.config.description}
                                                                >
                                                                    {theme.config.description}
                                                                </span>
                                                            ) : null}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-2">
                                                <label htmlFor="settings-default-board-size" className="ui-text-muted block">{t('board.defaultBoardSize')}</label>
                                                <select
                                                    id="settings-default-board-size"
                                                    value={settings.defaultBoardSize}
                                                    onChange={(e) => {
                                                        const nextSize = Number(e.target.value) as GameSettings['defaultBoardSize'];
                                                        const nextMax = getMaxHandicap(nextSize);
                                                        updateSettings({
                                                            defaultBoardSize: nextSize,
                                                            defaultHandicap: Math.min(settings.defaultHandicap, nextMax),
                                                        });
                                                    }}
                                                    className={selectClass}
                                                >
                                                    {BOARD_SIZES.map((size) => (
                                                        <option key={size} value={size}>{size}×{size}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <label htmlFor="settings-default-handicap" className="ui-text-muted block">{t('newGame.defaultHandicap')}</label>
                                                <input
                                                    id="settings-default-handicap"
                                                    type="number"
                                                    min={0}
                                                    max={maxHandicap}
                                                    step={1}
                                                    value={settings.defaultHandicap}
                                                    onChange={(e) => {
                                                        const next = Number.parseInt(e.target.value || '0', 10);
                                                        updateSettings({
                                                            defaultHandicap: Math.max(0, Math.min(Number.isFinite(next) ? next : 0, maxHandicap)),
                                                        });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>
                                        <p className={subtextClass}>{t('newGame.defaultsForTheNewGameDialog')}</p>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-app-locale" className="ui-text-muted block">{appLocaleMeta?.languageLabel ?? t('common.language')}</label>
                                            <select
                                                id="settings-app-locale"
                                                value={settings.appLocale}
                                                onChange={(e) => updateSettings({ appLocale: e.target.value as GameSettings['appLocale'] })}
                                                className={selectClass}
                                                data-settings-locale="true"
                                            >
                                                {APP_LOCALE_OPTIONS.map((locale) => (
                                                    <option key={locale.value} value={locale.value} lang={locale.htmlLang}>
                                                        {locale.label} ({locale.nativeLabel})
                                                    </option>
                                                ))}
                                            </select>
                                            {appLocaleMeta ? (
                                                <p className={subtextClass}>{t('settings.setsBrowserLanguageMetadataForAccessibilityAndFu')}</p>
                                            ) : null}
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-ui-theme" className="ui-text-muted block">{t('settings.uiTheme')}</label>
                                            <select
                                                id="settings-ui-theme"
                                                value={settings.uiTheme}
                                                onChange={(e) => updateSettings({ uiTheme: e.target.value as GameSettings['uiTheme'] })}
                                                className={selectClass}
                                            >
                                                {UI_THEME_OPTIONS.map((theme) => (
                                                    <option key={theme.value} value={theme.value}>
                                                        {theme.label}
                                                    </option>
                                                ))}
                                            </select>
                                            {uiThemeMeta ? <p className={subtextClass}>{uiThemeMeta.description}</p> : null}
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-ui-density" className="ui-text-muted block">{t('settings.uiDensity')}</label>
                                            <select
                                                id="settings-ui-density"
                                                value={settings.uiDensity}
                                                onChange={(e) => updateSettings({ uiDensity: e.target.value as GameSettings['uiDensity'] })}
                                                className={selectClass}
                                            >
                                                {UI_DENSITY_OPTIONS.map((density) => (
                                                    <option key={density.value} value={density.value}>
                                                        {density.label}
                                                    </option>
                                                ))}
                                            </select>
                                            {uiDensityMeta ? <p className={subtextClass}>{uiDensityMeta.description}</p> : null}
                                        </div>
                                    </div>  
                                </div>

                                {/* Timer Section */}  
                                <div className={sectionClass}>  
                                    <div className="flex items-center justify-between">  
                                        <h3 className={sectionTitleClass}>{t('common.timer')}</h3>  
                                    </div>  
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-sound-enabled" className={labelClass}>{t('settings.soundEffects')}</label>
                                            <input
                                                id="settings-sound-enabled"
                                                type="checkbox"
                                                checked={settings.soundEnabled}
                                                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-timer-sound" className={labelClass}>{t('newGame.timerSound')}</label>
                                            <input
                                                id="settings-timer-sound"
                                                type="checkbox"
                                                checked={settings.timerSound}
                                                onChange={(e) => updateSettings({ timerSound: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-main-time" className="text-[var(--ui-text-muted)] block text-sm">{t('newGame.mainTimeMin')}</label>
                                                <input
                                                    id="settings-main-time"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.timerMainTimeMinutes}
                                                    onChange={(e) => updateSettings({ timerMainTimeMinutes: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-byo-length" className="text-[var(--ui-text-muted)] block text-sm">{t('newGame.byoLengthSec')}</label>
                                                <input
                                                    id="settings-byo-length"
                                                    type="number"
                                                    min={1}
                                                    step={1}
                                                    value={settings.timerByoLengthSeconds}
                                                    onChange={(e) => updateSettings({ timerByoLengthSeconds: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-byo-periods" className="text-[var(--ui-text-muted)] block text-sm">{t('newGame.byoPeriods')}</label>
                                                <input
                                                    id="settings-byo-periods"
                                                    type="number"
                                                    min={1}
                                                    step={1}
                                                    value={settings.timerByoPeriods}
                                                    onChange={(e) => updateSettings({ timerByoPeriods: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-minimal-use" className="text-[var(--ui-text-muted)] block text-sm">{t('common.minimalUseSec')}</label>
                                                <input
                                                    id="settings-minimal-use"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.timerMinimalUseSeconds}
                                                    onChange={(e) => updateSettings({ timerMinimalUseSeconds: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <p className={subtextClass}>
                                            {t('settings.clockDescription')}
                                        </p>
                                    </div>
                                </div>  

                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{t('common.input')}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-gamepad-navigation" className={labelClass}>{t('settings.gamepadNavigation')}</label>
                                                <p className={subtextClass}>
                                                    {t('common.controllerInputForReviewNavigation')}
                                                </p>
                                            </div>
                                            <input
                                                id="settings-gamepad-navigation"
                                                type="checkbox"
                                                checked={settings.gamepadNavigation}
                                                onChange={(e) => updateSettings({ gamepadNavigation: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-touch-haptics" className={labelClass}>{t('common.touchHaptics')}</label>
                                                <p className={subtextClass}>
                                                    {t('common.shortVibrationOnConfirmedTouchMovesAndSwipeNavig')}
                                                </p>
                                            </div>
                                            <input
                                                id="settings-touch-haptics"
                                                type="checkbox"
                                                checked={settings.hapticFeedback}
                                                onChange={(e) => updateSettings({ hapticFeedback: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Rules Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{t('common.rules')}</h3>  
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-load-sgf-rewind" className={labelClass}>{t('library.loadSGFRewind')}</label>
                                            <input
                                                id="settings-load-sgf-rewind"
                                                type="checkbox"
                                                checked={settings.loadSgfRewind}
                                                onChange={(e) => updateSettings({ loadSgfRewind: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-load-sgf-fast-analysis" className={labelClass}>{t('analysis.loadSGFFastAnalysis')}</label>
                                            <input
                                                id="settings-load-sgf-fast-analysis"
                                                type="checkbox"
                                                checked={settings.loadSgfFastAnalysis}
                                                onChange={(e) => updateSettings({ loadSgfFastAnalysis: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <p className={subtextClass}>
                                            {t('settings.loadSgfFastAnalysisDescription')}
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-pv-animation-time" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pvAnimationTimeSec')}</label>
                                                <input
                                                    id="settings-pv-animation-time"
                                                    type="number"
                                                    min={0}
                                                    step={0.05}
                                                    value={settings.animPvTimeSeconds ?? DEFAULT_ANIM_PV_TIME}
                                                    onChange={(e) =>
                                                        updateSettings({
                                                            animPvTimeSeconds: Math.max(0, parseFloat(e.target.value || String(DEFAULT_ANIM_PV_TIME))),
                                                        })
                                                    }
                                                    className={inputClass}
                                                />
                                                <p className={subtextClass}>{t('common.katrainStylePVAnimationSpeed0DisablesAnimation')}</p>
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-game-rules" className="text-[var(--ui-text-muted)] block text-sm">{t('common.rules')}</label>
                                                <select
                                                    id="settings-game-rules"
                                                    value={settings.gameRules}
                                                    onChange={(e) => updateSettings({ gameRules: e.target.value as GameSettings['gameRules'] })}
                                                    className={selectClass}
                                                >
                                                    <option value="japanese">{t('common.japaneseKatrainDefault')}</option>
                                                    <option value="chinese">{t('common.chinese')}</option>
                                                    <option value="korean">{t('common.korean')}</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>  
                                </div>
                            </div>  
                        )}  
                
                        {activeTab === 'analysis' && (  
                            <div
                                id="panel-analysis"
                                role="tabpanel"
                                aria-labelledby="tab-analysis"
                                tabIndex={0}
                            >  
                                {/* Analysis Overlays Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{t('analysis.analysisOverlays')}</h3>

                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-show-children" className={labelClass}>{t('settings.showChildrenWithShortcut', { shortcut: shortcutLabels['toggle-children'] })}</label>
                                            <input
                                                id="settings-analysis-show-children"
                                                type="checkbox"
                                                checked={settings.analysisShowChildren}
                                                onChange={(e) => updateSettings({ analysisShowChildren: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-evaluation-dots" className={labelClass}>{t('settings.evaluationDotsWithShortcut', { shortcut: shortcutLabels['toggle-eval'] })}</label>
                                            <input
                                                id="settings-analysis-evaluation-dots"
                                                type="checkbox"
                                                checked={settings.analysisShowEval}
                                                onChange={(e) => updateSettings({ analysisShowEval: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-top-moves" className={labelClass}>{t('settings.topMovesHintsWithShortcut', { shortcut: shortcutLabels['toggle-hints'] })}</label>
                                            <input
                                                id="settings-analysis-top-moves"
                                                type="checkbox"
                                                checked={settings.analysisShowHints}
                                                onChange={(e) => updateSettings({ analysisShowHints: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-policy" className={labelClass}>{t('settings.moveHeatmapWithShortcut', { shortcut: shortcutLabels['toggle-policy'] })}</label>
                                            <input
                                                id="settings-analysis-policy"
                                                type="checkbox"
                                                checked={settings.analysisShowPolicy}
                                                onChange={(e) => updateSettings({ analysisShowPolicy: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-ownership" className={labelClass}>{t('settings.ownershipTerritoryWithShortcut', { shortcut: shortcutLabels['toggle-territory'] })}</label>
                                            <input
                                                id="settings-analysis-ownership"
                                                type="checkbox"
                                                checked={settings.analysisShowOwnership}
                                                onChange={(e) => updateSettings({ analysisShowOwnership: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="pt-2 border-t border-[var(--ui-border)] space-y-4">
                                            <h4 className={sectionTitleClass}>{t('common.katrainHintLabels')}</h4>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-evaluation-theme" className="text-[var(--ui-text-muted)] block text-sm">{t('analysis.evaluationTheme')}</label>
                                                    <select
                                                        id="settings-analysis-evaluation-theme"
                                                        value={settings.trainerTheme ?? 'theme:normal'}
                                                        onChange={(e) => updateSettings({ trainerTheme: e.target.value as GameSettings['trainerTheme'] })}
                                                        className={selectClass}
                                                    >
                                                        <option value="theme:normal">{t('common.normal')}</option>
                                                        <option value="theme:red-green-colourblind">{t('common.redGreenColourblind')}</option>
                                                    </select>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-low-visits-threshold" className="text-[var(--ui-text-muted)] block text-sm">{t('engine.lowVisitsThreshold')}</label>
                                                    <input
                                                        id="settings-analysis-low-visits-threshold"
                                                        type="number"
                                                        min={1}
                                                        step={1}
                                                        value={settings.trainerLowVisits}
                                                        onChange={(e) => updateSettings({ trainerLowVisits: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                        className={inputClass}
                                                    />
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-primary-label" className="text-[var(--ui-text-muted)] block text-sm">{t('common.primaryLabel')}</label>
                                                    <select
                                                        id="settings-analysis-primary-label"
                                                        value={settings.trainerTopMovesShow}
                                                        onChange={(e) => updateSettings({ trainerTopMovesShow: e.target.value as GameSettings['trainerTopMovesShow'] })}
                                                        className={selectClass}
                                                    >
                                                        {TOP_MOVE_METRIC_SELECT_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-secondary-label" className="text-[var(--ui-text-muted)] block text-sm">{t('common.secondaryLabel')}</label>
                                                    <select
                                                        id="settings-analysis-secondary-label"
                                                        value={settings.trainerTopMovesShowSecondary}
                                                        onChange={(e) =>
                                                            updateSettings({ trainerTopMovesShowSecondary: e.target.value as GameSettings['trainerTopMovesShowSecondary'] })
                                                        }
                                                        className={selectClass}
                                                    >
                                                        {TOP_MOVE_METRIC_SELECT_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-policy-heatmap" className="text-[var(--ui-text-muted)] block text-sm">{t('settings.heatmapMetricWithShortcut', { shortcut: shortcutLabels['cycle-policy-metric'] })}</label>
                                                    <select
                                                        id="settings-analysis-policy-heatmap"
                                                        value={settings.analysisPolicyMetric ?? 'policy'}
                                                        onChange={(e) => updateSettings({ analysisPolicyMetric: e.target.value as GameSettings['analysisPolicyMetric'] })}
                                                        className={selectClass}
                                                    >
                                                        {POLICY_HEATMAP_METRIC_SELECT_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className={rowClass}>
                                                    <label htmlFor="settings-analysis-extra-precision" className={labelClass}>{t('common.extraPrecision')}</label>
                                                    <input
                                                        id="settings-analysis-extra-precision"
                                                        type="checkbox"
                                                        checked={settings.trainerExtraPrecision}
                                                        onChange={(e) => updateSettings({ trainerExtraPrecision: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <label htmlFor="settings-analysis-show-ai-dots" className={labelClass}>{t('common.showAIDots')}</label>
                                                    <input
                                                        id="settings-analysis-show-ai-dots"
                                                        type="checkbox"
                                                        checked={settings.trainerEvalShowAi}
                                                        onChange={(e) => updateSettings({ trainerEvalShowAi: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <label
                                                        htmlFor="settings-analysis-save-analysis"
                                                        className={labelClass}
                                                        title={t('analysis.embedAnalysisDataInSgfDescription')}
                                                    >
                                                        {t('analysis.saveAnalysisInSgf')}
                                                                                  </label>
                                                    <input
                                                        id="settings-analysis-save-analysis"
                                                        type="checkbox"
                                                        checked={settings.trainerSaveAnalysis}
                                                        onChange={(e) => updateSettings({ trainerSaveAnalysis: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <label htmlFor="settings-analysis-save-sgf-marks" className={labelClass}>{t('board.saveSgfMarkers')}</label>
                                                    <input
                                                        id="settings-analysis-save-sgf-marks"
                                                        type="checkbox"
                                                        checked={settings.trainerSaveMarks}
                                                        onChange={(e) => updateSettings({ trainerSaveMarks: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>
                                            </div>

                                            <div className={rowClass}>
                                                <label htmlFor="settings-analysis-lock-ai-details" className={labelClass}>{t('newGame.lockAIDetailsPlayMode')}</label>
                                                <input
                                                    id="settings-analysis-lock-ai-details"
                                                    type="checkbox"
                                                    checked={settings.trainerLockAi}
                                                    onChange={(e) => updateSettings({ trainerLockAi: e.target.checked })}
                                                    className="toggle"
                                                />
                                            </div>
                                        </div>
                                    </div>  
                                </div>
                
                                {/* Recent eval dots section. */}
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{t('common.showLastNEvalDots')}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className="space-y-2">
                                            <label htmlFor="settings-analysis-last-n-eval-dots" className="text-[var(--ui-text-muted)] block">{t('common.showLastNEvalDots')}</label>
                                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                                <input
                                                    id="settings-analysis-last-n-eval-dots"
                                                    type="range"
                                                    min="0"
                                                    max="10"
                                                    value={settings.showLastNMistakes}
                                                    onChange={(e) => updateSettings({ showLastNMistakes: parseInt(e.target.value, 10) })}
                                                    className="flex-1"
                                                />
                                                <span className="text-[var(--ui-text)] font-mono w-8 text-right">{settings.showLastNMistakes}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {t('settings.lastNMistakesDotsDetail', { count: settings.showLastNMistakes })}
                                            </p>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-analysis-mistake-threshold" className="text-[var(--ui-text-muted)] block">{t('analysis.mistakeThresholdPoints')}</label>
                                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                                <input
                                                    id="settings-analysis-mistake-threshold"
                                                    type="range"
                                                    min="0.5"
                                                    max="10"
                                                    step="0.5"
                                                    value={settings.mistakeThreshold ?? 3.0}
                                                    onChange={(e) => updateSettings({ mistakeThreshold: parseFloat(e.target.value) })}
                                                    className="flex-1"
                                                />
                                                <span className="text-[var(--ui-text)] font-mono w-10 text-right">{(settings.mistakeThreshold ?? 3.0).toFixed(1)}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {t('settings.mistakeThresholdDetail')}
                                            </p>
                                        </div>
                                    </div>  
                                </div>
                
                                {/* Teach Mode Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{t('lessons.teachMode')}</h3>
                                    <p className={`${subtextClass} mt-2`}>
                                        {t('settings.teachAutoUndoDescription')}
                                    </p>

                                    <div className="mt-4 space-y-3">
                                        {DEFAULT_EVAL_THRESHOLDS.map((fallbackThr, i) => {
                                            const thr = settings.trainerEvalThresholds?.[i] ?? fallbackThr;
                                            const undo = settings.teachNumUndoPrompts?.[i] ?? 0;
                                            const showDot = settings.trainerShowDots?.[i] ?? true;
                                            const saveFeedback = settings.trainerSaveFeedback?.[i] ?? false;

                                            return (
                                                <div key={`teach-${i}`} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
                                                    <div className="space-y-1">
                                                        <label htmlFor={`settings-teach-threshold-${i}`} className="text-[var(--ui-text-muted)] block text-xs">
                                                            ≥ {t('common.threshold')}
                                                            <span className="sr-only">{t('common.srRowNumber', { n: i + 1 })}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-threshold-${i}`}
                                                            type="number"
                                                            step={0.1}
                                                            value={thr}
                                                            onChange={(e) => {
                                                                const v = parseFloat(e.target.value || '0');
                                                                const next = [...(settings.trainerEvalThresholds ?? DEFAULT_EVAL_THRESHOLDS)];
                                                                next[i] = v;
                                                                updateSettings({ trainerEvalThresholds: next });
                                                            }}
                                                            className={inputClass}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label htmlFor={`settings-teach-undo-${i}`} className="text-[var(--ui-text-muted)] block text-xs">
                                                            {t('common.undo')}
                                                                                                                <span className="sr-only">{t('common.srRowNumber', { n: i + 1 })}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-undo-${i}`}
                                                            type="number"
                                                            min={0}
                                                            step={0.1}
                                                            value={undo}
                                                            onChange={(e) => {
                                                                const v = Math.max(0, parseFloat(e.target.value || '0'));
                                                                const next = [...(settings.teachNumUndoPrompts ?? [])];
                                                                next[i] = v;
                                                                updateSettings({ teachNumUndoPrompts: next });
                                                            }}
                                                            className={inputClass}
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <label htmlFor={`settings-teach-show-dots-${i}`} className="text-[var(--ui-text-muted)] text-xs">
                                                            {t('common.showDots')}
                                                                                                                <span className="sr-only">{t('common.srRowNumber', { n: i + 1 })}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-show-dots-${i}`}
                                                            type="checkbox"
                                                            checked={showDot}
                                                            onChange={(e) => {
                                                                const next = [
                                                                    ...(settings.trainerShowDots?.length ? settings.trainerShowDots : DEFAULT_SHOW_DOTS),
                                                                ];
                                                                next[i] = e.target.checked;
                                                                updateSettings({ trainerShowDots: next });
                                                            }}
                                                            className="toggle"
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <label htmlFor={`settings-teach-save-sgf-${i}`} className="text-[var(--ui-text-muted)] text-xs">
                                                            {t('library.saveSGF')}
                                                                                                                <span className="sr-only">{t('common.srRowNumber', { n: i + 1 })}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-save-sgf-${i}`}
                                                            type="checkbox"
                                                            checked={saveFeedback}
                                                            onChange={(e) => {
                                                                const next = [
                                                                    ...(settings.trainerSaveFeedback?.length ? settings.trainerSaveFeedback : DEFAULT_SAVE_FEEDBACK),
                                                                ];
                                                                next[i] = e.target.checked;
                                                                updateSettings({ trainerSaveFeedback: next });
                                                            }}
                                                            className="toggle"
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        <p className={subtextClass}>
                                            {t('settings.teacherConfigDetail')}
                                        </p>
                                    </div>  
                                </div>
                            </div>  
                        )}  
                
                        {activeTab === 'ai' && (  
                            <div
                                id="panel-ai"
                                role="tabpanel"
                                aria-labelledby="tab-ai"
                                tabIndex={0}
                            > 
                                {/* AI Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>AI</h3>

                                    <div className="mt-4 space-y-2">
                                        <label htmlFor="settings-ai-strategy" className="text-[var(--ui-text-muted)] block">{t('common.policy')}</label>
                                        <select
                                            id="settings-ai-strategy"
                                            value={settings.aiStrategy}
                                            onChange={(e) => updateSettings({ aiStrategy: e.target.value as GameSettings['aiStrategy'] })}
                                            className={selectClass}
                                        >
                                            <option value="default">{t('engine.defaultEngineTopMove')}</option>
                                            <option value="rank">{t('newGame.rankKatrain')}</option>
                                            <option value="simple">{t('analysis.simpleOwnershipKatrain')}</option>
                                            <option value="settle">{t('common.settleStonesKatrain')}</option>
                                            <option value="scoreloss">{t('common.scorelossWeaker')}</option>
                                            <option value="policy">{t('common.policy')}</option>
                                            <option value="weighted">{t('common.policyWeighted')}</option>
                                            <option value="jigo">{t('common.jigoKatrain')}</option>
                                            <option value="pick">{t('common.pickKatrain')}</option>
                                            <option value="local">{t('common.localKatrain')}</option>
                                            <option value="tenuki">{t('common.tenukiKatrain')}</option>
                                            <option value="territory">{t('common.territoryKatrain')}</option>
                                            <option value="influence">{t('common.influenceKatrain')}</option>
                                        </select>
                                    </div>

                                    {settings.aiStrategy === 'rank' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-rank-kyu" className="text-[var(--ui-text-muted)] block text-sm">{t('common.kyuRank')}</label>
                                            <input
                                                id="settings-ai-rank-kyu"
                                                type="number"
                                                step={0.5}
                                                value={settings.aiRankKyu}
                                                onChange={(e) => updateSettings({ aiRankKyu: parseFloat(e.target.value || '0') })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {t('settings.rankPolicyHint')}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'scoreloss' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-scoreloss-strength" className="text-[var(--ui-text-muted)] block text-sm">{t('common.strengthC')}</label>
                                            <input
                                                id="settings-ai-scoreloss-strength"
                                                type="number"
                                                min={0}
                                                step={0.05}
                                                value={settings.aiScoreLossStrength}
                                                onChange={(e) => updateSettings({ aiScoreLossStrength: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {t('settings.scorelossStrengthHint')}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'jigo' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-jigo-target-score" className="text-[var(--ui-text-muted)] block text-sm">{t('analysis.targetScore')}</label>
                                            <input
                                                id="settings-ai-jigo-target-score"
                                                type="number"
                                                step={0.1}
                                                value={settings.aiJigoTargetScore}
                                                onChange={(e) => updateSettings({ aiJigoTargetScore: parseFloat(e.target.value || '0') })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                <Trans i18nKey="engine.jigoTargetScoreHint" components={{ m: <span className="font-mono" /> }} />
                                            </p>
                                        </div>
                                    )}

                                    {(settings.aiStrategy === 'simple' || settings.aiStrategy === 'settle') && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-max-points-lost" className="text-[var(--ui-text-muted)] block text-sm">{t('common.maxPtLost')}</label>
                                                <input
                                                    id="settings-ai-ownership-max-points-lost"
                                                    type="number"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipMaxPointsLost}
                                                    onChange={(e) => updateSettings({ aiOwnershipMaxPointsLost: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-settled-weight" className="text-[var(--ui-text-muted)] block text-sm">{t('common.settledWt')}</label>
                                                <input
                                                    id="settings-ai-ownership-settled-weight"
                                                    type="number"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipSettledWeight}
                                                    onChange={(e) => updateSettings({ aiOwnershipSettledWeight: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-opponent-factor" className="text-[var(--ui-text-muted)] block text-sm">{t('common.oppFac')}</label>
                                                <input
                                                    id="settings-ai-ownership-opponent-factor"
                                                    type="number"
                                                    min={0}
                                                    step={0.1}
                                                    value={settings.aiOwnershipOpponentFac}
                                                    onChange={(e) => updateSettings({ aiOwnershipOpponentFac: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-min-visits" className="text-[var(--ui-text-muted)] block text-sm">{t('engine.minVisits')}</label>
                                                <input
                                                    id="settings-ai-ownership-min-visits"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiOwnershipMinVisits}
                                                    onChange={(e) => updateSettings({ aiOwnershipMinVisits: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-attach-penalty" className="text-[var(--ui-text-muted)] block text-sm">{t('common.attachPen')}</label>
                                                <input
                                                    id="settings-ai-ownership-attach-penalty"
                                                    type="number"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipAttachPenalty}
                                                    onChange={(e) => updateSettings({ aiOwnershipAttachPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-tenuki-penalty" className="text-[var(--ui-text-muted)] block text-sm">{t('common.tenukiPen')}</label>
                                                <input
                                                    id="settings-ai-ownership-tenuki-penalty"
                                                    type="number"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipTenukiPenalty}
                                                    onChange={(e) => updateSettings({ aiOwnershipTenukiPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {t('settings.ownershipStrategyHint', { strategy: settings.aiStrategy })}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'policy' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-policy-opening-moves" className="text-[var(--ui-text-muted)] block text-sm">{t('common.openingMoves')}</label>
                                            <input
                                                id="settings-ai-policy-opening-moves"
                                                type="number"
                                                min={0}
                                                step={1}
                                                value={settings.aiPolicyOpeningMoves}
                                                onChange={(e) => updateSettings({ aiPolicyOpeningMoves: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {t('settings.weightedFirstNMovesDetail')}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'weighted' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-override" className="text-[var(--ui-text-muted)] block text-sm">{t('common.override')}</label>
                                                <input
                                                    id="settings-ai-weighted-override"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiWeightedPickOverride}
                                                    onChange={(e) => updateSettings({ aiWeightedPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-weaken" className="text-[var(--ui-text-muted)] block text-sm">{t('common.weaken')}</label>
                                                <input
                                                    id="settings-ai-weighted-weaken"
                                                    type="number"
                                                    min={0.01}
                                                    step={0.05}
                                                    value={settings.aiWeightedWeakenFac}
                                                    onChange={(e) => updateSettings({ aiWeightedWeakenFac: Math.max(0.01, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-lower" className="text-[var(--ui-text-muted)] block text-sm">{t('common.lower')}</label>
                                                <input
                                                    id="settings-ai-weighted-lower"
                                                    type="number"
                                                    min={0}
                                                    step={0.001}
                                                    value={settings.aiWeightedLowerBound}
                                                    onChange={(e) => updateSettings({ aiWeightedLowerBound: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                <Trans i18nKey="settings.weightedSamplingDescription" components={{ m: <span className="font-mono" /> }} />
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'pick' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-override" className="text-[var(--ui-text-muted)] block text-sm">{t('common.override')}</label>
                                                <input
                                                    id="settings-ai-pick-override"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiPickPickOverride}
                                                    onChange={(e) => updateSettings({ aiPickPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickN')}</label>
                                                <input
                                                    id="settings-ai-pick-n"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiPickPickN}
                                                    onChange={(e) => updateSettings({ aiPickPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickFrac')}</label>
                                                <input
                                                    id="settings-ai-pick-frac"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiPickPickFrac}
                                                    onChange={(e) => updateSettings({ aiPickPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                <Trans i18nKey="settings.pickStrategyHint" components={{ m: <span className="font-mono" /> }} />
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'local' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-override" className="text-[var(--ui-text-muted)] block text-sm">{t('common.override')}</label>
                                                <input
                                                    id="settings-ai-local-override"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiLocalPickOverride}
                                                    onChange={(e) => updateSettings({ aiLocalPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-stddev" className="text-[var(--ui-text-muted)] block text-sm">{t('common.stddev')}</label>
                                                <input
                                                    id="settings-ai-local-stddev"
                                                    type="number"
                                                    min={0.1}
                                                    step={0.5}
                                                    value={settings.aiLocalStddev}
                                                    onChange={(e) => updateSettings({ aiLocalStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-endgame" className="text-[var(--ui-text-muted)] block text-sm">{t('common.endgame')}</label>
                                                <input
                                                    id="settings-ai-local-endgame"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiLocalEndgame}
                                                    onChange={(e) => updateSettings({ aiLocalEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickN')}</label>
                                                <input
                                                    id="settings-ai-local-pick-n"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiLocalPickN}
                                                    onChange={(e) => updateSettings({ aiLocalPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickFrac')}</label>
                                                <input
                                                    id="settings-ai-local-pick-frac"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiLocalPickFrac}
                                                    onChange={(e) => updateSettings({ aiLocalPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {t('settings.localSamplingDetail')}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'tenuki' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-override" className="text-[var(--ui-text-muted)] block text-sm">{t('common.override')}</label>
                                                <input
                                                    id="settings-ai-tenuki-override"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiTenukiPickOverride}
                                                    onChange={(e) => updateSettings({ aiTenukiPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-stddev" className="text-[var(--ui-text-muted)] block text-sm">{t('common.stddev')}</label>
                                                <input
                                                    id="settings-ai-tenuki-stddev"
                                                    type="number"
                                                    min={0.1}
                                                    step={0.5}
                                                    value={settings.aiTenukiStddev}
                                                    onChange={(e) => updateSettings({ aiTenukiStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-endgame" className="text-[var(--ui-text-muted)] block text-sm">{t('common.endgame')}</label>
                                                <input
                                                    id="settings-ai-tenuki-endgame"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiTenukiEndgame}
                                                    onChange={(e) => updateSettings({ aiTenukiEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickN')}</label>
                                                <input
                                                    id="settings-ai-tenuki-pick-n"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiTenukiPickN}
                                                    onChange={(e) => updateSettings({ aiTenukiPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickFrac')}</label>
                                                <input
                                                    id="settings-ai-tenuki-pick-frac"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiTenukiPickFrac}
                                                    onChange={(e) => updateSettings({ aiTenukiPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                <Trans i18nKey="settings.tenukiStrategyHint" components={{ m: <span className="font-mono" /> }} />
                                            </div>
                                        </div>
                                    )}

                                    {(settings.aiStrategy === 'influence' || settings.aiStrategy === 'territory') && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-override" className="text-[var(--ui-text-muted)] block text-sm">{t('common.override')}</label>
                                                <input
                                                    id="settings-ai-edge-override"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickOverride : settings.aiTerritoryPickOverride}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickOverride: v } : { aiTerritoryPickOverride: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-threshold" className="text-[var(--ui-text-muted)] block text-sm">{t('common.threshold')}</label>
                                                <input
                                                    id="settings-ai-edge-threshold"
                                                    type="number"
                                                    min={0}
                                                    step={0.5}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceThreshold : settings.aiTerritoryThreshold}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseFloat(e.target.value || '0'));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceThreshold: v } : { aiTerritoryThreshold: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-line-weight" className="text-[var(--ui-text-muted)] block text-sm">{t('common.lineWt')}</label>
                                                <input
                                                    id="settings-ai-edge-line-weight"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceLineWeight : settings.aiTerritoryLineWeight}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceLineWeight: v } : { aiTerritoryLineWeight: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickN')}</label>
                                                <input
                                                    id="settings-ai-edge-pick-n"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickN : settings.aiTerritoryPickN}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickN: v } : { aiTerritoryPickN: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pickFrac')}</label>
                                                <input
                                                    id="settings-ai-edge-pick-frac"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickFrac : settings.aiTerritoryPickFrac}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickFrac: v } : { aiTerritoryPickFrac: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-endgame" className="text-[var(--ui-text-muted)] block text-sm">{t('common.endgame')}</label>
                                                <input
                                                    id="settings-ai-edge-endgame"
                                                    type="number"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceEndgame : settings.aiTerritoryEndgame}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceEndgame: v } : { aiTerritoryEndgame: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                <Trans i18nKey="engine.katrainStrategyWeightsHint" values={{ strategy: settings.aiStrategy }} components={{ t: <span className="font-mono" />, l: <span className="font-mono" /> }} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                {/* KataGo Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>KataGo</h3>

                                    <div className="mt-4 space-y-2">
                                        <label htmlFor="settings-katago-model-url" className="text-[var(--ui-text-muted)] block">{t('engine.modelURL')}</label>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                className={pillButtonClass}
                                                onClick={() => updateSettings({ katagoModelUrl: SMALL_MODEL_URL })}
                                                title={t('engine.smallBundledKatagoModel')}
                                            >
                                                {t('engine.smallModel')}
                                            </button>
                                            <button
                                                type="button"
                                                className={pillButtonClass}
                                                onClick={() => updateSettings({ katagoModelUrl: RECOMMENDED_MODEL_URL })}
                                                title={t('engine.strongerB18BrowserWeights')}
                                            >
                                                {t('common.strongB18')}
                                                                      </button>
                                        </div>
                                        <input
                                            id="settings-katago-model-url"
                                            type="text"
                                            value={settings.katagoModelUrl}
                                            onChange={(e) => updateSettings({ katagoModelUrl: e.target.value })}
                                            className={`${inputClass} text-xs`}
                                            placeholder={SMALL_MODEL_URL}
                                        />
                                        <p className={subtextClass}>
                                            <Trans i18nKey="engine.modelUrlHint" values={{ modelsPath: publicUrl('models/') }} components={{ m: <span className="font-mono" /> }} />
                                        </p>
                                        <div className="space-y-1">
                                            <div className="text-xs text-[var(--ui-text-faint)]">{t('engine.uploadWeightsBinGz')}</div>
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    className={pillButtonClass}
                                                    onClick={() => modelUploadInputRef.current?.click()}
                                                >
                                                    {t('engine.uploadWeights')}
                                                                            </button>
                                                {isUploadedModel ? (
                                                    <button
                                                        type="button"
                                                        className={pillButtonClass}
                                                        onClick={handleClearUpload}
                                                    >
                                                        {t('data.clearUpload')}
                                                    </button>
                                                ) : null}
                                            </div>
                                            <input
                                                ref={modelUploadInputRef}
                                                type="file"
                                                accept={MODEL_UPLOAD_ACCEPT}
                                                onChange={handleModelUpload}
                                                className="hidden"
                                            />
                                            {isUploadedModel ? (
                                                <div
                                                    className="rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] px-3 py-2 text-xs text-[var(--ui-text)]"
                                                    data-katago-uploaded-model-summary="true"
                                                >
                                                    <div className="font-semibold">{t('data.activeBrowserUpload')}</div>
                                                    <div className="mt-1 min-w-0 truncate font-mono">
                                                        {uploadedModelInfo?.name ?? t('engine.uploadedWeights')}
                                                    </div>
                                                    <div className="mt-1 text-[var(--ui-text-muted)]">
                                                        {uploadedModelInfo
                                                            ? `${formatUploadedModelSize(uploadedModelInfo.size)}${uploadedModelSavedLabel ? t('engine.sizeSavedSuffix', { saved: uploadedModelSavedLabel }) : ''}`
                                                            : t('engine.savedInBrowserRestoredAfterReload')}
                                                    </div>
                                                </div>
                                            ) : null}
                                            {modelUploadError ? (
                                                <p className="text-xs text-rose-400 leading-relaxed">
                                                    {modelUploadError}
                                                </p>
                                            ) : null}
                                            <p className={subtextClass}>
                                                {t('engine.browserUploadLimitDetail', { size: MAX_BROWSER_MODEL_UPLOAD_LABEL })}
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="text-xs text-[var(--ui-text-faint)]">{t('engine.officialKatagoModelsDownloadLinks')}</div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {OFFICIAL_MODELS.map((model) => (
                                                    <div
                                                        key={model.url}
                                                        className={modelCardClass}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-semibold">{model.labelKey ? t(model.labelKey) : model.label}</span>
                                                            {model.badge || model.badgeKey ? (
                                                                <span className={modelBadgeClass}>
                                                                    {model.badgeKey ? t(model.badgeKey) : model.badge}
                                                                </span>
                                                            ) : null}
                                                            <span className="ml-auto text-[10px] text-[var(--ui-text-muted)]">{model.size}</span>
                                                        </div>
                                                        <div className="text-[11px] text-[var(--ui-text-muted)] font-mono truncate">
                                                            {model.name}
                                                        </div>
                                                        <div className="text-[10px] text-[var(--ui-text-faint)]">
                                                            {t('engine.uploadedOn', { date: model.uploaded })}
                                                        </div>
                                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                                            <a
                                                                href={model.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className={modelActionClass}
                                                                title={t('engine.downloadModelTitle', { name: model.name })}
                                                            >
                                                                {t('common.download')}
                                                            </a>
                                                            {model.downloadAndLoad ? (
                                                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                                    {(() => {
                                                                        const isDownloadingModel = downloadingUrl === model.url;
                                                                        const downloadLabel = isDownloadingModel
                                                                            ? downloadProgress === null
                                                                                ? t('common.downloadingDots')
                                                                                : t('common.downloadingPercent', { percent: downloadProgress })
                                                                            : t('common.downloadAndLoad');
                                                                        return (
                                                                            <>
                                                                                <button
                                                                                    type="button"
                                                                                    className="px-2 py-1 text-xs rounded ui-accent-soft border hover:brightness-110 disabled:opacity-60"
                                                                                    onClick={() => handleDownloadAndLoad(model.url)}
                                                                                    disabled={isDownloadingModel}
                                                                                >
                                                                                    {downloadLabel}
                                                                                </button>
                                                                                {isDownloadingModel ? (
                                                                                    <span
                                                                                        className="shrink-0 min-w-[5.5rem] overflow-hidden rounded-full border border-[var(--ui-accent)] bg-[var(--ui-surface)] text-[10px] text-[var(--ui-accent)]"
                                                                                        role="progressbar"
                                                                                        aria-label={`Downloading ${model.name}`}
                                                                                        aria-valuemin={downloadProgress === null ? undefined : 0}
                                                                                        aria-valuemax={downloadProgress === null ? undefined : 100}
                                                                                        aria-valuenow={downloadProgress === null ? undefined : downloadProgress}
                                                                                        data-katago-model-download-progress="true"
                                                                                    >
                                                                                        <span className="relative block h-5">
                                                                                            <span
                                                                                                className={[
                                                                                                    'absolute inset-y-0 left-0 bg-[var(--ui-accent-soft)]',
                                                                                                    downloadProgress === null ? 'w-full animate-pulse' : '',
                                                                                                ].join(' ')}
                                                                                                style={
                                                                                                    downloadProgress === null
                                                                                                        ? undefined
                                                                                                        : { width: `${downloadProgress}%` }
                                                                                                }
                                                                                                aria-hidden="true"
                                                                                            />
                                                                                            <span className="relative z-10 flex h-full items-center justify-center px-2 font-mono">
                                                                                                {downloadProgress === null ? '...' : `${downloadProgress}%`}
                                                                                            </span>
                                                                                        </span>
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="text-[10px] text-[var(--ui-accent)]">{t('common.savedInBrowser')}</span>
                                                                                )}
                                                                            </>
                                                                        );
                                                                    })()}
                                                                </div>
                                                            ) : model.browserLoadable === false ? (
                                                                <span className="text-[10px] text-rose-400">
                                                                    {t('engine.tooLargeForBrowserUpload')}
                                                                </span>
                                                            ) : null}
                                                            <button
                                                                type="button"
                                                                className={modelActionClass}
                                                                onClick={() => handleCopyUrl(model.url)}
                                                            >
                                                                {copiedUrl === model.url ? t('common.copied') : t('common.copyUrl')}
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                            {downloadError ? (
                                                <p className="text-xs text-rose-400">{downloadError}</p>
                                            ) : null}
                                            <p className={subtextClass}>
                                                {t('engine.browserWeightsHint')}
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <label id="settings-katago-backend-label" htmlFor="settings-katago-backend" className="text-[var(--ui-text-muted)] block text-sm">{t('engine.backend')}</label>
                                            <input
                                                id="settings-katago-backend"
                                                className="sr-only"
                                                tabIndex={-1}
                                                readOnly
                                                aria-hidden="true"
                                                value={settings.katagoBackend}
                                            />
                                            <div
                                                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                                                role="radiogroup"
                                                aria-labelledby="settings-katago-backend-label"
                                                data-katago-backend-selector="true"
                                            >
                                                {backendOptions.map((option) => {
                                                    const active = settings.katagoBackend === option.value;
                                                    const available = isKataGoBackendAvailable(option.value, webGpuAvailability);
                                                    return (
                                                        <button
                                                            key={option.value}
                                                            type="button"
                                                            className={backendCardClass(active, available)}
                                                            role="radio"
                                                            aria-checked={active}
                                                            aria-disabled={!available}
                                                            tabIndex={active ? 0 : -1}
                                                            data-katago-backend-option={option.value}
                                                            data-katago-backend-available={available}
                                                            onClick={() => {
                                                                if (!available) return;
                                                                updateSettings({ katagoBackend: option.value });
                                                            }}
                                                            onKeyDown={(event) => handleBackendOptionKeyDown(event, option.value)}
                                                        >
                                                            <span
                                                                className={[
                                                                    'grid h-9 w-9 shrink-0 place-items-center rounded-md border',
                                                                    !available
                                                                        ? 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text-faint)]'
                                                                        : active
                                                                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]'
                                                                        : 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-accent)]',
                                                                ].join(' ')}
                                                                aria-hidden="true"
                                                            >
                                                                {option.icon}
                                                            </span>
                                                            <span className="min-w-0 flex-1">
                                                                <span className="flex min-w-0 items-center gap-2">
                                                                    <span className="truncate text-sm font-semibold">{option.label}</span>
                                                                    {option.badge ? (
                                                                        <span className="rounded-full border border-[var(--ui-accent)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-accent)]">
                                                                            {option.badge}
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                                <span className="mt-1 block text-xs ui-text-muted">
                                                                    {available ? option.description : option.unavailableDescription ?? t('engine.unavailable')}
                                                                </span>
                                                            </span>
                                                            {active ? (
                                                                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ui-accent)] text-[10px] text-[var(--ui-accent-contrast)]">
                                                                    <FaCheck aria-hidden="true" />
                                                                </span>
                                                            ) : null}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        <p className={subtextClass} data-katago-backend-status="true">
                                            {t('engine.backendEngine')} <span className="font-mono">{activeBackendLabel}</span>
                                            {isBackendFallback ? (
                                                <>
                                                    {' '}
                                                    {t('engine.backendFallbackFrom')} <span className="font-mono">{requestedBackendLabel}</span>
                                                </>
                                            ) : null}
                                            {engineModelLabel ? (
                                                <>
                                                    {' '}
                                                    · <span className="font-mono" title={engineModelLabel}>{engineModelLabel}</span>
                                                </>
                                            ) : null}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-visits" className="text-[var(--ui-text-muted)] block text-sm">{t('aiPerformance.analysisVisits')}</label>
                                            <input
                                                id="settings-katago-visits"
                                                type="number"
                                                min={16}
                                                max={ENGINE_MAX_VISITS}
                                                value={settings.katagoVisits}
                                                onChange={(e) => updateSettings({ katagoVisits: Math.max(16, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{t('aiPerformance.analysisBudgetHint')}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-ai-move-visits" className="text-[var(--ui-text-muted)] block text-sm">{t('aiPerformance.aiMoveVisits')}</label>
                                            <input
                                                id="settings-ai-move-visits"
                                                type="number"
                                                min={16}
                                                max={ENGINE_MAX_VISITS}
                                                value={settings.aiMoveVisits}
                                                onChange={(e) => updateSettings({ aiMoveVisits: Math.max(16, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{t('aiPerformance.aiMoveBudgetHint')}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-fast-review-depth" className="text-[var(--ui-text-muted)] block text-sm">{t('common.fastReviewDepth')}</label>
                                            <input
                                                id="settings-katago-fast-review-depth"
                                                type="number"
                                                min={MIN_ANALYSIS_VISITS}
                                                max={ENGINE_MAX_VISITS}
                                                value={settings.katagoFastVisits}
                                                onChange={(e) => updateSettings({ katagoFastVisits: clampSettingsVisits(parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('common.fastReviewDepthPresets')}>
                                                {FAST_REVIEW_VISIT_PRESETS.map((preset) => {
                                                    const active = settings.katagoFastVisits === preset;
                                                    return (
                                                        <button
                                                            key={preset}
                                                            type="button"
                                                            className={[
                                                                pillButtonClass,
                                                                active ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]' : '',
                                                            ].join(' ')}
                                                            aria-pressed={active}
                                                            data-fast-review-visit-preset={preset}
                                                            onClick={() => updateSettings({ katagoFastVisits: preset })}
                                                        >
                                                            {preset}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className={subtextClass}>{t('analysis.usedByFastReviewAndLoadTimeSGFAnalysis')}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-max-time" className="text-[var(--ui-text-muted)] block text-sm">{t('aiPerformance.analysisMaxTimeMs')}</label>
                                            <input
                                                id="settings-katago-max-time"
                                                type="number"
                                                min={25}
                                                max={ENGINE_MAX_TIME_MS}
                                                value={settings.katagoMaxTimeMs}
                                                onChange={(e) => updateSettings({ katagoMaxTimeMs: Math.max(25, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-ai-move-max-time" className="text-[var(--ui-text-muted)] block text-sm">{t('aiPerformance.aiMoveMaxTimeMs')}</label>
                                            <input
                                                id="settings-ai-move-max-time"
                                                type="number"
                                                min={25}
                                                max={ENGINE_MAX_TIME_MS}
                                                value={settings.aiMoveMaxTimeMs}
                                                onChange={(e) => updateSettings({ aiMoveMaxTimeMs: Math.max(25, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-batch-size" className="text-[var(--ui-text-muted)] block text-sm">{t('engine.batchSize')}</label>
                                            <input
                                                id="settings-katago-batch-size"
                                                type="number"
                                                min={1}
                                                max={64}
                                                value={settings.katagoBatchSize}
                                                onChange={(e) => updateSettings({ katagoBatchSize: Math.max(1, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-max-children" className="text-[var(--ui-text-muted)] block text-sm">{t('common.maxChildren')}</label>
                                            <input
                                                id="settings-katago-max-children"
                                                type="number"
                                                min={4}
                                                max={361}
                                                value={settings.katagoMaxChildren}
                                                onChange={(e) => updateSettings({ katagoMaxChildren: Math.max(4, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-top-moves" className="text-[var(--ui-text-muted)] block text-sm">{t('common.topMoves')}</label>
                                        <input
                                            id="settings-katago-top-moves"
                                            type="number"
                                            min={1}
                                            max={50}
                                            value={settings.katagoTopK}
                                            onChange={(e) => updateSettings({ katagoTopK: Math.max(1, parseInt(e.target.value || '0', 10)) })}
                                            className={inputClass}
                                        />
                                    </div>

                                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-wide-root-noise" className="text-[var(--ui-text-muted)] block text-sm">{t('common.wideRootNoise')}</label>
                                            <input
                                                id="settings-katago-wide-root-noise"
                                                type="number"
                                                min={0}
                                                step={0.01}
                                                value={settings.katagoWideRootNoise}
                                                onChange={(e) => updateSettings({ katagoWideRootNoise: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{t('settings.katrainDefaultIs004Set0ForStrongestMostStable')}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-pv-len" className="text-[var(--ui-text-muted)] block text-sm">{t('common.pvLen')}</label>
                                            <input
                                                id="settings-katago-pv-len"
                                                type="number"
                                                min={0}
                                                max={60}
                                                step={1}
                                                value={settings.katagoAnalysisPvLen}
                                                onChange={(e) => updateSettings({ katagoAnalysisPvLen: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{t('engine.katagoAnalysispvlenMovesAfterTheFirst')}</p>
                                        </div>
                                    </div>

                                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-ownership" className="text-[var(--ui-text-muted)] block text-sm">{t('common.ownership')}</label>
                                            <select
                                                id="settings-katago-ownership"
                                                value={settings.katagoOwnershipMode}
                                                onChange={(e) => updateSettings({ katagoOwnershipMode: e.target.value as 'root' | 'tree' })}
                                                className={selectClass}
                                            >
                                                <option value="tree">{t('common.treeAveragedKatrain')}</option>
                                                <option value="root">{t('common.rootOnlyFaster')}</option>
                                            </select>
                                            <p className={subtextClass}>
                                                {t('settings.ownershipModeDetail')}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-reuse-tree" className="text-[var(--ui-text-muted)] block text-sm">{t('common.reuseSearchTree')}</label>
                                            <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                                <input
                                                    id="settings-katago-reuse-tree"
                                                    type="checkbox"
                                                    checked={settings.katagoReuseTree}
                                                    onChange={(e) => updateSettings({ katagoReuseTree: e.target.checked })}
                                                    className="rounded"
                                                />
                                                <span>{t('common.enableFaster')}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {t('settings.reuseTreeDetail')}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-randomize-symmetry" className="text-[var(--ui-text-muted)] block text-sm">{t('common.randomizeSymmetry')}</label>
                                        <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                            <input
                                                id="settings-katago-randomize-symmetry"
                                                type="checkbox"
                                                checked={settings.katagoNnRandomize}
                                                onChange={(e) => updateSettings({ katagoNnRandomize: e.target.checked })}
                                                className="rounded"
                                            />
                                            <span>{t('common.enableNnrandomize')}</span>
                                        </div>
                                        <p className={subtextClass}>
                                            {t('settings.randomizeSymmetryDetail')}
                                        </p>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-conservative-pass" className="text-[var(--ui-text-muted)] block text-sm">{t('common.conservativePass')}</label>
                                        <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                            <input
                                                id="settings-katago-conservative-pass"
                                                type="checkbox"
                                                checked={settings.katagoConservativePass}
                                                onChange={(e) => updateSettings({ katagoConservativePass: e.target.checked })}
                                                className="rounded"
                                            />
                                            <span>{t('common.enableConservativepass')}</span>
                                        </div>
                                        <p className={subtextClass}>
                                            {t('settings.conservativePassDetail')}
                                        </p>
                                    </div>

                                    <section
                                        id="settings-katago-benchmark"
                                        className="mt-5 border-t border-[var(--ui-border)] pt-5"
                                        aria-labelledby="settings-katago-benchmark-title"
                                    >
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="min-w-0">
                                                <h4 id="settings-katago-benchmark-title" className="text-sm font-semibold text-[var(--ui-text)]">
                                                    {t('benchmark.title')}
                                                </h4>
                                                <p className={`${subtextClass} mt-1 max-w-2xl`}>
                                                    {t('benchmark.detail', { runs: KATAGO_BENCHMARK_RUNS })}
                                                </p>
                                            </div>
                                            <button
                                                id="settings-katago-benchmark-run"
                                                type="button"
                                                onClick={() => void handleBenchmarkAction()}
                                                disabled={!benchmarkRunning && benchmarkBlocked}
                                                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {benchmarkRunning ? <FaStop aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
                                                <span>{benchmarkRunning ? t('benchmark.stop') : t('benchmark.run')}</span>
                                            </button>
                                        </div>

                                        <div
                                            className="mt-3 min-h-5 text-xs text-[var(--ui-text-muted)]"
                                            data-katago-benchmark-status={benchmarkPhase}
                                            role="status"
                                            aria-live="polite"
                                        >
                                            {benchmarkPhase === 'warming' && t('benchmark.warming')}
                                            {benchmarkPhase === 'measuring' && t('benchmark.measuring', {
                                                completed: benchmarkCompletedRuns,
                                                total: KATAGO_BENCHMARK_RUNS,
                                            })}
                                            {benchmarkPhase === 'completed' && t('benchmark.completed')}
                                            {benchmarkPhase === 'canceled' && t('benchmark.canceled')}
                                            {benchmarkPhase === 'error' && t('benchmark.failed', { error: benchmarkError })}
                                            {benchmarkPhase === 'idle' && benchmarkBlocked && t('benchmark.busyHint')}
                                        </div>

                                        {benchmarkResult && (
                                            <div
                                                className="mt-3 overflow-hidden border-y border-[var(--ui-border)]"
                                                data-katago-benchmark-result="true"
                                            >
                                                <div className="grid grid-cols-2 sm:grid-cols-4">
                                                    {[
                                                        [t('benchmark.requestedBackend'), benchmarkResult.requestedBackend],
                                                        [t('benchmark.actualBackend'), benchmarkResult.actualBackend],
                                                        [t('benchmark.warmup'), `${benchmarkResult.warmupMs.toFixed(0)} ms`],
                                                        [t('benchmark.average'), `${benchmarkResult.averageMs.toFixed(1)} ms`],
                                                        ['P50', `${benchmarkResult.p50Ms.toFixed(1)} ms`],
                                                        ['P95', `${benchmarkResult.p95Ms.toFixed(1)} ms`],
                                                        [t('benchmark.throughput'), t('benchmark.positionsPerSecond', { value: benchmarkResult.positionsPerSecond.toFixed(2) })],
                                                        [t('benchmark.runs'), String(benchmarkResult.runs)],
                                                    ].map(([label, value]) => (
                                                        <div key={label} className="min-w-0 border-b border-[var(--ui-border)] px-3 py-2.5 sm:[&:nth-last-child(-n+4)]:border-b-0">
                                                            <div className="truncate text-[11px] text-[var(--ui-text-faint)]" title={label}>{label}</div>
                                                            <div className="mt-0.5 truncate font-mono text-sm text-[var(--ui-text)]" title={value}>{value}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="border-t border-[var(--ui-border)] px-3 py-2.5">
                                                    <div className="text-[11px] text-[var(--ui-text-faint)]">{t('benchmark.model')}</div>
                                                    <div className="mt-0.5 break-all font-mono text-xs text-[var(--ui-text)]">{benchmarkResult.modelName}</div>
                                                </div>
                                            </div>
                                        )}
                                    </section>
                                </div>  
                            </div>  
                        )}  

                        {activeTab === 'shortcuts' && (
                            <div
                                id="panel-shortcuts"
                                role="tabpanel"
                                aria-labelledby="tab-shortcuts"
                                tabIndex={0}
                            >
                                <ShortcutSettingsPanel />
                            </div>
                        )}
                    </div>  
                </div>
                <div className="sticky bottom-0 z-10 flex justify-end px-4 sm:px-6 py-4 ui-panel border-t backdrop-blur">
                    <button type="button"
                        onClick={onClose}
                        className="px-5 py-2.5 rounded-lg ui-accent-bg hover:brightness-110 font-semibold shadow-lg shadow-black/20 transition-colors"
                    >
                        {t('common.done')}
                                  </button>
                </div>
            </div>
        </div>
    );
};
