import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { useTranslation } from 'react-i18next';
import i18n from '../src/i18n';

describe('i18n foundation', () => {
  it('initializes i18next synchronously with zh resources', () => {
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe('zh');
    expect(i18n.options.fallbackLng).toEqual(['zh']);
    expect(i18n.hasResourceBundle('zh', 'common')).toBe(true);
    expect(i18n.hasResourceBundle('zh-TW', 'common')).toBe(true);
  });

  it('resolves flat ns.key lookups to translated text (not the key itself)', () => {
    // Guards the keySeparator/nsSeparator configuration: reverting to
    // i18next defaults would make t('ns.key') return the raw key string.
    expect(i18n.t('common.pass')).toBe('停一手');
    expect(i18n.t('notify.dismissNotification')).toBe('关闭通知');
  });

  it('supports useTranslation in node rendering without suspense', () => {
    const Probe = () => {
      const { i18n: instance } = useTranslation('common');
      return <span lang={instance.language}>i18n-ready</span>;
    };
    const html = renderToStaticMarkup(<Probe />);
    expect(html).toContain('lang="zh"');
    expect(html).toContain('i18n-ready');
  });

  it('can switch to zh-TW and back without breaking zh default', async () => {
    await i18n.changeLanguage('zh-TW');
    expect(i18n.language).toBe('zh-TW');
    await i18n.changeLanguage('zh');
    expect(i18n.language).toBe('zh');
  });
});
