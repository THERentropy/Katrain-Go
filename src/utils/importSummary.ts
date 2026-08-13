import i18n from '../i18n';
export function formatRestoredAnalysisSuffix(count: number): string {
  const normalized = Math.floor(count);
  if (!Number.isFinite(count) || normalized <= 0) return '';
  return i18n.t('common.restoredAnalysisSuffix', { count: normalized });

}

export function appendRestoredAnalysisSummary(message: string, count: number): string {
  const suffix = formatRestoredAnalysisSuffix(count);
  if (!suffix) return message;
  const trimmed = message.trim().replace(/[.!?]+$/, '');
  return `${trimmed} ${suffix}.`;
}
