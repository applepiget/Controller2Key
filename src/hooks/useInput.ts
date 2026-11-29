import { useEffect, useRef, useState } from 'react';
import { bridge } from '../lib/bridge';
import { vkToCode } from '../lib/keycodes';
import { EMPTY_PAD, padChanged, readPad, type PadSnapshot } from '../lib/pad';

/** 逐帧读取手柄状态；只在有明显变化时才触发 React 更新，避免 60fps 全量重渲染 */
export function useGamepad(padIndex: number): PadSnapshot {
  const [pad, setPad] = useState<PadSnapshot>(EMPTY_PAD);
  const padRef = useRef(pad);
  padRef.current = pad;

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      let chosen: Gamepad | null = null;
      for (const gp of list) {
        if (gp && gp.connected) {
          chosen = gp;
          break;
        }
      }
      const specific = list[padIndex];
      if (specific && specific.connected) chosen = specific;

      const next = readPad(chosen);
      if (padChanged(padRef.current, next)) {
        padRef.current = next;
        setPad(next);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [padIndex]);

  return pad;
}

/**
 * 当前按下的物理键集合。
 * 桌面端：全局键盘钩子（游戏在前台也能收到）；浏览器端或钩子未启动时退化为窗口内监听。
 */
export function usePressedKeys(): { keys: Set<string>; hookAlive: boolean } {
  const [keys, setKeys] = useState<Set<string>>(() => new Set());
  const [hookAlive, setHookAlive] = useState(false);
  const keysRef = useRef(keys);
  keysRef.current = keys;

  const apply = (code: string, down: boolean) => {
    (window as unknown as Record<string, unknown>).__c2kLastKey = `${code}:${down ? 1 : 0}`;
    const current = keysRef.current;
    const has = current.has(code);
    if (down === has) return;
    const next = new Set(current);
    if (down) next.add(code);
    else next.delete(code);
    keysRef.current = next;
    setKeys(next);
  };

  useEffect(() => {
    const offKey = bridge.onKey((payload) => {
      const code = vkToCode(payload.vk, payload.extended);
      if (!code) return;
      apply(code, payload.down);
    });

    const offStatus = bridge.onStatus((status) => setHookAlive(status.hook));
    bridge
      .getStatus()
      .then((status) => setHookAlive(status.hook))
      .catch(() => undefined);

    const onDown = (event: KeyboardEvent) => {
      if (event.code === 'Unidentified') return;
      apply(event.code, true);
    };
    const onUp = (event: KeyboardEvent) => apply(event.code, false);
    const onBlur = () => {
      keysRef.current = new Set();
      setKeys(new Set());
    };

    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', onBlur);

    return () => {
      offKey();
      offStatus();
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return { keys, hookAlive };
}
