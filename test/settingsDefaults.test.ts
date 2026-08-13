import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_MOVE_MAX_TIME_MS,
  DEFAULT_AI_MOVE_VISITS,
  DEFAULT_KATAGO_VISITS,
  useGameStore,
} from '../src/store/gameStore';

describe('settings defaults', () => {
  it('defaults full-strength KataGo visits to 5000', () => {
    expect(DEFAULT_KATAGO_VISITS).toBe(5000);
    expect(useGameStore.getState().settings.katagoVisits).toBe(5000);
  });

  it('keeps AI move thinking responsive by default', () => {
    expect(DEFAULT_AI_MOVE_VISITS).toBe(128);
    expect(DEFAULT_AI_MOVE_MAX_TIME_MS).toBe(1200);
    expect(useGameStore.getState().settings.aiMoveVisits).toBe(128);
    expect(useGameStore.getState().settings.aiMoveMaxTimeMs).toBe(1200);
  });

  it('enables gamepad review navigation by default', () => {
    expect(useGameStore.getState().settings.gamepadNavigation).toBe(true);
  });

  it('enables touch haptics by default when the browser supports them', () => {
    expect(useGameStore.getState().settings.hapticFeedback).toBe(true);
  });

  it('enables fuzzy stone placement by default', () => {
    expect(useGameStore.getState().settings.fuzzyStonePlacement).toBe(true);
  });
});
