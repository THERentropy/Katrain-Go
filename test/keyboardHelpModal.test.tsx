import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { KeyboardHelpModal } from '../src/components/KeyboardHelpModal';

describe('KeyboardHelpModal', () => {
  it('includes gamepad controls alongside keyboard shortcuts', () => {
    const html = renderToStaticMarkup(<KeyboardHelpModal onClose={() => undefined} />);

    expect(html).toContain('data-keyboard-help-gamepad="true"');
    expect(html).toContain('手柄');
    expect(html).toContain('方向键 / 左摇杆');
    expect(html).toContain('右摇杆');
    expect(html).toContain('后退/前进 10 手');
    expect(html).toContain('Select / Start');
  });

  it('documents board and move-tree wheel navigation', () => {
    const html = renderToStaticMarkup(<KeyboardHelpModal onClose={() => undefined} />);

    expect(html).toContain('data-keyboard-help-pointer="true"');
    expect(html).toContain('触摸 / 触控板 / 鼠标');
    expect(html).toContain('双指捏合');
    expect(html).toContain('在触摸屏上缩放棋盘');
    expect(html).toContain('在棋盘或着手树上切换上/下一手');
    expect(html).toContain('Shift + 滚轮');
    expect(html).toContain('在棋盘或着手树上切换上/下一个失误');
  });
});
