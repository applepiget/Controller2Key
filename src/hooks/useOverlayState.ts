import { useMemo } from 'react';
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

  const active = useMemo(
    () => computeActiveState(preset, pad, keys, settings.deadzone),
    [preset, pad, keys, settings.deadzone],
  );

  const actions = useMemo(() => {
    if (settings.inputSource === 'pad') return active.actions.filter((a) => a.source === 'pad');
    if (settings.inputSource === 'keyboard') return active.actions.filter((a) => a.source === 'keyboard');
    return active.actions;
  }, [active.actions, settings.inputSource]);

  const history = useActionHistory(actions, 4, 1800);

  const displayKeys = useMemo(() => {
    const set = new Set<string>(active.keys);
    if (settings.inputSource !== 'pad') keys.forEach((key) => set.add(key));
    return set;
  }, [active.keys, keys, settings.inputSource]);

  return { pad, keys, preset, presets, actions, history, displayKeys, hookAlive };
}
