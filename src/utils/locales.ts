import type { AppLocaleId } from '../types';

export type AppLocaleOption = {
  value: AppLocaleId;
  label: string;
  nativeLabel: string;
  htmlLang: string;
  languageLabel: string;
  changeLanguageLabel: string;
  selectLanguageLabel: string;
  shortLabel?: string; // Compact code shown in the switcher chip; defaults to value.toUpperCase().
};

export const APP_LOCALE_OPTIONS: AppLocaleOption[] = [
  { value: 'zh', label: '简体中文', nativeLabel: '简体中文', htmlLang: 'zh-Hans', languageLabel: '语言', changeLanguageLabel: '更改语言', selectLanguageLabel: '选择语言', shortLabel: '简' },
  { value: 'zh-TW', label: '繁體中文', nativeLabel: '繁體中文', htmlLang: 'zh-Hant', languageLabel: '語言', changeLanguageLabel: '變更語言', selectLanguageLabel: '選擇語言', shortLabel: '繁' },
];

const APP_LOCALE_IDS = new Set<AppLocaleId>(APP_LOCALE_OPTIONS.map((locale) => locale.value));

export function isAppLocaleId(value: unknown): value is AppLocaleId {
  return typeof value === 'string' && APP_LOCALE_IDS.has(value as AppLocaleId);
}

export function getAppLocaleOption(value: AppLocaleId): AppLocaleOption {
  return APP_LOCALE_OPTIONS.find((locale) => locale.value === value) ?? APP_LOCALE_OPTIONS[0]!;
}

export function getAppLocaleHtmlLang(value: AppLocaleId): string {
  return getAppLocaleOption(value).htmlLang;
}

export function getAppLocaleShortLabel(value: AppLocaleId): string {
  const option = getAppLocaleOption(value);
  return option.shortLabel ?? option.value.toUpperCase();
}

export function getPreferredAppLocaleId(languageTags?: readonly unknown[]): AppLocaleId {
  void languageTags;
  return 'zh';
}
