import type { ActionItem } from '../hooks/useActionHistory';

interface Props {
  items: ActionItem[];
  connected: boolean;
}

export function ActionTicker({ items, connected }: Props) {
  return (
    <div className="ticker">
      {items.length === 0 ? (
        <div className="ticker-idle">{connected ? '待命' : '等待输入'}</div>
      ) : (
        items.map((item, index) => (
          <div key={item.id} className={`ticker-item ${index === 0 ? 'latest' : ''}`}>
            {item.action}
          </div>
        ))
      )}
    </div>
  );
}
