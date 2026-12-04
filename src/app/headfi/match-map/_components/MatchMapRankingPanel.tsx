'use client';

import { AverageScoreBar, scoreCellBackground, scoreCellTextColor } from './matchMapScoreUi';
import type { MatchMapListTab } from './MatchMapToolbar';

export type MatchMapRankingItem = {
  id: string;
  name: string;
  average: number;
  evalCount: number;
  subtitle: string;
};

type MatchMapRankingPanelProps = {
  mode: MatchMapListTab;
  items: MatchMapRankingItem[];
  onSelect: (id: string) => void;
};

function rankingTitle(mode: MatchMapListTab): string {
  if (mode === 'headphone') return '헤드폰 평균 순위';
  if (mode === 'earphone') return '이어폰 평균 순위';
  return '조합 평균 순위';
}

export function MatchMapRankingPanel({ mode, items, onSelect }: MatchMapRankingPanelProps) {
  const visible = items.slice(0, 10);
  const title = rankingTitle(mode);

  return (
    <aside
      className="rounded-xl p-3 lg:sticky lg:top-3"
      style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--border)',
      }}
    >
      <p className="text-[10px] font-semibold tracking-wide opacity-60">{title}</p>
      <p className="mb-2.5 mt-1 text-[11px] opacity-60">
        평가된 {items.length}개 · 누르면 채점
      </p>
      {items.length === 0 ? (
        <p
          className="rounded-lg px-2.5 py-3 text-center text-[11px] opacity-60"
          style={{ border: '1px dashed var(--border)' }}
        >
          아직 평가된 항목이 없습니다
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {visible.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="w-full rounded-lg px-2 py-1.5 text-left transition-opacity hover:opacity-90"
              style={{ border: '1px solid var(--border)' }}
            >
              <div className="flex items-center gap-1.5">
                <span className="w-4 shrink-0 text-[11px] tabular-nums opacity-60">
                  #{index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">{item.name}</span>
                <span
                  className="inline-flex h-7 min-w-10 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums"
                  style={{
                    background: scoreCellBackground(item.average),
                    color: scoreCellTextColor(item.average),
                    border: '1px solid var(--border)',
                  }}
                >
                  {item.average.toFixed(1)}
                </span>
              </div>
              <div className="ml-6 mt-1.5">
                <AverageScoreBar average={item.average} />
              </div>
              <p className="ml-6 mt-1 text-[10px] opacity-60">{item.subtitle}</p>
            </button>
          ))}
          {items.length > 10 ? (
            <p className="pt-1 text-center text-[10px] opacity-50">
              상위 10개 · 전체 {items.length}개
            </p>
          ) : null}
        </div>
      )}
    </aside>
  );
}
