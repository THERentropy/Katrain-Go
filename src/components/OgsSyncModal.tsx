import React from 'react';
import { FaCloudDownloadAlt, FaTimes } from 'react-icons/fa';
import { readLocalStorage, writeLocalStorage } from '../utils/storage';
import {
  OGS_SYNC_USERNAME_STORAGE_KEY,
  collectExistingOgsGameIds,
  downloadNewOgsGames,
  listOgsFinishedGames,
  resolveOgsPlayer,
  type OgsSyncProgress,
  type OgsSyncedGame,
} from '../utils/ogsSync';
import type { LibraryItem } from '../utils/library';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { Trans, useTranslation } from 'react-i18next';

interface OgsSyncModalProps {
  items: LibraryItem[];
  onClose: () => void;
  onImport: (username: string, games: OgsSyncedGame[]) => void;
}

type SyncSummary = {
  added: number;
  skipped: number;
  failed: number;
  username: string;
};

const LIMIT_OPTIONS = [10, 25, 50] as const;

export const OgsSyncModal: React.FC<OgsSyncModalProps> = ({ items, onClose, onImport }) => {
  const { t } = useTranslation();
  const [username, setUsername] = React.useState(
    () => readLocalStorage(OGS_SYNC_USERNAME_STORAGE_KEY) ?? ''
  );
  const [limit, setLimit] = React.useState<number>(25);
  const [isRunning, setIsRunning] = React.useState(false);
  const [progress, setProgress] = React.useState<OgsSyncProgress | null>(null);
  const [summary, setSummary] = React.useState<SyncSummary | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const cancelledRef = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  useEscapeToClose(onClose);

  React.useEffect(() => {
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const runSync = async () => {
    const trimmed = username.trim();
    if (!trimmed || isRunning) return;
    cancelledRef.current = false;
    setIsRunning(true);
    setError(null);
    setSummary(null);
    setProgress(null);
    try {
      const player = await resolveOgsPlayer(trimmed);
      writeLocalStorage(OGS_SYNC_USERNAME_STORAGE_KEY, player.username);
      const games = await listOgsFinishedGames(player.id, limit);
      if (games.length === 0) {
        setError(t('library.noFinishedOgsGames', { username: player.username }));
        return;
      }
      const { synced, skipped, failed } = await downloadNewOgsGames(
        games,
        collectExistingOgsGameIds(items),
        setProgress,
        () => cancelledRef.current
      );
      if (cancelledRef.current) return;
      if (synced.length > 0) onImport(player.username, synced);
      setSummary({
        added: synced.length,
        skipped,
        failed: failed.length,
        username: player.username,
      });
    } catch (cause) {
      if (!cancelledRef.current) {
        setError(cause instanceof Error ? cause.message : t('library.ogsSyncFailed'));
      }
    } finally {
      setIsRunning(false);
      setProgress(null);
    }
  };

  const summaryText = (result: SyncSummary): string => {
    const parts = [
      t('library.addedGamesToOgsFolder', { count: result.added, username: result.username }),
    ];
    if (result.skipped > 0) parts.push(t('library.alreadyInLibrary', { count: result.skipped }));
    if (result.failed > 0) parts.push(t('library.failedToDownloadCount', { count: result.failed }));
    return parts.join(' ');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 mobile-safe-inset mobile-safe-area-bottom">
      <div
        className="ui-panel flex w-full max-w-lg flex-col overflow-hidden rounded-lg border shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ogs-sync-title"
      >
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
          <h2 id="ogs-sync-title" className="text-lg font-semibold text-[var(--ui-text)]">
            {t('library.syncOgsGames')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('library.closeOGSSync')}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="text-sm text-[var(--ui-text-muted)]">
            <Trans
              i18nKey="library.ogsSyncDescription"
              components={{ f: <span className="font-semibold" /> }}
            />
          </div>
          <label className="block text-sm font-medium text-[var(--ui-text)]" htmlFor="ogs-sync-username">
            {t('library.ogsUsername')}
          </label>
          <input
            id="ogs-sync-username"
            ref={inputRef}
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setError(null);
              setSummary(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void runSync();
            }}
            disabled={isRunning}
            className="w-full rounded-lg border ui-input px-3 py-2 text-sm text-[var(--ui-text)]"
            placeholder={t('library.eGYourOGSAccountName')}
            autoComplete="off"
            spellCheck={false}
          />
          <label className="block text-sm font-medium text-[var(--ui-text)]" htmlFor="ogs-sync-limit">
            {t('library.fetchUpTo')}
          </label>
          <select
            id="ogs-sync-limit"
            value={limit}
            onChange={(event) => setLimit(Number(event.target.value))}
            disabled={isRunning}
            className="ui-input rounded border px-2 py-1 text-sm text-[var(--ui-text)]"
          >
            {LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t('library.mostRecentGames', { count: option })}
              </option>
            ))}
          </select>

          {isRunning && (
            <div
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm text-[var(--ui-text-muted)]"
              role="status"
              aria-live="polite"
            >
              {progress && progress.total > 0
                ? t('library.downloadingGameDetail', {
                    done: Math.min(progress.downloaded + 1, progress.total),
                    total: progress.total,
                    matchup: progress.current ? ` ${progress.current.black} vs ${progress.current.white}` : '',
                  })
                : t('library.lookingUpPlayerAndGames')}
            </div>
          )}
          {error && (
            <div className="ui-danger-soft rounded-lg border px-3 py-2 text-sm" role="alert">
              {error}
            </div>
          )}
          {summary && (
            <div
              className="rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] px-3 py-2 text-sm text-[var(--ui-accent)]"
              role="status"
            >
              {summaryText(summary)}
            </div>
          )}
        </div>

        <div className="ui-bar flex items-center justify-end gap-2 border-t border-[var(--ui-border)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
          >
            {summary ? t('common.done') : t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => void runSync()}
            disabled={!username.trim() || isRunning}
            className="min-h-11 rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 py-2 text-sm font-semibold text-[var(--ui-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <FaCloudDownloadAlt aria-hidden="true" />
              {isRunning ? t('library.syncing') : summary ? t('library.syncAgain') : t('library.sync')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

OgsSyncModal.displayName = 'OgsSyncModal';
