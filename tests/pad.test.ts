import { describe, expect, it } from 'vitest';
import { EMPTY_PAD, PAD_INPUTS, bindActive, describeBind, isButtonPressed, makePadBindId, padChanged, parseBindId, readPad, type PadSnapshot } from '../src/lib/pad';

const pad = (partial: Partial<PadSnapshot>): PadSnapshot => ({ ...EMPTY_PAD, connected: true, ...partial });

describe('手柄绑定解析', () => {
  it('解析按钮 / 摇杆 / 键盘三类 id', () => {
    expect(parseBindId('btn:0')).toEqual({ type: 'button', index: 0 });
    expect(parseBindId('btn:15')).toEqual({ type: 'button', index: 15 });
    expect(parseBindId('axis:0:-')).toEqual({ type: 'axis', index: 0, direction: 'negative' });
    expect(parseBindId('axis:3:+')).toEqual({ type: 'axis', index: 3, direction: 'positive' });
    expect(parseBindId('key:KeyW')).toEqual({ type: 'key', code: 'KeyW' });
  });

  it('非法 id 一律返回 null', () => {
    for (const bad of ['btn:-1', 'btn:abc', 'axis:9:-', 'axis:0:x', 'key:', '', 'nonsense']) {
      expect(parseBindId(bad)).toBeNull();
    }
  });

  it('makePadBindId 与解析互为逆运算', () => {
    expect(makePadBindId('btn', 5)).toBe('btn:5');
    expect(makePadBindId('axis', 2, 'positive')).toBe('axis:2:+');
    expect(parseBindId(makePadBindId('axis', 2, 'negative'))).toMatchObject({ index: 2, direction: 'negative' });
  });
});

describe('手柄输入判定', () => {
  it('按钮按下按阈值判定，扳机是模拟量', () => {
    const state = pad({ buttons: [0.9, 0, 0, 0, 0, 0, 0.2, 0.6] });
    expect(isButtonPressed(state, 0)).toBe(true);
    expect(isButtonPressed(state, 1)).toBe(false);
    expect(isButtonPressed(state, 6)).toBe(false); // 0.2 < 0.35
    expect(isButtonPressed(state, 7)).toBe(true); // 0.6 > 0.35
    expect(isButtonPressed(state, 99)).toBe(false); // 越界不炸
  });

  it('摇杆在死区内不触发，超过死区按方向触发', () => {
    const state = pad({ axes: [-0.1, 0.3, 0.9, -0.8] });
    expect(bindActive('axis:0:-', state, 0.18)).toBe(false);
    expect(bindActive('axis:1:+', state, 0.18)).toBe(true);
    expect(bindActive('axis:1:+', state, 0.4)).toBe(false);
    expect(bindActive('axis:2:+', state, 0.18)).toBe(true);
    expect(bindActive('axis:3:-', state, 0.18)).toBe(true);
  });

  it('未连接手柄时任何输入都不亮', () => {
    expect(bindActive('btn:0', EMPTY_PAD, 0.18)).toBe(false);
    expect(bindActive('axis:0:+', EMPTY_PAD, 0.18)).toBe(false);
  });

  it('未知 id 不会误触发', () => {
    expect(bindActive('key:KeyW', pad({ buttons: [1] }), 0.18)).toBe(false);
  });
});

describe('手柄快照', () => {
  it('空对象返回未连接状态', () => {
    expect(readPad(null)).toBe(EMPTY_PAD);
    expect(readPad(undefined).connected).toBe(false);
  });

  it('缺失的轴补 0，buttons 支持 pressed 回退', () => {
    const fake = {
      connected: true,
      id: 'Xbox Controller',
      mapping: 'standard',
      buttons: [{ pressed: true, value: 0 }, { pressed: false, value: 0 }],
      axes: [0.1],
    } as unknown as Gamepad;
    const snapshot = readPad(fake);
    expect(snapshot.connected).toBe(true);
    expect(snapshot.buttons[0]).toBe(1); // value 为 0 时回退到 pressed
    expect(snapshot.axes).toEqual([0.1, 0, 0, 0]);
    expect(snapshot.mapping).toBe('standard');
  });

  it('只有明显变化才算变化（减少无效重渲染）', () => {
    const a = pad({ axes: [0, 0, 0, 0], buttons: [0, 0, 0] });
    const b = pad({ axes: [0.001, 0, 0, 0], buttons: [0, 0, 0] });
    expect(padChanged(a, b)).toBe(false);
    const c = pad({ axes: [0.5, 0, 0, 0], buttons: [0, 0, 0] });
    expect(padChanged(a, c)).toBe(true);
    expect(padChanged(a, { ...a, connected: false })).toBe(true);
  });
});

describe('输入描述与清单', () => {
  it('界面上显示可读名称', () => {
    expect(describeBind('btn:0')).toBe('A');
    expect(describeBind('btn:12')).toBe('↑');
    expect(describeBind('axis:0:-')).toBe('左摇杆左');
    expect(describeBind('axis:1:+')).toBe('左摇杆下');
    expect(describeBind('axis:3:-')).toBe('右摇杆上');
  });

  it('输入清单 id 唯一，避免学习时撞车', () => {
    const ids = PAD_INPUTS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
