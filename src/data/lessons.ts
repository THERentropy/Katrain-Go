import type { BoardState } from '../types';
import type { StaticBoardMarker } from '../components/StaticBoard';

/**
 * Build a square board from an ASCII diagram. Each row must have the same
 * length as the number of rows. Characters: '.' empty, 'x'/'X' black,
 * 'o'/'O' white.
 */
export const boardFromRows = (rows: string[]): BoardState => {
  const size = rows.length;
  return rows.map((row, y) => {
    if (row.length !== size) {
      throw new Error(`Lesson diagram row ${y} has length ${row.length}, expected ${size}`);
    }
    return Array.from(row, (ch) => (ch === 'x' || ch === 'X' ? 'black' : ch === 'o' || ch === 'O' ? 'white' : null));
  });
};

export interface LessonStep {
  text: string;
  rows: string[];
  markers?: StaticBoardMarker[];
  /** Interactive step: clicking one of these intersections is correct. */
  answers?: Array<{ x: number; y: number }>;
  successText?: string;
  hint?: string;
}

export interface Lesson {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate';
  summary: string;
  steps: LessonStep[];
}

const EMPTY_9 = [
  '.........',
  '.........',
  '.........',
  '.........',
  '.........',
  '.........',
  '.........',
  '.........',
  '.........',
];

export const LESSONS: Lesson[] = [
  {
    id: 'capture',
    title: '吃掉一颗棋子',
    level: 'Beginner',
    summary: '没有气的棋子（无相邻空点）会被提走。',
    steps: [
      {
        text: '每颗棋子都需要气——即紧邻的空点。圈出的白子只剩一口气，在 A 点。只剩一口气的棋子处于“打吃”状态。',
        rows: [
          '.........',
          '.........',
          '.........',
          '...x.....',
          '..xo.....',
          '...x.....',
          '.........',
          '.........',
          '.........',
        ],
        markers: [
          { x: 3, y: 4, kind: 'circle', color: 'rgba(229,62,62,0.9)' },
          { x: 4, y: 4, text: 'A', color: 'rgba(66,153,225,0.85)' },
        ],
      },
      {
        text: '黑先。填掉白棋最后一口气（A 点）吃掉它。',
        rows: [
          '.........',
          '.........',
          '.........',
          '...x.....',
          '..xo.....',
          '...x.....',
          '.........',
          '.........',
          '.........',
        ],
        answers: [{ x: 4, y: 4 }],
        successText: '提子成功！白棋没有气，被移出棋盘。',
        hint: '填上白棋右侧唯一的空点。',
      },
    ],
  },
  {
    id: 'atari',
    title: '把棋子打吃',
    level: 'Beginner',
    summary: '打吃就是威胁下一手提子——让一颗棋只剩一口气。',
    steps: [
      {
        text: '这颗白子左右受压，上下还剩两口气。黑先：吃掉其中一口气将其打吃。',
        rows: [
          '.........',
          '.........',
          '.........',
          '.........',
          '...xox...',
          '.........',
          '.........',
          '.........',
          '.........',
        ],
        answers: [
          { x: 4, y: 3 },
          { x: 4, y: 5 },
        ],
        successText: '打吃成功！白棋现在只剩一口气，下一手即可提走。',
        hint: '下在白棋的正上方或正下方。',
      },
    ],
  },
  {
    id: 'two-eyes',
    title: '两眼活棋',
    level: 'Beginner',
    summary: '拥有两只独立真眼的棋块永远不会被提。',
    steps: [
      {
        text: '“眼”是被同一颜色完全包围的空点。这块黑棋有两个真眼（已标记），因此它永远活着——白棋不可能同时填掉两只眼。',
        rows: [
          '.........',
          '.........',
          '.........',
          '..xxxxx..',
          '..x.x.x..',
          '..xxxxx..',
          '.........',
          '.........',
          '.........',
        ],
        markers: [
          { x: 3, y: 4, text: '✓', color: 'rgba(56,161,105,0.85)' },
          { x: 5, y: 4, text: '✓', color: 'rgba(56,161,105,0.85)' },
        ],
      },
      {
        text: '这块棋围住了三个连续空点。黑先：用一手棋做出两只眼。',
        rows: [
          '.........',
          '.........',
          '.........',
          '..xxxxx..',
          '..x...x..',
          '..xxxxx..',
          '.........',
          '.........',
          '.........',
        ],
        answers: [{ x: 4, y: 4 }],
        successText: '做活成功！下在中腹形成两只一目眼——这块棋永远不会被提。',
        hint: '下在三个空点的正中央。',
      },
    ],
  },
  {
    id: 'opening',
    title: '布局：先占角',
    level: 'Beginner',
    summary: '围空最容易在角部，其次是边，最后是中央。',
    steps: [
      {
        text: '角部围空所需棋子最少，边次之，中央最难。因此强力布局从角部开始。',
        rows: EMPTY_9,
        markers: [
          { x: 2, y: 2, color: 'rgba(56,161,105,0.8)' },
          { x: 6, y: 2, color: 'rgba(56,161,105,0.8)' },
          { x: 2, y: 6, color: 'rgba(56,161,105,0.8)' },
          { x: 6, y: 6, color: 'rgba(56,161,105,0.8)' },
          { x: 4, y: 4, text: '✕', color: 'rgba(229,62,62,0.7)' },
        ],
      },
      {
        text: '棋盘为空。黑先落布局第一手：选择最有效率的点。',
        rows: EMPTY_9,
        answers: [
          { x: 2, y: 2 },
          { x: 6, y: 2 },
          { x: 2, y: 6 },
          { x: 6, y: 6 },
        ],
        successText: '正确——角部选点。围空效率高，两侧都有好选择。',
        hint: '走向角部星位，而不是中央或边上。',
      },
    ],
  },
];
