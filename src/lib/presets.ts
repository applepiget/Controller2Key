import type { Bind, Preset } from './types';

const pad = (index: number, action: string, key?: string): Bind => ({
  id: `btn:${index}`,
  action,
  ...(key ? { key } : {}),
});

const axis = (index: number, dir: '-' | '+', action: string, key?: string): Bind => ({
  id: `axis:${index}:${dir}`,
  action,
  ...(key ? { key } : {}),
});

const kb = (code: string, action: string): Bind => ({ id: `key:${code}`, key: code, action });

/**
 * NBA2KOL2 手柄：以 Xbox 标准手柄布局为准（游戏内 设置 -> 键盘设置 -> 手柄设置）。
 * 具体键位以游戏内实际设置为准，主播可在"按键方案"里逐条改成自己习惯的。
 */
const NBA2KOL2_PAD: Preset = {
  id: 'nbakol2-pad',
  name: 'NBA2KOL2 · 手柄（Xbox 标准）',
  kind: 'pad',
  desc: '手柄按键 + 对应游戏动作，浮窗给观众看的就是这一套',
  binds: [
    pad(0, '传球'),
    pad(1, '假传 / 挡拆'),
    pad(2, '投篮 / 抢断'),
    pad(3, '上篮·扣篮 / 盖帽·篮板'),
    pad(4, '战术面板 / 包夹'),
    pad(5, '图标传球 / 切换球员'),
    pad(6, '背身单打 / 贴身防守'),
    pad(7, '冲刺 / 加速'),
    pad(10, '精准传球 / 贴身'),
    pad(11, '特殊运球 / 转身'),
    pad(8, '暂停 / 菜单'),
    pad(9, '战术板'),
    pad(12, '战术上'),
    pad(13, '战术下'),
    pad(14, '战术左'),
    pad(15, '战术右'),
    // 移动的手柄等效键交给「键盘对照」按观众那套键位算（2KOL=方向键，2K17=WASD）
    axis(0, '-', '向左移动'),
    axis(0, '+', '向右移动'),
    axis(1, '-', '向前移动'),
    axis(1, '+', '向后移动'),
    axis(2, '-', '右摇杆左'),
    axis(2, '+', '右摇杆右'),
    axis(3, '-', '右摇杆上'),
    axis(3, '+', '右摇杆下'),
  ],
};

const GENERIC_PAD: Preset = {
  id: 'generic-pad',
  name: '通用手柄（其他游戏）',
  kind: 'pad',
  desc: '射击/动作游戏通用：A 跳跃、B 交互、X 换弹、Y 切枪',
  binds: [
    pad(0, '跳跃', 'Space'),
    pad(1, '交互', 'KeyF'),
    pad(2, '换弹', 'KeyR'),
    pad(3, '切枪', 'KeyQ'),
    pad(4, '技能一', 'KeyE'),
    pad(5, '冲刺', 'ShiftLeft'),
    pad(6, '下蹲', 'KeyC'),
    pad(7, '近战', 'KeyV'),
    pad(8, '地图', 'Tab'),
    pad(9, '菜单', 'Escape'),
    pad(10, '奔跑', 'ShiftLeft'),
    pad(11, '锁定', 'KeyX'),
    pad(12, '上', 'KeyI'),
    pad(13, '下', 'KeyK'),
    pad(14, '左', 'KeyJ'),
    pad(15, '右', 'KeyL'),
    axis(0, '-', '左移', 'ArrowLeft'),
    axis(0, '+', '右移', 'ArrowRight'),
    axis(1, '-', '上移', 'ArrowUp'),
    axis(1, '+', '下移', 'ArrowDown'),
  ],
};

/** 2KOL 预设：NBA2K Online 老玩家最熟悉的键位（NBA2KOL2 官方内置） */
const NBAKOL2_KEY_OL: Preset = {
  id: 'nbakol2-key-ol',
  name: 'NBA2KOL2 · 键盘「2KOL 预设」',
  kind: 'keyboard',
  desc: '方向键移动 + S 传球 / D 投篮 / A 篮板 / Shift 加速',
  binds: [
    kb('ArrowUp', '向前移动'),
    kb('ArrowDown', '向后移动'),
    kb('ArrowLeft', '向左移动'),
    kb('ArrowRight', '向右移动'),
    kb('KeyS', '普通传球'),
    kb('KeyE', '击地传球'),
    kb('KeyA', '高吊传球 / 盖帽·篮板'),
    kb('KeyW', '背身单打 / 贴身防守'),
    kb('ShiftLeft', '冲刺 / 加速'),
    kb('KeyD', '投篮 / 抢断'),
    kb('KeyQ', '呼叫战术 / 包夹'),
    kb('KeyF', '图标传球 / 图标切换'),
    kb('KeyZ', '特殊方向 左上'),
    kb('KeyX', '特殊方向 右上'),
    kb('KeyC', '特殊方向 左下'),
    kb('KeyV', '特殊方向 右下'),
    kb('BracketLeft', '呼叫暂停'),
    kb('BracketRight', '暂停'),
    kb('Numpad2', '动态换人'),
    kb('Numpad6', '动态战术'),
  ],
};

/** 2K17 预设：NBA2KOL2 官方内置的另一套键位 */
const NBAKOL2_KEY_2K17: Preset = {
  id: 'nbakol2-key-2k17',
  name: 'NBA2KOL2 · 键盘「2K17 预设」',
  kind: 'keyboard',
  desc: 'WASD 移动 + 空格传球 + 小键盘投篮',
  binds: [
    kb('KeyW', '向上移动'),
    kb('KeyS', '向下移动'),
    kb('KeyA', '向左移动'),
    kb('KeyD', '向右移动'),
    kb('Space', '普通传球'),
    kb('Numpad1', '击地传球'),
    kb('Numpad3', '高吊传球'),
    kb('ShiftLeft', '背身单打'),
    kb('Numpad5', '投篮'),
    kb('Tab', '呼叫战术'),
    kb('NumpadAdd', '图标传球'),
    kb('Numpad8', '特殊方向 上'),
    kb('Numpad2', '特殊方向 下'),
    kb('Numpad4', '特殊方向 左'),
    kb('Numpad6', '特殊方向 右'),
    kb('BracketLeft', '呼叫暂停'),
    kb('BracketRight', '暂停'),
    kb('ArrowDown', '动态换人'),
    kb('ArrowLeft', '动态战术'),
    kb('ArrowRight', '强调重点'),
  ],
};

const BLANK_PRESET: Preset = {
  id: 'custom-blank',
  name: '自定义（空白）',
  kind: 'pad',
  desc: '从零开始自己配，点表格里的输入格就能学习新按键',
  binds: [],
};

export const BUILTIN_PRESETS: Preset[] = [
  NBA2KOL2_PAD,
  NBAKOL2_KEY_OL,
  NBAKOL2_KEY_2K17,
  GENERIC_PAD,
  BLANK_PRESET,
];

export function findPreset(presets: Preset[], id: string): Preset | undefined {
  return presets.find((p) => p.id === id) ?? presets[0];
}

export function allPresets(custom: Preset[]): Preset[] {
  return [...BUILTIN_PRESETS.filter((p) => p.id !== 'custom-blank'), ...custom];
}

export const DEFAULT_PRESET_ID = 'nbakol2-pad';
