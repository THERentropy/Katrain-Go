import { parseSgf } from './sgf';
import i18n from '../i18n';

export function assertValidLibrarySgfImport(sgf: string): void {
  if (!sgf.trim()) throw new Error(i18n.t('common.emptySgfImport'));

  try {
    parseSgf(sgf.trim());
  } catch {
    throw new Error(i18n.t('common.invalidSgfImport'));
  }
}
