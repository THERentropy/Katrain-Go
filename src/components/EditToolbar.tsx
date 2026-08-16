import React from 'react';
import {
  FaArrowLeft,
  FaArrowRight,
  FaCaretUp,
  FaCircle,
  FaCopy,
  FaCut,
  FaEdit,
  FaEraser,
  FaExchangeAlt,
  FaFont,
  FaHashtag,
  FaRegHandPaper,
  FaPaste,
  FaRegCircle,
  FaRegSquare,
  FaRedo,
  FaStar,
  FaTimes,
  FaTrash,
  FaUndo,
  FaLongArrowAltRight,
  FaSlash,
} from 'react-icons/fa';
import { shallow } from 'zustand/shallow';
import { useGameStore } from '../store/gameStore';
import { useShortcutLabels } from '../hooks/useShortcutLabels';
import { EDIT_TOOL_SHORTCUT_ID_BY_TOOL, EDIT_TOOL_SHORTCUT_IDS } from '../utils/shortcuts';
import type { EditTool } from '../types';
import { useTranslation } from 'react-i18next';

type EditToolItem = {
  tool: EditTool;
  label: string;
  title: string;
  icon: React.ReactNode;
};

const EDIT_TOOLBAR_SHORTCUT_IDS = ['toggle-edit-mode', ...EDIT_TOOL_SHORTCUT_IDS] as const;
type EditToolbarShortcutId = (typeof EDIT_TOOLBAR_SHORTCUT_IDS)[number];

type CountableBranchNode = { children: CountableBranchNode[] };

const countBranchNodes = (node: CountableBranchNode | null): number => {
  if (!node) return 0;
  let count = 0;
  const stack = [node];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    count += 1;
    stack.push(...current.children);
  }
  return count;
};

const formatBranchNodeCount = (count: number): string => `${count} node${count === 1 ? '' : 's'}`;

const toolButtonClass = (active: boolean) =>
  [
    'min-h-11 min-w-11 px-2 rounded-md border inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors touch-manipulation',
    active
      ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent)] shadow-sm shadow-black/20'
      : 'bg-[var(--ui-surface)] border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');

const topbarToolButtonClass = (active: boolean) =>
  [
    'h-9 w-9 shrink-0 rounded-md border inline-flex items-center justify-center text-sm transition-colors touch-manipulation',
    active
      ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent)] shadow-sm shadow-black/20'
      : 'bg-[var(--ui-surface)] border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');

export const EditToolbar: React.FC<{
  isMobile?: boolean;
  analysisCommandBarVisible?: boolean;
  docked?: boolean;
  hideIdleLauncher?: boolean;
  topbar?: boolean;
}> = ({
  isMobile = false,
  analysisCommandBarVisible = false,
  docked = false,
  hideIdleLauncher = false,
  topbar = false,
}) => {
  const { t } = useTranslation();
  const toolGroups: Array<{ id: string; title: string; items: EditToolItem[] }> = [
    {
      id: 'moves',
      title: t('common.moveEditing'),
      items: [
        { tool: 'play-alternate', label: t('common.alternateMove'), title: t('common.alternateMoveTool'), icon: <FaExchangeAlt /> },
      ],
    },
    {
      id: 'setup',
      title: t('common.setup'),
      items: [
        { tool: 'setup-black', label: t('common.black'), title: t('common.setupBlackStone'), icon: <FaCircle /> },
        {
          tool: 'setup-white',
          label: t('common.white'),
          title: t('common.setupWhiteStone'),
          icon: <FaRegCircle className="drop-shadow-sm" />,
        },
        { tool: 'setup-alternate', label: t('common.cycleSetupStones'), title: t('common.alternateSetupStones'), icon: <FaExchangeAlt /> },
        { tool: 'setup-erase', label: t('common.erase'), title: t('common.eraseSetupStone'), icon: <FaEraser /> },
      ],
    },
    {
      id: 'markers',
      title: t('common.marks'),
      items: [
        { tool: 'marker-triangle', label: 'TR', title: t('common.triangleMarker'), icon: <FaCaretUp /> },
        { tool: 'marker-square', label: 'SQ', title: t('common.squareMarker'), icon: <FaRegSquare /> },
        { tool: 'marker-circle', label: 'CR', title: t('common.circleMarker'), icon: <FaRegCircle /> },
        { tool: 'marker-cross', label: 'MA', title: t('common.crossMarker'), icon: <FaTimes /> },
      ],
    },
    {
      id: 'labels',
      title: t('common.labels'),
      items: [
        { tool: 'label-alpha', label: 'A-Z', title: t('common.autoLetterLabel'), icon: <FaFont /> },
        { tool: 'label-number', label: '1-9', title: t('common.autoNumberLabel'), icon: <FaHashtag /> },
        { tool: 'marker-erase', label: t('common.clear'), title: t('common.eraseMarkerOrLabel'), icon: <FaEraser /> },
      ],
    },
    {
      id: 'draw',
      title: t('common.draw'),
      items: [
        { tool: 'markup-arrow', label: t('common.arrow'), title: t('common.arrowClickAStartPointThenAnEndPoint'), icon: <FaLongArrowAltRight /> },
        { tool: 'markup-line', label: t('common.line'), title: t('common.lineClickAStartPointThenAnEndPoint'), icon: <FaSlash /> },
      ],
    },
  ];
  const toolLabels = Object.fromEntries(
    toolGroups.flatMap((group) => group.items.map((item) => [item.tool, item.label]))
  ) as Record<EditTool, string>;
  const {
    isEditMode,
    editTool,
    currentNode,
    copiedBranch,
    editUndoCount,
    editRedoCount,
    treeVersion,
    toggleEditMode,
    setEditTool,
    clearCurrentNodeAnnotations,
    clearCurrentNodeSetupStones,
    passTurn,
    makeCurrentNodeMainBranch,
    shiftCurrentVariation,
    deleteCurrentNode,
    pruneCurrentBranch,
    undoEdit,
    redoEdit,
    copyCurrentBranch,
    pasteCopiedBranch,
  } = useGameStore(
    (state) => ({
      isEditMode: state.isEditMode,
      editTool: state.editTool,
      currentNode: state.currentNode,
      copiedBranch: state.copiedBranch,
      editUndoCount: state.editUndoCount,
      editRedoCount: state.editRedoCount,
      treeVersion: state.treeVersion,
      toggleEditMode: state.toggleEditMode,
      setEditTool: state.setEditTool,
      clearCurrentNodeAnnotations: state.clearCurrentNodeAnnotations,
      clearCurrentNodeSetupStones: state.clearCurrentNodeSetupStones,
      passTurn: state.passTurn,
      makeCurrentNodeMainBranch: state.makeCurrentNodeMainBranch,
      shiftCurrentVariation: state.shiftCurrentVariation,
      deleteCurrentNode: state.deleteCurrentNode,
      pruneCurrentBranch: state.pruneCurrentBranch,
      undoEdit: state.undoEdit,
      redoEdit: state.redoEdit,
      copyCurrentBranch: state.copyCurrentBranch,
      pasteCopiedBranch: state.pasteCopiedBranch,
    }),
    shallow
  );

  const nodeProps = currentNode.properties ?? {};
  const shortcutLabels = useShortcutLabels(EDIT_TOOLBAR_SHORTCUT_IDS);
  const withShortcut = (label: string, id: EditToolbarShortcutId) => `${label} (${shortcutLabels[id]})`;
  const setupCount = (nodeProps.AB?.length ?? 0) + (nodeProps.AW?.length ?? 0) + (nodeProps.AE?.length ?? 0);
  const markerCount =
    (nodeProps.TR?.length ?? 0) + (nodeProps.SQ?.length ?? 0) + (nodeProps.CR?.length ?? 0) + (nodeProps.MA?.length ?? 0);
  const labelCount = nodeProps.LB?.length ?? 0;
  const canEditBranch = Boolean(currentNode.parent);
  const siblingIndex = currentNode.parent?.children.findIndex((child) => child.id === currentNode.id) ?? -1;
  const siblingCount = currentNode.parent?.children.length ?? 0;
  const canShiftEarlier = siblingIndex > 0;
  const canShiftLater = siblingIndex >= 0 && siblingIndex < siblingCount - 1;
  const currentBranchNodeCount = React.useMemo(
    () => (canEditBranch ? countBranchNodes(currentNode) : 0),
    [canEditBranch, currentNode]
  );
  const copiedBranchNodeCount = React.useMemo(() => countBranchNodes(copiedBranch), [copiedBranch]);
  const currentBranchNodeLabel = formatBranchNodeCount(currentBranchNodeCount);
  const copiedBranchNodeLabel = formatBranchNodeCount(copiedBranchNodeCount);
  let branchSiblingCount = 0;
  let branchCursor = currentNode;
  while (branchCursor.parent) {
    branchSiblingCount += Math.max(0, branchCursor.parent.children.length - 1);
    branchCursor = branchCursor.parent;
  }
  const canPruneOtherBranches = branchSiblingCount > 0;
  const openEditToolsLabel = withShortcut(t('common.openSgfEditTools'), 'toggle-edit-mode');
  const closeEditToolsLabel = withShortcut(t('common.closeEditMode'), 'toggle-edit-mode');
  const clearSetupStonesLabel = t('common.clearSetupStones');
  const passEditModeLabel = t('common.passTurnFromEditMode');
  const moveVariationEarlierLabel = t('common.moveVariationEarlier');
  const moveVariationLaterLabel = t('common.moveVariationLater');
  const makeMainBranchLabel = t('common.makeVariationMainBranch');
  const copyBranchLabel = canEditBranch
    ? t('common.copyCurrentBranch', { label: currentBranchNodeLabel })
    : t('common.selectBranchToCopy');
  const pasteBranchLabel = copiedBranch
    ? t('common.pasteCopiedBranch', { label: copiedBranchNodeLabel })
    : t('common.noCopiedBranchToPaste');
  const deleteCurrentNodeLabel = canEditBranch
    ? t('common.deleteCurrentBranch', { label: currentBranchNodeLabel })
    : t('common.selectBranchToDelete');
  const pruneOtherBranchesLabel = canPruneOtherBranches
    ? t('common.deleteOtherBranches', { count: branchSiblingCount })
    : t('common.noOtherBranches');
  const undoEditLabel = editUndoCount > 0 ? t('common.undoLastEdit', { count: editUndoCount }) : t('common.noEditToUndo');
  const redoEditLabel = editRedoCount > 0 ? t('common.redoEdit', { count: editRedoCount }) : t('common.noEditToRedo');
  const clearNodeAnnotationsLabel = t('common.clearNodeAnnotations');
  void treeVersion;

  if (topbar) {
    return (
      <div data-edit-toolbar-topbar className="relative flex min-w-0 max-w-full items-center">
        {!isEditMode ? (
          <button
            type="button"
            onClick={toggleEditMode}
            className="ui-control flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            title={openEditToolsLabel}
            aria-label={openEditToolsLabel}
          >
            <FaEdit className="text-[var(--ui-accent)]" />
          </button>
        ) : (
          <div className="flex min-w-0 max-w-[70vw] items-center gap-1 overflow-x-auto py-0.5 pr-0.5 md:max-w-[720px]">
            {toolGroups.map((group, groupIndex) => (
              <React.Fragment key={group.id}>
                {groupIndex > 0 && <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />}
                {group.items.map((item) => {
                  const shortcutId = EDIT_TOOL_SHORTCUT_ID_BY_TOOL[item.tool] as EditToolbarShortcutId;
                  const shortcutLabel = shortcutLabels[shortcutId];
                  const title = shortcutLabel === '已禁用' ? item.title : `${item.title} (${shortcutLabel})`;
                  return (
                    <button
                      key={item.tool}
                      type="button"
                      className={topbarToolButtonClass(editTool === item.tool)}
                      onClick={() => setEditTool(item.tool)}
                      title={title}
                      aria-label={title}
                      aria-pressed={editTool === item.tool}
                    >
                      <span className={item.tool === 'setup-black' ? 'text-black' : item.tool === 'setup-white' ? 'text-white' : ''}>
                        {item.icon}
                      </span>
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
            <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
            <button
              type="button"
              className={[topbarToolButtonClass(false), editUndoCount === 0 ? 'cursor-not-allowed opacity-40' : ''].join(' ')}
              onClick={undoEdit}
              disabled={editUndoCount === 0}
              title={undoEditLabel}
              aria-label={undoEditLabel}
            >
              <FaUndo />
            </button>
            <button
              type="button"
              className={[topbarToolButtonClass(false), editRedoCount === 0 ? 'cursor-not-allowed opacity-40' : ''].join(' ')}
              onClick={redoEdit}
              disabled={editRedoCount === 0}
              title={redoEditLabel}
              aria-label={redoEditLabel}
            >
              <FaRedo />
            </button>
            <button
              type="button"
              className={topbarToolButtonClass(false)}
              onClick={toggleEditMode}
              title={closeEditToolsLabel}
              aria-label={closeEditToolsLabel}
            >
              <FaTimes size={12} />
            </button>
          </div>
        )}
      </div>
    );
  }

  // On mobile the panel floats over the board, so a tall stacked layout would hide
  // most of the board. Use a short horizontal-scrolling strip instead; desktop keeps
  // the wrapping multi-row layout.
  const toolAreaClass = isMobile
    ? 'flex items-stretch gap-2 p-2 overflow-x-auto'
    : 'flex flex-wrap items-stretch gap-2 p-2 max-h-[40vh] overflow-y-auto';
  const groupClass = isMobile
    ? 'flex items-center gap-1.5 pr-2 border-r border-[var(--ui-border)] shrink-0'
    : 'flex items-center gap-1.5 pr-2 border-r border-[var(--ui-border)] max-sm:w-full max-sm:border-r-0 max-sm:border-b max-sm:pb-2 max-sm:last:border-b-0 max-sm:last:pb-0';

  // When the launcher lives elsewhere (e.g. the mobile bottom bar), render
  // nothing while idle so the board area stays clear; the active editing strip
  // still appears once edit mode is on.
  if (!isEditMode && hideIdleLauncher) return null;

  return (
    <div
      data-edit-toolbar
      className={
        docked
          ? 'relative z-40 max-w-full'
          : [
            'absolute z-40 pointer-events-none max-w-[calc(100%-1rem)]',
            isMobile
              // Idle launcher sits bottom-right so it shares the bottom edge
              // with the Score launcher (bottom-left) instead of floating in
              // a corner on its own; the expanded strip keeps full width.
              ? `left-2 right-2 bottom-3${isEditMode ? '' : ' flex justify-end'}`
              : analysisCommandBarVisible
                ? 'left-3 edit-toolbar--analysis-offset'
                : 'left-1/2 top-3 -translate-x-1/2',
          ].join(' ')
      }
    >
      {!isEditMode ? (
        docked ? (
          // Match the Region/Insert board chips so the action strip reads as one
          // row of equal-weight mode toggles.
          <button
            type="button"
            onClick={toggleEditMode}
            className="board-chip"
            title={openEditToolsLabel}
            aria-label={openEditToolsLabel}
          >
            <FaEdit />
            <span className="bc-label">{t('common.edit')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleEditMode}
            className="pointer-events-auto min-h-11 px-3 rounded-lg ui-panel border shadow-lg text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)] flex items-center gap-2"
            title={openEditToolsLabel}
            aria-label={openEditToolsLabel}
          >
            <FaEdit className="text-[var(--ui-accent)]" />
            Edit
            {!isMobile && (
              <span className="ml-1 rounded border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--ui-text-muted)]">
                {shortcutLabels['toggle-edit-mode']}
              </span>
            )}
          </button>
        )
      ) : (
        <div className="pointer-events-auto ui-panel border rounded-lg shadow-xl overflow-hidden backdrop-blur max-w-full">
          <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-2)]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[var(--ui-accent)] shadow-sm shadow-black/30" />
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ui-text-muted)] whitespace-nowrap">
                Edit mode
              </div>
              <div className="hidden sm:block text-xs ui-text-faint truncate">
                Active: {toolLabels[editTool]} · {shortcutLabels['toggle-edit-mode']} closes
              </div>
            </div>
            <div className="hidden md:flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider">
              <span className="px-1.5 py-0.5 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)]">
                Setup {setupCount}
              </span>
              <span className="px-1.5 py-0.5 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)]">
                Marks {markerCount}
              </span>
              <span className="px-1.5 py-0.5 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)]">
                Labels {labelCount}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleEditMode}
              className="h-11 w-11 rounded-md inline-flex items-center justify-center text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface)]"
              title={closeEditToolsLabel}
              aria-label={closeEditToolsLabel}
            >
              <FaTimes size={12} />
            </button>
          </div>

          <div className={toolAreaClass}>
            {toolGroups.map((group) => (
              <div
                key={group.id}
                className={groupClass}
              >
                <div className="w-12 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-text-faint)] px-1">
                  {group.title}
                </div>
                {group.items.map((item) => {
                  const shortcutId = EDIT_TOOL_SHORTCUT_ID_BY_TOOL[item.tool] as EditToolbarShortcutId;
                  const shortcutLabel = shortcutLabels[shortcutId];
                  const title = shortcutLabel === '已禁用' ? item.title : `${item.title} (${shortcutLabel})`;
                  return (
                    <button
                      key={item.tool}
                      type="button"
                      className={toolButtonClass(editTool === item.tool)}
                      onClick={() => setEditTool(item.tool)}
                      title={title}
                      aria-label={title}
                      aria-pressed={editTool === item.tool}
                    >
                      <span className={item.tool === 'setup-black' ? 'text-black' : item.tool === 'setup-white' ? 'text-white' : ''}>
                        {item.icon}
                      </span>
                      <span className="hidden sm:inline">{item.label}</span>
                      {shortcutLabel !== '已禁用' && (
                        <kbd className="hidden md:inline font-mono text-[10px] ui-text-faint">{shortcutLabel}</kbd>
                      )}
                    </button>
                  );
                })}
                {group.id === 'setup' && (
                  <button
                    type="button"
                    className={[toolButtonClass(false), setupCount === 0 ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                    onClick={clearCurrentNodeSetupStones}
                    disabled={setupCount === 0}
                    title={clearSetupStonesLabel}
                    aria-label={clearSetupStonesLabel}
                  >
                    <FaTrash />
                    <span className="hidden sm:inline">{t('common.all')}</span>
                  </button>
                )}
                {group.id === 'setup' && (
                  <button
                    type="button"
                    className={toolButtonClass(false)}
                    onClick={passTurn}
                    title={passEditModeLabel}
                    aria-label={passEditModeLabel}
                  >
                    <FaRegHandPaper />
                    <span className="hidden sm:inline">{t('common.pass')}</span>
                  </button>
                )}
              </div>
            ))}
            <div className={groupClass}>
              <div className="w-12 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-text-faint)] px-1">
                {t('common.branch')}
                                </div>
              <button
                type="button"
                onClick={() => shiftCurrentVariation('left')}
                disabled={!canShiftEarlier}
                className={[toolButtonClass(false), !canShiftEarlier ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={moveVariationEarlierLabel}
                aria-label={moveVariationEarlierLabel}
              >
                <FaArrowLeft />
                <span className="hidden sm:inline">{t('common.earlier')}</span>
              </button>
              <button
                type="button"
                onClick={() => shiftCurrentVariation('right')}
                disabled={!canShiftLater}
                className={[toolButtonClass(false), !canShiftLater ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={moveVariationLaterLabel}
                aria-label={moveVariationLaterLabel}
              >
                <FaArrowRight />
                <span className="hidden sm:inline">{t('common.later')}</span>
              </button>
              <button
                type="button"
                onClick={makeCurrentNodeMainBranch}
                disabled={!canEditBranch}
                className={[toolButtonClass(false), !canEditBranch ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={makeMainBranchLabel}
                aria-label={makeMainBranchLabel}
              >
                <FaStar />
                <span className="hidden sm:inline">{t('common.main')}</span>
              </button>
              <button
                type="button"
                onClick={copyCurrentBranch}
                disabled={!canEditBranch}
                className={[toolButtonClass(false), !canEditBranch ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={copyBranchLabel}
                aria-label={copyBranchLabel}
              >
                <FaCopy />
                <span className="hidden sm:inline">{t('common.copy')}</span>
              </button>
              <button
                type="button"
                onClick={pasteCopiedBranch}
                disabled={!copiedBranch}
                className={[toolButtonClass(false), !copiedBranch ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={pasteBranchLabel}
                aria-label={pasteBranchLabel}
              >
                <FaPaste />
                <span className="hidden sm:inline">{t('common.paste')}</span>
              </button>
              <button
                type="button"
                onClick={deleteCurrentNode}
                disabled={!canEditBranch}
                className={[toolButtonClass(false), !canEditBranch ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={deleteCurrentNodeLabel}
                aria-label={deleteCurrentNodeLabel}
              >
                <FaTrash />
                <span className="hidden sm:inline">{t('common.delete')}</span>
              </button>
              <button
                type="button"
                onClick={pruneCurrentBranch}
                disabled={!canPruneOtherBranches}
                className={[toolButtonClass(false), !canPruneOtherBranches ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={pruneOtherBranchesLabel}
                aria-label={pruneOtherBranchesLabel}
              >
                <FaCut />
                <span className="hidden sm:inline">{t('common.others')}</span>
              </button>
            </div>
            <div className={groupClass}>
              <div className="w-12 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-text-faint)] px-1">
                History
              </div>
              <button
                type="button"
                onClick={undoEdit}
                disabled={editUndoCount === 0}
                className={[toolButtonClass(false), editUndoCount === 0 ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={undoEditLabel}
                aria-label={undoEditLabel}
              >
                <FaUndo />
                <span className="hidden sm:inline">{t('common.undo')}</span>
              </button>
              <button
                type="button"
                onClick={redoEdit}
                disabled={editRedoCount === 0}
                className={[toolButtonClass(false), editRedoCount === 0 ? 'opacity-40 cursor-not-allowed' : ''].join(' ')}
                title={redoEditLabel}
                aria-label={redoEditLabel}
              >
                <FaRedo />
                <span className="hidden sm:inline">{t('common.redo')}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={clearCurrentNodeAnnotations}
              className="shrink-0 min-h-11 px-2.5 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] inline-flex items-center gap-1.5 text-xs font-semibold"
              title={clearNodeAnnotationsLabel}
              aria-label={clearNodeAnnotationsLabel}
            >
              <FaEraser />
              <span>{t('common.clearNode')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
