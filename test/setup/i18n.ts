// Test setup: synchronously initialize i18next with the same placeholder
// resources used by src/i18n.ts so useTranslation works in node-rendered tests.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zh from '../../src/locales/zh.json';
import zhTW from '../../src/locales/zh-TW.json';

export const resources = {
  zh,
  'zh-TW': zhTW,
} as const;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: 'zh',
    fallbackLng: 'zh',
    // Keep in sync with src/i18n.ts: flat `ns.key` dictionaries.
    keySeparator: false,
    nsSeparator: '.',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });
}
