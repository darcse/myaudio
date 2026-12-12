'use client';

import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import {
  comboMatchesTargetCategory,
  isMatchExcludedCombo,
  isReleasedHeadfiCombo,
} from '@/app/headfi/headfiComboUtils';
import { cellKey, type MatchCacheRow } from './matchMapScoreUi';

export type MatchBatchState = {
  running: boolean;
  current: number;
  total: number;
  failedIds: string[];
  force: boolean;
};

export type AnalyzeCellResult = MatchCacheRow | 'skipped' | null;

export function hpBatchKey(hpId: number): string {
  return `hp:${hpId}`;
}

export function comboBatchKey(comboId: string): string {
  return `combo:${comboId}`;
}

type AnalyzeCell = (
  combo: HeadfiCombo,
  hp: Headfi,
  force?: boolean,
  silent?: boolean,
) => Promise<AnalyzeCellResult>;

type BatchPair = {
  combo: HeadfiCombo;
  hp: Headfi;
  failId: string;
};

type UseMatchBatchArgs = {
  isAuthenticated: boolean | null;
  gearById: Map<number, Headfi>;
  combos: HeadfiCombo[];
  receivers: Headfi[];
  analyzeCell: AnalyzeCell;
  getCache: () => MatchCacheRow[];
  getInFlightCells: () => Set<string>;
};

function findCacheEntry(
  cache: MatchCacheRow[],
  comboId: string,
  hpId: number,
): MatchCacheRow | null {
  return cache.find((row) => row.combo_id === comboId && row.target_gear_id === hpId) ?? null;
}

export function useMatchBatch({
  isAuthenticated,
  gearById,
  combos,
  receivers,
  analyzeCell,
  getCache,
  getInFlightCells,
}: UseMatchBatchArgs) {
  const [batchByKey, setBatchByKey] = useState<Record<string, MatchBatchState>>({});
  const batchByKeyRef = useRef(batchByKey);
  batchByKeyRef.current = batchByKey;
  const abortKeysRef = useRef<Set<string>>(new Set());
  const runningBatchKeysRef = useRef<Set<string>>(new Set());

  const stopBatch = useCallback((key: string) => {
    abortKeysRef.current.add(key);
  }, []);

  const runBatch = useCallback(
    async (
      key: string,
      pairs: BatchPair[],
      options: { force: boolean; onlyFailed?: boolean },
    ) => {
      if (runningBatchKeysRef.current.has(key)) return;
      if (pairs.length === 0) {
        toast.info(options.onlyFailed ? '재시도할 실패 셀이 없습니다.' : '새로 채점할 셀이 없습니다.');
        return;
      }

      runningBatchKeysRef.current.add(key);
      abortKeysRef.current.delete(key);
      setBatchByKey((prev) => ({
        ...prev,
        [key]: {
          running: true,
          current: 0,
          total: pairs.length,
          failedIds: options.onlyFailed ? [] : prev[key]?.failedIds ?? [],
          force: options.force,
        },
      }));

      const failedIds: string[] = [];
      let aborted = false;
      try {
        for (let i = 0; i < pairs.length; i += 1) {
          if (abortKeysRef.current.has(key)) {
            aborted = true;
            for (let j = i; j < pairs.length; j += 1) {
              failedIds.push(pairs[j].failId);
            }
            break;
          }

          const pair = pairs[i];
          setBatchByKey((prev) => ({
            ...prev,
            [key]: {
              running: true,
              current: i + 1,
              total: pairs.length,
              failedIds: prev[key]?.failedIds ?? [],
              force: options.force,
            },
          }));

          const cell = cellKey(pair.combo.id, pair.hp.id);
          if (getInFlightCells().has(cell)) continue;

          const result = await analyzeCell(pair.combo, pair.hp, options.force, true);
          if (result === 'skipped') continue;
          if (!result) failedIds.push(pair.failId);
        }
      } finally {
        runningBatchKeysRef.current.delete(key);
        abortKeysRef.current.delete(key);
        setBatchByKey((prev) => ({
          ...prev,
          [key]: {
            running: false,
            current: aborted ? (prev[key]?.current ?? pairs.length) : pairs.length,
            total: pairs.length,
            failedIds,
            force: options.force,
          },
        }));
      }

      if (aborted) {
        toast.info('전체 매칭을 중단했습니다. 완료된 셀은 유지됩니다.');
      } else if (failedIds.length > 0) {
        toast.error(`전체 매칭 완료 · 실패 ${failedIds.length}개`);
      } else {
        toast.success('전체 매칭을 완료했습니다.');
      }
    },
    [analyzeCell, getInFlightCells],
  );

  const runHpBatch = useCallback(
    async (hp: Headfi, options: { force: boolean; onlyFailed?: boolean }) => {
      if (!isAuthenticated) {
        toast.error('로그인이 필요합니다.');
        return;
      }
      if (combos.length === 0) {
        toast.error('등록된 조합이 없습니다.');
        return;
      }

      const key = hpBatchKey(hp.id);
      const currentCache = getCache();
      const prevFailed = batchByKeyRef.current[key]?.failedIds ?? [];
      const scorableCombos = combos.filter(
        (combo) =>
          !isReleasedHeadfiCombo(combo, gearById) &&
          !isMatchExcludedCombo(combo, gearById) &&
          comboMatchesTargetCategory(combo, hp.category),
      );

      let targetCombos: HeadfiCombo[];
      if (options.onlyFailed) {
        targetCombos = scorableCombos.filter((combo) => prevFailed.includes(combo.id));
      } else if (options.force) {
        targetCombos = [...scorableCombos];
      } else {
        targetCombos = scorableCombos.filter(
          (combo) => !findCacheEntry(currentCache, combo.id, hp.id),
        );
      }

      const pairs: BatchPair[] = targetCombos.map((combo) => ({
        combo,
        hp,
        failId: combo.id,
      }));
      await runBatch(key, pairs, options);
    },
    [combos, gearById, getCache, isAuthenticated, runBatch],
  );

  const runComboBatch = useCallback(
    async (combo: HeadfiCombo, options: { force: boolean; onlyFailed?: boolean }) => {
      if (!isAuthenticated) {
        toast.error('로그인이 필요합니다.');
        return;
      }
      if (isReleasedHeadfiCombo(combo, gearById) || isMatchExcludedCombo(combo, gearById)) {
        toast.info('이 조합은 일괄 채점할 수 없습니다.');
        return;
      }
      if (receivers.length === 0) {
        toast.error('채점할 리시버가 없습니다.');
        return;
      }

      const key = comboBatchKey(combo.id);
      const currentCache = getCache();
      const prevFailed = batchByKeyRef.current[key]?.failedIds ?? [];

      const matchingReceivers = receivers.filter((hp) =>
        comboMatchesTargetCategory(combo, hp.category),
      );

      let targetReceivers: Headfi[];
      if (options.onlyFailed) {
        targetReceivers = matchingReceivers.filter((hp) => prevFailed.includes(String(hp.id)));
      } else if (options.force) {
        targetReceivers = [...matchingReceivers];
      } else {
        targetReceivers = matchingReceivers.filter(
          (hp) => !findCacheEntry(currentCache, combo.id, hp.id),
        );
      }

      const pairs: BatchPair[] = targetReceivers.map((hp) => ({
        combo,
        hp,
        failId: String(hp.id),
      }));
      await runBatch(key, pairs, options);
    },
    [gearById, getCache, isAuthenticated, receivers, runBatch],
  );

  return { batchByKey, runHpBatch, runComboBatch, stopBatch };
}
