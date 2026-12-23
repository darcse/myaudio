'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { BarChart3 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { filterToggleStyle } from '@/lib/toggleStyles';
import { fetchAllRows, fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import { resolveCatalogCacheUserId } from '@/lib/catalogLibraryCache';
import {
  filterDeletedListenStatsAlbums,
  filterDeletedListenStatsHistory,
  getListenStatsGeneration,
  hasListenStatsSnapshot,
  patchListenStatsSnapshot,
  readListenStatsSnapshot,
  writeListenStatsSnapshot,
  type ListenStatsSnapshot,
} from '@/lib/listenStatsCache';
import { getClientErrorMessage } from '@/lib/supabase-error';
import { AlbumDetailModal } from '@/app/albums/_components/AlbumDetailModal';
import { AlbumForm } from '@/app/albums/_components/AlbumForm';
import { AlbumPageHeader, AlbumSubHeader } from '@/app/albums/_components/AlbumPageHeader';
import { useAlbumMutations } from '@/app/albums/_hooks/useAlbumMutations';
import type { Album, AlbumFormData, SelectedAlbum } from '@/app/albums/types';
import { albumToFormData, getAlbumStatArtistNames } from '@/app/albums/utils';
import { ArtistDetailModal } from '@/app/artists/_components/ArtistDetailModal';
import { applyAlbumNameRetarget } from '@/app/artists/lib/updateArtistNames';
import { applyAlbumProfileFieldsRetarget } from '@/app/artists/lib/updateArtistProfileFields';
import { updateHeadfiInDB, uploadHeadfiFrGraphImage, uploadHeadfiDeviceImage } from '@/app/headfi/actions';
import { HeadfiDetailModal } from '@/app/headfi/_components/HeadfiDetailModal';
import { HeadfiForm } from '@/app/headfi/_components/HeadfiForm';
import type { Headfi, HeadfiFormData, SelectedHeadfi } from '@/app/headfi/types';
import { emptyHeadfiFormData, headfiToFormData } from '@/app/headfi/utils';
import {
  fetchMatchedHeadphonesForGear,
  type MatchedHeadphone,
} from '@/app/headfi/fetchMatchedHeadphonesForGear';
import { useHeadfiComboOptions } from '@/app/headfi/useHeadfiComboOptions';
import { isDacAmpDapCategory } from '@/lib/headfiMatchScore';
import { buildListenHistoryIndex } from '@/app/artists/utils';
import {
  buildAlbumListenRankings,
  buildArtistListenRankings,
  clampListenPeriodFilter,
  filterHistoryByPeriod,
  formatPeriodLabel,
  formatStatsMonthOptionLabel,
  getDefaultListenPeriodFilter,
  getPeriodRankingLimit,
  listStatsMonths,
  listStatsYears,
  type GearListenHistoryRow,
  type GearSummary,
  type ListenPeriodFilter,
  type ListenPeriodMonth,
} from '../albumListenStats';
import {
  buildWeeklyHotAlbumRankings,
  buildWeeklyHotArtist,
  getRollingSevenDayRange,
} from '@/lib/weeklyHot';
import { RankImage, RankName } from '@/app/insights/_components/HallOfFame';
import { WeeklyHotAlbumsSection } from './WeeklyHotAlbumsSection';
import { ListenTrendSection } from './ListenTrendSection';
import { HeadfiTrendSection, isHeadfiTrendDetailOpen } from './HeadfiTrendSection';
import { useSearchParams } from 'next/navigation';
import { createAlbumCoverUploadHandler } from '@/app/albums/albumCoverUpload';

type HistoryRow = GearListenHistoryRow;

type AlbumStatsTab = 'ranking' | 'trend';

type AlbumStatsContentProps = {
  embedded?: boolean;
  fixedTab?: AlbumStatsTab;
};

const initialAlbumFormData: AlbumFormData = {
  artist: '',
  artist_type: '',
  country: '',
  album_name: '',
  album_type: '',
  year: ['2026'],
  release_date: '',
  genre1: '',
  genre2: '',
  tags: [],
  classic_instrument: '',
  composer: '',
  composer_country: '',
  composer_era: '',
  composer_wiki_url: '',
  composers: [{ name: '', country: '', era: '', wiki_url: '' }],
  co_artists: [],
  cover_image_url: '',
  matching1: '',
  matching2: '',
  title_song_url: '',
  wiki_url: '',
  album_intro: '',
  best_match_combo_id: '',
  best_match_headphone_id: '',
  mood_names: [],
  owns_cd: false,
  owns_lp: false,
  owns_cassette: false,
  tracks: [],
};

function ListenRankRow({
  rank,
  imageUrl,
  imageClassName,
  name,
  subtitle,
  listenCount,
  onClick,
}: {
  rank: number;
  imageUrl: string | null;
  imageClassName?: string;
  name: string;
  subtitle: string;
  listenCount: number;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="grid min-w-0 cursor-pointer grid-cols-[24px_44px_minmax(0,1fr)_auto] items-center gap-3 border-t border-[var(--border)] px-0.5 py-[9px] hover:bg-[var(--badge-bg)]"
    >
      <span
        className={`text-right text-xs tabular-nums ${rank === 1 ? 'font-bold text-[var(--gold)]' : 'opacity-60'}`}
      >
        {rank}
      </span>
      <RankImage url={imageUrl} className="w-[44px]" imageClassName={imageClassName} />
      <div className="min-w-0">
        <RankName name={name} className="font-semibold" onActivate={onClick} />
        <div className="truncate text-xs opacity-60">{subtitle}</div>
      </div>
      <span className="whitespace-nowrap text-right text-base font-bold tabular-nums">
        {listenCount}회
      </span>
    </div>
  );
}

export function AlbumStatsContent({ embedded = false, fixedTab }: AlbumStatsContentProps) {
  const searchParams = useSearchParams();
  const headfiDetailOpen = isHeadfiTrendDetailOpen(searchParams);
  const isAuthenticated = useAuthState();
  const { comboOptions, getPairingComboLabel } = useHeadfiComboOptions(isAuthenticated);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);
  const [artistProfileUrls, setArtistProfileUrls] = useState<Record<string, string | null>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingSnapshot, setIsCheckingSnapshot] = useState(hasListenStatsSnapshot);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statsTab, setStatsTab] = useState<AlbumStatsTab>(fixedTab ?? 'ranking');
  const [periodFilter, setPeriodFilter] = useState<ListenPeriodFilter>(getDefaultListenPeriodFilter);
  const [gearById, setGearById] = useState<Map<number, GearSummary>>(() => new Map());
  const [viewingAlbum, setViewingAlbum] = useState<Album | null>(null);
  const [viewingArtistName, setViewingArtistName] = useState<string | null>(null);
  const [viewingHeadfi, setViewingHeadfi] = useState<Headfi | null>(null);
  const [matchedMatchingDevice, setMatchedMatchingDevice] = useState<{
    id: number;
    brand: string;
    model: string;
  } | null>(null);
  const [matchedHeadphones, setMatchedHeadphones] = useState<MatchedHeadphone[]>([]);
  const [headfiFormItem, setHeadfiFormItem] = useState<SelectedHeadfi | null>(null);
  const [headfiFormData, setHeadfiFormData] = useState<HeadfiFormData>(emptyHeadfiFormData);
  const [isSavingHeadfi, setIsSavingHeadfi] = useState(false);
  const [wirelessMatchingList, setWirelessMatchingList] = useState<{ id: number; brand: string; model: string }[]>([]);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const [albumFormItem, setAlbumFormItem] = useState<SelectedAlbum | null>(null);
  const [albumFormData, setAlbumFormData] = useState<AlbumFormData>(initialAlbumFormData);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [now, setNow] = useState(() => new Date());
  const { isSaving, isDeleting, albumIntroLoading, saveAlbum, deleteAlbum, refreshAlbumIntro } =
    useAlbumMutations({ isAuthenticated });
  const mountedRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const inflightFetchSeqRef = useRef<number | null>(null);
  const hasShownDataRef = useRef(false);
  const snapshotUserIdRef = useRef<string | null>(null);
  const historyRefreshSeqRef = useRef(0);
  const albumEditRequestRef = useRef(0);
  const viewingAlbumIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (fixedTab) setStatsTab(fixedTab);
  }, [fixedTab]);

  const activeStatsTab = fixedTab ?? statsTab;

  const fetchData = useCallback(async function loadStats(): Promise<void> {
    const seq = ++fetchSeqRef.current;
    inflightFetchSeqRef.current = seq;
    const generation = getListenStatsGeneration();
    const isCurrent = () => mountedRef.current && fetchSeqRef.current === seq;
    const restartForNewGeneration = () => {
      hasShownDataRef.current = false;
      setAlbums([]);
      setHistoryRows([]);
      setArtistProfileUrls({});
      setGearById(new Map());
      setLoadError(null);
      setIsLoading(true);
      setIsCheckingSnapshot(false);
      void loadStats();
    };
    let hasPrevious = hasShownDataRef.current;
    try {
      let userId: string | null = null;
      try {
        userId = await resolveCatalogCacheUserId();
      } catch {
        userId = null;
      }
      if (!isCurrent()) return;
      if (generation !== getListenStatsGeneration()) {
        restartForNewGeneration();
        return;
      }
      snapshotUserIdRef.current = userId;
      setIsCheckingSnapshot(false);
      if (!hasShownDataRef.current) {
        const snapshot = readListenStatsSnapshot(userId);
        if (snapshot) {
          setAlbums(snapshot.albums);
          setHistoryRows(snapshot.historyRows);
          setArtistProfileUrls(snapshot.artistProfileUrls);
          setGearById(snapshot.gearById);
          setLoadError(null);
          setIsLoading(false);
          hasShownDataRef.current = true;
          hasPrevious = true;
        } else {
          setIsLoading(true);
          setLoadError(null);
        }
      }
      const client = createClient();
      const [albumRes, historyRes, artistsRes, headfiRes] = await Promise.all([
        fetchAllRows<Album>(({ countExact }) =>
          client
            .from('album')
            .select('*', selectCountOptions(countExact))
            .order('release_date', { ascending: false }),
        ),
        fetchAllRows<GearListenHistoryRow>(({ countExact }) =>
          client
            .from('album_listen_history')
            .select('album_id, listened_at, headphone_id', selectCountOptions(countExact)),
        ),
        fetchAllRows<{ artist_name: string; profile_image_url: string | null }>(({ countExact }) =>
          client
            .from('artists')
            .select('artist_name, profile_image_url', selectCountOptions(countExact)),
        ),
        fetchSmallTableRows<GearSummary & { image_url?: string | null }>(({ countExact }) =>
          client
            .from('headfi')
            .select('id, brand, model, category, image_url', selectCountOptions(countExact)),
        ),
      ]);
      if (!isCurrent()) return;
      if (generation !== getListenStatsGeneration()) {
        restartForNewGeneration();
        return;
      }
      const errors: string[] = [];
      const nextAlbums = albumRes.error ? null : filterDeletedListenStatsAlbums(albumRes.data);
      const nextHistoryRows = historyRes.error ? null : filterDeletedListenStatsHistory(historyRes.data);
      let nextArtistProfileUrls: Record<string, string | null> | null = null;
      let nextGearById: Map<number, GearSummary> | null = null;
      if (nextAlbums == null) {
        errors.push('앨범 목록을 불러오지 못했습니다.');
        if (!hasPrevious) setAlbums([]);
      } else {
        setAlbums(nextAlbums);
        setViewingAlbum((prev) =>
          prev ? (nextAlbums.find((album) => album.id === prev.id) ?? prev) : prev,
        );
      }
      if (nextHistoryRows == null) {
        errors.push('청취 기록을 불러오지 못했습니다.');
        if (!hasPrevious) setHistoryRows([]);
      } else {
        setHistoryRows(nextHistoryRows);
      }
      if (artistsRes.error) {
        if (!hasPrevious) setArtistProfileUrls({});
      } else {
        const profiles: Record<string, string | null> = {};
        for (const row of artistsRes.data) {
          const name = typeof row.artist_name === 'string' ? row.artist_name.trim() : '';
          if (!name) continue;
          profiles[name] =
            typeof row.profile_image_url === 'string' && row.profile_image_url.trim()
              ? row.profile_image_url.trim()
              : null;
        }
        nextArtistProfileUrls = profiles;
        setArtistProfileUrls(profiles);
      }
      if (headfiRes.error) {
        if (!hasPrevious) setGearById(new Map());
      } else {
        const map = new Map<number, GearSummary>();
        for (const row of headfiRes.data) {
          map.set(row.id, {
            id: row.id,
            brand: row.brand || '',
            model: row.model || '',
            category: row.category || '',
            image_url: row.image_url ?? null,
          });
        }
        nextGearById = map;
        setGearById(map);
      }
      if (nextAlbums && nextHistoryRows) {
        hasShownDataRef.current = true;
      }
      if (errors.length > 0) {
        if (!hasPrevious) setLoadError(errors.join(' '));
        toast.error(errors[0]);
      }
      if (userId != null && nextAlbums && nextHistoryRows && nextArtistProfileUrls && nextGearById) {
        writeListenStatsSnapshot({
          userId,
          albums: nextAlbums,
          historyRows: nextHistoryRows,
          artistProfileUrls: nextArtistProfileUrls,
          gearById: nextGearById,
        });
      }
    } catch {
      if (!isCurrent()) return;
      if (generation !== getListenStatsGeneration()) {
        restartForNewGeneration();
        return;
      }
      const message = '통계 데이터를 불러오지 못했습니다.';
      toast.error(message);
      if (!hasPrevious) {
        setLoadError(message);
        setAlbums([]);
        setHistoryRows([]);
        setArtistProfileUrls({});
        setGearById(new Map());
      }
    } finally {
      if (inflightFetchSeqRef.current === seq) inflightFetchSeqRef.current = null;
      if (isCurrent()) {
        setIsLoading(false);
        setIsCheckingSnapshot(false);
      }
    }
  }, []);

  const restartInflightFetch = useCallback(() => {
    if (!mountedRef.current || inflightFetchSeqRef.current == null) return;
    void fetchData();
  }, [fetchData]);

  const patchSnapshot = useCallback(
    (updater: (current: ListenStatsSnapshot) => ListenStatsSnapshot) => {
      patchListenStatsSnapshot(snapshotUserIdRef.current, updater);
    },
    [],
  );

  const applyLocalAlbumsChange = useCallback(
    (transform: (prev: Album[]) => Album[]) => {
      setAlbums(transform);
      patchSnapshot((current) => ({ ...current, albums: transform(current.albums) }));
      restartInflightFetch();
    },
    [patchSnapshot, restartInflightFetch],
  );

  const refreshHistory = useCallback(async () => {
    const seq = ++historyRefreshSeqRef.current;
    const generation = getListenStatsGeneration();
    const { data, error } = await fetchAllRows<GearListenHistoryRow>(({ countExact }) =>
      createClient()
        .from('album_listen_history')
        .select('album_id, listened_at, headphone_id', selectCountOptions(countExact)),
    );
    if (!mountedRef.current || historyRefreshSeqRef.current !== seq) return;
    if (generation !== getListenStatsGeneration()) return;
    if (error) {
      toast.error('청취 기록을 불러오지 못했습니다.');
      return;
    }
    const rows = filterDeletedListenStatsHistory(data);
    setHistoryRows(rows);
    patchSnapshot((current) => ({ ...current, historyRows: rows }));
    restartInflightFetch();
  }, [patchSnapshot, restartInflightFetch]);

  useEffect(() => {
    mountedRef.current = true;
    void fetchData();
    return () => {
      mountedRef.current = false;
    };
  }, [fetchData]);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (isAuthenticated !== true) {
      setWirelessMatchingList([]);
      return;
    }
    void createClient()
      .from('headfi')
      .select('id, brand, model, category')
      .in('category', ['헤드폰', '이어폰', '기타'])
      .eq('status2', '보유중')
      .order('brand')
      .order('model')
      .then(({ data }) => {
        const rows = data ?? [];
        setHeadfiOwnedHeadphones(
          rows
            .filter((row) => row.category === '헤드폰' || row.category === '이어폰')
            .map((row) => ({
              id: row.id,
              brand: row.brand || '',
              model: row.model || '',
            })),
        );
        setWirelessMatchingList(
          rows
            .filter((row) => row.category === '기타')
            .map((row) => ({
              id: row.id,
              brand: row.brand || '',
              model: row.model || '',
            })),
        );
      });
  }, [isAuthenticated]);

  useEffect(() => {
    viewingAlbumIdRef.current = viewingAlbum?.id ?? null;
  }, [viewingAlbum?.id]);

  useEffect(() => {
    if (!viewingAlbum?.id) {
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingAlbum.audio_tags ?? []);
  }, [viewingAlbum?.id, viewingAlbum?.audio_tags]);

  const yearOptions = useMemo(() => listStatsYears(), []);
  const monthOptions = useMemo(() => listStatsMonths(periodFilter.year), [periodFilter.year]);
  const rankingLimit = useMemo(
    () => getPeriodRankingLimit(periodFilter.month),
    [periodFilter.month],
  );
  const filteredHistoryRows = useMemo(
    () => filterHistoryByPeriod(historyRows, periodFilter),
    [historyRows, periodFilter],
  );
  const listenHistoryIndex = useMemo(
    () => buildListenHistoryIndex(filteredHistoryRows),
    [filteredHistoryRows],
  );
  const albumRanking = useMemo(
    () => buildAlbumListenRankings(albums, filteredHistoryRows, rankingLimit),
    [albums, filteredHistoryRows, rankingLimit],
  );
  const artistRanking = useMemo(
    () => buildArtistListenRankings(albums, filteredHistoryRows, rankingLimit),
    [albums, filteredHistoryRows, rankingLimit],
  );
  const weekRange = useMemo(() => getRollingSevenDayRange(now), [now]);
  const weeklyHotAlbums = useMemo(
    () => buildWeeklyHotAlbumRankings(albums, historyRows, now),
    [albums, historyRows, now],
  );
  const weeklyHotArtist = useMemo(
    () => buildWeeklyHotArtist(albums, historyRows, now),
    [albums, historyRows, now],
  );
  const hasAnyListenData = historyRows.length > 0;
  const hasPeriodListenData = albumRanking.length > 0 || artistRanking.length > 0;

  const periodListenSummary = useMemo(() => {
    const listenCount = filteredHistoryRows.length;
    const albumIds = new Set(
      filteredHistoryRows
        .map((row) => row.album_id)
        .filter((id): id is number => id != null),
    );
    const albumById = new Map(albums.map((album) => [album.id, album]));
    const uniqueArtists = new Set<string>();
    for (const id of albumIds) {
      const album = albumById.get(id);
      if (!album) continue;
      for (const name of getAlbumStatArtistNames(album)) {
        uniqueArtists.add(name);
      }
    }
    const uniqueArtistCount = uniqueArtists.size;
    return {
      listenCount,
      uniqueAlbumCount: albumIds.size,
      uniqueArtistCount,
    };
  }, [albums, filteredHistoryRows]);

  const openHeadfiById = useCallback(async (id: number) => {
    const { data, error } = await createClient().from('headfi').select('*').eq('id', id).maybeSingle();
    if (error || !data) {
      toast.error('기기 정보를 불러오지 못했습니다.');
      return;
    }
    setViewingHeadfi(data as Headfi);
  }, []);

  const viewingPairingComboLabel = useMemo(
    () => (viewingHeadfi ? getPairingComboLabel(viewingHeadfi) : null),
    [viewingHeadfi, getPairingComboLabel],
  );

  useEffect(() => {
    if (
      !viewingHeadfi ||
      !['헤드폰', '이어폰', '무선 헤드폰', '무선 이어폰'].includes(viewingHeadfi.category)
    ) {
      setMatchedMatchingDevice(null);
      return;
    }
    if (viewingHeadfi.pairing_combo_id) {
      setMatchedMatchingDevice(null);
      return;
    }
    const m = viewingHeadfi.matching;
    if (!m || m === ' ' || !/^\d+$/.test(String(m))) {
      setMatchedMatchingDevice(null);
      return;
    }
    const matchId = Number(m);
    const cached = gearById.get(matchId);
    if (cached) {
      setMatchedMatchingDevice({ id: cached.id, brand: cached.brand, model: cached.model });
      return;
    }
    void createClient()
      .from('headfi')
      .select('id,brand,model')
      .eq('id', matchId)
      .single()
      .then(({ data }) => {
        setMatchedMatchingDevice(
          data ? { id: data.id, brand: data.brand || '', model: data.model || '' } : null,
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- id/category/matching만 추적
  }, [viewingHeadfi?.id, viewingHeadfi?.category, viewingHeadfi?.matching, viewingHeadfi?.pairing_combo_id, gearById]);

  useEffect(() => {
    if (!viewingHeadfi?.id || !isDacAmpDapCategory(viewingHeadfi.category)) {
      setMatchedHeadphones([]);
      return;
    }
    void fetchMatchedHeadphonesForGear(viewingHeadfi.id).then(setMatchedHeadphones);
  }, [viewingHeadfi?.id, viewingHeadfi?.category]);

  const openAlbum = useCallback(
    (albumId: number) => {
      const cached = albums.find((album) => album.id === albumId);
      if (cached) {
        setViewingAlbum(cached);
        return;
      }
      void createClient()
        .from('album')
        .select('*')
        .eq('id', albumId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error || !data) {
            toast.error('앨범 정보를 불러오지 못했습니다.');
            return;
          }
          setViewingAlbum(data as Album);
        });
    },
    [albums],
  );

  const closeAlbumModal = () => {
    setViewingAlbum(null);
    void refreshHistory();
  };

  const handleAlbumEditClick = async () => {
    if (!viewingAlbum) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    const albumId = viewingAlbum.id;
    const request = ++albumEditRequestRef.current;
    const { data, error } = await createClient()
      .from('album')
      .select('*')
      .eq('id', albumId)
      .maybeSingle();
    if (
      !mountedRef.current ||
      albumEditRequestRef.current !== request ||
      viewingAlbumIdRef.current !== albumId
    ) {
      return;
    }
    if (error || !data) {
      toast.error('앨범 정보를 불러오지 못했습니다.');
      return;
    }
    const item = data as Album;
    setViewingAlbum(null);
    setAlbumFormItem(item);
    setAlbumFormData(
      albumToFormData(item, {
        album_intro: item.album_intro ?? item.ai_recommended_headphone_reason ?? '',
      }),
    );
  };

  const handleAlbumImageUpload = createAlbumCoverUploadHandler(setAlbumFormData);

  const handleAlbumSave = async () => {
    if (!albumFormItem) return;
    const result = await saveAlbum({ formItem: albumFormItem, formData: albumFormData });
    if (result.status === 'updated') {
      if (result.album) {
        const saved = result.album;
        applyLocalAlbumsChange((prev) => prev.map((album) => (album.id === saved.id ? saved : album)));
        setViewingAlbum(result.album);
        setAudioTags(result.album.audio_tags ?? []);
      }
      setAlbumFormItem(null);
      return;
    }
    if (result.status === 'created') {
      await fetchData();
      setAlbumFormItem(null);
      return;
    }
  };

  const handleDeleteFromModal = async () => {
    const formId =
      albumFormItem && 'id' in albumFormItem && typeof albumFormItem.id === 'number'
        ? albumFormItem.id
        : null;
    const deletedId = formId ?? viewingAlbum?.id;
    if (deletedId == null) return;
    const deleted = await deleteAlbum({ albumId: deletedId });
    if (!deleted) return;
    setViewingAlbum(null);
    setAlbumFormItem(null);
    setAlbums((prev) => prev.filter((album) => album.id !== deletedId));
    setHistoryRows((prev) => filterDeletedListenStatsHistory(prev));
    await refreshHistory();
  };

  const handleRefreshAlbumIntro = async () => {
    if (!viewingAlbum) return;
    await refreshAlbumIntro({
      album: viewingAlbum,
      onUpdated: (updated, tags) => {
        setViewingAlbum(updated);
        applyLocalAlbumsChange((prev) => prev.map((album) => (album.id === updated.id ? updated : album)));
        setAudioTags(tags);
      },
    });
  };

  const handleYearChange = (year: number) => {
    setPeriodFilter((prev) => clampListenPeriodFilter({ ...prev, year }));
  };

  const handleMonthChange = (month: ListenPeriodMonth) => {
    setPeriodFilter((prev) => clampListenPeriodFilter({ ...prev, month }));
  };

  const refreshGearEntry = useCallback(async (id: number) => {
    const generation = getListenStatsGeneration();
    const { data, error } = await createClient().from('headfi').select('*').eq('id', id).maybeSingle();
    if (error || !data) return null;
    const row = data as Headfi;
    if (generation !== getListenStatsGeneration()) return row;
    const summary: GearSummary = {
      id: row.id,
      brand: row.brand || '',
      model: row.model || '',
      category: row.category || '',
      image_url: row.image_url ?? null,
    };
    const withSummary = (prev: Map<number, GearSummary>) => {
      const next = new Map(prev);
      next.set(row.id, summary);
      return next;
    };
    setGearById(withSummary);
    patchSnapshot((current) => ({ ...current, gearById: withSummary(current.gearById) }));
    restartInflightFetch();
    return row;
  }, [patchSnapshot, restartInflightFetch]);

  const handleHeadfiEditClick = () => {
    if (!viewingHeadfi) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    setHeadfiFormItem(viewingHeadfi);
    setHeadfiFormData(headfiToFormData(viewingHeadfi));
    setViewingHeadfi(null);
  };

  const handleHeadfiImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadHeadfiDeviceImage(file);
      setHeadfiFormData((prev) => ({ ...prev, image_url: url }));
      toast.success('기기 이미지를 업로드했습니다. 저장하면 반영됩니다.');
    } catch (err) {
      toast.error(getClientErrorMessage(err) || '기기 이미지 업로드에 실패했습니다.');
    }
    e.target.value = '';
  };

  const handleHeadfiFrGraphFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadHeadfiFrGraphImage(file);
      setHeadfiFormData((prev) => ({ ...prev, fr_graph_url: url }));
      toast.success('FR 그래프 이미지를 업로드했습니다. 저장하면 반영됩니다.');
    } catch {
      toast.error('FR 그래프 업로드에 실패했습니다. Storage 버킷 headfi-fr 설정을 확인해 주세요.');
    }
    e.target.value = '';
  };

  const handleHeadfiSave = async (): Promise<number | null> => {
    if (!headfiFormItem || !('id' in headfiFormItem && headfiFormItem.id)) return null;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return null;
    }
    setIsSavingHeadfi(true);
    try {
      const id = Number(headfiFormItem.id);
      await updateHeadfiInDB(id, headfiFormData);
      return id;
    } catch (err) {
      toast.error(getClientErrorMessage(err));
      return null;
    } finally {
      setIsSavingHeadfi(false);
    }
  };

  const handleHeadfiSaveFinished = async () => {
    if (!headfiFormItem || !('id' in headfiFormItem && headfiFormItem.id)) return;
    const id = Number(headfiFormItem.id);
    toast.success('기기 정보가 수정되었습니다.');
    setHeadfiFormItem(null);
    const updated = await refreshGearEntry(id);
    if (updated) setViewingHeadfi(updated);
  };

  return (
    <div
      className={
        embedded
          ? 'relative min-w-0'
          : 'relative mx-auto min-h-screen min-w-0 max-w-6xl px-4 py-8 sm:px-6'
      }
      style={{ color: 'var(--foreground)' }}
    >
      {!embedded ? (
        <>
          <AlbumPageHeader activeNav={null} isAuthenticated={isAuthenticated} showDivider />
          <AlbumSubHeader
            icon={BarChart3}
            title="청취 통계"
            trailing={
              <>
                <button
                  type="button"
                  onClick={() => setStatsTab('ranking')}
                  className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
                  style={filterToggleStyle(activeStatsTab === 'ranking')}
                  aria-pressed={activeStatsTab === 'ranking'}
                >
                  랭킹
                </button>
                <button
                  type="button"
                  onClick={() => setStatsTab('trend')}
                  className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
                  style={filterToggleStyle(activeStatsTab === 'trend')}
                  aria-pressed={activeStatsTab === 'trend'}
                >
                  청취 추이
                </button>
              </>
            }
          />
        </>
      ) : null}

      {activeStatsTab === 'trend' ? (
        <div className="flex flex-col gap-8">
          {headfiDetailOpen || (isLoading && isCheckingSnapshot) ? null : isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div
                className="size-8 animate-spin rounded-full border-2"
                style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
              />
            </div>
          ) : (
            <ListenTrendSection historyRows={historyRows} now={now} loadError={loadError} />
          )}
          {headfiDetailOpen || !isLoading ? <HeadfiTrendSection /> : null}
        </div>
      ) : isLoading && isCheckingSnapshot ? null : isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div
            className="size-8 animate-spin rounded-full border-2"
            style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
          />
        </div>
      ) : (
        <>
          <WeeklyHotAlbumsSection
            items={weeklyHotAlbums}
            hotArtist={weeklyHotArtist}
            artistProfileUrl={
              weeklyHotArtist ? (artistProfileUrls[weeklyHotArtist.artistName] ?? null) : null
            }
            weekRange={weekRange}
            onAlbumClick={openAlbum}
            onArtistClick={setViewingArtistName}
          />

          <div
            className="border-t"
            style={{ borderColor: 'var(--border)' }}
            aria-hidden
          />

          <section className="mt-8">
            <header className="mb-[22px] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <h2 className="home-label text-[17px] font-semibold leading-none">청취 랭킹</h2>
              {hasAnyListenData ? (
                <p className="text-xs opacity-60">
                  총 청취 아티스트 {periodListenSummary.uniqueArtistCount}명, 앨범{' '}
                  {periodListenSummary.uniqueAlbumCount}장, {periodListenSummary.listenCount}회 청취
                </p>
              ) : null}
            </header>

            <div className="mb-6">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="shrink-0 text-xs font-semibold opacity-60">연도</span>
                  {yearOptions.map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() => handleYearChange(year)}
                      className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
                      style={filterToggleStyle(periodFilter.year === year)}
                      aria-pressed={periodFilter.year === year}
                    >
                      {year}년
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="shrink-0 text-xs font-semibold opacity-60">월</span>
                  {monthOptions.map((month) => (
                    <button
                      key={String(month)}
                      type="button"
                      onClick={() => handleMonthChange(month)}
                      className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
                      style={filterToggleStyle(periodFilter.month === month)}
                      aria-pressed={periodFilter.month === month}
                    >
                      {formatStatsMonthOptionLabel(month)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!hasAnyListenData ? (
              <div className="px-6 py-16 text-center">
                <p className="text-sm font-medium opacity-80">아직 청취 기록이 없습니다.</p>
                <p className="mt-2 text-sm opacity-60">
                  앨범을 재생하거나 감상 기록을 기록하면 랭킹이 표시됩니다.
                </p>
              </div>
            ) : !hasPeriodListenData ? (
              <div className="px-6 py-16 text-center">
                <p className="text-sm font-medium opacity-80">
                  {formatPeriodLabel(periodFilter)}에 청취 기록이 없습니다.
                </p>
                <p className="mt-2 text-sm opacity-60">다른 연도나 월을 선택해 보세요.</p>
              </div>
            ) : (
              <div className="grid min-w-0 grid-cols-1 gap-7 lg:grid-cols-2 lg:gap-8">
                <div className="min-w-0">
                  <h3 className="mb-3 text-xs font-normal opacity-60">최다 청취 앨범 TOP {rankingLimit}</h3>
                  {albumRanking.length > 0 ? (
                    <ul>
                      {albumRanking.map((item, index) => (
                        <li key={item.albumId}>
                          <ListenRankRow
                            rank={index + 1}
                            imageUrl={item.coverImageUrl}
                            name={item.albumName}
                            subtitle={item.artist || '—'}
                            listenCount={item.listenCount}
                            onClick={() => openAlbum(item.albumId)}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-8 text-center text-sm opacity-60">청취 기록이 있는 앨범이 없습니다.</p>
                  )}
                </div>
                <div className="min-w-0 lg:border-l lg:border-[var(--border)] lg:pl-8">
                  <h3 className="mb-3 text-xs font-normal opacity-60">
                    최다 청취 아티스트 TOP {rankingLimit}
                  </h3>
                  {artistRanking.length > 0 ? (
                    <ul>
                      {artistRanking.map((item, index) => (
                        <li key={item.artistName}>
                          <ListenRankRow
                            rank={index + 1}
                            imageUrl={artistProfileUrls[item.artistName] ?? null}
                            imageClassName="object-[50%_25%]"
                            name={item.artistName}
                            subtitle={`${item.albumCount}장 청취`}
                            listenCount={item.listenCount}
                            onClick={() => setViewingArtistName(item.artistName)}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-8 text-center text-sm opacity-60">청취 기록이 있는 아티스트가 없습니다.</p>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {viewingAlbum ? (
        <AlbumDetailModal
          viewingItem={viewingAlbum}
          albumIntro={(viewingAlbum.album_intro ?? '').trim()}
          audioTags={audioTags}
          albumIntroLoading={albumIntroLoading}
          onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
          onClose={closeAlbumModal}
          onEdit={() => void handleAlbumEditClick()}
          onDelete={() => void handleDeleteFromModal()}
          isDeleting={isDeleting}
          isAuthenticated={isAuthenticated}
          onAlbumPatch={(updated) => {
            setViewingAlbum(updated);
            applyLocalAlbumsChange((prev) => prev.map((album) => (album.id === updated.id ? updated : album)));
          }}
          onHeadfiClick={(id) => void openHeadfiById(id)}
        />
      ) : null}

      {viewingArtistName ? (
        <ArtistDetailModal
          artistName={viewingArtistName}
          albums={albums}
          listenHistoryIndex={listenHistoryIndex}
          isAuthenticated={isAuthenticated}
          onClose={() => {
            setViewingArtistName(null);
            void refreshHistory();
          }}
          onAlbumClick={(album) => {
            setViewingArtistName(null);
            setViewingAlbum(album);
          }}
          onSelectArtist={setViewingArtistName}
          onArtistNamesUpdated={({ albumArtistName, recordArtistName, newName }) => {
            setViewingArtistName(newName);
            applyLocalAlbumsChange((prev) =>
              prev.map((album) =>
                applyAlbumNameRetarget(album, albumArtistName, recordArtistName, newName),
              ),
            );
          }}
          onArtistProfileFieldsUpdated={({ name, patch, catalogScope }) => {
            applyLocalAlbumsChange((prev) =>
              prev.map((album) =>
                applyAlbumProfileFieldsRetarget(album, 'artist', name, patch, catalogScope),
              ),
            );
          }}
        />
      ) : null}

      {albumFormItem ? (
        <AlbumForm
          selectedItem={albumFormItem}
          formData={albumFormData}
          setFormData={setAlbumFormData}
          headfiOwnedHeadphones={headfiOwnedHeadphones}
          onClose={() => setAlbumFormItem(null)}
          onSave={() => void handleAlbumSave()}
          onDelete={
            'id' in albumFormItem && typeof albumFormItem.id === 'number'
              ? () => void handleDeleteFromModal()
              : undefined
          }
          onImageUpload={handleAlbumImageUpload}
          isSaving={isSaving}
          isDeleting={isDeleting}
        />
      ) : null}

      {viewingHeadfi ? (
        <HeadfiDetailModal
          viewingItem={viewingHeadfi}
          matchedMatchingDevice={matchedMatchingDevice}
          pairingComboLabel={viewingPairingComboLabel}
          matchedHeadphones={matchedHeadphones}
          onClose={() => setViewingHeadfi(null)}
          onEdit={handleHeadfiEditClick}
          onDelete={() => toast.info('삭제는 헤드파이 화면에서 진행해 주세요.')}
          onHeadfiPatch={(patch) => setViewingHeadfi((v) => (v ? { ...v, ...patch } : null))}
          onAlbumClick={(albumId) => {
            setViewingHeadfi(null);
            openAlbum(albumId);
          }}
          isAuthenticated={isAuthenticated}
        />
      ) : null}

      {headfiFormItem ? (
        <HeadfiForm
          selectedItem={headfiFormItem}
          formData={headfiFormData}
          setFormData={setHeadfiFormData}
          comboOptions={comboOptions}
          wirelessMatchingList={wirelessMatchingList}
          onClose={() => setHeadfiFormItem(null)}
          onSave={handleHeadfiSave}
          onSaved={() => void handleHeadfiSaveFinished()}
          onImageUpload={(e) => void handleHeadfiImageUpload(e)}
          onFrGraphFileChange={(e) => void handleHeadfiFrGraphFileChange(e)}
          isSaving={isSavingHeadfi}
        />
      ) : null}
    </div>
  );
}
