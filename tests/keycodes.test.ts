import { describe, expect, it } from 'vitest';
import { codeToVk, isExtendedCode, keyLabel, vkToCode } from '../src/lib/keycodes';

describe('键位与虚拟键码互转', () => {
  it('字母、数字、功能键往返一致', () => {
    for (const code of ['KeyA', 'KeyW', 'KeyZ', 'Digit0', 'Digit5', 'F1', 'F12']) {
      const vk = codeToVk(code)!;
      expect(vkToCode(vk, isExtendedCode(code))).toBe(code);
    }
  });

  it('方向键必须带 extended 标记才能和数字小键盘区分', () => {
    expect(vkToCode(0x25, true)).toBe('ArrowLeft');
    expect(vkToCode(0x25, false)).toBe('Numpad4');
    expect(vkToCode(0x26, true)).toBe('ArrowUp');
    expect(vkToCode(0x26, false)).toBe('Numpad8');
    expect(vkToCode(0x28, true)).toBe('ArrowDown');
    expect(vkToCode(0x28, false)).toBe('Numpad2');
  });

  it('回车区分主键盘和小键盘', () => {
    expect(vkToCode(0x0d, false)).toBe('Enter');
    expect(vkToCode(0x0d, true)).toBe('NumpadEnter');
  });

  it('左右 Shift / Ctrl 不混淆', () => {
    expect(vkToCode(codeToVk('ShiftLeft')!, false)).toBe('ShiftLeft');
    expect(vkToCode(codeToVk('ShiftRight')!, false)).toBe('ShiftRight');
    expect(vkToCode(codeToVk('ControlLeft')!, false)).toBe('ControlLeft');
  });

  it('2KOL 预设在用的键都有中文标签', () => {
    for (const code of ['ArrowUp', 'ArrowLeft', 'KeyS', 'KeyD', 'KeyW', 'KeyA', 'ShiftLeft', 'Space', 'Numpad5', 'BracketLeft']) {
      expect(keyLabel(code)).not.toBe('');
      expect(keyLabel(code)).not.toBe(code);
    }
  });

  it('未知 VK 返回 undefined 而不是抛异常', () => {
    expect(vkToCode(0xff)).toBeUndefined();
  });
});
