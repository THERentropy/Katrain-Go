import { describe, expect, it } from 'vitest';
import { translateChineseText } from '../src/utils/chineseLocalization';

describe('Chinese localization', () => {
  it('translates common app actions and preserves dynamic shortcuts', () => {
    expect(translateChineseText('New Game', 'zh')).toBe('新建对局');
    expect(translateChineseText('Save SGF, keyboard shortcut Ctrl+S', 'zh')).toBe('保存 SGF，键盘快捷键 Ctrl+S');
    expect(translateChineseText('Open analysis options', 'zh')).toBe('打开分析选项');
    expect(translateChineseText('Default Board Size', 'zh')).toBe('默认棋盘大小');
    expect(translateChineseText('Touch Haptics', 'zh')).toBe('触控震动');
  });

  it('translates dynamic game state text', () => {
    expect(translateChineseText('Black to play', 'zh')).toBe('黑棋行棋');
    expect(translateChineseText('Move 42', 'zh')).toBe('第 42 手');
    expect(translateChineseText('Analyzed 3/12', 'zh')).toBe('已分析 3/12');
    expect(translateChineseText('Board theme: Hikaru. Tap for Kaya.', 'zh')).toBe('棋盘主题：Hikaru。点击切换到 Kaya。');
    expect(translateChineseText('Engine status: KataGo ready', 'zh')).toBe('引擎状态：KataGo 就绪');
    expect(translateChineseText('Set live analysis to 100 visits', 'zh')).toBe('将实时分析设为 100 次访问');
    expect(translateChineseText('Show all 23 mistakes', 'zh')).toBe('显示全部 23 个失误');
  });

  it('translates settings, model picker, and select option text', () => {
    expect(translateChineseText('KataGo Model', 'zh')).toBe('KataGo 模型');
    expect(translateChineseText('Bundled b18', 'zh')).toBe('内置 b18');
    expect(translateChineseText('More model settings', 'zh')).toBe('更多模型设置');
    expect(translateChineseText('Chinese', 'zh')).toBe('中国规则');
    expect(translateChineseText('UI Density', 'zh')).toBe('界面密度');
    expect(translateChineseText('Search commands', 'zh')).toBe('搜索命令');
    expect(translateChineseText('Close live depth selector', 'zh')).toBe('关闭实时深度选择器');
  });

  it('can emit traditional Chinese for the traditional locale', () => {
    expect(translateChineseText('Command Palette', 'zh-TW')).toBe('命令面板');
    expect(translateChineseText('Save Copy to Library', 'zh-TW')).toBe('保存副本到棋譜庫');
  });

  it('leaves unknown or already localized text unchanged', () => {
    expect(translateChineseText('Lee Sedol', 'zh')).toBe('Lee Sedol');
    expect(translateChineseText('简体中文', 'zh')).toBe('简体中文');
  });
});
