import { useId } from 'react';
import { PadArt } from './PadArt';
import { isButtonPressed, type PadSnapshot } from '../lib/pad';
import { padFamily, padLabels, shortPadName, type PadFamily } from '../lib/padFamily';

interface Props {
  pad: PadSnapshot;
  compact?: boolean;
}

function Stick({ cx, cy, x, y, pressed }: { cx: number; cy: number; x: number; y: number; pressed: boolean }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={29} className="pad-stick-well" />
      <circle cx={cx} cy={cy} r={24} className="pad-stick-ring" />
      <g transform={`translate(${x * 8}, ${y * 8})`}>
        <circle cx={cx} cy={cy} r={17} className={`pad-stick-knob ${pressed ? 'active' : ''}`} />
        <circle cx={cx} cy={cy} r={11.5} className="pad-stick-dish" />
      </g>
    </g>
  );
}

export function PadView({ pad, compact = false }: Props) {
  const family: PadFamily = padFamily(pad.id);
  const labels = padLabels(family);
  const pressed = (index: number) => isButtonPressed(pad, index);
  const [ax, ay, bx, by] = pad.axes;
  // Xbox 家族直接用参考站的原机组图；Switch 仍用矢量版，保证 BAYX 错位标签正确
  if (family !== 'switch') {
    return (
      <div className={`pad-frame ${compact ? 'compact' : ''}`}>
        <PadArt pad={pad} compact={compact} />
        <span className={`pad-caption ${pad.connected ? '' : 'offline'}`}>
          {pad.connected ? shortPadName(pad.id) : '未检测到手柄'}
        </span>
      </div>
    );
  }

  const uid = useId().replace(/:/g, '');
  const shell = `shell-${uid}`;
  const knob = `knob-${uid}`;
  const cap = `cap-${uid}`;

  return (
    <svg
      viewBox="0 0 440 250"
      className={`pad-svg ${compact ? 'compact' : ''} ${pad.connected ? '' : 'offline'}`}
      data-family={family}
    >
      <defs>
        {/* Xbox One S「机器人白」的机身渐变：顶部冷白，两侧收紧成浅灰 */}
        <linearGradient id={shell} x1="0.1" y1="0" x2="0.75" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="38%" stopColor="#eef1f5" />
          <stop offset="72%" stopColor="#d9dfe6" />
          <stop offset="100%" stopColor="#bcc4cf" />
        </linearGradient>
        <radialGradient id={knob} cx="0.36" cy="0.3" r="0.85">
          <stop offset="0%" stopColor="#4a4f57" />
          <stop offset="60%" stopColor="#33373d" />
          <stop offset="100%" stopColor="#1d2024" />
        </radialGradient>
        <linearGradient id={cap} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2e3238" />
          <stop offset="100%" stopColor="#1b1e22" />
        </linearGradient>
      </defs>

      {/* 机身：Xbox 的宽肩 + 下垂握把 + 中间凹口 */}
      <path
        className="pad-body"
        fill={`url(#${shell})`}
        d="M 105 46
           C 82 46 66 54 52 70
           C 34 92 24 108 24 130
           C 24 154 34 190 62 205
           C 84 216 104 206 114 186
           C 124 168 134 154 154 148
           C 182 156 258 156 286 148
           C 306 154 316 168 326 186
           C 336 206 356 216 378 205
           C 406 190 416 154 416 130
           C 416 108 406 92 388 70
           C 374 54 358 46 335 46
           Z"
      />
      {/* 顶面高光与握把内侧阴影，模拟 Xbox 的一体成型外壳 */}
      <path
        className="pad-body-sheen"
        d="M 110 52 C 88 52 72 62 58 78 C 46 92 40 108 38 126 C 44 108 54 92 68 80 C 82 68 96 58 110 52 Z"
      />
      <path
        className="pad-body-sheen right"
        d="M 330 52 C 352 52 368 62 382 78 C 394 92 400 108 402 126 C 396 108 386 92 372 80 C 358 68 344 58 330 52 Z"
      />
      <path
        className="pad-grip-shade"
        d="M 24 138 C 26 168 40 195 66 205 C 42 196 30 172 28 148 Z"
      />
      <path
        className="pad-grip-shade right"
        d="M 416 138 C 414 168 400 195 374 205 C 398 196 410 172 412 148 Z"
      />

      {/* 扳机（最上）与肩键（下），Xbox 的两段式结构 */}
      {[
        { index: 6, x: 74, w: 74, label: labels.l2 },
        { index: 7, x: 292, w: 74, label: labels.r2 },
      ].map((item) => (
        <g key={item.index} className={`pad-trigger ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={8} width={item.w} height={16} rx={8} />
          <text x={item.x + item.w / 2} y={19.5} className="pad-label small">
            {item.label}
          </text>
        </g>
      ))}
      {[
        { index: 4, x: 56, w: 100, label: labels.l1 },
        { index: 5, x: 284, w: 100, label: labels.r1 },
      ].map((item) => (
        <g key={item.index} className={`pad-shoulder ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={28} width={item.w} height={24} rx={11} />
          <text x={item.x + item.w / 2} y={43} className="pad-label small">
            {item.label}
          </text>
        </g>
      ))}

      {/* 左摇杆在上、十字键在下（Xbox 布局） */}
      <Stick cx={154} cy={104} x={ax ?? 0} y={ay ?? 0} pressed={pressed(10)} />

      {/* 十字键：Xbox One 的圆盘式方向键，箭头处单独点亮 */}
      <g className="pad-dpad">
        <circle cx={115} cy={145} r={24} className="pad-dpad-dish" />
        {[
          { index: 12, x: 115, y: 127, glyph: '▲' },
          { index: 13, x: 115, y: 163, glyph: '▼' },
          { index: 14, x: 97, y: 145, glyph: '◀' },
          { index: 15, x: 133, y: 145, glyph: '▶' },
        ].map((item) => (
          <g key={item.index} className={pressed(item.index) ? 'active' : ''}>
            <circle cx={item.x} cy={item.y} r={6.5} className="pad-dpad-zone" />
            <text x={item.x} y={item.y - 0.5} className="pad-glyph">
              {item.glyph}
            </text>
          </g>
        ))}
        <circle cx={115} cy={145} r={5} className="pad-dpad-hub" />
      </g>

      {/* 右摇杆在下，与 ABXY 对角 */}
      <Stick cx={252} cy={132} x={bx ?? 0} y={by ?? 0} pressed={pressed(11)} />

      {/* ABXY：Xbox One 的黑底彩色字母按键，位置固定、字母随家族变 */}
      {[
        { index: 3, x: 332, y: 88, label: labels.top, color: labels.colors.top },
        { index: 1, x: 358, y: 114, label: labels.right, color: labels.colors.right },
        { index: 0, x: 332, y: 140, label: labels.bottom, color: labels.colors.bottom },
        { index: 2, x: 306, y: 114, label: labels.left, color: labels.colors.left },
      ].map((item) => (
        <g key={item.index} className={`pad-face ${pressed(item.index) ? 'active' : ''}`}>
          <circle cx={item.x} cy={item.y} r={12.5} className="pad-face-body" fill={`url(#${cap})`} />
          <text x={item.x} y={item.y + 0.5} className="pad-face-text" style={{ fill: item.color }}>
            {item.label}
          </text>
        </g>
      ))}

      {/* 中间的 View / Menu 与 Xbox 导引键 */}
      {[
        { index: 8, x: 185, label: labels.view },
        { index: 9, x: 225, label: labels.menu },
      ].map((item) => (
        <g key={item.index} className={`pad-small-key ${pressed(item.index) ? 'active' : ''}`}>
          <rect x={item.x} y={63} width={22} height={9} rx={4.5} fill={`url(#${cap})`} />
          <text x={item.x + 11} y={84} className="pad-label tiny">
            {item.label}
          </text>
        </g>
      ))}
      <g className={`pad-home-wrap ${pressed(16) ? 'active' : ''}`}>
        <circle cx={207} cy={108} r={9} className="pad-home" />
        <path
          className="pad-home-mark"
          d="M 203 104.5 L 206 108 L 203 111.5 M 211 104.5 L 208 108 L 211 111.5"
        fill="none"
        />
      </g>

      <text x={220} y={222} className="pad-device">
        {pad.connected ? shortPadName(pad.id) : '未检测到手柄'}
      </text>
      {!pad.connected && (
        <text x={220} y={238} className="pad-offline-text">
          按下手柄任意键唤醒
        </text>
      )}
    </svg>
  );
}

