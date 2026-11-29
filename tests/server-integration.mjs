/**
 * 本地服务（OBS 浏览器源）集成测试：
 * node tests/server.test.mjs
 * 覆盖：静态页面、GET/POST 设置、WebSocket 握手与推送、端口占用时自动换端口。
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createLocalServer } = require('../electron/server.cjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

let settings = { presetId: 'nbakol2-pad', scale: 1, bg: 'transparent', locked: true };
const status = { hook: true, hookMessage: 'ok', serverPort: 0, overlayOpen: false, overlayVisible: false };

const server = createLocalServer({
  distDir,
  getSettings: () => settings,
  patchSettings: (patch) => {
    settings = { ...settings, ...patch };
    return settings;
  },
  getStatus: () => status,
});

const port = await server.start(17800);
assert.ok(port > 0, '服务应成功监听');
status.serverPort = port;
console.log('port =', port);

// 1. 静态页面
const page = await fetch(`http://127.0.0.1:${port}/`);
const html = await page.text();
assert.equal(page.status, 200);
assert.match(html, /<div id="root">/, '/ 应返回 index.html');

// 2. 资源文件
const assetMatch = html.match(/src="\.\/(assets\/[^"]+)"/);
if (assetMatch) {
  const asset = await fetch(`http://127.0.0.1:${port}/${assetMatch[1]}`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type'), /javascript/);
}

// 3. GET 设置
const got = await (await fetch(`http://127.0.0.1:${port}/api/settings`)).json();
assert.equal(got.presetId, 'nbakol2-pad');

// 4. WebSocket：握手后应立刻收到 settings + status
const messages = [];
const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
await new Promise((resolve, reject) => {
  ws.onmessage = (event) => {
    messages.push(JSON.parse(event.data));
    if (messages.length >= 2) resolve();
  };
  ws.onerror = () => reject(new Error('ws 连接失败'));
  setTimeout(() => reject(new Error('ws 首帧超时')), 3000);
});
assert.equal(messages[0].type, 'settings');
assert.equal(messages[1].type, 'status');
assert.equal(messages[1].status.serverPort, port);

// 5. POST 设置应写入并广播
const patched = await (
  await fetch(`http://127.0.0.1:${port}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scale: 1.4 }),
  })
).json();
assert.equal(patched.scale, 1.4);

// 6. 广播按键事件，客户端应收到
const keyPromise = new Promise((resolve, reject) => {
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'key') resolve(data);
  };
  setTimeout(() => reject(new Error('按键广播超时')), 3000);
});
server.broadcast({ type: 'key', vk: 65, extended: false, down: true });
const keyEvent = await keyPromise;
assert.equal(keyEvent.vk, 65);
assert.equal(keyEvent.down, true);

// 7. 端口被占用时自动换端口
const second = createLocalServer({
  distDir,
  getSettings: () => settings,
  patchSettings: (p) => p,
  getStatus: () => status,
});
const secondPort = await second.start(port);
assert.ok(secondPort > port, '同端口占用时应顺延到下一个端口');

// 8. 非法 JSON 返回 400
const bad = await fetch(`http://127.0.0.1:${port}/api/settings`, { method: 'POST', body: '{oops' });
assert.equal(bad.status, 400);

ws.close();
server.close();
second.close();
console.log('server integration tests passed');
process.exit(0);
