import { useEffect, useRef, useState } from 'react';
import { keyLabel } from '../lib/keycodes';
import { describeBind, isButtonPressed, parseBindId, type PadSnapshot } from '../lib/pad';
import type { Bind, Preset } from '../lib/types';

interface Props {
  preset: Preset;
  pad: PadSnapshot;
  onChange: (binds: Bind[]) => void;
}

export function MappingTable({ preset, pad, onChange }: Props) {
  const [capture, setCapture] = useState<number | null>(null);
  const prevPad = useRef<PadSnapshot>(pad);
  const bindsRef = useRef(preset.binds);
  bindsRef.current = preset.binds;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const applyCapture = (index: number, bindId: string) => {
    const parsed = parseBindId(bindId);
    if (!parsed) return;
    const current = bindsRef.current;
    const base = current[index];
    if (!base) return;
    const next: Bind[] = current
      .map((bind, i) =>
        i === index
          ? { id: bindId, action: base.action, ...(parsed.type === 'key' ? { key: parsed.code } : {}) }
          : bind,
      )
      .filter((bind, i) => i === index || bind.id !== bindId);
    onChangeRef.current(next);
    setCapture(null);
  };

  // 键盘方案：直接监听下一次按键
  useEffect(() => {
    if (capture === null || preset.kind !== 'keyboard') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      applyCapture(capture, `key:${event.code}`);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capture, preset.kind]);

  // 手柄方案：检测"从松到按"的那一下
  useEffect(() => {
    if (capture === null || preset.kind !== 'pad') {
      prevPad.current = pad;
      return;
    }
    const previous = prevPad.current;
    prevPad.current = pad;
    for (let index = 0; index < 16; index += 1) {
      if (isButtonPressed(pad, index) && !isButtonPressed(previous, index)) {
        applyCapture(capture, `btn:${index}`);
        return;
      }
    }
    for (let axis = 0; axis < 4; axis += 1) {
      const value = pad.axes[axis] ?? 0;
      const old = previous.axes[axis] ?? 0;
      if (Math.abs(value) > 0.45 && Math.abs(old) <= 0.45) {
        applyCapture(capture, `axis:${axis}:${value < 0 ? '-' : '+'}`);
        return;
      }
    }
  }, [pad, capture, preset.kind]);

  useEffect(() => {
    if (capture === null) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.code === 'Escape') setCapture(null);
    };
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, [capture]);

  const update = (index: number, patch: Partial<Bind>) => {
    onChange(preset.binds.map((bind, i) => (i === index ? { ...bind, ...patch } : bind)));
  };

  const remove = (index: number) => {
    onChange(preset.binds.filter((_, i) => i !== index));
  };

  const addRow = () => {
    const row: Bind = {
      id: preset.kind === 'keyboard' ? 'key:Space' : 'btn:0',
      action: '',
      ...(preset.kind === 'keyboard' ? { key: 'Space' } : {}),
    };
    onChange([...preset.binds, row]);
    setCapture(preset.binds.length);
  };

  return (
    <div className="mapping">
      <div className="mapping-head">
        <div>
          <h3>按键映射</h3>
          <p className={capture !== null ? 'capture-hint active' : 'capture-hint'}>
            {capture === null
              ? '点「输入」格可以现场学习：手柄方案按手柄键，键盘方案按键盘键'
              : preset.kind === 'pad'
                ? '请按手柄按键或推一下摇杆…（Esc 取消）'
                : '请按键盘按键…（Esc 取消）'}
          </p>
        </div>
        <div className="mapping-actions">
          <button type="button" className="btn ghost" onClick={addRow}>
            + 添加一行
          </button>
        </div>
      </div>

      <div className="mapping-table">
        <div className="mapping-row head">
          <span>输入</span>
          <span>键盘键</span>
          <span>游戏动作</span>
          <span />
        </div>
        {preset.binds.map((bind, index) => {
          const parsed = parseBindId(bind.id);
          return (
            <div key={`${index}-${bind.id}`} className={`mapping-row ${capture === index ? 'capturing' : ''}`}>
              <button type="button" className="input-cell" onClick={() => setCapture(index)}>
                {capture === index ? '按下按键…' : describeBind(bind.id)}
              </button>
              <span className="key-chip">
                {parsed?.type === 'key' ? keyLabel(parsed.code) : bind.key ? keyLabel(bind.key) : '—'}
              </span>
              <input
                className="text-input"
                value={bind.action}
                placeholder="例如：投篮 / 冲刺"
                onChange={(event) => update(index, { action: event.target.value })}
              />
              <button type="button" className="btn tiny danger" onClick={() => remove(index)} title="删除">
                ✕
              </button>
            </div>
          );
        })}
        {preset.binds.length === 0 && <div className="empty-row">还没有任何映射，点「添加一行」开始</div>}
      </div>
    </div>
  );
}
