export type PadFamily = 'xbox' | 'switch' | 'generic';

/**
 * 按 gamepad.id 猜测手柄家族。浏览器给的是驱动名，没有统一规范，所以只能按关键字匹配。
 * 认不出来时统一按 Xbox 布局渲染（这也是 Chromium 标准映射的默认形态）。
 */
export function padFamily(id: string): PadFamily {
  const text = (id || '').toLowerCase();
  if (/switch|joy-?con|pro controller|nintendo|057e|nintendo\.co/.test(text)) return 'switch';
  if (/xbox|xinput|microsoft|045e|8bitdo|xinput/.test(text)) return 'xbox';
  return 'generic';
}

/** 浏览器给的手柄名很长（带 Vendor/Product 与 STANDARD GAMEPAD 后缀），显示前裁一下 */
export function shortPadName(id: string, max = 26): string {
  if (!id) return '未连接手柄';
  let name = id
    .replace(/\s*\(.*?STANDARD GAMEPAD.*?\)/i, '')
    .replace(/\s*\(Vendor:.*?\)/i, '')
    .replace(/\s*Vendor:\s*\w+\s*Product:\s*\w+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) name = '手柄';
  return name.length > max ? `${name.slice(0, max)}…` : name;
}

export interface PadLabels {
  bottom: string;
  right: string;
  left: string;
  top: string;
  l1: string;
  r1: string;
  l2: string;
  r2: string;
  view: string;
  menu: string;
  /** 面板上四个面键的配色（按位置：下 / 右 / 左 / 上） */
  colors: { bottom: string; right: string; left: string; top: string };
}

const XBOX_LABELS: PadLabels = {
  bottom: 'A',
  right: 'B',
  left: 'X',
  top: 'Y',
  l1: 'LB',
  r1: 'RB',
  l2: 'LT',
  r2: 'RT',
  view: 'VIEW',
  menu: 'MENU',
  colors: { bottom: '#4ade80', right: '#f87171', left: '#60a5fa', top: '#fbbf24' },
};

const SWITCH_LABELS: PadLabels = {
  // Switch 的物理位置：A 在右、B 在下、X 在上、Y 在左（和 Xbox 正好错位，这是最容易按错的地方）
  bottom: 'B',
  right: 'A',
  left: 'Y',
  top: 'X',
  l1: 'L',
  r1: 'R',
  l2: 'ZL',
  r2: 'ZR',
  view: '-',
  menu: '+',
  colors: { bottom: '#e5e7eb', right: '#fb7185', left: '#e5e7eb', top: '#e5e7eb' },
};

export function padLabels(family: PadFamily): PadLabels {
  return family === 'switch' ? SWITCH_LABELS : XBOX_LABELS;
}

/**
 * 播报区里的"从哪个键"也要跟着家族走：Switch 上按的是 B，就不能写成 A。
 * 只处理面键 / 肩键 / VIEW·MENU，其余返回 undefined 交给默认命名。
 */
export function familyBindLabel(bindId: string, family: PadFamily): string | undefined {
  const match = /^btn:(\d+)$/.exec(bindId);
  if (!match) return undefined;
  const index = Number(match[1]);
  const labels = padLabels(family);
  const face = [labels.bottom, labels.right, labels.left, labels.top];
  if (index < 4) return face[index];
  const rest: Record<number, string> = {
    4: labels.l1,
    5: labels.r1,
    6: labels.l2,
    7: labels.r2,
    8: labels.view,
    9: labels.menu,
  };
  return rest[index];
}

export const FAMILY_TITLE: Record<PadFamily, string> = {
  xbox: 'Xbox 布局',
  switch: 'Switch 布局',
  generic: 'Xbox 布局（通用）',
};
