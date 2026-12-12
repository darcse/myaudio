'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  buildGearByIdMap,
  comboMatchesTargetCategory,
  formatComboConnectionParts,
  formatComboMapLabel,
  formatListenHistoryComboBaseLabel,
  isReleasedHeadfiCombo,
  isMatchExcludedCombo,
} from '@/app/headfi/headfiComboUtils';
import { isUsbCMatchExcluded } from '@/app/headfi/utils';
import {
  computeMatchScoreDisplay,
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
  type ConnectionFilter,
  type MatchMapListTab,
} from './MatchMapToolbar';
import { MatchMapScoreListModal, type ScoreListModalTarget } from './MatchMapScoreListModal';
import { MatchMapReceiverCard, type MatchMapReceiverCardStats } from './MatchMapReceiverCard';
import { MatchMapComboCard, type MatchMapComboCardStats } from './MatchMapComboCard';
import { MatchMapRankingPanel, type MatchMapRankingItem } from './MatchMapRankingPanel';
import {
  cellKey,
  compareHpModelNames,
  hpModelLabel,
  type MatchCacheRow,
} from './matchMapScoreUi';
import { comboBatchKey, hpBatchKey, useMatchBatch } from './useMatchBatch';

type MatchMapTabProps = {
  library: Headfi[];
  combos: HeadfiCombo[];
  matchCache: MatchCacheRow[];
  isAuthenticated: boolean | null;
};

function shortenBestLabel(label: string): string {
  if (label.length <= 22) return label;
  return `${label.slice(0, 20)}…`;
}

export function MatchMapTab({
  library,
  combos,
  matchCache,
  isAuthenticated,
}: MatchMapTabProps) {
  const [scoreListTarget, setScoreListTarget] = useState<ScoreListModalTarget | null>(null);
  const [listTab, setListTab] = useState<MatchMapListTab>('headphone');
  const [searchQuery, setSearchQuery] = useState('');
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
      if (!comboMatchesTargetCategory(combo, hp.category)) {
        if (!silent) toast.info('선택한 기기 종류에 맞는 매칭 조합이 아닙니다.');
        return 'skipped';
      }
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

  useLockBodyScroll(Boolean(scoreListTarget));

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

  const { summary, receiverStatsById, comboStatsById } = useMemo(() => {
    const scorableIds = new Set(scorableCombos.map((combo) => combo.id));

    type ReceiverAcc = {
      sum: number;
      count: number;
      bestTotal: number | null;
      bestLabel: string | null;
      hasMaster: boolean;
      hp: Headfi;
    };
    type ComboAcc = {
      sum: number;
      count: number;
      bestTotal: number | null;
      bestLabel: string | null;
      hasMaster: boolean;
      combo: HeadfiCombo;
    };

    const receiverAcc = new Map<number, ReceiverAcc>();
    for (const hp of allHpRows) {
      receiverAcc.set(hp.id, {
        sum: 0,
        count: 0,
        bestTotal: null,
        bestLabel: null,
        hasMaster: false,
        hp,
      });
    }

    const comboAcc = new Map<string, ComboAcc>();
    for (const combo of combos) {
      comboAcc.set(combo.id, {
        sum: 0,
        count: 0,
        bestTotal: null,
        bestLabel: null,
        hasMaster: false,
        combo,
      });
    }

    let bestCell: MatchMapBestCell | null = null;

    for (const hp of allHpRows) {
      for (const combo of combos) {
        if (!comboMatchesTargetCategory(combo, hp.category)) continue;
        const entry = cacheByKey.get(cellKey(combo.id, hp.id));
        if (!entry) continue;
        const scoreDisplay = computeMatchScoreDisplay(
          entry.drive,
          entry.synergy,
          entry.genre,
          hp.pairing_combo_id,
          combo.id,
        );
        const total = scoreDisplay.total;

        const cAcc = comboAcc.get(combo.id);
        if (cAcc) {
          cAcc.sum += total;
          cAcc.count += 1;
          if (cAcc.bestTotal == null || total > cAcc.bestTotal) {
            cAcc.bestTotal = total;
            cAcc.bestLabel = hpModelLabel(hp);
            cAcc.hasMaster = scoreDisplay.isMasterPairing;
          }
        }

        if (!scorableIds.has(combo.id)) continue;

        const rAcc = receiverAcc.get(hp.id);
        if (rAcc) {
          rAcc.sum += total;
          rAcc.count += 1;
          if (rAcc.bestTotal == null || total > rAcc.bestTotal) {
            rAcc.bestTotal = total;
            rAcc.bestLabel = shortenBestLabel(
              formatListenHistoryComboBaseLabel(combo, gearById),
            );
            rAcc.hasMaster = scoreDisplay.isMasterPairing;
          }
        }

        if (!bestCell || total > bestCell.score) {
          bestCell = {
            hpName: hpModelLabel(hp),
            score: total,
            comboLabel: formatListenHistoryComboBaseLabel(combo, gearById),
            hasMaster: scoreDisplay.isMasterPairing,
          };
        }
      }
    }

    const nextReceiverStats = new Map<number, MatchMapReceiverCardStats>();
    for (const [hpId, acc] of receiverAcc) {
      const matchingComboCount = scorableCombos.filter((combo) =>
        comboMatchesTargetCategory(combo, acc.hp.category),
      ).length;
      nextReceiverStats.set(hpId, {
        average: acc.count > 0 ? acc.sum / acc.count : null,
        evalCount: acc.count,
        total: matchingComboCount,
        bestLabel: acc.bestLabel,
        bestTotal: acc.bestTotal,
        hasMaster: acc.hasMaster,
      });
    }

    const nextComboStats = new Map<string, MatchMapComboCardStats>();
    for (const [comboId, acc] of comboAcc) {
      const matchingReceiverCount = allHpRows.filter((hp) =>
        comboMatchesTargetCategory(acc.combo, hp.category),
      ).length;
      nextComboStats.set(comboId, {
        average: acc.count > 0 ? acc.sum / acc.count : null,
        evalCount: acc.count,
        total: matchingReceiverCount,
        bestLabel: acc.bestLabel,
        bestTotal: acc.bestTotal,
        hasMaster: acc.hasMaster,
      });
    }

    let bestAvgCombo: MatchMapBestAvgCombo | null = null;
    for (const combo of scorableCombos) {
      const acc = comboAcc.get(combo.id);
      if (!acc || acc.count === 0) continue;
      const average = acc.sum / acc.count;
      if (
        !bestAvgCombo ||
        average > bestAvgCombo.average ||
        (average === bestAvgCombo.average && acc.count > bestAvgCombo.evalCount)
      ) {
        bestAvgCombo = {
          comboLabel: formatListenHistoryComboBaseLabel(combo, gearById),
          average,
          evalCount: acc.count,
          maxScore: acc.bestTotal ?? 0,
        };
      }
    }

    let bestAvgHeadphone: MatchMapBestAvgHeadphone | null = null;
    for (const acc of receiverAcc.values()) {
      if (acc.count === 0) continue;
      const average = acc.sum / acc.count;
      if (
        !bestAvgHeadphone ||
        average > bestAvgHeadphone.average ||
        (average === bestAvgHeadphone.average && acc.count > bestAvgHeadphone.evalCount)
      ) {
        bestAvgHeadphone = {
          hpName: hpModelLabel(acc.hp),
          average,
          evalCount: acc.count,
          maxScore: acc.bestTotal ?? 0,
        };
      }
    }

    return {
      summary: { bestCell, bestAvgCombo, bestAvgHeadphone },
      receiverStatsById: nextReceiverStats,
      comboStatsById: nextComboStats,
    };
  }, [allHpRows, cacheByKey, combos, gearById, scorableCombos]);

  const headphoneRows = useMemo(
    () => allHpRows.filter((item) => item.category === '헤드폰'),
    [allHpRows],
  );
  const earphoneRows = useMemo(
    () => allHpRows.filter((item) => item.category === '이어폰'),
    [allHpRows],
  );

  const filteredReceivers = useMemo(() => {
    const base =
      listTab === 'headphone'
        ? headphoneRows
        : listTab === 'earphone'
          ? earphoneRows
          : [];
    let rows = [...base];
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      rows = rows.filter((hp) => {
        const brand = (hp.brand ?? '').toLowerCase();
        const model = (hp.model ?? '').toLowerCase();
        return brand.includes(query) || model.includes(query);
      });
    }
    rows.sort(compareHpModelNames);
    return rows;
  }, [earphoneRows, headphoneRows, listTab, searchQuery]);

  const filteredCombos = useMemo(() => {
    let cols =
      connectionFilter === '전체'
        ? [...combos]
        : combos.filter((combo) => getComboConnectionGroup(combo) === connectionFilter);
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      cols = cols.filter((combo) => {
        const label = formatComboMapLabel(combo, gearById).toLowerCase();
        const base = formatListenHistoryComboBaseLabel(combo, gearById).toLowerCase();
        const connection = formatComboConnectionParts(combo).join(' · ').toLowerCase();
        return label.includes(query) || base.includes(query) || connection.includes(query);
      });
    }
    return cols;
  }, [combos, connectionFilter, gearById, searchQuery]);

  const rankingItems = useMemo((): MatchMapRankingItem[] => {
    if (listTab === 'headphone' || listTab === 'earphone') {
      return filteredReceivers
        .map((hp) => {
          const stats = receiverStatsById.get(hp.id);
          if (!stats || stats.average == null || stats.evalCount < 1) return null;
          return {
            id: String(hp.id),
            name: hpModelLabel(hp),
            average: stats.average,
            evalCount: stats.evalCount,
            subtitle: `${stats.evalCount}개 조합 · 최고 ${stats.bestTotal}`,
          };
        })
        .filter((item): item is MatchMapRankingItem => item != null)
        .sort((a, b) => {
          const diff = b.average - a.average;
          return diff !== 0 ? diff : b.evalCount - a.evalCount;
        });
    }
    return filteredCombos
      .map((combo) => {
        const stats = comboStatsById.get(combo.id);
        if (!stats || stats.average == null || stats.evalCount < 1) return null;
        return {
          id: combo.id,
          name: formatListenHistoryComboBaseLabel(combo, gearById),
          average: stats.average,
          evalCount: stats.evalCount,
          subtitle: `${getComboConnectionGroup(combo)} · ${stats.evalCount}개 리시버 · 최고 ${stats.bestTotal}`,
        };
      })
      .filter((item): item is MatchMapRankingItem => item != null)
      .sort((a, b) => {
        const diff = b.average - a.average;
        return diff !== 0 ? diff : b.evalCount - a.evalCount;
      });
  }, [
    comboStatsById,
    filteredCombos,
    filteredReceivers,
    gearById,
    listTab,
    receiverStatsById,
  ]);

  const openReceiverModal = useCallback((hp: Headfi) => {
    setScoreListTarget({ mode: 'receiver', hp });
  }, []);

  const openComboModal = useCallback((combo: HeadfiCombo) => {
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
        매칭 평가를 표시하려면 보유중인 유선 헤드폰·이어폰이 필요합니다.
      </p>
    );
  }

  const cardsEmpty =
    listTab === 'combo' ? filteredCombos.length === 0 : filteredReceivers.length === 0;

  const tabStyle = (active: boolean) => ({
    background: active ? 'var(--card-bg)' : 'transparent',
    color: active ? 'var(--foreground)' : undefined,
    fontWeight: active ? 600 : 400,
    opacity: active ? 1 : 0.6,
  });

  return (
    <div className="space-y-5">
      <p className="text-sm opacity-70">
        헤드폰·이어폰·조합 카드와 평균 순위 · 항목을 누르면 채점 모달이 열립니다
      </p>

      <MatchMapSummaryCards
        bestCell={summary.bestCell}
        bestAvgCombo={summary.bestAvgCombo}
        bestAvgHeadphone={summary.bestAvgHeadphone}
      />

      <MatchMapToolbar
        listTab={listTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        connectionFilter={connectionFilter}
        onConnectionFilterChange={setConnectionFilter}
      />

      <div
        className="mb-2.5 inline-flex rounded-[10px] p-0.5"
        style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
      >
        <button
          type="button"
          onClick={() => setListTab('headphone')}
          className="rounded-md px-4 py-1.5 text-sm transition-colors"
          style={tabStyle(listTab === 'headphone')}
          aria-pressed={listTab === 'headphone'}
        >
          헤드폰
          <span className="ml-1 text-[11px] opacity-60">{headphoneRows.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setListTab('earphone')}
          className="rounded-md px-4 py-1.5 text-sm transition-colors"
          style={tabStyle(listTab === 'earphone')}
          aria-pressed={listTab === 'earphone'}
        >
          이어폰
          <span className="ml-1 text-[11px] opacity-60">{earphoneRows.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setListTab('combo')}
          className="rounded-md px-4 py-1.5 text-sm transition-colors"
          style={tabStyle(listTab === 'combo')}
          aria-pressed={listTab === 'combo'}
        >
          조합
          <span className="ml-1 text-[11px] opacity-60">{combos.length}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          {cardsEmpty ? (
            <p className="py-10 text-center text-sm opacity-60">검색·필터 결과가 없습니다.</p>
          ) : listTab === 'combo' ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
              {filteredCombos.map((combo) => {
                const batch = batchByKey[comboBatchKey(combo.id)];
                const stats = comboStatsById.get(combo.id) ?? {
                  average: null,
                  evalCount: 0,
                  total: allHpRows.length,
                  bestLabel: null,
                  bestTotal: null,
                  hasMaster: false,
                };
                return (
                  <MatchMapComboCard
                    key={combo.id}
                    combo={combo}
                    gearById={gearById}
                    connectionGroup={getComboConnectionGroup(combo)}
                    released={isReleasedHeadfiCombo(combo, gearById)}
                    stats={stats}
                    runningLabel={
                      batch?.running ? `${batch.current}/${batch.total}` : null
                    }
                    onOpen={() => openComboModal(combo)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
              {filteredReceivers.map((hp) => {
                const batch = batchByKey[hpBatchKey(hp.id)];
                const stats = receiverStatsById.get(hp.id) ?? {
                  average: null,
                  evalCount: 0,
                  total: scorableCombos.length,
                  bestLabel: null,
                  bestTotal: null,
                  hasMaster: false,
                };
                return (
                  <MatchMapReceiverCard
                    key={hp.id}
                    hp={hp}
                    stats={stats}
                    runningLabel={
                      batch?.running ? `${batch.current}/${batch.total}` : null
                    }
                    onOpen={() => openReceiverModal(hp)}
                  />
                );
              })}
            </div>
          )}
        </div>

        <MatchMapRankingPanel
          mode={listTab}
          items={rankingItems}
          onSelect={(id) => {
            if (listTab === 'headphone' || listTab === 'earphone') {
              const hp = gearById.get(Number(id));
              if (hp) openReceiverModal(hp);
              return;
            }
            const combo = combos.find((item) => item.id === id);
            if (combo) openComboModal(combo);
          }}
        />
      </div>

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
    </div>
  );
}
