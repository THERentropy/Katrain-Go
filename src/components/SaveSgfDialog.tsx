import React, { useEffect, useRef, useState } from 'react';
import { FaSave, FaTimes } from 'react-icons/fa';
import { useTranslation } from 'react-i18next';
import { useEscapeToClose } from '../hooks/useEscapeToClose';

interface SaveSgfDialogProps {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onSave: (name: string) => boolean | Promise<boolean>;
}

const NAME_INPUT_ID = 'save-sgf-name';

export const SaveSgfDialog: React.FC<SaveSgfDialogProps> = ({
  open,
  initialName,
  onClose,
  onSave,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmedName = name.trim();

  useEscapeToClose(onClose, open && !saving);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  }, [initialName, open]);

  if (!open) return null;

  const submit = async () => {
    if (!trimmedName || saving) return;
    setSaving(true);
    const saved = await onSave(trimmedName);
    if (saved) onClose();
    else setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-sgf-title"
        className="ui-panel w-full max-w-sm overflow-hidden rounded-lg border shadow-xl"
      >
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
          <h2 id="save-sgf-title" className="text-base font-semibold text-[var(--ui-text)]">
            {t('library.saveSGF')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('common.close')}
            disabled={saving}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-3 p-4">
          <div className="block space-y-1">
            <label htmlFor={NAME_INPUT_ID} className="block text-sm font-medium text-[var(--ui-text-muted)]">
              {t('data.name')}
            </label>
            <input
              id={NAME_INPUT_ID}
              ref={inputRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') void submit();
                if (event.key === 'Escape' && !saving) onClose();
              }}
              placeholder={t('data.gameName')}
              className="ui-input w-full rounded border px-3 py-2 text-sm text-[var(--ui-text)] outline-none focus:border-[var(--ui-accent)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="panel-action-button" onClick={onClose} disabled={saving}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="panel-action-button active"
              onClick={() => void submit()}
              disabled={!trimmedName || saving}
            >
              <span className="inline-flex items-center gap-2">
                <FaSave />
                {t('common.save')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

SaveSgfDialog.displayName = 'SaveSgfDialog';
