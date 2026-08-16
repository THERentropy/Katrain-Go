import { readLocalStorage, writeLocalStorage } from './storage';
import type { EditTool } from '../types';
import i18n from '../i18n';

// Category is a display label produced via i18n.t(); kept as string so the
// same definitions work across languages without a separate id mapping.
export type ShortcutCategory = string;

export type ShortcutBinding = {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
};

export type ShortcutDefinition = {
  id: string;
  category: ShortcutCategory;
  label: string;
  defaultBindings: ShortcutBinding[];
};

export type ShortcutOverrides = Record<string, ShortcutBinding[] | null>;
export type ShortcutWithBindings = ShortcutDefinition & { bindings: ShortcutBinding[] | null };
export type ShortcutGroup = { title: ShortcutCategory; shortcuts: ShortcutWithBindings[] };
export type ShortcutStatusFilter = 'all' | 'custom' | 'disabled';

const STORAGE_KEY = 'web-katrain:shortcuts:v1';
export const SHORTCUTS_UPDATED_EVENT = 'web-katrain:shortcuts-updated';

export type EditToolShortcutDefinition = ShortcutDefinition & { tool: EditTool };

export const EDIT_TOOL_SHORTCUT_DEFINITIONS: EditToolShortcutDefinition[] = [
  { id: 'edit-tool-play-alternate', category: i18n.t('common.edit'), label: i18n.t('common.alternateMove'), tool: 'play-alternate', defaultBindings: [{ key: 'y', shift: true }] },
  { id: 'edit-tool-setup-black', category: i18n.t('common.edit'), label: i18n.t('board.selectBlackSetupStone'), tool: 'setup-black', defaultBindings: [{ key: '1' }] },
  { id: 'edit-tool-setup-white', category: i18n.t('common.edit'), label: i18n.t('board.selectWhiteSetupStone'), tool: 'setup-white', defaultBindings: [{ key: '2' }] },
  { id: 'edit-tool-setup-alternate', category: i18n.t('common.edit'), label: i18n.t('board.selectAlternateSetupStones'), tool: 'setup-alternate', defaultBindings: [{ key: '3' }] },
  { id: 'edit-tool-setup-erase', category: i18n.t('common.edit'), label: i18n.t('board.selectSetupEraser'), tool: 'setup-erase', defaultBindings: [{ key: '4' }] },
  { id: 'edit-tool-marker-triangle', category: i18n.t('common.edit'), label: i18n.t('board.selectTriangleMarker'), tool: 'marker-triangle', defaultBindings: [{ key: '5' }] },
  { id: 'edit-tool-marker-square', category: i18n.t('common.edit'), label: i18n.t('board.selectSquareMarker'), tool: 'marker-square', defaultBindings: [{ key: '6' }] },
  { id: 'edit-tool-marker-circle', category: i18n.t('common.edit'), label: i18n.t('board.selectCircleMarker'), tool: 'marker-circle', defaultBindings: [{ key: '7' }] },
  { id: 'edit-tool-marker-cross', category: i18n.t('common.edit'), label: i18n.t('board.selectCrossMarker'), tool: 'marker-cross', defaultBindings: [{ key: '8' }] },
  { id: 'edit-tool-label-alpha', category: i18n.t('common.edit'), label: i18n.t('common.selectLetterLabel'), tool: 'label-alpha', defaultBindings: [{ key: '9' }] },
  { id: 'edit-tool-label-number', category: i18n.t('common.edit'), label: i18n.t('common.selectNumberLabel'), tool: 'label-number', defaultBindings: [{ key: '0' }] },
  { id: 'edit-tool-marker-erase', category: i18n.t('common.edit'), label: i18n.t('board.selectMarkerEraser'), tool: 'marker-erase', defaultBindings: [{ key: '-' }] },
  { id: 'edit-tool-markup-arrow', category: i18n.t('common.edit'), label: i18n.t('common.selectArrowTool'), tool: 'markup-arrow', defaultBindings: [{ key: '[' }] },
  { id: 'edit-tool-markup-line', category: i18n.t('common.edit'), label: i18n.t('common.selectLineTool'), tool: 'markup-line', defaultBindings: [{ key: ']' }] },
];

export const EDIT_TOOL_SHORTCUT_IDS = EDIT_TOOL_SHORTCUT_DEFINITIONS.map((shortcut) => shortcut.id);
export const EDIT_TOOL_SHORTCUT_ID_BY_TOOL = Object.fromEntries(
  EDIT_TOOL_SHORTCUT_DEFINITIONS.map((shortcut) => [shortcut.tool, shortcut.id])
) as Record<EditTool, string>;

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  { id: 'nav-back', category: i18n.t('common.navigation'), label: i18n.t('common.previousMove'), defaultBindings: [{ key: 'ArrowLeft' }, { key: 'z' }] },
  { id: 'nav-forward', category: i18n.t('common.navigation'), label: i18n.t('common.nextMove'), defaultBindings: [{ key: 'ArrowRight' }, { key: 'x' }] },
  { id: 'nav-back-10', category: i18n.t('common.navigation'), label: i18n.t('common.back10'), defaultBindings: [{ key: 'ArrowLeft', shift: true }] },
  { id: 'nav-forward-10', category: i18n.t('common.navigation'), label: i18n.t('common.forward10'), defaultBindings: [{ key: 'ArrowRight', shift: true }] },
  { id: 'nav-start', category: i18n.t('common.navigation'), label: i18n.t('common.toStart'), defaultBindings: [{ key: 'Home' }] },
  { id: 'nav-end', category: i18n.t('common.navigation'), label: i18n.t('common.toEnd'), defaultBindings: [{ key: 'End' }] },
  { id: 'branch-prev', category: i18n.t('common.navigation'), label: i18n.t('board.previousBranch'), defaultBindings: [{ key: 'ArrowUp' }] },
  { id: 'branch-next', category: i18n.t('common.navigation'), label: i18n.t('board.nextBranch'), defaultBindings: [{ key: 'ArrowDown' }] },
  { id: 'make-main-branch', category: i18n.t('common.navigation'), label: i18n.t('board.makeCurrentBranchMain'), defaultBindings: [{ key: 'PageUp' }] },
  { id: 'undo-branch-point', category: i18n.t('common.navigation'), label: i18n.t('board.undoToBranchPoint'), defaultBindings: [{ key: 'b' }] },
  { id: 'undo-main-branch', category: i18n.t('common.navigation'), label: i18n.t('board.undoToMainBranch'), defaultBindings: [{ key: 'b', shift: true }] },
  { id: 'center-move-tree', category: i18n.t('common.navigation'), label: i18n.t('common.centerCurrentMoveInTree'), defaultBindings: [{ key: 'c', shift: true }] },
  { id: 'toggle-move-tree-layout', category: i18n.t('common.navigation'), label: i18n.t('layout.toggleMoveTreeLayout'), defaultBindings: [{ key: 'g', shift: true }] },
  { id: 'toggle-move-tree-map', category: i18n.t('common.navigation'), label: i18n.t('common.toggleMoveTreeMap'), defaultBindings: [{ key: 't', shift: true }] },
  { id: 'edit-undo', category: i18n.t('common.edit'), label: i18n.t('common.undoEdit'), defaultBindings: [{ key: 'z', ctrl: true }] },
  { id: 'edit-redo', category: i18n.t('common.edit'), label: i18n.t('common.redoEdit'), defaultBindings: [{ key: 'z', ctrl: true, shift: true }, { key: 'y', ctrl: true }] },
  { id: 'edit-note', category: i18n.t('common.edit'), label: i18n.t('common.editCurrentNote'), defaultBindings: [{ key: 'c' }] },
  ...EDIT_TOOL_SHORTCUT_DEFINITIONS,
  { id: 'pass', category: i18n.t('common.gameControl'), label: i18n.t('common.pass'), defaultBindings: [{ key: 'p' }] },
  { id: 'ai-move', category: i18n.t('common.gameControl'), label: i18n.t('common.aiMove'), defaultBindings: [{ key: 'Enter' }] },
  { id: 'selfplay', category: i18n.t('common.gameControl'), label: i18n.t('engine.selfplayToEnd'), defaultBindings: [{ key: 'l' }] },
  { id: 'rotate-board', category: i18n.t('common.gameControl'), label: i18n.t('board.rotateBoard'), defaultBindings: [{ key: 'o' }] },
  { id: 'toggle-sound', category: i18n.t('common.gameControl'), label: i18n.t('settings.toggleSound'), defaultBindings: [{ key: 'm', shift: true }] },
  { id: 'toggle-scoring', category: i18n.t('common.gameControl'), label: i18n.t('analysis.scorePosition'), defaultBindings: [{ key: 's', shift: true }] },
  { id: 'toggle-edit-mode', category: i18n.t('common.gameControl'), label: i18n.t('common.toggleEditMode'), defaultBindings: [{ key: 'e', shift: true }] },
  { id: 'toggle-insert', category: i18n.t('common.gameControl'), label: i18n.t('common.toggleInsertMode'), defaultBindings: [{ key: 'i' }] },
  { id: 'toggle-children', category: i18n.t('common.visualization'), label: i18n.t('common.toggleChildren'), defaultBindings: [{ key: 'q' }] },
  { id: 'toggle-eval', category: i18n.t('common.visualization'), label: i18n.t('common.toggleEvalDots'), defaultBindings: [{ key: 'w' }] },
  { id: 'toggle-hints', category: i18n.t('common.visualization'), label: i18n.t('common.toggleTopMoves'), defaultBindings: [{ key: 'e' }] },
  { id: 'toggle-policy', category: i18n.t('common.visualization'), label: i18n.t('common.togglePolicy'), defaultBindings: [{ key: 'r' }] },
  { id: 'cycle-policy-metric', category: i18n.t('common.visualization'), label: i18n.t('common.cyclePolicyMetric'), defaultBindings: [{ key: 'r', shift: true }] },
  { id: 'toggle-territory', category: i18n.t('common.visualization'), label: i18n.t('analysis.toggleTerritory'), defaultBindings: [{ key: 't' }] },
  { id: 'toggle-next-move-preview', category: i18n.t('common.visualization'), label: i18n.t('common.toggleNextMovePreview'), defaultBindings: [{ key: 'v' }] },
  { id: 'toggle-coordinates', category: i18n.t('common.visualization'), label: i18n.t('board.toggleCoordinates'), defaultBindings: [{ key: 'k' }] },
  { id: 'toggle-move-numbers', category: i18n.t('common.visualization'), label: i18n.t('board.toggleMoveNumbers'), defaultBindings: [{ key: 'm' }] },
  { id: 'toggle-analysis', category: i18n.t('common.analysis'), label: i18n.t('analysis.toggleAnalysisMode'), defaultBindings: [{ key: 'Tab' }] },
  { id: 'continuous-analysis', category: i18n.t('common.analysis'), label: i18n.t('analysis.continuousAnalysis'), defaultBindings: [{ key: 'Space' }] },
  { id: 'analysis-extra', category: i18n.t('common.analysis'), label: i18n.t('analysis.extraAnalysis'), defaultBindings: [{ key: 'a' }] },
  { id: 'analysis-equalize', category: i18n.t('common.analysis'), label: i18n.t('common.equalize'), defaultBindings: [{ key: 's' }] },
  { id: 'analysis-sweep', category: i18n.t('common.analysis'), label: i18n.t('common.sweep'), defaultBindings: [{ key: 'd' }] },
  { id: 'analysis-alternative', category: i18n.t('common.analysis'), label: i18n.t('common.alternative'), defaultBindings: [{ key: 'f' }] },
  { id: 'select-region', category: i18n.t('common.analysis'), label: i18n.t('common.selectRegion'), defaultBindings: [{ key: 'g' }] },
  { id: 'reset-analysis', category: i18n.t('common.analysis'), label: i18n.t('analysis.resetAnalysis'), defaultBindings: [{ key: 'h' }] },
  { id: 'next-mistake', category: i18n.t('common.analysis'), label: i18n.t('analysis.nextMistake'), defaultBindings: [{ key: 'n' }] },
  { id: 'prev-mistake', category: i18n.t('common.analysis'), label: i18n.t('analysis.previousMistake'), defaultBindings: [{ key: 'n', shift: true }] },
  { id: 'new-game', category: i18n.t('data.fileOperations'), label: i18n.t('newGame.newGame'), defaultBindings: [{ key: 'n', ctrl: true }] },
  { id: 'save-sgf', category: i18n.t('data.fileOperations'), label: i18n.t('library.saveSGF'), defaultBindings: [{ key: 's', ctrl: true }] },
  { id: 'save-library', category: i18n.t('data.fileOperations'), label: i18n.t('library.saveCopyToLibrary'), defaultBindings: [{ key: 's', ctrl: true, shift: true }] },
  { id: 'open-sgf', category: i18n.t('data.fileOperations'), label: i18n.t('engine.loadSGFPhotoModel'), defaultBindings: [{ key: 'o', ctrl: true }] },
  { id: 'toggle-library', category: i18n.t('data.fileOperations'), label: i18n.t('library.toggleLibrary'), defaultBindings: [{ key: 'l', ctrl: true }] },
  { id: 'toggle-sidebar', category: i18n.t('data.fileOperations'), label: i18n.t('layout.toggleSidebar'), defaultBindings: [{ key: 'b', ctrl: true }] },
  { id: 'copy-sgf', category: i18n.t('data.fileOperations'), label: i18n.t('library.copySGF'), defaultBindings: [{ key: 'c', ctrl: true }] },
  { id: 'paste-sgf', category: i18n.t('data.fileOperations'), label: i18n.t('library.pasteSGFOGSURL'), defaultBindings: [{ key: 'v', ctrl: true }] },
  { id: 'command-palette', category: i18n.t('layout.modals'), label: i18n.t('shortcuts.commandPalette'), defaultBindings: [{ key: 'k', ctrl: true }] },
  { id: 'keyboard-help', category: i18n.t('layout.modals'), label: i18n.t('shortcuts.keyboardShortcuts'), defaultBindings: [{ key: '?' }] },
  { id: 'game-analysis-modal', category: i18n.t('layout.modals'), label: i18n.t('analysis.gameReAnalysis'), defaultBindings: [{ key: 'F2' }] },
  { id: 'game-report-modal', category: i18n.t('layout.modals'), label: i18n.t('analysis.gameReport'), defaultBindings: [{ key: 'F3' }] },
  { id: 'settings-modal', category: i18n.t('layout.modals'), label: i18n.t('common.settings'), defaultBindings: [{ key: ',', ctrl: true }, { key: 'F8' }] },
  { id: 'escape', category: i18n.t('layout.modals'), label: i18n.t('common.closeCancel'), defaultBindings: [{ key: 'Escape' }] },
  { id: 'toggle-focus-mode', category: i18n.t('common.view'), label: i18n.t('common.toggleFocusMode'), defaultBindings: [{ key: 'f', shift: true }] },
  { id: 'toggle-top-bar', category: i18n.t('common.view'), label: i18n.t('common.toggleTopBar'), defaultBindings: [{ key: 'm', ctrl: true, shift: true }] },
  { id: 'toggle-bottom-bar', category: i18n.t('common.view'), label: i18n.t('common.toggleBottomControls'), defaultBindings: [{ key: 'u', ctrl: true, shift: true }] },
  { id: 'fullscreen', category: i18n.t('common.view'), label: i18n.t('settings.toggleFullscreen'), defaultBindings: [{ key: 'F11' }] },
];

const shortcutById = new Map(SHORTCUT_DEFINITIONS.map((shortcut) => [shortcut.id, shortcut]));

const normalizeKey = (key: string): string => {
  if (key === ' ') return 'Space';
  if (key === 'Spacebar') return 'Space';
  if (key === 'Esc') return 'Escape';
  if (/^f\d{1,2}$/i.test(key)) return key.toUpperCase();
  return key.length === 1 ? key.toLowerCase() : key;
};

const SHIFTED_KEY_BY_BASE_KEY: Record<string, string> = {
  '`': '~',
  '1': '!',
  '2': '@',
  '3': '#',
  '4': '$',
  '5': '%',
  '6': '^',
  '7': '&',
  '8': '*',
  '9': '(',
  '0': ')',
  '-': '_',
  '=': '+',
  '[': '{',
  ']': '}',
  '\\': '|',
  ';': ':',
  "'": '"',
  ',': '<',
  '.': '>',
  '/': '?',
};

const SHIFT_IMPLIED_KEYS = new Set(Object.values(SHIFTED_KEY_BY_BASE_KEY));

const normalizeBinding = (binding: ShortcutBinding): ShortcutBinding => {
  let key = normalizeKey(binding.key);
  let shift = !!binding.shift;

  if (shift && SHIFTED_KEY_BY_BASE_KEY[key]) {
    key = SHIFTED_KEY_BY_BASE_KEY[key];
    shift = false;
  } else if (SHIFT_IMPLIED_KEYS.has(key)) {
    shift = false;
  }

  return {
    key,
    ctrl: !!binding.ctrl,
    shift,
    alt: !!binding.alt,
  };
};

const displayKey = (key: string): string => {
  switch (key) {
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'Escape':
      return 'Esc';
    case 'PageUp':
      return 'PgUp';
    case 'PageDown':
      return 'PgDn';
    case 'Delete':
      return 'Del';
    case 'Space':
      return 'Space';
    default:
      return key.length === 1 ? key.toUpperCase() : key;
  }
};

const bindingKey = (binding: ShortcutBinding): string => {
  const b = normalizeBinding(binding);
  return `${b.ctrl ? 'C' : '-'}${b.shift ? 'S' : '-'}${b.alt ? 'A' : '-'}:${b.key}`;
};

const bindingsEqual = (a: ShortcutBinding[], b: ShortcutBinding[]): boolean => {
  if (a.length !== b.length) return false;
  return a.every((binding, index) => {
    const other = b[index];
    return !!other && bindingKey(binding) === bindingKey(other);
  });
};

const normalizeBindingList = (bindings: ShortcutBinding[]): ShortcutBinding[] => {
  const seen = new Set<string>();
  const normalized: ShortcutBinding[] = [];
  for (const binding of bindings) {
    const next = normalizeBinding(binding);
    if (!next.key) continue;
    const key = bindingKey(next);
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(next);
  }
  return normalized;
};

const canonicalizeShortcutOverride = (
  id: string,
  bindings: ShortcutBinding[] | null
): ShortcutBinding[] | null | undefined => {
  if (!shortcutById.has(id)) return undefined;
  if (bindings === null) return null;

  const normalized = normalizeBindingList(bindings);
  if (normalized.length === 0) return undefined;

  const defaults = shortcutById.get(id)?.defaultBindings.map(normalizeBinding) ?? [];
  if (bindingsEqual(normalized, defaults)) return undefined;

  return normalized;
};

const canonicalizeShortcutOverrides = (overrides: ShortcutOverrides): ShortcutOverrides => {
  const next: ShortcutOverrides = {};
  for (const [id, value] of Object.entries(overrides)) {
    const canonicalValue = canonicalizeShortcutOverride(id, value);
    if (canonicalValue !== undefined) next[id] = canonicalValue;
  }
  return next;
};

export const bindingToDisplay = (binding: ShortcutBinding): string => {
  const b = normalizeBinding(binding);
  const parts: string[] = [];
  if (b.ctrl) parts.push('Ctrl');
  if (b.shift) parts.push('Shift');
  if (b.alt) parts.push('Alt');
  parts.push(displayKey(b.key));
  return parts.join('+');
};

export const shortcutDisplay = (bindings: ShortcutBinding[] | null): string =>
  bindings === null ? i18n.t('common.disabled') : bindings.map(bindingToDisplay).join(' / ');

export const loadShortcutOverrides = (): ShortcutOverrides => {
  try {
    const raw = readLocalStorage(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: ShortcutOverrides = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (value === null) {
        const canonicalValue = canonicalizeShortcutOverride(id, null);
        if (canonicalValue !== undefined) out[id] = canonicalValue;
      } else if (Array.isArray(value)) {
        const bindings = value.filter(
          (v): v is ShortcutBinding => !!v && typeof v === 'object' && typeof v.key === 'string'
        );
        const canonicalValue = canonicalizeShortcutOverride(id, bindings);
        if (canonicalValue !== undefined) out[id] = canonicalValue;
      }
    }
    return out;
  } catch {
    return {};
  }
};

export const saveShortcutOverrides = (overrides: ShortcutOverrides): void => {
  const canonicalOverrides = canonicalizeShortcutOverrides(overrides);
  if (writeLocalStorage(STORAGE_KEY, JSON.stringify(canonicalOverrides))) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SHORTCUTS_UPDATED_EVENT));
    }
  }
};

export const getShortcutBindings = (id: string, overrides = loadShortcutOverrides()): ShortcutBinding[] | null => {
  if (Object.prototype.hasOwnProperty.call(overrides, id)) {
    const override = overrides[id];
    return override === null ? null : override.map(normalizeBinding);
  }
  return shortcutById.get(id)?.defaultBindings.map(normalizeBinding) ?? null;
};

export const getShortcutGroups = (overrides = loadShortcutOverrides()): ShortcutGroup[] => {
  const groups = new Map<ShortcutCategory, ShortcutWithBindings[]>();
  for (const definition of SHORTCUT_DEFINITIONS) {
    const list = groups.get(definition.category) ?? [];
    list.push({ ...definition, bindings: getShortcutBindings(definition.id, overrides) });
    groups.set(definition.category, list);
  }
  return Array.from(groups.entries()).map(([title, shortcuts]) => ({ title, shortcuts }));
};

export const filterShortcutGroups = (groups: ShortcutGroup[], query: string): ShortcutGroup[] => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return groups;
  return groups
    .map((group) => ({
      ...group,
      shortcuts: group.shortcuts.filter((shortcut) => {
        const textHaystack = [
          group.title,
          shortcut.label,
          shortcut.id,
        ].join(' ').toLowerCase();
        const bindingDisplay = shortcutDisplay(shortcut.bindings).toLowerCase();
        const bindingMatches = normalizedQuery.includes('+')
          ? bindingDisplay.split('/').some((binding) => binding.trim() === normalizedQuery)
          : bindingDisplay.includes(normalizedQuery);
        return textHaystack.includes(normalizedQuery) || bindingMatches;
      }),
    }))
    .filter((group) => group.shortcuts.length > 0);
};

export const filterShortcutGroupsByStatus = (
  groups: ShortcutGroup[],
  filter: ShortcutStatusFilter,
  overrides: ShortcutOverrides
): ShortcutGroup[] => {
  if (filter === 'all') return groups;
  return groups
    .map((group) => ({
      ...group,
      shortcuts: group.shortcuts.filter((shortcut) => {
        if (filter === 'disabled') return shortcut.bindings === null;
        return Object.prototype.hasOwnProperty.call(overrides, shortcut.id);
      }),
    }))
    .filter((group) => group.shortcuts.length > 0);
};

export const eventToShortcutBinding = (event: KeyboardEvent | React.KeyboardEvent): ShortcutBinding | null => {
  const binding = normalizeBinding({
    key: event.key,
    ctrl: event.ctrlKey || event.metaKey,
    shift: event.shiftKey,
    alt: event.altKey,
  });
  const key = binding.key;
  if (key === 'Control' || key === 'Meta' || key === 'Shift' || key === 'Alt') return null;
  return binding;
};

export const isShortcutRecordingCancelKey = (event: KeyboardEvent | React.KeyboardEvent): boolean =>
  normalizeKey(event.key) === 'Escape';

export const isNativePasteShortcutEvent = (event: KeyboardEvent | React.KeyboardEvent): boolean =>
  normalizeKey(event.key) === 'v' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;

export const eventMatchesBinding = (event: KeyboardEvent, binding: ShortcutBinding): boolean => {
  const b = normalizeBinding(binding);
  const eventBinding = normalizeBinding({
    key: event.key,
    ctrl: event.ctrlKey || event.metaKey,
    shift: event.shiftKey,
    alt: event.altKey,
  });
  return bindingKey(eventBinding) === bindingKey(b);
};

export const eventMatchesShortcut = (event: KeyboardEvent, id: string, overrides = loadShortcutOverrides()): boolean => {
  const bindings = getShortcutBindings(id, overrides);
  if (!bindings) return false;
  return bindings.some((binding) => eventMatchesBinding(event, binding));
};

export const findShortcutCollision = (
  binding: ShortcutBinding,
  currentId: string,
  overrides = loadShortcutOverrides()
): ShortcutDefinition | null => {
  const key = bindingKey(binding);
  for (const definition of SHORTCUT_DEFINITIONS) {
    if (definition.id === currentId) continue;
    const bindings = getShortcutBindings(definition.id, overrides);
    if (!bindings) continue;
    if (bindings.some((candidate) => bindingKey(candidate) === key)) return definition;
  }
  return null;
};

export const createShortcutCollisionReplacement = (
  overrides: ShortcutOverrides,
  currentId: string,
  conflictingId: string,
  binding: ShortcutBinding
): ShortcutOverrides => {
  const next: ShortcutOverrides = { ...overrides };
  const normalizedBinding = normalizeBinding(binding);
  const collisionKey = bindingKey(normalizedBinding);
  const conflictingBindings = getShortcutBindings(conflictingId, overrides);
  const remainingConflictingBindings = conflictingBindings?.filter(
    (candidate) => bindingKey(candidate) !== collisionKey
  );

  next[conflictingId] =
    remainingConflictingBindings && remainingConflictingBindings.length > 0
      ? remainingConflictingBindings.map(normalizeBinding)
      : null;
  const currentOverride = canonicalizeShortcutOverride(currentId, [normalizedBinding]);
  if (currentOverride === undefined) {
    delete next[currentId];
  } else {
    next[currentId] = currentOverride;
  }
  return canonicalizeShortcutOverrides(next);
};

export const setShortcutOverride = (id: string, bindings: ShortcutBinding[] | null): void => {
  const overrides = loadShortcutOverrides();
  const nextValue = canonicalizeShortcutOverride(id, bindings);
  if (nextValue === undefined) {
    delete overrides[id];
  } else {
    overrides[id] = nextValue;
  }
  saveShortcutOverrides(overrides);
};

export const replaceShortcutCollisionOverride = (
  currentId: string,
  conflictingId: string,
  binding: ShortcutBinding
): void => {
  const overrides = loadShortcutOverrides();
  saveShortcutOverrides(createShortcutCollisionReplacement(overrides, currentId, conflictingId, binding));
};

export const resetShortcutOverride = (id: string): void => {
  const overrides = loadShortcutOverrides();
  delete overrides[id];
  saveShortcutOverrides(overrides);
};

export const resetAllShortcutOverrides = (): void => {
  saveShortcutOverrides({});
};
