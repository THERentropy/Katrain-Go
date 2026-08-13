import type { BoardState, Move } from '../types';
import {
  CONTACT_MOVE_PATTERNS,
  FUSEKI_PATTERNS,
  NAMED_SHAPE_PATTERNS,
} from '../data/boardPatternLibrary';
import { findBoardPattern, type BoardPattern } from './boardPatterns';
import { getLiberties, getOpponent } from './gameLogic';
import i18n from '../i18n';

export type MoveInsightTone = 'corner' | 'side' | 'center' | 'pass' | 'tactical' | 'neutral';

export interface MoveInsight {
  label: string;
  detail: string;
  tone: MoveInsightTone;
  learnMoreUrl?: string;
  /** English data key of the matched boardPatternLibrary entry, if any. */
  patternName?: string;
}

export interface MoveInsightCoach {
  beginner: string;
  pro: string;
  checks: string[];
}

type EdgeName = 'left' | 'right' | 'top' | 'bottom' | 'center';
type Point = { x: number; y: number };
type RelativeShape = { stones: Point[]; empties: Point[] };
type CornerTransform = { xEdge: 'left' | 'right'; yEdge: 'top' | 'bottom' };
type CornerRelationPattern = {
  label: '低挂' | '高挂' | '低守角' | '高守角';
  detailKey: string;
  learnMoreUrl: string;
  anchor: Point;
  move: Point;
  anchorColor: 'friendly' | 'opponent';
  localMax: Point;
};

const LIBRARY_PATTERN_DETAILS: Record<string, { detailKey: string; tone: MoveInsightTone }> = {
  'Low Chinese Opening': {
    detailKey: 'common.patternLowChineseOpeningDetail',
    tone: 'corner',
  },
  'High Chinese Opening': {
    detailKey: 'common.patternHighChineseOpeningDetail',
    tone: 'corner',
  },
  'Orthodox Opening': {
    detailKey: 'common.patternOrthodoxOpeningDetail',
    tone: 'corner',
  },
  'Enclosure Opening': {
    detailKey: 'common.patternEnclosureOpeningDetail',
    tone: 'corner',
  },
  'Kobayashi Opening': {
    detailKey: 'common.patternKobayashiOpeningDetail',
    tone: 'corner',
  },
  'Small Chinese Opening': {
    detailKey: 'common.patternSmallChineseOpeningDetail',
    tone: 'corner',
  },
  'Micro Chinese Opening': {
    detailKey: 'common.patternMicroChineseOpeningDetail',
    tone: 'corner',
  },
  'Sanrensei Opening': {
    detailKey: 'common.patternSanrenseiOpeningDetail',
    tone: 'corner',
  },
  'Nirensei Opening': {
    detailKey: 'common.patternNirenseiOpeningDetail',
    tone: 'corner',
  },
  'Shūsaku Opening': {
    detailKey: 'common.patternShusakuOpeningDetail',
    tone: 'corner',
  },
  '3-3 Point Invasion': {
    detailKey: 'common.patternThreeThreeInvasionDetail',
    tone: 'tactical',
  },
  'Mouth Shape': {
    detailKey: 'common.patternMouthShapeDetail',
    tone: 'tactical',
  },
  'Table Shape': {
    detailKey: 'common.patternTableShapeDetail',
    tone: 'tactical',
  },
  'Tippy Table': {
    detailKey: 'common.patternTippyTableDetail',
    tone: 'tactical',
  },
  Trapezium: {
    detailKey: 'common.patternTrapeziumDetail',
    tone: 'tactical',
  },
  Diamond: {
    detailKey: 'common.patternDiamondDetail',
    tone: 'tactical',
  },
  Square: {
    detailKey: 'common.patternSquareDetail',
    tone: 'tactical',
  },
  'Throwing Star': {
    detailKey: 'common.patternThrowingStarDetail',
    tone: 'tactical',
  },
  Parallelogram: {
    detailKey: 'common.patternParallelogramDetail',
    tone: 'tactical',
  },
  'Dog’s Head': {
    detailKey: 'common.patternDogsHeadDetail',
    tone: 'tactical',
  },
  'Horse’s Head': {
    detailKey: 'common.patternHorsesHeadDetail',
    tone: 'tactical',
  },
  'Big Bulge': {
    detailKey: 'common.patternBigBulgeDetail',
    tone: 'tactical',
  },
  Turn: {
    detailKey: 'common.patternTurnDetail',
    tone: 'tactical',
  },
  Stretch: {
    detailKey: 'common.patternStretchDetail',
    tone: 'tactical',
  },
};

const FUSEKI_PATTERN_NAMES = new Set(FUSEKI_PATTERNS.map((pattern) => pattern.name));
const SHAPE_PATTERN_NAMES = new Set(
  [...NAMED_SHAPE_PATTERNS, ...CONTACT_MOVE_PATTERNS].map((pattern) => pattern.name)
);

// English pattern names in src/data/boardPatternLibrary.ts are data keys;
// map them to i18n labels so the UI shows localized names.
const PATTERN_LABEL_KEYS: Record<string, string> = {
  'Low Chinese Opening': 'common.patternLowChineseOpening',
  'High Chinese Opening': 'common.patternHighChineseOpening',
  'Orthodox Opening': 'common.patternOrthodoxOpening',
  'Enclosure Opening': 'common.patternEnclosureOpening',
  'Kobayashi Opening': 'common.patternKobayashiOpening',
  'Small Chinese Opening': 'common.patternSmallChineseOpening',
  'Micro Chinese Opening': 'common.patternMicroChineseOpening',
  'Sanrensei Opening': 'common.patternSanrenseiOpening',
  'Nirensei Opening': 'common.patternNirenseiOpening',
  'Shūsaku Opening': 'common.patternShusakuOpening',
  '3-3 Point Invasion': 'common.patternThreeThreeInvasion',
  'Mouth Shape': 'common.patternMouthShape',
  'Table Shape': 'common.patternTableShape',
  'Tippy Table': 'common.patternTippyTable',
  'Trapezium': 'common.patternTrapezium',
  'Diamond': 'common.patternDiamond',
  'Square': 'common.patternSquare',
  'Throwing Star': 'common.patternThrowingStar',
  'Parallelogram': 'common.patternParallelogram',
  "Dog's Head": 'common.patternDogsHead',
  "Horse's Head": 'common.patternHorsesHead',
  'Big Bulge': 'common.patternBigBulge',
  'Turn': 'common.patternTurn',
  'Stretch': 'common.patternStretch',
};

function getLibraryPatternInsight(
  move: Move,
  parentBoard: BoardState,
  patterns: BoardPattern[]
): MoveInsight | null {
  const match = findBoardPattern(move, parentBoard, patterns);
  if (!match) return null;
  const info = LIBRARY_PATTERN_DETAILS[match.pattern.name];
  return {
    label: PATTERN_LABEL_KEYS[match.pattern.name] ? i18n.t(PATTERN_LABEL_KEYS[match.pattern.name]!) : match.pattern.name,
    detail: info?.detailKey ? i18n.t(info.detailKey) : i18n.t('common.patternDetailFallback'),
    tone: info?.tone ?? 'tactical',
    learnMoreUrl: match.pattern.url ?? undefined,
    patternName: match.pattern.name,
  };
}

const CORNER_PATTERNS: Record<string, { label: string; detailKey: string; learnMoreUrl?: string }> = {
  '3-3': {
    label: i18n.t('common.33CornerPoint'),
    detailKey: 'common.corner33Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?33Point',
  },
  '3-4': {
    label: i18n.t('common.34CornerPoint'),
    detailKey: 'common.corner34Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?34Point',
  },
  '3-5': {
    label: i18n.t('common.35CornerPoint'),
    detailKey: 'common.corner35Detail',
  },
  '4-4': {
    label: i18n.t('common.44StarPoint'),
    detailKey: 'common.corner44Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?44Point',
  },
  '4-5': {
    label: i18n.t('common.45HighCornerPoint'),
    detailKey: 'common.corner45Detail',
  },
  '5-5': {
    label: i18n.t('common.55HighCornerPoint'),
    detailKey: 'common.corner55Detail',
  },
};

function ordinal(line: number): string {
  const names = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (line >= 1 && line <= 9) return names[line] ?? String(line);
  return String(line);
}

function getStarLines(boardSize: number): number[] {
  if (boardSize >= 15) {
    const center = Math.ceil(boardSize / 2);
    return [4, center, boardSize - 3];
  }
  if (boardSize >= 11) {
    const center = Math.ceil(boardSize / 2);
    return [4, center, boardSize - 3];
  }
  if (boardSize >= 7) {
    const center = Math.ceil(boardSize / 2);
    return [3, center, boardSize - 2];
  }
  return [Math.ceil(boardSize / 2)];
}

function nearestEdge(lowLine: number, highLine: number, lowEdge: EdgeName, highEdge: EdgeName): EdgeName {
  if (lowLine < highLine) return lowEdge;
  if (highLine < lowLine) return highEdge;
  return 'center';
}

function boardRegion(x: number, y: number, boardSize: number): string {
  const third = boardSize / 3;
  const horizontal = x < third ? 'left' : x >= boardSize - third ? 'right' : 'center';
  const vertical = y < third ? 'upper' : y >= boardSize - third ? 'lower' : 'center';

  if (horizontal === 'center' && vertical === 'center') return i18n.t('common.regionCenter');
  if (horizontal === 'center') return vertical === 'upper' ? i18n.t('common.regionUpperSide') : i18n.t('common.regionLowerSide');
  if (vertical === 'center') return horizontal === 'left' ? i18n.t('common.regionLeftSide') : i18n.t('common.regionRightSide');
  if (vertical === 'upper') return horizontal === 'left' ? i18n.t('common.regionUpperLeft') : i18n.t('common.regionUpperRight');
  return horizontal === 'left' ? i18n.t('common.regionLowerLeft') : i18n.t('common.regionLowerRight');
}

function edgeName(edge: EdgeName, region: string): string {
  if (edge === 'center') return region;
  if (edge === 'left') return i18n.t('common.regionLeftSide');
  if (edge === 'right') return i18n.t('common.regionRightSide');
  if (edge === 'top') return i18n.t('common.regionUpperSide');
  return i18n.t('common.regionLowerSide');
}

function lineRole(line: number): string {
  if (line <= 1) return i18n.t('common.edgeContactRole');
  if (line === 2) return i18n.t('common.line2Role');
  if (line === 3) return i18n.t('common.line3Role');
  if (line === 4) return i18n.t('common.line4Role');
  if (line === 5) return i18n.t('common.line5Role');
  return i18n.t('common.line6Role');
}

function neighborsOf(x: number, y: number, boardSize: number): Point[] {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ].filter((point) => point.x >= 0 && point.x < boardSize && point.y >= 0 && point.y < boardSize);
}

function groupKey(group: Point[]): string {
  return group
    .map((point) => `${point.x},${point.y}`)
    .sort()
    .join('|');
}

const CORNER_TRANSFORMS: CornerTransform[] = [
  { xEdge: 'left', yEdge: 'top' },
  { xEdge: 'right', yEdge: 'top' },
  { xEdge: 'left', yEdge: 'bottom' },
  { xEdge: 'right', yEdge: 'bottom' },
];

const CORNER_RELATION_PATTERNS: CornerRelationPattern[] = [
  {
    label: '低挂',
    detailKey: 'common.relationLowApproach34Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?34PointLowApproach',
    anchor: { x: 2, y: 3 },
    move: { x: 4, y: 2 },
    anchorColor: 'opponent',
    localMax: { x: 5, y: 4 },
  },
  {
    label: '高挂',
    detailKey: 'common.relationHighApproach34Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?34PointHighApproach',
    anchor: { x: 2, y: 3 },
    move: { x: 4, y: 3 },
    anchorColor: 'opponent',
    localMax: { x: 5, y: 4 },
  },
  {
    label: '低挂',
    detailKey: 'common.relationLowApproach44Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?44PointLowApproach',
    anchor: { x: 3, y: 3 },
    move: { x: 5, y: 2 },
    anchorColor: 'opponent',
    localMax: { x: 6, y: 4 },
  },
  {
    label: '高挂',
    detailKey: 'common.relationHighApproach44Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?44PointHighApproach',
    anchor: { x: 3, y: 3 },
    move: { x: 5, y: 3 },
    anchorColor: 'opponent',
    localMax: { x: 6, y: 4 },
  },
  {
    label: '低守角',
    detailKey: 'common.relationLowEnclosure34Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?3453Enclosure',
    anchor: { x: 2, y: 3 },
    move: { x: 4, y: 2 },
    anchorColor: 'friendly',
    localMax: { x: 5, y: 4 },
  },
  {
    label: '高守角',
    detailKey: 'common.relationHighEnclosure34Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?3454Enclosure',
    anchor: { x: 2, y: 3 },
    move: { x: 4, y: 3 },
    anchorColor: 'friendly',
    localMax: { x: 5, y: 4 },
  },
  {
    label: '低守角',
    detailKey: 'common.relationLowEnclosure44Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?4463Enclosure',
    anchor: { x: 3, y: 3 },
    move: { x: 5, y: 2 },
    anchorColor: 'friendly',
    localMax: { x: 6, y: 4 },
  },
  {
    label: '高守角',
    detailKey: 'common.relationHighEnclosure44Detail',
    learnMoreUrl: 'https://senseis.xmp.net/?4464Enclosure',
    anchor: { x: 3, y: 3 },
    move: { x: 5, y: 3 },
    anchorColor: 'friendly',
    localMax: { x: 6, y: 4 },
  },
];

function swapPoint(point: Point): Point {
  return { x: point.y, y: point.x };
}

function cornerPointToBoard(point: Point, transform: CornerTransform, boardSize: number): Point {
  return {
    x: transform.xEdge === 'left' ? point.x : boardSize - 1 - point.x,
    y: transform.yEdge === 'top' ? point.y : boardSize - 1 - point.y,
  };
}

function boardPointToCorner(point: Point, transform: CornerTransform, boardSize: number): Point {
  return {
    x: transform.xEdge === 'left' ? point.x : boardSize - 1 - point.x,
    y: transform.yEdge === 'top' ? point.y : boardSize - 1 - point.y,
  };
}

function cornerLocalAreaIsEmpty(
  board: BoardState,
  boardSize: number,
  transform: CornerTransform,
  localMax: Point,
  exceptions: readonly string[]
): boolean {
  const exceptionSet = new Set(exceptions);
  for (let y = 0; y <= localMax.y; y += 1) {
    for (let x = 0; x <= localMax.x; x += 1) {
      const local = { x, y };
      const actual = cornerPointToBoard(local, transform, boardSize);
      if (actual.x < 0 || actual.y < 0 || actual.x >= boardSize || actual.y >= boardSize) return false;
      if (exceptionSet.has(`${local.x},${local.y}`)) continue;
      if (board[actual.y]?.[actual.x] !== null) return false;
    }
  }
  return true;
}

function getCornerRelationInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  if (boardSize < 13) return null;
  const opponent = getOpponent(move.player);

  for (const transform of CORNER_TRANSFORMS) {
    const localMove = boardPointToCorner(move, transform, boardSize);
    for (const pattern of CORNER_RELATION_PATTERNS) {
      const variants = [
        { anchor: pattern.anchor, move: pattern.move, localMax: pattern.localMax },
        { anchor: swapPoint(pattern.anchor), move: swapPoint(pattern.move), localMax: swapPoint(pattern.localMax) },
      ];
      for (const variant of variants) {
        if (localMove.x !== variant.move.x || localMove.y !== variant.move.y) continue;
        const anchor = cornerPointToBoard(variant.anchor, transform, boardSize);
        if (anchor.x < 0 || anchor.y < 0 || anchor.x >= boardSize || anchor.y >= boardSize) continue;
        const expectedAnchor = pattern.anchorColor === 'friendly' ? move.player : opponent;
        if (board[anchor.y]?.[anchor.x] !== expectedAnchor) continue;
        if (
          !cornerLocalAreaIsEmpty(board, boardSize, transform, variant.localMax, [
            `${variant.anchor.x},${variant.anchor.y}`,
            `${variant.move.x},${variant.move.y}`,
          ])
        ) {
          continue;
        }

        return {
          label: pattern.label,
          detail: i18n.t(pattern.detailKey),
          tone: 'corner',
          learnMoreUrl: pattern.learnMoreUrl,
        };
      }
    }
  }

  return null;
}

function getEmptyTriangleInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const directions = [
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  for (const direction of directions) {
    const horizontal = { x: move.x + direction.x, y: move.y };
    const vertical = { x: move.x, y: move.y + direction.y };
    const diagonal = { x: move.x + direction.x, y: move.y + direction.y };
    const points = [horizontal, vertical, diagonal];
    if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
    if (
      board[horizontal.y]?.[horizontal.x] === move.player &&
      board[vertical.y]?.[vertical.x] === move.player &&
      board[diagonal.y]?.[diagonal.x] === null
    ) {
      return {
        label: '空三角',
        detail: i18n.t('common.emptyTriangleDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?EmptyTriangle',
      };
    }
  }

  return null;
}

function getCutOrDiagonalInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const opponent = getOpponent(move.player);
  const directions = [
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  for (const direction of directions) {
    const diagonal = { x: move.x + direction.x, y: move.y + direction.y };
    const sideA = { x: move.x + direction.x, y: move.y };
    const sideB = { x: move.x, y: move.y + direction.y };
    const points = [diagonal, sideA, sideB];
    if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
    if (board[diagonal.y]?.[diagonal.x] !== move.player) continue;

    const sideAStone = board[sideA.y]?.[sideA.x];
    const sideBStone = board[sideB.y]?.[sideB.x];
    if (sideAStone === opponent && sideBStone === opponent) {
      return {
        label: '剪切',
        detail: i18n.t('common.cutDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Cut',
      };
    }

    if (
      (sideAStone === opponent && sideBStone === null) ||
      (sideBStone === opponent && sideAStone === null)
    ) {
      return {
        label: '扳',
        detail: i18n.t('common.haneDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Hane',
      };
    }

    if (sideAStone === null && sideBStone === null) {
      return {
        label: i18n.t('common.kosumiLabel'),
        detail: i18n.t('common.kosumiDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Kosumi',
      };
    }
  }

  return null;
}

function getWedgeInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const opponent = getOpponent(move.player);
  const axes = [
    {
      ends: [
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ],
      sides: [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ],
    },
    {
      ends: [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ],
      sides: [
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ],
    },
  ];

  for (const axis of axes) {
    const ends = axis.ends.map((point) => ({ x: move.x + point.x, y: move.y + point.y }));
    const sides = axis.sides.map((point) => ({ x: move.x + point.x, y: move.y + point.y }));
    const points = [...ends, ...sides];
    if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
    if (
      ends.every((point) => board[point.y]?.[point.x] === opponent) &&
      sides.every((point) => board[point.y]?.[point.x] === null)
    ) {
      return {
        label: '尖冲',
        detail: i18n.t('common.wedgeDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Wedge',
      };
    }
  }

  return null;
}

function getShoulderHitInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const opponent = getOpponent(move.player);
  const directions = [
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  for (const direction of directions) {
    const shoulderStone = { x: move.x + direction.x, y: move.y + direction.y };
    const surroundingPoints: Point[] = [];

    for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
      for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
        if (xOffset === 0 && yOffset === 0) continue;
        if (xOffset === direction.x && yOffset === direction.y) continue;
        surroundingPoints.push({ x: move.x + xOffset, y: move.y + yOffset });
      }
    }

    const points = [shoulderStone, ...surroundingPoints];
    if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
    if (
      board[shoulderStone.y]?.[shoulderStone.x] === opponent &&
      surroundingPoints.every((point) => board[point.y]?.[point.x] === null)
    ) {
      return {
        label: '肩冲',
        detail: i18n.t('common.shoulderHitDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?ShoulderHit',
      };
    }
  }

  return null;
}

function getAttachmentInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const opponent = getOpponent(move.player);
  const directions = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  for (const direction of directions) {
    const attachedStone = { x: move.x + direction.x, y: move.y + direction.y };
    const sideOffsets =
      direction.x !== 0
        ? [
            { x: 0, y: -1 },
            { x: direction.x, y: -1 },
            { x: 0, y: 1 },
            { x: direction.x, y: 1 },
          ]
        : [
            { x: -1, y: 0 },
            { x: -1, y: direction.y },
            { x: 1, y: 0 },
            { x: 1, y: direction.y },
          ];
    const sidePoints = sideOffsets.map((offset) => ({ x: move.x + offset.x, y: move.y + offset.y }));
    const points = [attachedStone, ...sidePoints];
    if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
    if (
      board[attachedStone.y]?.[attachedStone.x] === opponent &&
      sidePoints.every((point) => board[point.y]?.[point.x] === null)
    ) {
      return {
        label: '靠',
        detail: i18n.t('common.attachmentDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Attachment',
      };
    }
  }

  return null;
}

function getBambooJointInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const shapes: RelativeShape[] = [
    {
      stones: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 2 },
        { x: 1, y: 2 },
      ],
      empties: [
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
    },
    {
      stones: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 0, y: 1 },
        { x: 2, y: 1 },
      ],
      empties: [
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    },
  ];

  for (const shape of shapes) {
    for (const moveOffset of shape.stones) {
      const origin = { x: move.x - moveOffset.x, y: move.y - moveOffset.y };
      const stones = shape.stones.map((point) => ({ x: origin.x + point.x, y: origin.y + point.y }));
      const empties = shape.empties.map((point) => ({ x: origin.x + point.x, y: origin.y + point.y }));
      const allPoints = [...stones, ...empties];
      if (allPoints.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
      if (
        stones.every((point) => board[point.y]?.[point.x] === move.player) &&
        empties.every((point) => board[point.y]?.[point.x] === null)
      ) {
        return {
          label: '双',
          detail: i18n.t('common.bambooJointDetail'),
          tone: 'tactical',
          learnMoreUrl: 'https://senseis.xmp.net/?BambooJoint',
        };
      }
    }
  }

  return null;
}

function getTigersMouthInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const directions = [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
  ];

  for (const direction of directions) {
    const perpendicular = { x: -direction.y, y: direction.x };
    const stoneOffsets = [
      perpendicular,
      { x: -perpendicular.x, y: -perpendicular.y },
      direction,
    ];
    for (const moveOffset of stoneOffsets) {
      const center = { x: move.x - moveOffset.x, y: move.y - moveOffset.y };
      const sideA = { x: center.x + perpendicular.x, y: center.y + perpendicular.y };
      const sideB = { x: center.x - perpendicular.x, y: center.y - perpendicular.y };
      const back = { x: center.x + direction.x, y: center.y + direction.y };
      const front = { x: center.x - direction.x, y: center.y - direction.y };
      const points = [center, sideA, sideB, back, front];
      if (points.some((point) => point.x < 0 || point.y < 0 || point.x >= boardSize || point.y >= boardSize)) continue;
      if (
        board[sideA.y]?.[sideA.x] === move.player &&
        board[sideB.y]?.[sideB.x] === move.player &&
        board[back.y]?.[back.x] === move.player &&
        board[center.y]?.[center.x] === null &&
        board[front.y]?.[front.x] === null
      ) {
        return {
          label: i18n.t('common.tigersMouthLabel'),
          detail: i18n.t('common.tigersMouthDetail'),
          tone: 'tactical',
          learnMoreUrl: 'https://senseis.xmp.net/?TigersMouth',
        };
      }
    }
  }

  return null;
}

function getJumpShapeInsight(move: Move, board: BoardState, boardSize: number): MoveInsight | null {
  const isOnBoard = (point: Point): boolean => point.x >= 0 && point.y >= 0 && point.x < boardSize && point.y < boardSize;
  const hasFriendlyStoneWithEmptyPath = (stone: Point, empties: Point[]): boolean => {
    const points = [stone, ...empties];
    return (
      points.every(isOnBoard) &&
      board[stone.y]?.[stone.x] === move.player &&
      empties.every((point) => board[point.y]?.[point.x] === null)
    );
  };

  const cardinalDirections = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  for (const direction of cardinalDirections) {
    const onePointStone = { x: move.x + direction.x * 2, y: move.y + direction.y * 2 };
    const onePointGap = { x: move.x + direction.x, y: move.y + direction.y };
    if (hasFriendlyStoneWithEmptyPath(onePointStone, [onePointGap])) {
      return {
        label: '单关',
        detail: i18n.t('common.onePointJumpDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?OnePointJump',
      };
    }

    const twoPointStone = { x: move.x + direction.x * 3, y: move.y + direction.y * 3 };
    const twoPointGaps = [
      { x: move.x + direction.x, y: move.y + direction.y },
      { x: move.x + direction.x * 2, y: move.y + direction.y * 2 },
    ];
    if (hasFriendlyStoneWithEmptyPath(twoPointStone, twoPointGaps)) {
      return {
        label: '二间跳',
        detail: i18n.t('common.twoPointJumpDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?TwoPointJump',
      };
    }
  }

  const smallKnightOffsets = [
    { x: 2, y: 1 },
    { x: 2, y: -1 },
    { x: -2, y: 1 },
    { x: -2, y: -1 },
    { x: 1, y: 2 },
    { x: 1, y: -2 },
    { x: -1, y: 2 },
    { x: -1, y: -2 },
  ];

  for (const offset of smallKnightOffsets) {
    const stone = { x: move.x + offset.x, y: move.y + offset.y };
    const stepX = Math.sign(offset.x);
    const stepY = Math.sign(offset.y);
    const empties =
      Math.abs(offset.x) > Math.abs(offset.y)
        ? [
            { x: move.x + stepX, y: move.y },
            { x: move.x + stepX, y: move.y + stepY },
          ]
        : [
            { x: move.x, y: move.y + stepY },
            { x: move.x + stepX, y: move.y + stepY },
          ];
    if (hasFriendlyStoneWithEmptyPath(stone, empties)) {
      return {
        label: '小飞',
        detail: i18n.t('common.keimaDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?Keima',
      };
    }
  }

  const largeKnightOffsets = [
    { x: 3, y: 1 },
    { x: 3, y: -1 },
    { x: -3, y: 1 },
    { x: -3, y: -1 },
    { x: 1, y: 3 },
    { x: 1, y: -3 },
    { x: -1, y: 3 },
    { x: -1, y: -3 },
  ];

  for (const offset of largeKnightOffsets) {
    const stone = { x: move.x + offset.x, y: move.y + offset.y };
    const stepX = Math.sign(offset.x);
    const stepY = Math.sign(offset.y);
    const empties =
      Math.abs(offset.x) > Math.abs(offset.y)
        ? [
            { x: move.x + stepX, y: move.y },
            { x: move.x + stepX * 2, y: move.y },
            { x: move.x + stepX, y: move.y + stepY },
            { x: move.x + stepX * 2, y: move.y + stepY },
          ]
        : [
            { x: move.x, y: move.y + stepY },
            { x: move.x, y: move.y + stepY * 2 },
            { x: move.x + stepX, y: move.y + stepY },
            { x: move.x + stepX, y: move.y + stepY * 2 },
          ];
    if (hasFriendlyStoneWithEmptyPath(stone, empties)) {
      return {
        label: '大飞',
        detail: i18n.t('common.largeKnightsMoveDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?LargeKnightsMove',
      };
    }
  }

  const diagonalDirections = [
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];

  for (const direction of diagonalDirections) {
    const stone = { x: move.x + direction.x * 2, y: move.y + direction.y * 2 };
    const empties = [
      { x: move.x + direction.x, y: move.y },
      { x: move.x, y: move.y + direction.y },
      { x: move.x + direction.x, y: move.y + direction.y },
      { x: move.x + direction.x * 2, y: move.y + direction.y },
      { x: move.x + direction.x, y: move.y + direction.y * 2 },
    ];
    if (hasFriendlyStoneWithEmptyPath(stone, empties)) {
      return {
        label: '象步',
        detail: i18n.t('common.diagonalJumpDetail'),
        tone: 'tactical',
        learnMoreUrl: 'https://senseis.xmp.net/?DiagonalJump',
      };
    }
  }

  return null;
}

function getTacticalMoveInsight(move: Move, boardSize: number, parentBoard?: BoardState | null): MoveInsight | null {
  if (!parentBoard || parentBoard.length !== boardSize) return null;
  if (move.x < 0 || move.y < 0 || move.x >= boardSize || move.y >= boardSize) return null;
  if (parentBoard[move.y]?.[move.x] !== null) return null;

  const opponent = getOpponent(move.player);
  const capturedGroups = new Map<string, number>();
  const atariGroups = new Set<string>();
  const friendlyGroups = new Set<string>();
  const neighbors = neighborsOf(move.x, move.y, boardSize);
  let friendlyNeighborCount = 0;

  for (const point of neighbors) {
    const stone = parentBoard[point.y]?.[point.x];
    if (!stone) continue;
    const { liberties, group } = getLiberties(parentBoard, point.x, point.y);
    const key = groupKey(group);
    if (stone === opponent) {
      if (liberties === 1) capturedGroups.set(key, group.length);
      else if (liberties === 2) atariGroups.add(key);
    } else if (stone === move.player) {
      friendlyNeighborCount += 1;
      friendlyGroups.add(key);
    }
  }

  if (capturedGroups.size > 0) {
    const capturedStones = [...capturedGroups.values()].reduce((sum, count) => sum + count, 0);
    return {
      label: '提子',
      detail: i18n.t('common.capturesDetail', {
        count: capturedStones,
        side: opponent === 'black' ? i18n.t('common.black') : i18n.t('common.white'),
      }),
      tone: 'tactical',
    };
  }

  if (atariGroups.size > 0) {
    return {
      label: '打吃',
      detail:
        atariGroups.size === 1
          ? i18n.t('common.atariDetailSingle')
          : i18n.t('common.atariDetailPlural', { count: atariGroups.size }),
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Atari',
    };
  }

  const nextBoard = parentBoard.map((row) => [...row]);
  const nextRow = nextBoard[move.y];
  if (!nextRow) return null;
  nextRow[move.x] = move.player;
  const ownLiberties = getLiberties(nextBoard, move.x, move.y).liberties;
  if (ownLiberties === 0) {
    return {
      label: '自杀手',
      detail: i18n.t('common.suicideDetail'),
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Suicide',
    };
  }
  if (ownLiberties === 1) {
    return {
      label: i18n.t('common.selfAtariLabel'),
      detail: i18n.t('common.selfAtariDetail'),
      tone: 'tactical',
    };
  }

  if (neighbors.length > 0 && friendlyNeighborCount === neighbors.length) {
    return {
      label: i18n.t('common.fillLabel'),
      detail: i18n.t('common.fillDetail'),
      tone: 'tactical',
    };
  }

  // Multi-stone named shapes (table shape, dog's head, ...) are more specific
  // than the two- and three-stone relations checked below.
  const namedShapeInsight = getLibraryPatternInsight(move, parentBoard, NAMED_SHAPE_PATTERNS);
  if (namedShapeInsight) return namedShapeInsight;

  const wedgeInsight = getWedgeInsight(move, nextBoard, boardSize);
  if (wedgeInsight) return wedgeInsight;

  const shoulderHitInsight = getShoulderHitInsight(move, nextBoard, boardSize);
  if (shoulderHitInsight) return shoulderHitInsight;

  const attachmentInsight = getAttachmentInsight(move, nextBoard, boardSize);
  if (attachmentInsight) return attachmentInsight;

  const emptyTriangleInsight = getEmptyTriangleInsight(move, nextBoard, boardSize);
  if (emptyTriangleInsight) return emptyTriangleInsight;

  const bambooJointInsight = getBambooJointInsight(move, nextBoard, boardSize);
  if (bambooJointInsight) return bambooJointInsight;

  const tigersMouthInsight = getTigersMouthInsight(move, nextBoard, boardSize);
  if (tigersMouthInsight) return tigersMouthInsight;

  // Turn and stretch outrank the generic diagonal/jump labels but rank below
  // the more specific contact relations checked above, and never preempt a
  // move that joins two friendly groups (labeled "连接" below).
  if (friendlyGroups.size < 2) {
    const contactMoveInsight = getLibraryPatternInsight(move, parentBoard, CONTACT_MOVE_PATTERNS);
    if (contactMoveInsight) return contactMoveInsight;
  }

  const cutOrDiagonalInsight = getCutOrDiagonalInsight(move, nextBoard, boardSize);
  if (cutOrDiagonalInsight) return cutOrDiagonalInsight;

  const cornerRelationInsight = getCornerRelationInsight(move, parentBoard, boardSize);
  if (cornerRelationInsight) return cornerRelationInsight;

  const jumpShapeInsight = getJumpShapeInsight(move, nextBoard, boardSize);
  if (jumpShapeInsight) return jumpShapeInsight;

  if (friendlyGroups.size >= 2) {
    return {
      label: '连接',
      detail: i18n.t('common.connectDetail', { count: friendlyGroups.size }),
      tone: 'tactical',
    };
  }

  return null;
}

export function getMoveInsight(move: Move | null, boardSize: number, parentBoard?: BoardState | null): MoveInsight | null {
  if (!move) return null;
  if (move.x < 0 || move.y < 0) {
    return {
      label: i18n.t('common.pass'),
      detail: i18n.t('common.passDetail'),
      tone: 'pass',
      learnMoreUrl: 'https://senseis.xmp.net/?Pass',
    };
  }
  if (boardSize <= 0 || move.x >= boardSize || move.y >= boardSize) return null;

  if (parentBoard && parentBoard.length === boardSize && parentBoard[move.y]?.[move.x] === null) {
    // Whole-board fusekis and the 3-3 invasion are more specific than any
    // tactical label (e.g. a 3-3 invasion would otherwise read "肩冲").
    const fusekiInsight = getLibraryPatternInsight(move, parentBoard, FUSEKI_PATTERNS);
    if (fusekiInsight) return fusekiInsight;
  }

  const tacticalInsight = getTacticalMoveInsight(move, boardSize, parentBoard);
  if (tacticalInsight) return tacticalInsight;

  const lineFromLeft = move.x + 1;
  const lineFromRight = boardSize - move.x;
  const lineFromTop = move.y + 1;
  const lineFromBottom = boardSize - move.y;
  const horizontalLine = Math.min(lineFromLeft, lineFromRight);
  const verticalLine = Math.min(lineFromTop, lineFromBottom);
  const sideLine = Math.min(horizontalLine, verticalLine);
  const region = boardRegion(move.x, move.y, boardSize);
  const centerLine = Math.ceil(boardSize / 2);

  if (lineFromLeft === centerLine && lineFromTop === centerLine) {
    return {
      label: boardSize >= 15 ? i18n.t('common.tengenLabel') : i18n.t('common.centerPointLabel'),
      detail: i18n.t('common.centerPointDetail'),
      tone: 'center',
      learnMoreUrl: boardSize >= 15 ? 'https://senseis.xmp.net/?Tengen' : undefined,
    };
  }

  if (horizontalLine <= 5 && verticalLine <= 5) {
    const low = Math.min(horizontalLine, verticalLine);
    const high = Math.max(horizontalLine, verticalLine);
    const key = `${low}-${high}`;
    const pattern = CORNER_PATTERNS[key] ?? {
      label: i18n.t('common.cornerPointFallbackLabel', { low, high }),
      detailKey: 'common.cornerPointFallbackDetail',
    };
    return {
      label: pattern.label,
      detail: i18n.t('common.cornerRegionDetail', {
        region,
        detail: i18n.t(pattern.detailKey, { low: ordinal(low), high: ordinal(high) }),
      }),
      tone: 'corner',
      learnMoreUrl: pattern.learnMoreUrl,
    };
  }

  const starLines = getStarLines(boardSize);
  const isStarPoint = starLines.includes(lineFromLeft) && starLines.includes(lineFromTop);
  if (isStarPoint) {
    return {
      label: i18n.t('common.sideStarPoint'),
      detail: i18n.t('common.starPointDetail', { region }),
      tone: 'side',
      learnMoreUrl: 'https://senseis.xmp.net/?StarPoint',
    };
  }

  if (sideLine <= 5) {
    const edge =
      horizontalLine <= verticalLine
        ? nearestEdge(lineFromLeft, lineFromRight, 'left', 'right')
        : nearestEdge(lineFromTop, lineFromBottom, 'top', 'bottom');
    const edgeText = edgeName(edge, region);
    return {
      label: `${ordinal(sideLine)}线着手`,
      detail: i18n.t('common.sideLineDetail', { edge: edgeText, role: lineRole(sideLine) }),
      tone: 'side',
    };
  }

  return {
    label: i18n.t('common.centerAreaMove'),
    detail: i18n.t('common.regionCenterDetail', { region, role: lineRole(sideLine) }),
    tone: 'center',
  };
}

export function getMoveInsightCoach(insight: MoveInsight): MoveInsightCoach {
  if (insight.patternName && FUSEKI_PATTERN_NAMES.has(insight.patternName)) {
    if (insight.patternName === '3-3 Point Invasion') {
      return {
        beginner: i18n.t('common.coachInvasionBeginner'),
        pro: i18n.t('common.coachInvasionPro'),
        checks: [i18n.t('common.coachInvasionC1'), i18n.t('common.coachInvasionC2'), i18n.t('common.coachInvasionC3')],
      };
    }
    return {
      beginner: i18n.t('common.coachFusekiBeginner'),
      pro: i18n.t('common.coachFusekiPro'),
      checks: [i18n.t('common.coachFusekiC1'), i18n.t('common.coachFusekiC2'), i18n.t('common.coachFusekiC3')],
    };
  }

  if (insight.patternName && SHAPE_PATTERN_NAMES.has(insight.patternName)) {
    return {
      beginner: i18n.t('common.coachShapeBeginner'),
      pro: i18n.t('common.coachShapePro'),
      checks: [i18n.t('common.coachShapeC1'), i18n.t('common.coachShapeC2'), i18n.t('common.coachShapeC3')],
    };
  }

  if (insight.tone === 'pass') {
    return {
      beginner: i18n.t('common.coachPassBeginner'),
      pro: i18n.t('common.coachPassPro'),
      checks: [i18n.t('common.coachPassC1'), i18n.t('common.coachPassC2'), i18n.t('common.coachPassC3')],
    };
  }

  if (insight.label === '提子') {
    return {
      beginner: i18n.t('common.coachCaptureBeginner'),
      pro: i18n.t('common.coachCapturePro'),
      checks: [i18n.t('common.coachCaptureC1'), i18n.t('common.coachCaptureC2'), i18n.t('common.coachCaptureC3')],
    };
  }

  if (insight.label === '打吃') {
    return {
      beginner: i18n.t('common.coachAtariBeginner'),
      pro: i18n.t('common.coachAtariPro'),
      checks: [i18n.t('common.coachAtariC1'), i18n.t('common.coachAtariC2'), i18n.t('common.coachAtariC3')],
    };
  }

  if (insight.label === i18n.t('common.selfAtariLabel')) {
    return {
      beginner: i18n.t('common.coachSelfAtariBeginner'),
      pro: i18n.t('common.coachSelfAtariPro'),
      checks: [i18n.t('common.coachSelfAtariC1'), i18n.t('common.coachSelfAtariC2'), i18n.t('common.coachSelfAtariC3')],
    };
  }

  if (insight.label === '自杀手') {
    return {
      beginner: i18n.t('common.coachSuicideBeginner'),
      pro: i18n.t('common.coachSuicidePro'),
      checks: [i18n.t('common.coachSuicideC1'), i18n.t('common.import'), i18n.t('common.coachSuicideC2')],
    };
  }

  if (insight.label === '空三角') {
    return {
      beginner: i18n.t('common.coachEmptyTriangleBeginner'),
      pro: i18n.t('common.coachEmptyTrianglePro'),
      checks: [i18n.t('common.coachEmptyTriangleC1'), i18n.t('common.coachEmptyTriangleC2'), i18n.t('common.alternative')],
    };
  }

  if (insight.label === '双') {
    return {
      beginner: i18n.t('common.coachBambooBeginner'),
      pro: i18n.t('common.coachBambooPro'),
      checks: [i18n.t('common.coachBambooC1'), i18n.t('common.coachBambooC2'), i18n.t('common.coachBambooC3')],
    };
  }

  if (insight.label === i18n.t('common.tigersMouthLabel')) {
    return {
      beginner: i18n.t('common.coachTigerMouthBeginner'),
      pro: i18n.t('common.coachTigerMouthPro'),
      checks: [i18n.t('common.coachTigerMouthC1'), i18n.t('common.coachTigerMouthC2'), i18n.t('common.coachTigerMouthC3')],
    };
  }

  if (insight.label === '剪切') {
    return {
      beginner: i18n.t('common.coachCutBeginner'),
      pro: i18n.t('common.coachCutPro'),
      checks: [i18n.t('common.coachCutC1'), i18n.t('common.coachCutC2'), i18n.t('common.coachCutC3')],
    };
  }

  if (insight.label === '扳') {
    return {
      beginner: i18n.t('common.coachHaneBeginner'),
      pro: i18n.t('common.coachHanePro'),
      checks: [i18n.t('common.coachHaneC1'), i18n.t('common.coachHaneC2'), i18n.t('common.coachHaneC3')],
    };
  }

  if (insight.label === '尖冲') {
    return {
      beginner: i18n.t('common.coachWedgeBeginner'),
      pro: i18n.t('common.coachWedgePro'),
      checks: [i18n.t('common.coachWedgeC1'), i18n.t('common.coachWedgeC2'), i18n.t('common.coachWedgeC3')],
    };
  }

  if (insight.label === '肩冲') {
    return {
      beginner: i18n.t('common.coachShoulderHitBeginner'),
      pro: i18n.t('common.coachShoulderHitPro'),
      checks: [i18n.t('common.coachShoulderHitC1'), i18n.t('common.coachShoulderHitC2'), i18n.t('common.coachShoulderHitC3')],
    };
  }

  if (insight.label === '靠') {
    return {
      beginner: i18n.t('common.coachAttachmentBeginner'),
      pro: i18n.t('common.coachAttachmentPro'),
      checks: [i18n.t('common.hane'), i18n.t('common.coachAttachmentC1'), i18n.t('common.coachAttachmentC2')],
    };
  }

  if (insight.label === i18n.t('common.kosumiLabel')) {
    return {
      beginner: i18n.t('common.coachKosumiBeginner'),
      pro: i18n.t('common.coachKosumiPro'),
      checks: [i18n.t('common.coachKosumiC1'), i18n.t('common.shape'), i18n.t('common.coachKosumiC2')],
    };
  }

  if (insight.label === '单关') {
    return {
      beginner: i18n.t('common.coachOnePointJumpBeginner'),
      pro: i18n.t('common.coachOnePointJumpPro'),
      checks: [i18n.t('common.coachOnePointJumpC1'), i18n.t('common.cut'), i18n.t('common.coachOnePointJumpC2')],
    };
  }

  if (insight.label === '二间跳') {
    return {
      beginner: i18n.t('common.coachTwoPointJumpBeginner'),
      pro: i18n.t('common.coachTwoPointJumpPro'),
      checks: [i18n.t('common.coachTwoPointJumpC1'), i18n.t('common.coachTwoPointJumpC2'), i18n.t('common.coachTwoPointJumpC3')],
    };
  }

  if (insight.label === '小飞') {
    return {
      beginner: i18n.t('common.coachSmallKnightBeginner'),
      pro: i18n.t('common.coachSmallKnightPro'),
      checks: [i18n.t('common.attachment'), i18n.t('common.coachSmallKnightC1'), i18n.t('common.coachSmallKnightC2')],
    };
  }

  if (insight.label === '大飞') {
    return {
      beginner: i18n.t('common.coachLargeKnightBeginner'),
      pro: i18n.t('common.coachLargeKnightPro'),
      checks: [i18n.t('common.coachLargeKnightC1'), i18n.t('common.shoulderHit'), i18n.t('common.coachLargeKnightC2')],
    };
  }

  if (insight.label === '象步') {
    return {
      beginner: i18n.t('common.coachElephantBeginner'),
      pro: i18n.t('common.coachElephantPro'),
      checks: [i18n.t('common.coachElephantC1'), i18n.t('common.coachElephantC2'), i18n.t('common.coachElephantC3')],
    };
  }

  if (insight.label === '连接') {
    return {
      beginner: i18n.t('common.coachConnectBeginner'),
      pro: i18n.t('common.coachConnectPro'),
      checks: [i18n.t('common.coachConnectC1'), i18n.t('common.shape'), i18n.t('common.coachConnectC2')],
    };
  }

  if (insight.label === i18n.t('common.fillLabel')) {
    return {
      beginner: i18n.t('common.coachFillBeginner'),
      pro: i18n.t('common.coachFillPro'),
      checks: [i18n.t('common.coachFillC1'), i18n.t('common.coachFillC2'), i18n.t('common.endgame')],
    };
  }

  if (insight.tone === 'center') {
    return {
      beginner: i18n.t('common.coachCenterBeginner'),
      pro: i18n.t('common.coachCenterPro'),
      checks: [i18n.t('common.coachCenterC1'), i18n.t('common.coachCenterC2'), i18n.t('common.coachCenterC3')],
    };
  }

  if (insight.tone === 'side') {
    const lowSide = insight.label.includes('二线') || insight.label.includes('三线');
    return {
      beginner: lowSide
        ? i18n.t('common.coachSideLowBeginner')
        : i18n.t('common.coachSideHighBeginner'),
      pro: i18n.t('common.coachSidePro'),
      checks: [i18n.t('common.coachSideC1'), i18n.t('common.coachSideC2'), i18n.t('common.coachSideC3')],
    };
  }

  if (insight.label === '低挂') {
    return {
      beginner: i18n.t('common.coachLowApproachBeginner'),
      pro: i18n.t('common.coachLowApproachPro'),
      checks: [i18n.t('common.coachLowApproachC1'), i18n.t('common.coachLowApproachC2'), i18n.t('common.coachLowApproachC3')],
    };
  }

  if (insight.label === '高挂') {
    return {
      beginner: i18n.t('common.coachHighApproachBeginner'),
      pro: i18n.t('common.coachHighApproachPro'),
      checks: [i18n.t('common.influence'), i18n.t('common.coachHighApproachC1'), i18n.t('common.coachHighApproachC2')],
    };
  }

  if (insight.label === '低守角') {
    return {
      beginner: i18n.t('common.coachLowEnclosureBeginner'),
      pro: i18n.t('common.coachLowEnclosurePro'),
      checks: [i18n.t('common.coachLowEnclosureC1'), i18n.t('common.coachLowEnclosureC2'), i18n.t('common.coachLowEnclosureC3')],
    };
  }

  if (insight.label === '高守角') {
    return {
      beginner: i18n.t('common.coachHighEnclosureBeginner'),
      pro: i18n.t('common.coachHighEnclosurePro'),
      checks: [i18n.t('common.coachHighEnclosureC1'), i18n.t('common.coachHighEnclosureC2'), i18n.t('common.coachHighEnclosureC3')],
    };
  }

  if (insight.label === i18n.t('common.33CornerPoint')) {
    return {
      beginner: i18n.t('common.coach33PointBeginner'),
      pro: i18n.t('common.coach33PointPro'),
      checks: [i18n.t('common.coach33PointC1'), i18n.t('common.coach33PointC2'), i18n.t('common.coach33PointC3')],
    };
  }

  if (insight.label === i18n.t('common.44StarPoint')) {
    return {
      beginner: i18n.t('common.coach44PointBeginner'),
      pro: i18n.t('common.coach44PointPro'),
      checks: [i18n.t('common.coach44PointC1'), i18n.t('common.coach44PointC2'), i18n.t('common.coach44PointC3')],
    };
  }

  if (insight.label === i18n.t('common.34CornerPoint')) {
    return {
      beginner: i18n.t('common.coach34PointBeginner'),
      pro: i18n.t('common.coach34PointPro'),
      checks: [i18n.t('common.coach34PointC1'), i18n.t('common.coach34PointC2'), i18n.t('common.coach34PointC3')],
    };
  }

  return {
    beginner: i18n.t('common.coachCornerDefaultBeginner'),
    pro: i18n.t('common.coachCornerDefaultPro'),
    checks: [i18n.t('common.coachCornerDefaultC1'), i18n.t('common.coachCornerDefaultC2'), i18n.t('common.coachCornerDefaultC3')],
  };
}
