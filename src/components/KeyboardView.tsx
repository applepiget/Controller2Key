import { keyLabel } from '../lib/keycodes';
import type { Preset } from '../lib/types';

interface Props {
  preset?: Preset;
  activeKeys: Set<string>;
  showActionName: boolean;
  showNumpad: boolean;
}

interface KeyDef {
  code: string;
  w?: number;
}

const ROWS: KeyDef[][] = [
  [{ code: 'Escape', w: 1.25 }, { code: 'Digit1' }, { code: 'Digit2' }, { code: 'Digit3' }, { code: 'Digit4' }, { code: 'Digit5' }, { code: 'Digit6' }, { code: 'Digit7' }, { code: 'Digit8' }, { code: 'Digit9' }, { code: 'Digit0' }, { code: 'Minus' }, { code: 'Equal' }, { code: 'Backspace', w: 1.7 }],
  [{ code: 'Tab', w: 1.45 }, { code: 'KeyQ' }, { code: 'KeyW' }, { code: 'KeyE' }, { code: 'KeyR' }, { code: 'KeyT' }, { code: 'KeyY' }, { code: 'KeyU' }, { code: 'KeyI' }, { code: 'KeyO' }, { code: 'KeyP' }, { code: 'BracketLeft' }, { code: 'BracketRight' }, { code: 'Backslash', w: 1.2 }],
  [{ code: 'CapsLock', w: 1.6 }, { code: 'KeyA' }, { code: 'KeyS' }, { code: 'KeyD' }, { code: 'KeyF' }, { code: 'KeyG' }, { code: 'KeyH' }, { code: 'KeyJ' }, { code: 'KeyK' }, { code: 'KeyL' }, { code: 'Semicolon' }, { code: 'Quote' }, { code: 'Enter', w: 1.9 }],
  [{ code: 'ShiftLeft', w: 2.1 }, { code: 'KeyZ' }, { code: 'KeyX' }, { code: 'KeyC' }, { code: 'KeyV' }, { code: 'KeyB' }, { code: 'KeyN' }, { code: 'KeyM' }, { code: 'Comma' }, { code: 'Period' }, { code: 'Slash' }, { code: 'ShiftRight', w: 2.3 }],
  [{ code: 'ControlLeft', w: 1.25 }, { code: 'MetaLeft', w: 1.1 }, { code: 'AltLeft', w: 1.1 }, { code: 'Space', w: 5.5 }, { code: 'AltRight', w: 1.1 }, { code: 'MetaRight', w: 1.1 }, { code: 'ControlRight', w: 1.25 }],
];

/** 方向键单独排：上排只有 ↑，下排 ← ↓ →，和常见键盘一致 */
const ARROWS: KeyDef[][] = [
  [{ code: 'ArrowUp' }],
  [{ code: 'ArrowLeft' }, { code: 'ArrowDown' }, { code: 'ArrowRight' }],
];

const NUMPAD: KeyDef[][] = [
  [{ code: 'NumpadDivide' }, { code: 'NumpadMultiply' }, { code: 'NumpadSubtract' }],
  [{ code: 'Numpad7' }, { code: 'Numpad8' }, { code: 'Numpad9' }, { code: 'NumpadAdd' }],
  [{ code: 'Numpad4' }, { code: 'Numpad5' }, { code: 'Numpad6' }],
  [{ code: 'Numpad1' }, { code: 'Numpad2' }, { code: 'Numpad3' }],
  [{ code: 'Numpad0', w: 2 }, { code: 'NumpadDecimal' }],
];

export function KeyboardView({ preset, activeKeys, showActionName, showNumpad }: Props) {
  const actionOf = new Map<string, string>();
  if (preset) {
    for (const bind of preset.binds) {
      if (bind.key && !actionOf.has(bind.key)) actionOf.set(bind.key, bind.action);
    }
  }

  const renderKey = (key: KeyDef) => {
    const active = activeKeys.has(key.code);
    const action = actionOf.get(key.code);
    return (
      <div
        key={key.code}
        className={`kb-key ${active ? 'active' : ''} ${action ? 'mapped' : ''}`}
        style={{ width: `calc(${key.w ?? 1} * var(--key-unit))` }}
      >
        <span className="kb-key-label">{keyLabel(key.code)}</span>
        {showActionName && action && <span className="kb-key-action">{action}</span>}
      </div>
    );
  };

  return (
    <div className="kb-wrap">
      <div className="kb-main">
        {ROWS.map((row, index) => (
          <div className="kb-row" key={index}>
            {row.map(renderKey)}
          </div>
        ))}
      </div>
      <div className="kb-arrows">
        {ARROWS.map((arrowRow, arrowIndex) => (
          <div className="kb-row" key={arrowIndex}>
            {arrowIndex === 0 && <div className="kb-spacer" />}
            {arrowRow.map(renderKey)}
            {arrowIndex === 0 && <div className="kb-spacer" />}
          </div>
        ))}
      </div>
      {showNumpad && (
        <div className="kb-numpad">
          {NUMPAD.map((row, index) => (
            <div className="kb-row" key={index}>
              {row.map(renderKey)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
