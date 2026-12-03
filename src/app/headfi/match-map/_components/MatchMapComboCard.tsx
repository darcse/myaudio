'use client';

import { Box } from 'lucide-react';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import { formatGearMapLabel } from '@/app/headfi/headfiComboUtils';
import { AverageScoreBar, ScoreChip } from './matchMapScoreUi';
import type { ConnectionGroup } from './connectionGroup';

export type MatchMapComboCardStats = {
  average: number | null;
  evalCount: number;
  total: number;
  bestLabel: string | null;
  bestTotal: number | null;
  hasMaster: boolean;
};

type MatchMapComboCardProps = {
  combo: HeadfiCombo;
  gearById: Map<number, Headfi>;
  connectionGroup: ConnectionGroup;
  released: boolean;
  stats: MatchMapComboCardStats;
  runningLabel: string | null;
  onOpen: () => void;
};

function comboThumbIds(combo: HeadfiCombo): Array<number | null> {
  const ids = [combo.source_id, combo.select1_id, combo.select2_id].filter(
    (id): id is number => id != null,
  );
  return [ids[0] ?? null, ids[1] ?? null, ids[2] ?? null];
}

function comboNameLines(
  combo: HeadfiCombo,
  gearById: Map<number, Headfi>,
): { line1: string; line2: string } {
  const source =
    combo.source_id != null ? gearById.get(combo.source_id) : undefined;
  const deviceLabels = [combo.select1_id, combo.select2_id]
    .filter((id): id is number => id != null)
    .map((id) => formatGearMapLabel(gearById.get(id)));
  const devicesText = deviceLabels.join(' + ');

  if (combo.source_id != null) {
    return {
      line1: `${formatGearMapLabel(source)} →`,
      line2: devicesText,
    };
  }
  return {
    line1: devicesText,
    line2: '',
  };
}

export function MatchMapComboCard({
  combo,
  gearById,
  connectionGroup,
  released,
  stats,
  runningLabel,
  onOpen,
}: MatchMapComboCardProps) {
  const thumbIds = comboThumbIds(combo);
  const { line1, line2 } = comboNameLines(combo, gearById);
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
        opacity: released ? 0.6 : 1,
      }}
    >
      <div className="relative mb-3 grid grid-cols-3 gap-1">
        {thumbIds.map((id, index) => {
          if (id == null) {
            return <div key={`empty-${index}`} className="aspect-square" aria-hidden />;
          }
          const gear = gearById.get(id);
          return (
            <div
              key={id}
              className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg"
              style={{ background: 'var(--badge-bg)' }}
            >
              {gear?.image_url ? (
                <img src={gear.image_url} alt="" className="size-full object-cover" />
              ) : (
                <Box className="size-6 opacity-40" aria-hidden />
              )}
            </div>
          );
        })}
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
        <div className="min-h-[2.6em]">
          <p className="truncate text-[13px] font-semibold leading-snug">{line1 || '\u00a0'}</p>
          <p className="truncate text-[13px] font-semibold leading-snug">{line2 || '\u00a0'}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          <span
            className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] opacity-70"
            style={{ border: '1px solid var(--border)' }}
          >
            {connectionGroup}
          </span>
          {released ? (
            <span
              className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] opacity-70"
              style={{ border: '1px solid var(--border)' }}
            >
              방출
            </span>
          ) : null}
        </div>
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
