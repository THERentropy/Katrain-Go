import React from 'react';
import { FaCheck, FaCheckCircle, FaCopy, FaExclamationTriangle, FaInfoCircle, FaTimes } from 'react-icons/fa';
import { copyTextToClipboard } from '../../utils/clipboard';
import { useTranslation } from 'react-i18next';

export type NotificationToastType = 'info' | 'error' | 'success';

export interface NotificationToastMessage {
  message: string;
  type: NotificationToastType;
  copyText?: string;
}

interface NotificationToastProps {
  notification: NotificationToastMessage;
  onClose: () => void;
  commandBarVisible?: boolean;
}

const notificationMeta = {
  info: {
    Icon: FaInfoCircle,
    labelKey: 'common.info',
    role: 'status',
    live: 'polite',
  },
  success: {
    Icon: FaCheckCircle,
    labelKey: 'common.success',
    role: 'status',
    live: 'polite',
  },
  error: {
    Icon: FaExclamationTriangle,
    labelKey: 'common.error2',
    role: 'alert',
    live: 'assertive',
  },
} as const;

export function NotificationToast({ notification, onClose, commandBarVisible = false }: NotificationToastProps) {
  const { t } = useTranslation();
  const meta = notificationMeta[notification.type];
  const Icon = meta.Icon;
  const typeLabel = t(meta.labelKey);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const canCopy = notification.type === 'error';

  React.useEffect(() => {
    setCopyState('idle');
  }, [notification.copyText, notification.message, notification.type]);

  const handleCopy = async () => {
    setCopyState((await copyTextToClipboard(notification.copyText ?? notification.message)) ? 'copied' : 'failed');
  };

  return (
    <div
      className={['notification-toast-region', commandBarVisible ? 'notification-toast-region--below-command-bar' : ''].join(' ')}
      data-notification-region="true"
    >
      <div
        className={`notification-toast notification-toast-${notification.type}`}
        role={meta.role}
        aria-live={meta.live}
        aria-atomic="true"
        data-notification="true"
        data-notification-type={notification.type}
      >
        <span className="notification-toast-icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="notification-toast-message">
          <span className="sr-only">{typeLabel}: </span>
          {notification.message}
        </span>
        {canCopy && (
          <button
            type="button"
            className={['notification-toast-action', copyState === 'copied' ? 'copied' : ''].join(' ')}
            onClick={() => void handleCopy()}
            aria-label={
              copyState === 'copied'
                ? t('common.copied')
                : copyState === 'failed'
                  ? t('common.copyFailed')
                  : t('notify.copyNotification')
            }
            title={copyState === 'copied' ? t('common.copied') : copyState === 'failed' ? t('common.copyFailed') : t('notify.copyNotification')}
            data-notification-copy="true"
          >
            {copyState === 'copied' ? <FaCheck size={13} /> : <FaCopy size={13} />}
          </button>
        )}
        <button
          type="button"
          className="notification-toast-close"
          onClick={onClose}
          aria-label={t('notify.dismissNotification')}
          title={t('notify.dismissNotification')}
        >
          <FaTimes size={13} />
        </button>
      </div>
    </div>
  );
}
