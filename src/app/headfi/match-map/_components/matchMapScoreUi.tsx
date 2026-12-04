'use client';

import type { Headfi } from '@/app/headfi/types';

export type MatchCacheRow = {
  combo_id: string;
  target_gear_id: number;
  drive: number;
  synergy: number;
  genre: number;
  comment: string;
};

export function cellKey(comboId: string, hpId: number): string {
  return `${comboId}-${hpId}`;
}

export function hpModelLabel(item: Headfi): string {
  return (item.model || item.brand || '').trim();
}

export function compareHpModelNames(a: Headfi, b: Headfi): number {
  return hpModelLabel(a).localeCompare(hpModelLabel(b), 'en', { numeric: true, sensitivity: 'base' });
}

export function scoreCellBackground(total: number): string {
  if (total >= 270) {
    return 'color-mix(in srgb, #22a06b 62%, var(--card-bg))';
  }
  if (total >= 255) {
    return 'color-mix(in srgb, #e5a100 62%, var(--card-bg))';
  }
  if (total >= 235) {
    return 'color-mix(in srgb, #5bb8e8 55%, var(--card-bg))';
  }
  if (total >= 210) {
    return 'var(--match-score-gray-strong)';
  }
  return 'var(--match-score-gray-soft)';
}

export function scoreTextColor(total: number): string {
  if (total >= 270) return '#22a06b';
  if (total >= 255) return '#e5a100';
  if (total >= 235) return '#5bb8e8';
  return 'var(--foreground)';
}

export function averageScoreBarWidth(average: number): number {
  return Math.max(8, Math.min(100, ((average - 180) / 90) * 100));
}

export function AverageScoreBar({ average }: { average: number | null }) {
  return (
    <div className="h-1 overflow-hidden rounded-full" style={{ background: 'var(--badge-bg)' }}>
      {average != null ? (
        <div
          className="h-full rounded-full"
          style={{
            width: `${averageScoreBarWidth(average)}%`,
            background: scoreCellBackground(average),
          }}
        />
      ) : null}
    </div>
  );
}

export function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="opacity-70">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--badge-bg)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${value}%`, background: 'var(--foreground)' }}
        />
      </div>
    </div>
  );
}

export function ScoreChip({
  total,
  hasMaster,
}: {
  total: number;
  hasMaster: boolean;
}) {
  return (
    <span
      className="relative inline-flex h-7 min-w-10 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums"
      style={{
        background: scoreCellBackground(total),
        border: hasMaster
          ? '2px solid color-mix(in srgb, #e5a100 75%, var(--border))'
          : '1px solid var(--border)',
      }}
    >
      {total}
      {hasMaster ? (
        <span
          className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full text-[7px] font-bold leading-none"
          style={{ background: '#e5a100', color: 'var(--background)' }}
          aria-hidden
        >
          M
        </span>
      ) : null}
    </span>
  );
}
