import type { GameSettings } from '../types';

export interface BotPersonaTraits {
  reading: number; // 0-100
  fighting: number;
  territory: number;
  risk: number;
}

export interface BotPersona {
  id: string;
  name: string;
  strategy: GameSettings['aiStrategy'];
  styleTags: string[];
  blurb: string;
  traits: BotPersonaTraits;
  rankKyu: number; // KaTrain kyu scale: positive = kyu, <=0 = dan (0 => 1d, -1 => 2d ...)
  overrides?: Partial<GameSettings>;
}

// Named characters over the existing engine strategies. Only the 'rank' strategy
// has real kyu calibration; ranks on other personas are hand-tuned approximations,
// and the trait bars are descriptive rather than measured.
export const BOT_PERSONAS: BotPersona[] = [
  {
    id: 'pebble',
    name: 'Pebble',
    strategy: 'rank',
    styleTags: ['温和', '均衡'],
    blurb: '耐心的初学者。行棋朴实简单，很少主动挑起战斗。',
    traits: { reading: 20, fighting: 20, territory: 45, risk: 20 },
    rankKyu: 15,
    overrides: { aiRankKyu: 15 },
  },
  {
    id: 'reed',
    name: 'Reed',
    strategy: 'rank',
    styleTags: ['沉稳', '均衡'],
    blurb: '扎实的个位数段位棋手。会惩罚过分手，但很少冒进。',
    traits: { reading: 45, fighting: 40, territory: 55, risk: 35 },
    rankKyu: 7,
    overrides: { aiRankKyu: 7 },
  },
  {
    id: 'onyx',
    name: 'Onyx',
    strategy: 'rank',
    styleTags: ['犀利', '段位'],
    blurb: '段位级全能棋手。算路深，收官干净。',
    traits: { reading: 80, fighting: 70, territory: 70, risk: 45 },
    rankKyu: 0,
    overrides: { aiRankKyu: 0 },
  },
  {
    id: 'tengen',
    name: 'Tengen',
    strategy: 'default',
    styleTags: ['现代', '凌厉'],
    blurb: 'No handicap to its reading — the engine\'s top move, every time.',
    traits: { reading: 100, fighting: 90, territory: 85, risk: 55 },
    rankKyu: -8,
  },
  {
    id: 'anchor',
    name: 'Anchor',
    strategy: 'territory',
    styleTags: ['实地', '务实'],
    blurb: 'Takes cash on the third line and dares you to build a wall you can\'t use.',
    traits: { reading: 60, fighting: 40, territory: 95, risk: 30 },
    rankKyu: -2,
  },
  {
    id: 'cascade',
    name: 'Cascade',
    strategy: 'influence',
    styleTags: ['宇宙流', '模样'],
    blurb: '构筑宏大的模样并邀请你打入——然后发起攻击。',
    traits: { reading: 65, fighting: 70, territory: 40, risk: 70 },
    rankKyu: -2,
  },
  {
    id: 'ember',
    name: 'Ember',
    strategy: 'scoreloss',
    styleTags: ['好战', '奔放'],
    blurb: '热爱乱战。思路有力，但贪心时会送还目数。',
    traits: { reading: 55, fighting: 85, territory: 45, risk: 90 },
    rankKyu: 3,
  },
  {
    id: 'willow',
    name: 'Willow',
    strategy: 'settle',
    styleTags: ['稳健', '厚实'],
    blurb: '先彻底安定每一块棋，再图扩张。很难被攻击。',
    traits: { reading: 60, fighting: 35, territory: 70, risk: 20 },
    rankKyu: -1,
  },
  {
    id: 'magpie',
    name: 'Magpie',
    strategy: 'local',
    styleTags: ['战斗', '专注'],
    blurb: '你下哪里它应哪里。贴身战斗很强，但会忽略全局。',
    traits: { reading: 55, fighting: 80, territory: 45, risk: 60 },
    rankKyu: 2,
  },
  {
    id: 'wanderer',
    name: 'Wanderer',
    strategy: 'tenuki',
    styleTags: ['灵动', '难以捉摸'],
    blurb: 'Rarely finishes a joseki — it\'s already off playing the biggest point elsewhere.',
    traits: { reading: 50, fighting: 55, territory: 55, risk: 75 },
    rankKyu: 3,
  },
];

/**
 * The AI-config patch a persona applies. All persona params live on GameSettings,
 * so this plugs straight into NewGameModal's updateAiConfig -> onStart -> updateSettings.
 */
export function botPersonaAiPatch(persona: BotPersona): Partial<GameSettings> {
  return {
    aiStrategy: persona.strategy,
    aiRankKyu: persona.rankKyu,
    ...persona.overrides,
  };
}

export function findBotPersona(id: string | null | undefined): BotPersona | undefined {
  if (!id) return undefined;
  return BOT_PERSONAS.find((persona) => persona.id === id);
}
