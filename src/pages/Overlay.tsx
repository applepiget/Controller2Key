import { useEffect, useRef } from 'react';
import { ActionTicker } from '../components/ActionTicker';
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
  const showKeyboard = settings.showKeyboard && settings.inputSource !== 'pad';

  return (
    <div
      ref={rootRef}
      className="overlay-root"
      data-accent={settings.accent}
      data-bg={settings.bg}
      style={{
        background: BG_COLOR[settings.bg],
        fontSize: `${settings.scale * 16}px`,
      }}
    >
      <div className="overlay-drag" aria-hidden />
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
      {settings.showActions && <ActionTicker items={history} connected={pad.connected || keys.size > 0} />}
    </div>
  );
}
