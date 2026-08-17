import { describe, expect, it } from 'vitest';
import { useGameStore } from '../src/store/gameStore';
import { getCurrentLineMoveCount, getCurrentLineMoveNumber } from '../src/utils/branchNavigation';
import { generateSgfFromTree } from '../src/utils/sgf';

describe('edit branch retention preference', () => {
  it('keeps the newest edit move as the only first branch when enabled', () => {
    const store = useGameStore.getState();
    store.resetGame();
    store.updateSettings({ editKeepLastMoveAsFirstBranch: true });
    if (!useGameStore.getState().isEditMode) store.toggleEditMode();

    store.playEditMove(3, 3, 'black');
    store.playEditMove(5, 5, 'white');
    store.navigateStart();
    store.playEditMove(10, 10, 'black');

    const state = useGameStore.getState();
    expect(state.rootNode.children).toHaveLength(1);
    expect(state.rootNode.children[0]?.move).toEqual({ x: 10, y: 10, player: 'black' });
    expect(state.currentNode).toBe(state.rootNode.children[0]);

    store.updateSettings({ editKeepLastMoveAsFirstBranch: false });
    store.resetGame();
  });

  it('rebases the current position as move zero and supports edit undo', () => {
    const store = useGameStore.getState();
    store.resetGame();
    if (!useGameStore.getState().isEditMode) store.toggleEditMode();

    store.playEditMove(3, 3, 'black');
    store.playEditMove(5, 5, 'white');
    store.makeCurrentMoveFirst();

    let state = useGameStore.getState();
    expect(state.rootNode.move).toBeNull();
    expect(state.currentNode).toBe(state.rootNode);
    expect(state.rootNode.gameState.moveHistory).toHaveLength(0);
    expect(getCurrentLineMoveNumber(state.currentNode)).toBe(0);
    expect(getCurrentLineMoveCount(state.currentNode, state.activeBranchChildIds)).toBe(0);
    expect(state.rootNode.gameState.board[3]?.[3]).toBe('black');
    expect(state.rootNode.gameState.board[5]?.[5]).toBe('white');

    const sgf = generateSgfFromTree(state.rootNode);
    expect(sgf).toContain('AB[dd]');
    expect(sgf).toContain('AW[ff]');
    expect(sgf).not.toContain(';B[dd]');
    expect(sgf).not.toContain(';W[ff]');

    store.undoEdit();
    state = useGameStore.getState();
    expect(state.currentNode.move).toEqual({ x: 5, y: 5, player: 'white' });
    expect(state.currentNode.gameState.moveHistory).toHaveLength(2);
    expect(state.currentNode.parent?.parent).toBe(state.rootNode);

    store.resetGame();
  });

  it('continues with move one after the selected position becomes move zero', () => {
    const store = useGameStore.getState();
    store.resetGame();
    if (!useGameStore.getState().isEditMode) store.toggleEditMode();

    store.playEditMove(3, 3, 'black');
    store.playEditMove(5, 5, 'white');
    store.playEditMove(7, 7, 'black');
    store.playEditMove(9, 9, 'white');
    store.navigateBack();
    store.makeCurrentMoveFirst();

    const state = useGameStore.getState();
    expect(state.currentNode).toBe(state.rootNode);
    expect(getCurrentLineMoveNumber(state.currentNode)).toBe(0);
    expect(getCurrentLineMoveCount(state.currentNode, state.activeBranchChildIds)).toBe(1);
    expect(state.rootNode.children[0]?.move).toEqual({ x: 9, y: 9, player: 'white' });

    store.resetGame();
  });
});
