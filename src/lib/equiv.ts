import { parseBindId } from './pad';
import type { Preset } from './types';

/**
 * 2KOL2 手柄 → 键盘「等效键」对照规则。
 *
 * 为什么需要这张表：主播用手柄玩，观众里有一部分用键盘玩。观众看到「A 键亮了」不知道对应
 * 键盘上按什么，所以浮窗要同时显示等效键。动作名是两边都有的公共信息，但叫法不完全一致
 * （手柄叫「假传 / 挡拆」，键盘叫「击地传球」），所以按「绑定 → 关键字」给一份对照。
 *
 * 关键字按优先级排列；先做精确匹配（动作名完全等于关键字），再做包含匹配。
 */
const EQUIV_KEYWORDS: Record<string, string[]> = {
  'btn:0': ['普通传球', '传球'],
  'btn:1': ['击地传球', '假传'],
  'btn:2': ['投篮', '抢断'],
  'btn:3': ['高吊传球', '盖帽篮板'],
  'btn:4': ['呼叫战术', '战术'],
  'btn:5': ['图标传球'],
  'btn:6': ['背身单打', '背身'],
  'btn:7': ['冲刺', '加速'],
  'btn:8': ['暂停', '菜单'],
  'btn:9': ['动态战术', '战术板'],
  'btn:10': ['精准传球'],
  'btn:11': ['特殊运球'],
  'axis:0:-': ['向左移动', '向左'],
  'axis:0:+': ['向右移动', '向右'],
  'axis:1:-': ['向前移动', '向上移动', '向上'],
  'axis:1:+': ['向后移动', '向下移动', '向下'],
  'axis:2:-': ['特殊方向 左'],
  'axis:2:+': ['特殊方向 右'],
  'axis:3:-': ['特殊方向 上'],
  'axis:3:+': ['特殊方向 下'],
};

const codeOf = (id: string): string | undefined => {
  const parsed = parseBindId(id);
  return parsed && parsed.type === 'key' ? parsed.code : undefined;
};

function findKey(preset: Preset, keywords: string[]): string | undefined {
  const binds = preset.binds.filter((bind) => codeOf(bind.id) !== undefined);
  const exact = binds.find((bind) => keywords.some((keyword) => bind.action === keyword));
  if (exact) return codeOf(exact.id);
  const contains = binds.find((bind) => keywords.some((keyword) => bind.action.includes(keyword)));
  if (contains) return codeOf(contains.id);
  return undefined;
}

/**
 * 计算「手柄方案每条绑定 → 等效键盘键」的映射。
 * 手柄方案里已显式写好的 key 优先；其余按关键字对照；再不行就按动作名做包含匹配兜底。
 */
export function buildKeyEquivalence(padPreset: Preset | undefined, keyPreset: Preset | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!padPreset || !keyPreset) return map;

  for (const bind of padPreset.binds) {
    if (bind.key) {
      map.set(bind.id, bind.key);
      continue;
    }
    const keywords = EQUIV_KEYWORDS[bind.id];
    if (keywords) {
      const code = findKey(keyPreset, keywords);
      if (code) map.set(bind.id, code);
      continue;
    }
    // 通用兜底：动作名能对上（含互相包含）就用对上的那个键
    const hit = keyPreset.binds.find(
      (candidate) =>
        parseBindId(candidate.id)?.type === 'key' &&
        (candidate.action === bind.action || candidate.action.includes(bind.action) || bind.action.includes(candidate.action)),
    );
    if (hit) {
      const parsed = parseBindId(hit.id);
      if (parsed && parsed.type === 'key') map.set(bind.id, parsed.code);
    }
  }
  return map;
}
