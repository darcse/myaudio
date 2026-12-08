'use client';

import { Loader2 } from 'lucide-react';
import type { PlottedDevice } from './positionMapTypes';
import {
  POSITION_DOT_LEGEND,
  buildSpreadPoints,
  computeFitRange,
  deviceModelName,
  getPositionDotColor,
} from './positionMapUtils';

type PositionMapQuadViewProps = {
  plotted: PlottedDevice[];
  selectedId: number | null;
  nearestIds: Set<number> | null;
  regenerating: boolean;
  onSelect: (id: number) => void;
};

const QUADRANTS = [
  { title: '따뜻 · 분석적', left: '0%', top: '0%', align: 'left', justify: 'flex-start', tint: true },
  { title: '차가움 · 분석적', left: '50%', top: '0%', align: 'right', justify: 'flex-start', tint: false },
  { title: '따뜻 · 음악적', left: '0%', top: '50%', align: 'left', justify: 'flex-end', tint: false },
  { title: '차가움 · 음악적', left: '50%', top: '50%', align: 'right', justify: 'flex-end', tint: true },
] as const;

export function PositionMapQuadView({
  plotted,
  selectedId,
  nearestIds,
  regenerating,
  onSelect,
}: PositionMapQuadViewProps) {
  const { rx, ry } = computeFitRange(plotted);
  const points = buildSpreadPoints(plotted, rx, ry);

  return (
    <div
      className="relative rounded-xl p-3"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      {regenerating ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center rounded-xl"
          style={{ background: 'color-mix(in srgb, var(--card-bg) 55%, transparent)' }}
        >
          <Loader2 className="size-8 animate-spin opacity-80" strokeWidth={1.75} />
        </div>
      ) : null}

      <div className="relative w-full aspect-[7/5]">
        {QUADRANTS.map((quad) => (
          <div
            key={quad.title}
            className="pointer-events-none absolute flex w-1/2 h-1/2 flex-col p-2 text-[11px] font-bold opacity-70"
            style={{
              left: quad.left,
              top: quad.top,
              textAlign: quad.align,
              justifyContent: quad.justify,
              borderRadius: 10,
              background: quad.tint ? 'var(--badge-bg)' : 'transparent',
              border: '1px solid var(--border)',
            }}
          >
            {quad.title}
          </div>
        ))}

        <span className="pointer-events-none absolute left-1/2 top-0.5 -translate-x-1/2 text-[11px] opacity-70">
          ▲ 분석적
        </span>
        <span className="pointer-events-none absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[11px] opacity-70">
          ▼ 음악적
        </span>
        <span className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 text-[11px] opacity-70">
          ◀ 따뜻함
        </span>
        <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[11px] opacity-70">
          차가움 ▶
        </span>

        {points.map((point) => {
          const selected = selectedId === point.item.id;
          const dimmed = nearestIds != null && !nearestIds.has(point.item.id);
          const labelLeft = point.leftPct > 62;
          return (
            <div key={point.item.id}>
              <button
                type="button"
                aria-label={deviceModelName(point.item)}
                onClick={() => onSelect(point.item.id)}
                className="absolute size-3.5 rounded-full border-2 p-0"
                style={{
                  left: `calc(${point.leftPct}% + ${point.offsetX}px)`,
                  top: `calc(${point.topPct}% + ${point.offsetY}px)`,
                  transform: 'translate(-50%, -50%)',
                  background: getPositionDotColor(point.item),
                  borderColor: 'var(--card-bg)',
                  outline: selected ? '3px solid var(--foreground)' : undefined,
                  opacity: dimmed ? 0.18 : 1,
                  zIndex: selected ? 3 : 1,
                }}
              />
              <span
                className="pointer-events-none absolute whitespace-nowrap text-[10px]"
                style={{
                  left: `calc(${point.leftPct}% + ${point.offsetX}px)`,
                  top: `calc(${point.topPct}% + ${point.offsetY}px)`,
                  transform: labelLeft
                    ? 'translate(calc(-100% - 10px), -50%)'
                    : 'translate(10px, -50%)',
                  textShadow: '0 0 3px var(--card-bg), 0 0 3px var(--card-bg)',
                  opacity: dimmed ? 0.18 : 1,
                  zIndex: selected ? 3 : 1,
                }}
              >
                {deviceModelName(point.item)}
              </span>
            </div>
          );
        })}

        {plotted.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm opacity-50">
            표시할 좌표가 없습니다
          </div>
        ) : null}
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
      <p className="mt-1.5 text-xs opacity-60">
        확대 표시 중: 가로 ±{Math.round(rx * 100)}, 세로 ±{Math.round(ry * 100)} (가운데가 0)
      </p>
    </div>
  );
}
