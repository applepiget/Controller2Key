import { useEffect, useRef } from 'react';
import { ActionTicker } from '../components/ActionTicker';
import { padFamily } from '../lib/padFamily';
import { KeyboardView } from '../components/KeyboardView';
import { PadView } from '../components/PadView';
import { useOverlayState } from '../hooks/useOverlayState';
import { useSettings } from '../hooks/useSettings';
import { bridge } from '../lib/bridge';

const BG_COLOR: Record<string, string> = {
  transparent: 'transparent',
  black: '#000000',
  chroma: '#00b140',
};

export function Overlay() {
  const { settings, ready } = useSettings();
  const { pad, preset, displayKeys, history, keys } = useOverlayState(settings);
  const rootRef = useRef<HTMLDivElement>(null);

  // 窗口标题要和控制台区分开，否则 OBS「窗口捕获」列表里两个同名窗口分不清
  useEffect(() => {
    document.title = 'Controller2Key 浮窗 · 窗口捕获选这个';
  }, []);

  // 主题色要落到 <html> 上，整页（包括浮窗里的卡片、键盘、播报）才会一起换色
  useEffect(() => {
    document.documentElement.dataset.accent = settings.accent;
  }, [settings.accent]);

  // 浮窗尺寸跟随内容：拖动缩放滑块时窗口会自动变大变小
  useEffect(() => {
    if (!bridge.desktop) return;
    const element = rootRef.current;
    if (!element) return;
    let timer = 0;
    let last = '';
    const report = () => {
      const width = Math.ceil(element.scrollWidth);
      const height = Math.ceil(element.scrollHeight);
      const signature = `${width}x${height}`;
      if (signature === last) return;
      last = signature;
      bridge.resizeOverlay(width, height);
    };
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(report, 60);
    });
    observer.observe(element);
    timer = window.setTimeout(report, 150);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [ready, settings.scale, settings.showPad, settings.showKeyboard, settings.showActions, settings.inputSource]);

  const showPad = settings.showPad && settings.inputSource !== 'keyboard';
  // 手柄模式下也可以开键盘：这就是「教学模式」——手柄亮的同时点亮键盘等效键
  const showKeyboard = settings.showKeyboard;

  return (
    <div
      ref={rootRef}
      className={`overlay-root ${settings.locked ? 'locked' : 'draggable'}`}
      data-accent={settings.accent}
      data-bg={settings.bg}
      style={{
        background: BG_COLOR[settings.bg],
        fontSize: `${settings.scale * 16}px`,
      }}
    >
      {/* 解锁穿透后整块浮窗都能拖；锁定时这一条会隐藏，留给观众看的画面更干净 */}
      {!settings.locked && (
        <div className="overlay-dragbar" title="按住这里拖动浮窗">
          ⠿ 按住拖动 · Ctrl+Shift+L 锁定
        </div>
      )}
      {!settings.locked && <div className="overlay-drag" aria-hidden />}
      <div className="overlay-row">
        {showPad && (
          <div className="overlay-card">
            <PadView pad={pad} />
          </div>
        )}
        {showKeyboard && (
          <div className="overlay-card">
            <KeyboardView
              preset={preset}
              activeKeys={displayKeys}
              showActionName={settings.showActionNameOnKey}
              showNumpad
            />
          </div>
        )}
        {settings.showActions && (
          <ActionTicker
            items={history}
            connected={pad.connected || keys.size > 0}
            family={pad.connected ? padFamily(pad.id) : undefined}
          />
        )}
      </div>
    </div>
  );
}
