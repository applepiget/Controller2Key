import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  computeActiveState,
  isValidBind,
  isValidPreset,
  normalizeSettings,
  removePreset,
  uniquePresetId,
  upsertPreset,
  visiblePanels,
} from '../src/lib/mapping';
import { EMPTY_PAD } from '../src/lib/pad';
import type { Bind, Preset } from '../src/lib/types';

const padWith = (buttons: number[], axes: number[] = [0, 0, 0, 0]) => ({
  connected: true,
  id: 'test',
  buttons,
  axes,
  mapping: 'standard' as const,
});

const preset = (binds: Bind[]): Preset => ({ id: 'p', name: '测试', kind: 'pad', desc: '', binds });

describe('设置的容错与收敛', () => {
  it('空/非法输入回落默认值', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({} as never)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ scale: 'big' } as never).scale).toBe(1);
  });

  it('越界数值被夹到安全范围', () => {
    expect(normalizeSettings({ scale: 100 }).scale).toBe(2.2);
    expect(normalizeSettings({ scale: 0.1 }).scale).toBe(0.6);
    expect(normalizeSettings({ deadzone: 5 }).deadzone).toBe(0.45);
    expect(normalizeSettings({ deadzone: -1 }).deadzone).toBe(0.02);
  });

  it('非法枚举回落到默认', () => {
    expect(normalizeSettings({ bg: 'rainbow' } as never).bg).toBe('transparent');
    expect(normalizeSettings({ accent: 'pink' } as never).accent).toBe('orange');
    expect(normalizeSettings({ inputSource: 'mouse' } as never).inputSource).toBe('pad');
  });

  it('损坏的自定义方案会被过滤掉，不会让应用起不来', () => {
    const result = normalizeSettings({
      customPresets: [
        { id: 'ok', name: '好', kind: 'pad', desc: '', binds: [{ id: 'btn:0', action: '传球' }] },
        { id: '', name: '坏', kind: 'pad', desc: '', binds: [] },
        { id: 'bad2', name: '坏2', kind: 'pad', desc: '', binds: [{ id: '???', action: 'x' }] },
        'garbage' as unknown as Preset,
      ],
    });
    expect(result.customPresets).toHaveLength(1);
    expect(result.customPresets[0].id).toBe('ok');
  });

  it('Bind / Preset 校验', () => {
    expect(isValidBind({ id: 'btn:3', action: '上篮' })).toBe(true);
    expect(isValidBind({ id: 'btn:3', action: 1 } as never)).toBe(false);
    expect(isValidPreset(preset([{ id: 'btn:0', action: '传球' }]))).toBe(true);
    expect(isValidPreset(preset([{ id: 'x', action: '传球' }]))).toBe(false);
  });
});

describe('实时状态计算', () => {
  it('手柄按键触发动作并高亮等效键', () => {
    const testPreset = preset([
      { id: 'btn:0', action: '传球', key: 'Space' },
      { id: 'btn:7', action: '冲刺' },
    ]);
    const state = computeActiveState(testPreset, padWith([1, 0, 0, 0, 0, 0, 0, 0.5]), new Set(), 0.18);
    expect(state.actions.map((a) => a.action)).toEqual(['传球', '冲刺']);
    expect(state.keys.has('Space')).toBe(true);
  });

  it('摇杆死区外的方向才触发', () => {
    const testPreset = preset([
      { id: 'axis:0:-', action: '向左移动', key: 'KeyA' },
      { id: 'axis:0:+', action: '向右移动', key: 'KeyD' },
    ]);
    const left = computeActiveState(testPreset, padWith([], [-0.6, 0, 0, 0]), new Set(), 0.18);
    expect(left.actions.map((a) => a.action)).toEqual(['向左移动']);
    expect(left.keys.has('KeyA')).toBe(true);

    const dead = computeActiveState(testPreset, padWith([], [-0.1, 0, 0, 0]), new Set(), 0.18);
    expect(dead.actions).toHaveLength(0);
    expect(dead.keys.size).toBe(0);
  });

  it('键盘方案按物理键触发', () => {
    const testPreset: Preset = {
      id: 'k',
      name: '键盘',
      kind: 'keyboard',
      desc: '',
      binds: [
        { id: 'key:KeyD', key: 'KeyD', action: '投篮' },
        { id: 'key:ArrowUp', key: 'ArrowUp', action: '向前移动' },
      ],
    };
    const state = computeActiveState(testPreset, EMPTY_PAD, new Set(['KeyD', 'KeyW']), 0.18);
    expect(state.actions.map((a) => a.action)).toEqual(['投篮']);
    expect(state.keys.has('KeyD')).toBe(true);
    expect(state.keys.has('KeyW')).toBe(false); // 方案里没有的键不高亮
  });

  it('同一输入触发多个动作都会显示', () => {
    const testPreset = preset([
      { id: 'btn:0', action: '传球' },
      { id: 'btn:0', action: '切换球员' },
    ]);
    const state = computeActiveState(testPreset, padWith([1]), new Set(), 0.18);
    expect(state.actions).toHaveLength(2);
  });

  it('没有方案时不报错', () => {
    const state = computeActiveState(undefined, padWith([1]), new Set(['KeyA']), 0.18);
    expect(state.actions).toHaveLength(0);
    expect(state.keys.size).toBe(0);
  });
});

describe('自定义方案的增删', () => {
  it('upsert 覆盖同 id、追加新 id', () => {
    const a: Preset = { id: 'a', name: 'A', kind: 'pad', desc: '', binds: [] };
    const list = upsertPreset([], a);
    const updated = upsertPreset(list, { ...a, name: 'A2' });
    expect(updated).toHaveLength(1);
    expect(updated[0].name).toBe('A2');
    const two = upsertPreset(updated, { ...a, id: 'b', name: 'B' });
    expect(two).toHaveLength(2);
  });

  it('删除只影响目标方案', () => {
    const list: Preset[] = [
      { id: 'a', name: 'A', kind: 'pad', desc: '', binds: [] },
      { id: 'b', name: 'B', kind: 'pad', desc: '', binds: [] },
    ];
    expect(removePreset(list, 'a').map((p) => p.id)).toEqual(['b']);
  });

  it('重复 id 自动加序号', () => {
    const list: Preset[] = [{ id: 'custom', name: 'x', kind: 'pad', desc: '', binds: [] }];
    expect(uniquePresetId(list, 'custom')).toBe('custom-2');
    expect(uniquePresetId([], 'custom')).toBe('custom');
  });
});

describe('visiblePanels：浮窗到底画哪几块', () => {
  const base = { inputSource: 'pad' as const, showPad: true, showKeyboard: true, equivPresetId: 'nbakol2-key-ol' };

  it('手柄模式 + 键盘对照 → 手柄和键盘都显示', () => {
    expect(visiblePanels(base)).toEqual({ pad: true, keyboard: true });
  });

  it('手柄模式 + 对照选「不显示」→ 键盘必须隐藏（映射键盘关闭的 bug）', () => {
    expect(visiblePanels({ ...base, equivPresetId: '' })).toEqual({ pad: true, keyboard: false });
  });

  it('键盘模式 → 只显示键盘', () => {
    expect(visiblePanels({ ...base, inputSource: 'keyboard' })).toEqual({ pad: false, keyboard: true });
  });

  it('显式关掉面板开关 → 对应面板不显示', () => {
    expect(visiblePanels({ ...base, showPad: false, showKeyboard: false })).toEqual({ pad: false, keyboard: false });
  });
});
