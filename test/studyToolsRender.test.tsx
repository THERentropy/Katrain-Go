import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ScoreQuizModal } from '../src/components/ScoreQuizModal';
import { TournamentModal } from '../src/components/TournamentModal';
import { ProGamesModal } from '../src/components/ProGamesModal';
import { LessonsModal } from '../src/components/LessonsModal';
import { VideoBoardModal } from '../src/components/VideoBoardModal';
import { StaticBoard } from '../src/components/StaticBoard';
import { boardFromRows } from '../src/data/lessons';

const noop = () => {};

describe('study tool components render without crashing', () => {
  it('StaticBoard renders an SVG goban', () => {
    const html = renderToString(<StaticBoard board={boardFromRows(['x.o', '...', 'o.x'])} />);
    expect(html).toContain('<svg');
    expect(html).toContain('sb-black');
  });

  it('ScoreQuizModal renders the prompt and board', () => {
    const html = renderToString(<ScoreQuizModal onClose={noop} />);
    expect(html).toContain('形势判断测验');
    expect(html).toContain('哪方领先');
    expect(html).toContain('<svg');
  });

  it('TournamentModal renders the ladder setup', () => {
    const html = renderToString(<TournamentModal onClose={noop} onPlayGame={noop} onPlayGauntletGame={noop} />);
    expect(html).toContain('段位天梯');
    expect(html).toContain('擂台挑战');
    expect(html).toContain('开始天梯赛');
  });

  it('ProGamesModal parses and lists the bundled pro games', () => {
    const html = renderToString(<ProGamesModal onClose={noop} onLoadGame={noop} />);
    // Player names parsed from the bundled SGF headers.
    expect(html).toContain('Lee Sedol');
    expect(html).toContain('按棋手');
    // Final-position preview board replayed from real SGF moves.
    expect(html).toContain('<svg');
  });

  it('LessonsModal lists the lessons', () => {
    const html = renderToString(<LessonsModal onClose={noop} />);
    expect(html).toContain('吃掉一颗棋子');
    expect(html).toContain('两眼活棋');
  });

  it('VideoBoardModal renders the import UI', () => {
    const html = renderToString(<VideoBoardModal onClose={noop} onImportSgf={noop} />);
    expect(html).toContain('视频转 SGF');
    expect(html).toContain('处理视频');
  });
});
