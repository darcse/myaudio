'use client';

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  formatComboConnectionParts,
  formatComboMapLabel,
  formatListenHistoryComboBaseLabel,
  isMatchExcludedCombo,
  isReleasedHeadfiCombo,
} from '@/app/headfi/headfiComboUtils';
import {
  computeMatchScoreDisplay,
  formatMatchScoreTotalLine,
} from '@/lib/headfiMatchScore';
import {
  ScoreBar,
  ScoreChip,
  cellKey,
  compareHpModelNames,
  hpModelLabel,
  type MatchCacheRow,
} from './matchMapScoreUi';
import {
  comboBatchKey,
  hpBatchKey,
  type MatchBatchState,
} from './useMatchBatch';

export type ScoreListModalTarget =
  | { mode: 'receiver'; hp: Headfi }
  | { mode: 'combo'; combo: HeadfiCombo };

type MatchMapScoreListModalProps = {
  target: ScoreListModalTarget;
  receivers: Headfi[];
  combos: HeadfiCombo[];
  gearById: Map<number, Headfi>;
  cacheByKey: Map<string, MatchCacheRow>;
  loadingCells: Set<string>;
  batchByKey: Record<string, MatchBatchState>;
  isAuthenticated: boolean | null;
  onClose: () => void;
  onAnalyze: (
    combo: HeadfiCombo,
    hp: Headfi,
    force?: boolean,
  ) => Promise<MatchCacheRow | 'skipped' | null>;
  onRunHpBatch: (hp: Headfi, options: { force: boolean; onlyFailed?: boolean }) => void;
  onRunComboBatch: (combo: HeadfiCombo, options: { force: boolean; onlyFailed?: boolean }) => void;
  onStopBatch: (key: string) => void;
};

type ListRow = {
  id: string;
  name: string;
  connection?: string;
  released: boolean;
  combo: HeadfiCombo;
  hp: Headfi;
  entry: MatchCacheRow | null;
  total: number | null;
  hasMaster: boolean;
};

function sortRows(rows: ListRow[]): ListRow[] {
  const evaluated = rows
    .filter((row) => row.total != null)
    .sort((a, b) => {
      const diff = (b.total ?? 0) - (a.total ?? 0);
      return diff !== 0 ? diff : a.name.localeCompare(b.name, 'en', { numeric: true });
    });
  const pending = rows
    .filter((row) => row.total == null)
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  return [...evaluated, ...pending];
}

export function MatchMapScoreListModal({
  target,
  receivers,
  combos,
  gearById,
  cacheByKey,
  loadingCells,
  batchByKey,
  isAuthenticated,
  onClose,
  onAnalyze,
  onRunHpBatch,
  onRunComboBatch,
  onStopBatch,
}: MatchMapScoreListModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reanalyzeConfirmId, setReanalyzeConfirmId] = useState<string | null>(null);
  const [forceConfirm, setForceConfirm] = useState(false);

  const batchKey =
    target.mode === 'receiver' ? hpBatchKey(target.hp.id) : comboBatchKey(target.combo.id);
  const batch = batchByKey[batchKey];
  const batchRunning = Boolean(batch?.running);
  const failedCount = batch?.failedIds.length ?? 0;

  const scorableCombos = useMemo(
    () =>
      combos.filter(
        (combo) => !isReleasedHeadfiCombo(combo, gearById) && !isMatchExcludedCombo(combo, gearById),
      ),
    [combos, gearById],
  );

  const batchDisabled =
    !isAuthenticated ||
    batchRunning ||
    (target.mode === 'combo' &&
      (isReleasedHeadfiCombo(target.combo, gearById) ||
        isMatchExcludedCombo(target.combo, gearById)));

  const rows = useMemo(() => {
    const built: ListRow[] = [];
    if (target.mode === 'receiver') {
      const hp = target.hp;
      for (const combo of combos) {
        const entry = cacheByKey.get(cellKey(combo.id, hp.id)) ?? null;
        const scoreDisplay = entry
          ? computeMatchScoreDisplay(
              entry.drive,
              entry.synergy,
              entry.genre,
              hp.pairing_combo_id,
              combo.id,
            )
          : null;
        built.push({
          id: combo.id,
          name: formatListenHistoryComboBaseLabel(combo, gearById),
          connection: formatComboConnectionParts(combo).join(' · ') || undefined,
          released: isReleasedHeadfiCombo(combo, gearById),
          combo,
          hp,
          entry,
          total: scoreDisplay?.displayTotal ?? null,
          hasMaster: scoreDisplay?.hasMasterBonus ?? false,
        });
      }
    } else {
      const combo = target.combo;
      const sortedReceivers = [...receivers].sort(compareHpModelNames);
      for (const hp of sortedReceivers) {
        const entry = cacheByKey.get(cellKey(combo.id, hp.id)) ?? null;
        const scoreDisplay = entry
          ? computeMatchScoreDisplay(
              entry.drive,
              entry.synergy,
              entry.genre,
              hp.pairing_combo_id,
              combo.id,
            )
          : null;
        built.push({
          id: String(hp.id),
          name: hpModelLabel(hp),
          released: isReleasedHeadfiCombo(combo, gearById),
          combo,
          hp,
          entry,
          total: scoreDisplay?.displayTotal ?? null,
          hasMaster: scoreDisplay?.hasMasterBonus ?? false,
        });
      }
    }
    return sortRows(built);
  }, [cacheByKey, combos, gearById, receivers, target]);

  const summary = useMemo(() => {
    const scorableIds = new Set(scorableCombos.map((combo) => combo.id));
    const scored = rows.filter((row) => {
      if (row.total == null) return false;
      if (target.mode === 'receiver') return scorableIds.has(row.combo.id);
      return true;
    });
    const totalTargets =
      target.mode === 'receiver' ? scorableCombos.length : receivers.length;
    if (scored.length === 0) {
      return { average: null as number | null, evaluated: 0, total: totalTargets, max: null as number | null };
    }
    const sum = scored.reduce((acc, row) => acc + (row.total ?? 0), 0);
    const max = Math.max(...scored.map((row) => row.total ?? 0));
    return {
      average: sum / scored.length,
      evaluated: scored.length,
      total: totalTargets,
      max,
    };
  }, [receivers.length, rows, scorableCombos, target.mode]);

  const title =
    target.mode === 'receiver'
      ? hpModelLabel(target.hp)
      : formatComboMapLabel(target.combo, gearById);
  const thumbnail = target.mode === 'receiver' ? target.hp.image_url : null;
  const category = target.mode === 'receiver' ? target.hp.category : null;

  return createPortal(
    <div
      className="modal-overlay-apple fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="modal-panel-apple relative flex max-h-[min(90dvh,44rem)] w-full max-w-lg flex-col overflow-hidden px-5 pb-5 pt-2 sm:px-7 sm:pb-7 sm:pt-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute top-1.5 right-3 flex size-7 items-center justify-center text-2xl font-semibold opacity-60 transition-opacity hover:opacity-100 sm:top-2 sm:right-4"
          onClick={onClose}
          aria-label="닫기"
        >
          &times;
        </button>

        <div className="mb-3 border-b pb-3 pr-9" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-start gap-3 pt-7">
            {thumbnail ? (
              <img
                src={thumbnail}
                alt=""
                className="size-12 shrink-0 rounded-md object-cover"
                style={{ border: '1px solid var(--border)' }}
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <h2 className="section-title text-lg leading-snug">{title}</h2>
              {category ? (
                <p className="mt-0.5 text-xs opacity-60">{category}</p>
              ) : null}
              <p className="mt-1.5 text-xs opacity-70">
                {summary.average == null
                  ? `평균 — · 평가 ${summary.evaluated}/${summary.total} · 최고 —`
                  : `평균 ${summary.average.toFixed(1)} · 평가 ${summary.evaluated}/${summary.total} · 최고 ${summary.max}`}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          {batchRunning ? (
            <>
              <span className="text-xs tabular-nums opacity-70">
                {batch?.current}/{batch?.total}
              </span>
              <button
                type="button"
                className="btn-apple btn-apple-secondary flex h-8 items-center px-3 text-xs"
                onClick={() => onStopBatch(batchKey)}
              >
                중단
              </button>
            </>
          ) : forceConfirm ? (
            <div className="flex w-full flex-wrap items-center gap-2">
              <p className="text-xs opacity-70">기존 점수도 다시 채점합니다.</p>
              <button
                type="button"
                className="btn-apple btn-apple-secondary flex h-8 items-center px-3 text-xs"
                onClick={() => setForceConfirm(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="btn-apple btn-apple-primary flex h-8 items-center px-3 text-xs disabled:opacity-50"
                disabled={batchDisabled}
                onClick={() => {
                  setForceConfirm(false);
                  if (target.mode === 'receiver') onRunHpBatch(target.hp, { force: true });
                  else onRunComboBatch(target.combo, { force: true });
                }}
              >
                확인
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn-apple btn-apple-secondary flex h-8 items-center px-3 text-xs disabled:opacity-50"
                disabled={batchDisabled}
                onClick={() => {
                  if (target.mode === 'receiver') onRunHpBatch(target.hp, { force: false });
                  else onRunComboBatch(target.combo, { force: false });
                }}
              >
                전체 매칭
              </button>
              <button
                type="button"
                className="btn-apple btn-apple-secondary flex h-8 items-center px-3 text-xs disabled:opacity-50"
                disabled={batchDisabled}
                onClick={() => setForceConfirm(true)}
              >
                재채점 포함 전체 매칭
              </button>
              {failedCount > 0 ? (
                <button
                  type="button"
                  className="btn-apple btn-apple-secondary flex h-8 items-center px-3 text-xs disabled:opacity-50"
                  disabled={batchDisabled}
                  onClick={() => {
                    if (target.mode === 'receiver') {
                      onRunHpBatch(target.hp, {
                        force: batch?.force ?? false,
                        onlyFailed: true,
                      });
                    } else {
                      onRunComboBatch(target.combo, {
                        force: batch?.force ?? false,
                        onlyFailed: true,
                      });
                    }
                  }}
                >
                  실패 {failedCount}개 재시도
                </button>
              ) : null}
            </>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {rows.map((row) => {
              const loading = loadingCells.has(cellKey(row.combo.id, row.hp.id));
              const expanded = expandedId === row.id;
              const canAnalyze = Boolean(isAuthenticated) && !row.released && !loading;
              return (
                <li key={row.id} style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-2 py-2.5">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left disabled:cursor-default"
                      disabled={!row.entry}
                      onClick={() => {
                        if (!row.entry) return;
                        setExpandedId((prev) => (prev === row.id ? null : row.id));
                        setReanalyzeConfirmId(null);
                      }}
                    >
                      <p className="text-sm font-medium leading-snug">{row.name}</p>
                      {row.connection ? (
                        <p className="mt-0.5 text-[11px] opacity-60">{row.connection}</p>
                      ) : null}
                    </button>
                    {row.released ? (
                      <span className="shrink-0 text-[10px] font-semibold opacity-70">방출</span>
                    ) : null}
                    {loading ? (
                      <Loader2 className="size-4 shrink-0 animate-spin opacity-70" />
                    ) : row.total != null ? (
                      <ScoreChip total={row.total} hasMaster={row.hasMaster} />
                    ) : (
                      <button
                        type="button"
                        className="btn-apple btn-apple-secondary flex h-7 shrink-0 items-center px-2.5 text-[11px] disabled:opacity-50"
                        disabled={!canAnalyze}
                        title={row.released ? '새 채점 불가' : undefined}
                        onClick={() => {
                          if (!canAnalyze) return;
                          void onAnalyze(row.combo, row.hp);
                        }}
                      >
                        {row.released ? '새 채점 불가' : '분석'}
                      </button>
                    )}
                  </div>
                  {expanded && row.entry ? (
                    <div className="space-y-3 pb-3 pl-1">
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
                        reanalyzeConfirmId === row.id ? (
                          <div className="space-y-2">
                            <p className="text-xs opacity-70">캐시를 삭제하고 다시 분석합니다.</p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn-apple btn-apple-secondary flex h-9 flex-1 items-center justify-center text-xs"
                                disabled={loading}
                                onClick={() => setReanalyzeConfirmId(null)}
                              >
                                취소
                              </button>
                              <button
                                type="button"
                                className="btn-apple btn-apple-primary flex h-9 flex-1 items-center justify-center text-xs disabled:opacity-50"
                                disabled={loading || row.released}
                                onClick={() => {
                                  void onAnalyze(row.combo, row.hp, true).then(() => {
                                    setReanalyzeConfirmId(null);
                                  });
                                }}
                              >
                                {loading ? (
                                  <Loader2 className="size-4 animate-spin opacity-70" />
                                ) : (
                                  '확인'
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-apple btn-apple-secondary flex h-9 w-full items-center justify-center text-xs disabled:opacity-50"
                            disabled={loading || row.released}
                            onClick={() => setReanalyzeConfirmId(row.id)}
                          >
                            {loading ? (
                              <Loader2 className="size-4 animate-spin opacity-70" />
                            ) : (
                              '재분석'
                            )}
                          </button>
                        )
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  );
}
