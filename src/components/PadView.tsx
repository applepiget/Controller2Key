import { isButtonPressed, type PadSnapshot } from '../lib/pad';
import { padFamily, padLabels, shortPadName, type PadFamily } from '../lib/padFamily';

interface Props {
  pad: PadSnapshot;
  compact?: boolean;
}

function Stick({ cx, cy, x, y, pressed }: { cx: number; cy: number; x: number; y: number; pressed: boolean }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={31} className="pad-stick-well" />
      <g transform={`translate(${x * 10}, ${y * 10})`}>
        <circle cx={cx} cy={cy} r={19} className={`pad-stick-knob ${pressed ? 'active' : ''}`} />
        <circle cx={cx} cy={cy - 5} r={7} className="pad-stick-highlight" />
      </g>
    </g>
  );
}

export function PadView({ pad, compact = false }: Props) {
  const family: PadFamily = padFamily(pad.id);
  const labels = padLabels(family);
  const pressed = (index: number) => isButtonPressed(pad, index);
  const [ax, ay, bx, by] = pad.axes;

  const bodyX = family === 'switch' ? 34 : 28;
  const bodyW = family === 'switch' ? 372 : 384;
  const bodyR = family === 'switch' ? 30 : 50;

  return (
    <svg
      viewBox="0 0 440 246"
      className={`pad-svg ${compact ? 'compact' : ''} ${pad.connected ? '' : 'offline'}`}
      data-family={family}
    >
      {/* 机身：Switch 更方正，Xbox 更圆润 */}
      <rect x={bodyX} y={44} width={bodyW} height={148} rx={bodyR} className="pad-body" />
      {family === 'switch' && (
        <>
          <line x1={104} y1={44} x2={104} y2={192} className="pad-rail" />
          <line x1={336} y1={44} x2={336} y2={192} className="pad-rail" />
        </>
      )}

      {/* 肩键 / 扳机 */}
      {[
        { index: 4, x: 60, w: 96, label: labels.l1 },
        { index: 5, x: 284, w: 96, label: labels.r1 },
      ].map((item) => (
        <g key={item.index} className={`pad-shoulder ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={26} width={item.w} height={22} rx={11} />
          <text x={item.x + item.w / 2} y={41} className="pad-label small">
            {item.label}
          </text>
        </g>
      ))}
      {[
        { index: 6, x: 72, w: 68, label: labels.l2 },
        { index: 7, x: 300, w: 68, label: labels.r2 },
      ].map((item) => (
        <g key={item.index} className={`pad-trigger ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={6} width={item.w} height={17} rx={8} />
          <text x={item.x + item.w / 2} y={18.5} className="pad-label small">
            {item.label}
          </text>
        </g>
      ))}

      {/* 十字键 */}
      <g className="pad-dpad">
        {[
          { index: 12, x: 88, y: 93, w: 20, h: 27, glyph: '↑', tx: 98, ty: 112 },
          { index: 13, x: 88, y: 132, w: 20, h: 27, glyph: '↓', tx: 98, ty: 152 },
          { index: 14, x: 67, y: 113, w: 27, h: 20, glyph: '←', tx: 82, ty: 128 },
          { index: 15, x: 102, y: 113, w: 27, h: 20, glyph: '→', tx: 116, ty: 128 },
        ].map((item) => (
          <g key={item.index} className={pressed(item.index) ? 'active' : ''}>
            <rect x={item.x} y={item.y} width={item.w} height={item.h} rx={4} />
            <text x={item.tx} y={item.ty} className="pad-glyph">
              {item.glyph}
            </text>
          </g>
        ))}
        <rect x={88} y={113} width={41} height={20} rx={2} className="pad-dpad-center" />
      </g>

      {/* 双摇杆 */}
      <Stick cx={176} cy={124} x={ax ?? 0} y={ay ?? 0} pressed={pressed(10)} />
      <Stick cx={266} cy={124} x={bx ?? 0} y={by ?? 0} pressed={pressed(11)} />

      {/* ABXY / BAYX：位置固定，按键名按手柄家族变 */}
      {[
        { index: 3, x: 348, y: 96, label: labels.top, color: labels.colors.top },
        { index: 1, x: 374, y: 124, label: labels.right, color: labels.colors.right },
        { index: 0, x: 348, y: 152, label: labels.bottom, color: labels.colors.bottom },
        { index: 2, x: 322, y: 124, label: labels.left, color: labels.colors.left },
      ].map((item) => (
        <g key={item.index} className={`pad-face ${pressed(item.index) ? 'active' : ''}`}>
          <circle cx={item.x} cy={item.y} r={12.5} fill={item.color} />
          <text x={item.x} y={item.y + 4.5} className="pad-face-text">
            {item.label}
          </text>
        </g>
      ))}

      {/* 中间小键 */}
      {[
        { index: 8, x: 198, label: labels.view },
        { index: 9, x: 222, label: labels.menu },
      ].map((item) => (
        <g key={item.index} className={`pad-small-key ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={64} width={20} height={10} rx={5} />
          <text x={item.x + 10} y={85} className="pad-label tiny">
            {item.label}
          </text>
        </g>
      ))}
      <circle cx={221} cy={160} r={6} className={`pad-home ${pressed(16) ? 'active' : ''}`} />

      {/* 设备名：让主播确认程序认到的是哪个手柄 */}
      <text x={220} y={212} className="pad-device">
        {pad.connected ? shortPadName(pad.id) : '未检测到手柄'}
      </text>
      {!pad.connected && (
        <text x={220} y={230} className="pad-offline-text">
          按下手柄任意键唤醒
        </text>
      )}
    </svg>
  );
}
