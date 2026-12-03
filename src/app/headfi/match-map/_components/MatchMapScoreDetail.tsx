'use client';

import { Loader2 } from 'lucide-react';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  computeMatchScoreDisplay,
  formatMatchScoreTotalLine,
} from '@/lib/headfiMatchScore';
import { ScoreBar, type MatchCacheRow } from './matchMapScoreUi';

export type MatchMapScoreDetailRow = {
  id: string;
  name: string;
  connection?: string;
  released: boolean;
  combo: HeadfiCombo;
  hp: Headfi;
  entry: MatchCacheRow | null;
};

type MatchMapScoreDetailProps = {
  row: MatchMapScoreDetailRow;
  loading: boolean;
  isAuthenticated: boolean | null;
  reanalyzeConfirm: boolean;
  onReanalyzeConfirmChange: (value: boolean) => void;
  onAnalyze: (combo: HeadfiCombo, hp: Headfi, force?: boolean) => void;
};

export function MatchMapScoreDetail({
  row,
  loading,
  isAuthenticated,
  reanalyzeConfirm,
  onReanalyzeConfirmChange,
  onAnalyze,
}: MatchMapScoreDetailProps) {
  const canAnalyze = Boolean(isAuthenticated) && !row.released && !loading;

  if (!row.entry) {
    return (
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold leading-snug">{row.name}</p>
          {row.connection ? (
            <p className="mt-0.5 text-[11px] opacity-60">{row.connection}</p>
          ) : null}
        </div>
        <p className="text-sm opacity-70">아직 평가하지 않았습니다</p>
        <button
          type="button"
          className="btn-apple btn-apple-secondary flex h-9 w-full items-center justify-center text-xs disabled:opacity-50"
          disabled={!canAnalyze}
          title={row.released ? '새 채점 불가' : undefined}
          onClick={() => {
            if (!canAnalyze) return;
            onAnalyze(row.combo, row.hp);
          }}
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin opacity-70" />
          ) : row.released ? (
            '새 채점 불가'
          ) : (
            '분석'
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold leading-snug">{row.name}</p>
        {row.connection ? (
          <p className="mt-0.5 text-[11px] opacity-60">{row.connection}</p>
        ) : null}
      </div>
      <ScoreBar label="드라이브 능력" value={row.entry.drive} />
      <ScoreBar label="음색 시너지" value={row.entry.synergy} />
      <ScoreBar label="장르 매칭" value={row.entry.genre} />
      <p className="text-sm font-semibold tabular-nums">
        {formatMatchScoreTotalLine(
          computeMatchScoreDisplay(
            row.entry.drive,
            row.entry.synergy,
            row.entry.genre,
            row.hp.pairing_combo_id,
            row.combo.id,
          ),
        )}
      </p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed opacity-80">
        {row.entry.comment || '—'}
      </p>
      {isAuthenticated ? (
        reanalyzeConfirm ? (
          <div className="space-y-2">
            <p className="text-xs opacity-70">캐시를 삭제하고 다시 분석합니다.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-apple btn-apple-secondary flex h-9 flex-1 items-center justify-center text-xs"
                disabled={loading}
                onClick={() => onReanalyzeConfirmChange(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="btn-apple btn-apple-primary flex h-9 flex-1 items-center justify-center text-xs disabled:opacity-50"
                disabled={loading || row.released}
                onClick={() => {
                  onAnalyze(row.combo, row.hp, true);
                  onReanalyzeConfirmChange(false);
                }}
              >
                {loading ? <Loader2 className="size-4 animate-spin opacity-70" /> : '확인'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn-apple btn-apple-secondary flex h-9 w-full items-center justify-center text-xs disabled:opacity-50"
            disabled={loading || row.released}
            onClick={() => onReanalyzeConfirmChange(true)}
          >
            {loading ? <Loader2 className="size-4 animate-spin opacity-70" /> : '재분석'}
          </button>
        )
      ) : null}
    </div>
  );
}
