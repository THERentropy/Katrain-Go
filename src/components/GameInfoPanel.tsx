import React from 'react';
import { shallow } from 'zustand/shallow';
import { FaCheck, FaEdit, FaExternalLinkAlt } from 'react-icons/fa';
import { useGameStore } from '../store/gameStore';
import { DEFAULT_BOARD_SIZE, type GameSettings } from '../types';
import { getMaxHandicap, normalizeBoardSize } from '../utils/boardSize';
import {
  formatGameInfoPlayer,
  formatKomiLabel,
  getFirstGameInfoLink,
  formatRulesLabel,
  getVisibleGameInfoDetails,
  hasGameInfoMetadata,
  readRootInfoValue,
} from '../utils/gameInfoDisplay';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

type GameInfoField = {
  key: string;
  label: string;
  placeholder: string;
  className?: string;
};

const playerFields: GameInfoField[] = [
  { key: 'PB', label: i18n.t('common.black'), placeholder: i18n.t('common.blackPlayerName') },
  { key: 'BR', label: i18n.t('common.rank'), placeholder: i18n.t('common.rank') },
  { key: 'PW', label: i18n.t('common.white'), placeholder: i18n.t('common.whitePlayerName') },
  { key: 'WR', label: i18n.t('common.rank'), placeholder: i18n.t('common.rank') },
];

const detailFields: GameInfoField[] = [
  { key: 'GN', label: i18n.t('common.game'), placeholder: i18n.t('common.gameName'), className: 'sm:col-span-2' },
  { key: 'EV', label: i18n.t('common.event'), placeholder: i18n.t('common.event'), className: 'sm:col-span-2' },
  { key: 'DT', label: i18n.t('common.date'), placeholder: 'YYYY-MM-DD' },
  { key: 'PC', label: i18n.t('common.place'), placeholder: i18n.t('common.place') },
  { key: 'RE', label: i18n.t('common.result'), placeholder: 'B+R, W+2.5' },
  { key: 'TM', label: i18n.t('common.time'), placeholder: i18n.t('common.mainTime') },
];

const inputClass =
  'w-full ui-input border rounded px-2 py-1.5 text-xs text-[var(--ui-text)] focus:border-[var(--ui-accent)] outline-none';

export const GameInfoPanel: React.FC = () => {
  const { t } = useTranslation();
  const { rootNode, komi, gameRules, setKomi, setHandicap, setRootProperty, updateSettings, treeVersion } = useGameStore(
    (state) => ({
      rootNode: state.rootNode,
      komi: state.komi,
      gameRules: state.settings.gameRules,
      setKomi: state.setKomi,
      setHandicap: state.setHandicap,
      setRootProperty: state.setRootProperty,
      updateSettings: state.updateSettings,
      treeVersion: state.treeVersion,
    }),
    shallow
  );
  void treeVersion;

  const rootProps = rootNode.properties ?? {};
  const valueFor = (key: string) => rootProps[key]?.[0] ?? '';
  const boardSize = normalizeBoardSize(rootNode.gameState.board.length, DEFAULT_BOARD_SIZE);
  const maxHandicap = getMaxHandicap(boardSize);
  const rawHandicap = Number.parseInt(rootProps.HA?.[0] ?? '0', 10);
  const handicap = Number.isFinite(rawHandicap) ? Math.max(0, Math.min(rawHandicap, maxHandicap)) : 0;
  const [komiInput, setKomiInput] = React.useState(() => String(komi));
  const [isEditingKomi, setIsEditingKomi] = React.useState(false);
  const [handicapInput, setHandicapInput] = React.useState(() => String(handicap));
  const [isEditingHandicap, setIsEditingHandicap] = React.useState(false);
  const [isEditingInfo, setIsEditingInfo] = React.useState(false);
  const title = readRootInfoValue(rootProps, 'GN') || t('common.untitledGame');
  const blackName = readRootInfoValue(rootProps, 'PB');
  const blackRank = readRootInfoValue(rootProps, 'BR');
  const whiteName = readRootInfoValue(rootProps, 'PW');
  const whiteRank = readRootInfoValue(rootProps, 'WR');
  const visibleDetails = getVisibleGameInfoDetails(rootProps);
  const sourceLink = getFirstGameInfoLink(rootProps);
  const hasMetadata = hasGameInfoMetadata(rootProps);
  const blackDisplay = formatGameInfoPlayer(blackName, blackRank, t('common.black'));
  const whiteDisplay = formatGameInfoPlayer(whiteName, whiteRank, t('common.white'));

  React.useEffect(() => {
    if (!isEditingKomi) setKomiInput(String(komi));
  }, [isEditingKomi, komi]);

  React.useEffect(() => {
    if (!isEditingHandicap) setHandicapInput(String(handicap));
  }, [handicap, isEditingHandicap]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
  };

  const commitKomi = () => {
    const parsed = Number(komiInput.trim());
    if (Number.isFinite(parsed)) {
      setKomi(parsed);
      setKomiInput(String(Number(parsed.toFixed(2))));
    } else {
      setKomiInput(String(komi));
    }
    setIsEditingKomi(false);
  };

  const handleKomiKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    handleKeyDown(e);
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setKomiInput(String(komi));
      setIsEditingKomi(false);
      e.currentTarget.blur();
    }
  };

  const commitHandicap = () => {
    const parsed = Number.parseInt(handicapInput.trim(), 10);
    if (Number.isFinite(parsed)) {
      const next = Math.max(0, Math.min(parsed, maxHandicap));
      setHandicap(next);
      setHandicapInput(String(next));
    } else {
      setHandicapInput(String(handicap));
    }
    setIsEditingHandicap(false);
  };

  const handleHandicapKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    handleKeyDown(e);
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setHandicapInput(String(handicap));
      setIsEditingHandicap(false);
      e.currentTarget.blur();
    }
  };

  const renderField = ({ key, label, placeholder, className }: GameInfoField) => (
    <label key={key} className={['min-w-0 space-y-1', className ?? ''].join(' ')}>
      <span className="block text-[10px] font-semibold uppercase tracking-wide ui-text-faint">
        {label}
      </span>
      <input
        value={valueFor(key)}
        onChange={(e) => setRootProperty(key, e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={inputClass}
        spellCheck={false}
      />
    </label>
  );

  const openInfoEditor = () => setIsEditingInfo(true);

  const handleDisplayKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    handleKeyDown(e);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openInfoEditor();
    }
  };

  const renderDisplayMode = () => (
    <div
      role="button"
      tabIndex={0}
      className="w-full cursor-pointer text-left space-y-3 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 transition-colors hover:border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface-2)]"
      onClick={openInfoEditor}
      onKeyDown={handleDisplayKeyDown}
      aria-label={t('common.editGameInfo')}
      data-game-info-display="true"
    >
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-[var(--ui-text)]">{title}</div>
        <div className="mt-1 text-[11px] ui-text-faint">
          {hasMetadata ? t('common.playersEventResult') : t('common.noMetadataYet')}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div className="flex min-w-0 items-center gap-2 rounded border border-[var(--ui-border)] bg-[var(--ui-panel)] px-2 py-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-neutral-900 ring-1 ring-white/20" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide ui-text-faint">{t('common.black')}</div>
            <div className="truncate text-xs text-[var(--ui-text)]">{blackDisplay}</div>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded border border-[var(--ui-border)] bg-[var(--ui-panel)] px-2 py-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white ring-1 ring-black/30" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide ui-text-faint">{t('common.white')}</div>
            <div className="truncate text-xs text-[var(--ui-text)]">{whiteDisplay}</div>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <dt className="text-[10px] font-semibold uppercase tracking-wide ui-text-faint">{t('newGame.komi')}</dt>
          <dd className="truncate text-xs text-[var(--ui-text)]">{formatKomiLabel(komi)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[10px] font-semibold uppercase tracking-wide ui-text-faint">{t('common.rules')}</dt>
          <dd className="truncate text-xs text-[var(--ui-text)]">{formatRulesLabel(gameRules)}</dd>
        </div>
        {handicap > 0 ? (
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide ui-text-faint">{t('newGame.handicap')}</dt>
            <dd className="truncate text-xs text-[var(--ui-text)]">{handicap}</dd>
          </div>
        ) : null}
      </dl>

      {visibleDetails.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {visibleDetails.map((detail) => (
            <span
              key={detail.key}
              className="min-w-0 max-w-full rounded border border-[var(--ui-border)] bg-[var(--ui-panel)] px-2 py-1 text-[11px] text-[var(--ui-text-muted)]"
            >
              <span className="font-semibold text-[var(--ui-text)]">{detail.label}:</span>{' '}
              <span className="break-words">{detail.value}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );

  const renderEditMode = () => (
    <div className="space-y-3" data-game-info-edit-form="true">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
        {playerFields.map(renderField)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {detailFields.map(renderField)}
        <label className="min-w-0 space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide ui-text-faint">
            {t('newGame.komi')}
                      </span>
          <input
            value={komiInput}
            onChange={(e) => setKomiInput(e.target.value)}
            onFocus={() => setIsEditingKomi(true)}
            onBlur={commitKomi}
            onKeyDown={handleKomiKeyDown}
            placeholder="6.5"
            className={inputClass}
            inputMode="decimal"
            spellCheck={false}
          />
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide ui-text-faint">
            {t('newGame.handicap')}
                      </span>
          <input
            value={handicapInput}
            onChange={(e) => setHandicapInput(e.target.value)}
            onFocus={() => setIsEditingHandicap(true)}
            onBlur={commitHandicap}
            onKeyDown={handleHandicapKeyDown}
            placeholder="0"
            className={inputClass}
            inputMode="numeric"
            min={0}
            max={maxHandicap}
            spellCheck={false}
          />
        </label>
        <label className="min-w-0 space-y-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide ui-text-faint">
            {t('common.rules')}
                      </span>
          <select
            value={gameRules}
            onChange={(e) => updateSettings({ gameRules: e.target.value as GameSettings['gameRules'] })}
            onKeyDown={handleKeyDown}
            className={inputClass}
          >
            <option value="japanese">{t('common.japanese')}</option>
            <option value="chinese">{t('common.chinese')}</option>
            <option value="korean">{t('common.korean')}</option>
          </select>
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-3" data-game-info-panel="true">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[var(--ui-text)]">
            {isEditingInfo ? t('common.editingGameInfo') : t('common.gameSummary')}
          </div>
          <div className="text-[10px] ui-text-faint">
            {isEditingInfo ? t('common.sgfRootMetadata') : t('common.playersRulesResult')}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!isEditingInfo && sourceLink ? (
            <a
              className="panel-action-button inline-flex items-center gap-1"
              href={sourceLink.href}
              target="_blank"
              rel="noopener noreferrer"
              title={`Open link from ${sourceLink.sourceLabel}`}
              aria-label={`Open link from ${sourceLink.sourceLabel}`}
              data-game-info-source-link="true"
            >
              <FaExternalLinkAlt size={11} aria-hidden="true" />
              {t('common.source')}
                          </a>
          ) : null}
          <button
            type="button"
            className="panel-action-button inline-flex items-center gap-1"
            onClick={() => setIsEditingInfo((current) => !current)}
            aria-pressed={isEditingInfo}
            data-game-info-edit-toggle="true"
          >
            {isEditingInfo ? <FaCheck size={11} aria-hidden="true" /> : <FaEdit size={11} aria-hidden="true" />}
            {isEditingInfo ? t('common.done') : t('common.edit')}
          </button>
        </div>
      </div>
      {isEditingInfo ? renderEditMode() : renderDisplayMode()}
    </div>
  );
};
