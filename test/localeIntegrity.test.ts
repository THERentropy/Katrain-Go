import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resources } from './setup/i18n';

const zh = resources.zh as Record<string, Record<string, string>>;
const zhTW = resources['zh-TW'] as Record<string, Record<string, string>>;

/** All keys referenced by t('ns.key') / i18n.t('ns.key') calls in src/. */
function collectReferencedKeys(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSafe(dir)) {
      const full = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!['node_modules', 'dist', 'android', 'locales'].includes(entry.name)) walk(full);
      } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
        files.push(full);
      }
    }
  };
  for (const dir of ['src/components', 'src/utils', 'src/store', 'src/hooks', 'src/data']) walk(dir);
  return files;
}

function readdirSafe(dir: string): { name: string; isDirectory(): boolean }[] {
  // Minimal directory listing without importing node:fs promises twice.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  return fs.readdirSync(dir, { withFileTypes: true }) as never;
}

function extractKeys(source: string): string[] {
  const keys = new Set<string>();
  const re = /(?:t|i18n\.t)\s*\(\s*['"]([a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)+)['"]/g;
  for (const m of source.matchAll(re)) keys.add(m[1]);
  return [...keys];
}

function lookup(dict: Record<string, Record<string, string>>, key: string): boolean {
  const [ns, ...rest] = key.split('.');
  const entry = dict[ns!];
  return Boolean(entry && rest.join('.') in entry);
}

describe('locale dictionary integrity', () => {
  const referenced = collectReferencedKeys().flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return extractKeys(source).map((key) => ({ file, key }));
  });
  const missingInZh = referenced.filter(({ key }) => !lookup(zh, key));
  const missingInZhTW = referenced.filter(({ key }) => !lookup(zhTW, key));

  it('zh.json covers every key referenced by t() calls in src', () => {
    const unique = [...new Set(missingInZh.map((m) => `${m.file}: ${m.key}`))];
    expect(unique, `Missing zh keys:\n${unique.join('\n')}`).toEqual([]);
  });

  it('zh-TW.json covers every key referenced by t() calls in src', () => {
    const unique = [...new Set(missingInZhTW.map((m) => `${m.file}: ${m.key}`))];
    expect(unique, `Missing zh-TW keys:\n${unique.join('\n')}`).toEqual([]);
  });

  it('zh.json and zh-TW.json share the same key sets', () => {
    const zhKeys = Object.entries(zh).flatMap(([ns, entries]) =>
      Object.keys(entries).map((k) => `${ns}.${k}`)
    );
    const twKeys = Object.entries(zhTW).flatMap(([ns, entries]) =>
      Object.keys(entries).map((k) => `${ns}.${k}`)
    );
    const twSet = new Set(twKeys);
    const onlyZh = zhKeys.filter((k) => !twSet.has(k));
    const zhSet = new Set(zhKeys);
    const onlyTw = twKeys.filter((k) => !zhSet.has(k));
    expect(onlyZh, `Only in zh.json:\n${onlyZh.join('\n')}`).toEqual([]);
    expect(onlyTw, `Only in zh-TW.json:\n${onlyTw.join('\n')}`).toEqual([]);
  });
});
