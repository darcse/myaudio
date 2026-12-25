'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { DeletingLabel, SavingLabel } from '@/components/AsyncMutationUi';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import {
  albumCountryUsageCounts,
  CountryComboSelect,
} from '@/components/CountryComboSelect';
import { ReceiverComboSelect } from '@/components/ReceiverComboSelect';
import { useAuthState } from '@/hooks/useAuthState';
import { comboHasSpeaker } from '@/lib/listenHistoryCombo';
import {
  artistTypeOptionsForCatalog,
  CLASSIC_FORM_OPTIONS,
  formatClassicFormLabel,
  CLASSIC_INSTRUMENT_OPTIONS,
  COMPOSER_ERA_OPTIONS,
  genre2OptionsForGenre1,
  genreOptions,
  isClassicFormOption,
  isClassicInstrumentOption,
  isGenre2OptionForGenre1,
} from '../constants';
import type { Album, AlbumFormData, AlbumTrack, SelectedAlbum } from '../types';
import {
  appleMusicImportStorefrontForCountry,
  parseAppleMusicAlbumInput,
  type AppleMusicImportStorefront,
} from '@/lib/appleMusic';
import { normalizeArtistNameForCompare } from '@/app/artists/utils';
import {
  ensureCatalogLibrary,
  getCatalogLibraryCache,
  isCatalogLibraryStale,
  resolveCatalogCacheUserId,
  subscribeCatalogLibraryCache,
} from '@/lib/catalogLibraryCache';
import {
  normalizeAlbumAllTimeTier,
  TASTE_SCORE_ALL_TIME_TIER_OPTIONS,
} from '@/lib/albumTasteScore';
import { parseYoutubePlaylistInput } from '@/lib/youtubePlaylist';
import {
  addAlbumTag,
  albumFormModeFromGenre1,
  collectKnownAlbumTags,
  emptyCoArtistFormEntry,
  emptyComposerFormEntry,
  getYoutubeId,
  MAX_ALBUM_COMPOSERS,
  normalizeAlbumTagKey,
  normalizeAlbumTracksFromDb,
  normalizeCoArtistNameKey,
  normalizeComposerNameKey,
  normalizeStagePlusUrl,
  primaryComposerFieldsFromEntries,
  type AlbumFormMode,
} from '../utils';
import type { AlbumCoArtistFormEntry, AlbumComposerFormEntry } from '../types';
import {
  takePendingAlbumFormTab,
  type AlbumFormTabId,
} from '../albumFormTabIntent';
import { useListenHistoryComboOptions } from '../_hooks/useListenHistoryComboOptions';
import { useAlbumCoverUpload } from '../albumCoverUpload';
import { CoArtistComboSelect } from './CoArtistComboSelect';
import { ComposerComboSelect } from './ComposerComboSelect';
import { ListenHistoryComboSelect } from './ListenHistoryComboSelect';
import { AlbumTracksSection } from './AlbumTracksSection';

const EMPTY_CATALOG_ALBUMS: Album[] = [];

function getCatalogAlbumsSnapshot(): Album[] {
  return getCatalogLibraryCache()?.albums ?? EMPTY_CATALOG_ALBUMS;
}

type ArtistDefaultsAlbum = {
  artist: string | null;
  artist_type: string | null;
  country: string | null;
};

type AppleMusicImportResponse = {
  artist?: string;
  albumName?: string;
  releaseDate?: string | null;
  coverImageUrl?: string | null;
  albumType?: string;
  appleMusicUrl?: string;
  tracks?: AlbumTrack[];
  error?: string;
};

function pickMostCommonValue(values: string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

function artistDefaultsFromLibrary(
  albums: ArtistDefaultsAlbum[],
  artistName: string,
): { artist_type: string; country: string } {
  const key = normalizeArtistNameForCompare(artistName).toLocaleLowerCase();
  if (!key) return { artist_type: '', country: '' };
  const matches = albums.filter(
    (album) => normalizeArtistNameForCompare(album.artist ?? '').toLocaleLowerCase() === key,
  );
  return {
    artist_type: pickMostCommonValue(matches.map((album) => album.artist_type ?? '')),
    country: pickMostCommonValue(matches.map((album) => album.country ?? '')),
  };
}

interface AlbumFormProps {
  selectedItem: SelectedAlbum;
  formData: AlbumFormData;
  setFormData: React.Dispatch<React.SetStateAction<AlbumFormData>>;
  headfiOwnedHeadphones: { id: number; brand: string; model: string }[];
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  isSaving?: boolean;
  isDeleting?: boolean;
  mode?: AlbumFormMode;
  artistDefaultsLibrary?: ArtistDefaultsAlbum[];
}

const inputBaseClass = 'input-apple px-3 py-2 w-full h-[42px]';
const readonlyClass = 'opacity-60 cursor-not-allowed';

type AlbumFormTabItem = {
  id: AlbumFormTabId;
  label: string;
};

function formTabButtonClass(active: boolean): string {
  return `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 pb-3 text-xs transition-colors sm:px-1 sm:text-sm ${
    active
      ? 'border-[var(--foreground)] font-semibold opacity-100'
      : 'border-transparent opacity-60 hover:opacity-90'
  }`;
}

export function AlbumForm({
  selectedItem,
  formData,
  setFormData,
  headfiOwnedHeadphones,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
  mode,
  artistDefaultsLibrary = [],
}: AlbumFormProps) {
  const isAuthenticated = useAuthState();
  const {
    selectableOptions: comboOptions,
    comboById,
    gearById,
    getComboLabel,
    loadError: comboLoadError,
  } = useListenHistoryComboOptions(isAuthenticated);
  const selectedBestMatchCombo = formData.best_match_combo_id
    ? comboById.get(formData.best_match_combo_id)
    : undefined;
  const bestMatchReceiverDisabled = selectedBestMatchCombo
    ? comboHasSpeaker(selectedBestMatchCombo, gearById)
    : false;
  const [activeTab, setActiveTab] = useState<AlbumFormTabId>('basic');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [classicFormError, setClassicFormError] = useState(false);
  const [composerDupError, setComposerDupError] = useState(false);
  const [coArtistDupError, setCoArtistDupError] = useState(false);
  const [playlistError, setPlaylistError] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [tagSuggestOpen, setTagSuggestOpen] = useState(false);
  const [appleMusicError, setAppleMusicError] = useState(false);
  const [appleMusicImportError, setAppleMusicImportError] = useState<string | null>(null);
  const [appleMusicImporting, setAppleMusicImporting] = useState(false);
  const [stagePlusError, setStagePlusError] = useState(false);
  const [initialTitleSongUrl, setInitialTitleSongUrl] = useState(() =>
    'title_song_url' in selectedItem && typeof selectedItem.title_song_url === 'string'
      ? selectedItem.title_song_url
      : formData.title_song_url,
  );
  const appleMusicUrlInputRef = useRef<HTMLInputElement>(null);
  const appleMusicImportAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!bestMatchReceiverDisabled || !formData.best_match_headphone_id) return;
    setFormData((prev) =>
      prev.best_match_headphone_id ? { ...prev, best_match_headphone_id: '' } : prev,
    );
  }, [bestMatchReceiverDisabled, formData.best_match_headphone_id, setFormData]);

  useEffect(() => {
    setActiveTab(takePendingAlbumFormTab() ?? 'basic');
    setDeleteConfirmOpen(false);
    setClassicFormError(false);
    setComposerDupError(false);
    setCoArtistDupError(false);
    setPlaylistError(false);
    setAppleMusicError(false);
    setAppleMusicImportError(null);
    setAppleMusicImporting(false);
    setStagePlusError(false);
    setTagDraft('');
    setTagSuggestOpen(false);
    setInitialTitleSongUrl(
      'title_song_url' in selectedItem && typeof selectedItem.title_song_url === 'string'
        ? selectedItem.title_song_url
        : '',
    );
  }, [selectedItem]);
  useLockBodyScroll();

  const isEdit = 'id' in selectedItem && typeof selectedItem.id === 'number';
  const formTarget = isEdit ? selectedItem.id : selectedItem;

  useEffect(
    () => () => {
      appleMusicImportAbortRef.current?.abort();
      appleMusicImportAbortRef.current = null;
    },
    [formTarget],
  );
  const handleCoverImageUpload = useAlbumCoverUpload(setFormData, formTarget);
  const resolvedMode: AlbumFormMode =
    mode ?? (isEdit ? albumFormModeFromGenre1(formData.genre1) : 'pop');
  const isClassicMode = resolvedMode === 'classic';
  const tracksTabLabel =
    formData.tracks.length > 0 ? `트랙리스트 (${formData.tracks.length})` : '트랙리스트';
  const coArtistsTabLabel =
    formData.co_artists.length > 0
      ? `협연 연주자/지휘자 (${formData.co_artists.length})`
      : '협연 연주자/지휘자';
  const formTabs = useMemo((): AlbumFormTabItem[] => {
    if (isClassicMode) {
      return [
        { id: 'basic', label: '기본 정보' },
        { id: 'coartists', label: coArtistsTabLabel },
        { id: 'composers', label: '작곡가 정보' },
        { id: 'tracks', label: tracksTabLabel },
      ];
    }
    return [
      { id: 'basic', label: '기본 정보' },
      { id: 'tracks', label: tracksTabLabel },
    ];
  }, [coArtistsTabLabel, isClassicMode, tracksTabLabel]);
  const basicTabHasError =
    classicFormError || playlistError || stagePlusError || appleMusicError;
  const coArtistsTabHasError = coArtistDupError;
  const composersTabHasError = composerDupError;
  const popGenreOptions = genreOptions.filter((genre) => genre !== 'Classic');
  const popGenre2Options = genre2OptionsForGenre1(formData.genre1);
  const isSinglePopGenre2Option = popGenre2Options?.length === 1;
  const artistTypeOptions = artistTypeOptionsForCatalog(isClassicMode ? 'classic' : 'popular');

  useEffect(() => {
    if (
      !isClassicMode &&
      (activeTab === 'composers' || activeTab === 'coartists')
    ) {
      setActiveTab('basic');
    }
  }, [activeTab, isClassicMode]);
  const catalogAlbums = useSyncExternalStore(
    subscribeCatalogLibraryCache,
    getCatalogAlbumsSnapshot,
    () => EMPTY_CATALOG_ALBUMS,
  );
  const existingTagSuggestions = useMemo(
    () => collectKnownAlbumTags(catalogAlbums),
    [catalogAlbums],
  );
  const countryUsageCounts = useMemo(() => {
    if (catalogAlbums.length > 0) return albumCountryUsageCounts(catalogAlbums);
    return albumCountryUsageCounts(artistDefaultsLibrary);
  }, [artistDefaultsLibrary, catalogAlbums]);
  const tagSuggestions = useMemo(() => {
    const draftKey = normalizeAlbumTagKey(tagDraft);
    const selected = new Set(formData.tags.map((tag) => normalizeAlbumTagKey(tag)));
    return existingTagSuggestions
      .filter((tag) => {
        const key = normalizeAlbumTagKey(tag);
        if (!key || selected.has(key)) return false;
        if (!draftKey) return true;
        return key.includes(draftKey);
      })
      .slice(0, 8);
  }, [existingTagSuggestions, formData.tags, tagDraft]);

  const commitTagDraft = (raw: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: addAlbumTag(prev.tags, raw, [...existingTagSuggestions, ...prev.tags]),
    }));
    setTagDraft('');
  };

  useEffect(() => {
    if (isEdit) return;
    appleMusicUrlInputRef.current?.focus({ preventScroll: true });
  }, [selectedItem, isEdit]);

  useEffect(() => {
    if (getCatalogLibraryCache() != null && !isCatalogLibraryStale()) return;
    let cancelled = false;
    void (async () => {
      try {
        const userId = await resolveCatalogCacheUserId();
        if (cancelled) return;
        await ensureCatalogLibrary({ userId });
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchAppleMusicImport = async (
    url: string,
    storefront: AppleMusicImportStorefront,
    signal: AbortSignal,
  ): Promise<AppleMusicImportResponse | null> => {
    const res = await fetch('/api/apple-music-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, storefront }),
      signal,
    });
    const data = (await res.json().catch(() => null)) as AppleMusicImportResponse | null;
    if (signal.aborted) return null;
    if (!res.ok || !data || data.error) {
      setAppleMusicImportError(
        data?.error?.trim() ||
          (res.status === 404
            ? '앨범 정보를 찾지 못했습니다.'
            : '앨범 정보를 가져오지 못했습니다.'),
      );
      return null;
    }
    return data;
  };

  const handleAppleMusicImport = async () => {
    if (appleMusicImporting) return;
    setAppleMusicImportError(null);
    const parsed = parseAppleMusicAlbumInput(formData.apple_music_url ?? '');
    if (parsed.status === 'empty') {
      setAppleMusicImportError('Apple Music 주소를 입력해 주세요.');
      return;
    }
    if (parsed.status === 'invalid') {
      setAppleMusicImportError('music.apple.com 앨범 주소를 입력해 주세요.');
      return;
    }
    appleMusicImportAbortRef.current?.abort();
    const controller = new AbortController();
    appleMusicImportAbortRef.current = controller;
    const { signal } = controller;
    setAppleMusicImporting(true);
    try {
      const url = formData.apple_music_url ?? '';
      const initialStorefront = appleMusicImportStorefrontForCountry(formData.country);
      const data = await fetchAppleMusicImport(url, initialStorefront, signal);
      if (!data || signal.aborted) return;

      if (isEdit) {
        setFormData((prev) => ({
          ...prev,
          release_date: data.releaseDate?.trim() || prev.release_date,
          cover_image_url: data.coverImageUrl?.trim() || prev.cover_image_url,
          apple_music_url: data.appleMusicUrl?.trim() || prev.apple_music_url,
        }));
      } else {
        const importedArtist = data.artist?.trim() ?? '';
        const existingArtist = formData.artist.trim();
        const nextArtist = existingArtist || importedArtist;
        const defaults =
          !isClassicMode && nextArtist
            ? artistDefaultsFromLibrary(artistDefaultsLibrary, nextArtist)
            : { artist_type: '', country: '' };
        const nextCountry = formData.country.trim()
          ? formData.country.trim()
          : defaults.country || '';

        let albumData = data;
        if (nextCountry === '일본' && initialStorefront !== 'jp') {
          try {
            const jpRes = await fetch('/api/apple-music-import', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url, storefront: 'jp' }),
              signal,
            });
            const jpData = (await jpRes.json().catch(() => null)) as AppleMusicImportResponse | null;
            if (jpRes.ok && jpData && !jpData.error) {
              const jpTracks = normalizeAlbumTracksFromDb(jpData.tracks);
              albumData = {
                ...data,
                albumName: jpData.albumName?.trim() || data.albumName,
                tracks: jpTracks.length > 0 ? jpTracks : data.tracks,
                releaseDate: jpData.releaseDate?.trim() || data.releaseDate,
                coverImageUrl: jpData.coverImageUrl?.trim() || data.coverImageUrl,
                appleMusicUrl: jpData.appleMusicUrl?.trim() || data.appleMusicUrl,
              };
            }
          } catch {
          }
          if (signal.aborted) return;
        }

        const importedTracks = normalizeAlbumTracksFromDb(albumData.tracks);
        setFormData((prev) => {
          const shared = {
            ...prev,
            album_name: albumData.albumName?.trim() || prev.album_name,
            release_date: albumData.releaseDate?.trim() || prev.release_date,
            cover_image_url: albumData.coverImageUrl?.trim() || prev.cover_image_url,
            apple_music_url: albumData.appleMusicUrl?.trim() || prev.apple_music_url,
            tracks:
              prev.tracks.length === 0 && importedTracks.length > 0
                ? importedTracks
                : prev.tracks,
          };
          if (isClassicMode) return shared;
          return {
            ...shared,
            artist: nextArtist,
            album_type: albumData.albumType?.trim() || prev.album_type,
            artist_type: prev.artist_type.trim()
              ? prev.artist_type
              : defaults.artist_type || prev.artist_type,
            country: prev.country.trim() ? prev.country : defaults.country || prev.country,
          };
        });
      }
      setAppleMusicError(false);
    } catch {
      if (signal.aborted) return;
      setAppleMusicImportError('앨범 정보를 가져오지 못했습니다.');
    } finally {
      if (appleMusicImportAbortRef.current === controller) {
        appleMusicImportAbortRef.current = null;
        setAppleMusicImporting(false);
      }
    }
  };

  useEffect(() => {
    if (!isClassicMode) return;
    if (formData.genre1 === 'Classic') return;
    setFormData((prev) => ({ ...prev, genre1: 'Classic' }));
  }, [formData.genre1, isClassicMode, setFormData]);

  useEffect(() => {
    if (isClassicMode) return;
    const options = genre2OptionsForGenre1(formData.genre1);
    if (!options || options.length !== 1) return;
    const only = options[0];
    if (formData.genre2.trim() === only) return;
    setFormData((prev) => {
      const nextOptions = genre2OptionsForGenre1(prev.genre1);
      if (!nextOptions || nextOptions.length !== 1) return prev;
      if (prev.genre2.trim() === nextOptions[0]) return prev;
      return { ...prev, genre2: nextOptions[0] };
    });
  }, [formData.genre1, formData.genre2, isClassicMode, setFormData]);

  const releaseDateReadOnly =
    !isEdit && !('isManual' in selectedItem)
      ? !!(selectedItem as Record<string, unknown>)?.release_date
      : false;
  const isAllTime = formData.year.includes('All Time');
  const allTimeTier = isAllTime ? normalizeAlbumAllTimeTier(formData.all_time_tier) : null;

  const renderInput = (
    label: string,
    field: keyof AlbumFormData,
    apiField?: string,
    type: string = 'text',
    hint?: string,
  ) => {
    const isReadOnly =
      apiField && !isEdit && !('isManual' in selectedItem)
        ? !!(selectedItem as Record<string, unknown>)?.[apiField]
        : false;
    if (field === 'cover_image_url') return null;
    return (
      <div className={label === '타이틀곡 URL' ? 'col-span-2' : ''}>
        <label className="block text-sm font-semibold mb-1 opacity-90">{label}</label>
        <input
          type={type}
          className={`${inputBaseClass} ${isReadOnly ? readonlyClass : ''}`}
          value={String(formData[field] ?? '')}
          onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}
          readOnly={isReadOnly}
        />
        {hint ? <p className="mt-1 text-[11px] opacity-60">{hint}</p> : null}
      </div>
    );
  };

  const appleMusicField = (
    <div className="min-w-0">
      <label className="block text-sm font-semibold mb-1 opacity-90">애플뮤직 주소</label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <input
          ref={appleMusicUrlInputRef}
          type="text"
          className={`${inputBaseClass} sm:flex-1`}
          value={formData.apple_music_url ?? ''}
          onChange={(e) => {
            setFormData({ ...formData, apple_music_url: e.target.value });
            if (appleMusicError) setAppleMusicError(false);
            if (appleMusicImportError) setAppleMusicImportError(null);
          }}
          placeholder="https://music.apple.com/kr/album/..."
          aria-invalid={appleMusicError || Boolean(appleMusicImportError)}
        />
        <button
          type="button"
          className="btn-apple btn-apple-secondary h-[42px] shrink-0 px-3 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
          onClick={() => void handleAppleMusicImport()}
          disabled={appleMusicImporting || isSaving || isDeleting}
          aria-busy={appleMusicImporting}
        >
          {appleMusicImporting
            ? '가져오는 중…'
            : isEdit
              ? '커버·발매일 가져오기'
              : '앨범 정보 가져오기'}
        </button>
      </div>
      {appleMusicError ? (
        <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
          music.apple.com 주소를 입력해 주세요.
        </p>
      ) : null}
      {appleMusicImportError ? (
        <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
          {appleMusicImportError}
        </p>
      ) : null}
    </div>
  );

  const formTree = (
    <div className="modal-overlay-apple fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="modal-panel-apple max-w-4xl w-full max-h-[90vh] overflow-y-auto p-8 relative">
        <div className="flex justify-between items-center mb-4 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="section-title text-xl">{isEdit ? '✏️ 앨범 정보 수정' : '➕ 신규 앨범 등록'}</h2>
          <button type="button" className="text-2xl font-semibold opacity-60 hover:opacity-100 transition-opacity" onClick={onClose}>
            &times;
          </button>
        </div>
        <div className="mb-6 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="-mb-px flex gap-2 overflow-x-auto scrollbar-hide sm:gap-4">
            {formTabs.map((tab) => {
              const showErrorDot =
                (tab.id === 'basic' && basicTabHasError) ||
                (tab.id === 'coartists' && coArtistsTabHasError) ||
                (tab.id === 'composers' && composersTabHasError);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={formTabButtonClass(activeTab === tab.id)}
                  aria-pressed={activeTab === tab.id}
                >
                  {tab.label}
                  {showErrorDot ? (
                    <span
                      className="inline-block size-1.5 shrink-0 rounded-full"
                      style={{ background: 'var(--danger)' }}
                      aria-hidden
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        <div className={activeTab === 'basic' ? '' : 'hidden'} aria-hidden={activeTab !== 'basic'}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {!isEdit ? <div className="col-span-2">{appleMusicField}</div> : null}
          <div className="col-span-2">
            {renderInput('앨범명', 'album_name', 'album_name')}
          </div>
          {renderInput(
            '아티스트',
            'artist',
            'artist',
            'text',
            isClassicMode ? '연주자(지휘자/솔리스트)를 입력하세요' : undefined,
          )}
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">아티스트 구분</label>
            <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.artist_type} onChange={(e) => setFormData({ ...formData, artist_type: e.target.value })}>
              <option value="">선택</option>
              {artistTypeOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
              {formData.artist_type &&
              !(artistTypeOptions as readonly string[]).includes(formData.artist_type) ? (
                <option value={formData.artist_type}>{formData.artist_type}</option>
              ) : null}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">국가</label>
            <CountryComboSelect
              value={formData.country}
              onChange={(country) => setFormData({ ...formData, country })}
              usageCounts={countryUsageCounts}
              aria-label="국가"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">앨범 타입</label>
            <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.album_type} onChange={(e) => setFormData({ ...formData, album_type: e.target.value })}>
              <option value="">선택</option>
              <option value="Album">정규 (Album)</option>
              <option value="EP">EP</option>
              <option value="Single">싱글 (Single)</option>
              <option value="Compilation">컴필레이션</option>
              <option value="베스트/스페셜">베스트/스페셜</option>
              <option value="OST">OST</option>
              <option value="Live">라이브</option>
              <option value="리메이크">리메이크</option>
              <option value="리믹스">리믹스</option>
              <option value="플레이리스트">플레이리스트</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-semibold mb-1 opacity-90">앨범 커버 (URL 또는 직접 업로드)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="이미지 URL"
                className={`${inputBaseClass} flex-1 ${'cover_image_url' in selectedItem && selectedItem.cover_image_url && !isEdit && !('isManual' in selectedItem) ? readonlyClass : ''}`}
                value={formData.cover_image_url}
                onChange={(e) => setFormData({ ...formData, cover_image_url: e.target.value })}
                readOnly={!!('cover_image_url' in selectedItem && selectedItem.cover_image_url && !isEdit && !('isManual' in selectedItem))}
              />
              {(!('cover_image_url' in selectedItem && selectedItem.cover_image_url) || isEdit || ('isManual' in selectedItem)) && (
                <input type="file" accept="image/*" onChange={(e) => void handleCoverImageUpload(e)} className="input-apple p-2 w-full sm:w-64 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:opacity-90" />
              )}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-sm font-semibold mb-1 opacity-90">발매연도</label>
            <input
              type="date"
              className={`${inputBaseClass} ${releaseDateReadOnly ? readonlyClass : ''}`}
              value={formData.release_date ?? ''}
              onChange={(e) => setFormData({ ...formData, release_date: e.target.value })}
              readOnly={releaseDateReadOnly}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-sm font-semibold mb-1 opacity-90">All time</label>
            <div
              className="flex h-[42px] w-full min-w-0 items-center gap-2 overflow-hidden rounded-xl px-3 text-sm"
              style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
            >
              <label className="inline-flex min-w-0 shrink cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="rounded border shrink-0"
                  style={{ accentColor: 'var(--link)' }}
                  checked={isAllTime}
                  onChange={(e) => {
                    setFormData({
                      ...formData,
                      year: e.target.checked ? ['All Time'] : [],
                      all_time_tier: e.target.checked ? 1 : null,
                    });
                  }}
                />
                <span className="truncate">All Time</span>
              </label>
              <div
                className={`ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 ${isAllTime ? '' : 'opacity-40'}`}
                role="radiogroup"
                aria-label="All Time 등급"
                onClick={(e) => e.stopPropagation()}
              >
                {TASTE_SCORE_ALL_TIME_TIER_OPTIONS.map((option) => (
                  <label
                    key={option.tier}
                    className={`inline-flex items-center gap-1 ${isAllTime ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                    title={`${option.label} +${option.points}`}
                  >
                    <input
                      type="radio"
                      name="all_time_tier"
                      className="shrink-0"
                      style={{ accentColor: 'var(--link)' }}
                      value={option.tier}
                      checked={isAllTime && allTimeTier === option.tier}
                      disabled={!isAllTime}
                      onChange={() => {
                        setFormData({
                          ...formData,
                          all_time_tier: normalizeAlbumAllTimeTier(option.tier),
                        });
                      }}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-semibold mb-1 opacity-90">물리 매체 보유</label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label
                className="inline-flex h-[42px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm"
                style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
              >
                <input
                  type="checkbox"
                  className="rounded border shrink-0"
                  style={{ accentColor: 'var(--link)' }}
                  checked={formData.owns_cd}
                  onChange={(e) => setFormData({ ...formData, owns_cd: e.target.checked })}
                />
                <span>CD 보유</span>
              </label>
              <label
                className="inline-flex h-[42px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm"
                style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
              >
                <input
                  type="checkbox"
                  className="rounded border shrink-0"
                  style={{ accentColor: 'var(--link)' }}
                  checked={formData.owns_lp}
                  onChange={(e) => setFormData({ ...formData, owns_lp: e.target.checked })}
                />
                <span>LP 보유</span>
              </label>
              <label
                className="inline-flex h-[42px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm"
                style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
              >
                <input
                  type="checkbox"
                  className="rounded border shrink-0"
                  style={{ accentColor: 'var(--link)' }}
                  checked={formData.owns_cassette}
                  onChange={(e) => setFormData({ ...formData, owns_cassette: e.target.checked })}
                />
                <span>카세트 보유</span>
              </label>
            </div>
          </div>
          <div
            className={`col-span-2 grid grid-cols-1 gap-x-6 gap-y-4 ${
              isEdit ? 'sm:grid-cols-2' : ''
            }`}
          >
            {isEdit ? appleMusicField : null}
            <div className="min-w-0">
              <label className="block text-sm font-semibold mb-1 opacity-90">유튜브 뮤직 재생목록</label>
              <input
                type="text"
                className={inputBaseClass}
                value={formData.youtube_playlist_id ?? ''}
                onChange={(e) => {
                  setFormData({ ...formData, youtube_playlist_id: e.target.value });
                  if (playlistError) setPlaylistError(false);
                }}
                placeholder="music.youtube.com 주소 또는 OLAK5uy_..."
                aria-invalid={playlistError}
              />
              {playlistError ? (
                <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                  유튜브 재생목록 주소 또는 ID를 확인해 주세요.
                </p>
              ) : null}
            </div>
          </div>
          <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1 opacity-90">
                {isClassicMode ? 'Stage+ URL' : '타이틀곡 URL (유튜브)'}
              </label>
              <input
                type="text"
                className={inputBaseClass}
                value={formData.title_song_url}
                onChange={(e) => {
                  setFormData({ ...formData, title_song_url: e.target.value });
                  if (stagePlusError) setStagePlusError(false);
                }}
                placeholder={
                  isClassicMode
                    ? 'https://www.stage-plus.com/audio/album_...'
                    : 'https://www.youtube.com/watch?v=...'
                }
                aria-invalid={stagePlusError}
              />
              {stagePlusError ? (
                <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                  Stage+ 주소(https://www.stage-plus.com/...)를 입력해 주세요.
                </p>
              ) : null}
              {isClassicMode &&
              formData.title_song_url.trim() &&
              formData.title_song_url.trim() === initialTitleSongUrl.trim() &&
              getYoutubeId(formData.title_song_url) ? (
                <p className="mt-1 text-[11px] opacity-60">
                  기존 YouTube 주소입니다. 수정하면 Stage+ 주소만 저장할 수 있습니다.
                </p>
              ) : null}
            </div>
            {renderInput('Wikipedia URL', 'wiki_url')}
            {isClassicMode ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-semibold mb-1 opacity-90">장르</label>
                  <select
                    className={`select-apple px-3 py-2 w-full h-[42px] ${readonlyClass}`}
                    value="Classic"
                    disabled
                    aria-readonly="true"
                  >
                    <option value="Classic">Classic</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1 opacity-90">형식</label>
                  <select
                    className="select-apple px-3 py-2 w-full h-[42px]"
                    value={formData.genre2}
                    onChange={(e) => {
                      setFormData({ ...formData, genre2: e.target.value });
                      if (isClassicFormOption(e.target.value)) setClassicFormError(false);
                    }}
                    aria-invalid={classicFormError}
                  >
                    <option value="">형식 선택</option>
                    {formData.genre2.trim() && !isClassicFormOption(formData.genre2) ? (
                      <option value={formData.genre2}>{formData.genre2}</option>
                    ) : null}
                    {CLASSIC_FORM_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatClassicFormLabel(option)}
                      </option>
                    ))}
                  </select>
                  {classicFormError ? (
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                      Classic 앨범은 형식을 선택해야 저장할 수 있습니다.
                    </p>
                  ) : null}
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1 opacity-90">대표 악기</label>
                  <select
                    className="select-apple px-3 py-2 w-full h-[42px]"
                    value={formData.classic_instrument}
                    onChange={(e) =>
                      setFormData({ ...formData, classic_instrument: e.target.value })
                    }
                  >
                    <option value="">선택</option>
                    {formData.classic_instrument.trim() &&
                    !isClassicInstrumentOption(formData.classic_instrument) ? (
                      <option value={formData.classic_instrument}>
                        {formData.classic_instrument}
                      </option>
                    ) : null}
                    {CLASSIC_INSTRUMENT_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-semibold mb-1 opacity-90">장르</label>
                  <select
                    className="select-apple px-3 py-2 w-full h-[42px]"
                    value={formData.genre1}
                    onChange={(e) => {
                      const nextGenre1 = e.target.value;
                      setFormData((prev) => {
                        const options = genre2OptionsForGenre1(nextGenre1);
                        const current = prev.genre2.trim();
                        const nextGenre2 =
                          options?.length === 1
                            ? options[0]
                            : options && current && options.includes(current)
                              ? current
                              : '';
                        return {
                          ...prev,
                          genre1: nextGenre1,
                          genre2: nextGenre2,
                        };
                      });
                      setClassicFormError(false);
                    }}
                  >
                    <option value="">선택</option>
                    {popGenreOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1 opacity-90">하위 장르</label>
                  <select
                    className="select-apple px-3 py-2 w-full h-[42px]"
                    value={formData.genre2}
                    onChange={(e) => setFormData({ ...formData, genre2: e.target.value })}
                    disabled={
                      !formData.genre1.trim() ||
                      popGenre2Options == null ||
                      isSinglePopGenre2Option
                    }
                  >
                    <option value="">선택</option>
                    {formData.genre2.trim() &&
                    !isGenre2OptionForGenre1(formData.genre1, formData.genre2) ? (
                      <option value={formData.genre2}>
                        {formData.genre2} (기존 값)
                      </option>
                    ) : null}
                    {(popGenre2Options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold opacity-90">태그</label>
                  <div
                    className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-[var(--radius)] px-2.5 py-1.5"
                    style={{ border: '1px solid var(--border)', background: 'var(--card-bg)' }}
                  >
                    {formData.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
                      >
                        <span className="truncate">{tag}</span>
                        <button
                          type="button"
                          className="opacity-60 transition-opacity hover:opacity-100"
                          aria-label={`${tag} 삭제`}
                          onClick={() =>
                            setFormData({
                              ...formData,
                              tags: formData.tags.filter((item) => item !== tag),
                            })
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <div className="relative min-w-[8rem] flex-1">
                      <input
                        className="w-full bg-transparent py-1 text-sm outline-none"
                        value={tagDraft}
                        placeholder="태그 입력 후 Enter"
                        onChange={(e) => {
                          setTagDraft(e.target.value);
                          setTagSuggestOpen(true);
                        }}
                        onFocus={() => setTagSuggestOpen(true)}
                        onBlur={() => {
                          window.setTimeout(() => setTagSuggestOpen(false), 120);
                        }}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            commitTagDraft(tagDraft.replace(/,/g, ''));
                            setTagSuggestOpen(false);
                          } else if (e.key === 'Backspace' && !tagDraft && formData.tags.length > 0) {
                            setFormData({
                              ...formData,
                              tags: formData.tags.slice(0, -1),
                            });
                          }
                        }}
                      />
                      {tagSuggestOpen && tagSuggestions.length > 0 ? (
                        <ul
                          className="absolute left-0 right-0 top-full z-20 mt-1 max-h-40 overflow-auto rounded-[var(--radius)] py-1 text-sm shadow-md"
                          style={{
                            background: 'var(--card-bg)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {tagSuggestions.map((suggestion) => (
                            <li key={suggestion}>
                              <button
                                type="button"
                                className="block w-full px-3 py-1.5 text-left transition-opacity hover:opacity-80"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  commitTagDraft(suggestion);
                                  setTagSuggestOpen(false);
                                }}
                              >
                                {suggestion}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-semibold mb-1 opacity-90">앨범 소개 · 사운드 성향</label>
            <textarea
              className="input-apple px-3 py-2 w-full min-h-[100px] resize-y rounded-xl"
              value={formData.album_intro}
              onChange={(e) => setFormData({ ...formData, album_intro: e.target.value })}
              placeholder="3~4줄 정도로 앨범 소개와 사운드 성향을 적어주세요."
            />
          </div>
          <div className="col-span-2">
            <p className="mb-2 text-sm font-semibold opacity-90">베스트 매칭</p>
            <p className="mb-2 text-[11px] opacity-60">
              조합과 리시버는 선택 사항입니다. 리시버는 Head-Fi 라이브러리에서{' '}
              <strong className="opacity-90">보유중</strong>인 헤드폰·이어폰만 선택할 수 있어요.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ListenHistoryComboSelect
                value={formData.best_match_combo_id}
                options={comboOptions}
                orphanLabel={getComboLabel(formData.best_match_combo_id)}
                loadError={comboLoadError}
                onChange={(comboId) => {
                  const combo = comboId ? comboById.get(comboId) : undefined;
                  const clearReceiver = combo ? comboHasSpeaker(combo, gearById) : false;
                  setFormData({
                    ...formData,
                    best_match_combo_id: comboId,
                    ...(clearReceiver ? { best_match_headphone_id: '' } : {}),
                  });
                }}
              />
              <div>
                <label className="mb-1 block text-sm font-semibold opacity-90">리시버</label>
                <ReceiverComboSelect
                  value={formData.best_match_headphone_id}
                  onChange={(best_match_headphone_id) =>
                    setFormData({ ...formData, best_match_headphone_id })
                  }
                  options={headfiOwnedHeadphones}
                  disabled={bestMatchReceiverDisabled}
                  aria-label="베스트 매칭 리시버"
                />
              </div>
            </div>
          </div>
        </div>
        </div>
        {isClassicMode ? (
          <div
            className={activeTab === 'coartists' ? '' : 'hidden'}
            aria-hidden={activeTab !== 'coartists'}
          >
            <div className="flex min-w-0 flex-col gap-3">
              {formData.co_artists.map((entry, index) => {
                const primaryKey = normalizeCoArtistNameKey(formData.artist);
                const entryKey = normalizeCoArtistNameKey(entry.name);
                const duplicatePrimary =
                  entryKey !== '' && primaryKey !== '' && entryKey === primaryKey;
                const duplicatePeer =
                  entryKey !== '' &&
                  formData.co_artists.some(
                    (other, otherIndex) =>
                      otherIndex !== index &&
                      normalizeCoArtistNameKey(other.name) === entryKey,
                  );
                const updateCoArtists = (next: AlbumCoArtistFormEntry[]) => {
                  setFormData((prev) => ({ ...prev, co_artists: next }));
                  if (coArtistDupError) setCoArtistDupError(false);
                };
                return (
                  <div
                    key={index}
                    className="min-w-0 rounded-xl p-3"
                    style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold opacity-90">추가 아티스트 {index + 1}</p>
                      <button
                        type="button"
                        className="text-[11px] font-medium opacity-70 transition-opacity hover:opacity-100"
                        onClick={() => {
                          updateCoArtists(formData.co_artists.filter((_, i) => i !== index));
                        }}
                      >
                        삭제
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label className="mb-1 block text-sm font-semibold opacity-90">이름</label>
                        <CoArtistComboSelect
                          value={entry.name}
                          onChange={(name) => {
                            updateCoArtists(
                              formData.co_artists.map((row, i) =>
                                i === index ? { ...row, name } : row,
                              ),
                            );
                          }}
                          onSelectOption={(option) => {
                            const key = normalizeCoArtistNameKey(option.name);
                            const dupPrimary =
                              key !== '' &&
                              key === normalizeCoArtistNameKey(formData.artist);
                            const dupPeer = formData.co_artists.some(
                              (row, i) =>
                                i !== index && normalizeCoArtistNameKey(row.name) === key,
                            );
                            if (dupPrimary || dupPeer) {
                              setCoArtistDupError(true);
                              return;
                            }
                            updateCoArtists(
                              formData.co_artists.map((row, i) =>
                                i === index
                                  ? {
                                      name: option.name,
                                      artist_type: option.artistType ?? row.artist_type,
                                      country: option.country ?? row.country,
                                      wiki_url: option.wikiUrl ?? row.wiki_url,
                                      instrument: row.instrument,
                                    }
                                  : row,
                              ),
                            );
                          }}
                        />
                        {duplicatePrimary ? (
                          <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                            대표 아티스트와 같은 이름은 추가할 수 없습니다.
                          </p>
                        ) : null}
                        {duplicatePeer ? (
                          <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                            같은 아티스트 이름은 한 번만 입력할 수 있습니다.
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold opacity-90">국가</label>
                        <CountryComboSelect
                          value={entry.country}
                          onChange={(country) => {
                            updateCoArtists(
                              formData.co_artists.map((row, i) =>
                                i === index ? { ...row, country } : row,
                              ),
                            );
                          }}
                          usageCounts={countryUsageCounts}
                          emptyOptionLabel="선택 안 함"
                          aria-label={`추가 아티스트 ${index + 1} 국가`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold opacity-90">구분</label>
                        <select
                          className="select-apple h-[42px] w-full px-3 py-2"
                          value={entry.artist_type}
                          onChange={(e) => {
                            updateCoArtists(
                              formData.co_artists.map((row, i) =>
                                i === index ? { ...row, artist_type: e.target.value } : row,
                              ),
                            );
                          }}
                        >
                          <option value="">선택</option>
                          {artistTypeOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                          {entry.artist_type.trim() &&
                          !(artistTypeOptions as readonly string[]).includes(entry.artist_type) ? (
                            <option value={entry.artist_type}>{entry.artist_type}</option>
                          ) : null}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1 block text-sm font-semibold opacity-90">
                          위키피디아 URL
                        </label>
                        <input
                          className={inputBaseClass}
                          value={entry.wiki_url}
                          onChange={(e) => {
                            updateCoArtists(
                              formData.co_artists.map((row, i) =>
                                i === index ? { ...row, wiki_url: e.target.value } : row,
                              ),
                            );
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              <div>
                <button
                  type="button"
                  className="btn-apple btn-apple-secondary h-[36px] px-3 text-xs"
                  onClick={() => {
                    setFormData((prev) => ({
                      ...prev,
                      co_artists: [...prev.co_artists, emptyCoArtistFormEntry()],
                    }));
                    if (coArtistDupError) setCoArtistDupError(false);
                  }}
                >
                  + 아티스트 추가
                </button>
                {coArtistDupError ? (
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                    대표 아티스트와 같거나 서로 중복된 이름은 저장할 수 없습니다.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
        {isClassicMode ? (
          <div
            className={activeTab === 'composers' ? '' : 'hidden'}
            aria-hidden={activeTab !== 'composers'}
          >
            <div className="flex min-w-0 flex-col gap-3">
              {(formData.composers.length > 0
                ? formData.composers
                : [emptyComposerFormEntry()]
              ).map((entry, index) => {
                const composers =
                  formData.composers.length > 0
                    ? formData.composers
                    : [emptyComposerFormEntry()];
                const duplicateName =
                  entry.name.trim() !== '' &&
                  composers.some(
                    (other, otherIndex) =>
                      otherIndex !== index &&
                      normalizeComposerNameKey(other.name) ===
                        normalizeComposerNameKey(entry.name),
                  );
                const updateComposers = (next: AlbumComposerFormEntry[]) => {
                  setFormData((prev) => ({
                    ...prev,
                    composers: next,
                    ...primaryComposerFieldsFromEntries(next),
                  }));
                  if (composerDupError) setComposerDupError(false);
                };
                return (
                  <div
                    key={index}
                    className="min-w-0 rounded-xl p-3"
                    style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold opacity-90">
                        작곡가 {index + 1}
                        {index === 0 ? (
                          <span className="ml-1 text-[11px] font-medium opacity-60">대표</span>
                        ) : null}
                      </p>
                      {composers.length > 1 ? (
                        <button
                          type="button"
                          className="text-[11px] font-medium opacity-70 transition-opacity hover:opacity-100"
                          onClick={() => {
                            const next = composers.filter((_, i) => i !== index);
                            updateComposers(next.length > 0 ? next : [emptyComposerFormEntry()]);
                          }}
                        >
                          삭제
                        </button>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label className="mb-1 block text-sm font-semibold opacity-90">이름</label>
                        <ComposerComboSelect
                          value={entry.name}
                          onChange={(name) => {
                            const next = composers.map((row, i) =>
                              i === index ? { ...row, name } : row,
                            );
                            updateComposers(next);
                          }}
                          onSelectOption={(option) => {
                            const key = normalizeComposerNameKey(option.name);
                            const dup = composers.some(
                              (row, i) =>
                                i !== index && normalizeComposerNameKey(row.name) === key,
                            );
                            if (dup) {
                              setComposerDupError(true);
                              return;
                            }
                            const next = composers.map((row, i) =>
                              i === index
                                ? {
                                    name: option.name,
                                    country: option.country ?? row.country,
                                    era: option.era ?? row.era,
                                    wiki_url: option.wikiUrl ?? row.wiki_url,
                                  }
                                : row,
                            );
                            updateComposers(next);
                          }}
                        />
                        {duplicateName ? (
                          <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                            같은 작곡가 이름은 한 번만 입력할 수 있습니다.
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold opacity-90">국적</label>
                        <CountryComboSelect
                          value={entry.country}
                          onChange={(country) => {
                            const next = composers.map((row, i) =>
                              i === index ? { ...row, country } : row,
                            );
                            updateComposers(next);
                          }}
                          usageCounts={countryUsageCounts}
                          emptyOptionLabel="선택 안 함"
                          aria-label={`작곡가 ${index + 1} 국적`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-semibold opacity-90">시대</label>
                        <select
                          className="select-apple h-[42px] w-full px-3 py-2"
                          value={entry.era}
                          onChange={(e) => {
                            const next = composers.map((row, i) =>
                              i === index ? { ...row, era: e.target.value } : row,
                            );
                            updateComposers(next);
                          }}
                        >
                          <option value="">선택 안 함</option>
                          {entry.era.trim() &&
                          !(COMPOSER_ERA_OPTIONS as readonly string[]).includes(entry.era) ? (
                            <option value={entry.era}>{entry.era}</option>
                          ) : null}
                          {COMPOSER_ERA_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="mb-1 block text-sm font-semibold opacity-90">
                          위키피디아 URL
                        </label>
                        <input
                          className={inputBaseClass}
                          value={entry.wiki_url}
                          onChange={(e) => {
                            const next = composers.map((row, i) =>
                              i === index ? { ...row, wiki_url: e.target.value } : row,
                            );
                            updateComposers(next);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              <div>
                <button
                  type="button"
                  disabled={formData.composers.length >= MAX_ALBUM_COMPOSERS}
                  className="btn-apple btn-apple-secondary h-[36px] px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={() => {
                    if (formData.composers.length >= MAX_ALBUM_COMPOSERS) return;
                    const base =
                      formData.composers.length > 0
                        ? formData.composers
                        : [emptyComposerFormEntry()];
                    const next = [...base, emptyComposerFormEntry()];
                    setFormData((prev) => ({
                      ...prev,
                      composers: next,
                      ...primaryComposerFieldsFromEntries(next),
                    }));
                  }}
                >
                  작곡가 추가
                </button>
                {formData.composers.length >= MAX_ALBUM_COMPOSERS ? (
                  <p className="mt-1 text-[11px] opacity-60">
                    작곡가는 최대 {MAX_ALBUM_COMPOSERS}명까지 입력할 수 있습니다.
                  </p>
                ) : null}
                {composerDupError ? (
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--danger)' }}>
                    같은 작곡가 이름은 한 번만 입력할 수 있습니다.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
        <div
          className={activeTab === 'tracks' ? '' : 'hidden'}
          aria-hidden={activeTab !== 'tracks'}
        >
          <AlbumTracksSection
            tracks={formData.tracks}
            appleMusicUrl={formData.apple_music_url ?? ''}
            country={formData.country}
            onChange={(tracks) => setFormData((prev) => ({ ...prev, tracks }))}
          />
        </div>
        <div className="mt-8 flex flex-col gap-3">
          {isEdit && onDelete && deleteConfirmOpen ? (
            <div
              className="rounded-lg border p-3"
              style={{ borderColor: 'var(--border)', background: 'var(--background)' }}
            >
              <p className="text-sm font-medium">정말 이 앨범을 삭제하시겠습니까?</p>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  className="btn-apple btn-apple-secondary h-[34px] px-3 text-sm"
                  onClick={() => setDeleteConfirmOpen(false)}
                  disabled={isDeleting}
                >
                  취소
                </button>
                <button
                  type="button"
                  className="btn-apple btn-apple-danger h-[34px] px-3 text-sm"
                  onClick={() => {
                    setDeleteConfirmOpen(false);
                    onDelete();
                  }}
                  disabled={isDeleting}
                  aria-busy={isDeleting}
                >
                  {isDeleting ? <DeletingLabel /> : '삭제'}
                </button>
              </div>
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                className="btn-apple btn-apple-primary min-w-[200px] px-8 py-3 text-base disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => {
                  if (isClassicMode) {
                    if (!isClassicFormOption(formData.genre2)) {
                      setClassicFormError(true);
                      setActiveTab('basic');
                      return;
                    }
                    const keys = formData.composers
                      .map((entry) => normalizeComposerNameKey(entry.name))
                      .filter(Boolean);
                    if (new Set(keys).size !== keys.length) {
                      setComposerDupError(true);
                      setActiveTab('composers');
                      return;
                    }
                    const primaryCoKey = normalizeCoArtistNameKey(formData.artist);
                    const coKeys = formData.co_artists
                      .map((entry) => normalizeCoArtistNameKey(entry.name))
                      .filter(Boolean);
                    if (
                      (primaryCoKey !== '' && coKeys.includes(primaryCoKey)) ||
                      new Set(coKeys).size !== coKeys.length
                    ) {
                      setCoArtistDupError(true);
                      setActiveTab('coartists');
                      return;
                    }
                    const titleUrl = formData.title_song_url.trim();
                    if (
                      titleUrl &&
                      titleUrl !== initialTitleSongUrl.trim() &&
                      normalizeStagePlusUrl(titleUrl).status !== 'ok'
                    ) {
                      setStagePlusError(true);
                      setActiveTab('basic');
                      return;
                    }
                  }
                  if (parseYoutubePlaylistInput(formData.youtube_playlist_id ?? '').status === 'invalid') {
                    setPlaylistError(true);
                    setActiveTab('basic');
                    return;
                  }
                  if (parseAppleMusicAlbumInput(formData.apple_music_url ?? '').status === 'invalid') {
                    setAppleMusicError(true);
                    setActiveTab('basic');
                    return;
                  }
                  setClassicFormError(false);
                  setComposerDupError(false);
                  setCoArtistDupError(false);
                  setPlaylistError(false);
                  setAppleMusicError(false);
                  setStagePlusError(false);
                  onSave();
                }}
                disabled={isSaving || isDeleting}
                aria-busy={isSaving}
              >
                {isSaving ? (
                  <SavingLabel />
                ) : isEdit ? (
                  '수정 내용 저장하기'
                ) : (
                  '라이브러리에 최종 등록'
                )}
              </button>
              {isEdit && onDelete ? (
                <button
                  type="button"
                  className="absolute right-0 flex size-10 items-center justify-center rounded-lg transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--foreground)' }}
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={isSaving || isDeleting}
                  aria-busy={isDeleting}
                  aria-label="앨범 삭제"
                  title="앨범 삭제"
                >
                  {isDeleting ? <DeletingLabel /> : <Trash2 className="size-5" strokeWidth={2} />}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(formTree, document.body);
}
