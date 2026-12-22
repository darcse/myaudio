'use client';

import type { BarSortKey, PlottedDevice } from './positionMapTypes';
import { deviceModelName, getPositionDotColor } from './positionMapUtils';
import { filterToggleStyle } from '@/lib/toggleStyles';

type PositionMapBarViewProps = {
  plotted: PlottedDevice[];
  selectedId: number | null;
  sortKey: BarSortKey;
  onSortKeyChange: (value: BarSortKey) => void;
  onSelect: (id: number) => void;
};

function AxisTrack({ value, maxAbs }: { value: number; maxAbs: number }) {
  const width = maxAbs > 0 ? (Math.abs(value) / maxAbs) * 50 : 0;
  return (
    <span className="relative block h-3 rounded-md" style={{ background: 'var(--badge-bg)' }}>
      <span
        className="absolute top-[-2px] bottom-[-2px] w-px"
        style={{ left: '50%', background: 'var(--foreground)', opacity: 0.45 }}
        aria-hidden
      />
      <span
        className="absolute top-0.5 bottom-0.5 rounded"
        style={{
          left: `${value < 0 ? 50 - width : 50}%`,
          width: `${Math.max(width, 1)}%`,
          background: 'var(--link)',
        }}
      />
    </span>
  );
}

export function PositionMapBarView({
  plotted,
  selectedId,
  sortKey,
  onSortKeyChange,
  onSelect,
}: PositionMapBarViewProps) {
  const rx = Math.max(0.25, ...plotted.map((row) => Math.abs(row.coords.x)));
  const ry = Math.max(0.12, ...plotted.map((row) => Math.abs(row.coords.y)));
  const sorted = [...plotted].sort((a, b) => a.coords[sortKey] - b.coords[sortKey]);

  return (
    <div
      className="rounded-xl p-3"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <div className="mb-2 grid grid-cols-[minmax(90px,190px)_1fr_1fr] items-center gap-2.5 px-1.5 text-xs">
        <span className="opacity-70">정렬</span>
        <button
          type="button"
          onClick={() => onSortKeyChange('x')}
          className="justify-self-start rounded-full px-2.5 py-1 font-medium"
          style={filterToggleStyle(sortKey === 'x')}
          aria-pressed={sortKey === 'x'}
        >
          따뜻함 ↔ 차가움
        </button>
        <button
          type="button"
          onClick={() => onSortKeyChange('y')}
          className="justify-self-start rounded-full px-2.5 py-1 font-medium"
          style={filterToggleStyle(sortKey === 'y')}
          aria-pressed={sortKey === 'y'}
        >
          음악적 ↔ 분석적
        </button>
      </div>

      <div className="flex flex-col gap-0.5">
        {sorted.map((row) => {
          const selected = selectedId === row.item.id;
          return (
            <button
              key={row.item.id}
              type="button"
              onClick={() => onSelect(row.item.id)}
              className="grid grid-cols-[minmax(90px,190px)_1fr_1fr] items-center gap-2.5 rounded-lg px-1.5 py-1 text-left text-xs"
              style={{ background: selected ? 'var(--badge-bg)' : 'transparent' }}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: getPositionDotColor(row.item) }}
                  aria-hidden
                />
                <span className="truncate">{deviceModelName(row.item)}</span>
              </span>
              <AxisTrack value={row.coords.x} maxAbs={rx} />
              <AxisTrack value={row.coords.y} maxAbs={ry} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
