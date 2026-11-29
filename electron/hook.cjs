const { spawn } = require('child_process');
const fs = require('fs');

/**
 * 全局键盘监听：调用随应用附带的 KeyHook.exe（WH_KEYBOARD_LL 低级钩子），
 * 只读取按键，不注入、不拦截，游戏输入完全不受影响。
 */
class KeyboardHook {
  constructor({ exePath, onKey, onStatus }) {
    this.exePath = exePath;
    this.onKey = onKey;
    this.onStatus = onStatus;
    this.proc = null;
    this.ready = false;
  }

  start() {
    if (this.proc) return true;
    if (!fs.existsSync(this.exePath)) {
      this.onStatus(false, '缺少 KeyHook.exe，无法监听全局键盘（可只用「手柄」模式）');
      return false;
    }
    try {
      const args = process.env.C2K_ALLOW_INJECTED === '1' ? ['--allow-injected'] : [];
      this.proc = spawn(this.exePath, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      this.onStatus(false, `键盘监听启动失败：${error.message}`);
      return false;
    }

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (!line) continue;
        if (line.startsWith('READY')) {
          this.ready = true;
          this.onStatus(true, '键盘监听运行中');
          continue;
        }
        if (line.startsWith('ERR ')) {
          this.onStatus(false, line.slice(4));
          continue;
        }
        const parts = line.split(' ');
        if (parts.length < 2) continue;
        const action = parts[0];
        if (action !== 'D' && action !== 'U') continue;
        const vk = parts[1].startsWith('0x') ? parseInt(parts[1], 16) : Number(parts[1]);
        const extended = parts[2] === '1';
        if (Number.isNaN(vk)) continue;
        this.onKey({ vk, extended, down: action === 'D' });
      }
    });

    this.proc.stderr.setEncoding('utf8');
    this.proc.stderr.on('data', (chunk) => {
      const message = String(chunk).trim();
      if (message) this.onStatus(false, message.slice(0, 120));
    });

    this.proc.on('error', (error) => {
      this.onStatus(false, `键盘监听异常：${error.message}`);
    });

    this.proc.on('exit', (code) => {
      this.proc = null;
      this.ready = false;
      this.onStatus(false, code === 0 ? '键盘监听已停止' : `键盘监听已退出（${code}）`);
    });

    return true;
  }

  stop() {
    if (!this.proc) return;
    try {
      this.proc.kill();
    } catch {
      /* ignore */
    }
    this.proc = null;
    this.ready = false;
  }
}

module.exports = { KeyboardHook };
