import { describe, expect, it } from 'vitest';
import {
  APP_LOCALE_OPTIONS,
  getAppLocaleHtmlLang,
  getAppLocaleOption,
  getAppLocaleShortLabel,
  getPreferredAppLocaleId,
  isAppLocaleId,
} from '../src/utils/locales';

describe('app locales', () => {
  it('registers only the zh and zh-TW locales', () => {
    expect(APP_LOCALE_OPTIONS.map((locale) => locale.value)).toEqual(['zh', 'zh-TW']);
    expect(getAppLocaleHtmlLang('zh')).toBe('zh-Hans');
    expect(getAppLocaleHtmlLang('zh-TW')).toBe('zh-Hant');
    expect(getAppLocaleOption('zh').nativeLabel).toBe('简体中文');
    expect(getAppLocaleOption('zh-TW').nativeLabel).toBe('繁體中文');
    expect(getAppLocaleOption('zh-TW').htmlLang).toBe('zh-Hant');
    expect(getAppLocaleOption('zh-TW').languageLabel).toBe('語言');
    expect(getAppLocaleOption('zh-TW').changeLanguageLabel).toBe('變更語言');
    expect(getAppLocaleOption('zh-TW').selectLanguageLabel).toBe('選擇語言');
    expect(getAppLocaleShortLabel('zh')).toBe('简');
    expect(getAppLocaleShortLabel('zh-TW')).toBe('繁');
  });

  it('validates persisted locale ids defensively', () => {
    expect(isAppLocaleId('zh')).toBe(true);
    expect(isAppLocaleId('zh-TW')).toBe(true);
    expect(isAppLocaleId('en')).toBe(false);
    expect(isAppLocaleId('pt')).toBe(false);
    expect(isAppLocaleId(null)).toBe(false);
  });

  it('always prefers zh regardless of browser languages', () => {
    expect(getPreferredAppLocaleId(['fr-CA', 'en-US'])).toBe('zh');
    expect(getPreferredAppLocaleId(['pt-BR', 'zh-TW'])).toBe('zh');
    expect(getPreferredAppLocaleId(['zh-CN'])).toBe('zh');
    expect(getPreferredAppLocaleId(['', null, 'pt-BR'])).toBe('zh');
    expect(getPreferredAppLocaleId()).toBe('zh');
  });
});
