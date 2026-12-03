'use client';

import type { CSSProperties } from 'react';

export type MatchMapBestCell = {
  hpName: string;
  score: number;
  comboLabel: string;
  hasMaster: boolean;
};

export type MatchMapBestAvgCombo = {
  comboLabel: string;
  average: number;
  evalCount: number;
  maxScore: number;
};

export type MatchMapBestAvgHeadphone = {
  hpName: string;
  average: number;
  evalCount: number;
  maxScore: number;
};

type MatchMapSummaryCardsProps = {
  bestCell: MatchMapBestCell | null;
  bestAvgCombo: MatchMapBestAvgCombo | null;
  bestAvgHeadphone: MatchMapBestAvgHeadphone | null;
};

const cardStyle: CSSProperties = {
  background: 'var(--card-bg)',
  border: '1px solid var(--border)',
};

export function MatchMapSummaryCards({
  bestCell,
  bestAvgCombo,
  bestAvgHeadphone,
}: MatchMapSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div className="rounded-xl p-3" style={cardStyle}>
        <p className="text-[11px] font-semibold opacity-60">최고 매칭 조합</p>
        {bestCell ? (
          <div className="mt-1.5 space-y-1">
            <p className="text-sm font-semibold leading-snug">
              {bestCell.hpName}
              {bestCell.hasMaster ? (
                <span
                  className="ml-1 inline-flex size-3.5 items-center justify-center rounded-full align-middle text-[7px] font-bold leading-none"
                  style={{ background: '#e5a100', color: 'var(--background)' }}
                  aria-hidden
                >
                  M
                </span>
              ) : null}
            </p>
            <p className="text-lg font-semibold tabular-nums">
              {bestCell.score}
              <span className="ml-1 text-xs font-medium opacity-60">/ 300</span>
            </p>
            <p className="text-xs opacity-70">{bestCell.comboLabel}</p>
          </div>
        ) : (
          <p className="mt-2 text-sm opacity-50">—</p>
        )}
      </div>

      <div className="rounded-xl p-3" style={cardStyle}>
        <p className="text-[11px] font-semibold opacity-60">평균 최고 조합</p>
        {bestAvgCombo ? (
          <div className="mt-1.5 space-y-1">
            <p className="text-sm font-semibold leading-snug">{bestAvgCombo.comboLabel}</p>
            <p className="text-lg font-semibold tabular-nums">
              {bestAvgCombo.average.toFixed(1)}
            </p>
            <p className="text-xs opacity-70">
              {bestAvgCombo.evalCount}개 모델 평가 · 최고 {bestAvgCombo.maxScore}점
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm opacity-50">—</p>
        )}
      </div>

      <div className="rounded-xl p-3" style={cardStyle}>
        <p className="text-[11px] font-semibold opacity-60">평균 최고 헤드폰</p>
        {bestAvgHeadphone ? (
          <div className="mt-1.5 space-y-1">
            <p className="text-sm font-semibold leading-snug">{bestAvgHeadphone.hpName}</p>
            <p className="text-lg font-semibold tabular-nums">
              {bestAvgHeadphone.average.toFixed(1)}
            </p>
            <p className="text-xs opacity-70">
              {bestAvgHeadphone.evalCount}개 조합 평가 · 최고 {bestAvgHeadphone.maxScore}점
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm opacity-50">—</p>
        )}
      </div>
    </div>
  );
}
