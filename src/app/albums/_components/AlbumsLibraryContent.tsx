'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import { useAlbumMutations } from '../_hooks/useAlbumMutations';
import { AlbumList } from './AlbumList';
import { AlbumMoodboard } from './AlbumMoodboard';
import { AlbumGenreboard } from './AlbumGenreboard';
import type { LibraryViewMode } from './albumBoardShared';
import type { TasteResult } from './MusicTasteModal';
import { AlbumPageHeader } from './AlbumPageHeader';
import { AlbumForm } from './AlbumForm';
import { AlbumDetailModal } from './AlbumDetailModal';
import { HeadfiDetailModal } from '@/app/headfi/_components/HeadfiDetailModal';
import type { Headfi } from '@/app/headfi/types';
import { useAlbumFilters } from '../_hooks/useAlbumFilters';
import type { Album, AlbumFormData, SelectedAlbum } from '../types';
import {
  ALL_PERIOD_YEAR_FILTER,
  albumFormModeFromGenre1,
  albumToFormData,
  emptyAlbumFormData,
} from '../utils';
import { buildArtistNameAltMap } from '@/app/artists/utils';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import { CatalogTabBar } from '@/components/CatalogTabBar';
import {
  catalogAlbumsPath,
  filterAlbumsByScope,
  type CatalogScope,
} from '@/lib/catalogScope';
import {
  ensureCatalogLibrary,
  filterDeletedAlbumsFromCatalog,
  getFreshCatalogLibraryCache,
  getStaleCatalogLibrarySnapshot,
  reconcileCatalogAlbumDeletedMarks,
  revalidateCatalogLibrary,
  resolveCatalogCacheUserId,
  type CatalogLibraryData,
} from '@/lib/catalogLibraryCache';
import { CatalogLibraryRefreshingHint } from '@/components/CatalogLibraryRefreshingHint';

const AlbumLotteryModal = dynamic(
  () => import('./AlbumLotteryModal').then((m) => ({ default: m.AlbumLotteryModal })),
  { ssr: false },
);
const MusicTasteModal = dynamic(
  () => import('./MusicTasteModal').then((m) => ({ default: m.MusicTasteModal })),
  { ssr: false },
);

export function AlbumsLibraryContent({
  physicalOwnedOnly = false,
  catalogScope = 'popular',
}: {
  physicalOwnedOnly?: boolean;
  catalogScope?: CatalogScope;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAuthenticated = useAuthState();
  const { patchCurrentMeta } = useAlbumPlayer();
  const { isSaving, isDeleting, albumIntroLoading, saveAlbum, deleteAlbum, refreshAlbumIntro } =
    useAlbumMutations({ isAuthenticated });
  const [libraryViewMode, setLibraryViewMode] = useState<LibraryViewMode>('list');
  const [library, setLibrary] = useState<Album[]>([]);
  const [artistNameAltByName, setArtistNameAltByName] = useState<Record<string, string | null>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mountedRef = useRef(true);
  const fetchRequestIdRef = useRef(0);
  const isClassicScope = !physicalOwnedOnly && catalogScope === 'classic';
  const albumsBasePath = physicalOwnedOnly ? '/insights' : catalogAlbumsPath(catalogScope);
  const showScoreFilter = isAuthenticated === true && !physicalOwnedOnly && !isClassicScope;
  const scopedLibrary = useMemo(() => {
    if (physicalOwnedOnly) return library;
    return filterAlbumsByScope(library, catalogScope);
  }, [library, physicalOwnedOnly, catalogScope]);
  const {
    listSearchQuery,
    setListSearchQuery,
    listYearFilter,
    setListYearFilter,
    listLibraryTag,
    setListLibraryTag,
    listAllTimeTiers,
    setListAllTimeTiers,
    listGenreFilter,
    setListGenreFilter,
    listInstrumentFilter,
    setListInstrumentFilter,
    listFormFilter,
    setListFormFilter,
    listCountryFilter,
    setListCountryFilter,
    listTagFilter,
    setListTagFilter,
    listMediaFilter,
    setListMediaFilter,
    listScoreFilter,
    setListScoreFilter,
    scoreFilterPending,
    listSortOrder,
    setListSortOrder,
    listCurrentPage,
    setListCurrentPage,
    dynamicYearOptions,
    tagFilterOptions,
    yearLotteryPool,
    paginatedLibrary,
    totalFilteredCount,
    listTotalPages,
  } = useAlbumFilters(scopedLibrary, artistNameAltByName, {
    disableYearGrouping: physicalOwnedOnly,
    enableLibraryTags: !physicalOwnedOnly && !isClassicScope,
    enableTagFilter: !physicalOwnedOnly && !isClassicScope,
    defaultYearToAllPeriod: isClassicScope,
    enableScoreFilter: showScoreFilter,
    scoreSourceLibrary: library,
  });

  const [selectedItem, setSelectedItem] = useState<SelectedAlbum | null>(null);
  const [formData, setFormData] = useState<AlbumFormData>(emptyAlbumFormData);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [viewingItem, setViewingItem] = useState<Album | null>(null);
  const [viewingHeadfi, setViewingHeadfi] = useState<Headfi | null>(null);
  const [aiRecommendedHeadphones, setAiRecommendedHeadphones] = useState<
    { id: number; brand: string; model: string; image_url?: string | null }[]
  >([]);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const [randomLotteryOpen, setRandomLotteryOpen] = useState(false);
  const [tasteModalOpen, setTasteModalOpen] = useState(false);
  const [tasteResult, setTasteResult] = useState<TasteResult | null>(null);
  const [tasteLoading, setTasteLoading] = useState(false);

  const applyCatalogSnapshot = useCallback(
    (albums: Album[], artistsMeta: { artist_name: string; name_alt?: string | null }[]) => {
      setLibrary(albums);
      setArtistNameAltByName(buildArtistNameAltMap(artistsMeta));
    },
    [],
  );

  const applyFetchedCatalog = useCallback(
    (data: CatalogLibraryData) => {
      reconcileCatalogAlbumDeletedMarks(data);
      const filtered = filterDeletedAlbumsFromCatalog(data);
      applyCatalogSnapshot(filtered.albums, filtered.artistsMeta);
    },
    [applyCatalogSnapshot],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchLibrary = useCallback(
    async (silent = false) => {
      const requestId = ++fetchRequestIdRef.current;
      const isCurrent = () => mountedRef.current && requestId === fetchRequestIdRef.current;
      const clearFetchFlags = () => {
        if (!isCurrent()) return;
        setIsLoading(false);
        setIsRefreshing(false);
      };

      if (physicalOwnedOnly) {
        if (!silent && isCurrent()) setIsLoading(true);
        try {
          const client = createClient();
          const [albumRes, artistsRes] = await Promise.all([
            fetchAllRows<Album>(({ countExact }) =>
              client
                .from('album')
                .select('*', selectCountOptions(countExact))
                .or('owns_cd.eq.true,owns_lp.eq.true,owns_cassette.eq.true')
                .order('release_date', { ascending: false }),
            ),
            fetchAllRows<{ artist_name: string; name_alt: string | null }>(({ countExact }) =>
              client
                .from('artists')
                .select('artist_name, name_alt', selectCountOptions(countExact)),
            ),
          ]);
          if (!isCurrent()) return;
          setLibrary(albumRes.data);
          if (artistsRes.error) {
            setArtistNameAltByName({});
          } else {
            setArtistNameAltByName(buildArtistNameAltMap(artistsRes.data));
          }
        } finally {
          clearFetchFlags();
        }
        return;
      }

      const userId = await resolveCatalogCacheUserId();
      if (!isCurrent()) return;

      const freshCached = getFreshCatalogLibraryCache(userId);
      if (freshCached) {
        applyCatalogSnapshot(freshCached.albums, freshCached.artistsMeta);
        setIsLoading(false);
        try {
          const fresh = await revalidateCatalogLibrary(userId);
          if (!isCurrent()) return;
          applyFetchedCatalog(fresh);
        } catch {
          /* keep cached */
        } finally {
          clearFetchFlags();
        }
        return;
      }

      const staleCached = getStaleCatalogLibrarySnapshot(userId);
      if (staleCached) {
        applyCatalogSnapshot(staleCached.albums, staleCached.artistsMeta);
        setIsLoading(false);
        setIsRefreshing(true);
        try {
          const fresh = await ensureCatalogLibrary({ userId, force: true });
          if (!isCurrent()) return;
          applyFetchedCatalog(fresh);
        } catch {
          if (!isCurrent()) return;
          toast.error('앨범 목록을 불러오지 못했습니다.');
        } finally {
          clearFetchFlags();
        }
        return;
      }

      if (!silent) setIsLoading(true);
      try {
        const fresh = await ensureCatalogLibrary({ userId, force: true });
        if (!isCurrent()) return;
        applyFetchedCatalog(fresh);
      } catch {
        if (!isCurrent()) return;
        toast.error('앨범 목록을 불러오지 못했습니다.');
        setLibrary([]);
        setArtistNameAltByName({});
      } finally {
        clearFetchFlags();
      }
    },
    [applyCatalogSnapshot, applyFetchedCatalog, physicalOwnedOnly],
  );

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  useEffect(() => {
    if (isClassicScope) {
      setLibraryViewMode('list');
      return;
    }
    const m = searchParams.get('mood');
    const g = searchParams.get('genre');
    if (!physicalOwnedOnly && m?.trim()) setLibraryViewMode('moodboard');
    else if (g?.trim()) setLibraryViewMode('genreboard');
  }, [searchParams, physicalOwnedOnly, isClassicScope]);

  useEffect(() => {
    const panel = searchParams.get('panel');
    if (panel === 'random') setRandomLotteryOpen(true);
  }, [searchParams]);

  useEffect(() => {
    const preload = () => {
      void import('./AlbumLotteryModal');
      void import('./MusicTasteModal');
    };
    if (typeof requestIdleCallback !== 'undefined') {
      const id = requestIdleCallback(preload);
      return () => cancelIdleCallback(id);
    }
    const t = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    setViewingItem((prev) => {
      if (!prev) return prev;
      const fresh = library.find((a) => a.id === prev.id);
      if (fresh) return { ...prev, ...fresh };
      return physicalOwnedOnly ? null : prev;
    });
  }, [library, physicalOwnedOnly]);

  useEffect(() => {
    if (!viewingItem?.id) {
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingItem.audio_tags ?? []);
  }, [viewingItem?.id, viewingItem?.audio_tags]);

  useEffect(() => {
    if (!viewingItem?.id) {
      setAiRecommendedHeadphones([]);
      return;
    }
    const ids = viewingItem.ai_recommended_headphone_ids ?? [];
    if (ids.length === 0) {
      setAiRecommendedHeadphones([]);
      return;
    }
    const client = createClient();
    client
      .from('headfi')
      .select('id, brand, model, image_url')
      .in('id', ids)
      .then(({ data }) => {
        const ordered = ids
          .map((id) => (data || []).find((h) => h.id === id))
          .filter(
            (h): h is { id: number; brand: string; model: string; image_url: string | null } => !!h,
          )
          .map((h) => ({
            id: h.id,
            brand: h.brand || '',
            model: h.model || '',
            image_url: h.image_url ?? null,
          }));
        setAiRecommendedHeadphones(ordered);
      });
  }, [viewingItem?.id, viewingItem?.ai_recommended_headphone_ids]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const client = createClient();
    client
      .from('headfi')
      .select('id,brand,model')
      .in('category', ['헤드폰', '이어폰'])
      .eq('status2', '보유중')
      .order('brand')
      .order('model')
      .then(({ data }) => {
        setHeadfiOwnedHeadphones(
          (data || []).map((r) => ({
            id: r.id,
            brand: r.brand || '',
            model: r.model || '',
          })),
        );
      });
  }, [isAuthenticated]);

  const classicFormDefaults = isClassicScope ? { genre1: 'Classic' } : {};

  const handleRegisterClick = () => {
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    setSelectedItem({ isManual: true });
    setFormData({ ...emptyAlbumFormData, ...classicFormDefaults });
  };

  const openAlbumDetail = (item: Album) => {
    setViewingItem(item);
  };

  const openHeadfiById = useCallback(async (id: number) => {
    const { data, error } = await createClient().from('headfi').select('*').eq('id', id).maybeSingle();
    if (error || !data) {
      toast.error('기기 정보를 불러오지 못했습니다.');
      return;
    }
    setViewingHeadfi(data as Headfi);
  }, []);

  const openAlbumById = useCallback(
    async (albumId: number) => {
      const cached = library.find((a) => a.id === albumId);
      if (cached) {
        openAlbumDetail(cached);
        return;
      }
      const { data, error } = await createClient().from('album').select('*').eq('id', albumId).maybeSingle();
      if (error || !data) {
        toast.error('앨범 정보를 불러오지 못했습니다.');
        return;
      }
      openAlbumDetail(data as Album);
    },
    [library],
  );

  const albumParam = searchParams.get('album') ?? searchParams.get('view');
  const handledAlbumParamRef = useRef<string | null>(null);

  useEffect(() => {
    if (!albumParam) {
      handledAlbumParamRef.current = null;
      return;
    }
    if (isLoading || handledAlbumParamRef.current === albumParam) return;
    handledAlbumParamRef.current = albumParam;
    const albumId = parseInt(albumParam, 10);
    if (!Number.isFinite(albumId)) return;
    void openAlbumById(albumId);
  }, [albumParam, isLoading, openAlbumById]);

  const replaceQuery = (sp: URLSearchParams) => {
    if (window.location.pathname !== albumsBasePath) return;
    const q = sp.toString();
    window.history.replaceState(null, '', q ? `${albumsBasePath}?${q}` : albumsBasePath);
  };

  const clearAlbumQuery = () => {
    const sp = new URLSearchParams(window.location.search);
    if (!sp.has('album') && !sp.has('view')) return;
    sp.delete('album');
    sp.delete('view');
    replaceQuery(sp);
  };

  const closeAlbumDetail = () => {
    setViewingItem(null);
    clearAlbumQuery();
    void fetchLibrary(true);
  };

  const navigateToMood = (moodName: string) => {
    setViewingItem(null);
    if (isClassicScope) {
      clearAlbumQuery();
      return;
    }
    if (physicalOwnedOnly) {
      clearAlbumQuery();
      router.push(`/albums?${new URLSearchParams({ mood: moodName }).toString()}`);
      return;
    }
    const sp = new URLSearchParams(searchParams.toString());
    sp.delete('album');
    sp.delete('view');
    sp.delete('genre');
    sp.set('mood', moodName);
    router.replace(`${albumsBasePath}?${sp.toString()}`);
    setLibraryViewMode('moodboard');
  };

  const handleLibraryViewModeChange = (mode: LibraryViewMode) => {
    if ((physicalOwnedOnly || isClassicScope) && mode === 'moodboard') return;
    setLibraryViewMode(mode);
    const sp = new URLSearchParams(searchParams.toString());
    if (mode !== 'genreboard') sp.delete('genre');
    if (mode !== 'moodboard') sp.delete('mood');
    if (sp.toString() !== searchParams.toString()) replaceQuery(sp);
  };

  const handleRefreshAlbumIntro = async () => {
    if (!viewingItem) return;
    await refreshAlbumIntro({
      album: viewingItem,
      assignMood: true,
      onUpdated: (updated, tags) => {
        setViewingItem(updated);
        setLibrary((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setAudioTags(tags);
      },
      onMoodAssigned: (albumId, moodName) => {
        setViewingItem((prev) => (prev?.id === albumId ? { ...prev, mood_name: moodName } : prev));
        setLibrary((prev) =>
          prev.map((a) => (a.id === albumId ? { ...a, mood_name: moodName } : a)),
        );
      },
    });
  };

  const handleEditClick = () => {
    if (!viewingItem) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    const item = viewingItem;
    setViewingItem(null);
    clearAlbumQuery();
    setSelectedItem(item);
    setFormData(albumToFormData(item));
  };

  const handleSave = async () => {
    if (!selectedItem) return;
    const updateId =
      'id' in selectedItem && typeof selectedItem.id === 'number' ? selectedItem.id : null;
    const result = await saveAlbum({
      formItem: selectedItem,
      formData,
      createSuccessMessage: '앨범이 라이브러리에 등록되었습니다.',
    });
    if (result.status === 'skipped' || result.status === 'error') return;

    setSelectedItem(null);
    await fetchLibrary(true);

    if (result.status === 'updated' && updateId != null && result.album) {
      const next = result.album;
      setLibrary((prev) => prev.map((a) => (a.id === updateId ? next : a)));
      setViewingItem((prev) => (prev?.id === updateId ? next : prev));
      patchCurrentMeta(next.id, {
        albumName: next.album_name,
        artist: next.artist ?? '',
        coverImageUrl: next.cover_image_url,
        playlistId: next.youtube_playlist_id ?? '',
        country: next.country,
      });
    }
  };

  const handleDeleteFromForm = async () => {
    if (!selectedItem || !('id' in selectedItem) || typeof selectedItem.id !== 'number') return;
    const deleted = await deleteAlbum({ albumId: selectedItem.id });
    if (!deleted) return;
    setSelectedItem(null);
    setViewingItem(null);
    clearAlbumQuery();
    await fetchLibrary(true);
  };

  const handleAnalyzeTaste = async () => {
    if (library.length === 0) {
      toast.error('등록된 앨범이 없어 취향 분석을 할 수 없습니다.');
      return;
    }
    setTasteModalOpen(true);
    setTasteLoading(true);
    setTasteResult(null);
    try {
      const res = await fetch('/api/analyze-music-taste');
      let data: TasteResult & { error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        throw new Error('parse');
      }
      if (!res.ok) {
        if (res.status === 404) {
          toast.error('등록된 앨범이 없어 취향 분석을 할 수 없습니다.');
        } else {
          toast.error('취향 분석에 실패했습니다.');
        }
        setTasteResult(null);
        return;
      }
      setTasteResult(data);
    } catch {
      toast.error('취향 분석에 실패했습니다.');
      setTasteResult(null);
    } finally {
      setTasteLoading(false);
    }
  };

  useEffect(() => {
    const panel = searchParams.get('panel');
    if (panel === 'taste') void handleAnalyzeTaste();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ?panel=taste URL 진입 시에만 1회 실행
  }, [searchParams]);

  const handleDeleteFromModal = async () => {
    if (!viewingItem) return;
    const deleted = await deleteAlbum({ albumId: viewingItem.id });
    if (!deleted) return;
    setViewingItem(null);
    clearAlbumQuery();
    await fetchLibrary(true);
  };

  return (
    <div
      className={physicalOwnedOnly ? 'relative' : 'relative min-h-screen max-w-6xl mx-auto px-4 sm:px-6 py-8'}
      style={{ color: 'var(--foreground)' }}
    >
      {!physicalOwnedOnly ? (
        <AlbumPageHeader
          title="Albums"
          tabs={<CatalogTabBar scope={catalogScope} />}
          statusSlot={<CatalogLibraryRefreshingHint visible={isRefreshing} />}
          showAlbumNav
          isAuthenticated={isAuthenticated}
          showRegister
          onRandomClick={() => setRandomLotteryOpen(true)}
          onRegisterClick={handleRegisterClick}
          registerAriaLabel="새 앨범 등록"
        />
      ) : null}

      {selectedItem && (
        <AlbumForm
          selectedItem={selectedItem}
          formData={formData}
          setFormData={setFormData}
          headfiOwnedHeadphones={headfiOwnedHeadphones}
          onClose={() => setSelectedItem(null)}
          onSave={handleSave}
          onDelete={'id' in selectedItem && typeof selectedItem.id === 'number' ? handleDeleteFromForm : undefined}
          isSaving={isSaving}
          isDeleting={isDeleting}
          artistDefaultsLibrary={library}
          mode={
            'id' in selectedItem && typeof selectedItem.id === 'number'
              ? albumFormModeFromGenre1(formData.genre1)
              : isClassicScope
                ? 'classic'
                : 'pop'
          }
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div
            className="w-8 h-8 border-2 rounded-full animate-spin"
            style={{
              borderColor: 'var(--border)',
              borderTopColor: 'var(--foreground)',
            }}
          />
        </div>
      ) : (
        <div className={`${isAuthenticated && !physicalOwnedOnly ? 'mt-5 pt-5 border-t' : ''}`} style={{ borderColor: 'var(--border)' }}>
          {!physicalOwnedOnly && !isClassicScope && libraryViewMode === 'moodboard' ? (
            <AlbumMoodboard
              library={scopedLibrary}
              onAlbumClick={openAlbumDetail}
              viewMode={libraryViewMode}
              onViewModeChange={handleLibraryViewModeChange}
              isAuthenticated={isAuthenticated === true}
            />
          ) : !isClassicScope && libraryViewMode === 'genreboard' ? (
            <AlbumGenreboard
              library={scopedLibrary}
              onAlbumClick={openAlbumDetail}
              viewMode={libraryViewMode}
              onViewModeChange={handleLibraryViewModeChange}
              hiddenModes={physicalOwnedOnly ? ['moodboard'] : undefined}
              basePath={albumsBasePath}
              iconsLeading={physicalOwnedOnly}
            />
          ) : scopedLibrary.length === 0 ? (
            <div className="empty-state-apple text-center py-12">
              <p>
                {physicalOwnedOnly
                  ? 'CD·LP·카세트로 표시된 앨범이 없습니다.'
                  : '등록된 앨범이 없습니다.'}
              </p>
            </div>
          ) : (
            <AlbumList
              variant={physicalOwnedOnly ? 'recordshelf' : 'albums'}
              yearOptions={dynamicYearOptions}
              lotteryPool={yearLotteryPool}
              paginatedLibrary={paginatedLibrary}
              listSearchQuery={listSearchQuery}
              setListSearchQuery={setListSearchQuery}
              listYearFilter={listYearFilter}
              setListYearFilter={setListYearFilter}
              defaultYearFilter={isClassicScope ? ALL_PERIOD_YEAR_FILTER : undefined}
              listLibraryTag={physicalOwnedOnly || isClassicScope ? undefined : listLibraryTag}
              setListLibraryTag={physicalOwnedOnly || isClassicScope ? undefined : setListLibraryTag}
              listAllTimeTiers={physicalOwnedOnly || isClassicScope ? undefined : listAllTimeTiers}
              setListAllTimeTiers={physicalOwnedOnly || isClassicScope ? undefined : setListAllTimeTiers}
              hideClassicGenreOption={!physicalOwnedOnly && catalogScope === 'popular'}
              classicCardTags={isClassicScope}
              listGenreFilter={listGenreFilter}
              setListGenreFilter={setListGenreFilter}
              listInstrumentFilter={listInstrumentFilter}
              setListInstrumentFilter={setListInstrumentFilter}
              listFormFilter={listFormFilter}
              setListFormFilter={setListFormFilter}
              listCountryFilter={listCountryFilter}
              setListCountryFilter={setListCountryFilter}
              listTagFilter={listTagFilter}
              setListTagFilter={setListTagFilter}
              tagFilterOptions={tagFilterOptions}
              enableTagFilter={!physicalOwnedOnly && !isClassicScope}
              countryFilterSource={scopedLibrary}
              listMediaFilter={listMediaFilter}
              setListMediaFilter={setListMediaFilter}
              listScoreFilter={showScoreFilter ? listScoreFilter : undefined}
              setListScoreFilter={showScoreFilter ? setListScoreFilter : undefined}
              scoreFilterPending={scoreFilterPending}
              listSortOrder={listSortOrder}
              setListSortOrder={setListSortOrder}
              listCurrentPage={listCurrentPage}
              setListCurrentPage={setListCurrentPage}
              totalFilteredCount={totalFilteredCount}
              listTotalPages={listTotalPages}
              onItemClick={openAlbumDetail}
              onGenreLabelClick={(genre) => {
                setListGenreFilter(genre);
                setListFormFilter('전체');
                setListCurrentPage(1);
              }}
              onSubGenreLabelClick={(subGenre) => {
                setListSearchQuery(subGenre);
                setListCurrentPage(1);
              }}
              libraryViewMode={libraryViewMode}
              onLibraryViewModeChange={isClassicScope ? undefined : handleLibraryViewModeChange}
            />
          )}
        </div>
      )}

      {tasteModalOpen ? (
        <MusicTasteModal
          result={tasteResult}
          isLoading={tasteLoading}
          onClose={() => setTasteModalOpen(false)}
        />
      ) : null}

      {randomLotteryOpen ? (
        <AlbumLotteryModal
          open={randomLotteryOpen}
          mode="catalog"
          catalogScope={physicalOwnedOnly ? undefined : catalogScope}
          onClose={() => setRandomLotteryOpen(false)}
          onAlbumClick={(album) => {
            openAlbumDetail(album);
          }}
        />
      ) : null}

      {viewingItem && (
        <AlbumDetailModal
          viewingItem={viewingItem}
          aiRecommendedHeadphones={aiRecommendedHeadphones}
          albumIntro={(viewingItem.album_intro ?? '').trim()}
          audioTags={audioTags}
          albumIntroLoading={albumIntroLoading}
          onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
          onClose={closeAlbumDetail}
          onEdit={handleEditClick}
          onDelete={handleDeleteFromModal}
          isAuthenticated={isAuthenticated}
          isDeleting={isDeleting}
          onNavigateToMood={navigateToMood}
          onAlbumPatch={(updated) => {
            setViewingItem(updated);
            setLibrary((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            patchCurrentMeta(updated.id, {
              albumName: updated.album_name,
              artist: updated.artist ?? '',
              coverImageUrl: updated.cover_image_url,
              playlistId: updated.youtube_playlist_id ?? '',
              country: updated.country,
            });
          }}
          onHeadfiClick={(id) => void openHeadfiById(id)}
        />
      )}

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
