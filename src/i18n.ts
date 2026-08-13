import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zh from './locales/zh.json';
import zhTW from './locales/zh-TW.json';

// Placeholder resource bundles. Later batches will fill the real dictionaries
// by extracting hardcoded literals into t() calls.
export const resources = {
  zh,
  'zh-TW': zhTW,
} as const;

void i18n.use(initReactI18next).init({
  resources,
  lng: 'zh',
  fallbackLng: 'zh',
  // Dictionaries are flat `ns.key` maps (no nested keys, no dots in key
  // names), so resolve namespaces via '.' and disable nested key lookup.
  keySeparator: false,
  nsSeparator: '.',
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

export default i18n;
