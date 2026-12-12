/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ExternalLink, Library, Music, Play, Tv, UserCircle } from 'lucide-react';
import { toast } from 'sonner';
import { saveAlbumAppleMusicUrl } from '@/app/albums/actions';
import { invalidateCatalogLibraryCache } from '@/lib/catalogLibraryCache';
import { AppleMusicIcon, StagePlusIcon, YoutubeIcon } from '@/components/streamingServiceIcons';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import { createClient } from '@/lib/supabase/client';
import { loadYoutubeIframeApi } from '@/lib/youtubeIframeApi';
import { parseYoutubeTracks } from '@/lib/youtubeTracks';
import { countryOptions, formatClassicFormLabel } from '../constants';
import {
  coArtistsFromAlbum,
  composersFromAlbum,
  getYoutubeId,
  isClassicGenre,
  normalizeComposerNameKey,
  resolveClassicTitleSongLink,
} from '../utils';
import type { Album } from '../types';
import { getMoodVibeEmoji, MoodMiniCard } from './albumDetailMoodMiniCard';
import { AlbumCoverBlurBackdrop } from './AlbumCoverBlurBackdrop';
import { getMoodVibeGradient } from '../moodGradient';

type AlbumInfoSectionProps = {
  viewingItem: Album;
  isAuthenticated?: boolean | null;
  onNavigateToMood?: (moodName: string) => void;
  onAlbumPatch?: (album: Album) => void;
  onClose?: () => void;
};

const APPLE_MUSIC_LIBRARY_PLAY_SHORTCUT_NAME = 'PlayAlbum';

function appleMusicLibraryPlayShortcutHref(albumName: string): string {
  return `shortcuts://run-shortcut?name=${APPLE_MUSIC_LIBRARY_PLAY_SHORTCUT_NAME}&input=text&text=${encodeURIComponent(albumName)}`;
}

function ComposerAvatarLink({
  name,
  imageUrl,
  onNavigate,
}: {
  name: string;
  imageUrl: string | null;
  onNavigate?: () => void;
}) {
  const [imageError, setImageError] = useState(false);
  const showImage = Boolean(imageUrl && !imageError);

  return (
    <Link
      href={`/classic/artists?role=composer&artist=${encodeURIComponent(name)}`}
      onClick={onNavigate}
      className="flex min-w-0 flex-col items-center gap-1.5 text-center transition-opacity hover:opacity-90"
    >
      <div
        className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full"
        style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
      >
        {showImage ? (
          <img
            src={imageUrl!}
            alt={`${name} 프로필`}
            className="size-full object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <UserCircle className="size-12 opacity-35" strokeWidth={1.25} aria-hidden />
        )}
      </div>
      <p className="w-full line-clamp-2 text-xs font-medium leading-tight">{name}</p>
    </Link>
  );
}

export function AlbumInfoHeroSection({
  viewingItem,
  onClose,
  isAuthenticated = null,
  onAlbumPatch,
}: Pick<AlbumInfoSectionProps, 'viewingItem' | 'onClose' | 'isAuthenticated' | 'onAlbumPatch'>) {
  const [youtubeOpen, setYoutubeOpen] = useState(false);
  const [foundAppleUrl, setFoundAppleUrl] = useState('');
  const { playAlbum } = useAlbumPlayer();
  const playlistId = viewingItem.youtube_playlist_id?.trim() ?? '';
  const savedAppleUrl = viewingItem.apple_music_url?.trim() ?? '';
  const appleHref = savedAppleUrl || foundAppleUrl;
  const isClassicAlbum = isClassicGenre(viewingItem.genre1);
  const classicTitleSongLink = isClassicAlbum
    ? resolveClassicTitleSongLink(viewingItem.title_song_url)
    : null;
  const heroBtnClass =
    'relative flex size-7 flex-shrink-0 items-center justify-center rounded-full transition-colors after:absolute after:inset-[-6px] after:content-[\'\']';
  const libraryPlayAlbumName = viewingItem.album_name.trim();
  const libraryPlayHref = libraryPlayAlbumName
    ? appleMusicLibraryPlayShortcutHref(libraryPlayAlbumName)
    : null;
  const viewingItemRef = useRef(viewingItem);
  viewingItemRef.current = viewingItem;

  useEffect(() => {
    setYoutubeOpen(false);
    setFoundAppleUrl('');
  }, [viewingItem.id]);

  useEffect(() => {
    if (!playlistId) return;
    void loadYoutubeIframeApi().catch(() => {});
  }, [playlistId]);

  useEffect(() => {
    if (savedAppleUrl) {
      setFoundAppleUrl('');
      return;
    }
    const albumName = viewingItem.album_name.trim();
    if (!albumName) return;
    const albumId = viewingItem.id;
    const artist = viewingItem.artist ?? '';
    let cancelled = false;
    void fetch('/api/apple-music-album', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artist, albumName }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const payload = (await res.json().catch(() => null)) as { url?: unknown } | null;
        return typeof payload?.url === 'string' && payload.url.trim() ? payload.url.trim() : null;
      })
      .then((url) => {
        if (cancelled || !url) return;
        setFoundAppleUrl(url);
        onAlbumPatch?.({ ...viewingItemRef.current, apple_music_url: url });
        if (isAuthenticated === true) {
          void saveAlbumAppleMusicUrl(albumId, url)
            .then(() => {
              invalidateCatalogLibraryCache();
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewingItem.id, viewingItem.artist, viewingItem.album_name, savedAppleUrl, isAuthenticated, onAlbumPatch]);

  return (
    <>
      <div className="relative w-full shrink-0 overflow-hidden rounded-t-[var(--radius-lg)]" style={{ height: 300 }}>
        <AlbumCoverBlurBackdrop coverImageUrl={viewingItem.cover_image_url} />
        {viewingItem.cover_image_url ? (
          <div className="absolute inset-0 z-[1] flex items-center justify-center p-6 pointer-events-none">
            <img
              src={viewingItem.cover_image_url}
              alt="앨범 커버"
              className="aspect-square max-h-full max-w-full object-contain rounded-xl shadow-2xl"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        ) : (
          <div className="absolute inset-0 z-[1] flex items-center justify-center" style={{ background: 'var(--badge-bg)' }}>
            <Music className="size-12 opacity-30" strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 z-[3] p-5">
          {(() => {
            const heroChips = isClassicAlbum
              ? [
                  ...(viewingItem.genre2?.trim()
                    ? [
                        {
                          key: 'form',
                          label: formatClassicFormLabel(viewingItem.genre2.trim()),
                        },
                      ]
                    : []),
                  ...(viewingItem.classic_instrument?.trim()
                    ? [{ key: 'instrument', label: viewingItem.classic_instrument.trim() }]
                    : []),
                ]
              : viewingItem.genre1?.trim()
                ? [{ key: 'genre1', label: viewingItem.genre1.trim() }]
                : [];
            if (heroChips.length === 0) return null;
            return (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {heroChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{ background: 'rgba(255,255,255,0.2)' }}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            );
          })()}
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold text-white leading-snug line-clamp-2">{viewingItem.album_name}</h2>
              <p className="text-sm text-white/70 mt-0.5 truncate">
                {viewingItem.artist ? (
                  <Link
                    href={`/artists?role=artist&artist=${encodeURIComponent(viewingItem.artist)}`}
                    onClick={onClose}
                    className="transition-colors hover:text-white hover:underline"
                  >
                    {viewingItem.artist}
                  </Link>
                ) : (
                  '—'
                )}{' '}
                {viewingItem.artist_type && `(${viewingItem.artist_type})`}
                {viewingItem.country && (
                  <span className="ml-1.5">
                    {countryOptions.find((c) => c.name === viewingItem.country)?.flag}
                  </span>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {isClassicAlbum ? (
                  classicTitleSongLink ? (
                    <a
                      href={classicTitleSongLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={heroBtnClass}
                      style={{ background: 'rgba(255,255,255,0.2)' }}
                      title={classicTitleSongLink.label}
                      aria-label={classicTitleSongLink.label}
                    >
                      {classicTitleSongLink.label === 'Stage+' ? (
                        <StagePlusIcon className="relative size-3 text-white" strokeWidth={1.75} />
                      ) : classicTitleSongLink.label === 'YouTube' ? (
                        <YoutubeIcon className="relative size-3 text-white" />
                      ) : (
                        <ExternalLink className="relative size-3 text-white" strokeWidth={1.75} />
                      )}
                    </a>
                  ) : null
                ) : viewingItem.title_song_url && getYoutubeId(viewingItem.title_song_url) ? (
                  <button
                    type="button"
                    onClick={() => setYoutubeOpen((o) => !o)}
                    className={heroBtnClass}
                    style={{ background: youtubeOpen ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.2)' }}
                    title="타이틀곡 영상"
                    aria-label="타이틀곡 영상"
                  >
                    <Tv className="relative size-3 text-white" strokeWidth={1.75} />
                  </button>
                ) : null}
                {appleHref ? (
                  <a
                    href={appleHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={heroBtnClass}
                    style={{ background: 'rgba(255,255,255,0.2)' }}
                    title="애플뮤직에서 열기"
                    aria-label="애플뮤직에서 열기"
                  >
                    <AppleMusicIcon className="relative size-3 text-white" />
                  </a>
                ) : null}
                {playlistId ? (
                  <button
                    type="button"
                    onClick={() =>
                      playAlbum({
                        id: viewingItem.id,
                        albumName: viewingItem.album_name,
                        artist: viewingItem.artist ?? '',
                        coverImageUrl: viewingItem.cover_image_url,
                        playlistId,
                        country: viewingItem.country,
                        cachedTracks: parseYoutubeTracks(viewingItem.youtube_tracks),
                      })
                    }
                    className={heroBtnClass}
                    style={{ background: 'rgba(255,255,255,0.2)' }}
                    title="앨범 전체 재생"
                    aria-label="앨범 전체 재생"
                  >
                    <Play className="relative size-3 ml-px fill-current text-white" strokeWidth={2} />
                  </button>
                ) : null}
                {libraryPlayHref ? (
                  <a
                    href={libraryPlayHref}
                    className={heroBtnClass}
                    style={{ background: 'rgba(255,255,255,0.2)' }}
                    title="보관함 재생"
                    aria-label="보관함 재생"
                  >
                    <Library className="relative size-3 text-white" strokeWidth={1.75} />
                  </a>
                ) : null}
            </div>
          </div>
        </div>
      </div>

      {!isClassicAlbum &&
      youtubeOpen &&
      viewingItem.title_song_url &&
      getYoutubeId(viewingItem.title_song_url) ? (
        <div className="aspect-video w-full shrink-0">
          <iframe
            width="100%"
            height="100%"
            src={`https://www.youtube.com/embed/${getYoutubeId(viewingItem.title_song_url)}?autoplay=1`}
            title="YouTube video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : null}
    </>
  );
}

export function AlbumInfoSection({
  viewingItem,
  isAuthenticated = null,
  onNavigateToMood,
  onAlbumPatch,
  onClose,
}: AlbumInfoSectionProps) {
  const [wikiData, setWikiData] = useState<{
    extract: string;
    thumbnail?: { source: string };
  } | null>(null);
  const [wikiLoading, setWikiLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [moodOptions, setMoodOptions] = useState<string[]>([]);
  const [moodsLoading, setMoodsLoading] = useState(false);
  const [savingMood, setSavingMood] = useState(false);
  const [pickerPos, setPickerPos] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [composerProfiles, setComposerProfiles] = useState<Record<string, string | null>>({});

  const currentMood =
    typeof viewingItem.mood_name === 'string' ? viewingItem.mood_name.trim() : '';
  const showMoodUi = !isClassicGenre(viewingItem.genre1);
  const canEditMood = isAuthenticated === true && typeof onAlbumPatch === 'function';
  const coArtistEntries = useMemo(
    () =>
      isClassicGenre(viewingItem.genre1)
        ? coArtistsFromAlbum(viewingItem).filter((entry) => entry.name.trim())
        : [],
    [viewingItem],
  );
  const composerEntries = useMemo(
    () =>
      isClassicGenre(viewingItem.genre1)
        ? composersFromAlbum(viewingItem).filter((entry) => entry.name.trim())
        : [],
    [viewingItem],
  );
  const composerNamesKey = composerEntries.map((entry) => entry.name.trim()).join('\u0001');

  useEffect(() => {
    const names = composerNamesKey
      ? [...new Set(composerNamesKey.split('\u0001').filter(Boolean))]
      : [];
    if (names.length < 1) {
      setComposerProfiles({});
      return;
    }
    let cancelled = false;
    void createClient()
      .from('artists')
      .select('artist_name, profile_image_url')
      .in('artist_name', names)
      .then(({ data }) => {
        if (cancelled) return;
        const next: Record<string, string | null> = {};
        for (const row of data ?? []) {
          const name = typeof row.artist_name === 'string' ? row.artist_name.trim() : '';
          if (!name) continue;
          next[normalizeComposerNameKey(name)] =
            typeof row.profile_image_url === 'string'
              ? row.profile_image_url.trim() || null
              : null;
        }
        setComposerProfiles(next);
      });
    return () => {
      cancelled = true;
    };
  }, [composerNamesKey]);

  const updatePickerPosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 256), Math.min(352, window.innerWidth - 24));
    let left = rect.left;
    if (left + width > window.innerWidth - 12) left = Math.max(12, window.innerWidth - width - 12);
    const estimatedHeight = Math.min(window.innerHeight * 0.55, 320);
    const below = rect.bottom + 8;
    const top =
      below + estimatedHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - estimatedHeight - 8)
        : below;
    setPickerPos({ top, left, width });
  };

  useEffect(() => {
    if (!viewingItem.wiki_url?.trim()) {
      setWikiData(null);
      return;
    }
    setWikiData(null);
    setWikiLoading(true);
    try {
      const url = new URL(viewingItem.wiki_url.trim());
      const lang = url.hostname.split('.')[0];
      const title = decodeURIComponent(url.pathname.replace('/wiki/', ''));

      fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.extract) {
            setWikiData({
              extract: data.extract,
              thumbnail: data.thumbnail,
            });
          }
        })
        .catch(() => null)
        .finally(() => setWikiLoading(false));
    } catch {
      setWikiLoading(false);
    }
  }, [viewingItem.wiki_url]);

  useEffect(() => {
    setPickerOpen(false);
    setMoodOptions([]);
    setPickerPos(null);
  }, [viewingItem.id]);

  useLayoutEffect(() => {
    if (!pickerOpen) return;
    updatePickerPosition();
  }, [pickerOpen, moodOptions.length, moodsLoading]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setPickerOpen(false);
    };
    const onReposition = () => updatePickerPosition();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [pickerOpen]);

  const openMoodPicker = async () => {
    if (!canEditMood || savingMood) return;
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setPickerOpen(true);
    updatePickerPosition();
    if (moodOptions.length > 0) return;
    setMoodsLoading(true);
    try {
      const res = await fetch('/api/album-mood-groups?listOnly=1');
      const data = (await res.json().catch(() => ({}))) as {
        groups?: { mood_name?: string }[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || '무드 목록을 불러오지 못했습니다.');
        setPickerOpen(false);
        return;
      }
      const names: string[] = [];
      const seen = new Set<string>();
      for (const g of data.groups ?? []) {
        const name = typeof g.mood_name === 'string' ? g.mood_name.trim() : '';
        if (!name || seen.has(name)) continue;
        seen.add(name);
        names.push(name);
      }
      if (names.length === 0) {
        toast.error('등록된 무드 그룹이 없습니다.');
        setPickerOpen(false);
        return;
      }
      setMoodOptions(names);
    } catch {
      toast.error('무드 목록을 불러오지 못했습니다.');
      setPickerOpen(false);
    } finally {
      setMoodsLoading(false);
    }
  };

  const selectMood = async (moodName: string) => {
    if (!canEditMood || savingMood) return;
    if (moodName === currentMood) {
      setPickerOpen(false);
      return;
    }
    setSavingMood(true);
    try {
      const res = await fetch('/api/album-mood-set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumId: viewingItem.id, mood_name: moodName }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mood_name?: string;
        mood_manually_set?: boolean;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || '무드를 저장하지 못했습니다.');
        return;
      }
      const nextName = typeof data.mood_name === 'string' ? data.mood_name.trim() : moodName;
      onAlbumPatch?.({
        ...viewingItem,
        mood_name: nextName,
        mood_manually_set: true,
      });
      invalidateCatalogLibraryCache();
      setPickerOpen(false);
      toast.success('무드를 저장했습니다.');
    } catch {
      toast.error('무드를 저장하지 못했습니다.');
    } finally {
      setSavingMood(false);
    }
  };

  const legacyComposerEra = viewingItem.composer_era?.trim() ?? '';
  const detailAlbumType = viewingItem.album_type?.trim() ?? '';
  const detailReleaseDate = viewingItem.release_date?.trim() ?? '';
  const detailGenre2 = !showMoodUi ? '' : (viewingItem.genre2?.trim() ?? '');
  const detailTags = !showMoodUi
    ? []
    : (viewingItem.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
  const showMoodChip = showMoodUi && (!!currentMood || canEditMood);
  const showMoodGenreRow =
    showMoodChip || detailGenre2.length > 0 || detailTags.length > 0;

  return (
    <>
      <div className="flex flex-col gap-3">
      {showMoodGenreRow ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {showMoodChip ? (
            <div className="relative shrink-0 w-fit max-w-full min-w-0" ref={triggerRef}>
              <MoodMiniCard
                moodName={currentMood || '무드 선택'}
                placeholder={!currentMood}
                disabled={savingMood}
                onClick={
                  canEditMood
                    ? () => void openMoodPicker()
                    : currentMood && onNavigateToMood
                      ? () => onNavigateToMood(currentMood)
                      : undefined
                }
              />
              {pickerOpen && pickerPos
                ? createPortal(
                    <div
                      ref={panelRef}
                      className="fixed z-[80] overflow-hidden rounded-xl shadow-lg"
                      style={{
                        top: pickerPos.top,
                        left: pickerPos.left,
                        width: pickerPos.width,
                        background: 'var(--card-bg)',
                        border: '1px solid var(--border)',
                      }}
                      role="listbox"
                      aria-label="무드 선택"
                    >
                      {moodsLoading ? (
                        <p className="px-3 py-3 text-xs opacity-60">무드 목록 불러오는 중…</p>
                      ) : (
                        <ul className="max-h-[min(55vh,22rem)] overflow-y-auto py-1">
                          {moodOptions.map((name, index) => {
                            const selected = name === currentMood;
                            return (
                              <li key={`${index}-${name}`}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={selected}
                                  disabled={savingMood}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-opacity hover:opacity-100 disabled:opacity-50"
                                  style={{
                                    opacity: selected ? 1 : 0.85,
                                    background: selected
                                      ? 'color-mix(in srgb, var(--foreground) 8%, var(--card-bg))'
                                      : undefined,
                                  }}
                                  onClick={() => void selectMood(name)}
                                >
                                  <span
                                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[11px]"
                                    style={{ background: getMoodVibeGradient(name), color: '#fff' }}
                                    aria-hidden
                                  >
                                    {getMoodVibeEmoji(name)}
                                  </span>
                                  <span className="min-w-0 flex-1 break-words leading-snug">{name}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {currentMood && onNavigateToMood ? (
                        <div className="border-t px-3 py-2" style={{ borderColor: 'var(--border)' }}>
                          <button
                            type="button"
                            className="text-xs font-medium opacity-70 transition-opacity hover:opacity-100"
                            onClick={() => {
                              setPickerOpen(false);
                              onNavigateToMood(currentMood);
                            }}
                          >
                            무드보드에서 보기
                          </button>
                        </div>
                      ) : null}
                    </div>,
                    document.body,
                  )
                : null}
            </div>
          ) : null}
          {detailGenre2 ? (
            <span
              className="inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold leading-none"
              style={{
                background: 'var(--foreground)',
                color: 'var(--background)',
              }}
            >
              {detailGenre2}
            </span>
          ) : null}
          {detailTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium leading-none"
              style={{
                background: 'var(--badge-bg)',
                color: 'var(--foreground)',
                border: '1px solid var(--border)',
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex flex-col gap-y-2 min-w-0 text-sm opacity-90">
        {detailAlbumType || detailReleaseDate ? (
          <p>
            {detailAlbumType ? <span>{detailAlbumType}</span> : null}
            {detailAlbumType && detailReleaseDate ? (
              <span className="mx-1.5 opacity-40" aria-hidden>
                |
              </span>
            ) : null}
            {detailReleaseDate ? <span>{detailReleaseDate}</span> : null}
          </p>
        ) : null}
        {coArtistEntries.length > 0 || composerEntries.length >= 1 ? (
          <div
            className="mt-2 min-w-0 rounded-xl p-3"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
            role="group"
            aria-label={coArtistEntries.length > 0 && composerEntries.length === 0 ? '협연 아티스트' : '작곡가'}
          >
            {coArtistEntries.length > 0 ? (
              <div
                className={`flex min-w-0 flex-col gap-1.5${composerEntries.length >= 1 ? ' mb-3' : ''}`}
              >
                {coArtistEntries.map((entry, index) => {
                  const name = entry.name.trim();
                  const artistType = entry.artist_type.trim();
                  const country = entry.country.trim();
                  const flag = country
                    ? countryOptions.find((c) => c.name === country)?.flag
                    : undefined;
                  return (
                    <p key={`${index}-${name}`} className="min-w-0 text-sm opacity-90">
                      <Link
                        href={`/classic/artists?artist=${encodeURIComponent(name)}`}
                        onClick={onClose}
                        className="font-medium transition-opacity hover:opacity-80 hover:underline"
                      >
                        {name}
                      </Link>
                      {artistType ? <span>({artistType})</span> : null}
                      {country ? (
                        <span className="ml-1.5">
                          {flag ? <span className="mr-1">{flag}</span> : null}
                          {country}
                        </span>
                      ) : null}
                    </p>
                  );
                })}
              </div>
            ) : null}
            {composerEntries.length >= 1 ? (
              <div className="grid grid-cols-3 gap-3">
                {composerEntries.map((entry, index) => {
                  const name = entry.name.trim();
                  return (
                    <ComposerAvatarLink
                      key={`${index}-${name}`}
                      name={name}
                      imageUrl={composerProfiles[normalizeComposerNameKey(name)] ?? null}
                      onNavigate={onClose}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : isClassicGenre(viewingItem.genre1) && legacyComposerEra ? (
          <p><strong>시대:</strong> {legacyComposerEra}</p>
        ) : null}
      </div>
      </div>

      {wikiLoading ? (
        <div className="flex items-center gap-2 py-2 opacity-60">
          <div
            className="w-4 h-4 border-2 rounded-full animate-spin"
            style={{
              borderColor: 'var(--border)',
              borderTopColor: 'var(--foreground)',
            }}
          />
          <span className="text-xs">Wikipedia 정보 불러오는 중...</span>
        </div>
      ) : null}

      {!wikiLoading && wikiData ? (
        <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <strong className="block mb-3 text-sm">📖 Wikipedia</strong>
          <div className="flex gap-4">
            {wikiData.thumbnail?.source ? (
              <img
                src={wikiData.thumbnail.source}
                alt={viewingItem.artist ?? 'artist'}
                className="w-16 h-20 object-cover rounded-xl flex-shrink-0"
                style={{ border: '1px solid var(--border)' }}
              />
            ) : null}
            <div className="flex-1 min-w-0">
              <p className="text-sm leading-relaxed opacity-80 line-clamp-3">
                {wikiData.extract}
              </p>
              {viewingItem.wiki_url ? (
                <a
                  href={viewingItem.wiki_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-apple text-xs mt-2 inline-block"
                >
                  Wikipedia에서 더 보기 →
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
