'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  comboMatchesTargetCategory,
  formatComboConnectionParts,
  formatComboMapLabel,
  formatListenHistoryComboBaseLabel,
  isMatchExcludedCombo,
  isReleasedHeadfiCombo,
} from '@/app/headfi/headfiComboUtils';
import { computeMatchScoreDisplay } from '@/lib/headfiMatchScore';
import {
  ScoreChip,
  cellKey,
  compareHpModelNames,
  hpModelLabel,
  type MatchCacheRow,
} from './matchMapScoreUi';
import { MatchMapScoreDetail } from './MatchMapScoreDetail';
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const [reanalyzeConfirmId, setReanalyzeConfirmId] = useState<string | null>(null);
  const [forceConfirm, setForceConfirm] = useState(false);

  const batchKey =
    target.mode === 'receiver' ? hpBatchKey(target.hp.id) : comboBatchKey(target.combo.id);
  const batch = batchByKey[batchKey];
  const batchRunning = Boolean(batch?.running);
  const failedCount = batch?.failedIds.length ?? 0;

  const scorableCombos = useMemo(() => {
    const base = combos.filter(
      (combo) => !isReleasedHeadfiCombo(combo, gearById) && !isMatchExcludedCombo(combo, gearById),
    );
    if (target.mode === 'receiver') {
      return base.filter((combo) => comboMatchesTargetCategory(combo, target.hp.category));
    }
    return base;
  }, [combos, gearById, target]);

  const matchingReceivers = useMemo(() => {
    if (target.mode !== 'combo') return receivers;
    return receivers.filter((hp) => comboMatchesTargetCategory(target.combo, hp.category));
  }, [receivers, target]);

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
      for (const combo of scorableCombos) {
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
          total: scoreDisplay?.total ?? null,
          hasMaster: scoreDisplay?.isMasterPairing ?? false,
        });
      }
    } else {
      const combo = target.combo;
      const sortedReceivers = [...matchingReceivers].sort(compareHpModelNames);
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
          total: scoreDisplay?.total ?? null,
          hasMaster: scoreDisplay?.isMasterPairing ?? false,
        });
      }
    }
    return sortRows(built);
  }, [cacheByKey, gearById, matchingReceivers, scorableCombos, target]);

  useEffect(() => {
    setSelectedId(null);
    setMobileExpandedId(null);
    setReanalyzeConfirmId(null);
    setForceConfirm(false);
  }, [target]);

  useEffect(() => {
    if (rows.length === 0) {
      setSelectedId(null);
      return;
    }
    if (selectedId != null && rows.some((row) => row.id === selectedId)) return;
    const best = rows.find((row) => row.total != null);
    setSelectedId(best?.id ?? rows[0].id);
  }, [rows, selectedId]);

  const summary = useMemo(() => {
    const scorableIds = new Set(scorableCombos.map((combo) => combo.id));
    const scored = rows.filter((row) => {
      if (row.total == null) return false;
      if (target.mode === 'receiver') return scorableIds.has(row.combo.id);
      return true;
    });
    const totalTargets =
      target.mode === 'receiver' ? scorableCombos.length : matchingReceivers.length;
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
  }, [matchingReceivers.length, rows, scorableCombos, target.mode]);

  const selectedRow = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  );

  const title =
    target.mode === 'receiver'
      ? hpModelLabel(target.hp)
      : formatComboMapLabel(target.combo, gearById);
  const thumbnail = target.mode === 'receiver' ? target.hp.image_url : null;
  const category = target.mode === 'receiver' ? target.hp.category : null;

  const selectRow = (rowId: string, expandOnMobile: boolean) => {
    setSelectedId(rowId);
    setReanalyzeConfirmId(null);
    if (expandOnMobile) {
      setMobileExpandedId((prev) => (prev === rowId ? null : rowId));
    }
  };

  const renderListItem = (row: ListRow, options: { showMobileExpand: boolean }) => {
    const loading = loadingCells.has(cellKey(row.combo.id, row.hp.id));
    const selected = selectedId === row.id;
    const mobileExpanded = options.showMobileExpand && mobileExpandedId === row.id;
    const canAnalyze = Boolean(isAuthenticated) && !row.released && !loading;
    const highlightStyle = selected
      ? { background: 'var(--badge-bg)' }
      : undefined;

    return (
      <li key={row.id} style={{ borderColor: 'var(--border)' }}>
        <div
          className="flex items-center gap-2 px-1 py-2.5"
          style={highlightStyle}
        >
          <button
            type="button"
            className="min-w-0 flex-1 rounded-md px-1 text-left"
            aria-current={selected ? 'true' : undefined}
            onClick={() => selectRow(row.id, options.showMobileExpand)}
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
          ) : options.showMobileExpand && !mobileExpanded ? (
            <button
              type="button"
              className="btn-apple btn-apple-secondary flex h-7 shrink-0 items-center px-2.5 text-[11px] disabled:opacity-50"
              disabled={!canAnalyze}
              title={row.released ? '새 채점 불가' : undefined}
              onClick={() => {
                setSelectedId(row.id);
                setMobileExpandedId(row.id);
                setReanalyzeConfirmId(null);
                if (!canAnalyze) return;
                void onAnalyze(row.combo, row.hp);
              }}
            >
              {row.released ? '새 채점 불가' : '분석'}
            </button>
          ) : options.showMobileExpand ? null : (
            <span className="shrink-0 text-[11px] opacity-50">미평가</span>
          )}
        </div>
        {mobileExpanded ? (
          <div className="px-1 pb-3">
            <MatchMapScoreDetail
              row={row}
              loading={loading}
              isAuthenticated={isAuthenticated}
              reanalyzeConfirm={reanalyzeConfirmId === row.id}
              onReanalyzeConfirmChange={(value) =>
                setReanalyzeConfirmId(value ? row.id : null)
              }
              onAnalyze={(combo, hp, force) => {
                void onAnalyze(combo, hp, force);
              }}
            />
          </div>
        ) : null}
      </li>
    );
  };

  return createPortal(
    <div
      className="modal-overlay-apple fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="modal-panel-apple relative flex max-h-[min(90dvh,44rem)] w-full max-w-lg flex-col overflow-hidden px-5 pb-5 pt-2 sm:px-7 sm:pb-7 sm:pt-2.5 md:h-[min(88dvh,46rem)] md:max-h-none md:max-w-4xl"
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

        <div className="mb-3 shrink-0 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-col gap-3 pt-7 md:flex-row md:items-end md:justify-between md:gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3 pr-9">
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
            <div className="flex shrink-0 flex-wrap items-center justify-start gap-2 md:max-w-[55%] md:justify-end">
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
                <>
                  <p className="w-full text-xs opacity-70 md:w-auto md:text-right">
                    기존 점수도 다시 채점합니다.
                  </p>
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
                </>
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
          </div>
        </div>

        <div className="hidden min-h-0 flex-1 md:flex">
          <div
            className="min-h-0 min-w-[16rem] w-[40%] shrink-0 overflow-y-auto pr-3"
            style={{ borderRight: '1px solid var(--border)' }}
          >
            <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {rows.map((row) => renderListItem(row, { showMobileExpand: false }))}
            </ul>
          </div>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pl-4">
            {selectedRow ? (
              <MatchMapScoreDetail
                row={selectedRow}
                loading={loadingCells.has(cellKey(selectedRow.combo.id, selectedRow.hp.id))}
                isAuthenticated={isAuthenticated}
                reanalyzeConfirm={reanalyzeConfirmId === selectedRow.id}
                onReanalyzeConfirmChange={(value) =>
                  setReanalyzeConfirmId(value ? selectedRow.id : null)
                }
                onAnalyze={(combo, hp, force) => {
                  void onAnalyze(combo, hp, force);
                }}
              />
            ) : (
              <p className="text-sm opacity-60">줄을 선택하세요</p>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto md:hidden">
          <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {rows.map((row) => renderListItem(row, { showMobileExpand: true }))}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  );
}
