import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const includeDirs = ['src/components', 'src/utils', 'src/data', 'src/hooks', 'src/store'];
const skipFiles = new Set([
  path.join(root, 'src/utils/chineseLocalization.ts'),
  path.join(root, 'src/utils/locales.ts'),
]);
const WHITELIST_FILE = path.join(import.meta.dirname, 'english-whitelist.txt');

function listFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'android'].includes(entry.name)) out.push(...listFiles(full));
      continue;
    }
    if (/\.(tsx?|jsx?)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const hasCJK = (s) => /[\u4e00-\u9fff]/.test(s);

// Whitelisted proper nouns / key names / format examples that must never be
// translated (one per line, exact match after trim).
const whitelist = new Set(
  fs.existsSync(WHITELIST_FILE)
    ? fs
        .readFileSync(WHITELIST_FILE, 'utf8')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'))
    : []
);

// TypeScript generic / code shapes that look like text but are identifiers.
const CODE_PATTERNS = [
  /^(new\s+)?Promise<?$/,
  /^Partial<?$/,
  /^Record<?$/,
  /^Readonly</,
  /^Array</,
  /^Map</,
  /^Set</,
  /^ReturnType</,
  /^Parameters</,
  /^Pick</,
  /^Omit</,
  /^Exclude</,
  /^Extract</,
  /^NonNullable</,
  /^InstanceType</,
  /^Awaited</,
  /^keyof\s/,
  /^typeof\s/,
  /^import\s*\(/,
  /^[a-z][a-zA-Z0-9_]*\(/,
  /^[A-Za-z]+\.[A-Za-z]+$/,
  /^[A-Za-z]+\([^)]*\)$/,
  /^[a-z0-9-]+$/,
];

const looksEnglish = (s) => {
  const t = s.trim();
  if (!t || hasCJK(t)) return false;
  if (!/[A-Za-z]/.test(t)) return false;
  if (whitelist.has(t)) return false;
  if (t.includes('{') || t.includes('}')) return false;
  if (/^https?:\/\//.test(t)) return false;
  if (/^[\w.-]+\/[\w./-]+$/.test(t)) return false;
  if (/^[A-Z_]+$/.test(t)) return false;
  if (/^[a-z][a-zA-Z0-9]*$/.test(t)) return false;
  for (const pattern of CODE_PATTERNS) {
    if (pattern.test(t)) return false;
  }
  if (/[A-Za-z]+\s+[A-Za-z]+/.test(t)) return true;
  if (/^[A-Z][a-z]{2,}$/.test(t)) return true;
  return false;
};

// Attribute keys whose string values are UI text (scan these).
const TEXT_ATTR_RE =
  /(?:title|aria-label|placeholder|alt|summary|hint|detail|styleTags?)\s*[:=]\s*['"]([^'"]+)['"]/g;

const results = [];
for (const rel of includeDirs) {
  for (const file of listFiles(path.join(root, rel))) {
    if (skipFiles.has(file)) continue;
    const source = fs.readFileSync(file, 'utf8');
    source.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/>([^<>{}]+)</g)) {
        if (looksEnglish(m[1])) results.push(path.relative(root, file) + ':' + (i + 1) + ': JSX >' + m[1].trim() + '<');
      }
      for (const m of line.matchAll(TEXT_ATTR_RE)) {
        if (looksEnglish(m[1])) results.push(path.relative(root, file) + ':' + (i + 1) + ': PROP "' + m[1].trim() + '"');
      }
    });
  }
}

fs.writeFileSync(path.join(root, 'english-scan.txt'), results.join('\n') + '\n\nTotal: ' + results.length + '\n');
console.log('Total: ' + results.length);
if (results.length > 0) {
  console.log(results.join('\n'));
  process.exit(1);
}
