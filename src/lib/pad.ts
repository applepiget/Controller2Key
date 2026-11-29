import type { Bind } from './types';

export interface PadSnapshot {
  connected: boolean;
  id: string;
  /** 每个按钮的模拟量 0~1（扳机需要模拟值） */
  buttons: number[];
  /** 摇杆模拟量 -1~1，索引 0/1 左摇杆 x/y，2/3 右摇杆 x/y */
  axes: number[];
  mapping: 'standard' | 'unknown';
}

export const EMPTY_PAD: PadSnapshot = {
  connected: false,
  id: '',
  buttons: [],
  axes: [0, 0, 0, 0],
  mapping: 'unknown',
};

export const PAD_BUTTON_META: Record<number, { label: string; action: string }> = {
  0: { label: 'A', action: 'A' },
  1: { label: 'B', action: 'B' },
  2: { label: 'X', action: 'X' },
  3: { label: 'Y', action: 'Y' },
  4: { label: 'LB', action: 'LB' },
  5: { label: 'RB', action: 'RB' },
  6: { label: 'LT', action: 'LT' },
  7: { label: 'RT', action: 'RT' },
  8: { label: 'VIEW', action: 'View' },
  9: { label: 'MENU', action: 'Menu' },
  10: { label: 'L3', action: 'L3' },
  11: { label: 'R3', action: 'R3' },
  12: { label: '↑', action: 'DpadUp' },
  13: { label: '↓', action: 'DpadDown' },
  14: { label: '←', action: 'DpadLeft' },
  15: { label: '→', action: 'DpadRight' },
  16: { label: 'HOME', action: 'Home' },
};

export type ParsedBind =
  | { type: 'button'; index: number }
  | { type: 'axis'; index: number; direction: 'negative' | 'positive' }
  | { type: 'key'; code: string };

export function parseBindId(id: string): ParsedBind | null {
  if (id.startsWith('btn:')) {
    const index = Number(id.slice(4));
    if (!Number.isInteger(index) || index < 0) return null;
    return { type: 'button', index };
  }
  if (id.startsWith('axis:')) {
    const [, rawIndex, sign] = id.split(':');
    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 0 || index > 5) return null;
    if (sign !== '-' && sign !== '+') return null;
    return { type: 'axis', index, direction: sign === '-' ? 'negative' : 'positive' };
  }
  if (id.startsWith('key:')) {
    const code = id.slice(4);
    if (!code) return null;
    return { type: 'key', code };
  }
  return null;
}

export function makePadBindId(type: 'btn' | 'axis', index: number, direction?: 'negative' | 'positive'): string {
  if (type === 'btn') return `btn:${index}`;
  return `axis:${index}:${direction === 'negative' ? '-' : '+'}`;
}

/** 扳机按钮（LT/RT）是模拟量，超过该阈值就算按下 */
export const TRIGGER_THRESHOLD = 0.35;

export function isButtonPressed(pad: PadSnapshot, index: number): boolean {
  const value = pad.buttons[index];
  if (value === undefined) return false;
  return value > TRIGGER_THRESHOLD;
}

export function bindActive(id: string, pad: PadSnapshot, deadzone: number): boolean {
  const parsed = parseBindId(id);
  if (!parsed) return false;
  if (parsed.type === 'button') return isButtonPressed(pad, parsed.index);
  if (parsed.type === 'axis') {
    const value = pad.axes[parsed.index] ?? 0;
    return parsed.direction === 'negative' ? value < -deadzone : value > deadzone;
  }
  return false;
}

/** 把浏览器 Gamepad 对象转成受控快照，同时做一次形状校验（不同手柄轴数量可能不同） */
export function readPad(gamepad: Gamepad | null | undefined): PadSnapshot {
  if (!gamepad || !gamepad.connected) return EMPTY_PAD;
  return {
    connected: true,
    id: gamepad.id,
    buttons: gamepad.buttons.map((b) => {
      const value = typeof b.value === 'number' ? b.value : 0;
      return b.pressed ? Math.max(value, 1) : value;
    }),
    axes: [
      gamepad.axes[0] ?? 0,
      gamepad.axes[1] ?? 0,
      gamepad.axes[2] ?? 0,
      gamepad.axes[3] ?? 0,
    ],
    mapping: gamepad.mapping === 'standard' ? 'standard' : 'unknown',
  };
}

export function padChanged(a: PadSnapshot, b: PadSnapshot, epsilon = 0.02): boolean {
  if (a.connected !== b.connected) return true;
  if (a.id !== b.id) return true;
  for (let i = 0; i < Math.max(a.axes.length, b.axes.length); i += 1) {
    if (Math.abs((a.axes[i] ?? 0) - (b.axes[i] ?? 0)) > epsilon) return true;
  }
  for (let i = 0; i < Math.max(a.buttons.length, b.buttons.length); i += 1) {
    if (Math.abs((a.buttons[i] ?? 0) - (b.buttons[i] ?? 0)) > epsilon) return true;
  }
  return false;
}

export function describeBind(id: string): string {
  const parsed = parseBindId(id);
  if (!parsed) return id;
  if (parsed.type === 'button') return PAD_BUTTON_META[parsed.index]?.label ?? `按钮 ${parsed.index}`;
  if (parsed.type === 'key') return parsed.code;
  if (parsed.index > 3) return `摇杆 ${parsed.index}`;
  const stick = parsed.index <= 1 ? '左摇杆' : '右摇杆';
  const isVertical = parsed.index === 1 || parsed.index === 3;
  const dir = isVertical
    ? parsed.direction === 'negative'
      ? '上'
      : '下'
    : parsed.direction === 'negative'
      ? '左'
      : '右';
  return `${stick}${dir}`;
}

export function padLabel(id: string): string {
  return describeBind(id);
}

/** 用于测试与 UI 的手柄按钮清单 */
export const PAD_INPUTS: Array<{ id: string; label: string }> = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((index) => ({
    id: makePadBindId('btn', index),
    label: PAD_BUTTON_META[index]?.label ?? String(index),
  })),
  ...[
    { index: 0, dir: 'negative' as const, label: '左摇杆←' },
    { index: 0, dir: 'positive' as const, label: '左摇杆→' },
    { index: 1, dir: 'negative' as const, label: '左摇杆↑' },
    { index: 1, dir: 'positive' as const, label: '左摇杆↓' },
    { index: 2, dir: 'negative' as const, label: '右摇杆←' },
    { index: 2, dir: 'positive' as const, label: '右摇杆→' },
    { index: 3, dir: 'negative' as const, label: '右摇杆↑' },
    { index: 3, dir: 'positive' as const, label: '右摇杆↓' },
  ].map((item) => ({ id: makePadBindId('axis', item.index, item.dir), label: item.label })),
];

export function bindEquals(a: Bind, b: Bind): boolean {
  return a.id === b.id && a.key === b.key && a.action === b.action;
}
