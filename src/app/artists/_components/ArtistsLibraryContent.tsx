'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Mic2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import { useLyricsPlayer } from '@/contexts/LyricsPlayerContext';
import { AlbumDetailModal } from '@/app/albums/_components/AlbumDetailModal';
import { AlbumForm } from '@/app/albums/_components/AlbumForm';
import { deleteAlbumFromDB, saveAlbumToDB, updateAlbumInDB } from '@/app/albums/actions';
import type { Album, AlbumFormData, SelectedAlbum } from '@/app/albums/types';
import { albumFormModeFromGenre1, albumToFormData } from '@/app/albums/utils';
import { useArtistFilters } from '../_hooks/useArtistFilters';
import { ensureArtistRecord } from '../lib/ensureArtistRecord';
import { updateArtistNames, applyAlbumNameRetarget } from '../lib/updateArtistNames';
import {
  applyAlbumProfileFieldsRetarget,
  updateArtistProfileFields,
  type ArtistProfileFieldsPatch,
} from '../lib/updateArtistProfileFields';
import {
  applyArtistNameAltMap,
  buildArtistSummaries,
  buildComposerSummaries,
  buildArtistNameAltMap,
  buildListenHistoryIndex,
  findArtistWikiUrl,
  findComposerWikiUrl,
  getArtistStats,
  getPrimaryGenre1,
  getPopularAlbumId,
  getRelatedArtists,
  isSameArtistName,
  normalizeArtistNameAlt,
} from '../utils';
import type { ArtistLibraryRole, ArtistRecord, ArtistSummary, ListenHistoryEntry } from '../types';
import { ArtistDetailPanel } from './ArtistDetailPanel';
import type { ArtistSaveOptions } from './ArtistInfoEditModal';
import type { ArtistLinksPatch } from './ArtistExternalLinksSection';
import { ArtistListSidebar } from './ArtistListSidebar';
import { ArtistLotteryModal } from './ArtistLotteryModal';
import { ArtistTopControlBar } from './ArtistTopControlBar';
import { CatalogTabBar } from '@/components/CatalogTabBar';
import {
  catalogArtistsPath,
  filterAlbumsByScope,
  type CatalogScope,
} from '@/lib/catalogScope';
import {
  ensureCatalogLibrary,
  filterDeletedAlbumsFromCatalog,
  getFreshCatalogLibraryCache,
  getStaleCatalogLibrarySnapshot,
  invalidateCatalogLibraryCache,
  markCatalogAlbumDeleted,
  reconcileCatalogAlbumDeletedMarks,
  revalidateCatalogLibrary,
  resolveCatalogCacheUserId,
  type CatalogLibraryData,
} from '@/lib/catalogLibraryCache';
import { CatalogLibraryRefreshingHint } from '@/components/CatalogLibraryRefreshingHint';
import { createAlbumCoverUploadHandler } from '@/app/albums/albumCoverUpload';

const LG_UP_MQ = '(min-width: 1024px)';

function isLgUpViewport() {
  return typeof window !== 'undefined' && window.matchMedia(LG_UP_MQ).matches;
}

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

function albumFormDataFromArtist(
  artist: ArtistSummary,
  role: ArtistLibraryRole = 'artist',
): AlbumFormData {
  if (role === 'composer') {
    const wiki = findComposerWikiUrl(artist.albums, artist.name) ?? '';
    return {
      ...initialAlbumFormData,
      composer: artist.name,
      genre1: 'Classic',
      composer_country: artist.country ?? '',
      composer_era: artist.era ?? '',
      composer_wiki_url: wiki,
      composers: [
        {
          name: artist.name,
          country: artist.country ?? '',
          era: artist.era ?? '',
          wiki_url: wiki,
        },
      ],
      wiki_url: findArtistWikiUrl(artist.albums) ?? '',
    };
  }
  return {
    ...initialAlbumFormData,
    artist: artist.name,
    artist_type: artist.artistType ?? '',
    country: artist.country ?? '',
    genre1: getPrimaryGenre1(artist) ?? '',
    wiki_url: findArtistWikiUrl(artist.albums, artist.name) ?? '',
  };
}

export function ArtistsLibraryContent({
  catalogScope = 'popular',
}: {
  catalogScope?: CatalogScope;
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const artistQuery = searchParams.get('artist')?.trim() || null;
  const roleFromUrl: ArtistLibraryRole =
    searchParams.get('role') === 'composer' ? 'composer' : 'artist';
  const role: ArtistLibraryRole = catalogScope === 'popular' ? 'artist' : roleFromUrl;
  const isAuthenticated = useAuthState();
  const { closeIfPlayingAlbum, current: playingAlbum } = useAlbumPlayer();
  const { playingTrack } = useLyricsPlayer();
  const listShellRef = useRef<HTMLDivElement>(null);
  const [listShellHeightPx, setListShellHeightPx] = useState<number | null>(null);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [listenHistoryIndex, setListenHistoryIndex] = useState<Map<number, ListenHistoryEntry>>(
    () => new Map(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mountedRef = useRef(true);
  const fetchRequestIdRef = useRef(0);
  const [artistRecord, setArtistRecord] = useState<ArtistRecord | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [linksSaving, setLinksSaving] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [nameSaving, setNameSaving] = useState(false);
  const [profileFieldsSaving, setProfileFieldsSaving] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => (typeof window !== 'undefined' ? !window.matchMedia(LG_UP_MQ).matches : false),
  );
  const [viewingAlbum, setViewingAlbum] = useState<Album | null>(null);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const [albumIntroLoading, setAlbumIntroLoading] = useState(false);
  const [artistProfileUrls, setArtistProfileUrls] = useState<Record<string, string | null>>({});
  const [artistNameAltByName, setArtistNameAltByName] = useState<Record<string, string | null>>({});
  const [albumFormItem, setAlbumFormItem] = useState<SelectedAlbum | null>(null);
  const [albumFormData, setAlbumFormData] = useState<AlbumFormData>(initialAlbumFormData);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [artistLotteryOpen, setArtistLotteryOpen] = useState(false);
  const [favoriteArtistNames, setFavoriteArtistNames] = useState<Set<string>>(() => new Set());
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const lastRoleRef = useRef(role);
  const pushedOverlayRef = useRef(false);
  const overlayScrollRef = useRef<HTMLDivElement>(null);
  const prevOverlayArtistRef = useRef<string | null>(null);

  const buildLibraryPath = useCallback(
    (nextRole: ArtistLibraryRole, name?: string | null) => {
      const params = new URLSearchParams();
      if (catalogScope === 'classic') {
        if (nextRole === 'composer') params.set('role', 'composer');
      } else {
        params.set('role', nextRole);
      }
      if (name) params.set('artist', name);
      const base = catalogArtistsPath(catalogScope);
      const query = params.toString();
      return query ? `${base}?${query}` : base;
    },
    [catalogScope],
  );

  const replaceLibraryUrl = useCallback(
    (nextRole: ArtistLibraryRole, name?: string | null) => {
      router.replace(buildLibraryPath(nextRole, name));
    },
    [buildLibraryPath, router],
  );

  const pushLibraryUrl = useCallback(
    (nextRole: ArtistLibraryRole, name: string) => {
      router.push(buildLibraryPath(nextRole, name));
    },
    [buildLibraryPath, router],
  );

  const mobileOverlayOpen = Boolean(artistQuery) && isMobileViewport;
  useLockBodyScroll(mobileOverlayOpen);

  const scopedAlbums = useMemo(
    () => filterAlbumsByScope(albums, catalogScope),
    [albums, catalogScope],
  );

  const summaries = useMemo(
    () =>
      applyArtistNameAltMap(
        role === 'composer'
          ? buildComposerSummaries(scopedAlbums)
          : buildArtistSummaries(
              scopedAlbums,
              catalogScope === 'classic' ? { includeCoArtists: true } : undefined,
            ),
        artistNameAltByName,
      ),
    [scopedAlbums, artistNameAltByName, catalogScope, role],
  );
  const artistLotteryPool = useMemo(
    () =>
      summaries.map((artist) => {
        const stats = getArtistStats(artist, listenHistoryIndex);
        return {
          name: artist.name,
          profileImageUrl: artistProfileUrls[artist.name] ?? null,
          country: artist.country,
          artistType: artist.artistType,
          genre1: getPrimaryGenre1(artist),
          albumCount: stats.totalAlbums,
          totalListenCount: stats.totalListenCount,
        };
      }),
    [summaries, artistProfileUrls, listenHistoryIndex],
  );
  const {
    searchQuery,
    setSearchQuery,
    countryFilter,
    setCountryFilter,
    eraFilter,
    setEraFilter,
    eraOptions,
    typeFilter,
    setTypeFilter,
    genreFilter,
    setGenreFilter,
    genre2Filter,
    setGenre2Filter,
    genre2Tags,
    handleGenre2TagSelect,
    tagFilter,
    setTagFilter,
    tagFilterOptions,
    instrumentFilter,
    setInstrumentFilter,
    resetFilters,
    sortOption,
    setSortOption,
    countryOptions,
    typeOptions,
    genreOptions,
    filteredArtists: baseFilteredArtists,
  } = useArtistFilters(summaries);

  const filteredArtists = useMemo(
    () =>
      role !== 'composer' && favoriteOnly
        ? baseFilteredArtists.filter((artist) => favoriteArtistNames.has(artist.name))
        : baseFilteredArtists,
    [baseFilteredArtists, favoriteArtistNames, favoriteOnly, role],
  );

  const selectedName = useMemo(() => {
    if (artistQuery) {
      const exact = summaries.find((artist) => artist.name === artistQuery);
      if (exact) return exact.name;
      if (catalogScope === 'classic') {
        const normalized = summaries.find((artist) =>
          isSameArtistName(artist.name, artistQuery),
        );
        if (normalized) return normalized.name;
      }
    }
    return filteredArtists[0]?.name ?? null;
  }, [artistQuery, catalogScope, summaries, filteredArtists]);

  const selectedArtist = useMemo(() => {
    if (!selectedName) return null;
    const exact = summaries.find((artist) => artist.name === selectedName);
    if (exact) return exact;
    if (catalogScope === 'classic') {
      return (
        summaries.find((artist) => isSameArtistName(artist.name, selectedName)) ?? null
      );
    }
    return null;
  }, [catalogScope, summaries, selectedName]);

  useEffect(() => {
    if (isLoading || isRefreshing || !artistQuery) return;
    if (summaries.some((artist) => artist.name === artistQuery)) return;
    if (
      catalogScope === 'classic' &&
      summaries.some((artist) => isSameArtistName(artist.name, artistQuery))
    ) {
      return;
    }

    if (catalogScope === 'popular') {
      const classicAlbums = filterAlbumsByScope(albums, 'classic');
      const classicArtists = buildArtistSummaries(classicAlbums, { includeCoArtists: true });
      const classicArtistMatch =
        classicArtists.find((artist) => artist.name === artistQuery) ??
        classicArtists.find((artist) => isSameArtistName(artist.name, artistQuery));
      const inClassic =
        Boolean(classicArtistMatch) ||
        buildComposerSummaries(classicAlbums).some((artist) => artist.name === artistQuery);
      if (inClassic) {
        const targetName = classicArtistMatch?.name ?? artistQuery;
        router.replace(`/classic/artists?artist=${encodeURIComponent(targetName)}`);
      }
      return;
    }

    const popularAlbums = filterAlbumsByScope(albums, 'popular');
    const inPopular = buildArtistSummaries(popularAlbums).some(
      (artist) => artist.name === artistQuery,
    );
    if (inPopular) {
      router.replace(`/artists?artist=${encodeURIComponent(artistQuery)}`);
    }
  }, [albums, artistQuery, catalogScope, isLoading, isRefreshing, router, summaries]);

  const selectedArtistStats = useMemo(
    () => (selectedArtist ? getArtistStats(selectedArtist, listenHistoryIndex) : null),
    [selectedArtist, listenHistoryIndex],
  );

  const selectedPopularAlbumId = useMemo(
    () => (selectedArtist ? getPopularAlbumId(selectedArtist, listenHistoryIndex) : null),
    [selectedArtist, listenHistoryIndex],
  );

  const selectedRelatedArtists = useMemo(
    () =>
      selectedArtist
        ? getRelatedArtists(selectedArtist, summaries, artistProfileUrls)
        : [],
    [selectedArtist, summaries, artistProfileUrls],
  );

  const applyCatalogSnapshot = useCallback((data: CatalogLibraryData) => {
    setAlbums(data.albums);
    setListenHistoryIndex(buildListenHistoryIndex(data.listenHistory));
    const profiles: Record<string, string | null> = {};
    for (const row of data.artistsMeta) {
      const name = typeof row.artist_name === 'string' ? row.artist_name.trim() : '';
      if (!name) continue;
      profiles[name] =
        typeof row.profile_image_url === 'string' && row.profile_image_url.trim()
          ? row.profile_image_url.trim()
          : null;
    }
    setArtistProfileUrls(profiles);
    setArtistNameAltByName(buildArtistNameAltMap(data.artistsMeta));
  }, []);

  const applyFetchedCatalog = useCallback(
    (data: CatalogLibraryData) => {
      reconcileCatalogAlbumDeletedMarks(data);
      applyCatalogSnapshot(filterDeletedAlbumsFromCatalog(data));
    },
    [applyCatalogSnapshot],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchLibrary = useCallback(async () => {
    const requestId = ++fetchRequestIdRef.current;
    const isCurrent = () => mountedRef.current && requestId === fetchRequestIdRef.current;
    const clearFetchFlags = () => {
      if (!isCurrent()) return;
      setIsLoading(false);
      setIsRefreshing(false);
    };

    const userId = await resolveCatalogCacheUserId();
    if (!isCurrent()) return;

    const freshCached = getFreshCatalogLibraryCache(userId);
    if (freshCached) {
      applyCatalogSnapshot(freshCached);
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
      applyCatalogSnapshot(staleCached);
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

    setIsLoading(true);
    try {
      const fresh = await ensureCatalogLibrary({ userId, force: true });
      if (!isCurrent()) return;
      applyFetchedCatalog(fresh);
    } catch {
      if (!isCurrent()) return;
      toast.error('앨범 목록을 불러오지 못했습니다.');
      setAlbums([]);
      setListenHistoryIndex(new Map());
      setArtistProfileUrls({});
      setArtistNameAltByName({});
    } finally {
      clearFetchFlags();
    }
  }, [applyCatalogSnapshot, applyFetchedCatalog]);

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  const fetchFavoriteArtistNames = useCallback(async () => {
    const result = await fetchAllRows<{ artist_name: string }>(({ countExact }) =>
      createClient()
        .from('artists')
        .select('artist_name', selectCountOptions(countExact))
        .eq('is_favorite', true),
    );
    if (result.error) return;
    setFavoriteArtistNames(new Set(result.data.map((row) => row.artist_name)));
  }, []);

  useEffect(() => {
    void fetchFavoriteArtistNames();
  }, [fetchFavoriteArtistNames]);

  const handleFavoriteChange = useCallback((artistName: string, favorite: boolean) => {
    setFavoriteArtistNames((prev) => {
      if (prev.has(artistName) === favorite) return prev;
      const next = new Set(prev);
      if (favorite) next.add(artistName);
      else next.delete(artistName);
      return next;
    });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(LG_UP_MQ);
    const sync = () => setIsMobileViewport(!mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = listShellRef.current;
    if (!el) return;

    let raf = 0;
    const parseCssLength = (raw: string, rootFont: number, fallback: number) => {
      const value = raw.trim();
      if (!value) return fallback;
      if (value.endsWith('rem')) {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n * rootFont : fallback;
      }
      if (value.endsWith('px')) {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n : fallback;
      }
      const n = parseFloat(value);
      return Number.isFinite(n) ? n : fallback;
    };

    const measure = () => {
      cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        if (!window.matchMedia(LG_UP_MQ).matches) {
          setListShellHeightPx(null);
          return;
        }
        const rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const rootStyles = getComputedStyle(document.documentElement);
        const elStyles = getComputedStyle(el);
        const headerHeight = parseCssLength(
          rootStyles.getPropertyValue('--app-header-height'),
          rootFont,
          3.5 * rootFont,
        );
        const playerInset = parseCssLength(
          elStyles.getPropertyValue('--player-inset') ||
            rootStyles.getPropertyValue('--player-inset'),
          rootFont,
          0,
        );
        const top = Math.max(el.getBoundingClientRect().top, headerHeight);
        setListShellHeightPx(Math.max(120, window.innerHeight - top - playerInset));
      });
    };

    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    const mq = window.matchMedia(LG_UP_MQ);
    mq.addEventListener('change', measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      mq.removeEventListener('change', measure);
    };
  }, [playingAlbum, playingTrack, isLoading, summaries.length]);

  useEffect(() => {
    if (lastRoleRef.current === role) return;
    lastRoleRef.current = role;
    resetFilters();
    setViewingAlbum(null);
    pushedOverlayRef.current = false;
  }, [role, resetFilters]);

  useEffect(() => {
    setViewingAlbum(null);
  }, [artistQuery]);

  useEffect(() => {
    if (!artistQuery) {
      pushedOverlayRef.current = false;
      prevOverlayArtistRef.current = null;
      return;
    }
    if (prevOverlayArtistRef.current && prevOverlayArtistRef.current !== artistQuery) {
      overlayScrollRef.current?.scrollTo(0, 0);
    }
    prevOverlayArtistRef.current = artistQuery;
  }, [artistQuery]);

  useEffect(() => {
    if (!selectedName) {
      setArtistRecord(null);
      return;
    }
    let cancelled = false;
    void ensureArtistRecord(selectedName).then((record) => {
      if (!cancelled) setArtistRecord(record);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedName]);

  useEffect(() => {
    if (!viewingAlbum?.id) {
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingAlbum.audio_tags ?? []);
  }, [viewingAlbum?.id, viewingAlbum?.audio_tags]);

  useEffect(() => {
    if (isAuthenticated !== true) return;
    void createClient()
      .from('headfi')
      .select('id, brand, model')
      .in('category', ['헤드폰', '이어폰'])
      .eq('status2', '보유중')
      .order('brand')
      .order('model')
      .then(({ data }) => {
        setHeadfiOwnedHeadphones(
          (data ?? []).map((r) => ({
            id: r.id,
            brand: r.brand || '',
            model: r.model || '',
          })),
        );
      });
  }, [isAuthenticated]);

  const handleSelectArtist = (name: string) => {
    if (isLgUpViewport()) {
      replaceLibraryUrl(role, name);
      return;
    }
    if (artistQuery) {
      replaceLibraryUrl(role, name);
      return;
    }
    pushedOverlayRef.current = true;
    pushLibraryUrl(role, name);
  };

  const closeMobileOverlay = useCallback(() => {
    const wasPushed = pushedOverlayRef.current;
    pushedOverlayRef.current = false;
    if (wasPushed) {
      router.back();
      return;
    }
    replaceLibraryUrl(role, null);
  }, [replaceLibraryUrl, role, router]);

  const handleRefreshBio = async () => {
    if (!selectedName || isAuthenticated !== true) return;
    setBioLoading(true);
    try {
      const res = await fetch('/api/artist-bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistName: selectedName, role }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string; bio?: string };
      if (!res.ok) {
        toast.error(payload.error ?? '소개 생성에 실패했습니다.');
        return;
      }
      const bio = typeof payload.bio === 'string' ? payload.bio : '';
      const { data } = await createClient()
        .from('artists')
        .select('*')
        .eq('artist_name', selectedName)
        .maybeSingle();
      if (data) {
        setArtistRecord(data as ArtistRecord);
      } else if (bio) {
        setArtistRecord((prev) => (prev ? { ...prev, bio } : prev));
      }
      toast.success(role === 'composer' ? '작곡가 소개를 갱신했습니다.' : '아티스트 소개를 갱신했습니다.');
    } catch {
      toast.error('소개 생성에 실패했습니다.');
    } finally {
      setBioLoading(false);
    }
  };

  const handleSaveLinks = async (patch: ArtistLinksPatch): Promise<boolean> => {
    if (!selectedName || !artistRecord?.id || isAuthenticated !== true) return false;
    setLinksSaving(true);
    try {
      const { error } = await createClient()
        .from('artists')
        .update(patch)
        .eq('id', artistRecord.id);
      if (error) {
        toast.error(error.message || '링크 저장에 실패했습니다.');
        return false;
      }
      setArtistRecord((prev) => (prev ? { ...prev, ...patch } : prev));
      toast.success('외부 링크를 저장했습니다.');
      return true;
    } catch {
      toast.error('링크 저장에 실패했습니다.');
      return false;
    } finally {
      setLinksSaving(false);
    }
  };

  const handleSaveProfileImage = async (profileImageUrl: string | null): Promise<boolean> => {
    if (!selectedName || !artistRecord?.id || isAuthenticated !== true) return false;
    setProfileSaving(true);
    try {
      const { error } = await createClient()
        .from('artists')
        .update({ profile_image_url: profileImageUrl })
        .eq('id', artistRecord.id);
      if (error) {
        toast.error(error.message || '프로필 이미지 저장에 실패했습니다.');
        return false;
      }
      setArtistRecord((prev) => (prev ? { ...prev, profile_image_url: profileImageUrl } : prev));
      setArtistProfileUrls((prev) =>
        selectedName ? { ...prev, [selectedName]: profileImageUrl } : prev,
      );
      invalidateCatalogLibraryCache();
      toast.success('프로필 이미지를 저장했습니다.');
      return true;
    } catch {
      toast.error('프로필 이미지 저장에 실패했습니다.');
      return false;
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveNames = async (
    patch: {
      name: string;
      nameAlt: string | null;
    },
    options?: ArtistSaveOptions,
  ): Promise<boolean> => {
    if (!selectedName || !artistRecord?.id || isAuthenticated !== true) return false;
    const albumArtistName = selectedName;
    const recordArtistName = artistRecord.artist_name.trim();
    const newName = patch.name.trim();
    if (!newName) {
      toast.error('이름1을 입력해 주세요.');
      return false;
    }
    const normalizedAlt = normalizeArtistNameAlt(patch.nameAlt);
    setNameSaving(true);
    try {
      const result = await updateArtistNames(createClient(), artistRecord.id, {
        recordArtistName,
        albumArtistName,
        name: newName,
        nameAlt: normalizedAlt,
      });
      if (result.error) {
        toast.error(result.error || '이름 저장에 실패했습니다.');
        return false;
      }

      invalidateCatalogLibraryCache();
      void fetchFavoriteArtistNames();
      const nameChanged = !isSameArtistName(newName, albumArtistName);
      setAlbums((prev) =>
        prev.map((album) =>
          applyAlbumNameRetarget(album, albumArtistName, recordArtistName, newName),
        ),
      );

      if (nameChanged || result.mergedArtistId) {
        setArtistProfileUrls((prev) => {
          const next = { ...prev };
          const sourceKey = albumArtistName in next ? albumArtistName : recordArtistName;
          if (sourceKey in next) {
            next[newName] = next[sourceKey];
            if (sourceKey !== newName) delete next[sourceKey];
          }
          return next;
        });
        setArtistNameAltByName((prev) => {
          const next = { ...prev };
          for (const key of [albumArtistName, recordArtistName]) {
            if (key !== newName) delete next[key];
          }
          next[newName] = normalizedAlt;
          return next;
        });
        replaceLibraryUrl(role, newName);
      } else {
        setArtistNameAltByName((prev) => ({ ...prev, [albumArtistName]: normalizedAlt }));
      }

      if (result.mergedArtistId) {
        const { data } = await createClient()
          .from('artists')
          .select('*')
          .eq('id', result.mergedArtistId)
          .maybeSingle();
        if (data) {
          setArtistRecord(data as ArtistRecord);
        } else {
          setArtistRecord((prev) =>
            prev
              ? {
                  ...prev,
                  artist_name: newName,
                  name_alt: normalizedAlt,
                }
              : prev,
          );
        }
      } else {
        setArtistRecord((prev) =>
          prev
            ? {
                ...prev,
                artist_name: newName,
                name_alt: normalizedAlt,
              }
            : prev,
        );
      }
      if (!options?.silentSuccess) {
        toast.success('아티스트 이름을 저장했습니다.');
      }
      return true;
    } catch {
      toast.error('이름 저장에 실패했습니다.');
      return false;
    } finally {
      setNameSaving(false);
    }
  };

  const handleSaveProfileFields = async (
    patch: ArtistProfileFieldsPatch,
    options?: ArtistSaveOptions,
  ): Promise<boolean> => {
    if (!selectedName || isAuthenticated !== true) return false;
    if (Object.keys(patch).length === 0) {
      if (!options?.silentSuccess) {
        toast.success('변경된 항목이 없습니다.');
      }
      return true;
    }
    setProfileFieldsSaving(true);
    try {
      const result = await updateArtistProfileFields(createClient(), {
        role,
        name: selectedName,
        patch,
        catalogScope,
      });
      if (result.error) {
        toast.error(result.error);
        return false;
      }
      invalidateCatalogLibraryCache();
      setAlbums((prev) =>
        prev.map((album) =>
          applyAlbumProfileFieldsRetarget(album, role, selectedName, patch, catalogScope),
        ),
      );
      if (!options?.silentSuccess) {
        toast.success('부가 정보를 저장했습니다.');
      }
      return true;
    } catch {
      toast.error(
        '부가 정보 저장에 실패했습니다. 일부 앨범만 반영됐을 수 있습니다. 다시 저장하면 맞춰집니다.',
      );
      return false;
    } finally {
      setProfileFieldsSaving(false);
    }
  };

  const handleAlbumAddClick = () => {
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    if (!selectedArtist) return;
    const next = albumFormDataFromArtist(selectedArtist, role);
    setAlbumFormItem({ isManual: true });
    setAlbumFormData(
      role === 'composer' || catalogScope === 'classic'
        ? { ...next, genre1: 'Classic' }
        : next,
    );
  };

  const navigateToMood = (moodName: string) => {
    setViewingAlbum(null);
    const sp = new URLSearchParams();
    sp.set('mood', moodName);
    router.push(`/albums?${sp.toString()}`);
  };

  const handleAlbumEditClick = () => {
    if (!viewingAlbum) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    const item = viewingAlbum;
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
    if (isAuthenticated !== true) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    if (!albumFormItem) return;
    setIsSaving(true);
    try {
      const data = {
        ...albumFormData,
        matching1: albumFormData.matching1 === ' ' ? '' : albumFormData.matching1,
        matching2: albumFormData.matching2 === ' ' ? '' : albumFormData.matching2,
      };
      const updateId =
        'id' in albumFormItem && typeof albumFormItem.id === 'number' ? albumFormItem.id : null;
      if (updateId != null) {
        await updateAlbumInDB(updateId, data);
        const { data: updatedRow } = await createClient()
          .from('album')
          .select('*')
          .eq('id', updateId)
          .single();
        if (updatedRow) {
          const updated = updatedRow as Album;
          setAlbums((prev) => prev.map((a) => (a.id === updateId ? updated : a)));
          setViewingAlbum(updated);
          setAudioTags(updated.audio_tags ?? []);
        }
        invalidateCatalogLibraryCache();
        toast.success('앨범 정보가 수정되었습니다.');
      } else {
        const saved = await saveAlbumToDB(data);
        const savedId =
          saved && typeof saved === 'object' && 'id' in saved ? (saved as { id: number }).id : null;
        if (savedId != null) {
          const { data: newRow } = await createClient()
            .from('album')
            .select('*')
            .eq('id', savedId)
            .single();
          if (newRow) {
            const created = newRow as Album;
            setAlbums((prev) => {
              const next = [...prev, created];
              next.sort(
                (a, b) =>
                  new Date(b.release_date || 0).getTime() - new Date(a.release_date || 0).getTime(),
              );
              return next;
            });
          }
        }
        invalidateCatalogLibraryCache();
        toast.success('앨범이 등록되었습니다.');
      }
      setAlbumFormItem(null);
    } catch (e) {
      const message =
        e instanceof Error && e.message === 'Unauthorized'
          ? '로그인이 필요합니다.'
          : '저장 중 오류가 발생했습니다.';
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFromModal = async () => {
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    const formId =
      albumFormItem && 'id' in albumFormItem && typeof albumFormItem.id === 'number'
        ? albumFormItem.id
        : null;
    const deletedId = formId ?? viewingAlbum?.id;
    if (deletedId == null) return;
    setIsDeleting(true);
    try {
      await deleteAlbumFromDB(deletedId);
      closeIfPlayingAlbum(deletedId);
      markCatalogAlbumDeleted(deletedId);
      invalidateCatalogLibraryCache();
      toast.success('앨범이 삭제되었습니다.');
      setViewingAlbum(null);
      setAlbumFormItem((prev) =>
        prev && 'id' in prev && prev.id === deletedId ? null : prev,
      );
      setAlbums((prev) => prev.filter((a) => a.id !== deletedId));
      setListenHistoryIndex((prev) => {
        const next = new Map(prev);
        next.delete(deletedId);
        return next;
      });
    } catch (e) {
      const message =
        e instanceof Error && e.message === 'Unauthorized'
          ? '로그인이 필요합니다.'
          : '삭제 중 오류가 발생했습니다.';
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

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
      setAlbums((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setAudioTags((payload.audio_tags as string[]) ?? []);
      invalidateCatalogLibraryCache();
      toast.success('앨범 소개와 태그를 갱신했습니다.');
    } catch {
      toast.error('앨범 소개 갱신에 실패했습니다.');
    } finally {
      setAlbumIntroLoading(false);
    }
  };

  const sidebarProps = {
    artists: filteredArtists,
    selectedName,
    onSelect: handleSelectArtist,
    emptyMessage: role === 'composer' ? '표시할 작곡가가 없습니다.' : undefined,
    favoriteOnly,
    onToggleFavoriteOnly: role === 'composer' ? undefined : () => setFavoriteOnly((prev) => !prev),
  };

  const topControlBar = (
    <ArtistTopControlBar
      role={role}
      catalogScope={catalogScope}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      countryFilter={countryFilter}
      setCountryFilter={setCountryFilter}
      eraFilter={eraFilter}
      setEraFilter={setEraFilter}
      eraOptions={eraOptions}
      typeFilter={typeFilter}
      setTypeFilter={setTypeFilter}
      genreFilter={genreFilter}
      setGenreFilter={setGenreFilter}
      genre2Filter={genre2Filter}
      setGenre2Filter={setGenre2Filter}
      sortOption={sortOption}
      setSortOption={setSortOption}
      countryOptions={countryOptions}
      typeOptions={typeOptions}
      genreOptions={genreOptions}
      genre2Tags={genre2Tags}
      onGenre2TagSelect={handleGenre2TagSelect}
      tagFilter={tagFilter}
      setTagFilter={setTagFilter}
      tagFilterOptions={tagFilterOptions}
      instrumentFilter={instrumentFilter}
      setInstrumentFilter={setInstrumentFilter}
      onResetFilters={resetFilters}
    />
  );

  const detailPanel = (
    <ArtistDetailPanel
      role={role}
      catalogScope={catalogScope}
      artist={selectedArtist}
      artistRecord={artistRecord}
      artistStats={selectedArtistStats}
      popularAlbumId={selectedPopularAlbumId}
      relatedArtists={selectedRelatedArtists}
      bioLoading={bioLoading}
      linksSaving={linksSaving}
      profileSaving={profileSaving}
      nameSaving={nameSaving}
      profileFieldsSaving={profileFieldsSaving}
      isAuthenticated={isAuthenticated}
      onAlbumClick={setViewingAlbum}
      onAddAlbum={handleAlbumAddClick}
      onSelectArtist={handleSelectArtist}
      onRefreshBio={() => void handleRefreshBio()}
      onSaveLinks={handleSaveLinks}
      onSaveProfileImage={handleSaveProfileImage}
      onSaveNames={handleSaveNames}
      onSaveProfileFields={handleSaveProfileFields}
      onFavoriteChange={handleFavoriteChange}
    />
  );

  const artistRoleLabel =
    role === 'composer' ? '원작곡가' : catalogScope === 'classic' ? '연주자' : '아티스트';
  const pageTitle = role === 'composer' ? 'Composers' : 'Artists';

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:pb-0" style={{ color: 'var(--foreground)' }}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <h1 className="page-title flex shrink-0 items-center gap-2">
            <Mic2 className="size-7 shrink-0 opacity-80" strokeWidth={1.5} aria-hidden />
            {pageTitle}
          </h1>
          <CatalogTabBar scope={catalogScope} />
          <CatalogLibraryRefreshingHint visible={isRefreshing} />
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[16rem] items-center justify-center text-sm opacity-70">로딩 중...</div>
      ) : summaries.length === 0 ? (
        <p className="text-sm opacity-70">
          {role === 'composer'
            ? '작곡가가 등록된 앨범이 없습니다.'
            : `등록된 앨범이 없어 ${artistRoleLabel}를 표시할 수 없습니다.`}
        </p>
      ) : (
        <>
          {topControlBar}
          <div className="hidden gap-6 lg:grid lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
            <div>
              <div
                ref={listShellRef}
                className="sticky top-[var(--app-header-height)] min-h-0"
                style={{
                  height:
                    listShellHeightPx != null
                      ? `${listShellHeightPx}px`
                      : 'calc(100dvh - var(--app-header-height) - var(--player-inset))',
                }}
              >
                <ArtistListSidebar {...sidebarProps} />
              </div>
            </div>
            <div className="min-w-0 pb-8">{detailPanel}</div>
          </div>

          <div className="lg:hidden">
            <div className="max-h-[calc(100dvh-16rem)] min-h-[20rem]">
              <ArtistListSidebar {...sidebarProps} />
            </div>
          </div>
        </>
      )}

      {mobileOverlayOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex flex-col"
              style={{ background: 'var(--background)', color: 'var(--foreground)' }}
              role="dialog"
              aria-modal="true"
              aria-label={selectedArtist?.name ?? '아티스트 상세'}
            >
              <div
                className="flex h-14 shrink-0 items-center gap-2 border-b px-2"
                style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
              >
                <button
                  type="button"
                  onClick={closeMobileOverlay}
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                  aria-label="닫기"
                >
                  <ChevronLeft className="size-5" strokeWidth={2} />
                </button>
                <h2 className="min-w-0 flex-1 truncate pr-3 text-sm font-semibold">
                  {selectedArtist?.name ?? artistQuery}
                </h2>
              </div>
              <div ref={overlayScrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <ArtistDetailPanel
                  role={role}
                  catalogScope={catalogScope}
                  artist={selectedArtist}
                  artistRecord={artistRecord}
                  artistStats={selectedArtistStats}
                  popularAlbumId={selectedPopularAlbumId}
                  relatedArtists={selectedRelatedArtists}
                  bioLoading={bioLoading}
                  linksSaving={linksSaving}
                  profileSaving={profileSaving}
                  nameSaving={nameSaving}
                  profileFieldsSaving={profileFieldsSaving}
                  isAuthenticated={isAuthenticated}
                  onAlbumClick={setViewingAlbum}
                  onAddAlbum={handleAlbumAddClick}
                  onSelectArtist={handleSelectArtist}
                  onRefreshBio={() => void handleRefreshBio()}
                  onSaveLinks={handleSaveLinks}
                  onSaveProfileImage={handleSaveProfileImage}
                  onSaveNames={handleSaveNames}
                  onSaveProfileFields={handleSaveProfileFields}
                  onFavoriteChange={handleFavoriteChange}
                />
              </div>
            </div>,
            document.body,
          )
        : null}

      {viewingAlbum ? (
        <AlbumDetailModal
          viewingItem={viewingAlbum}
          albumIntro={(viewingAlbum.album_intro ?? '').trim()}
          audioTags={audioTags}
          albumIntroLoading={albumIntroLoading}
          onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
          onClose={() => setViewingAlbum(null)}
          onEdit={handleAlbumEditClick}
          onDelete={() => void handleDeleteFromModal()}
          isDeleting={isDeleting}
          isAuthenticated={isAuthenticated}
          onAlbumPatch={(updated) => {
            setViewingAlbum(updated);
            setAlbums((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          }}
          onNavigateToMood={navigateToMood}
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
          artistDefaultsLibrary={albums}
          mode={
            'id' in albumFormItem && typeof albumFormItem.id === 'number'
              ? albumFormModeFromGenre1(albumFormData.genre1)
              : role === 'composer' || catalogScope === 'classic'
                ? 'classic'
                : 'pop'
          }
        />
      ) : null}

      <ArtistLotteryModal
        open={artistLotteryOpen}
        onClose={() => setArtistLotteryOpen(false)}
        lotteryPool={artistLotteryPool}
        onArtistClick={handleSelectArtist}
        title={role === 'composer' ? '추천 작곡가' : '추천 아티스트'}
      />
    </div>
  );
}
