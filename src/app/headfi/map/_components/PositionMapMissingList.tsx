'use client';

import type { Headfi } from '@/app/headfi/types';
import { deviceDisplayName, getPositionDotColor } from './positionMapUtils';

type PositionMapMissingListProps = {
  items: Headfi[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

export function PositionMapMissingList({
  items,
  selectedId,
  onSelect,
}: PositionMapMissingListProps) {
  if (items.length === 0) return null;

  return (
    <details
      className="rounded-xl p-3"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <summary className="cursor-pointer text-[13px] font-semibold">
        좌표 없는 기기 {items.length}개
      </summary>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => {
          const selected = selectedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
              style={{
                background: 'var(--badge-bg)',
                border: selected
                  ? '1px solid var(--foreground)'
                  : '1px solid var(--border)',
                outline: selected ? '2px solid var(--foreground)' : undefined,
              }}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: getPositionDotColor(item) }}
                aria-hidden
              />
              {deviceDisplayName(item)} · 평점 부족
            </button>
          );
        })}
      </div>
    </details>
  );
}
