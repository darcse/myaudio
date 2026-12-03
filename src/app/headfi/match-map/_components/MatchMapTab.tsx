'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  buildGearByIdMap,
  formatComboConnectionParts,
  formatComboMapLabel,
  formatListenHistoryComboBaseLabel,
  isReleasedHeadfiCombo,
  isMatchExcludedCombo,
} from '@/app/headfi/headfiComboUtils';
import { isUsbCMatchExcluded } from '@/app/headfi/utils';
import {
  computeMatchScoreDisplay,
  formatMatchScoreTotalLine,
  isWiredHeadphoneEarphoneCategory,
} from '@/lib/headfiMatchScore';
import { getComboConnectionGroup } from './connectionGroup';
import {
  MatchMapSummaryCards,
  type MatchMapBestAvgCombo,
  type MatchMapBestAvgHeadphone,
  type MatchMapBestCell,
} from './MatchMapSummaryCards';
import {
  MatchMapToolbar,
  type CategoryFilter,
  type ConnectionFilter,
} from './MatchMapToolbar';
import { MatchMapScoreListModal, type ScoreListModalTarget } from './MatchMapScoreListModal';
import {
  ScoreBar,
  cellKey,
  compareHpModelNames,
  deviceName,
  hpModelLabel,
  scoreCellBackground,
  type MatchCacheRow,
} from './matchMapScoreUi';
import { hpBatchKey, useMatchBatch } from './useMatchBatch';

type MatchMapTabProps = {
  library: Headfi[];
  combos: HeadfiCombo[];
  matchCache: MatchCacheRow[];
  isAuthenticated: boolean | null;
};

type SelectedCell = {
  comboId: string;
  hpId: number;
  comboName: string;
  hpName: string;
  drive: number;
  synergy: number;
  genre: number;
  comment: string;
};

const COMBO_HEADER_MIN_WIDTH = '6.5rem';
const ROW_LABEL_COL_WIDTH = '9.5rem';
const HEATMAP_SCROLL_MAX_HEIGHT = 'min(80dvh, 48rem)';

function stickyHeaderCellStyle(border: 'bottom' | 'right' | 'both'): CSSProperties {
  const style: CSSProperties = { background: 'var(--card-bg)' };
  if (border === 'bottom' || border === 'both') {
    style.borderBottom = '1px solid var(--border)';
    style.boxShadow = '0 2px 4px -2px color-mix(in srgb, var(--foreground) 10%, transparent)';
  }
  if (border === 'right' || border === 'both') {
    style.borderRight = '1px solid var(--border)';
    style.boxShadow =
      border === 'both'
        ? '2px 2px 4px -2px color-mix(in srgb, var(--foreground) 10%, transparent)'
        : '2px 0 4px -2px color-mix(in srgb, var(--foreground) 10%, transparent)';
  }
  return style;
}

export function MatchMapTab({
  library,
  combos,
  matchCache,
  isAuthenticated,
}: MatchMapTabProps) {
  const [selected, setSelected] = useState<SelectedCell | null>(null);
  const [reanalyzeConfirm, setReanalyzeConfirm] = useState(false);
  const [scoreListTarget, setScoreListTarget] = useState<ScoreListModalTarget | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [evaluatedOnly, setEvaluatedOnly] = useState(false);
  const [connectionFilter, setConnectionFilter] = useState<ConnectionFilter>('전체');
  const [cache, setCache] = useState<MatchCacheRow[]>(matchCache);
  const [loadingCells, setLoadingCells] = useState<Set<string>>(new Set());
  const cacheRef = useRef(cache);
  cacheRef.current = cache;
  const inFlightCellsRef = useRef<Set<string>>(new Set());
  const gearById = useMemo(() => buildGearByIdMap(library), [library]);

  useEffect(() => {
    setCache(matchCache);
  }, [matchCache]);

  const setCellLoading = useCallback((key: string, loading: boolean): boolean => {
    if (loading) {
      if (inFlightCellsRef.current.has(key)) return false;
      inFlightCellsRef.current.add(key);
    } else {
      inFlightCellsRef.current.delete(key);
    }
    setLoadingCells((prev) => {
      const next = new Set(prev);
      if (loading) next.add(key);
      else next.delete(key);
      return next;
    });
    return true;
  }, []);

  const analyzeCell = useCallback(
    async (combo: HeadfiCombo, hp: Headfi, force = false, silent = false) => {
      if (!isAuthenticated) return null;
      const key = cellKey(combo.id, hp.id);
      if (!setCellLoading(key, true)) return 'skipped';
      try {
        const res = await fetch('/api/headfi-match-score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            comboId: combo.id,
            targetGearId: hp.id,
            force,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          results?: {
            gear_id: number;
            drive: number;
            synergy: number;
            genre: number;
            comment: string;
          }[];
        };
        if (!res.ok) {
          if (!silent) toast.error(data.error || '궁합 분석에 실패했습니다.');
          return null;
        }
        const result = data.results?.find((row) => row.gear_id === hp.id) ?? data.results?.[0];
        if (!result) {
          if (!silent) toast.error('궁합 분석에 실패했습니다.');
          return null;
        }
        const row: MatchCacheRow = {
          combo_id: combo.id,
          target_gear_id: hp.id,
          drive: result.drive,
          synergy: result.synergy,
          genre: result.genre,
          comment: result.comment || '',
        };
        setCache((prev) => {
          const filtered = prev.filter(
            (item) => !(item.combo_id === combo.id && item.target_gear_id === hp.id),
          );
          return [...filtered, row];
        });
        return row;
      } catch {
        if (!silent) toast.error('궁합 분석에 실패했습니다.');
        return null;
      } finally {
        setCellLoading(key, false);
      }
    },
    [isAuthenticated, setCellLoading],
  );

  const { allHpRows } = useMemo(() => {
    const owned = library.filter((item) => item.status2 === '보유중');
    const hps = owned.filter(
      (item) => isWiredHeadphoneEarphoneCategory(item.category) && !isUsbCMatchExcluded(item),
    );
    return { allHpRows: hps };
  }, [library]);

  const { batchByKey, runHpBatch, runComboBatch, stopBatch } = useMatchBatch({
    isAuthenticated,
    gearById,
    combos,
    receivers: allHpRows,
    analyzeCell,
    getCache: () => cacheRef.current,
    getInFlightCells: () => inFlightCellsRef.current,
  });

  const runReanalyze = useCallback(
    async (cell: SelectedCell) => {
      if (!isAuthenticated) {
        toast.error('로그인이 필요합니다.');
        return;
      }
      const combo = combos.find((item) => item.id === cell.comboId);
      const hp = gearById.get(cell.hpId);
      if (!combo) {
        toast.error('조합 정보를 찾을 수 없습니다.');
        return;
      }
      if (!hp) {
        toast.error('헤드폰·이어폰 정보를 찾을 수 없습니다.');
        return;
      }
      if (isReleasedHeadfiCombo(combo, gearById)) {
        toast.info('방출된 조합은 새 채점을 할 수 없습니다.');
        return;
      }
      const row = await analyzeCell(combo, hp, true);
      if (!row || row === 'skipped') return;
      setSelected({
        comboId: row.combo_id,
        hpId: row.target_gear_id,
        comboName: cell.comboName,
        hpName: cell.hpName,
        drive: row.drive,
        synergy: row.synergy,
        genre: row.genre,
        comment: row.comment,
      });
      setReanalyzeConfirm(false);
    },
    [analyzeCell, combos, gearById, isAuthenticated],
  );

  useEffect(() => {
    if (!selected) {
      setReanalyzeConfirm(false);
    }
  }, [selected]);

  useLockBodyScroll(Boolean(selected || scoreListTarget));

  const scorableCombos = useMemo(
    () =>
      combos.filter(
        (combo) => !isReleasedHeadfiCombo(combo, gearById) && !isMatchExcludedCombo(combo, gearById),
      ),
    [combos, gearById],
  );

  const cacheByKey = useMemo(() => {
    const map = new Map<string, MatchCacheRow>();
    for (const row of cache) {
      map.set(cellKey(row.combo_id, row.target_gear_id), row);
    }
    return map;
  }, [cache]);

  const getCellDisplayTotal = useCallback(
    (combo: HeadfiCombo, hp: Headfi): number | null => {
      const entry = cacheByKey.get(cellKey(combo.id, hp.id));
      if (!entry) return null;
      return computeMatchScoreDisplay(
        entry.drive,
        entry.synergy,
        entry.genre,
        hp.pairing_combo_id,
        combo.id,
      ).displayTotal;
    },
    [cacheByKey],
  );

  const hasHpEvaluatedCell = useCallback(
    (hp: Headfi) =>
      scorableCombos.some((combo) => cacheByKey.has(cellKey(combo.id, hp.id))),
    [cacheByKey, scorableCombos],
  );

  const summary = useMemo(() => {
    let bestCell: MatchMapBestCell | null = null;
    const comboStats = new Map<
      string,
      { sum: number; count: number; maxScore: number; combo: HeadfiCombo }
    >();
    const hpStats = new Map<
      number,
      { sum: number; count: number; maxScore: number; hp: Headfi }
    >();

    for (const combo of scorableCombos) {
      comboStats.set(combo.id, { sum: 0, count: 0, maxScore: 0, combo });
    }
    for (const hp of allHpRows) {
      hpStats.set(hp.id, { sum: 0, count: 0, maxScore: 0, hp });
    }

    for (const hp of allHpRows) {
      for (const combo of scorableCombos) {
        const entry = cacheByKey.get(cellKey(combo.id, hp.id));
        if (!entry) continue;
        const scoreDisplay = computeMatchScoreDisplay(
          entry.drive,
          entry.synergy,
          entry.genre,
          hp.pairing_combo_id,
          combo.id,
        );
        const total = scoreDisplay.displayTotal;
        const cStats = comboStats.get(combo.id);
        if (cStats) {
          cStats.sum += total;
          cStats.count += 1;
          if (total > cStats.maxScore) cStats.maxScore = total;
        }
        const hStats = hpStats.get(hp.id);
        if (hStats) {
          hStats.sum += total;
          hStats.count += 1;
          if (total > hStats.maxScore) hStats.maxScore = total;
        }
        if (!bestCell || total > bestCell.score) {
          bestCell = {
            hpName: hpModelLabel(hp),
            score: total,
            comboLabel: formatComboMapLabel(combo, gearById),
            hasMaster: scoreDisplay.hasMasterBonus,
          };
        }
      }
    }

    let bestAvgCombo: MatchMapBestAvgCombo | null = null;
    for (const stats of comboStats.values()) {
      if (stats.count === 0) continue;
      const average = stats.sum / stats.count;
      if (
        !bestAvgCombo ||
        average > bestAvgCombo.average ||
        (average === bestAvgCombo.average && stats.count > bestAvgCombo.evalCount)
      ) {
        bestAvgCombo = {
          comboLabel: formatComboMapLabel(stats.combo, gearById),
          average,
          evalCount: stats.count,
          maxScore: stats.maxScore,
        };
      }
    }

    let bestAvgHeadphone: MatchMapBestAvgHeadphone | null = null;
    for (const stats of hpStats.values()) {
      if (stats.count === 0) continue;
      const average = stats.sum / stats.count;
      if (
        !bestAvgHeadphone ||
        average > bestAvgHeadphone.average ||
        (average === bestAvgHeadphone.average && stats.count > bestAvgHeadphone.evalCount)
      ) {
        bestAvgHeadphone = {
          hpName: hpModelLabel(stats.hp),
          average,
          evalCount: stats.count,
          maxScore: stats.maxScore,
        };
      }
    }

    return { bestCell, bestAvgCombo, bestAvgHeadphone };
  }, [allHpRows, cacheByKey, gearById, scorableCombos]);

  const hpAverages = useMemo(() => {
    const map = new Map<number, number | null>();
    for (const hp of allHpRows) {
      let sum = 0;
      let count = 0;
      for (const combo of scorableCombos) {
        const total = getCellDisplayTotal(combo, hp);
        if (total == null) continue;
        sum += total;
        count += 1;
      }
      map.set(hp.id, count > 0 ? sum / count : null);
    }
    return map;
  }, [allHpRows, getCellDisplayTotal, scorableCombos]);

  const categoryFilteredRows = useMemo(() => {
    return categoryFilter === '전체'
      ? allHpRows
      : allHpRows.filter((item) => item.category === categoryFilter);
  }, [allHpRows, categoryFilter]);

  const evaluatedCompleteCount = useMemo(
    () => categoryFilteredRows.filter((hp) => hasHpEvaluatedCell(hp)).length,
    [categoryFilteredRows, hasHpEvaluatedCell],
  );

  const baseHpRows = useMemo(() => {
    return evaluatedOnly
      ? categoryFilteredRows.filter((hp) => hasHpEvaluatedCell(hp))
      : categoryFilteredRows;
  }, [categoryFilteredRows, evaluatedOnly, hasHpEvaluatedCell]);

  const connectionFilteredCombos = useMemo(() => {
    if (connectionFilter === '전체') return combos;
    return combos.filter((combo) => getComboConnectionGroup(combo) === connectionFilter);
  }, [combos, connectionFilter]);

  const { hpRows, visibleCombos, searchEmpty } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let rows: Headfi[];
    let cols: HeadfiCombo[];

    if (!query) {
      rows = [...baseHpRows];
      cols = connectionFilteredCombos;
    } else {
      const matchingRows = baseHpRows.filter((hp) => {
        const brand = (hp.brand ?? '').toLowerCase();
        const model = (hp.model ?? '').toLowerCase();
        return brand.includes(query) || model.includes(query);
      });
      const matchingCols = connectionFilteredCombos.filter((combo) => {
        const label = formatComboMapLabel(combo, gearById).toLowerCase();
        const base = formatListenHistoryComboBaseLabel(combo, gearById).toLowerCase();
        const connection = formatComboConnectionParts(combo).join(' · ').toLowerCase();
        return label.includes(query) || base.includes(query) || connection.includes(query);
      });

      if (matchingRows.length === 0 && matchingCols.length === 0) {
        return { hpRows: [], visibleCombos: [], searchEmpty: true };
      }

      rows = matchingRows.length > 0 ? [...matchingRows] : [...baseHpRows];
      cols = matchingCols.length > 0 ? matchingCols : connectionFilteredCombos;
    }

    rows.sort(compareHpModelNames);
    return { hpRows: rows, visibleCombos: cols, searchEmpty: false };
  }, [baseHpRows, connectionFilteredCombos, gearById, searchQuery]);

  const selectedScoreDisplay = useMemo(() => {
    if (!selected) return null;
    const hp = gearById.get(selected.hpId);
    return computeMatchScoreDisplay(
      selected.drive,
      selected.synergy,
      selected.genre,
      hp?.pairing_combo_id,
      selected.comboId,
    );
  }, [selected, gearById]);

  const openReceiverModal = useCallback((hp: Headfi) => {
    setSelected(null);
    setScoreListTarget({ mode: 'receiver', hp });
  }, []);

  const openComboModal = useCallback((combo: HeadfiCombo) => {
    setSelected(null);
    setScoreListTarget({ mode: 'combo', combo });
  }, []);

  if (combos.length === 0) {
    return (
      <div className="space-y-3 py-12 text-center">
        <p className="text-sm opacity-60">
          매칭 조합이 없습니다. 조합 메뉴에서 조합을 등록하고 매칭 조합으로 체크해 주세요.
        </p>
        <Link
          href="/headfi/combos"
          className="inline-block text-sm font-semibold underline-offset-2 transition-opacity hover:opacity-80"
          style={{ color: 'var(--foreground)' }}
        >
          조합 관리
        </Link>
      </div>
    );
  }

  if (allHpRows.length === 0) {
    return (
      <p className="py-12 text-center text-sm opacity-60">
        매칭맵을 표시하려면 보유중인 유선 헤드폰·이어폰이 필요합니다.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm opacity-70">
        행×열 궁합 히트맵 · 평가 셀은 상세·재분석, 미평가는 클릭 분석
      </p>

      <MatchMapSummaryCards
        bestCell={summary.bestCell}
        bestAvgCombo={summary.bestAvgCombo}
        bestAvgHeadphone={summary.bestAvgHeadphone}
      />

      <MatchMapToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        evaluatedOnly={evaluatedOnly}
        onEvaluatedOnlyChange={setEvaluatedOnly}
        evaluatedCompleteCount={evaluatedCompleteCount}
        connectionFilter={connectionFilter}
        onConnectionFilterChange={setConnectionFilter}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
      />

      {searchEmpty ? (
        <p className="py-10 text-center text-sm opacity-60">검색 결과가 없습니다.</p>
      ) : (
        <div
          className="rounded-xl p-3"
          style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
        >
          <div className="overflow-auto" style={{ maxHeight: HEATMAP_SCROLL_MAX_HEIGHT }}>
            <table
              className="w-full table-fixed border-collapse text-xs"
              style={{
                minWidth: `max(100%, calc(${ROW_LABEL_COL_WIDTH} + ${visibleCombos.length} * ${COMBO_HEADER_MIN_WIDTH}))`,
              }}
            >
              <colgroup>
                <col style={{ width: ROW_LABEL_COL_WIDTH }} />
                {visibleCombos.map((combo) => (
                  <col key={combo.id} style={{ minWidth: COMBO_HEADER_MIN_WIDTH }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th
                    className="sticky left-0 top-0 z-40 px-2 py-2 text-left font-semibold"
                    style={stickyHeaderCellStyle('both')}
                  />
                  {visibleCombos.map((combo) => {
                    const baseLabel = formatListenHistoryComboBaseLabel(combo, gearById);
                    const connectionLabel = formatComboConnectionParts(combo).join(' · ');
                    const fullLabel = formatComboMapLabel(combo, gearById);
                    const released = isReleasedHeadfiCombo(combo, gearById);
                    return (
                      <th
                        key={combo.id}
                        className="sticky top-0 z-20 overflow-hidden px-1 py-1.5 text-center font-medium leading-tight"
                        style={{
                          ...stickyHeaderCellStyle('bottom'),
                          minWidth: COMBO_HEADER_MIN_WIDTH,
                        }}
                        title={released ? `${fullLabel} · 방출` : fullLabel}
                      >
                        <button
                          type="button"
                          onClick={() => openComboModal(combo)}
                          className="mx-auto flex w-full min-w-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-0.5 transition-opacity hover:opacity-80"
                        >
                          <span className="w-full min-w-0 line-clamp-2 text-center text-[10px] break-words">
                            {baseLabel}
                          </span>
                          {connectionLabel ? (
                            <span className="w-full min-w-0 line-clamp-2 text-center text-[9px] font-normal opacity-60 break-words">
                              {connectionLabel}
                            </span>
                          ) : null}
                          {released ? (
                            <span className="text-[9px] font-semibold opacity-70">방출</span>
                          ) : null}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {hpRows.map((hp) => {
                  const batch = batchByKey[hpBatchKey(hp.id)];
                  const avg = hpAverages.get(hp.id);
                  const categoryLabel = hp.category || '—';
                  const metaLabel =
                    avg == null
                      ? `${categoryLabel} · 미평가`
                      : `${categoryLabel} · 평균 ${avg.toFixed(1)}`;
                  return (
                    <tr key={hp.id}>
                      <th
                        className="sticky left-0 z-10 overflow-hidden px-2 py-1.5 text-left font-medium leading-tight"
                        style={stickyHeaderCellStyle('right')}
                        title={deviceName(hp.brand, hp.model)}
                      >
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => openReceiverModal(hp)}
                            className="min-w-0 line-clamp-2 break-words pt-1 text-left transition-opacity hover:opacity-80"
                          >
                            {hp.model || hp.brand}
                          </button>
                          <span className="text-[9px] font-normal opacity-60">{metaLabel}</span>
                          {batch?.running ? (
                            <div className="flex flex-nowrap items-center gap-1.5">
                              <span className="shrink-0 text-[10px] font-normal tabular-nums opacity-70">
                                {batch.current}/{batch.total}
                              </span>
                              <button
                                type="button"
                                onClick={() => stopBatch(hpBatchKey(hp.id))}
                                className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                style={{
                                  background: 'var(--badge-bg)',
                                  border: '1px solid var(--border)',
                                }}
                              >
                                중단
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </th>
                      {visibleCombos.map((combo) => {
                        const entry = cacheByKey.get(cellKey(combo.id, hp.id)) ?? null;
                        const released = isReleasedHeadfiCombo(combo, gearById);
                        const scoreDisplay = entry
                          ? computeMatchScoreDisplay(
                              entry.drive,
                              entry.synergy,
                              entry.genre,
                              hp.pairing_combo_id,
                              combo.id,
                            )
                          : null;
                        const total = scoreDisplay?.displayTotal ?? null;
                        const isSelected =
                          selected?.comboId === combo.id && selected?.hpId === hp.id;
                        const key = cellKey(combo.id, hp.id);
                        const isLoading = loadingCells.has(key);
                        const hasMasterBonus = scoreDisplay?.hasMasterBonus ?? false;
                        const cellStyle = entry
                          ? {
                              background: scoreCellBackground(total!),
                              border: hasMasterBonus
                                ? '2px solid color-mix(in srgb, #e5a100 75%, var(--border))'
                                : '1px solid var(--border)',
                            }
                          : {
                              background: 'var(--badge-bg)',
                              border: '1px solid var(--border)',
                              opacity: 0.55,
                            };

                        return (
                          <td
                            key={combo.id}
                            className="overflow-hidden p-0.5 text-center align-middle"
                          >
                            <button
                              type="button"
                              disabled={isLoading || (released && !entry)}
                              onClick={() => {
                                if (entry) {
                                  setScoreListTarget(null);
                                  setSelected({
                                    comboId: combo.id,
                                    hpId: hp.id,
                                    comboName: formatComboMapLabel(combo, gearById),
                                    hpName: hpModelLabel(hp),
                                    drive: entry.drive,
                                    synergy: entry.synergy,
                                    genre: entry.genre,
                                    comment: entry.comment,
                                  });
                                  return;
                                }
                                if (released) {
                                  toast.info('방출된 조합은 새 채점을 할 수 없습니다.');
                                  return;
                                }
                                void analyzeCell(combo, hp);
                              }}
                              className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-[10px] font-semibold tabular-nums transition-opacity hover:opacity-90 disabled:cursor-default"
                              style={{
                                ...cellStyle,
                                outline: isSelected ? '2px solid var(--foreground)' : undefined,
                              }}
                              title={
                                entry && scoreDisplay
                                  ? `${formatMatchScoreTotalLine(scoreDisplay)} · 드라이브 ${entry.drive} · 시너지 ${entry.synergy} · 장르 ${entry.genre}`
                                  : released
                                    ? '방출 조합 · 새 채점 불가'
                                    : isAuthenticated
                                      ? '클릭하여 궁합 분석'
                                      : '미평가'
                              }
                            >
                              {isLoading ? (
                                <Loader2 className="size-3.5 animate-spin opacity-70" />
                              ) : entry ? (
                                <>
                                  {total}
                                  {hasMasterBonus ? (
                                    <span
                                      className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full text-[7px] font-bold leading-none"
                                      style={{
                                        background: '#e5a100',
                                        color: 'var(--background)',
                                      }}
                                      aria-hidden
                                    >
                                      M
                                    </span>
                                  ) : null}
                                </>
                              ) : (
                                <span className="text-[9px] font-medium opacity-70">미평가</span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {scoreListTarget ? (
        <MatchMapScoreListModal
          target={scoreListTarget}
          receivers={allHpRows}
          combos={combos}
          gearById={gearById}
          cacheByKey={cacheByKey}
          loadingCells={loadingCells}
          batchByKey={batchByKey}
          isAuthenticated={isAuthenticated}
          onClose={() => setScoreListTarget(null)}
          onAnalyze={analyzeCell}
          onRunHpBatch={(hp, options) => {
            void runHpBatch(hp, options);
          }}
          onRunComboBatch={(combo, options) => {
            void runComboBatch(combo, options);
          }}
          onStopBatch={stopBatch}
        />
      ) : null}

      {selected
        ? createPortal(
            <div
              className="modal-overlay-apple fixed inset-0 z-50 flex items-center justify-center p-4"
              onClick={() => setSelected(null)}
            >
              <div
                className="modal-panel-apple relative w-full max-w-md px-6 pb-6 pt-2 sm:px-8 sm:pb-8 sm:pt-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="absolute top-1.5 right-3 flex size-7 items-center justify-center text-2xl font-semibold opacity-60 transition-opacity hover:opacity-100 sm:top-2 sm:right-4"
                  onClick={() => setSelected(null)}
                  aria-label="닫기"
                >
                  &times;
                </button>
                <div className="mb-4 border-b pb-3 pr-9" style={{ borderColor: 'var(--border)' }}>
                  <h2 className="section-title pt-7 text-lg leading-snug">
                    {selected.comboName} × {selected.hpName}
                  </h2>
                </div>
                <div className="space-y-3">
                  <ScoreBar label="드라이브 능력" value={selected.drive} />
                  <ScoreBar label="음색 시너지" value={selected.synergy} />
                  <ScoreBar label="장르 매칭" value={selected.genre} />
                </div>
                <p className="mt-4 text-sm font-semibold tabular-nums">
                  {selectedScoreDisplay ? formatMatchScoreTotalLine(selectedScoreDisplay) : null}
                </p>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed opacity-80">
                  {selected.comment || '—'}
                </p>
                {isAuthenticated ? (
                  reanalyzeConfirm ? (
                    <div className="mt-6 space-y-3">
                      <p className="text-sm opacity-70">캐시를 삭제하고 다시 분석합니다.</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn-apple btn-apple-secondary flex h-[42px] flex-1 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={loadingCells.has(cellKey(selected.comboId, selected.hpId))}
                          onClick={(e) => {
                            e.stopPropagation();
                            setReanalyzeConfirm(false);
                          }}
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          className="btn-apple btn-apple-primary flex h-[42px] flex-1 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={loadingCells.has(cellKey(selected.comboId, selected.hpId))}
                          onClick={(e) => {
                            e.stopPropagation();
                            void runReanalyze(selected);
                          }}
                        >
                          {loadingCells.has(cellKey(selected.comboId, selected.hpId)) ? (
                            <Loader2 className="size-5 animate-spin opacity-70" />
                          ) : (
                            '확인'
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-apple btn-apple-secondary mt-6 flex h-[42px] w-full items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={loadingCells.has(cellKey(selected.comboId, selected.hpId))}
                      onClick={(e) => {
                        e.stopPropagation();
                        setReanalyzeConfirm(true);
                      }}
                    >
                      {loadingCells.has(cellKey(selected.comboId, selected.hpId)) ? (
                        <Loader2 className="size-5 animate-spin opacity-70" />
                      ) : (
                        '재분석'
                      )}
                    </button>
                  )
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
