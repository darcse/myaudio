'use client';

import type { PlottedDevice } from './positionMapTypes';
import {
  POSITION_DOT_LEGEND,
  deviceModelName,
  getPositionDotColor,
  gridColumnIndex,
  gridRowIndex,
} from './positionMapUtils';

type PositionMapGridViewProps = {
  plotted: PlottedDevice[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

const COL_LABELS = ['따뜻함', '중립', '차가움'] as const;
const ROW_LABELS = ['분석적', '균형', '음악적'] as const;

export function PositionMapGridView({ plotted, selectedId, onSelect }: PositionMapGridViewProps) {
  return (
    <div
      className="rounded-xl p-3"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <div className="grid grid-cols-[34px_repeat(3,minmax(0,1fr))] gap-1.5">
        <div />
        {COL_LABELS.map((label) => (
          <div
            key={label}
            className="flex items-center justify-center text-center text-[11px] opacity-70"
          >
            {label}
          </div>
        ))}
        {ROW_LABELS.map((rowLabel, row) => (
          <div key={rowLabel} className="contents">
            <div className="flex items-center justify-center text-center text-[11px] opacity-70">
              {rowLabel}
            </div>
            {COL_LABELS.map((_, col) => {
              const list = plotted.filter(
                (rowItem) =>
                  gridColumnIndex(rowItem.coords.x) === col &&
                  gridRowIndex(rowItem.coords.y) === row,
              );
              return (
                <div
                  key={`${row}-${col}`}
                  className="min-h-[92px] rounded-[10px] p-1.5"
                  style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
                >
                  <p className="mb-1 text-[11px] opacity-60">{list.length}개</p>
                  <div className="flex flex-col gap-0.5">
                    {list.map((entry) => {
                      const selected = selectedId === entry.item.id;
                      return (
                        <button
                          key={entry.item.id}
                          type="button"
                          title={deviceModelName(entry.item)}
                          onClick={() => onSelect(entry.item.id)}
                          className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-left text-[11px]"
                          style={{
                            background: 'var(--card-bg)',
                            outline: selected ? '2px solid var(--foreground)' : undefined,
                          }}
                        >
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: getPositionDotColor(entry.item) }}
                            aria-hidden
                          />
                          <span className="min-w-0 truncate">{deviceModelName(entry.item)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        {POSITION_DOT_LEGEND.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5 opacity-90">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: entry.color }}
              aria-hidden
            />
            {entry.label}
          </span>
        ))}
      </div>
    </div>
  );
}
