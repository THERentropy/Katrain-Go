import React from 'react';
import { FaTimes } from 'react-icons/fa';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import type { AutoSavedGame } from '../utils/autoSave';
import { useTranslation } from 'react-i18next';

type AutoSaveRecoveryModalProps = {
  snapshot: AutoSavedGame;
  onRestore: () => void;
  onDismiss: () => void;
};

export const AutoSaveRecoveryModal: React.FC<AutoSaveRecoveryModalProps> = ({
  snapshot,
  onRestore,
  onDismiss,
}) => {
  const { t } = useTranslation();
  const savedAt = new Date(snapshot.savedAt);
  const savedAtLabel = Number.isFinite(savedAt.getTime()) ? savedAt.toLocaleString() : t('common.anEarlierSession');
  useEscapeToClose(onDismiss);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auto-save-recovery-title"
        aria-describedby="auto-save-recovery-description"
        className="ui-panel border rounded-lg shadow-xl w-full max-w-md overflow-hidden"
      >
        <div className="ui-bar border-b border-[var(--ui-border)] px-4 py-3 flex items-center justify-between">
          <h2 id="auto-save-recovery-title" className="text-base font-semibold text-[var(--ui-text)]">
            {t('data.restoreAutoSavedGame')}
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('common.close')}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <p id="auto-save-recovery-description" className="text-sm text-[var(--ui-text-muted)]">
            {t('data.unsavedGameAvailable', { time: savedAtLabel })}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="panel-action-button" onClick={onDismiss} autoFocus>
              {t('common.keepCurrent')}
            </button>
            <button type="button" className="panel-action-button active" onClick={onRestore}>
              {t('common.restore')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
