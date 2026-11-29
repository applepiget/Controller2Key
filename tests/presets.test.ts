import { describe, expect, it } from 'vitest';
import { codeToVk } from '../src/lib/keycodes';
import { parseBindId } from '../src/lib/pad';
import { BUILTIN_PRESETS, DEFAULT_PRESET_ID, allPresets, findPreset } from '../src/lib/presets';

describe('内置方案完整性', () => {
  it('方案 id 唯一，名称非空', () => {
    const ids = BUILTIN_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of BUILTIN_PRESETS) {
      expect(preset.name.length).toBeGreaterThan(0);
      expect(preset.kind).toBe(preset.binds.some((b) => b.id.startsWith('key:')) ? 'keyboard' : 'pad');
    }
  });

  it('默认方案存在', () => {
    expect(findPreset(allPresets([]), DEFAULT_PRESET_ID)?.id).toBe(DEFAULT_PRESET_ID);
  });

  it('每条映射的 id 都可解析，动作名非空，不重复', () => {
    for (const preset of BUILTIN_PRESETS) {
      const ids = new Set<string>();
      for (const bind of preset.binds) {
        expect(parseBindId(bind.id)).not.toBeNull();
        expect(bind.action.trim().length).toBeGreaterThan(0);
        expect(ids.has(bind.id)).toBe(false);
        ids.add(bind.id);
      }
    }
  });

  it('手柄方案不会混入键盘输入，键盘方案反之', () => {
    for (const preset of BUILTIN_PRESETS) {
      if (!preset.binds.length) continue;
      const types = preset.binds.map((b) => parseBindId(b.id)!.type);
      if (preset.kind === 'pad') expect(types.includes('key')).toBe(false);
      else expect(types.every((t) => t === 'key')).toBe(true);
    }
  });

  it('键盘方案里的键位都是系统认识的键', () => {
    for (const preset of BUILTIN_PRESETS.filter((p) => p.kind === 'keyboard')) {
      for (const bind of preset.binds) {
        const code = bind.id.slice(4);
        expect(codeToVk(code)).toBeDefined();
      }
    }
  });

  it('2KOL 预设覆盖官方文档里的核心键位', () => {
    const preset = BUILTIN_PRESETS.find((p) => p.id === 'nbakol2-key-ol')!;
    const codes = preset.binds.map((b) => b.id.slice(4));
    for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyS', 'KeyD', 'KeyA', 'KeyW', 'ShiftLeft', 'KeyQ', 'KeyF']) {
      expect(codes).toContain(code);
    }
  });

  it('2K17 预设覆盖小键盘投篮/传球', () => {
    const preset = BUILTIN_PRESETS.find((p) => p.id === 'nbakol2-key-2k17')!;
    const codes = preset.binds.map((b) => b.id.slice(4));
    expect(codes).toEqual(expect.arrayContaining(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Numpad5', 'Tab']));
  });

  it('自定义方案排在内置方案之后', () => {
    const custom = [{ id: 'custom', name: '我的', kind: 'pad' as const, desc: '', binds: [] }];
    const merged = allPresets(custom);
    expect(merged[merged.length - 1].id).toBe('custom');
  });
});
