/** 键盘键位统一使用 KeyboardEvent.code 作为标识，例如 "KeyW" / "Space" / "ArrowUp" */

export type KeyCode = string;

/**
 * 一条映射：手柄输入或键盘键位 -> 游戏动作。
 * id 形如 "btn:0"、"axis:0:-"、"axis:0:+"、"key:KeyW"
 */
export interface Bind {
  id: string;
  /** 需要高亮的键盘键；手柄方案里表示"等效键"，可为空 */
  key?: KeyCode;
  /** 中文动作名，浮窗上会显示 */
  action: string;
}

export interface Preset {
  id: string;
  name: string;
  kind: 'pad' | 'keyboard';
  desc: string;
  binds: Bind[];
}

export interface Settings {
  version: number;
  presetId: string;
  customPresets: Preset[];
  /** 采集哪种输入 */
  inputSource: 'pad' | 'keyboard' | 'both';
  showPad: boolean;
  showKeyboard: boolean;
  showActions: boolean;
  /** 摇杆死区 0.02 ~ 0.45 */
  deadzone: number;
  /** 浮窗缩放 0.6 ~ 2.0 */
  scale: number;
  /** 浮窗背景：透明 / 纯黑 / 绿幕 */
  bg: 'transparent' | 'black' | 'chroma';
  accent: 'orange' | 'cyan' | 'violet';
  showActionNameOnKey: boolean;
  /** 鼠标穿透（锁定），默认开启，防止浮窗挡住游戏 */
  locked: boolean;
  alwaysOnTop: boolean;
  /** 手柄序号，多手柄时为 0 */
  padIndex: number;
  /**
   * 手柄方案用哪套键盘键位做「等效键」对照，供用键盘的观众学习；空字符串表示不显示。
   */
  equivPresetId: string;
}

export interface KeyEventPayload {
  type: 'key';
  /** Windows 虚拟键码 */
  vk: number;
  extended: boolean;
  down: boolean;
}

export interface StatusPayload {
  hook: boolean;
  hookMessage: string;
  serverPort: number;
  overlayOpen: boolean;
  overlayVisible: boolean;
}
