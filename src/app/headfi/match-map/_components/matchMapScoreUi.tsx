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
    return 'color-mix(in srgb, var(--gold) 68%, var(--card-bg))';
  }
  if (total >= 260) {
    return 'color-mix(in srgb, var(--score-mid) 50%, var(--card-bg))';
  }
  if (total >= 245) {
    return 'color-mix(in srgb, var(--score-mid) 20%, var(--card-bg))';
  }
  if (total >= 230) {
    return 'var(--match-score-gray-strong)';
  }
  return 'var(--match-score-gray-soft)';
}

export function scoreCellTextColor(total: number): string {
  if (total >= 270) return 'var(--accent-fg)';
  if (total >= 260) return 'var(--score-mid-fg)';
  return 'var(--foreground)';
}

export function scoreTextColor(total: number): string {
  if (total >= 270) return 'var(--gold)';
  if (total >= 260) return 'var(--score-mid)';
  if (total >= 245) return 'color-mix(in srgb, var(--score-mid) 45%, var(--muted))';
  return 'var(--foreground)';
}

export function averageScoreBarWidth(average: number): number {
  return Math.max(8, Math.min(100, ((average - 190) / 80) * 100));
}

export function averageScoreBarColor(average: number): string {
  if (average >= 261) return 'var(--gold)';
  if (average >= 256) return 'var(--score-mid)';
  if (average >= 251) return 'color-mix(in srgb, var(--score-mid) 76%, transparent)';
  if (average >= 246) return 'color-mix(in srgb, var(--score-mid) 56%, transparent)';
  if (average >= 240) return 'color-mix(in srgb, var(--score-mid) 38%, transparent)';
  return 'color-mix(in srgb, var(--muted) 45%, transparent)';
}

export function AverageScoreBar({ average }: { average: number | null }) {
  return (
    <div className="h-1 overflow-hidden rounded-full" style={{ background: 'var(--badge-bg)' }}>
      {average != null ? (
        <div
          className="h-full rounded-full"
          style={{
            width: `${averageScoreBarWidth(average)}%`,
            background: averageScoreBarColor(average),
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
        color: scoreCellTextColor(total),
        border: hasMaster
          ? '2px solid color-mix(in srgb, var(--gold) 75%, var(--border))'
          : '1px solid var(--border)',
      }}
    >
      {total}
      {hasMaster ? (
        <span
          className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full text-[7px] font-bold leading-none"
          style={{ background: 'var(--gold)', color: 'var(--background)' }}
          aria-hidden
        >
          M
        </span>
      ) : null}
    </span>
  );
}
