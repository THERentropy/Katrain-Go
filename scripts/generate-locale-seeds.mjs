// Read-only locale seed generator.
// Produces src/locales/zh.json (Simplified) and src/locales/zh-TW.json (Traditional)
// plus scripts/locale-coverage-report.txt. It never mutates application sources.
//
// Seed sources:
//   1. scripts/localize-source-zh.mjs   -> translations map (English -> Chinese)
//   2. src/utils/chineseLocalization.ts -> ZH_EXACT + ZH_PHRASES value side
//   3. live Chinese literals in src/{components,utils,store,data,hooks}

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

const stats = {
  seed1Entries: 0,
  seed2ExactEntries: 0,
  seed2PhraseEntries: 0,
  seed3Literals: 0,
  filtered: new Map(), // reason -> count
  duplicates: 0,
  commonPromotions: 0,
  accepted: 0,
  unmatchedNumbered: [], // Chinese texts that got numbered keys
};

function bumpFilter(reason) {
  stats.filtered.set(reason, (stats.filtered.get(reason) ?? 0) + 1);
}

function unescapeQuoted(text) {
  return text.replace(/\\(.)/g, (_m, ch) => {
    if (ch === 'n') return '\n';
    if (ch === 't') return '\t';
    if (ch === 'r') return '\r';
    return ch;
  });
}

function normalizeText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Whitelist filters: anything matched here must never enter the dictionary.
// ---------------------------------------------------------------------------
const KEY_TOKENS = new Set([
  'alt', 'control', 'ctrl', 'shift', 'meta', 'cmd', 'command', 'escape', 'esc',
  'enter', 'return', 'tab', 'space', 'backspace', 'delete', 'del', 'insert',
  'home', 'end', 'pageup', 'pagedown', 'arrowup', 'arrowdown', 'arrowleft',
  'arrowright', 'up', 'down', 'left', 'right', 'capslock', 'contextmenu',
]);

function isKeyEventValue(text) {
  if (CJK.test(text)) return false;
  const tokens = text.split('+').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every(
    (t) => KEY_TOKENS.has(t) || /^f\d{1,2}$/.test(t) || /^[a-z0-9]$/.test(t),
  );
}

function rejectReason(rawText) {
  const text = rawText.trim();
  if (!text) return 'empty';
  // Code fragments (JSX expression residue / template litter).
  if (/[{}]/.test(text)) return 'code-fragment';
  // English-dominant mixed strings are developer-facing, not UI copy.
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  const cjkCount = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) ?? []).length;
  if (latin >= cjkCount * 3 && latin > 20) return 'english-dominant';
  if (!CJK.test(text)) {
    if (isKeyEventValue(text)) return 'keyboard-event-key';
    if (/web-katrain:/.test(text)) return 'localStorage-key';
    if (/^[A-Z]{1,3}\[[^\]]*\]$/.test(text)) return 'sgf-property';
    if (/^[A-HJ-T](1[0-9]|[1-9])$/.test(text)) return 'sgf-coordinate';
    if (/^https?:\/\//.test(text) || text.includes('://')) return 'url';
    if (/^(\.{1,2}\/|\/)/.test(text)) return 'path';
    if (/^[^\u3400-\u9fff\uf900-\ufaff\w]*$/.test(text)) return 'pure-symbol';
    return 'ascii-only-identifier';
  }
  if (isKeyEventValue(text)) return 'keyboard-event-key';
  if (/web-katrain:/.test(text)) return 'localStorage-key';
  if (/^https?:\/\//.test(text) || text.includes('://')) return 'url';
  return null;
}

// ---------------------------------------------------------------------------
// Namespace heuristics
// ---------------------------------------------------------------------------
const COMMON_EN = new Set([
  'load', 'save', 'open', 'close', 'cancel', 'clear', 'delete', 'copy', 'paste',
  'start', 'stop', 'show', 'hide', 'run', 'game', 'edit', 'settings', 'recent',
  'menu', 'tools', 'home', 'board', 'library', 'analysis', 'report', 'review',
  'notes', 'tree', 'score', 'winrate', 'visits', 'policy', 'ownership',
  'territory', 'black', 'white', 'move', 'moves', 'ready', 'loading', 'failed',
  'error', 'none', 'default', 'general', 'compact', 'comfortable', 'large',
  'system', 'light', 'noir', 'ok', 'undo', 'redo', 'reset', 'confirm', 'done',
  'help', 'search', 'new', 'apply', 'on', 'off', 'chinese', 'japanese',
  'korean', 'fast', 'balanced', 'deep', 'thorough', 'forward', 'back', 'about',
  'active', 'add', 'advanced', 'all', 'auto', 'best', 'branch', 'captures',
  'children', 'command', 'controls', 'coordinates', 'date', 'dead', 'disabled',
  'download', 'draw', 'enabled', 'engine', 'erase', 'estimate', 'event',
  'export', 'file', 'fullscreen', 'hints', 'immediate', 'import', 'input',
  'insert', 'later', 'language', 'model', 'pass', 'periods', 'place', 'play',
  'quick', 'resign', 'rules', 'ruleset', 'share', 'status', 'study', 'timer',
  'uploaded', 'variation', 'video', 'view',
]);

const COMMON_ZH = new Set([
  '加载', '保存', '打开', '关闭', '取消', '清除', '删除', '复制', '粘贴', '开始',
  '停止', '显示', '隐藏', '运行', '对局', '编辑', '设置', '最近', '菜单', '工具',
  '主页', '棋盘', '棋谱库', '分析', '报告', '复盘', '笔记', '变化树', '目差',
  '胜率', '访问数', '策略', '归属', '实地', '黑棋', '白棋', '手数', '手', '就绪',
  '加载中', '失败', '错误', '无', '默认', '常规', '紧凑', '舒适', '大', '跟随系统',
  '浅色', '黑色', '确定', '确认', '撤销', '重做', '重置', '完成', '帮助', '搜索',
  '新建', '应用', '开启', '后退', '前进', '中国规则', '日本规则', '韩国规则',
  '快速', '均衡', '深入', '细致', '关于',
]);

const NS_RULES_EN = [
  ['shortcuts', /keyboard|shortcut|command palette|command search|hotkey/i],
  ['lessons', /lesson|quiz|practice|problem|guess|study|teach|beginner|reveal|tsumego/i],
  ['engine', /katago|\bengine\b|\bmodel|weights|\bbackend|\bgpu\b|wasm|webgpu|batch size|playout|selfplay|\bbot\b|visits/i],
  ['analysis', /analy|winrate|win rate|score|ownership|territory|heatmap|mistake|recover|report|estimate|\bpolicy\b|dead stone|jigo|loss|distribution|coverage|position|evaluation|continuation/i],
  ['newGame', /new game|handicap|komi|rule|player|rank|byo|main time|clock|opponent|ai as|ai move|play mode|quick game|time settings|timer sound/i],
  ['board', /board|marker|setup stone|edit mode|place stone|cross|circle|arrow|draw|erase|coordinate|photo|capture|move number|branch|variation|dead\b|stone/i],
  ['library', /library|\bsgf\b|\bogs\b|recent games|pro game|autosave/i],
  ['settings', /settings|theme|density|language|sound|haptics|gamepad|preference|default |fullscreen/i],
  ['layout', /layout|panel|menu|drawer|dashboard|sidebar|side panel|home|toolbar|\bbar\b|viewport|dialog|modal|palette|fullscreen|view options/i],
  ['notify', /notification|toast|alert|notify/i],
  ['data', /import|export|clipboard|file\b|\btag\b|\bdate\b|\bevent\b|\bplace\b|\bname\b|share|download|upload/i],
];

const NS_RULES_ZH = [
  ['shortcuts', /快捷键|键盘|命令面板|命令搜索/],
  ['lessons', /课程|测验|练习|死活|学习|教学|猜下一手|揭秘/],
  ['engine', /引擎|模型|权重|后端|批大小|自对弈|访问数|次访问/],
  ['analysis', /分析|胜率|目差|实地|归属|热力|失误|挽回|复盘|报告|估算|覆盖|目损|分布|局面|落点|概率|评价|着手/],
  ['newGame', /新局|新建对局|让子|贴目|规则|段级位|棋手|读秒|主时间|对弈|执黑|执白|认输|计时/],
  ['board', /棋盘|标记|摆子|摆石|坐标|照片|拍照|绘制|擦除|提子|死子|手数|分支|变化|落子/],
  ['library', /棋谱库|SGF|OGS|棋谱|自动保存/],
  ['settings', /设置|主题|密度|语言|声音|震动|手柄|偏好|全屏|默认/],
  ['layout', /侧边栏|面板|菜单|抽屉|仪表盘|工具栏|主页|布局|对话框|弹窗|视图|界面/],
  ['notify', /通知|提醒/],
  ['data', /导入|导出|粘贴|保存|加载|下载|上传|文件|分享|标签|日期|赛事|地点|名称/],
];

// Chinese text without any English counterpart can be given a semantic key via
// this hand-maintained table (Chinese -> English phrase used for camelCase key).
const EXTRA_ZH_EN = new Map([
  ['正在分析...', 'analyzing'],
  ['正在加载模型', 'loadingModel'],
  ['黑棋行棋', 'blackToPlay'],
  ['白棋行棋', 'whiteToPlay'],
  ['黑棋胜', 'blackWins'],
  ['白棋胜', 'whiteWins'],
  ['黑棋认输', 'blackResigns'],
  ['白棋认输', 'whiteResigns'],
  ['未知', 'unknown'],
  ['版本', 'version'],
  ['提交', 'commit'],
  ['构建日期', 'buildDate'],
  ['浏览器围棋复盘、训练与 KataGo 分析。', 'appTagline'],
  ['取消清空分析缓存', 'cancelClearAnalysisCache'],
  ['清空分析缓存', 'clearAnalysisCache'],
  ['之后仍然可以重新分析整盘棋。', 'canReanalyzeWholeGameLater'],
  ['已复制引擎错误详情。', 'copiedEngineErrorDetailsToast'],
  ['无法复制引擎错误详情。', 'failedToCopyEngineErrorDetailsToast'],
  ['显示热力图时会隐藏最佳着手提示', 'heatmapHidesTopMoveHints'],
  ['当前正在显示落点热力图；最佳着手提示已隐藏', 'heatmapShownTopMoveHintsHidden'],
  ['请先停止分析，再清空缓存', 'stopAnalysisBeforeClearingCache'],
  ['没有可清空的缓存分析', 'noCachedAnalysisToClear'],
  ['整局分析运行时无法清空分析缓存', 'cannotClearCacheDuringFullAnalysis'],
  ['引擎首选，或与首选策略手基本持平。', 'engineTopOrNearTopPolicy'],
  ['排名第 2-3，或至少达到首选手策略值的 50%。', 'policyRank2To3'],
  ['排名第 4-10，或至少达到首选手策略值的 10%。', 'policyRank4To10'],
  ['排名第 11-20，或至少达到首选手策略值的 2%。', 'policyRank11To20'],
  ['排在前 20 名之外，且低于首选手策略值的 2%。', 'policyRankBeyondTop20'],
  ['良好', 'good'],
  ['大错', 'bigMistake'],
  ['分析完成', 'analysisComplete'],
  ['此筛选下的每一手都有连续分析，报告已完整。', 'reportCompleteUnderFilter'],
  ['请先加载或对弈一局有着手的对局，再运行报告复盘。', 'loadOrPlayGameBeforeReport'],
  ['声音开启。点击静音。', 'soundOnTapToMute'],
  ['声音关闭。点击开启。', 'soundOffTapToTurnOn'],
  ['移动到根目录', 'moveToRootFolder'],
  ['导出 SGF 时嵌入 KT 和 KA 分析数据，重新打开复盘棋谱时可恢复缓存分析。', 'embedAnalysisDataInSgfDescription'],
  ['在 SGF 中保存分析', 'saveAnalysisInSgf'],
  ['保存 SGF 标记（X / 方块）', 'saveSgfMarkers'],
  ['显示标点', 'showDots'],
  ['可爱原木', 'themeCuteWood'],
]);

function decideNs(english, text) {
  if (english) {
    const lower = english.toLowerCase();
    const words = lower.split(/[^a-z]+/).filter(Boolean);
    if (words.length === 1 && COMMON_EN.has(words[0])) return 'common';
    for (const [ns, re] of NS_RULES_EN) if (re.test(english)) return ns;
    return 'common';
  }
  if (COMMON_ZH.has(text)) return 'common';
  for (const [ns, re] of NS_RULES_ZH) if (re.test(text)) return ns;
  return 'common';
}

// ---------------------------------------------------------------------------
// Key generation
// ---------------------------------------------------------------------------
function camelKey(english) {
  const trimmed = english.trim();
  if (/^[a-z][A-Za-z0-9]*$/.test(trimmed)) return trimmed; // already camelCase
  const words = trimmed.replace(/[^A-Za-z0-9]+/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const cap = (w) =>
    w.length > 1 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1).toLowerCase();
  const key = words[0].toLowerCase() + words.slice(1).map(cap).join('');
  return key.slice(0, 48);
}

const NS_ORDER = [
  'common', 'layout', 'settings', 'newGame', 'analysis', 'board', 'library',
  'lessons', 'notify', 'shortcuts', 'data', 'engine',
];

const namespaces = new Map(); // ns -> Map<key, text>
const byText = new Map(); // text -> { ns, key }
const nsCounters = new Map();

function ensureNs(ns) {
  if (!namespaces.has(ns)) namespaces.set(ns, new Map());
  return namespaces.get(ns);
}

function fallbackKey(ns) {
  const n = (nsCounters.get(ns) ?? 0) + 1;
  nsCounters.set(ns, n);
  return `text${String(n).padStart(3, '0')}`;
}

function uniqueKey(ns, key, text) {
  const entries = ensureNs(ns);
  let candidate = key;
  let suffix = 2;
  while (entries.has(candidate) && entries.get(candidate) !== text) {
    candidate = `${key}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/**
 * Add one candidate. Returns one of:
 * 'accepted' | 'duplicate' | 'filtered:<reason>' | 'ascii'
 */
function addCandidate(rawText, english, sourceHint) {
  const text = normalizeText(rawText);
  const rejected = rejectReason(text);
  if (rejected) {
    bumpFilter(rejected);
    return `filtered:${rejected}`;
  }
  if (byText.has(text)) {
    stats.duplicates += 1;
    // Prefer the common namespace when a generic term shows up again.
    const existing = byText.get(text);
    const candidateNs = decideNs(english, text);
    if (existing.ns !== 'common' && candidateNs === 'common') {
      const entries = namespaces.get(existing.ns);
      entries.delete(existing.key);
      const key = uniqueKey('common', existing.key, text);
      ensureNs('common').set(key, text);
      byText.set(text, { ns: 'common', key });
      stats.commonPromotions += 1;
    }
    return 'duplicate';
  }
  const ns = decideNs(english, text);
  let key = english ? camelKey(english) : '';
  if (!key && EXTRA_ZH_EN.has(text)) key = camelKey(EXTRA_ZH_EN.get(text));
  if (!key) {
    key = fallbackKey(ns);
    stats.unmatchedNumbered.push({ ns, key, text, sourceHint });
  }
  key = uniqueKey(ns, key, text);
  ensureNs(ns).set(key, text);
  byText.set(text, { ns, key });
  stats.accepted += 1;
  return 'accepted';
}

// ---------------------------------------------------------------------------
// Seed 1: scripts/localize-source-zh.mjs translations map
// ---------------------------------------------------------------------------
function parseLocalizeMap() {
  const src = fs.readFileSync(path.join(root, 'scripts/localize-source-zh.mjs'), 'utf8');
  const start = src.indexOf('new Map(Object.entries({');
  if (start === -1) throw new Error('translations map not found in localize-source-zh.mjs');
  const end = src.indexOf('}));', start);
  const block = src.slice(start, end);
  const entryRe = /^\s*(['"])((?:\\.|(?!\1).)*)\1\s*:\s*(['"])((?:\\.|(?!\3).)*)\3\s*,?$/gm;
  const pairs = new Map(); // emulate Object.entries last-wins
  for (const m of block.matchAll(entryRe)) {
    pairs.set(unescapeQuoted(m[2]), unescapeQuoted(m[4]));
  }
  return pairs;
}

// ---------------------------------------------------------------------------
// Seed 2: src/utils/chineseLocalization.ts ZH_EXACT + ZH_PHRASES
// ---------------------------------------------------------------------------
function parseChineseLocalization() {
  const src = fs.readFileSync(path.join(root, 'src/utils/chineseLocalization.ts'), 'utf8');

  const exactStart = src.indexOf('const ZH_EXACT');
  const exactEnd = src.indexOf('\n};', exactStart);
  const exactBlock = src.slice(exactStart, exactEnd);
  const exactRe = /^\s*(?:'((?:\\.|[^'\\])*)'|([A-Za-z_$][\w$]*))\s*:\s*'((?:\\.|[^'\\])*)'\s*,?$/gm;
  const exactPairs = new Map();
  for (const m of exactBlock.matchAll(exactRe)) {
    exactPairs.set(unescapeQuoted(m[1] ?? m[2]), unescapeQuoted(m[3]));
  }

  const phraseStart = src.indexOf('const ZH_PHRASES');
  const phraseEnd = src.indexOf('\n];', phraseStart);
  const phraseBlock = src.slice(phraseStart, phraseEnd);
  const phraseRe = /^\s*\[\/((?:\\.|[^/\\])*)\/[gimsuy]*,\s*'((?:\\.|[^'\\])*)'\s*\]\s*,?$/gm;
  const phraseValues = []; // { zh, english|null }
  for (const m of phraseBlock.matchAll(phraseRe)) {
    // Recover the English source when the pattern is a simple word boundary
    // match like /\bSave SGF\b/g so keys stay semantic.
    const simple = /^\\b([^\\]+)\\b$/.exec(m[1]);
    const english = simple && !/[.*+?^$(){}|\[\]]/.test(simple[1]) ? simple[1] : null;
    phraseValues.push({ zh: unescapeQuoted(m[2]), english });
  }
  return { exactPairs, phraseValues };
}

// ---------------------------------------------------------------------------
// Seed 3: live Chinese literals in application sources
// ---------------------------------------------------------------------------
const SCAN_DIRS = ['src/components', 'src/utils', 'src/store', 'src/data', 'src/hooks'];
const SKIP_FILES = new Set([
  path.join(root, 'src/utils/chineseLocalization.ts'),
  path.join(root, 'src/utils/locales.ts'),
  path.join(root, 'src/i18n.ts'),
]);

function listSourceFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(full));
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const DIAGNOSTIC_PREFIX = /(?:console\.(?:log|warn|error|info|debug|trace)|throw\s+new\s+(?:[A-Za-z_$][\w$]*\s+)?Error|throw\s+Error)\s*\(\s*$/;

function scanSourceLiterals(file) {
  const src = fs.readFileSync(file, 'utf8');
  const found = [];

  // Quoted string literals (single/double). Attribute values such as
  // aria-label/title/placeholder/alt are quoted too, so they land here as well.
  const strRe = /(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g;
  for (const m of src.matchAll(strRe)) {
    const value = unescapeQuoted(m[2]);
    if (!CJK.test(value)) continue;
    const before = src.slice(Math.max(0, m.index - 160), m.index);
    const statementStart = Math.max(before.lastIndexOf(';'), before.lastIndexOf('\n'));
    if (DIAGNOSTIC_PREFIX.test(before.slice(statementStart + 1))) {
      bumpFilter('diagnostic-message');
      continue;
    }
    found.push(value);
  }

  // JSX text nodes between tags.
  const jsxRe = />([^<>]*)</g;
  for (const m of src.matchAll(jsxRe)) {
    let value = m[1];
    // Strip JSX expression residue such as a leading "}".
    value = value.replace(/^[}\s]+/, '').replace(/[\s{]+$/, '');
    if (!CJK.test(value) || value.includes('{') || value.includes('}')) continue;
    found.push(value);
  }
  return found;
}

// ---------------------------------------------------------------------------
// zh-TW derivation
// ---------------------------------------------------------------------------
function parseTraditionalTable() {
  const src = fs.readFileSync(path.join(root, 'src/utils/chineseLocalization.ts'), 'utf8');
  const start = src.indexOf('const TRADITIONAL_CHINESE_CHARS');
  const end = src.indexOf('\n};', start);
  const block = src.slice(start, end);
  const table = new Map();
  const re = /([^\s,:{]+)\s*:\s*'([^']*)'/g;
  for (const m of block.matchAll(re)) table.set(m[1], m[2]);
  return table;
}

// Contextual reverts for polysemous simplified characters. The char table is
// context-blind, so each produced 製/後 must be reviewed; these lists restore
// the correct character where the traditional form differs by meaning.
const KEEP_ZHI = [ // 製 -> 制 (control / system / institution meanings)
  '控製', '管製', '編製', '機製', '體製', '法製', '製度', '製定', '製約',
  '限製', '克製', '抑製', '專製', '節製', '強製', '壓製',
];
const KEEP_HOU = [ // 後 -> 后 (queen / empress meanings)
  '皇後', '太後', '王後', '後羿',
];
// Compound repairs where the char table produces a wrong/mixed result.
const PHRASE_FIX = [
  ['貼貼', '黏貼'], // 粘贴: 粘->貼 and 贴->貼 collide
  ['录製', '錄製'], // 录制: 录 is missing from the char table
  ['绘製', '繪製'], // 绘制: 绘 is missing from the char table
];

function deriveTraditional(text, table, counters) {
  const keys = [...table.keys()].sort((a, b) => b.length - a.length);
  const re = new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  let out = text.replace(re, (ch) => table.get(ch) ?? ch);
  for (const word of KEEP_ZHI) {
    if (!out.includes(word)) continue;
    counters.zhi += out.split(word).length - 1;
    out = out.split(word).join(word.replace('製', '制'));
  }
  for (const word of KEEP_HOU) {
    if (!out.includes(word)) continue;
    counters.hou += out.split(word).length - 1;
    out = out.split(word).join(word.replace('後', '后'));
  }
  for (const [from, to] of PHRASE_FIX) {
    if (!out.includes(from)) continue;
    counters.phrase += out.split(from).length - 1;
    out = out.split(from).join(to);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main() {
  // Seed 1
  const localizePairs = parseLocalizeMap();
  stats.seed1Entries = localizePairs.size;
  for (const [en, zh] of localizePairs) addCandidate(zh, en, 'localize-map');

  // Seed 2
  const { exactPairs, phraseValues } = parseChineseLocalization();
  stats.seed2ExactEntries = exactPairs.size;
  stats.seed2PhraseEntries = phraseValues.length;
  for (const [en, zh] of exactPairs) addCandidate(zh, en, 'zh-exact');
  for (const { zh, english } of phraseValues) addCandidate(zh, english, 'zh-phrases');

  // Seed 3
  for (const dir of SCAN_DIRS) {
    for (const file of listSourceFiles(path.join(root, dir))) {
      if (SKIP_FILES.has(file)) continue;
      for (const literal of scanSourceLiterals(file)) {
        stats.seed3Literals += 1;
        addCandidate(literal, null, `literal:${path.relative(root, file)}`);
      }
    }
  }

  // Build ordered output objects
  const orderedNs = [
    ...NS_ORDER.filter((ns) => namespaces.has(ns)),
    ...[...namespaces.keys()].filter((ns) => !NS_ORDER.includes(ns)).sort(),
  ];
  const zhOut = {};
  for (const ns of orderedNs) {
    zhOut[ns] = {};
    for (const [key, text] of namespaces.get(ns)) zhOut[ns][key] = text;
  }
  if (!zhOut.common) zhOut.common = {};

  // zh-TW derivation
  const table = parseTraditionalTable();
  const twCounters = { zhi: 0, hou: 0, phrase: 0 };
  const twOut = {};
  const twReview = []; // entries containing 製/後/裡/髮 for manual review
  for (const ns of orderedNs) {
    twOut[ns] = {};
    for (const [key, text] of namespaces.get(ns)) {
      const tw = deriveTraditional(text, table, twCounters);
      twOut[ns][key] = tw;
      if (/[製後裡髮]/.test(tw)) twReview.push(`${ns}.${key} = ${tw}`);
    }
  }

  fs.writeFileSync(path.join(root, 'src/locales/zh.json'), `${JSON.stringify(zhOut, null, 2)}\n`);
  fs.writeFileSync(path.join(root, 'src/locales/zh-TW.json'), `${JSON.stringify(twOut, null, 2)}\n`);

  // Coverage report
  const lines = [];
  lines.push('=== locale seed coverage report ===');
  lines.push(`seed1 localize-map entries      : ${stats.seed1Entries}`);
  lines.push(`seed2 ZH_EXACT entries          : ${stats.seed2ExactEntries}`);
  lines.push(`seed2 ZH_PHRASES entries        : ${stats.seed2PhraseEntries}`);
  lines.push(`seed3 source literals scanned   : ${stats.seed3Literals}`);
  const totalCandidates =
    stats.seed1Entries + stats.seed2ExactEntries + stats.seed2PhraseEntries + stats.seed3Literals;
  lines.push(`total candidates                : ${totalCandidates}`);
  lines.push(`accepted (unique) keys          : ${stats.accepted}`);
  lines.push(`duplicates merged               : ${stats.duplicates} (promoted to common: ${stats.commonPromotions})`);
  lines.push('');
  lines.push('whitelist-filtered counts:');
  for (const [reason, n] of [...stats.filtered.entries()].sort()) {
    lines.push(`  ${reason.padEnd(28)}: ${n}`);
  }
  lines.push('');
  lines.push('namespace distribution:');
  for (const ns of orderedNs) {
    lines.push(`  ${ns.padEnd(12)}: ${namespaces.get(ns).size}`);
  }
  lines.push('');
  lines.push(`zh-TW polysemy reverts: 製->制 = ${twCounters.zhi}, 後->后 = ${twCounters.hou}, phrase repairs = ${twCounters.phrase}`);
  lines.push('');
  lines.push(`zh-TW entries containing 製/後/裡/髮 (review list, ${twReview.length}):`);
  lines.push(...twReview);
  lines.push('');
  lines.push(`numbered (no English counterpart) keys: ${stats.unmatchedNumbered.length}`);
  for (const item of stats.unmatchedNumbered) {
    lines.push(`  ${item.ns}.${item.key} = ${item.text}   [${item.sourceHint}]`);
  }
  const report = `${lines.join('\n')}\n`;
  fs.writeFileSync(path.join(root, 'scripts/locale-coverage-report.txt'), report);
  console.log(report);
}

main();
