'use client';

import { Headphones } from 'lucide-react';
import type { Headfi } from '@/app/headfi/types';
import { AverageScoreBar, ScoreChip, hpModelLabel } from './matchMapScoreUi';

export type MatchMapReceiverCardStats = {
  average: number | null;
  evalCount: number;
  total: number;
  bestLabel: string | null;
  bestTotal: number | null;
  hasMaster: boolean;
};

type MatchMapReceiverCardProps = {
  hp: Headfi;
  stats: MatchMapReceiverCardStats;
  runningLabel: string | null;
  onOpen: () => void;
};

export function MatchMapReceiverCard({
  hp,
  stats,
  runningLabel,
  onOpen,
}: MatchMapReceiverCardProps) {
  const avgText =
    stats.average == null ? '미평가' : `평균 ${stats.average.toFixed(1)}`;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="rounded-xl p-2.5 text-left transition-opacity hover:opacity-90"
      style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--border)',
        color: 'var(--foreground)',
      }}
    >
      <div
        className="relative mb-3 flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg"
        style={{ background: 'var(--badge-bg)' }}
      >
        {hp.image_url ? (
          <img src={hp.image_url} alt="" className="size-full object-cover" />
        ) : (
          <Headphones className="size-10 opacity-40" aria-hidden />
        )}
        {runningLabel ? (
          <span
            className="absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
            style={{ background: 'color-mix(in srgb, var(--background) 70%, transparent)' }}
          >
            채점 중 {runningLabel}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-[10px] leading-relaxed opacity-60">{hp.brand || '—'}</p>
        <p className="text-sm font-semibold leading-relaxed">{hpModelLabel(hp)}</p>
        <p className="text-[11px] leading-relaxed opacity-60">{hp.category || '—'}</p>
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <span className="min-w-0 truncate text-[11px] leading-relaxed opacity-60">
            {stats.bestLabel ? `최고 ${stats.bestLabel}` : '최고 —'}
          </span>
          {stats.bestTotal != null ? (
            <ScoreChip total={stats.bestTotal} hasMaster={stats.hasMaster} />
          ) : (
            <span
              className="inline-flex h-7 min-w-10 items-center justify-center rounded-md px-1.5 text-[11px] opacity-50"
              style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
            >
              —
            </span>
          )}
        </div>
        <p className="text-[10px] leading-relaxed opacity-60 tabular-nums">
          {avgText} · 평가 {stats.evalCount}/{stats.total}
        </p>
        <AverageScoreBar average={stats.average} />
      </div>
    </button>
  );
}
