import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getNoteEditorKeyAction } from '../src/utils/noteEditorKeys';

describe('note editor keyboard actions', () => {
  it('saves on Enter while keeping Shift+Enter available for multiline notes', () => {
    expect(getNoteEditorKeyAction({ key: 'Enter' })).toBe('save');
    expect(getNoteEditorKeyAction({ key: 'NumpadEnter' })).toBe('save');
    expect(getNoteEditorKeyAction({ key: 'Enter', shiftKey: true })).toBe('none');
  });

  it('supports command save and Escape cancel without stealing IME composition', () => {
    expect(getNoteEditorKeyAction({ key: 's', ctrlKey: true })).toBe('save');
    expect(getNoteEditorKeyAction({ key: 'S', metaKey: true })).toBe('save');
    expect(getNoteEditorKeyAction({ key: 'Escape' })).toBe('cancel');
    expect(getNoteEditorKeyAction({ key: 'Enter', isComposing: true })).toBe('none');
  });

  it('leaves alternate enter chords alone for browser and platform text editing', () => {
    expect(getNoteEditorKeyAction({ key: 'Enter', altKey: true })).toBe('none');
    expect(getNoteEditorKeyAction({ key: 's', ctrlKey: true, altKey: true })).toBe('none');
  });

  it('exposes save and cancel shortcuts on note editor controls', () => {
    const source = readFileSync('src/components/NotesPanel.tsx', 'utf8');

    expect(source).toContain("title={t('common.saveNoteEnterCtrlSCmdS')}");
    expect(source).toContain("aria-label={t('shortcuts.saveNoteKeyboardShortcutEnterControlSOrCommandS')}");
    expect(source).toContain("title={t('common.cancelNoteEditEscape')}");
    expect(source).toContain("aria-label={t('shortcuts.cancelNoteEditKeyboardShortcutEscape')}");
    expect(source).toContain('aria-keyshortcuts="Enter Control+S Meta+S Escape"');
    expect(source).toContain('data-note-save="true"');
    expect(source).toContain('data-note-cancel="true"');
    expect(source).toContain('data-note-edit="true"');
  });
});
