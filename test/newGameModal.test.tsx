import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NewGameModal, type AiConfigValues, type GameInfoValues, type TimerConfigValues } from '../src/components/NewGameModal';
import { useGameStore } from '../src/store/gameStore';
import type { GameSettings, Player } from '../src/types';

const settings = useGameStore.getState().settings;

const defaultInfo: GameInfoValues = {
  blackName: '',
  whiteName: '',
  blackRank: '',
  whiteRank: '',
  event: '',
  date: '',
  place: '',
  gameName: '',
};

function aiConfig(args: {
  opponent?: 'none' | Player;
  strategy?: GameSettings['aiStrategy'];
} = {}): AiConfigValues {
  return {
    opponent: args.opponent ?? 'none',
    aiStrategy: args.strategy ?? settings.aiStrategy,
    aiRankKyu: settings.aiRankKyu,
    aiScoreLossStrength: settings.aiScoreLossStrength,
    aiPolicyOpeningMoves: settings.aiPolicyOpeningMoves,
    aiWeightedPickOverride: settings.aiWeightedPickOverride,
    aiWeightedWeakenFac: settings.aiWeightedWeakenFac,
    aiWeightedLowerBound: settings.aiWeightedLowerBound,
    aiPickPickOverride: settings.aiPickPickOverride,
    aiPickPickN: settings.aiPickPickN,
    aiPickPickFrac: settings.aiPickPickFrac,
    aiLocalPickOverride: settings.aiLocalPickOverride,
    aiLocalStddev: settings.aiLocalStddev,
    aiLocalPickN: settings.aiLocalPickN,
    aiLocalPickFrac: settings.aiLocalPickFrac,
    aiLocalEndgame: settings.aiLocalEndgame,
    aiTenukiPickOverride: settings.aiTenukiPickOverride,
    aiTenukiStddev: settings.aiTenukiStddev,
    aiTenukiPickN: settings.aiTenukiPickN,
    aiTenukiPickFrac: settings.aiTenukiPickFrac,
    aiTenukiEndgame: settings.aiTenukiEndgame,
    aiInfluencePickOverride: settings.aiInfluencePickOverride,
    aiInfluencePickN: settings.aiInfluencePickN,
    aiInfluencePickFrac: settings.aiInfluencePickFrac,
    aiInfluenceThreshold: settings.aiInfluenceThreshold,
    aiInfluenceLineWeight: settings.aiInfluenceLineWeight,
    aiInfluenceEndgame: settings.aiInfluenceEndgame,
    aiTerritoryPickOverride: settings.aiTerritoryPickOverride,
    aiTerritoryPickN: settings.aiTerritoryPickN,
    aiTerritoryPickFrac: settings.aiTerritoryPickFrac,
    aiTerritoryThreshold: settings.aiTerritoryThreshold,
    aiTerritoryLineWeight: settings.aiTerritoryLineWeight,
    aiTerritoryEndgame: settings.aiTerritoryEndgame,
    aiJigoTargetScore: settings.aiJigoTargetScore,
    aiOwnershipMaxPointsLost: settings.aiOwnershipMaxPointsLost,
    aiOwnershipSettledWeight: settings.aiOwnershipSettledWeight,
    aiOwnershipOpponentFac: settings.aiOwnershipOpponentFac,
    aiOwnershipMinVisits: settings.aiOwnershipMinVisits,
    aiOwnershipAttachPenalty: settings.aiOwnershipAttachPenalty,
    aiOwnershipTenukiPenalty: settings.aiOwnershipTenukiPenalty,
  };
}

function renderModal(args: {
  ai?: AiConfigValues;
  timer?: TimerConfigValues;
} = {}): string {
  return renderToStaticMarkup(
    <NewGameModal
      onClose={() => undefined}
      onStart={() => undefined}
      defaultKomi={6.5}
      defaultRules="japanese"
      defaultBoardSize={19}
      defaultHandicap={0}
      defaultInfo={defaultInfo}
      defaultAiConfig={args.ai ?? aiConfig()}
      defaultTimerConfig={args.timer ?? { mode: 'none', mainTimeMinutes: 0, byoLengthSeconds: 30, byoPeriods: 5 }}
    />
  );
}

function expectLabelPair(html: string, id: string, label: string): void {
  expect(html).toContain(`for="${id}"`);
  expect(html).toContain(`id="${id}"`);
  expect(html).toContain(`>${label}</label>`);
}

describe('NewGameModal', () => {
  it('binds labels to the core game setup controls', () => {
    const html = renderModal({
      timer: { mode: 'byo-yomi', mainTimeMinutes: 5, byoLengthSeconds: 30, byoPeriods: 5 },
    });

    [
      ['new-game-black-name', '黑棋'],
      ['new-game-white-name', '白棋'],
      ['new-game-black-rank', '黑方段级位'],
      ['new-game-white-rank', '白方段级位'],
      ['new-game-event', '赛事'],
      ['new-game-date', '日期'],
      ['new-game-place', '地点'],
      ['new-game-name', '对局名称'],
      ['new-game-board-size', '棋盘大小'],
      ['new-game-rules', '规则'],
      ['new-game-komi', '贴目'],
      ['new-game-handicap', '让子数'],
      ['new-game-time-system', '计时方式'],
      ['new-game-main-time', '主时间（分钟）'],
      ['new-game-byo-yomi', '读秒（秒）'],
      ['new-game-byo-periods', '次数'],
      ['new-game-opponent', '对手'],
    ].forEach(([id, label]) => expectLabelPair(html, id!, label!));
  });

  it('binds labels for AI opponent setup controls', () => {
    const rankHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'rank' }) });
    expectLabelPair(rankHtml, 'new-game-human-name', '你的名字（黑棋）');
    expectLabelPair(rankHtml, 'new-game-ai-name', 'AI 名字（白棋）');
    expectLabelPair(rankHtml, 'new-game-human-rank', '你的段级位（可选）');
    expectLabelPair(rankHtml, 'new-game-ai-strategy', '策略');
    expectLabelPair(rankHtml, 'new-game-ai-rank-target', '强度（目标段级位）');

    const scoreLossHtml = renderModal({ ai: aiConfig({ opponent: 'black', strategy: 'scoreloss' }) });
    expectLabelPair(scoreLossHtml, 'new-game-ai-scoreloss-strength', '强度（c）');

    const jigoHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'jigo' }) });
    expectLabelPair(jigoHtml, 'new-game-ai-target-score', '目标目差');
  });

  it('binds labels for advanced AI strategy controls', () => {
    const simpleHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'simple' }) });
    [
      ['new-game-ai-ownership-max-points-lost', '最大损失目数'],
      ['new-game-ai-ownership-settled-weight', '稳定权重'],
      ['new-game-ai-ownership-opponent-factor', '对手系数'],
      ['new-game-ai-ownership-min-visits', '最小访问数'],
      ['new-game-ai-ownership-attach-penalty', '贴靠惩罚'],
      ['new-game-ai-ownership-tenuki-penalty', '脱先惩罚'],
    ].forEach(([id, label]) => expectLabelPair(simpleHtml, id!, label!));

    const policyHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'policy' }) });
    expectLabelPair(policyHtml, 'new-game-ai-policy-opening-moves', '开局手数');

    const weightedHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'weighted' }) });
    [
      ['new-game-ai-weighted-override', '覆盖值'],
      ['new-game-ai-weighted-weaken', '降低棋力'],
      ['new-game-ai-weighted-lower', '下限'],
    ].forEach(([id, label]) => expectLabelPair(weightedHtml, id!, label!));

    const pickHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'pick' }) });
    [
      ['new-game-ai-pick-override', '覆盖值'],
      ['new-game-ai-pick-n', '选择数量'],
      ['new-game-ai-pick-frac', '选择比例'],
    ].forEach(([id, label]) => expectLabelPair(pickHtml, id!, label!));

    const localHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'local' }) });
    [
      ['new-game-ai-local-override', '覆盖值'],
      ['new-game-ai-local-stddev', '标准差'],
      ['new-game-ai-local-endgame', '官子'],
      ['new-game-ai-local-pick-n', '选择数量'],
      ['new-game-ai-local-pick-frac', '选择比例'],
    ].forEach(([id, label]) => expectLabelPair(localHtml, id!, label!));

    const tenukiHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'tenuki' }) });
    [
      ['new-game-ai-tenuki-override', '覆盖值'],
      ['new-game-ai-tenuki-stddev', '标准差'],
      ['new-game-ai-tenuki-endgame', '官子'],
      ['new-game-ai-tenuki-pick-n', '选择数量'],
      ['new-game-ai-tenuki-pick-frac', '选择比例'],
    ].forEach(([id, label]) => expectLabelPair(tenukiHtml, id!, label!));

    const influenceHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'influence' }) });
    [
      ['new-game-ai-edge-override', '覆盖值'],
      ['new-game-ai-edge-threshold', '阈值'],
      ['new-game-ai-edge-line-weight', '线权重'],
      ['new-game-ai-edge-pick-n', '选择数量'],
      ['new-game-ai-edge-pick-frac', '选择比例'],
      ['new-game-ai-edge-endgame', '官子'],
    ].forEach(([id, label]) => expectLabelPair(influenceHtml, id!, label!));

    const territoryHtml = renderModal({ ai: aiConfig({ opponent: 'white', strategy: 'territory' }) });
    expectLabelPair(territoryHtml, 'new-game-ai-edge-threshold', '阈值');
  });
});
