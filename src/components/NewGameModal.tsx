import React from 'react';
import type { BoardSize, GameRules, GameSettings, Player } from '../types';
import { BOARD_SIZES, getMaxHandicap } from '../utils/boardSize';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { BotPersonaPicker } from './BotPersonaPicker';
import { botPersonaAiPatch, type BotPersona } from '../data/botPersonas';
import { useTranslation } from 'react-i18next';

export type GameInfoValues = {
  blackName: string;
  whiteName: string;
  blackRank: string;
  whiteRank: string;
  event: string;
  date: string;
  place: string;
  gameName: string;
};

export type AiOpponent = 'none' | Player;

export type AiConfigValues = {
  opponent: AiOpponent;
} & Pick<
  GameSettings,
  | 'aiStrategy'
  | 'aiRankKyu'
  | 'aiScoreLossStrength'
  | 'aiPolicyOpeningMoves'
  | 'aiWeightedPickOverride'
  | 'aiWeightedWeakenFac'
  | 'aiWeightedLowerBound'
  | 'aiPickPickOverride'
  | 'aiPickPickN'
  | 'aiPickPickFrac'
  | 'aiLocalPickOverride'
  | 'aiLocalStddev'
  | 'aiLocalPickN'
  | 'aiLocalPickFrac'
  | 'aiLocalEndgame'
  | 'aiTenukiPickOverride'
  | 'aiTenukiStddev'
  | 'aiTenukiPickN'
  | 'aiTenukiPickFrac'
  | 'aiTenukiEndgame'
  | 'aiInfluencePickOverride'
  | 'aiInfluencePickN'
  | 'aiInfluencePickFrac'
  | 'aiInfluenceThreshold'
  | 'aiInfluenceLineWeight'
  | 'aiInfluenceEndgame'
  | 'aiTerritoryPickOverride'
  | 'aiTerritoryPickN'
  | 'aiTerritoryPickFrac'
  | 'aiTerritoryThreshold'
  | 'aiTerritoryLineWeight'
  | 'aiTerritoryEndgame'
  | 'aiJigoTargetScore'
  | 'aiOwnershipMaxPointsLost'
  | 'aiOwnershipSettledWeight'
  | 'aiOwnershipOpponentFac'
  | 'aiOwnershipMinVisits'
  | 'aiOwnershipAttachPenalty'
  | 'aiOwnershipTenukiPenalty'
>;

export type TimerConfigValues = {
  mode: 'none' | 'byo-yomi';
  mainTimeMinutes: number;
  byoLengthSeconds: number;
  byoPeriods: number;
};

interface NewGameModalProps {
  onClose: () => void;
  onStart: (opts: {
    komi: number;
    rules: GameRules;
    boardSize: BoardSize;
    handicap: number;
    info: GameInfoValues;
    aiConfig: AiConfigValues;
    timerConfig: TimerConfigValues;
  }) => void;
  defaultKomi: number;
  defaultRules: GameRules;
  defaultBoardSize: BoardSize;
  defaultHandicap: number;
  defaultInfo: GameInfoValues;
  defaultAiConfig: AiConfigValues;
  defaultTimerConfig: TimerConfigValues;
}

export const NewGameModal: React.FC<NewGameModalProps> = ({
  onClose,
  onStart,
  defaultKomi,
  defaultRules,
  defaultBoardSize,
  defaultHandicap,
  defaultInfo,
  defaultAiConfig,
  defaultTimerConfig,
}) => {
  const { t } = useTranslation();
  useEscapeToClose(onClose);
  const [komi, setKomi] = React.useState(() => defaultKomi);
  const [rules, setRules] = React.useState<GameRules>(() => defaultRules);
  const [boardSize, setBoardSize] = React.useState<BoardSize>(() => defaultBoardSize);
  const [handicap, setHandicap] = React.useState(() => defaultHandicap);
  const [gameInfo, setGameInfo] = React.useState<GameInfoValues>(() => defaultInfo);
  const [aiConfig, setAiConfig] = React.useState<AiConfigValues>(() => defaultAiConfig);
  const [timerConfig, setTimerConfig] = React.useState<TimerConfigValues>(() => defaultTimerConfig);
  const maxHandicap = React.useMemo(() => getMaxHandicap(boardSize), [boardSize]);

  const showAiOptions = aiConfig.opponent !== 'none';
  const [personaId, setPersonaId] = React.useState<string | null>(null);
  const [showAdvancedAi, setShowAdvancedAi] = React.useState(false);
  const updateAiConfig = (patch: Partial<AiConfigValues>) =>
    setAiConfig((prev) => ({ ...prev, ...patch }));
  const selectPersona = (persona: BotPersona) => {
    setPersonaId(persona.id);
    updateAiConfig(botPersonaAiPatch(persona) as Partial<AiConfigValues>);
  };
  const updateTimerConfig = (patch: Partial<TimerConfigValues>) =>
    setTimerConfig((prev) => ({ ...prev, ...patch }));
  const aiColor = aiConfig.opponent === 'none' ? null : aiConfig.opponent;
  const humanColor = aiColor === 'black' ? 'white' : aiColor === 'white' ? 'black' : null;

  React.useEffect(() => {
    setHandicap((prev) => Math.max(0, Math.min(prev, maxHandicap)));
  }, [maxHandicap]);

  React.useEffect(() => {
    if (!aiColor) return;
    setGameInfo((prev) => {
      const aiNameKey = aiColor === 'black' ? 'blackName' : 'whiteName';
      if (prev[aiNameKey].trim()) return prev;
      return { ...prev, [aiNameKey]: 'KataGo' };
    });
  }, [aiColor]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div
        className="ui-panel rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden border flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-game-title"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--ui-border)] ui-bar">
          <h2 id="new-game-title" className="text-lg font-semibold text-[var(--ui-text)]">{t('newGame.newGame')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('newGame.closeNewGame')}
          >
            ✕
          </button>
        </div>
        <div className="p-4 space-y-4 overflow-y-auto flex-1 min-h-0">
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-wide ui-text-faint">{t('common.gameInfo')}</div>
            {showAiOptions && humanColor ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="new-game-human-name" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.yourNameSide', { side: humanColor === 'black' ? t('common.black') : t('common.white') })}</label>
                    <input
                      id="new-game-human-name"
                      value={humanColor === 'black' ? gameInfo.blackName : gameInfo.whiteName}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [humanColor === 'black' ? 'blackName' : 'whiteName']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder={t('common.yourName')}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-name" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.aiNameSide', { side: aiColor === 'black' ? t('common.black') : t('common.white') })}</label>
                    <input
                      id="new-game-ai-name"
                      value={aiColor === 'black' ? gameInfo.blackName : gameInfo.whiteName}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [aiColor === 'black' ? 'blackName' : 'whiteName']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder="KataGo"
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label htmlFor="new-game-human-rank" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.yourRankOptional')}</label>
                    <input
                      id="new-game-human-rank"
                      value={humanColor === 'black' ? gameInfo.blackRank : gameInfo.whiteRank}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [humanColor === 'black' ? 'blackRank' : 'whiteRank']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder={t('newGame.rank')}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="new-game-black-name" className="text-[var(--ui-text-muted)] text-sm">{t('common.black')}</label>
                  <input
                    id="new-game-black-name"
                    value={gameInfo.blackName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, blackName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('newGame.blackPlayer')}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-white-name" className="text-[var(--ui-text-muted)] text-sm">{t('common.white')}</label>
                  <input
                    id="new-game-white-name"
                    value={gameInfo.whiteName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, whiteName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('newGame.whitePlayer')}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-black-rank" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.blackRank')}</label>
                  <input
                    id="new-game-black-rank"
                    value={gameInfo.blackRank}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, blackRank: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('newGame.rank')}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-white-rank" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.whiteRank')}</label>
                  <input
                    id="new-game-white-rank"
                    value={gameInfo.whiteRank}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, whiteRank: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('newGame.rank')}
                  />
                </div>
              </div>
            )}
            <details className="rounded-lg border border-[var(--ui-border)] ui-panel px-3 py-2">
              <summary className="text-sm text-[var(--ui-text)] cursor-pointer select-none">
                {t('newGame.eventDetailsOptional')}
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="new-game-event" className="text-[var(--ui-text-muted)] text-sm">{t('common.event')}</label>
                  <input
                    id="new-game-event"
                    value={gameInfo.event}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, event: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('common.event')}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-date" className="text-[var(--ui-text-muted)] text-sm">{t('common.date')}</label>
                  <input
                    id="new-game-date"
                    value={gameInfo.date}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder="YYYY-MM-DD"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-place" className="text-[var(--ui-text-muted)] text-sm">{t('common.place')}</label>
                  <input
                    id="new-game-place"
                    value={gameInfo.place}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, place: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('common.place')}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-name" className="text-[var(--ui-text-muted)] text-sm">{t('data.gameName')}</label>
                  <input
                    id="new-game-name"
                    value={gameInfo.gameName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, gameName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={t('data.gameName')}
                  />
                </div>
              </div>
            </details>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="new-game-board-size" className="text-[var(--ui-text-muted)] text-sm">{t('board.boardSize')}</label>
              <select
                id="new-game-board-size"
                value={boardSize}
                onChange={(e) => setBoardSize(Number(e.target.value) as BoardSize)}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              >
                {BOARD_SIZES.map((size) => (
                  <option key={size} value={size}>{size}×{size}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="new-game-rules" className="text-[var(--ui-text-muted)] text-sm">{t('common.rules')}</label>
              <select
                id="new-game-rules"
                value={rules}
                onChange={(e) => setRules(e.target.value as GameRules)}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              >
                <option value="japanese">{t('common.japanese')}</option>
                <option value="chinese">{t('common.chinese')}</option>
                <option value="korean">{t('common.korean')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="new-game-komi" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.komi')}</label>
              <input
                id="new-game-komi"
                type="number"
                step="0.5"
                value={komi}
                onChange={(e) => setKomi(Number(e.target.value))}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-game-handicap" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.handicapStones')}</label>
              <input
                id="new-game-handicap"
                type="number"
                min={0}
                max={maxHandicap}
                step={1}
                value={handicap}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value || '0', 10);
                  setHandicap(Math.max(0, Math.min(Number.isFinite(next) ? next : 0, maxHandicap)));
                }}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              />
              <div className="text-[11px] ui-text-faint">{t('common.placedOnStarPointsWhitePlaysFirst')}</div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-wide ui-text-faint">{t('newGame.clock')}</div>
            <div className="space-y-1">
              <label htmlFor="new-game-time-system" className="text-[var(--ui-text-muted)] text-sm">{t('common.timeSystem')}</label>
              <select
                id="new-game-time-system"
                value={timerConfig.mode}
                onChange={(e) => {
                  const mode = e.target.value as TimerConfigValues['mode'];
                  setTimerConfig((prev) => {
                    if (mode !== 'byo-yomi') return { ...prev, mode };
                    return {
                      ...prev,
                      mode,
                      mainTimeMinutes: Math.max(0, prev.mainTimeMinutes),
                      byoLengthSeconds: prev.byoLengthSeconds > 0 ? prev.byoLengthSeconds : 30,
                      byoPeriods: prev.byoPeriods > 0 ? prev.byoPeriods : 5,
                    };
                  });
                }}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              >
                <option value="none">{t('common.noTimer')}</option>
                <option value="byo-yomi">{t('newGame.byoYomiJapanese')}</option>
              </select>
            </div>
            {timerConfig.mode === 'byo-yomi' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="new-game-main-time" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.mainTimeMin')}</label>
                    <input
                      id="new-game-main-time"
                      type="number"
                      min={0}
                      step={1}
                      value={timerConfig.mainTimeMinutes}
                      onChange={(e) =>
                        updateTimerConfig({
                          mainTimeMinutes: Math.max(0, parseFloat(e.target.value || '0')),
                        })
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="new-game-byo-yomi" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.byoYomiSeconds')}</label>
                    <input
                      id="new-game-byo-yomi"
                      type="number"
                      min={1}
                      step={1}
                      value={timerConfig.byoLengthSeconds}
                      onChange={(e) =>
                        updateTimerConfig({
                          byoLengthSeconds: Math.max(1, parseInt(e.target.value || '1', 10)),
                        })
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="new-game-byo-periods" className="text-[var(--ui-text-muted)] text-sm">{t('common.periods')}</label>
                    <input
                      id="new-game-byo-periods"
                      type="number"
                      min={1}
                      step={1}
                      value={timerConfig.byoPeriods}
                      onChange={(e) =>
                        updateTimerConfig({
                          byoPeriods: Math.max(1, parseInt(e.target.value || '1', 10)),
                        })
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                  </div>
                </div>
                <div className="text-xs ui-text-faint">
                  {t('newGame.byoYomiSummary', { periods: timerConfig.byoPeriods, seconds: timerConfig.byoLengthSeconds })}
                </div>
              </>
            )}
          </div>
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-wide ui-text-faint">{t('common.opponent')}</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 col-span-2">
                <label htmlFor="new-game-opponent" className="text-[var(--ui-text-muted)] text-sm">{t('common.opponent')}</label>
                <select
                  id="new-game-opponent"
                  value={aiConfig.opponent}
                  onChange={(e) => updateAiConfig({ opponent: e.target.value as AiOpponent })}
                  className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                >
                  <option value="none">{t('common.humanLocal')}</option>
                  <option value="black">{t('newGame.aiAsBlack')}</option>
                  <option value="white">{t('newGame.aiAsWhite')}</option>
                </select>
              </div>
            </div>
            {showAiOptions && (
              <>
                <div className="text-xs ui-text-faint">
                  {t('newGame.youPlayAs', { color: humanColor === 'black' ? t('common.black') : t('common.white') })}
                </div>
                <div className="space-y-2">
                  <div className="text-[var(--ui-text-muted)] text-sm">{t('common.chooseABot')}</div>
                  <BotPersonaPicker selectedId={personaId} onSelect={selectPersona} />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedAi((prev) => !prev)}
                  className="text-xs font-semibold text-[var(--ui-accent)] hover:underline"
                  aria-expanded={showAdvancedAi}
                >
                  {showAdvancedAi ? t('newGame.hideAdvancedStrategyOptions') : t('newGame.advancedStrategyOptions')}
                </button>
                <div className={showAdvancedAi ? 'space-y-1' : 'hidden'}>
                  <label htmlFor="new-game-ai-strategy" className="text-[var(--ui-text-muted)] text-sm">{t('common.policy')}</label>
                  <select
                    id="new-game-ai-strategy"
                    value={aiConfig.aiStrategy}
                    onChange={(e) => {
                      setPersonaId(null);
                      updateAiConfig({ aiStrategy: e.target.value as GameSettings['aiStrategy'] });
                    }}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  >
                    <option value="default">{t('engine.defaultEngineTopMove')}</option>
                    <option value="rank">{t('newGame.rankKatrain')}</option>
                    <option value="simple">{t('analysis.simpleOwnership')}</option>
                    <option value="settle">{t('common.settleStones')}</option>
                    <option value="scoreloss">{t('common.scorelossWeaker')}</option>
                    <option value="policy">{t('common.policy')}</option>
                    <option value="weighted">{t('common.policyWeighted')}</option>
                    <option value="jigo">{t('common.jigo')}</option>
                    <option value="pick">{t('common.pick')}</option>
                    <option value="local">{t('common.local')}</option>
                    <option value="tenuki">{t('common.tenuki')}</option>
                    <option value="territory">{t('common.territory')}</option>
                    <option value="influence">{t('common.influence')}</option>
                  </select>
                </div>
                {aiConfig.aiStrategy === 'rank' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-rank-target" className="text-[var(--ui-text-muted)] text-sm">{t('newGame.strengthRankTarget')}</label>
                    <input
                      id="new-game-ai-rank-target"
                      type="number"
                      step={0.5}
                      value={aiConfig.aiRankKyu}
                      onChange={(e) => updateAiConfig({ aiRankKyu: parseFloat(e.target.value || '0') })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">Higher = weaker. Example: 4 ≈ 4k, 0 ≈ 1d.</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'scoreloss' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-scoreloss-strength" className="text-[var(--ui-text-muted)] text-sm">{t('common.strengthC')}</label>
                    <input
                      id="new-game-ai-scoreloss-strength"
                      type="number"
                      min={0}
                      step={0.05}
                      value={aiConfig.aiScoreLossStrength}
                      onChange={(e) => updateAiConfig({ aiScoreLossStrength: Math.max(0, parseFloat(e.target.value || '0')) })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">{t('common.higherStrongerLowerMoreRandom')}</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'jigo' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-target-score" className="text-[var(--ui-text-muted)] text-sm">{t('analysis.targetScore')}</label>
                    <input
                      id="new-game-ai-target-score"
                      type="number"
                      step={0.1}
                      value={aiConfig.aiJigoTargetScore}
                      onChange={(e) => updateAiConfig({ aiJigoTargetScore: parseFloat(e.target.value || '0') })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">{t('analysis.aiAimsForThisScoreLeadForTheSideToPlay')}</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'default' && (
                  <div className="text-xs ui-text-faint">
                    {t('newGame.strengthFixedByEngine')}
                  </div>
                )}
                {(aiConfig.aiStrategy === 'policy' ||
                  aiConfig.aiStrategy === 'weighted' ||
                  aiConfig.aiStrategy === 'pick' ||
                  aiConfig.aiStrategy === 'local' ||
                  aiConfig.aiStrategy === 'tenuki' ||
                  aiConfig.aiStrategy === 'territory' ||
                  aiConfig.aiStrategy === 'influence' ||
                  aiConfig.aiStrategy === 'simple' ||
                  aiConfig.aiStrategy === 'settle') && (
                  <div className="text-xs ui-text-faint">
                    {t('newGame.strengthDependsOnStrategySettings')}
                  </div>
                )}
                {(aiConfig.aiStrategy === 'simple' ||
                  aiConfig.aiStrategy === 'settle' ||
                  aiConfig.aiStrategy === 'policy' ||
                  aiConfig.aiStrategy === 'weighted' ||
                  aiConfig.aiStrategy === 'pick' ||
                  aiConfig.aiStrategy === 'local' ||
                  aiConfig.aiStrategy === 'tenuki' ||
                  aiConfig.aiStrategy === 'territory' ||
                  aiConfig.aiStrategy === 'influence') && (
                  <details className="rounded-lg border border-[var(--ui-border)] ui-panel px-3 py-2">
                    <summary className="text-sm text-[var(--ui-text)] cursor-pointer select-none">
                      {t('newGame.advancedAiSettings')}
                    </summary>
                    <div className="mt-3 space-y-3">
                      {(aiConfig.aiStrategy === 'simple' || aiConfig.aiStrategy === 'settle') && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-max-points-lost" className="text-[var(--ui-text-muted)] text-sm">{t('common.maxPtLost')}</label>
                            <input
                              id="new-game-ai-ownership-max-points-lost"
                              type="number"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipMaxPointsLost}
                              onChange={(e) => updateAiConfig({ aiOwnershipMaxPointsLost: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-settled-weight" className="text-[var(--ui-text-muted)] text-sm">{t('common.settledWt')}</label>
                            <input
                              id="new-game-ai-ownership-settled-weight"
                              type="number"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipSettledWeight}
                              onChange={(e) => updateAiConfig({ aiOwnershipSettledWeight: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-opponent-factor" className="text-[var(--ui-text-muted)] text-sm">{t('common.oppFac')}</label>
                            <input
                              id="new-game-ai-ownership-opponent-factor"
                              type="number"
                              min={0}
                              step={0.1}
                              value={aiConfig.aiOwnershipOpponentFac}
                              onChange={(e) => updateAiConfig({ aiOwnershipOpponentFac: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-min-visits" className="text-[var(--ui-text-muted)] text-sm">{t('engine.minVisits')}</label>
                            <input
                              id="new-game-ai-ownership-min-visits"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiOwnershipMinVisits}
                              onChange={(e) => updateAiConfig({ aiOwnershipMinVisits: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-attach-penalty" className="text-[var(--ui-text-muted)] text-sm">{t('common.attachPen')}</label>
                            <input
                              id="new-game-ai-ownership-attach-penalty"
                              type="number"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipAttachPenalty}
                              onChange={(e) => updateAiConfig({ aiOwnershipAttachPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-tenuki-penalty" className="text-[var(--ui-text-muted)] text-sm">{t('common.tenukiPen')}</label>
                            <input
                              id="new-game-ai-ownership-tenuki-penalty"
                              type="number"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipTenukiPenalty}
                              onChange={(e) => updateAiConfig({ aiOwnershipTenukiPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'policy' && (
                        <div className="space-y-1">
                          <label htmlFor="new-game-ai-policy-opening-moves" className="text-[var(--ui-text-muted)] text-sm">{t('common.openingMoves')}</label>
                          <input
                            id="new-game-ai-policy-opening-moves"
                            type="number"
                            min={0}
                            step={1}
                            value={aiConfig.aiPolicyOpeningMoves}
                            onChange={(e) => updateAiConfig({ aiPolicyOpeningMoves: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                            className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                          />
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'weighted' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-override" className="text-[var(--ui-text-muted)] text-sm">{t('common.override')}</label>
                            <input
                              id="new-game-ai-weighted-override"
                              type="number"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiWeightedPickOverride}
                              onChange={(e) => updateAiConfig({ aiWeightedPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-weaken" className="text-[var(--ui-text-muted)] text-sm">{t('common.weaken')}</label>
                            <input
                              id="new-game-ai-weighted-weaken"
                              type="number"
                              min={0.01}
                              step={0.05}
                              value={aiConfig.aiWeightedWeakenFac}
                              onChange={(e) => updateAiConfig({ aiWeightedWeakenFac: Math.max(0.01, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-lower" className="text-[var(--ui-text-muted)] text-sm">{t('common.lower')}</label>
                            <input
                              id="new-game-ai-weighted-lower"
                              type="number"
                              min={0}
                              step={0.001}
                              value={aiConfig.aiWeightedLowerBound}
                              onChange={(e) => updateAiConfig({ aiWeightedLowerBound: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'pick' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-override" className="text-[var(--ui-text-muted)] text-sm">{t('common.override')}</label>
                            <input
                              id="new-game-ai-pick-override"
                              type="number"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiPickPickOverride}
                              onChange={(e) => updateAiConfig({ aiPickPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-n" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickN')}</label>
                            <input
                              id="new-game-ai-pick-n"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiPickPickN}
                              onChange={(e) => updateAiConfig({ aiPickPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-frac" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickFrac')}</label>
                            <input
                              id="new-game-ai-pick-frac"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiPickPickFrac}
                              onChange={(e) => updateAiConfig({ aiPickPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'local' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-override" className="text-[var(--ui-text-muted)] text-sm">{t('common.override')}</label>
                            <input
                              id="new-game-ai-local-override"
                              type="number"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiLocalPickOverride}
                              onChange={(e) => updateAiConfig({ aiLocalPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-stddev" className="text-[var(--ui-text-muted)] text-sm">{t('common.stddev')}</label>
                            <input
                              id="new-game-ai-local-stddev"
                              type="number"
                              min={0.1}
                              step={0.5}
                              value={aiConfig.aiLocalStddev}
                              onChange={(e) => updateAiConfig({ aiLocalStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-endgame" className="text-[var(--ui-text-muted)] text-sm">{t('common.endgame')}</label>
                            <input
                              id="new-game-ai-local-endgame"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiLocalEndgame}
                              onChange={(e) => updateAiConfig({ aiLocalEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-pick-n" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickN')}</label>
                            <input
                              id="new-game-ai-local-pick-n"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiLocalPickN}
                              onChange={(e) => updateAiConfig({ aiLocalPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-pick-frac" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickFrac')}</label>
                            <input
                              id="new-game-ai-local-pick-frac"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiLocalPickFrac}
                              onChange={(e) => updateAiConfig({ aiLocalPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'tenuki' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-override" className="text-[var(--ui-text-muted)] text-sm">{t('common.override')}</label>
                            <input
                              id="new-game-ai-tenuki-override"
                              type="number"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiTenukiPickOverride}
                              onChange={(e) => updateAiConfig({ aiTenukiPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-stddev" className="text-[var(--ui-text-muted)] text-sm">{t('common.stddev')}</label>
                            <input
                              id="new-game-ai-tenuki-stddev"
                              type="number"
                              min={0.1}
                              step={0.5}
                              value={aiConfig.aiTenukiStddev}
                              onChange={(e) => updateAiConfig({ aiTenukiStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-endgame" className="text-[var(--ui-text-muted)] text-sm">{t('common.endgame')}</label>
                            <input
                              id="new-game-ai-tenuki-endgame"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiTenukiEndgame}
                              onChange={(e) => updateAiConfig({ aiTenukiEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-pick-n" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickN')}</label>
                            <input
                              id="new-game-ai-tenuki-pick-n"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiTenukiPickN}
                              onChange={(e) => updateAiConfig({ aiTenukiPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-pick-frac" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickFrac')}</label>
                            <input
                              id="new-game-ai-tenuki-pick-frac"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiTenukiPickFrac}
                              onChange={(e) => updateAiConfig({ aiTenukiPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {(aiConfig.aiStrategy === 'territory' || aiConfig.aiStrategy === 'influence') && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-override" className="text-[var(--ui-text-muted)] text-sm">{t('common.override')}</label>
                            <input
                              id="new-game-ai-edge-override"
                              type="number"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickOverride : aiConfig.aiTerritoryPickOverride}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickOverride: v }
                                    : { aiTerritoryPickOverride: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-threshold" className="text-[var(--ui-text-muted)] text-sm">{t('common.threshold')}</label>
                            <input
                              id="new-game-ai-edge-threshold"
                              type="number"
                              min={0}
                              step={0.5}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceThreshold : aiConfig.aiTerritoryThreshold}
                              onChange={(e) => {
                                const v = Math.max(0, parseFloat(e.target.value || '0'));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceThreshold: v }
                                    : { aiTerritoryThreshold: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-line-weight" className="text-[var(--ui-text-muted)] text-sm">{t('common.lineWt')}</label>
                            <input
                              id="new-game-ai-edge-line-weight"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceLineWeight : aiConfig.aiTerritoryLineWeight}
                              onChange={(e) => {
                                const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceLineWeight: v }
                                    : { aiTerritoryLineWeight: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-pick-n" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickN')}</label>
                            <input
                              id="new-game-ai-edge-pick-n"
                              type="number"
                              min={0}
                              step={1}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickN : aiConfig.aiTerritoryPickN}
                              onChange={(e) => {
                                const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickN: v }
                                    : { aiTerritoryPickN: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-pick-frac" className="text-[var(--ui-text-muted)] text-sm">{t('common.pickFrac')}</label>
                            <input
                              id="new-game-ai-edge-pick-frac"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickFrac : aiConfig.aiTerritoryPickFrac}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickFrac: v }
                                    : { aiTerritoryPickFrac: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-endgame" className="text-[var(--ui-text-muted)] text-sm">{t('common.endgame')}</label>
                            <input
                              id="new-game-ai-edge-endgame"
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceEndgame : aiConfig.aiTerritoryEndgame}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceEndgame: v }
                                    : { aiTerritoryEndgame: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                )}
              </>
            )}
          </div>
          <div className="text-xs ui-text-faint">
            {t('newGame.startNewGameHint', { size: boardSize })}
          </div>
        </div>
        <div className="px-4 py-3 border-t border-[var(--ui-border)] flex justify-end gap-2 ui-bar">
          <button type="button"
            className="px-3 py-2 rounded bg-[var(--ui-surface-2)] text-[var(--ui-text)] hover:brightness-110"
            onClick={onClose}
          >
            {t('common.cancel')}
                      </button>
          <button type="button"
            className="px-3 py-2 rounded ui-accent-bg hover:brightness-110"
            onClick={() =>
              onStart({
                komi: Number.isFinite(komi) ? komi : defaultKomi,
                rules,
                boardSize,
                handicap,
                info: gameInfo,
                aiConfig,
                timerConfig,
              })
            }
          >
            Start
          </button>
        </div>
      </div>
    </div>
  );
};
