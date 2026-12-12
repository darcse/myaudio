'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Music } from 'lucide-react';
import { toast } from 'sonner';
import type { Album } from '@/app/albums/types';
import { AlbumDetailModal } from '@/app/albums/_components/AlbumDetailModal';
import { HeadfiDetailModal } from '@/app/headfi/_components/HeadfiDetailModal';
import { HeadfiPageHeader, HeadfiSubHeader } from '@/app/headfi/_components/HeadfiPageHeader';
import {
  buildGearByIdMap,
  comboMatchesTargetCategory,
  formatComboConnectionParts,
  formatListenHistoryComboBaseLabel,
  HEADFI_COMBO_SELECT,
  HEADFI_MATCHING_COMBOS_OR,
  isMatchExcludedCombo,
  isReleasedHeadfiCombo,
} from '@/app/headfi/headfiComboUtils';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import { scoreTextColor } from '@/app/headfi/match-map/_components/matchMapScoreUi';
import { computeMatchScoreDisplay } from '@/lib/headfiMatchScore';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import { invalidateCatalogLibraryCache } from '@/lib/catalogLibraryCache';
import { MatchAlbumResults, type MatchAlbumResultItem } from './MatchAlbumResults';
import { MatchPickerModal, type MatchPickerItem } from './MatchPickerModal';

type ReceiverFilter = 'all' | '헤드폰' | '이어폰';

type MatchCacheRow = {
  combo_id: string;
  target_gear_id: number;
  drive: number;
  synergy: number;
  genre: number;
};

function SelectSlot({
  stepLabel,
  primary,
  secondary,
  pillLabel,
  selected,
  disabled,
  onClick,
}: {
  stepLabel: string;
  primary: string;
  secondary?: string;
  pillLabel: string;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60"
      style={{
        background: 'var(--card-bg)',
        border: selected ? '2px solid var(--foreground)' : '1px solid var(--border)',
        boxShadow: selected ? 'var(--shadow)' : undefined,
      }}
    >
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-[10px] font-semibold tracking-wide opacity-50">{stepLabel}</p>
        <p className={`truncate text-sm ${selected ? 'font-semibold' : 'opacity-60'}`}>{primary}</p>
        {secondary ? <p className="mt-0.5 truncate text-[11px] opacity-55">{secondary}</p> : null}
      </div>
      <span
        className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium"
        style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
      >
        {pillLabel}
      </span>
    </button>
  );
}

export function HeadfiMatchContent() {
  const router = useRouter();
  const isAuthenticated = useAuthState();
  const [library, setLibrary] = useState<Headfi[]>([]);
  const [combos, setCombos] = useState<HeadfiCombo[]>([]);
  const [matchCache, setMatchCache] = useState<MatchCacheRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedComboId, setSelectedComboId] = useState<string | null>(null);
  const [selectedHeadphoneId, setSelectedHeadphoneId] = useState<number | null>(null);
  const [picker, setPicker] = useState<'combo' | 'receiver' | null>(null);
  const [receiverFilter, setReceiverFilter] = useState<ReceiverFilter>('all');
  const [loading, setLoading] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);
  const [results, setResults] = useState<MatchAlbumResultItem[]>([]);
  const [viewingAlbum, setViewingAlbum] = useState<Album | null>(null);
  const [viewingHeadfi, setViewingHeadfi] = useState<Headfi | null>(null);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const [albumIntroLoading, setAlbumIntroLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const client = createClient();
      const [{ data: headfiData }, { data: cacheData }, { data: activeCombosData }] =
        await Promise.all([
          fetchSmallTableRows<Headfi>(({ countExact }) =>
            client
              .from('headfi')
              .select('*', selectCountOptions(countExact))
              .order('brand')
              .order('model'),
          ),
          fetchAllRows<{
            combo_id: string | null;
            target_gear_id: number | null;
            drive: number | null;
            synergy: number | null;
            genre: number | null;
          }>(({ countExact }) =>
            client
              .from('headfi_match_cache')
              .select(
                'combo_id, target_gear_id, drive, synergy, genre',
                selectCountOptions(countExact),
              )
              .not('combo_id', 'is', null),
          ),
          fetchSmallTableRows<HeadfiCombo>(({ countExact }) =>
            client
              .from('headfi_combos')
              .select(HEADFI_COMBO_SELECT, selectCountOptions(countExact))
              .is('deleted_at', null)
              .or(HEADFI_MATCHING_COMBOS_OR)
              .order('created_at', { ascending: true }),
          ),
        ]);

      const gearById = buildGearByIdMap(headfiData);
      const selectableCombos = activeCombosData.filter(
        (combo) =>
          !isMatchExcludedCombo(combo, gearById) && !isReleasedHeadfiCombo(combo, gearById),
      );
      const selectableIds = new Set(selectableCombos.map((combo) => combo.id));
      const cacheRows = cacheData
        .filter(
          (row) =>
            typeof row.combo_id === 'string' &&
            row.combo_id &&
            selectableIds.has(row.combo_id) &&
            typeof row.target_gear_id === 'number',
        )
        .map((row) => ({
          combo_id: row.combo_id as string,
          target_gear_id: row.target_gear_id as number,
          drive: Number(row.drive) || 0,
          synergy: Number(row.synergy) || 0,
          genre: Number(row.genre) || 0,
        }));

      setLibrary(headfiData);
      setCombos(selectableCombos);
      setMatchCache(cacheRows);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const gearById = useMemo(() => buildGearByIdMap(library), [library]);

  const scoreByReceiverId = useMemo(() => {
    const map = new Map<number, number>();
    if (!selectedComboId) return map;
    for (const row of matchCache) {
      if (row.combo_id !== selectedComboId) continue;
      const hp = gearById.get(row.target_gear_id);
      const total = computeMatchScoreDisplay(
        row.drive,
        row.synergy,
        row.genre,
        hp?.pairing_combo_id,
        selectedComboId,
      ).total;
      map.set(row.target_gear_id, total);
    }
    return map;
  }, [gearById, matchCache, selectedComboId]);

  const selectedCombo = useMemo(
    () => (selectedComboId ? combos.find((c) => c.id === selectedComboId) ?? null : null),
    [combos, selectedComboId],
  );

  const selectedHeadphone = useMemo(
    () =>
      selectedHeadphoneId != null
        ? library.find((item) => item.id === selectedHeadphoneId) ?? null
        : null,
    [library, selectedHeadphoneId],
  );

  const ownedReceivers = useMemo(
    () =>
      library.filter(
        (item) =>
          (item.category === '헤드폰' || item.category === '이어폰') && item.status2 === '보유중',
      ),
    [library],
  );

  const comboPickerItems = useMemo<MatchPickerItem[]>(
    () =>
      combos.map((combo) => {
        const chain = formatListenHistoryComboBaseLabel(combo, gearById);
        const connection = formatComboConnectionParts(combo).join(' · ');
        return {
          id: combo.id,
          primary: chain,
          secondary: connection || undefined,
          searchText: chain,
        };
      }),
    [combos, gearById],
  );

  const receiverPickerItems = useMemo<MatchPickerItem[]>(() => {
    const matchingReceivers = selectedCombo
      ? ownedReceivers.filter((item) => comboMatchesTargetCategory(selectedCombo, item.category))
      : ownedReceivers;
    const filtered =
      receiverFilter === 'all'
        ? matchingReceivers
        : matchingReceivers.filter((item) => item.category === receiverFilter);

    const sorted = [...filtered].sort((a, b) => {
      if (selectedComboId) {
        const scoreA = scoreByReceiverId.get(a.id);
        const scoreB = scoreByReceiverId.get(b.id);
        const hasA = scoreA != null;
        const hasB = scoreB != null;
        if (hasA && hasB && scoreA !== scoreB) return scoreB - scoreA;
        if (hasA !== hasB) return hasA ? -1 : 1;
      }
      const modelA = (a.model || a.brand || '').trim();
      const modelB = (b.model || b.brand || '').trim();
      return modelA.localeCompare(modelB, 'en', { numeric: true, sensitivity: 'base' });
    });

    return sorted.map((item) => {
      const score = selectedComboId ? scoreByReceiverId.get(item.id) : undefined;
      return {
        id: String(item.id),
        primary: `${item.brand || ''} ${item.model || ''}`.trim() || '—',
        secondary: item.category,
        searchText: `${item.brand || ''} ${item.model || ''} ${item.category}`.trim(),
        badge:
          selectedComboId == null ? undefined : score != null ? (
            <span
              className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{
                color: scoreTextColor(score),
                background: 'var(--badge-bg)',
                border: '1px solid var(--border)',
              }}
            >
              {score}
            </span>
          ) : (
            <span className="text-[10px] opacity-50">점수 없음</span>
          ),
      };
    });
  }, [ownedReceivers, receiverFilter, scoreByReceiverId, selectedCombo, selectedComboId]);

  useEffect(() => {
    if (!selectedCombo || !selectedHeadphone) return;
    if (!comboMatchesTargetCategory(selectedCombo, selectedHeadphone.category)) {
      setSelectedHeadphoneId(null);
    }
  }, [selectedCombo, selectedHeadphone]);

  const canRecommend =
    selectedCombo != null &&
    selectedHeadphone != null &&
    comboMatchesTargetCategory(selectedCombo, selectedHeadphone.category);

  const comboSlotPrimary = selectedCombo
    ? formatListenHistoryComboBaseLabel(selectedCombo, gearById)
    : '조합을 선택하세요';
  const comboSlotSecondary = selectedCombo
    ? formatComboConnectionParts(selectedCombo).join(' · ') || undefined
    : undefined;

  const receiverSlotPrimary = selectedHeadphone
    ? `${selectedHeadphone.brand || ''} ${selectedHeadphone.model || ''}`.trim() || '—'
    : '기기를 선택하세요';
  const receiverScore =
    selectedComboId && selectedHeadphoneId != null
      ? scoreByReceiverId.get(selectedHeadphoneId)
      : undefined;
  const receiverSlotSecondary = selectedHeadphone
    ? `${selectedHeadphone.category} · 이 조합 매칭 점수 ${
        receiverScore != null ? receiverScore : '없음'
      }`
    : undefined;

  const resultsContextLabel = selectedCombo && selectedHeadphone
    ? `${formatListenHistoryComboBaseLabel(selectedCombo, gearById)} × ${
        selectedHeadphone.model || selectedHeadphone.brand || '—'
      } 기준`
    : '';

  const clearResults = () => {
    setResults([]);
    setRecommendError(null);
  };

  const openAlbumById = useCallback(async (albumId: number) => {
    const { data, error } = await createClient().from('album').select('*').eq('id', albumId).maybeSingle();
    if (error || !data) {
      toast.error('앨범 정보를 불러오지 못했습니다.');
      return;
    }
    setViewingAlbum(data as Album);
  }, []);

  const openHeadfiById = useCallback(async (id: number) => {
    const { data, error } = await createClient().from('headfi').select('*').eq('id', id).maybeSingle();
    if (error || !data) {
      toast.error('기기 정보를 불러오지 못했습니다.');
      return;
    }
    setViewingHeadfi(data as Headfi);
  }, []);

  const handleRecommend = async () => {
    if (!canRecommend || loading) return;
    setLoading(true);
    setResults([]);
    setRecommendError(null);
    try {
      const res = await fetch('/api/headfi-album-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comboId: selectedComboId,
          headphoneId: selectedHeadphoneId,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        recommendations?: MatchAlbumResultItem[];
      };
      if (!res.ok) {
        throw new Error(payload.error || '추천에 실패했습니다.');
      }
      const list = payload.recommendations ?? [];
      if (list.length === 0) {
        throw new Error('추천 결과가 없습니다.');
      }
      setResults(list);
    } catch (e) {
      const message = e instanceof Error ? e.message : '추천에 실패했습니다.';
      setRecommendError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!viewingAlbum?.id) {
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingAlbum.audio_tags ?? []);
  }, [viewingAlbum?.id, viewingAlbum?.audio_tags]);

  const handleRefreshAlbumIntro = async () => {
    if (!viewingAlbum || isAuthenticated === false) return;
    setAlbumIntroLoading(true);
    try {
      const res = await fetch('/api/album-intro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumId: viewingAlbum.id }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      const updated: Album = {
        ...viewingAlbum,
        audio_tags: payload.audio_tags ?? [],
        album_intro: payload.album_intro ?? '',
        ai_recommended_headphone_ids: null,
        ai_recommended_headphone_reason: null,
      };
      setViewingAlbum(updated);
      setAudioTags((payload.audio_tags as string[]) ?? []);
      invalidateCatalogLibraryCache();
      toast.success('앨범 소개와 태그를 갱신했습니다.');
    } catch {
      toast.error('앨범 소개 갱신에 실패했습니다.');
    } finally {
      setAlbumIntroLoading(false);
    }
  };

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8" style={{ color: 'var(--foreground)' }}>
      <HeadfiPageHeader activeNav="album-match" isAuthenticated={isAuthenticated} showDivider />
      <HeadfiSubHeader icon={Music} title="앨범매칭" />
      <p className="mb-6 text-sm opacity-70">보유 기기 조합으로 최적의 앨범을 찾아드립니다</p>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div
            className="h-8 w-8 animate-spin rounded-full border-2"
            style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
          />
        </div>
      ) : (
        <>
          <div className="mb-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              <SelectSlot
                stepLabel="STEP 1 · 조합"
                primary={comboSlotPrimary}
                secondary={comboSlotSecondary}
                pillLabel="조합 선택 ▾"
                selected={selectedComboId != null}
                disabled={loading}
                onClick={() => setPicker('combo')}
              />
              <SelectSlot
                stepLabel="STEP 2 · 헤드폰 / 이어폰"
                primary={receiverSlotPrimary}
                secondary={receiverSlotSecondary}
                pillLabel="기기 선택 ▾"
                selected={selectedHeadphoneId != null}
                disabled={loading}
                onClick={() => setPicker('receiver')}
              />
            </div>
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                className="btn-apple btn-apple-primary flex h-[44px] items-center justify-center px-16 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canRecommend || loading}
                onClick={() => void handleRecommend()}
              >
                {loading ? (
                  <span
                    className="inline-block h-5 w-5 animate-spin rounded-full border-2"
                    style={{ borderColor: 'var(--border)', borderTopColor: 'var(--background)' }}
                  />
                ) : (
                  '추천 받기'
                )}
              </button>
            </div>
            {recommendError ? (
              <p className="mt-4 text-center text-sm opacity-80" role="alert">
                {recommendError}
              </p>
            ) : null}
          </div>

          {results.length > 0 ? (
            <MatchAlbumResults
              results={results}
              contextLabel={resultsContextLabel}
              onOpenAlbum={(id) => void openAlbumById(id)}
            />
          ) : null}
        </>
      )}

      <MatchPickerModal
        open={picker === 'combo'}
        title="조합 선택"
        description="매칭에 사용할 조합을 고르세요"
        items={comboPickerItems}
        selectedId={selectedComboId}
        searchPlaceholder="조합 검색"
        emptyMessage="선택 가능한 조합이 없습니다."
        onSelect={(id) => {
          setSelectedComboId(id);
          clearResults();
        }}
        onClose={() => setPicker(null)}
      />

      <MatchPickerModal
        open={picker === 'receiver'}
        title="기기 선택"
        description="보유 중인 헤드폰·이어폰을 고르세요"
        items={receiverPickerItems}
        selectedId={selectedHeadphoneId != null ? String(selectedHeadphoneId) : null}
        searchPlaceholder="기기 검색"
        emptyMessage="보유중인 유선 기기가 없습니다."
        filterChips={[
          { id: 'all', label: '전체' },
          { id: '헤드폰', label: '헤드폰' },
          { id: '이어폰', label: '이어폰' },
        ]}
        activeFilter={receiverFilter}
        onFilterChange={(id) => setReceiverFilter(id as ReceiverFilter)}
        onSelect={(id) => {
          setSelectedHeadphoneId(Number(id));
          clearResults();
        }}
        onClose={() => setPicker(null)}
      />

      {viewingAlbum ? (
        <AlbumDetailModal
          viewingItem={viewingAlbum}
          albumIntro={(viewingAlbum.album_intro ?? '').trim()}
          audioTags={audioTags}
          albumIntroLoading={albumIntroLoading}
          onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
          onClose={() => setViewingAlbum(null)}
          onEdit={() => {
            const id = viewingAlbum.id;
            setViewingAlbum(null);
            router.push(`/albums?view=${id}`);
          }}
          onDelete={() => toast.info('삭제는 앨범 화면에서 진행해 주세요.')}
          isAuthenticated={isAuthenticated}
          onAlbumPatch={(updated) => setViewingAlbum(updated)}
          onHeadfiClick={(id) => void openHeadfiById(id)}
        />
      ) : null}

      {viewingHeadfi ? (
        <HeadfiDetailModal
          viewingItem={viewingHeadfi}
          matchedMatchingDevice={null}
          matchedHeadphones={[]}
          onClose={() => setViewingHeadfi(null)}
          onEdit={() => {
            const id = viewingHeadfi.id;
            setViewingHeadfi(null);
            router.push(`/headfi?view=${id}`);
          }}
          onDelete={() => toast.info('삭제는 헤드파이 화면에서 진행해 주세요.')}
          onHeadfiPatch={(patch) => setViewingHeadfi((v) => (v ? { ...v, ...patch } : null))}
          onAlbumClick={(id) => void openAlbumById(id)}
          isAuthenticated={isAuthenticated}
        />
      ) : null}
    </div>
  );
}
