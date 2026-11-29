const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, screen, shell } = require('electron');
const store = require('./config.cjs');
const { KeyboardHook } = require('./hook.cjs');
const { createLocalServer } = require('./server.cjs');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const SMOKE = process.argv.includes('--smoke');
const SHOT = process.argv.includes('--shot');
/** 调试用：启动即开浮窗，方便排查窗口捕获 / 截图 */
const OVERLAY_ARG = process.argv.includes('--overlay');

const DEFAULT_SETTINGS = {
  version: 1,
  presetId: 'nbakol2-pad',
  customPresets: [],
  inputSource: 'pad',
  showPad: true,
  showKeyboard: false,
  showActions: true,
  deadzone: 0.18,
  scale: 1,
  bg: 'transparent',
  accent: 'orange',
  showActionNameOnKey: true,
  locked: true,
  alwaysOnTop: true,
  padIndex: 0,
  equivPresetId: 'nbakol2-key-ol',
  overlayBounds: null,
};

const state = {
  settings: { ...DEFAULT_SETTINGS },
  status: { hook: false, hookMessage: '未启动', serverPort: 0, overlayOpen: false, overlayVisible: false },
};

let mainWin = null;
let overlayWin = null;
let tray = null;
let hook = null;
let server = null;

const iconPath = () => (app.isPackaged ? path.join(process.resourcesPath, 'icon.png') : path.join(__dirname, '..', 'resources', 'icon.png'));
const hookPath = () =>
  app.isPackaged ? path.join(process.resourcesPath, 'KeyHook.exe') : path.join(__dirname, '..', 'native', 'build', 'KeyHook.exe');

function sendToWindows(channel, payload) {
  for (const win of [mainWin, overlayWin]) {
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

function setStatus(patch) {
  state.status = { ...state.status, ...patch, overlayOpen: Boolean(overlayWin), overlayVisible: Boolean(overlayWin && overlayWin.isVisible()) };
  sendToWindows('status', state.status);
  if (server) server.broadcast({ type: 'status', status: state.status });
}

function notifySettings() {
  sendToWindows('settings', state.settings);
  if (server) server.broadcast({ type: 'settings', settings: state.settings });
}

/* ---------------- 键盘监听 ---------------- */
function startHook() {
  if (hook && hook.start()) return;
  if (!hook) {
    hook = new KeyboardHook({
      exePath: hookPath(),
      onKey: (payload) => {
        if (process.env.C2K_LOG_KEYS === '1') console.log('[key]', JSON.stringify(payload));
        sendToWindows('key', payload);
        if (server) server.broadcast({ type: 'key', ...payload });
      },
      onStatus: (ok, message) => setStatus({ hook: ok, hookMessage: message }),
    });
    hook.start();
  }
}

function stopHook() {
  if (hook) hook.stop();
  setStatus({ hook: false, hookMessage: '已暂停' });
}

/* ---------------- 窗口 ---------------- */
function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1180,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#000000',
    title: 'Controller2Key',
    show: false,
    autoHideMenuBar: true,
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  mainWin.loadFile(path.join(DIST_DIR, 'index.html'));
  if (SMOKE) {
    mainWin.webContents.on('console-message', (...args) => console.log('[renderer]', ...args.slice(1)));
    mainWin.webContents.on('did-fail-load', (_e, code, desc) => console.log('[smoke] load-failed', code, desc));
  }
  mainWin.once('ready-to-show', async () => {
    mainWin.show();
    if (SHOT) {
      await captureShots();
      return;
    }
    if (SMOKE) {
      console.log('[smoke] main window ready');
      console.log(`[smoke] settings-file=${store.file}`);
      const cards = await mainWin.webContents
        .executeJavaScript('document.querySelectorAll(".panel").length')
        .catch(() => -1);
      createOverlayWindow();
      console.log(`[smoke] console cards=${cards}`);
      setTimeout(async () => {
        let elements = -1;
        if (overlayWin && !overlayWin.isDestroyed()) {
          elements = await overlayWin.webContents
            .executeJavaScript('document.querySelectorAll(".overlay-card, .ticker").length')
            .catch(() => -1);
        }
        // 端到端验证：主进程 -> IPC -> 渲染进程 -> VK 转 code -> 高亮的键
        sendToWindows('key', { vk: 0x41, extended: false, down: true });
        await new Promise((resolve) => setTimeout(resolve, 250));
        const lastKey = await mainWin.webContents
          .executeJavaScript('window.__c2kLastKey || "none"')
          .catch(() => 'error');
        sendToWindows('key', { vk: 0x41, extended: false, down: false });
        console.log(`[smoke] overlay elements=${elements}`);
        console.log(`[smoke] key-roundtrip=${lastKey}`);
        console.log(`[smoke] status=${JSON.stringify(state.status)}`);
        console.log('[smoke] ok');
        app.quit();
      }, 2000);
    }
  });
  mainWin.on('closed', () => {
    mainWin = null;
    if (!SMOKE) app.quit();
  });
}

/** 仅开发用：把各个界面截成 PNG，方便自检 UI */
async function captureShots() {
  const dir = path.join(__dirname, '..', 'shots');
  fs.mkdirSync(dir, { recursive: true });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const save = async (win, name) => {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, name), image.toPNG());
    console.log('[shot]', name);
  };
  const original = { ...state.settings };

  await wait(900);
  await save(mainWin, 'console-overlay.png');
  const tabs = ['mapping', 'settings', 'help'];
  for (let i = 0; i < tabs.length; i += 1) {
    await mainWin.webContents.executeJavaScript(
      `document.querySelectorAll('.tab')[${i + 1}].click(); true`,
    );
    await wait(600);
    await save(mainWin, `console-${tabs[i]}.png`);
  }

  const fakeId = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
  applyPatch({ bg: 'black', inputSource: 'pad', showPad: true, showKeyboard: false, showActions: true, scale: 1, locked: true });
  createOverlayWindow();
  await wait(900);
  await injectFakePad(fakeId, false);
  await wait(500);
  if (overlayWin) await save(overlayWin, 'overlay-pad.png');

  applyPatch({ bg: 'black', inputSource: 'keyboard', showPad: false, showKeyboard: true });
  recreateOverlayWindow();
  await wait(1200);
  if (overlayWin) await save(overlayWin, 'overlay-keyboard.png');

  // 教学模式：手柄 + 键盘同屏，并伪造一个按下 A / X 的手柄，验证等效键联动
  applyPatch({ bg: 'black', inputSource: 'pad', showPad: true, showKeyboard: true, showActions: true });
  recreateOverlayWindow();
  await wait(900);
  await injectFakePad(fakeId);
  await wait(1000);
  if (overlayWin) await save(overlayWin, 'overlay-teach.png');

  // Switch 手柄：验证 BAYX 错位标签、L/R/ZL/ZR、设备名
  const switchId = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
  await injectFakePad(switchId, false);
  await wait(120);
  await injectFakePad(switchId, true);
  await wait(900);
  if (overlayWin) await save(overlayWin, 'overlay-switch.png');

  // 解锁穿透后的拖动条：整块浮窗可拖，顶部出现虚线提示
  applyPatch({ locked: false });
  recreateOverlayWindow();
  await wait(900);
  if (overlayWin) await save(overlayWin, 'overlay-drag.png');
  applyPatch({ locked: true });

  applyPatch(original);
  console.log('[shot] done');
  app.quit();
}

async function injectFakePad(id, pressed = true) {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const payload = JSON.stringify(id);
  await overlayWin.webContents.executeJavaScript(`(() => {
    const id = ${payload};
    const down = ${pressed ? 'true' : 'false'};
    const on = (i) => down && (i === 0 || i === 2);
    const buttons = Array.from({ length: 17 }, (_, i) => ({
      pressed: on(i),
      value: on(i) ? 1 : 0,
      touched: false,
    }));
    window.__c2kFakePad = {
      connected: true,
      id,
      index: 0,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons,
      timestamp: performance.now(),
    };
    if (!window.__c2kFakePadHooked) {
      navigator.getGamepads = () => [window.__c2kFakePad, null, null, null];
      window.__c2kFakePadHooked = true;
    }
    return true;
  })()`);
}

/** 把窗口框裁进当前显示器工作区，保证浮窗不会跑到屏幕外面去 */
function clampToWorkArea(bounds) {
  const display = screen.getDisplayMatching(bounds) || screen.getPrimaryDisplay();
  const area = display.workArea;
  const width = Math.min(bounds.width, area.width);
  const height = Math.min(bounds.height, area.height);
  return {
    width,
    height,
    x: Math.round(Math.min(Math.max(bounds.x, area.x), area.x + area.width - width)),
    y: Math.round(Math.min(Math.max(bounds.y, area.y), area.y + area.height - height)),
  };
}

function defaultOverlayBounds() {
  const area = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(area.x + area.width - 520),
    y: Math.round(area.y + area.height - 300),
    width: 480,
    height: 240,
  };
}

function createOverlayWindow() {
  if (overlayWin) return overlayWin;
  const bounds = clampToWorkArea(state.settings.overlayBounds || defaultOverlayBounds());
  const transparent = state.settings.bg === 'transparent';

  overlayWin = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent,
    backgroundColor: transparent ? '#00000000' : state.settings.bg === 'chroma' ? '#00b140' : '#000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    alwaysOnTop: state.settings.alwaysOnTop,
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setIgnoreMouseEvents(state.settings.locked, { forward: true });
  overlayWin.loadFile(path.join(DIST_DIR, 'index.html'), { hash: 'overlay' });
  overlayWin.once('ready-to-show', () => {
    if (!overlayWin) return;
    overlayWin.showInactive();
    setStatus({});
  });

  let moveTimer = null;
  overlayWin.on('move', () => {
    if (!overlayWin) return;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!overlayWin) return;
      state.settings.overlayBounds = clampToWorkArea(overlayWin.getBounds());
      store.save(state.settings);
    }, 400);
  });

  overlayWin.on('closed', () => {
    overlayWin = null;
    setStatus({});
  });

  // 渲染进程崩溃时自动恢复，别让直播间突然没有浮窗
  overlayWin.webContents.on('render-process-gone', () => {
    if (overlayWin && !overlayWin.isDestroyed()) {
      overlayWin.reload();
    }
  });

  return overlayWin;
}

function destroyOverlayWindow() {
  if (!overlayWin) return;
  const win = overlayWin;
  overlayWin = null;
  if (!win.isDestroyed()) win.destroy();
  setStatus({});
}

function recreateOverlayWindow() {
  if (!overlayWin) return;
  const bounds = overlayWin.getBounds();
  state.settings.overlayBounds = bounds;
  destroyOverlayWindow();
  createOverlayWindow();
}

function applyRuntime(previous) {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.setAlwaysOnTop(state.settings.alwaysOnTop, 'screen-saver');
    overlayWin.setIgnoreMouseEvents(state.settings.locked, { forward: true });
  }
  if (overlayWin && previous && previous.bg !== state.settings.bg) {
    recreateOverlayWindow();
  }
  if (state.settings.inputSource === 'pad') stopHook();
  else startHook();
  if (tray) tray.setContextMenu(buildTrayMenu());
  setStatus({});
}

function applyPatch(patch) {
  const previous = { ...state.settings };
  const next = { ...state.settings, ...(patch && typeof patch === 'object' ? patch : {}) };
  if (typeof next.scale === 'number') next.scale = Math.min(2.2, Math.max(0.6, next.scale));
  if (typeof next.deadzone === 'number') next.deadzone = Math.min(0.45, Math.max(0.02, next.deadzone));
  if (!['transparent', 'black', 'chroma'].includes(next.bg)) next.bg = 'transparent';
  if (!['orange', 'cyan', 'violet'].includes(next.accent)) next.accent = 'orange';
  state.settings = next;
  store.save(next);
  applyRuntime(previous);
  notifySettings();
  return state.settings;
}

/* ---------------- 托盘 & 快捷键 ---------------- */
function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Controller2Key 控制台', click: () => showMainWindow() },
    { type: 'separator' },
    {
      label: overlayWin ? '关闭浮窗' : '开启浮窗',
      click: () => (overlayWin ? destroyOverlayWindow() : createOverlayWindow()),
    },
    {
      label: state.settings.locked ? '解锁鼠标穿透（解锁后才能拖动浮窗）' : '锁定鼠标穿透',
      click: () => applyPatch({ locked: !state.settings.locked }),
    },
    {
      label: '浮窗回到右下角',
      click: () => {
        if (!overlayWin || overlayWin.isDestroyed()) return;
        const bounds = clampToWorkArea(defaultOverlayBounds());
        overlayWin.setBounds(bounds);
        state.settings.overlayBounds = bounds;
        store.save(state.settings);
      },
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]);
}

function createTray() {
  try {
    const image = nativeImage.createFromPath(iconPath());
    tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image.resize({ width: 20, height: 20 }));
    tray.setToolTip('Controller2Key · 直播操作显示');
    tray.setContextMenu(buildTrayMenu());
    tray.on('double-click', () => showMainWindow());
  } catch {
    tray = null;
  }
}

function showMainWindow() {
  if (!mainWin) {
    createMainWindow();
    return;
  }
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function registerShortcuts() {
  const register = (accelerator, handler) => {
    try {
      globalShortcut.register(accelerator, handler);
    } catch {
      /* 被别的软件占用了就算了 */
    }
  };
  register('Control+Shift+F', () => {
    if (!overlayWin) {
      createOverlayWindow();
      return;
    }
    if (overlayWin.isVisible()) overlayWin.hide();
    else overlayWin.showInactive();
    setStatus({});
  });
  register('Control+Shift+L', () => applyPatch({ locked: !state.settings.locked }));
}

/* ---------------- IPC ---------------- */
function registerIpc() {
  ipcMain.handle('settings:get', () => state.settings);
  ipcMain.handle('settings:patch', (_event, patch) => applyPatch(patch));
  ipcMain.handle('status:get', () => state.status);
  ipcMain.handle('overlay:open', () => {
    createOverlayWindow();
    return true;
  });
  ipcMain.handle('overlay:close', () => {
    destroyOverlayWindow();
    return true;
  });
  ipcMain.handle('overlay:toggle', () => {
    if (overlayWin) destroyOverlayWindow();
    else createOverlayWindow();
    return true;
  });
  ipcMain.handle('overlay:locked', (_event, locked) => {
    if (overlayWin && !overlayWin.isDestroyed()) overlayWin.setIgnoreMouseEvents(Boolean(locked), { forward: true });
    return true;
  });
  ipcMain.handle('overlay:resize', (_event, size) => {
    if (!overlayWin || overlayWin.isDestroyed() || !size) return false;
    const width = Math.max(80, Math.round(size.width || 0));
    const height = Math.max(60, Math.round(size.height || 0));
    const bounds = overlayWin.getBounds();
    if (Math.abs(bounds.width - width) < 2 && Math.abs(bounds.height - height) < 2) return true;
    // 内容变宽/变高时往左、往上撑，保证整块浮窗留在屏幕里，别把键盘挤出屏幕
    const next = clampToWorkArea({ x: bounds.x, y: bounds.y, width, height });
    overlayWin.setBounds(next);
    state.settings.overlayBounds = next;
    store.save(state.settings);
    return true;
  });
  ipcMain.handle('overlay:reset', () => {
    if (!overlayWin || overlayWin.isDestroyed()) return false;
    const bounds = clampToWorkArea(defaultOverlayBounds());
    overlayWin.setBounds(bounds);
    state.settings.overlayBounds = bounds;
    store.save(state.settings);
    return true;
  });
  ipcMain.handle('app:open-overlay-browser', () => {
    if (!state.status.serverPort) return false;
    shell.openExternal(`http://127.0.0.1:${state.status.serverPort}/#overlay`);
    return true;
  });
  ipcMain.handle('app:quit', () => {
    app.quit();
    return true;
  });
}

/* ---------------- 启动 ---------------- */
const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.whenReady().then(async () => {
    store.init();
    const saved = store.load();
    state.settings = { ...DEFAULT_SETTINGS, ...(saved || {}) };
    if (state.settings.bg !== 'transparent' && state.settings.bg !== 'black' && state.settings.bg !== 'chroma') {
      state.settings.bg = 'transparent';
    }

    registerIpc();
    createMainWindow();
    createTray();
    registerShortcuts();
    if (state.settings.inputSource !== 'pad') startHook();
    if (OVERLAY_ARG) createOverlayWindow();

    server = createLocalServer({
      distDir: DIST_DIR,
      getSettings: () => state.settings,
      patchSettings: (patch) => applyPatch(patch),
      getStatus: () => state.status,
    });
    const port = await server.start(17800);
    setStatus({ serverPort: port });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (hook) hook.stop();
    if (server) server.close();
  });
}


