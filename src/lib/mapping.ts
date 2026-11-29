import { bindActive, parseBindId, type PadSnapshot } from './pad';
import { DEFAULT_PRESET_ID } from './presets';
import type { Bind, Preset, Settings } from './types';

export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  presetId: DEFAULT_PRESET_ID,
  customPresets: [],
  inputSource: 'pad',
  showPad: true,
  showKeyboard: false,
  showActions: true,
  deadzone: 0.18,
  scale: 1,
  bg: 'transparent',
  accent: 'orange',
  showActionNameOnKey: true,
  locked: true,
  alwaysOnTop: true,
  padIndex: 0,
  equivPresetId: 'nbakol2-key-ol',
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function normalizeSettings(raw: Partial<Settings> | null | undefined): Settings {
  const base: Settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return base;

  base.version = SETTINGS_VERSION;
  if (typeof raw.presetId === 'string' && raw.presetId) base.presetId = raw.presetId;
  if (Array.isArray(raw.customPresets)) base.customPresets = raw.customPresets.filter(isValidPreset);
  base.inputSource = pickEnum(raw.inputSource, ['pad', 'keyboard', 'both'] as const, base.inputSource);
  base.showPad = typeof raw.showPad === 'boolean' ? raw.showPad : base.showPad;
  base.showKeyboard = typeof raw.showKeyboard === 'boolean' ? raw.showKeyboard : base.showKeyboard;
  base.showActions = typeof raw.showActions === 'boolean' ? raw.showActions : base.showActions;
  base.showActionNameOnKey =
    typeof raw.showActionNameOnKey === 'boolean' ? raw.showActionNameOnKey : base.showActionNameOnKey;
  base.locked = typeof raw.locked === 'boolean' ? raw.locked : base.locked;
  base.alwaysOnTop = typeof raw.alwaysOnTop === 'boolean' ? raw.alwaysOnTop : base.alwaysOnTop;
  base.deadzone = typeof raw.deadzone === 'number' ? clamp(raw.deadzone, 0.02, 0.45) : base.deadzone;
  base.scale = typeof raw.scale === 'number' ? clamp(raw.scale, 0.6, 2.2) : base.scale;
  base.bg = pickEnum(raw.bg, ['transparent', 'black', 'chroma'] as const, base.bg);
  base.accent = pickEnum(raw.accent, ['orange', 'cyan', 'violet'] as const, base.accent);
  base.padIndex = typeof raw.padIndex === 'number' ? clamp(Math.round(raw.padIndex), 0, 3) : base.padIndex;
  base.equivPresetId = typeof raw.equivPresetId === 'string' ? raw.equivPresetId : base.equivPresetId;
  return base;
}

export function isValidPreset(value: unknown): value is Preset {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Preset;
  if (typeof candidate.id !== 'string' || !candidate.id) return false;
  if (typeof candidate.name !== 'string') return false;
  if (candidate.kind !== 'pad' && candidate.kind !== 'keyboard') return false;
  if (!Array.isArray(candidate.binds)) return false;
  return candidate.binds.every((bind) => isValidBind(bind));
}

export function isValidBind(value: unknown): value is Bind {
  if (!value || typeof value !== 'object') return false;
  const bind = value as Bind;
  if (typeof bind.id !== 'string' || !bind.id) return false;
  if (typeof bind.action !== 'string') return false;
  if (bind.key !== undefined && typeof bind.key !== 'string') return false;
  return parseBindId(bind.id) !== null;
}

export interface ActiveState {
  /** 需要高亮的键盘键 */
  keys: Set<string>;
  /** 当前触发的动作，按方案顺序 */
  actions: Array<{ action: string; bindId: string; source: 'pad' | 'keyboard' }>;
}

/**
 * 根据当前手柄状态 + 已按下的物理键，算出要高亮的键和动作。
 * 纯函数，方便单测。
 */
export function computeActiveState(
  preset: Preset | undefined,
  pad: PadSnapshot,
  pressedKeys: ReadonlySet<string>,
  deadzone: number,
): ActiveState {
  const keys = new Set<string>();
  const actions: Array<{ action: string; bindId: string; source: 'pad' | 'keyboard' }> = [];
  if (!preset) return { keys, actions };

  for (const bind of preset.binds) {
    const parsed = parseBindId(bind.id);
    if (!parsed) continue;

    if (parsed.type === 'key') {
      if (pressedKeys.has(parsed.code)) {
        keys.add(parsed.code);
        actions.push({ action: bind.action, bindId: bind.id, source: 'keyboard' });
      }
      continue;
    }

    if (bindActive(bind.id, pad, deadzone)) {
      if (bind.key) keys.add(bind.key);
      actions.push({ action: bind.action, bindId: bind.id, source: 'pad' });
    }
  }
  return { keys, actions };
}

/** 键盘直显模式：不管方案，按下的键都亮；有方案时额外带动作名 */
export function keyboardDisplayKeys(pressedKeys: ReadonlySet<string>): Set<string> {
  return new Set(pressedKeys);
}

/**
 * 浮窗上到底显示哪几块。
 * 键盘只在两种情况下出现：① 采集方式本身就是键盘；② 手柄模式但开了「键盘对照」。
 * 按键对照关掉（equivPresetId 为空）就不该再显示键盘。
 */
export function visiblePanels(settings: {
  inputSource: 'pad' | 'keyboard' | 'both';
  showPad: boolean;
  showKeyboard: boolean;
  equivPresetId: string;
}): { pad: boolean; keyboard: boolean } {
  const keyboardPrimary = settings.inputSource === 'keyboard';
  const keyboardAsContrast = settings.inputSource !== 'keyboard' && Boolean(settings.equivPresetId);
  return {
    pad: settings.showPad && settings.inputSource !== 'keyboard',
    keyboard: settings.showKeyboard && (keyboardPrimary || keyboardAsContrast),
  };
}

export function upsertPreset(list: Preset[], preset: Preset): Preset[] {
  const index = list.findIndex((p) => p.id === preset.id);
  if (index === -1) return [...list, preset];
  const next = [...list];
  next[index] = preset;
  return next;
}

export function removePreset(list: Preset[], id: string): Preset[] {
  return list.filter((p) => p.id !== id);
}

export function uniquePresetId(list: Preset[], base: string): string {
  let id = base;
  let n = 1;
  while (list.some((p) => p.id === id)) {
    n += 1;
    id = `${base}-${n}`;
  }
  return id;
}
