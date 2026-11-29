import { useEffect, useMemo, useState } from 'react';
import { ActionTicker } from '../components/ActionTicker';
import { KeyboardView } from '../components/KeyboardView';
import { MappingTable } from '../components/MappingTable';
import { PadView } from '../components/PadView';
import { useOverlayState } from '../hooks/useOverlayState';
import { useSettings } from '../hooks/useSettings';
import { bridge } from '../lib/bridge';
import { isValidPreset, uniquePresetId, upsertPreset } from '../lib/mapping';
import { BUILTIN_PRESETS, allPresets, findPreset } from '../lib/presets';
import type { Bind, Preset, Settings, StatusPayload } from '../lib/types';

type Tab = 'overlay' | 'mapping' | 'settings' | 'help';

const BG_OPTIONS: Array<{ value: Settings['bg']; label: string; tip: string }> = [
  { value: 'transparent', label: '透明（推荐）', tip: 'OBS 用「显示器捕获」或支持透明度的窗口捕获' },
  { value: 'black', label: '纯黑', tip: 'OBS 窗口捕获 + 亮度键/混合模式去掉黑色' },
  { value: 'chroma', label: '绿幕', tip: 'OBS 窗口捕获 + 色度键，最稳的抠图方式' },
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

  const showPad = settings.showPad && settings.inputSource !== 'keyboard';
  const showKeyboard = settings.showKeyboard && settings.inputSource !== 'pad';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">C2K</span>
          <div>
            <strong>Controller2Key</strong>
            <small>NBA2KOL2 直播操作显示</small>
          </div>
        </div>
        <div className="badges">
          <StatusBadge ok={state.pad.connected} text={state.pad.connected ? '手柄已连接' : '未检测到手柄'} />
          <StatusBadge ok={state.hookAlive} text={state.hookAlive ? '键盘监听中' : '键盘监听未启动'} />
          <StatusBadge ok={status.overlayOpen} text={status.overlayOpen ? '浮窗已开启' : '浮窗已关闭'} />
        </div>
      </header>

      <nav className="tabs">
        {(
          [
            ['overlay', '直播浮窗'],
            ['mapping', '按键方案'],
            ['settings', '设置'],
            ['help', '使用帮助'],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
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
            <div className="card preview-card">
              <div className="card-head">
                <h2>实时预览</h2>
                <span className="hint">拖动右侧控件，浮窗会同步变化</span>
              </div>
              <div className="preview-stage" data-bg={settings.bg} data-accent={settings.accent}>
                <div className="preview-inner" style={{ fontSize: `${settings.scale * 10}px` }}>
                  {showPad && <PadView pad={state.pad} compact />}
                  {showKeyboard && (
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
              <p className="hint">
                预览只用于调样式。真正上播用「开启浮窗」——浮窗是独立窗口，可拖到任意位置、鼠标穿透，不挡你操作。
              </p>
            </div>

            <div className="stack">
              <div className="card">
                <div className="card-head">
                  <h2>浮窗控制</h2>
                </div>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => (status.overlayOpen ? bridge.closeOverlay() : bridge.openOverlay())}
                  >
                    {status.overlayOpen ? '关闭浮窗' : '开启浮窗'}
                  </button>
                  <button type="button" className="btn ghost" onClick={() => bridge.openInBrowser()}>
                    浏览器打开
                  </button>
                  <button type="button" className="btn ghost" onClick={() => bridge.resetOverlay()}>
                    回到右下角
                  </button>
                </div>
                <p className="hint">
                  浮窗被拖到屏幕外、或者换了分辨率看不见了，点「回到右下角」即可找回。要拖动浮窗：先关掉下面的「鼠标穿透」（或按 Ctrl+Shift+L），
                  浮窗顶部会出现一条虚线拖动条，按住它拖到想要的位置，再重新打开穿透。
                </p>
                <Switch
                  label="鼠标穿透（推荐开）"
                  tip="开启后鼠标点不到浮窗，完全不会影响你打球"
                  checked={settings.locked}
                  onChange={(v) => {
                    patch({ locked: v });
                    bridge.setLocked(v);
                  }}
                />
                <Switch
                  label="始终置顶"
                  tip="浮窗永远压在游戏画面上"
                  checked={settings.alwaysOnTop}
                  onChange={(v) => patch({ alwaysOnTop: v })}
                />
                <Slider
                  label={`缩放 ${Math.round(settings.scale * 100)}%`}
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={settings.scale}
                  onChange={(v) => patch({ scale: v })}
                />
                <div className="field">
                  <label>背景</label>
                  <div className="segmented">
                    {BG_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={settings.bg === option.value ? 'active' : ''}
                        onClick={() => patch({ bg: option.value })}
                        title={option.tip}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <span className="hint">{BG_OPTIONS.find((o) => o.value === settings.bg)?.tip}</span>
                </div>
                <Switch label="显示手柄" checked={settings.showPad} onChange={(v) => patch({ showPad: v })} />
                <Switch
                  label="显示键盘"
                  checked={settings.showKeyboard}
                  onChange={(v) => patch({ showKeyboard: v })}
                />
                <Switch
                  label="显示动作播报"
                  checked={settings.showActions}
                  onChange={(v) => patch({ showActions: v })}
                />
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => patch({ showPad: true, showKeyboard: true, showActions: true })}
                >
                  {settings.showPad && settings.showKeyboard ? '教学模式已开启（手柄 + 键盘对照）' : '一键开启教学模式（手柄 + 键盘对照）'}
                </button>
                <span className="hint" style={{ display: 'block', marginTop: '0.4rem' }}>
                  教学模式：手柄按下的同时，把键盘上的等效键一起点亮，观众里用键盘玩的人能直接照着学。只做显示，不会影响游戏输入。
                </span>
              </div>

              <div className="card">
                <div className="card-head">
                  <h2>OBS 浏览器源（比窗口捕获更省事）</h2>
                </div>
                <div className="copy-row">
                  <code>{obsUrl}</code>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => navigator.clipboard?.writeText(obsUrl)}
                  >
                    复制
                  </button>
                </div>
                <p className="hint">
                  OBS 添加来源 → 浏览器 → 粘贴上面的地址 → 宽高随便填（比如 1400x320），勾选「允许透明」。这样背景是真的透明，不用调色度键。
                </p>
                <p className="hint">
                  一定要用窗口捕获的话：OBS 里选标题带「Controller2Key 浮窗」的那个窗口（控制台那个同名窗口不是浮窗），
                  捕获方式选「Windows 10 (1903 and up)」，并且把背景从「透明」改成「黑底」或「绿幕」——透明窗口在窗口捕获里通常是全黑。
                </p>
              </div>
            </div>
          </section>
        )}

        {tab === 'mapping' && preset && (
          <section className="stack">
            <div className="card">
              <div className="card-head">
                <h2>选择方案</h2>
                <span className="hint">手柄玩选「手柄」，键盘玩选「键盘」</span>
              </div>
              <div className="preset-grid">
                {presets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`preset-card ${item.id === preset.id ? 'active' : ''} ${BUILTIN_PRESETS.some((p) => p.id === item.id) ? '' : 'custom'}`}
                    onClick={() => selectPreset(item)}
                  >
                    <span className="preset-kind">{item.kind === 'pad' ? '手柄' : '键盘'}</span>
                    <strong>{item.name}</strong>
                    <span className="preset-desc">{item.desc}</span>
                  </button>
                ))}
              </div>
              <div className="btn-row">
                <label className="btn ghost file-btn">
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
                <button type="button" className="btn ghost" onClick={exportPreset}>
                  导出当前方案
                </button>
                {!isBuiltin && (
                  <button type="button" className="btn ghost danger" onClick={deleteCurrent}>
                    删除当前方案
                  </button>
                )}
              </div>
            </div>

            <div className="card">
              <MappingTable preset={preset} pad={state.pad} onChange={saveBinds} />
            </div>
          </section>
        )}

        {tab === 'settings' && (
          <section className="grid-2">
            <div className="card">
              <div className="card-head">
                <h2>输入</h2>
              </div>
              <div className="field">
                <label>采集方式</label>
                <div className="segmented">
                  {(
                    [
                      ['pad', '手柄'],
                      ['keyboard', '键盘'],
                      ['both', '两者都要'],
                    ] as Array<[Settings['inputSource'], string]>
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={settings.inputSource === value ? 'active' : ''}
                      onClick={() => patch({ inputSource: value })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="hint">
                  键盘模式会调起 Windows 全局键盘钩子，游戏在后台也能读到按键；如果游戏有反作弊冲突，就只用「手柄」模式（手柄是浏览器原生读取，不碰系统）。
                </span>
              </div>
              <Slider
                label={`摇杆死区 ${(settings.deadzone * 100).toFixed(0)}%`}
                min={0.02}
                max={0.45}
                step={0.01}
                value={settings.deadzone}
                onChange={(v) => patch({ deadzone: v })}
              />
              <div className="field">
                <label>手柄序号</label>
                <div className="segmented">
                  {[0, 1, 2, 3].map((index) => (
                    <button
                      key={index}
                      type="button"
                      className={settings.padIndex === index ? 'active' : ''}
                      onClick={() => patch({ padIndex: index })}
                    >
                      第 {index + 1} 个
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>键盘对照（观众用的那套键位）</label>
                <div className="segmented">
                  {(
                    [
                      ['nbakol2-key-ol', '2KOL 预设'],
                      ['nbakol2-key-2k17', '2K17 预设'],
                      ['', '不显示'],
                    ] as Array<[string, string]>
                  ).map(([value, label]) => (
                    <button
                      key={value || 'off'}
                      type="button"
                      className={settings.equivPresetId === value ? 'active' : ''}
                      onClick={() => patch({ equivPresetId: value })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="hint">
                  手柄浮窗会把每个手柄键标出它在键盘上的等效键（例如 A ▸ S 传球）。观众用哪套键位就选哪套，选「不显示」则只显示手柄。
                </span>
              </div>
            </div>

            <div className="stack">
              <div className="card">
                <div className="card-head">
                  <h2>外观</h2>
                </div>
                <div className="field">
                  <label>主题色</label>
                  <div className="segmented">
                    {(
                      [
                        ['orange', '篮球橙'],
                        ['cyan', '电竞青'],
                        ['violet', '紫罗兰'],
                      ] as Array<[Settings['accent'], string]>
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={settings.accent === value ? 'active' : ''}
                        onClick={() => patch({ accent: value })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <Switch
                  label="键帽上显示动作名"
                  checked={settings.showActionNameOnKey}
                  onChange={(v) => patch({ showActionNameOnKey: v })}
                />
              </div>
              <div className="card">
                <div className="card-head">
                  <h2>其它</h2>
                </div>
                <div className="kv">
                  <span>版本</span>
                  <b>1.0.0</b>
                </div>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn ghost"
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
                    <button type="button" className="btn ghost danger" onClick={() => bridge.quit()}>
                      退出程序
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'help' && <HelpPanel status={status} />}
      </main>

      {!ready && <div className="loading">正在加载设置…</div>}
    </div>
  );
}

function StatusBadge({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className={`badge ${ok ? 'ok' : 'warn'}`}>
      <i />
      {text}
    </span>
  );
}

function Switch({
  label,
  tip,
  checked,
  onChange,
}: {
  label: string;
  tip?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="switch-row">
      <div>
        <span>{label}</span>
        {tip && <small>{tip}</small>}
      </div>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch" />
    </label>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="slider-row">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function HelpPanel({ status }: { status: StatusPayload }) {
  return (
    <section className="stack">
      <div className="card">
        <div className="card-head">
          <h2>三步上播</h2>
        </div>
        <ol className="steps">
          <li>
            <b>连上手柄</b>：手柄插 USB 或连蓝牙，随便按一下任意键。顶部显示「手柄已连接」就成了。
          </li>
          <li>
            <b>选方案</b>：去「按键方案」，用手柄玩就打「NBA2KOL2 · 手柄」；用键盘玩就选「2KOL 预设」。
          </li>
          <li>
            <b>开浮窗</b>：回「直播浮窗」点「开启浮窗」，浮窗会浮在游戏上面。拖到画面下角／右上角，鼠标穿透开着不影响操作。
          </li>
        </ol>
        <p className="hint">
          想在 OBS 里用：把「OBS 浏览器源」地址粘到 浏览器来源里，勾「允许透明」，比窗口捕获干净。
        </p>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>快捷键</h2>
        </div>
        <ul className="kv-list">
          <li>
            <span>显示 / 隐藏浮窗</span>
            <b>Ctrl + Shift + F</b>
          </li>
          <li>
            <span>锁定 / 解锁鼠标穿透</span>
            <b>Ctrl + Shift + L</b>
          </li>
        </ul>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>常见问题</h2>
        </div>
        <dl className="faq">
          <dt>手柄连上了但界面没反应？</dt>
          <dd>先在手柄上按一下任意键（浏览器要在收到一次输入后才会识别手柄）；还不行就拔插一次，或者换 USB 口（有些手柄要开「Xbox 模式」）。</dd>
          <dt>键盘按了不亮？</dt>
          <dd>看顶部「键盘监听中」是不是没亮：把它设成「键盘」或「两者都要」后重新开浮窗。当前状态：{status.hook ? '已在监听' : status.hookMessage || '未启动'}。</dd>
          <dt>观众看不到浮窗 / OBS 抓不到？</dt>
          <dd>透明窗口有的采集方式抓不到，改用「OBS 浏览器源」地址，或者把背景切「绿幕」+ 色度键。</dd>
          <dt>会影响游戏判定吗？</dt>
          <dd>手柄模式只读浏览器手柄 API，不发任何按键；键盘模式只「监听」按键，不注入、不拦截，不会改动游戏输入。</dd>
        </dl>
      </div>
    </section>
  );
}
