import { describe, expect, it } from 'vitest';
import { familyBindLabel, padFamily, padLabels, shortPadName } from '../src/lib/padFamily';

describe('手柄家族识别', () => {
  it('认出 Xbox / XInput', () => {
    expect(padFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox');
    expect(padFamily('XInput Gamepad')).toBe('xbox');
    expect(padFamily('Microsoft Controller')).toBe('xbox');
  });

  it('认出 Switch / Joy-Con / Pro Controller', () => {
    expect(padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('switch');
    expect(padFamily('Joy-Con (L)')).toBe('switch');
    expect(padFamily('Nintendo Switch Pro Controller')).toBe('switch');
  });

  it('认不出来按通用处理（渲染成 Xbox 布局）', () => {
    expect(padFamily('Gamepad')).toBe('generic');
    expect(padFamily('')).toBe('generic');
  });

  it('Switch 的面键位置和 Xbox 错位', () => {
    expect(padLabels('switch').bottom).toBe('B');
    expect(padLabels('switch').right).toBe('A');
    expect(padLabels('switch').l1).toBe('L');
    expect(padLabels('switch').l2).toBe('ZL');
    expect(padLabels('xbox').bottom).toBe('A');
    expect(padLabels('generic').bottom).toBe('A');
  });
});

describe('播报区按键名跟随家族', () => {
  it('Xbox 下按底部键叫 A，Switch 下叫 B', () => {
    expect(familyBindLabel('btn:0', 'xbox')).toBe('A');
    expect(familyBindLabel('btn:0', 'switch')).toBe('B');
    expect(familyBindLabel('btn:1', 'switch')).toBe('A');
    expect(familyBindLabel('btn:2', 'switch')).toBe('Y');
    expect(familyBindLabel('btn:3', 'switch')).toBe('X');
  });

  it('肩键与 VIEW/MENU 也跟随家族', () => {
    expect(familyBindLabel('btn:4', 'switch')).toBe('L');
    expect(familyBindLabel('btn:6', 'switch')).toBe('ZL');
    expect(familyBindLabel('btn:4', 'xbox')).toBe('LB');
    expect(familyBindLabel('btn:8', 'switch')).toBe('-');
    expect(familyBindLabel('btn:9', 'xbox')).toBe('MENU');
  });

  it('非面键绑定返回 undefined，交给默认命名', () => {
    expect(familyBindLabel('btn:12', 'xbox')).toBeUndefined();
    expect(familyBindLabel('axis:2:-', 'switch')).toBeUndefined();
    expect(familyBindLabel('key:KeyA', 'xbox')).toBeUndefined();
  });
});

describe('手柄名裁剪', () => {
  it('去掉 Vendor/STANDARD GAMEPAD 尾巴', () => {
    expect(shortPadName('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe(
      'Xbox Wireless Controller',
    );
  });

  it('过长时截断加省略号', () => {
    const name = shortPadName('A'.repeat(40));
    expect(name.length).toBe(27);
    expect(name.endsWith('…')).toBe(true);
  });

  it('空名给兜底文案', () => {
    expect(shortPadName('')).toBe('未连接手柄');
  });
});
