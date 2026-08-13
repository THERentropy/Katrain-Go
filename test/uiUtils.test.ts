import { describe, expect, it } from 'vitest';
import { formatMoveLabel, formatPositionSummary } from '../src/components/layout/ui-utils';

describe('layout UI utilities', () => {
  it('formats coordinates for the active board size', () => {
    expect(formatMoveLabel(0, 0, 9)).toBe('A9');
    expect(formatMoveLabel(0, 0, 19)).toBe('A19');
    expect(formatMoveLabel(8, 8, 9)).toBe('J1');
    expect(formatMoveLabel(-1, -1, 9)).toBe('停一手');
  });

  it('summarizes the last played move rather than the side to play', () => {
    expect(
      formatPositionSummary({
        move: { x: 3, y: 15, player: 'black' },
        currentPlayer: 'white',
        moveNumber: 1,
        boardSize: 19,
      })
    ).toEqual({
      playerLabel: 'B',
      moveNumberLabel: '1',
      pointLabel: 'D4',
      title: '黑棋 落子于 D4',
    });
  });

  it('summarizes the root as the side to play', () => {
    expect(
      formatPositionSummary({
        move: null,
        currentPlayer: 'black',
        moveNumber: 0,
        boardSize: 19,
      })
    ).toEqual({
      playerLabel: 'B',
      moveNumberLabel: '0',
      pointLabel: '根目录',
      title: '黑棋 先行（初始局面）',
    });
  });

  it('summarizes setup-only positions with their step label', () => {
    expect(
      formatPositionSummary({
        move: null,
        currentPlayer: 'white',
        moveNumber: 2,
        boardSize: 19,
        positionLabel: 'Setup 2',
      })
    ).toEqual({
      playerLabel: 'W',
      moveNumberLabel: '2',
      pointLabel: 'Setup 2',
      title: '白棋 先行于 Setup 2',
    });
  });
});
