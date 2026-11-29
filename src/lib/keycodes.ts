/**
 * 键盘 code <-> Windows 虚拟键码(VK) 互转。
 * 全局键盘钩子只上报 (vk, extended)，其余地方一律使用 KeyboardEvent.code，
 * 这样"映射方案、显示、测试"都只有一套标识。
 */

const CODE_TO_VK: Record<string, number> = {
  Backspace: 0x08,
  Tab: 0x09,
  Enter: 0x0d,
  Escape: 0x1b,
  Space: 0x20,
  CapsLock: 0x14,
  Minus: 0xbd,
  Equal: 0xbb,
  BracketLeft: 0xdb,
  BracketRight: 0xdd,
  Backslash: 0xdc,
  Semicolon: 0xba,
  Quote: 0xde,
  Comma: 0xbc,
  Period: 0xbe,
  Slash: 0xbf,
  Backquote: 0xc0,
  ShiftLeft: 0xa0,
  ShiftRight: 0xa1,
  ControlLeft: 0xa2,
  ControlRight: 0xa3,
  AltLeft: 0xa4,
  AltRight: 0xa5,
  MetaLeft: 0x5b,
  MetaRight: 0x5c,
  ArrowLeft: 0x25,
  ArrowUp: 0x26,
  ArrowRight: 0x27,
  ArrowDown: 0x28,
  Insert: 0x2d,
  Delete: 0x2e,
  Home: 0x24,
  End: 0x23,
  PageUp: 0x21,
  PageDown: 0x22,
  NumpadEnter: 0x0d,
  NumpadMultiply: 0x6a,
  NumpadAdd: 0x6b,
  NumpadSubtract: 0x6d,
  NumpadDecimal: 0x6e,
  NumpadDivide: 0x6f,
};

for (let i = 0; i < 26; i += 1) {
  CODE_TO_VK[`Key${String.fromCharCode(65 + i)}`] = 0x41 + i;
}
for (let d = 0; d <= 9; d += 1) {
  CODE_TO_VK[`Digit${d}`] = 0x30 + d;
  CODE_TO_VK[`Numpad${d}`] = 0x60 + d;
}
for (let f = 1; f <= 12; f += 1) {
  CODE_TO_VK[`F${f}`] = 0x6f + f;
}

/** 需要 extended 标记的键（左右区分或与数字小键盘同 VK） */
const EXTENDED_CODES = new Set([
  'ArrowLeft',
  'ArrowUp',
  'ArrowRight',
  'ArrowDown',
  'Insert',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'NumpadEnter',
  'NumpadDivide',
]);

export function codeToVk(code: string): number | undefined {
  return CODE_TO_VK[code];
}

export function isExtendedCode(code: string): boolean {
  return EXTENDED_CODES.has(code);
}

/** 数字小键盘在 NumLock 关闭时会退还成方向键 VK，这里按 VK + extended 还原 */
const NUMPAD_ARROW: Record<number, string> = {
  0x25: 'Numpad4',
  0x26: 'Numpad8',
  0x27: 'Numpad6',
  0x28: 'Numpad2',
};

export function vkToCode(vk: number, extended = false): string | undefined {
  if (vk === 0x0d) return extended ? 'NumpadEnter' : 'Enter';
  if (vk >= 0x41 && vk <= 0x5a) return `Key${String.fromCharCode(vk)}`;
  if (vk >= 0x30 && vk <= 0x39) return `Digit${vk - 0x30}`;
  if (vk >= 0x60 && vk <= 0x69) return `Numpad${vk - 0x60}`;
  if (vk >= 0x70 && vk <= 0x7b) return `F${vk - 0x6f}`;
  if (NUMPAD_ARROW[vk] && !extended) return NUMPAD_ARROW[vk];
  const direct = Object.keys(CODE_TO_VK).find(
    (code) => CODE_TO_VK[code] === vk && isExtendedCode(code) === extended,
  );
  if (direct) return direct;
  const fallback = Object.keys(CODE_TO_VK).find((code) => CODE_TO_VK[code] === vk);
  return fallback;
}

const LABELS: Record<string, string> = {
  Space: '空格',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Alt',
  MetaLeft: 'Win',
  MetaRight: 'Win',
  Enter: '回车',
  NumpadEnter: '小回车',
  Escape: 'Esc',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Backspace: '退格',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  NumpadAdd: '+',
  NumpadSubtract: '-',
  NumpadMultiply: '*',
  NumpadDivide: '/',
  NumpadDecimal: '.',
};

export function keyLabel(code: string): string {
  if (LABELS[code]) return LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) {
    const rest = code.slice(6);
    if (/^[0-9]$/.test(rest)) return rest;
    return rest;
  }
  return code;
}
