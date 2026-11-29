import { useEffect, useMemo, useState } from 'react';
import { ActionTicker } from '../components/ActionTicker';
import { KeyboardView } from '../components/KeyboardView';
import { MappingTable } from '../components/MappingTable';
import { PadView } from '../components/PadView';
import { useOverlayState } from '../hooks/useOverlayState';
import { useSettings } from '../hooks/useSettings';
import { bridge } from '../lib/bridge';
import { isValidPreset, uniquePresetId, upsertPreset, visiblePanels } from '../lib/mapping';
import { BUILTIN_PRESETS, allPresets, findPreset } from '../lib/presets';
import type { Bind, Preset, Settings, StatusPayload } from '../lib/types';

type Tab = 'overlay' | 'mapping' | 'settings' | 'help';

const APP_VERSION = '1.1.4';

const BG_OPTIONS: Array<{ value: Settings['bg']; label: string }> = [
  { value: 'transparent', label: '透明' },
  { value: 'black', label: '纯黑' },
  { value: 'chroma', label: '绿幕' },
];

export function Console() {
  const { settings, ready, patch } = useSettings();
  const state = useOverlayState(settings);
  const [tab, setTab] = useState<Tab>('overlay');
  const [status, setStatus] = useState<StatusPayload>({
    hook: false,
    hookMessage: '',
    serverPort: 0,
    overlayOpen: false,
    overlayVisible: false,
  });

  useEffect(() => {
    bridge
      .getStatus()
      .then(setStatus)
      .catch(() => undefined);
    return bridge.onStatus(setStatus);
  }, []);

  // 主题色统一挂到 <html>，控制台和浮窗共用一套变量
  useEffect(() => {
    document.documentElement.dataset.accent = settings.accent;
  }, [settings.accent]);

  const presets = useMemo(() => allPresets(settings.customPresets), [settings.customPresets]);
  const preset = findPreset(presets, settings.presetId);
  const isBuiltin = BUILTIN_PRESETS.some((p) => p.id === preset?.id);
  const panels = visiblePanels(settings);

  const obsUrl = status.serverPort ? `http://127.0.0.1:${status.serverPort}/#overlay` : '启动后显示';

  const selectPreset = (next: Preset) => {
    patch({
      presetId: next.id,
      inputSource: next.kind === 'keyboard' ? 'keyboard' : 'pad',
      showPad: next.kind === 'pad',
      showKeyboard: next.kind === 'keyboard',
    });
  };

  const saveBinds = (binds: Bind[]) => {
    if (!preset) return;
    if (isBuiltin) {
      const copy: Preset = {
        id: uniquePresetId(presets, 'custom'),
        name: `${preset.name} · 我的`,
        kind: preset.kind,
        desc: '基于内置方案修改的行，可以随便改',
        binds,
      };
      patch({ customPresets: upsertPreset(settings.customPresets, copy), presetId: copy.id });
      return;
    }
    patch({ customPresets: upsertPreset(settings.customPresets, { ...preset, binds }) });
  };

  const exportPreset = () => {
    if (!preset) return;
    const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${preset.name.replace(/[\\/:*?"<>|]/g, '_')}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importPreset = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!isValidPreset(parsed)) {
          window.alert('这个文件不是有效的方案文件');
          return;
        }
        const next: Preset = {
          ...parsed,
          id: uniquePresetId(presets, 'imported'),
          name: `${parsed.name || '导入方案'}（导入）`,
        };
        patch({ customPresets: upsertPreset(settings.customPresets, next), presetId: next.id });
      } catch {
        window.alert('方案文件解析失败');
      }
    };
    reader.readAsText(file);
  };

  const deleteCurrent = () => {
    if (!preset || isBuiltin) return;
    if (!window.confirm(`删除方案「${preset.name}」？`)) return;
    patch({
      customPresets: settings.customPresets.filter((p) => p.id !== preset.id),
      presetId: 'nbakol2-pad',
    });
  };

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-text">
          <p className="eyebrow">NBA2KOL2 · 直播操作显示</p>
          <h1>Controller2Key</h1>
        </div>
        <div className="pills">
          <Pill on={state.pad.connected} text={state.pad.connected ? '手柄已连接' : '未连接手柄'} />
          <Pill on={state.hookAlive} text={state.hookAlive ? '键盘监听中' : '键盘监听关'} />
          <Pill on={status.overlayOpen} text={status.overlayOpen ? '浮窗已开' : '浮窗已关'} />
        </div>
      </header>

      <nav className="tabbar" role="tablist">
        {(
          [
            ['overlay', '直播浮窗'],
            ['mapping', '按键方案'],
            ['settings', '设置'],
            ['help', '使用指南'],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`tab ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 'overlay' && (
          <section className="grid-2">
            <div className="stack">
            <div className="panel">
              <div className="panel-head">
                <h2>实时预览</h2>
              </div>
              <div className="preview-stage" data-bg={settings.bg} data-accent={settings.accent}>
                <div className="preview-inner">
                  {panels.pad && <PadView pad={state.pad} compact />}
                  {panels.keyboard && (
                    <KeyboardView
                      preset={state.preset}
                      activeKeys={state.displayKeys}
                      showActionName={settings.showActionNameOnKey}
                      showNumpad
                    />
                  )}
                  {settings.showActions && (
                    <ActionTicker items={state.history} connected={state.pad.connected || state.keys.size > 0} />
                  )}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2>OBS 浏览器源</h2>
              </div>
              <div className="copy-row">
                <code>{obsUrl}</code>
                <button type="button" className="btn small" onClick={() => navigator.clipboard?.writeText(obsUrl)}>
                  复制
                </button>
              </div>
            </div>
            </div>

            <div className="stack">
              <div className="panel">
                <div className="panel-head">
                  <h2>浮窗控制</h2>
                </div>
                <div className="btn-row wrap">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => (status.overlayOpen ? bridge.closeOverlay() : bridge.openOverlay())}
                  >
                    {status.overlayOpen ? '关闭浮窗' : '开启浮窗'}
                  </button>
                  <button type="button" className="btn" onClick={() => bridge.openInBrowser()}>
                    浏览器打开
                  </button>
                  <button type="button" className="btn" onClick={() => bridge.resetOverlay()}>
                    回到右下角
                  </button>
                </div>
                <div className="rowset">
                  <Row label="鼠标穿透">
                    <Switch checked={settings.locked} onChange={(v) => {
                      patch({ locked: v });
                      bridge.setLocked(v);
                    }} />
                  </Row>
                  <Row label="始终置顶">
                    <Switch checked={settings.alwaysOnTop} onChange={(v) => patch({ alwaysOnTop: v })} />
                  </Row>
                  <Row label="显示手柄">
                    <Switch checked={settings.showPad} onChange={(v) => patch({ showPad: v })} />
                  </Row>
                  <Row label="显示键盘">
                    <Switch checked={settings.showKeyboard} onChange={(v) => patch({ showKeyboard: v })} />
                  </Row>
                  <Row label="显示动作播报">
                    <Switch checked={settings.showActions} onChange={(v) => patch({ showActions: v })} />
                  </Row>
                  <Row label={`缩放 ${Math.round(settings.scale * 100)}%`}>
                    <RangeInput min={0.6} max={2.2} step={0.05} value={settings.scale} onChange={(v) => patch({ scale: v })} />
                  </Row>
                  <Row label="背景">
                    <Segmented
                      items={BG_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                      value={settings.bg}
                      onChange={(v) => patch({ bg: v })}
                    />
                  </Row>
                </div>
                <div className="panel-foot">
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      settings.showPad && settings.showKeyboard
                        ? patch({ showKeyboard: false })
                        : patch({ showPad: true, showKeyboard: true, showActions: true })
                    }
                  >
                    {settings.showPad && settings.showKeyboard ? '关闭教学模式（只留手柄）' : '开启教学模式（手柄 + 键盘对照）'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'mapping' && preset && (
          <section className="stack">
            <div className="panel">
              <div className="panel-head">
                <h2>选择方案</h2>
              </div>
              <div className="preset-grid">
                {presets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`preset-card ${item.id === preset.id ? 'active' : ''} ${
                      BUILTIN_PRESETS.some((p) => p.id === item.id) ? '' : 'custom'
                    }`}
                    onClick={() => selectPreset(item)}
                  >
                    <span className="preset-kind">{item.kind === 'pad' ? '手柄' : '键盘'}</span>
                    <strong>{item.name}</strong>
                    <span className="preset-desc">{item.desc}</span>
                  </button>
                ))}
              </div>
              <div className="btn-row wrap panel-foot">
                <label className="btn file-btn">
                  导入方案
                  <input
                    type="file"
                    accept="application/json"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) importPreset(file);
                      event.target.value = '';
                    }}
                  />
                </label>
                <button type="button" className="btn" onClick={exportPreset}>
                  导出当前方案
                </button>
                {!isBuiltin && (
                  <button type="button" className="btn danger" onClick={deleteCurrent}>
                    删除当前方案
                  </button>
                )}
              </div>
            </div>

            <div className="panel">
              <MappingTable preset={preset} pad={state.pad} onChange={saveBinds} />
            </div>
          </section>
        )}

        {tab === 'settings' && (
          <section className="grid-2">
            <div className="panel">
              <div className="panel-head">
                <h2>输入</h2>
              </div>
              <div className="rowset">
                <Row label="采集方式" stack>
                  <Segmented
                    items={[
                      { value: 'pad', label: '手柄' },
                      { value: 'keyboard', label: '键盘' },
                      { value: 'both', label: '两者' },
                    ]}
                    value={settings.inputSource}
                    onChange={(v) => patch({ inputSource: v as Settings['inputSource'] })}
                  />
                </Row>
                <Row label={`摇杆死区 ${(settings.deadzone * 100).toFixed(0)}%`} stack>
                  <RangeInput
                    min={0.02}
                    max={0.45}
                    step={0.01}
                    value={settings.deadzone}
                    onChange={(v) => patch({ deadzone: v })}
                  />
                </Row>
                <Row label="手柄序号" stack>
                  <Segmented
                    items={[0, 1, 2, 3].map((index) => ({ value: index, label: `第 ${index + 1} 个` }))}
                    value={settings.padIndex}
                    onChange={(v) => patch({ padIndex: v })}
                  />
                </Row>
                <Row label="键盘对照" stack>
                  <Segmented
                    items={[
                      { value: 'nbakol2-key-ol', label: '2KOL' },
                      { value: 'nbakol2-key-2k17', label: '2K17' },
                      { value: '', label: '不显示' },
                    ]}
                    value={settings.equivPresetId}
                    onChange={(v) => patch({ equivPresetId: v })}
                  />
                </Row>
              </div>
            </div>

            <div className="stack">
              <div className="panel">
                <div className="panel-head">
                  <h2>外观</h2>
                </div>
                <div className="rowset">
                  <Row label="主题色" stack>
                    <Segmented
                      items={[
                        { value: 'orange', label: '篮球橙' },
                        { value: 'cyan', label: '电竞青' },
                        { value: 'violet', label: '紫罗兰' },
                      ]}
                      value={settings.accent}
                      onChange={(v) => patch({ accent: v as Settings['accent'] })}
                    />
                  </Row>
                  <Row label="键帽上显示动作名">
                    <Switch
                      checked={settings.showActionNameOnKey}
                      onChange={(v) => patch({ showActionNameOnKey: v })}
                    />
                  </Row>
                </div>
              </div>

              <div className="panel">
                <div className="panel-head">
                  <h2>其它</h2>
                </div>
                <div className="rowset">
                  <Row label="版本">
                    <span className="value">{APP_VERSION}</span>
                  </Row>
                </div>
                <div className="btn-row wrap panel-foot">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      if (window.confirm('恢复默认设置？自定义方案不会被删除')) {
                        patch({
                          ...settings,
                          deadzone: 0.18,
                          scale: 1,
                          bg: 'transparent',
                          accent: 'orange',
                          locked: true,
                          alwaysOnTop: true,
                          showPad: true,
                          showKeyboard: false,
                          showActions: true,
                        });
                      }
                    }}
                  >
                    恢复默认设置
                  </button>
                  {bridge.desktop && (
                    <button type="button" className="btn danger" onClick={() => bridge.quit()}>
                      退出程序
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'help' && <Guide status={status} />}
      </main>

      {!ready && <div className="loading">正在加载设置…</div>}
    </div>
  );
}

function Pill({ on, text }: { on: boolean; text: string }) {
  return (
    <span className={`pill ${on ? 'on' : 'off'}`}>
      <i />
      {text}
    </span>
  );
}

function Row({ label, children, stack = false }: { label: string; children: React.ReactNode; stack?: boolean }) {
  return (
    <div className={`row ${stack ? 'row-stack' : ''}`}>
      <span className="row-label">{label}</span>
      <div className="row-control">{children}</div>
    </div>
  );
}

function Switch({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="track" />
    </label>
  );
}

function RangeInput({
  min,
  max,
  step,
  value,
  onChange,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(((value - min) / (max - min)) * 100);
  return (
    <input
      type="range"
      className="range"
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ '--fill': `${percent}%` } as React.CSSProperties}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}

function Segmented<T extends string | number>({
  items,
  value,
  onChange,
}: {
  items: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented">
      {items.map((item) => (
        <button
          key={String(item.value) || 'off'}
          type="button"
          className={value === item.value ? 'active' : ''}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Guide({ status }: { status: StatusPayload }) {
  return (
    <section className="stack guide">
      <div className="panel">
        <div className="panel-head">
          <h2>三步上播</h2>
        </div>
        <ol className="steps">
          <li>
            <b>连手柄</b>：插 USB 或连蓝牙，按一下任意键，顶部灯变绿。
          </li>
          <li>
            <b>选方案</b>：「按键方案」页选「NBA2KOL2 · 手柄」；用键盘打就选「2KOL 预设」。
          </li>
          <li>
            <b>开浮窗</b>：「直播浮窗」页点「开启浮窗」，再按需摆到画面角落。
          </li>
        </ol>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>直播浮窗</h2>
        </div>
        <dl className="features">
          <dt>开启 / 关闭浮窗</dt>
          <dd>独立置顶窗口，浮在游戏上。关掉控制台不影响浮窗，程序在托盘里继续跑。</dd>
          <dt>鼠标穿透</dt>
          <dd>开启后鼠标穿不过去点不到浮窗，游戏完全不受影响。默认开着。</dd>
          <dt>拖动浮窗</dt>
          <dd>先关掉鼠标穿透（或按 Ctrl + Shift + L），浮窗顶部会出现虚线拖动条「⠿ 按住拖动」，整块都能按住拖；拖完再开回穿透。</dd>
          <dt>回到右下角</dt>
          <dd>拖到屏幕外或被分辨率变化挤丢了，点这个按钮，或在托盘菜单里选「浮窗回到右下角」。</dd>
          <dt>始终置顶</dt>
          <dd>浮窗永远压在游戏画面之上；关掉后会被其他窗口盖住。</dd>
          <dt>缩放</dt>
          <dd>0.6 到 2.2 倍。内容变宽时窗口会自动往左撑，保证整块留在屏幕里。</dd>
          <dt>背景</dt>
          <dd>透明：浏览器源专用，真透明；纯黑：窗口捕获时最稳；绿幕：色度键抠图，色号 #00b140。</dd>
          <dt>显示手柄 / 键盘 / 动作播报</dt>
          <dd>三块独立开关。键盘只在「采集方式是键盘」或「开了键盘对照」时才显示。</dd>
          <dt>教学模式</dt>
          <dd>手柄和键盘同屏：手柄按下时，键盘上对应的等效键一起点亮，播报区显示「A ▸ S 传球」，方便用键盘的观众照着学。</dd>
        </dl>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>按键方案</h2>
        </div>
        <dl className="features">
          <dt>选择方案</dt>
          <dd>内置 4 套：2KOL 手柄、2KOL 键盘预设、2K17 键盘预设、通用手柄。点卡片即切换，采集方式和显示面板会一起跟着切。</dd>
          <dt>现场学习</dt>
          <dd>点映射表里「输入」那一格，然后按手柄键（或键盘键），程序自动填入；Esc 取消。</dd>
          <dt>改动作名</dt>
          <dd>「游戏动作」列可以直接改，例如把「投篮 / 抢断」改成你自己的叫法，浮窗和播报会同步。</dd>
          <dt>导入 / 导出</dt>
          <dd>导出成 JSON 备份或分享给同行；导入后成为一份新方案，不会覆盖内置方案。改内置方案时会自动派生一份「· 我的」副本。</dd>
        </dl>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>设置</h2>
        </div>
        <dl className="features">
          <dt>采集方式</dt>
          <dd>手柄：只读浏览器手柄 API，不碰系统；键盘：启动全局键盘监听（只读、不注入）；两者：都监听。</dd>
          <dt>摇杆死区</dt>
          <dd>默认 18%。摇杆轻微漂移时调大一点，推满不亮时调小一点。</dd>
          <dt>手柄序号</dt>
          <dd>同时插了多个手柄时，指定显示第几个。</dd>
          <dt>键盘对照</dt>
          <dd>给观众看的那套键位：2KOL（方向键移动）或 2K17（WASD）。选「不显示」就只显示手柄，键盘面板随之隐藏。</dd>
          <dt>主题色</dt>
          <dd>篮球橙 / 电竞青 / 紫罗兰，控制台和浮窗同步换色。</dd>
          <dt>键帽上显示动作名</dt>
          <dd>键盘键帽下方显示对应动作，画面信息更全；嫌挤可以关掉。</dd>
          <dt>恢复默认设置</dt>
          <dd>只重置外观和显示参数，自定义方案不会被删。</dd>
        </dl>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>接进 OBS</h2>
        </div>
        <dl className="features">
          <dt>浏览器源（推荐）</dt>
          <dd>添加来源 → 浏览器 → 粘贴上面的地址 → 宽高填 1400×320 左右 → 勾「允许透明」。真透明，和游戏全屏方式无关。</dd>
          <dt>窗口捕获</dt>
          <dd>选标题为「Controller2Key 浮窗 · 窗口捕获选这个」的窗口，捕获方式必须选「Windows 10 (1903 and up)」，背景改「纯黑」或「绿幕」。</dd>
          <dt>抓不到怎么办</dt>
          <dd>检查：浮窗真开了 → 选对窗口 → 捕获方式选 WGC → 背景不是透明 → 游戏不是独占全屏 → 没用「游戏捕获」这类只抓游戏进程的来源。</dd>
          <dt>权限不一致</dt>
          <dd>OBS 或游戏以管理员身份运行时，本程序也建议用管理员身份启动，否则可能抓不到。</dd>
        </dl>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>快捷键与状态</h2>
        </div>
        <div className="rowset">
          <Row label="显示 / 隐藏浮窗">
            <span className="value">Ctrl + Shift + F</span>
          </Row>
          <Row label="锁定 / 解锁鼠标穿透">
            <span className="value">Ctrl + Shift + L</span>
          </Row>
          <Row label="键盘监听">
            <span className="value">{status.hook ? '监听中' : status.hookMessage || '未启动'}</span>
          </Row>
          <Row label="本地服务端口">
            <span className="value">{status.serverPort || '未启动'}</span>
          </Row>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>常见问题</h2>
        </div>
        <dl className="features">
          <dt>手柄连上了但界面没反应</dt>
          <dd>先按一下手柄任意键（浏览器收到一次输入后才识别手柄）；仍不行就拔插一次，或换 USB 口（部分手柄要切 Xbox 模式）。</dd>
          <dt>键盘按了不亮</dt>
          <dd>看顶部「键盘监听」灯：需要采集方式为「键盘」或「两者」，改完重新开一次浮窗。</dd>
          <dt>会影响游戏判定吗</dt>
          <dd>不会。手柄模式只读浏览器手柄 API；键盘模式只监听、不注入、不拦截，游戏收到的输入和原来完全一样。</dd>
          <dt>会不会被反作弊盯上</dt>
          <dd>不发任何按键、不读写游戏内存，只是显示层；仍建议不要与其他注入类工具同时使用。</dd>
        </dl>
      </div>
    </section>
  );
}

