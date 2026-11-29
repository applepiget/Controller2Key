import { keyLabel } from '../lib/keycodes';
import { describeBind } from '../lib/pad';
import { familyBindLabel, type PadFamily } from '../lib/padFamily';
import type { ActionItem } from '../hooks/useActionHistory';

interface Props {
  items: ActionItem[];
  connected: boolean;
  family?: PadFamily;
}

const fromLabel = (item: ActionItem, family?: PadFamily) => {
  if (item.id.startsWith('key:')) return keyLabel(item.id.slice(4));
  return (family && familyBindLabel(item.id, family)) || describeBind(item.id);
};

export function ActionTicker({ items, connected, family }: Props) {
  return (
    <div className="ticker">
      {items.length === 0 ? (
        <div className="ticker-idle">{connected ? '待命' : '等待输入'}</div>
      ) : (
        items.map((item, index) => (
          <div key={item.id} className={`ticker-item ${index === 0 ? 'latest' : ''}`}>
            <span className="tk-from">{fromLabel(item, family)}</span>
            {item.hintKey && item.source !== 'keyboard' && (
              <>
                <span className="tk-arrow">▸</span>
                <span className="tk-key">{keyLabel(item.hintKey)}</span>
              </>
            )}
            <span className="tk-action">{item.action}</span>
          </div>
        ))
      )}
    </div>
  );
}
