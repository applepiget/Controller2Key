const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

/**
 * 本地服务：给 OBS「浏览器源」用的静态页面 + 一个极简 WebSocket 推送通道。
 * 这样 OBS 不需要窗口捕获，背景天然透明，也不会被游戏全屏影响。
 */
function createLocalServer({ distDir, getSettings, patchSettings, getStatus, onClientDrop }) {
  const clients = new Set();

  const sendJson = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  const serveStatic = (req, res, pathname) => {
    let relative = pathname === '/' ? '/index.html' : pathname;
    relative = relative.replace(/\.\./g, '');
    const full = path.join(distDir, relative);
    fs.readFile(full, (error, data) => {
      if (error) {
        fs.readFile(path.join(distDir, 'index.html'), (fallbackError, fallback) => {
          if (fallbackError) {
            res.writeHead(404);
            res.end('not found');
            return;
          }
          res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
          res.end(fallback);
        });
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  };

  const handler = (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/api/settings') {
      if (req.method === 'GET') {
        sendJson(res, 200, getSettings());
        return;
      }
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 1_000_000) req.destroy();
        });
        req.on('end', () => {
          try {
            const patch = JSON.parse(body || '{}');
            sendJson(res, 200, patchSettings(patch));
          } catch {
            sendJson(res, 400, { error: 'invalid json' });
          }
        });
        return;
      }
      sendJson(res, 405, { error: 'method not allowed' });
      return;
    }
    if (url.pathname === '/api/status') {
      sendJson(res, 200, getStatus());
      return;
    }
    serveStatic(req, res, url.pathname);
  };

  const server = http.createServer(handler);

  const encodeFrame = (payload) => {
    const buffer = Buffer.from(JSON.stringify(payload));
    const length = buffer.length;
    let header;
    if (length < 126) {
      header = Buffer.from([0x81, length]);
    } else if (length < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x81;
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x81;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    return Buffer.concat([header, buffer]);
  };

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.setNoDelay(true);
    clients.add(socket);
    socket.on('data', () => {
      /* 只下行推送，忽略上行 */
    });
    socket.on('close', () => {
      clients.delete(socket);
      if (onClientDrop) onClientDrop(clients.size);
    });
    socket.on('error', () => clients.delete(socket));
    socket.write(encodeFrame({ type: 'settings', settings: getSettings() }));
    socket.write(encodeFrame({ type: 'status', status: getStatus() }));
  });

  const broadcast = (payload) => {
    const frame = encodeFrame(payload);
    for (const socket of clients) {
      try {
        socket.write(frame);
      } catch {
        clients.delete(socket);
      }
    }
  };

  const start = (preferredPort = 17800) =>
    new Promise((resolve) => {
      let port = preferredPort;
      let attempts = 0;
      const attempt = () => {
        const onError = () => {
          server.removeListener('error', onError);
          attempts += 1;
          if (attempts > 20) {
            resolve(0);
            return;
          }
          port += 1;
          setTimeout(attempt, 10);
        };
        server.once('error', onError);
        server.listen(port, '127.0.0.1', () => {
          server.removeListener('error', onError);
          resolve(port);
        });
      };
      attempt();
    });

  return {
    start,
    broadcast,
    close: () => {
      for (const socket of clients) socket.destroy();
      clients.clear();
      server.close();
    },
    clientCount: () => clients.size,
  };
}

module.exports = { createLocalServer };
