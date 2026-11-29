import baseArt from '../assets/pad/x1-base.webp';
import pressedArt from '../assets/pad/x1-pressed.webp';
import sticksArt from '../assets/pad/x1-sticks.webp';
import { isButtonPressed, type PadSnapshot } from '../lib/pad';

interface Props {
  pad: PadSnapshot;
  compact?: boolean;
}

/** 按下态：来源是 x1-pressed 图上对应的那块，用 clip-path 切出来贴上 */
const PRESSED: Record<string, string> = {
  // 十字键
  dpadUp: 'inset(52% 56.8% 38.6% 40%)',
  dpadDown: 'inset(56.7% 56.8% 33.6% 40%)',
  dpadLeft: 'inset(56.7% 56.8% 38.6% 36%)',
  dpadRight: 'inset(56.7% 52.8% 38.6% 40%)',
  // ABXY
  a: 'inset(46.5% 30.5% 46% 64%)',
  b: 'inset(41% 27% 52% 68%)',
  x: 'inset(40.5% 35.5% 52.5% 59.5%)',
  y: 'inset(33% 30% 58.5% 64.2%)',
  // 肩键 / 扳机
  lb: 'inset(26% 59% 66% 27%)',
  rb: 'inset(26% 27% 66% 59%)',
  lt: 'inset(9% 61% 74% 28%)',
  rt: 'inset(9% 28% 74% 61%)',
  // View / Menu
  view: 'inset(41% 53% 54% 43%)',
  menu: 'inset(41% 43% 54% 53%)',
  // 摇杆按下（L3 / R3）
  l3: 'inset(37% 61.5% 49% 29%)',
  r3: 'inset(51% 37% 35.5% 54%)',
};

const STICK_CLIP = {
  left: 'inset(37% 61.5% 49% 29%)',
  right: 'inset(51% 37% 35.5% 54%)',
};

export function PadArt({ pad, compact = false }: Props) {
  const pressed = (index: number) => isButtonPressed(pad, index);
  const [ax, ay, bx, by] = pad.axes;
  const keys = [
    pressed(12) && 'dpadUp',
    pressed(13) && 'dpadDown',
    pressed(14) && 'dpadLeft',
    pressed(15) && 'dpadRight',
    pressed(0) && 'a',
    pressed(1) && 'b',
    pressed(2) && 'x',
    pressed(3) && 'y',
    pressed(4) && 'lb',
    pressed(5) && 'rb',
    pressed(6) && 'lt',
    pressed(7) && 'rt',
    pressed(8) && 'view',
    pressed(9) && 'menu',
    pressed(10) && 'l3',
    pressed(11) && 'r3',
  ].filter(Boolean) as string[];

  return (
    <div className={`pad-art ${compact ? 'compact' : ''} ${pad.connected ? '' : 'offline'}`}>
      <div className="pad-art-layer" style={{ backgroundImage: `url(${baseArt})` }} />

      {/* 摇杆默认是深色蘑菇头（x1-1），跟着轴心偏移一点点 */}
      {[
        { clip: STICK_CLIP.left, x: ax ?? 0, y: ay ?? 0, id: 'l' },
        { clip: STICK_CLIP.right, x: bx ?? 0, y: by ?? 0, id: 'r' },
      ].map((stick) => (
        <span
          key={stick.id}
          className="pad-art-piece"
          style={{
            clipPath: stick.clip,
            backgroundImage: `url(${sticksArt})`,
            transform: `translate(${stick.x * 3.2}%, ${stick.y * 3.2}%)`,
          }}
        />
      ))}

      {keys.map((key) => (
        <span
          key={key}
          className="pad-art-piece pressed"
          style={{ clipPath: PRESSED[key], backgroundImage: `url(${pressedArt})` }}
        />
      ))}
    </div>
  );
}
