import { describe, expect, it } from 'vitest';
import { buildKeyEquivalence } from '../src/lib/equiv';
import { BUILTIN_PRESETS } from '../src/lib/presets';

const padPreset = BUILTIN_PRESETS.find((p) => p.id === 'nbakol2-pad')!;
const kolPreset = BUILTIN_PRESETS.find((p) => p.id === 'nbakol2-key-ol')!;
const k17Preset = BUILTIN_PRESETS.find((p) => p.id === 'nbakol2-key-2k17')!;

describe('手柄 → 键盘 等效键对照', () => {
  it('2KOL 预设：主要按键都对上', () => {
    const map = buildKeyEquivalence(padPreset, kolPreset);
    expect(map.get('btn:0')).toBe('KeyS'); // 传球
    expect(map.get('btn:1')).toBe('KeyE'); // 击地
    expect(map.get('btn:2')).toBe('KeyD'); // 投篮 / 抢断
    expect(map.get('btn:3')).toBe('KeyA'); // 篮板 / 高吊
    expect(map.get('btn:4')).toBe('KeyQ'); // 战术 / 包夹
    expect(map.get('btn:5')).toBe('KeyF'); // 图标传球
    expect(map.get('btn:6')).toBe('KeyW'); // 背身
    expect(map.get('btn:7')).toBe('ShiftLeft'); // 冲刺
    expect(map.get('btn:9')).toBe('Numpad6'); // 动态战术
  });

  it('2KOL 预设：移动用方向键，方向不会串位', () => {
    const map = buildKeyEquivalence(padPreset, kolPreset);
    expect(map.get('axis:0:-')).toBe('ArrowLeft');
    expect(map.get('axis:0:+')).toBe('ArrowRight');
    expect(map.get('axis:1:-')).toBe('ArrowUp');
    expect(map.get('axis:1:+')).toBe('ArrowDown');
  });

  it('2K17 预设：移动换成 WASD，传球换成空格', () => {
    const map = buildKeyEquivalence(padPreset, k17Preset);
    expect(map.get('btn:0')).toBe('Space');
    expect(map.get('btn:1')).toBe('Numpad1');
    expect(map.get('btn:3')).toBe('Numpad3');
    expect(map.get('btn:4')).toBe('Tab');
    expect(map.get('axis:1:-')).toBe('KeyW');
    expect(map.get('axis:0:-')).toBe('KeyA');
    expect(map.get('axis:1:+')).toBe('KeyS');
    expect(map.get('axis:0:+')).toBe('KeyD');
  });

  it('「暂停」不能被「呼叫暂停」抢走', () => {
    const map = buildKeyEquivalence(padPreset, kolPreset);
    expect(map.get('btn:8')).toBe('BracketRight');
  });

  it('对不上的键不硬凑', () => {
    const map = buildKeyEquivalence(padPreset, kolPreset);
    expect(map.get('btn:10')).toBeUndefined();
  });

  it('手柄方案里显式写死的 key 优先', () => {
    const generic = BUILTIN_PRESETS.find((p) => p.id === 'generic-pad')!;
    const map = buildKeyEquivalence(generic, kolPreset);
    expect(map.get('btn:0')).toBe('Space');
    expect(map.get('btn:2')).toBe('KeyR');
  });

  it('缺方案时给空映射，不崩', () => {
    expect(buildKeyEquivalence(undefined, kolPreset).size).toBe(0);
    expect(buildKeyEquivalence(padPreset, undefined).size).toBe(0);
  });
});
