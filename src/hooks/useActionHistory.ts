import { useEffect, useRef, useState } from 'react';

export interface ActionItem {
  id: string;
  action: string;
  ts: number;
}

/** 收集"新按下"的动作，做一个类似击杀播报的滚动列表 */
export function useActionHistory(
  actions: Array<{ action: string; bindId: string }>,
  max = 5,
  ttl = 1800,
): ActionItem[] {
  const [items, setItems] = useState<ActionItem[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (!actions.length) return;
    const now = Date.now();
    const current = itemsRef.current;
    let changed = false;
    let next = [...current];

    for (const action of actions) {
      const index = next.findIndex((item) => item.id === action.bindId);
      if (index === -1) {
        next.unshift({ id: action.bindId, action: action.action, ts: now });
        changed = true;
      } else if (next[index].action !== action.action) {
        next[index] = { ...next[index], action: action.action, ts: now };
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
      const alive = current.filter((item) => now - item.ts < ttl);
      if (alive.length !== current.length) setItems(alive);
    }, 250);
    return () => window.clearInterval(timer);
  }, [ttl]);

  return items;
}
