import { useEffect, useRef, useState } from 'react';

export interface ActionItem {
  id: string;
  action: string;
  /** 手柄动作对应的等效键盘键（KeyboardEvent.code），教学用 */
  hintKey?: string;
  source?: 'pad' | 'keyboard';
  ts: number;
}

/** 收集"新按下"的动作，做一个类似击杀播报的滚动列表 */
export function useActionHistory(
  actions: Array<{ action: string; bindId: string; source?: 'pad' | 'keyboard'; hintKey?: string }>,
  max = 5,
  ttl = 1800,
): ActionItem[] {
  const [items, setItems] = useState<ActionItem[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    if (!actions.length) return;
    const now = Date.now();
    const current = itemsRef.current;
    let changed = false;
    let next = [...current];

    for (const action of actions) {
      const index = next.findIndex((item) => item.id === action.bindId);
      if (index === -1) {
        next.unshift({ id: action.bindId, action: action.action, hintKey: action.hintKey, source: action.source, ts: now });
        changed = true;
      } else if (
        next[index].action !== action.action ||
        next[index].hintKey !== action.hintKey
      ) {
        next[index] = { ...next[index], action: action.action, hintKey: action.hintKey, ts: now };
        changed = true;
      }
    }

    if (changed) {
      next = next.slice(0, max);
      setItems(next);
    }
  }, [actions, max]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const current = itemsRef.current;
      if (!current.length) return;
      const held = new Set(actionsRef.current.map((action) => action.bindId));
      const alive: ActionItem[] = [];
      let changed = false;
      for (const item of current) {
        if (held.has(item.id)) {
          // 仍按着就保活，别让播报在按住时消失
          if (now - item.ts > 400) {
            alive.push({ ...item, ts: now });
            changed = true;
          } else {
            alive.push(item);
          }
        } else if (now - item.ts < ttl) {
          alive.push(item);
        } else {
          changed = true;
        }
      }
      if (changed) setItems(alive);
    }, 250);
    return () => window.clearInterval(timer);
  }, [ttl]);

  return items;
}
