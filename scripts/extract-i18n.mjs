#!/usr/bin/env node
/**
 * extract-i18n.mjs — ts-morph AST codemod.
 *
 * Replaces hardcoded Chinese string literals that exactly match a value in
 * src/locales/zh.json with react-i18next t('ns.key') calls.
 *
 * Usage:
 *   node scripts/extract-i18n.mjs --files <file...> [--dry-run]
 *
 * Rules:
 *   - Only literals whose trimmed text is an exact dictionary value match.
 *   - Template literals / mixed JSX / unsafe positions go to
 *     scripts/i18n-manual-review.txt instead of being replaced.
 *   - Component/hook files get `import { useTranslation } from 'react-i18next'`
 *     and `const { t } = useTranslation();` injected.
 *   - Non-component .ts utility files use `import i18n from '<rel>/i18n'` and
 *     `i18n.t('ns.key')`.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { Project, SyntaxKind } from 'ts-morph';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ZH_JSON = path.join(ROOT, 'src', 'locales', 'zh.json');
const MANUAL_REVIEW = path.join(__dirname, 'i18n-manual-review.txt');

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

// Attributes whose string values are identifiers/program data, never UI text.
const BLOCKED_ATTRS = new Set([
  'className',
  'class',
  'id',
  'name',
  'type',
  'key',
  'ref',
  'value',
  'htmlFor',
  'role',
  'target',
  'method',
  'encType',
  'autoComplete',
  'inputMode',
  'dir',
  'lang',
  'scope',
  'crossOrigin',
  'loading',
  'decoding',
]);

// Paths that must never be touched.
const EXCLUDED_PREFIXES = ['src/engine/', 'test/', 'src/locales/', 'scripts/', 'node_modules/'];
const EXCLUDED_FILES = new Set([
  'src/i18n.ts',
  'src/utils/chineseLocalization.ts',
  'src/utils/locales.ts',
]);

function isExcluded(relPath) {
  const p = relPath.replace(/\\/g, '/');
  if (EXCLUDED_FILES.has(p)) return true;
  return EXCLUDED_PREFIXES.some((prefix) => p.startsWith(prefix));
}

// ---------------------------------------------------------------------------
// CLI parsing
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { files: [], dryRun: false };
  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      args.dryRun = true;
      i += 1;
    } else if (arg === '--files') {
      i += 1;
      while (i < argv.length && !argv[i].startsWith('--')) {
        args.files.push(argv[i]);
        i += 1;
      }
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  return args;
}

const cli = parseArgs(process.argv.slice(2));
if (cli.files.length === 0) {
  console.error('Error: --files is required. Refusing to run without an explicit file list.');
  console.error('Usage: node scripts/extract-i18n.mjs --files src/components/Foo.tsx [--dry-run]');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Reverse lookup: Chinese value -> ns.key (common namespace wins on conflict)
// ---------------------------------------------------------------------------

const zh = JSON.parse(fs.readFileSync(ZH_JSON, 'utf8'));
const valueToKeys = new Map();
for (const [ns, entries] of Object.entries(zh)) {
  for (const [, value] of Object.entries(entries)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    if (!valueToKeys.has(trimmed)) valueToKeys.set(trimmed, []);
    valueToKeys.get(trimmed).push(`${ns}.${keyOf(entries, value)}`);
  }
}

function keyOf(entries, value) {
  return Object.keys(entries).find((k) => entries[k] === value);
}

// Rebuild cleanly so the first-listed key prefers `common`.
function lookupKey(text) {
  const candidates = valueToKeys.get(text.trim());
  if (!candidates || candidates.length === 0) return null;
  const common = candidates.find((k) => k.startsWith('common.'));
  return common ?? candidates[0];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function relPosix(absPath) {
  return path.relative(ROOT, absPath).replace(/\\/g, '/');
}

/** Relative import specifier from a file to src/i18n (without extension). */
function i18nImportSpecifier(absFilePath) {
  const fromDir = path.dirname(absFilePath);
  const target = path.join(ROOT, 'src', 'i18n');
  let rel = path.relative(fromDir, target).replace(/\\/g, '/');
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return rel;
}

function isComponentOrHookName(name) {
  if (!name) return false;
  return /^[A-Z]/.test(name) || /^use[A-Z]/.test(name);
}

/** Collect top-level component/hook functions in a source file. */
function collectTopLevelFunctions(sourceFile) {
  const fns = [];
  for (const fn of sourceFile.getFunctions()) {
    if (fn.getParentIfKind(SyntaxKind.SourceFile) && isComponentOrHookName(fn.getName())) {
      fns.push({ name: fn.getName(), node: fn, body: fn.getBody() });
    }
  }
  for (const stmt of sourceFile.getVariableStatements()) {
    for (const decl of stmt.getDeclarations()) {
      const init = decl.getInitializer();
      if (
        init &&
        (init.isKind(SyntaxKind.ArrowFunction) || init.isKind(SyntaxKind.FunctionExpression)) &&
        isComponentOrHookName(decl.getName())
      ) {
        fns.push({ name: decl.getName(), node: init, body: init.getBody() });
      }
    }
  }
  return fns;
}

/** Find which top-level function (if any) encloses the given node. */
function enclosingTopLevelFunction(node, fns) {
  for (const fn of fns) {
    let cur = node;
    while (cur) {
      if (cur === fn.node) return fn;
      cur = cur.getParent();
    }
  }
  return null;
}

function hasTemplateExpressionAncestor(node) {
  return Boolean(node.getFirstAncestorByKind(SyntaxKind.TemplateExpression));
}

function inTypePosition(node) {
  return Boolean(node.getFirstAncestorByKind(SyntaxKind.LiteralType));
}

/** Detect localStorage/sessionStorage/JSON key argument positions. */
function isStorageOrJsonKeyPosition(node) {
  const call = node.getFirstAncestorByKind(SyntaxKind.CallExpression);
  if (!call) return false;
  // The literal must be one of the direct arguments of this call.
  if (!call.getArguments().some((a) => a === node)) return false;
  const callee = call.getExpression().getText();
  if (/^(localStorage|sessionStorage|window\.localStorage|window\.sessionStorage)\./.test(callee)) {
    return true;
  }
  if (/^JSON\./.test(callee)) return true;
  return false;
}

/** `x === identifier` / `x === a.b` style comparison -> never translate. */
function isIdentifierComparison(node) {
  const parent = node.getParent();
  if (!parent || !parent.isKind(SyntaxKind.BinaryExpression)) return false;
  const op = parent.getOperatorToken().getText();
  if (!['===', '!==', '==', '!='].includes(op)) return false;
  const other = parent.getLeft() === node ? parent.getRight() : parent.getLeft();
  const kind = other.getKind();
  return (
    kind === SyntaxKind.Identifier ||
    kind === SyntaxKind.PropertyAccessExpression ||
    kind === SyntaxKind.ElementAccessExpression
  );
}

// ---------------------------------------------------------------------------
// Per-file processing
// ---------------------------------------------------------------------------

function processFile(project, absPath, dryRun) {
  const rel = relPosix(absPath);
  const stats = { file: rel, replaced: 0, skipped: 0, manual: 0 };
  const manualEntries = [];

  if (isExcluded(rel)) {
    console.error(`[skip] ${rel}: excluded path`);
    return { stats, manualEntries };
  }

  const sourceFile = project.addSourceFileAtPath(absPath);
  const fns = collectTopLevelFunctions(sourceFile);
  const fileHasJsx = sourceFile.getDescendantsOfKind(SyntaxKind.JsxElement).length > 0 ||
    sourceFile.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement).length > 0 ||
    sourceFile.getDescendantsOfKind(SyntaxKind.JsxFragment).length > 0;

  const needsHookInjection = new Set(); // fn names needing const { t } = useTranslation();
  let needsI18nImport = false; // utility-file style import i18n from '../i18n'

  /** replacement plan: node + text */
  const plan = [];

  const pushManual = (node, reason, content) => {
    const line = node.getStartLineNumber();
    manualEntries.push(`${rel}:${line} [${reason}] ${content}`);
    stats.manual += 1;
  };

  const insertAfterImports = (stmtText) => {
    const statements = sourceFile.getStatements();
    let lastImportIndex = -1;
    statements.forEach((stmt, index) => {
      if (stmt.isKind(SyntaxKind.ImportDeclaration)) lastImportIndex = index;
    });
    if (lastImportIndex >= 0) {
      sourceFile.insertStatements(lastImportIndex + 1, stmtText);
    } else {
      sourceFile.insertStatements(0, stmtText);
    }
  };

  const planCall = (node, key, enclosingFn) => {
    if (fileHasJsx) {
      if (enclosingFn) {
        plan.push({ node, text: `t('${key}')` });
        needsHookInjection.add(enclosingFn.name);
      } else {
        pushManual(node, 'module-scope literal in component file', node.getText());
      }
    } else {
      plan.push({ node, text: `i18n.t('${key}')` });
      needsI18nImport = true;
    }
  };

  // --- 1. JSX text nodes ---------------------------------------------------
  for (const jsxText of sourceFile.getDescendantsOfKind(SyntaxKind.JsxText)) {
    const raw = jsxText.getText();
    const text = raw.trim();
    if (!text) continue;
    if (!CJK.test(text)) continue;

    const parent = jsxText.getParent();
    const siblings = parent.getChildren().filter((c) => {
      if (c === jsxText) return false;
      if (c.isKind(SyntaxKind.JsxText)) return c.getText().trim().length > 0;
      return c.isKind(SyntaxKind.JsxExpression);
    });
    const hasEntity = raw.includes('&');

    if (siblings.length > 0 || hasEntity) {
      pushManual(jsxText, 'mixed JSX content', text);
      continue;
    }
    const key = lookupKey(text);
    if (!key) {
      pushManual(jsxText, 'no dictionary match', text);
      continue;
    }
    const enclosingFn = enclosingTopLevelFunction(jsxText, fns);
    if (!enclosingFn) {
      pushManual(jsxText, 'outside component/hook', text);
      continue;
    }
    // Preserve the original leading/trailing whitespace of the JSX text node
    // so the closing tag keeps its own line.
    const leading = raw.match(/^\s*/)[0];
    const trailing = raw.match(/\s*$/)[0];
    plan.push({ node: jsxText, text: `${leading}{t('${key}')}${trailing}` });
    needsHookInjection.add(enclosingFn.name);
  }

  // --- 2. JSX attribute string values --------------------------------------
  for (const attr of sourceFile.getDescendantsOfKind(SyntaxKind.JsxAttribute)) {
    const name = attr.getNameNode().getText();
    const init = attr.getInitializer();
    if (!init || !init.isKind(SyntaxKind.StringLiteral)) continue;
    const value = init.getLiteralText();
    if (!CJK.test(value)) continue;
    if (BLOCKED_ATTRS.has(name) || name.startsWith('data-') || name.startsWith('aria-labelledby')) {
      pushManual(init, `blocked attribute @${name}`, JSON.stringify(value));
      continue;
    }
    const key = lookupKey(value);
    if (!key) {
      pushManual(init, `no dictionary match @${name}`, JSON.stringify(value));
      continue;
    }
    const enclosingFn = enclosingTopLevelFunction(attr, fns);
    if (!enclosingFn) {
      pushManual(init, 'outside component/hook', JSON.stringify(value));
      continue;
    }
    plan.push({ node: init, text: `{t('${key}')}` });
    needsHookInjection.add(enclosingFn.name);
  }

  // --- 3. Plain string literals --------------------------------------------
  for (const lit of sourceFile.getDescendantsOfKind(SyntaxKind.StringLiteral)) {
    const parent = lit.getParent();
    const parentKind = parent.getKind();

    // Handled above / not value positions.
    if (parentKind === SyntaxKind.JsxAttribute) continue;
    if (parentKind === SyntaxKind.ImportDeclaration || parentKind === SyntaxKind.ExportDeclaration) continue;
    if (parentKind === SyntaxKind.ImportSpecifier || parentKind === SyntaxKind.ExportSpecifier) continue;
    // Object property keys: PropertyAssignment name node.
    if (parentKind === SyntaxKind.PropertyAssignment && parent.getNameNode() === lit) continue;
    if (parentKind === SyntaxKind.PropertyAccessExpression) continue;
    if (parentKind === SyntaxKind.ComputedPropertyName) continue;

    const value = lit.getLiteralText();
    if (!CJK.test(value)) continue;
    if (value.trim() !== value) continue; // only exact (trimmed-equal) matches
    if (inTypePosition(lit)) {
      stats.skipped += 1;
      continue;
    }
    if (hasTemplateExpressionAncestor(lit)) {
      pushManual(lit, 'inside template expression', JSON.stringify(value));
      continue;
    }
    if (isStorageOrJsonKeyPosition(lit)) {
      stats.skipped += 1;
      continue;
    }
    if (isIdentifierComparison(lit)) {
      stats.skipped += 1;
      continue;
    }
    const key = lookupKey(value);
    if (!key) {
      pushManual(lit, 'no dictionary match', JSON.stringify(value));
      continue;
    }
    planCall(lit, key, enclosingTopLevelFunction(lit, fns));
  }

  // --- 4. Template literals containing Chinese ------------------------------
  for (const tpl of sourceFile.getDescendantsOfKind(SyntaxKind.TemplateExpression)) {
    const text = tpl.getText();
    if (CJK.test(text)) {
      pushManual(tpl, 'template literal with ${}', text);
    }
  }
  for (const tpl of sourceFile.getDescendantsOfKind(SyntaxKind.NoSubstitutionTemplateLiteral)) {
    const text = tpl.getLiteralText();
    if (CJK.test(text)) {
      pushManual(tpl, 'template literal', JSON.stringify(text));
    }
  }

  // --- Apply ---------------------------------------------------------------
  stats.replaced = plan.length;

  if (!dryRun && plan.length > 0) {
    // Inject imports / hooks first.
    if (fileHasJsx && needsHookInjection.size > 0) {
      if (!sourceFile.getImportDeclaration('react-i18next')) {
        insertAfterImports("import { useTranslation } from 'react-i18next';");
      }
      for (const fn of fns) {
        if (!needsHookInjection.has(fn.name)) continue;
        const body = fn.body;
        if (!body || !body.isKind(SyntaxKind.Block)) continue;
        if (/useTranslation\s*\(/.test(body.getText())) continue;
        body.insertStatements(0, 'const { t } = useTranslation();');
      }
    }
    if (!fileHasJsx && needsI18nImport) {
      const spec = i18nImportSpecifier(absPath);
      if (!sourceFile.getImportDeclarations().some((d) => d.getModuleSpecifierValue().endsWith('/i18n') || d.getModuleSpecifierValue() === spec)) {
        insertAfterImports(`import i18n from '${spec}';`);
      }
    }

    // Apply literal replacements bottom-up so earlier nodes stay valid.
    const sorted = [...plan].sort((a, b) => b.node.getStart() - a.node.getStart());
    for (const item of sorted) {
      item.node.replaceWithText(item.text);
    }
    sourceFile.saveSync();
  }

  return { stats, manualEntries };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const project = new Project({
  skipAddingFilesFromTsConfig: true,
  skipFileDependencyCheck: true,
  compilerOptions: { jsx: 4 /* preserve */, allowJs: true },
});
project.manipulationSettings.set({ indentationText: '  ' });

const totals = { replaced: 0, skipped: 0, manual: 0 };
const allManual = [];

const files = [...new Set(cli.files.map((f) => path.resolve(ROOT, f)))];

for (const abs of files) {
  if (!fs.existsSync(abs)) {
    console.error(`[skip] ${abs}: file not found`);
    continue;
  }
  const { stats, manualEntries } = processFile(project, abs, cli.dryRun);
  totals.replaced += stats.replaced;
  totals.skipped += stats.skipped;
  totals.manual += stats.manual;
  allManual.push(...manualEntries);
  console.log(
    `${cli.dryRun ? '[dry-run] ' : ''}${stats.file}: replaced=${stats.replaced} skipped=${stats.skipped} manual=${stats.manual}`
  );
}

if (!cli.dryRun) {
  const header = [
    '# i18n manual review list — generated by scripts/extract-i18n.mjs',
    `# run: ${new Date().toISOString()}`,
    '# format: <file>:<line> [reason] <content>',
    '',
  ].join('\n');
  fs.writeFileSync(MANUAL_REVIEW, header + allManual.join('\n') + (allManual.length ? '\n' : ''));
} else if (allManual.length > 0) {
  console.log('\n[dry-run] would write manual review entries:');
  for (const entry of allManual) console.log('  ' + entry);
}

console.log(
  `\nTotal: replaced=${totals.replaced} skipped=${totals.skipped} manual=${totals.manual}` +
    (cli.dryRun ? ' (dry-run, nothing written)' : '')
);
