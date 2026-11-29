import { useMemo } from 'react';
import { buildKeyEquivalence } from '../lib/equiv';
import { computeActiveState } from '../lib/mapping';
import { allPresets, findPreset } from '../lib/presets';
import type { Settings } from '../lib/types';
import { useActionHistory } from './useActionHistory';
import { useGamepad, usePressedKeys } from './useInput';

export function useOverlayState(settings: Settings) {
  const pad = useGamepad(settings.padIndex);
  const { keys, hookAlive } = usePressedKeys();

  const presets = useMemo(() => allPresets(settings.customPresets), [settings.customPresets]);
  const preset = useMemo(() => findPreset(presets, settings.presetId), [presets, settings.presetId]);
  const equivPreset = useMemo(
    () => (settings.equivPresetId ? findPreset(presets, settings.equivPresetId) : undefined),
    [presets, settings.equivPresetId],
  );

  const active = useMemo(
    () => computeActiveState(preset, pad, keys, settings.deadzone),
    [preset, pad, keys, settings.deadzone],
  );

  /** 手柄键 → 等效键盘键（教学用） */
  const equiv = useMemo(() => buildKeyEquivalence(preset, equivPreset), [preset, equivPreset]);

  const actions = useMemo(() => {
    const filtered =
      settings.inputSource === 'pad'
        ? active.actions.filter((a) => a.source === 'pad')
        : settings.inputSource === 'keyboard'
          ? active.actions.filter((a) => a.source === 'keyboard')
          : active.actions;
    return filtered.map((item) => ({ ...item, hintKey: item.source === 'pad' ? equiv.get(item.bindId) : undefined }));
  }, [active.actions, settings.inputSource, equiv]);

  const history = useActionHistory(actions, 4, 1800);

  const displayKeys = useMemo(() => {
    const set = new Set<string>(active.keys);
    if (settings.inputSource !== 'pad') keys.forEach((key) => set.add(key));
    // 手柄按下时，同时点亮它在键盘上的等效键：观众一眼看到「这个手柄键 = 键盘哪个键」
    for (const item of active.actions) {
      if (item.source !== 'pad') continue;
      const key = equiv.get(item.bindId);
      if (key) set.add(key);
    }
    return set;
  }, [active.keys, active.actions, equiv, keys, settings.inputSource]);

  const keyHints = useMemo(() => {
    const map = new Map<string, string>();
    for (const [bindId, code] of equiv) map.set(bindId, code);
    return map;
  }, [equiv]);

  return { pad, keys, preset, presets, actions, history, displayKeys, equiv, keyHints, hookAlive };
}
