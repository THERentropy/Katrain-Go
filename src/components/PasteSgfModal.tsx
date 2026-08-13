import React from 'react';
import { FaCamera, FaClipboard, FaTimes } from 'react-icons/fa';
import { readClipboardText } from '../utils/clipboard';
import { getPasteSgfInputInfo, type PasteSgfSubmitResult } from '../utils/pasteSgfInput';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useTranslation } from 'react-i18next';

type PasteSgfStatusTone = 'info' | 'error';

type PasteSgfStatus = {
  text: string;
  tone: PasteSgfStatusTone;
};

interface PasteSgfModalProps {
  onClose: () => void;
  onSubmit: (text: string) => Promise<PasteSgfSubmitResult>;
  onOpenPhotoBoard?: () => void;
}

export const PasteSgfModal: React.FC<PasteSgfModalProps> = ({ onClose, onSubmit, onOpenPhotoBoard }) => {
  const { t } = useTranslation();
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState('');
  const [status, setStatus] = React.useState<PasteSgfStatus | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const inputInfo = React.useMemo(() => getPasteSgfInputInfo(text), [text]);
  useEscapeToClose(onClose);

  React.useEffect(() => {
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  }, []);

  const updateText = (nextText: string) => {
    setText(nextText);
    setStatus(null);
  };

  const readClipboard = async () => {
    setStatus(null);
    const clipboardText = await readClipboardText();
    if (clipboardText === null) {
      setStatus({ text: t('common.clipboardUnavailable'), tone: 'error' });
      return;
    }
    updateText(clipboardText);
    if (!clipboardText.trim()) setStatus({ text: t('common.clipboardIsEmpty'), tone: 'info' });
  };

  const submit = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) return;
    setStatus({ text: inputInfo.submitStatus, tone: 'info' });
    setIsSubmitting(true);
    try {
      const result = await onSubmit(trimmed);
      if (result === 'loaded') onClose();
      else if (result === 'cancelled') {
        setStatus({ text: t('data.importCanceledYourCurrentGameWasLeftUnchanged'), tone: 'info' });
      } else {
        setStatus({ text: inputInfo.errorStatus, tone: 'error' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusClass =
    status?.tone === 'error'
      ? 'ui-danger-soft'
      : 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 mobile-safe-inset mobile-safe-area-bottom">
      <div
        className="ui-panel flex w-full max-w-2xl flex-col overflow-hidden rounded-lg border shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="paste-sgf-title"
      >
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
          <h2 id="paste-sgf-title" className="text-lg font-semibold text-[var(--ui-text)]">{t('library.pasteSGFOGS')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('library.closePasteSGF')}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => updateText(event.target.value)}
            className="min-h-[220px] w-full resize-y rounded-lg border ui-input px-3 py-2 font-mono text-sm text-[var(--ui-text)]"
            placeholder={t('common.sgfOrOgsUrlPlaceholder')}
            aria-label={t('library.sgfTextOrOGSGameURL')}
            aria-describedby="paste-sgf-helper paste-sgf-detection"
          />
          <div id="paste-sgf-helper" className="text-xs ui-text-faint">
            {t('library.pasteSgfHelperText')}
          </div>
          <div
            id="paste-sgf-detection"
            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm text-[var(--ui-text-muted)]"
            data-paste-sgf-input-kind={inputInfo.kind}
          >
            {inputInfo.helper}
          </div>
          {status && (
            <div
              className={`rounded-lg border px-3 py-2 text-sm ${statusClass}`}
              role={status.tone === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              {status.text}
            </div>
          )}
        </div>

        <div className="ui-bar flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-border)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={readClipboard}
              className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
            >
              <span className="inline-flex items-center gap-2"><FaClipboard /> {t('common.readClipboard')}</span>
            </button>
            {onOpenPhotoBoard && (
              <button
                type="button"
                onClick={onOpenPhotoBoard}
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
                title={t('board.useABoardScreenshotOrCameraPhoto')}
                data-paste-sgf-photo-board="true"
              >
                <span className="inline-flex items-center gap-2"><FaCamera /> {t('board.photoBoard')}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
            >
              {t('common.cancel')}
                          </button>
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim() || isSubmitting}
              aria-label={t('library.openPastedSGFOrOGSURL')}
              className="min-h-11 rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 py-2 text-sm font-semibold text-[var(--ui-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? t('common.opening') : t('common.open')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

PasteSgfModal.displayName = 'PasteSgfModal';
