import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PasteSgfModal } from '../src/components/PasteSgfModal';
import { getDirectGameImportText, getPasteSgfInputInfo } from '../src/utils/pasteSgfInput';

describe('PasteSgfModal', () => {
  it('explains supported SGF and OGS inputs in the empty state', () => {
    const html = renderToStaticMarkup(
      <PasteSgfModal
        onClose={() => undefined}
        onSubmit={async () => 'loaded'}
        onOpenPhotoBoard={() => undefined}
      />,
    );

    expect(html).toContain('SGF 文本或 OGS 对局地址');
    expect(html).toContain('data-paste-sgf-input-kind="empty"');
    expect(html).toContain('粘贴原始 SGF 文本或 Online-Go 对局 URL');
    expect(html).toContain('aria-label="打开粘贴的 SGF 或 OGS 地址"');
    expect(html).toContain('https://online-go.com/game/12345');
    expect(html).toContain('data-paste-sgf-photo-board="true"');
    expect(html).toContain('拍照识别棋盘');
    expect(html).toContain('使用棋盘截图或相机照片');
  });

  it('detects OGS game links and shows the exact game being downloaded', () => {
    const info = getPasteSgfInputInfo('https://online-go.com/game/81344851');

    expect(info.kind).toBe('ogs');
    expect(info.gameId).toBe('81344851');
    expect(info.helper).toContain('Detected OGS game 81344851');
    expect(info.submitStatus).toBe('Downloading OGS game 81344851...');
    expect(info.errorStatus).toContain('game is public');
  });

  it('detects OGS game links inside pasted text without misclassifying SGF comments', () => {
    const textInfo = getPasteSgfInputInfo('Review this game: https://online-go.com/game/81344851');
    expect(textInfo.kind).toBe('ogs');
    expect(textInfo.gameId).toBe('81344851');

    const sgfInfo = getPasteSgfInputInfo('(;GM[1]C[https://online-go.com/game/81344851])');
    expect(sgfInfo.kind).toBe('sgf');
    expect(sgfInfo.helper).toContain('Detected SGF content');
  });

  it('separates direct SGF from unsupported URLs', () => {
    expect(getPasteSgfInputInfo('(;GM[1]FF[4])').kind).toBe('sgf');

    const urlInfo = getPasteSgfInputInfo('https://example.com/game/123');
    expect(urlInfo.kind).toBe('url');
    expect(urlInfo.helper).toContain('Only Online-Go game links are downloaded');
    expect(urlInfo.errorStatus).toContain('Paste raw SGF text');
  });

  it('normalizes direct paste and drop imports without accepting unrelated text', () => {
    expect(getDirectGameImportText(' (;GM[1]FF[4]) ')).toBe('(;GM[1]FF[4])');
    expect(getDirectGameImportText('Review this game: https://online-go.com/game/81344851')).toBe(
      'Review this game: https://online-go.com/game/81344851'
    );
    expect(getDirectGameImportText('https://example.com/?next=https://online-go.com/game/81344851')).toBeNull();
    expect(getDirectGameImportText('https://example.com/game/123')).toBeNull();
    expect(getDirectGameImportText('')).toBeNull();
    expect(getDirectGameImportText(null)).toBeNull();
  });
});
