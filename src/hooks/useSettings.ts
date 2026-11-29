import { useEffect, useRef, useState } from 'react';
import { bridge } from '../lib/bridge';
import { normalizeSettings } from '../lib/mapping';
import type { Settings } from '../lib/types';

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => normalizeSettings(null));
  const [ready, setReady] = useState(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    let disposed = false;
    bridge
      .getSettings()
      .then((s) => {
        if (disposed) return;
        setSettings(normalizeSettings(s));
        setReady(true);
      })
      .catch(() => setReady(true));

    const off = bridge.onSettings((s) => {
      setSettings((prev) => (shallowEqual(prev, s) ? prev : normalizeSettings(s)));
    });
    return () => {
      disposed = true;
      off();
    };
  }, []);

  const patch = async (partial: Partial<Settings>) => {
    const next = normalizeSettings({ ...settingsRef.current, ...partial });
    setSettings(next);
    try {
      const saved = await bridge.saveSettings(next);
      setSettings(normalizeSettings(saved));
    } catch {
      /* 保存失败时保留本地状态 */
    }
    return next;
  };

  return { settings, ready, patch };
}

function shallowEqual(a: Settings, b: Settings): boolean {
  if (a === b) return true;
  const keys = Object.keys(b) as Array<keyof Settings>;
  for (const key of keys) {
    if (key === 'customPresets') {
      if (JSON.stringify(a.customPresets) !== JSON.stringify(b.customPresets)) return false;
      continue;
    }
    if (a[key] !== b[key]) return false;
  }
  return true;
}
