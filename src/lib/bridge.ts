import type { Settings, StatusPayload } from './types';

export interface KeyPayload {
  vk: number;
  extended: boolean;
  down: boolean;
}

export interface Bridge {
  desktop: boolean;
  overlay: boolean;
  getSettings(): Promise<Settings>;
  saveSettings(patch: Partial<Settings>): Promise<Settings>;
  onSettings(cb: (s: Settings) => void): () => void;
  onKey(cb: (e: KeyPayload) => void): () => void;
  onStatus(cb: (s: StatusPayload) => void): () => void;
  getStatus(): Promise<StatusPayload>;
  openOverlay(): void;
  closeOverlay(): void;
  toggleOverlay(): void;
  setLocked(locked: boolean): void;
  resizeOverlay(width: number, height: number): void;
  resetOverlay(): void;
  openInBrowser(): void;
  quit(): void;
}

export const isOverlayRoute = () => window.location.hash.replace('#', '') === 'overlay';

const EMPTY_STATUS: StatusPayload = {
  hook: false,
  hookMessage: '未启动',
  serverPort: 0,
  overlayOpen: false,
  overlayVisible: false,
};

declare global {
  interface Window {
    c2k?: {
      desktop: boolean;
      invoke: (channel: string, payload?: unknown) => Promise<unknown>;
      on: (channel: string, cb: (payload: unknown) => void) => () => void;
    };
  }
}

function createDesktopBridge(): Bridge {
  const api = window.c2k!;
  const on = (channel: string, cb: (payload: unknown) => void) => api.on(channel, cb);
  return {
    desktop: true,
    overlay: isOverlayRoute(),
    getSettings: async () => (await api.invoke('settings:get')) as Settings,
    saveSettings: async (patch) => (await api.invoke('settings:patch', patch)) as Settings,
    onSettings: (cb) => on('settings', (p) => cb(p as Settings)),
    onKey: (cb) => on('key', (p) => cb(p as KeyPayload)),
    onStatus: (cb) => on('status', (p) => cb(p as StatusPayload)),
    getStatus: async () => (await api.invoke('status:get')) as StatusPayload,
    openOverlay: () => void api.invoke('overlay:open'),
    closeOverlay: () => void api.invoke('overlay:close'),
    toggleOverlay: () => void api.invoke('overlay:toggle'),
    setLocked: (locked) => void api.invoke('overlay:locked', locked),
    resizeOverlay: (width, height) => void api.invoke('overlay:resize', { width, height }),
    resetOverlay: () => void api.invoke('overlay:reset'),
    openInBrowser: () => void api.invoke('app:open-overlay-browser'),
    quit: () => void api.invoke('app:quit'),
  };
}

/** 浏览器 / OBS 浏览器源模式：一切通过本地 WS + HTTP */
function createWebBridge(): Bridge {
  const listeners = new Set<(s: Settings) => void>();
  const keyListeners = new Set<(e: KeyPayload) => void>();
  const statusListeners = new Set<(s: StatusPayload) => void>();
  let socket: WebSocket | null = null;
  let status: StatusPayload = { ...EMPTY_STATUS };
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';

  const connect = () => {
    try {
      socket = new WebSocket(`${protocol}://${window.location.host}/ws`);
    } catch {
      return;
    }
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as Record<string, unknown>;
        if (data.type === 'settings') listeners.forEach((cb) => cb(data.settings as Settings));
        if (data.type === 'key') keyListeners.forEach((cb) => cb(data as unknown as KeyPayload));
        if (data.type === 'status') {
          status = data.status as StatusPayload;
          statusListeners.forEach((cb) => cb(status));
        }
      } catch {
        /* 忽略非法帧 */
      }
    };
    socket.onclose = () => {
      socket = null;
      window.setTimeout(connect, 2000);
    };
  };

  connect();

  return {
    desktop: false,
    overlay: isOverlayRoute(),
    getSettings: async () => (await fetch('/api/settings')).json() as Promise<Settings>,
    saveSettings: async (patch) => {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return (await res.json()) as Settings;
    },
    onSettings: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    onKey: (cb) => {
      keyListeners.add(cb);
      return () => keyListeners.delete(cb);
    },
    onStatus: (cb) => {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },
    getStatus: async () => status,
    openOverlay: () => {
      window.open(`${window.location.pathname}#overlay`, 'c2k-overlay', 'width=900,height=300');
    },
    closeOverlay: () => window.close(),
    toggleOverlay: () => window.open(`${window.location.pathname}#overlay`, 'c2k-overlay'),
    setLocked: () => undefined,
    resizeOverlay: () => undefined,
    resetOverlay: () => undefined,
    openInBrowser: () => undefined,
    quit: () => window.close(),
  };
}

export const bridge: Bridge = window.c2k?.desktop ? createDesktopBridge() : createWebBridge();
