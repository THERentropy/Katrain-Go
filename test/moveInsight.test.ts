import { describe, expect, it } from 'vitest';
import { getMoveInsight, getMoveInsightCoach } from '../src/utils/moveInsight';
import type { BoardState, Move } from '../src/types';

const blackMove = (x: number, y: number): Move => ({ x, y, player: 'black' });
const whiteMove = (x: number, y: number): Move => ({ x, y, player: 'white' });
const emptyBoard = (size: number): BoardState => Array.from({ length: size }, () => Array.from({ length: size }, () => null));

describe('move insights', () => {
  it('names standard corner points on a 19x19 board', () => {
    expect(getMoveInsight(blackMove(3, 15), 19)).toMatchObject({
      label: '四四星位',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?44Point',
    });
    expect(getMoveInsight(blackMove(2, 16), 19)).toMatchObject({
      label: '三三角部点',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?33Point',
    });
    expect(getMoveInsight(blackMove(3, 16), 19)).toMatchObject({
      label: '三四角部点',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?34Point',
    });
  });

  it('distinguishes center and side star points', () => {
    expect(getMoveInsight(blackMove(9, 9), 19)).toMatchObject({
      label: '天元',
      tone: 'center',
      learnMoreUrl: 'https://senseis.xmp.net/?Tengen',
    });
    expect(getMoveInsight(blackMove(3, 9), 19)).toMatchObject({
      label: '边星',
      tone: 'side',
      learnMoreUrl: 'https://senseis.xmp.net/?StarPoint',
    });
  });

  it('describes side lines and pass moves', () => {
    expect(getMoveInsight(blackMove(9, 16), 19)).toMatchObject({
      label: '三线着手',
      tone: 'side',
    });
    expect(getMoveInsight(blackMove(-1, -1), 19)).toMatchObject({
      label: '停一手',
      tone: 'pass',
      learnMoreUrl: 'https://senseis.xmp.net/?Pass',
    });
  });

  it('recognizes clean corner approaches and enclosures from Kaya patterns', () => {
    const lowApproachBoard = emptyBoard(19);
    lowApproachBoard[3]![16] = 'white';

    expect(getMoveInsight(blackMove(14, 2), 19, lowApproachBoard)).toMatchObject({
      label: '低挂',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?34PointLowApproach',
    });

    const highApproachBoard = emptyBoard(19);
    highApproachBoard[3]![15] = 'white';

    expect(getMoveInsight(blackMove(13, 3), 19, highApproachBoard)).toMatchObject({
      label: '高挂',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?44PointHighApproach',
    });

    const lowEnclosureBoard = emptyBoard(19);
    lowEnclosureBoard[3]![16] = 'black';

    expect(getMoveInsight(blackMove(14, 2), 19, lowEnclosureBoard)).toMatchObject({
      label: '低守角',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?3453Enclosure',
    });

    const highEnclosureBoard = emptyBoard(19);
    highEnclosureBoard[3]![15] = 'black';

    expect(getMoveInsight(blackMove(13, 3), 19, highEnclosureBoard)).toMatchObject({
      label: '高守角',
      tone: 'corner',
      learnMoreUrl: 'https://senseis.xmp.net/?4464Enclosure',
    });
  });

  it('prefers tactical capture, atari, and connect labels when parent board context is available', () => {
    const captureBoard = emptyBoard(9);
    captureBoard[0]![1] = 'white';
    captureBoard[0]![2] = 'black';
    captureBoard[1]![1] = 'black';

    expect(getMoveInsight(blackMove(0, 0), 9, captureBoard)).toMatchObject({
      label: '提子',
      tone: 'tactical',
      detail: expect.stringContaining('提掉 1 颗白棋棋子'),
    });

    const atariBoard = emptyBoard(9);
    atariBoard[0]![1] = 'white';
    atariBoard[1]![1] = 'black';

    expect(getMoveInsight(blackMove(0, 0), 9, atariBoard)).toMatchObject({
      label: '打吃',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Atari',
    });

    const selfAtariBoard = emptyBoard(9);
    selfAtariBoard[0]![1] = 'white';
    selfAtariBoard[1]![0] = 'white';
    selfAtariBoard[1]![2] = 'white';

    expect(getMoveInsight(blackMove(1, 1), 9, selfAtariBoard)).toMatchObject({
      label: '自打吃',
      tone: 'tactical',
      detail: expect.stringContaining('只剩一口气'),
    });

    const suicideBoard = emptyBoard(9);
    suicideBoard[0]![1] = 'white';
    suicideBoard[1]![0] = 'white';
    suicideBoard[1]![2] = 'white';
    suicideBoard[2]![1] = 'white';

    expect(getMoveInsight(blackMove(1, 1), 9, suicideBoard)).toMatchObject({
      label: '自杀手',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Suicide',
    });

    const emptyTriangleBoard = emptyBoard(9);
    emptyTriangleBoard[0]![1] = 'black';
    emptyTriangleBoard[1]![0] = 'black';

    expect(getMoveInsight(blackMove(1, 1), 9, emptyTriangleBoard)).toMatchObject({
      label: '空三角',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?EmptyTriangle',
    });

    const bambooJointBoard = emptyBoard(9);
    bambooJointBoard[0]![0] = 'black';
    bambooJointBoard[0]![1] = 'black';
    bambooJointBoard[2]![0] = 'black';

    expect(getMoveInsight(blackMove(1, 2), 9, bambooJointBoard)).toMatchObject({
      label: '双',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?BambooJoint',
    });

    const tigersMouthBoard = emptyBoard(9);
    tigersMouthBoard[1]![0] = 'black';
    tigersMouthBoard[2]![1] = 'black';

    expect(getMoveInsight(blackMove(2, 1), 9, tigersMouthBoard)).toMatchObject({
      label: '虎口',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?TigersMouth',
    });

    const cutBoard = emptyBoard(9);
    cutBoard[3]![4] = 'white';
    cutBoard[4]![3] = 'white';
    cutBoard[4]![4] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, cutBoard)).toMatchObject({
      label: '剪切',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Cut',
    });

    const haneBoard = emptyBoard(9);
    haneBoard[3]![4] = 'white';
    haneBoard[4]![4] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, haneBoard)).toMatchObject({
      label: '扳',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Hane',
    });

    const wedgeBoard = emptyBoard(9);
    wedgeBoard[3]![3] = 'white';
    wedgeBoard[3]![5] = 'white';

    expect(getMoveInsight(blackMove(4, 3), 9, wedgeBoard)).toMatchObject({
      label: '尖冲',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Wedge',
    });

    const shoulderHitBoard = emptyBoard(9);
    shoulderHitBoard[4]![4] = 'white';

    expect(getMoveInsight(blackMove(3, 3), 9, shoulderHitBoard)).toMatchObject({
      label: '肩冲',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?ShoulderHit',
    });

    const attachmentBoard = emptyBoard(9);
    attachmentBoard[3]![4] = 'white';

    expect(getMoveInsight(blackMove(3, 3), 9, attachmentBoard)).toMatchObject({
      label: '靠',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Attachment',
    });

    const diagonalBoard = emptyBoard(9);
    diagonalBoard[4]![4] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, diagonalBoard)).toMatchObject({
      label: '尖',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Kosumi',
    });

    const onePointJumpBoard = emptyBoard(9);
    onePointJumpBoard[3]![5] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, onePointJumpBoard)).toMatchObject({
      label: '单关',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?OnePointJump',
    });

    const twoPointJumpBoard = emptyBoard(9);
    twoPointJumpBoard[3]![6] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, twoPointJumpBoard)).toMatchObject({
      label: '二间跳',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?TwoPointJump',
    });

    const smallKnightBoard = emptyBoard(9);
    smallKnightBoard[4]![5] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, smallKnightBoard)).toMatchObject({
      label: '小飞',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Keima',
    });

    const largeKnightBoard = emptyBoard(9);
    largeKnightBoard[4]![6] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, largeKnightBoard)).toMatchObject({
      label: '大飞',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?LargeKnightsMove',
    });

    const diagonalJumpBoard = emptyBoard(9);
    diagonalJumpBoard[5]![5] = 'black';

    expect(getMoveInsight(blackMove(3, 3), 9, diagonalJumpBoard)).toMatchObject({
      label: '象步',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?DiagonalJump',
    });

    const connectBoard = emptyBoard(9);
    connectBoard[1]![0] = 'white';
    connectBoard[1]![2] = 'white';

    expect(getMoveInsight(whiteMove(1, 1), 9, connectBoard)).toMatchObject({
      label: '连接',
      tone: 'tactical',
    });

    const fillBoard = emptyBoard(9);
    fillBoard[0]![1] = 'black';
    fillBoard[1]![0] = 'black';
    fillBoard[1]![2] = 'black';
    fillBoard[2]![1] = 'black';

    expect(getMoveInsight(blackMove(1, 1), 9, fillBoard)).toMatchObject({
      label: '填子',
      tone: 'tactical',
      detail: expect.stringContaining('完全包围'),
    });
  });

  it('returns null for root or out-of-board moves', () => {
    expect(getMoveInsight(null, 19)).toBeNull();
    expect(getMoveInsight(blackMove(19, 3), 19)).toBeNull();
  });

  it('adds beginner and pro coach cues for common shapes', () => {
    const starPoint = getMoveInsight(blackMove(3, 15), 19);
    const sideMove = getMoveInsight(blackMove(9, 16), 19);
    const pass = getMoveInsight(blackMove(-1, -1), 19);

    expect(starPoint && getMoveInsightCoach(starPoint)).toMatchObject({
      beginner: expect.stringContaining('发展迅速'),
      checks: expect.arrayContaining(['挂角方向']),
    });
    expect(sideMove && getMoveInsightCoach(sideMove)).toMatchObject({
      beginner: expect.stringContaining('实地'),
      checks: expect.arrayContaining(['展开']),
    });
    expect(pass && getMoveInsightCoach(pass)).toMatchObject({
      pro: expect.stringContaining('劫材'),
      checks: expect.arrayContaining(['死活如何？']),
    });
  });

  it('adds beginner and pro coach cues for tactical labels', () => {
    expect(getMoveInsightCoach({ label: '打吃', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('一口气'),
      checks: expect.arrayContaining(['逃路']),
    });
    expect(getMoveInsightCoach({ label: '提子', detail: '', tone: 'tactical' })).toMatchObject({
      pro: expect.stringContaining('倒扑'),
      checks: expect.arrayContaining(['劫']),
    });
    expect(getMoveInsightCoach({ label: '自打吃', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('下一手可能被提'),
      checks: expect.arrayContaining(['征子']),
    });
    expect(getMoveInsightCoach({ label: '自杀手', detail: '', tone: 'tactical' })).toMatchObject({
      pro: expect.stringContaining('规则集'),
      checks: expect.arrayContaining(['合法性']),
    });
    expect(getMoveInsightCoach({ label: '空三角', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('缓慢而笨重'),
      checks: expect.arrayContaining(['效率']),
    });
    expect(getMoveInsightCoach({ label: '双', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('连接轻灵'),
      checks: expect.arrayContaining(['抗断性']),
    });
    expect(getMoveInsightCoach({ label: '虎口', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('断点'),
      checks: expect.arrayContaining(['觑']),
    });
    expect(getMoveInsightCoach({ label: '剪切', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('分裂'),
      checks: expect.arrayContaining(['征子']),
    });
    expect(getMoveInsightCoach({ label: '扳', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('拐弯'),
      checks: expect.arrayContaining(['反扳']),
    });
    expect(getMoveInsightCoach({ label: '尖冲', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('挤入'),
      checks: expect.arrayContaining(['反切断']),
    });
    expect(getMoveInsightCoach({ label: '肩冲', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('压住'),
      checks: expect.arrayContaining(['方向']),
    });
    expect(getMoveInsightCoach({ label: '靠', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('接触'),
      checks: expect.arrayContaining(['扭断']),
    });
    expect(getMoveInsightCoach({ label: '尖', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('连接轻灵'),
      checks: expect.arrayContaining(['效率']),
    });
    expect(getMoveInsightCoach({ label: '单关', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('快速展开'),
      checks: expect.arrayContaining(['觑']),
    });
    expect(getMoveInsightCoach({ label: '二间跳', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('更快'),
      checks: expect.arrayContaining(['打入']),
    });
    expect(getMoveInsightCoach({ label: '小飞', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('灵活'),
      checks: expect.arrayContaining(['靠']),
    });
    expect(getMoveInsightCoach({ label: '大飞', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('更宽'),
      checks: expect.arrayContaining(['支援']),
    });
    expect(getMoveInsightCoach({ label: '象步', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('连接棋子'),
      checks: expect.arrayContaining(['逼迫点']),
    });
    expect(getMoveInsightCoach({ label: '低挂', detail: '', tone: 'corner' })).toMatchObject({
      beginner: expect.stringContaining('稳固根基'),
      checks: expect.arrayContaining(['夹']),
    });
    expect(getMoveInsightCoach({ label: '高挂', detail: '', tone: 'corner' })).toMatchObject({
      beginner: expect.stringContaining('外势与压迫'),
      checks: expect.arrayContaining(['目标']),
    });
    expect(getMoveInsightCoach({ label: '低守角', detail: '', tone: 'corner' })).toMatchObject({
      beginner: expect.stringContaining('稳固角地'),
      checks: expect.arrayContaining(['角地稳固']),
    });
    expect(getMoveInsightCoach({ label: '高守角', detail: '', tone: 'corner' })).toMatchObject({
      beginner: expect.stringContaining('更宽的角部'),
      checks: expect.arrayContaining(['打入余味']),
    });
    expect(getMoveInsightCoach({ label: '连接', detail: '', tone: 'tactical' })).toMatchObject({
      beginner: expect.stringContaining('更难被切断'),
      checks: expect.arrayContaining(['棋形']),
    });
    expect(getMoveInsightCoach({ label: '填子', detail: '', tone: 'tactical' })).toMatchObject({
      pro: expect.stringContaining('双活'),
      checks: expect.arrayContaining(['眼形']),
    });
  });
});
