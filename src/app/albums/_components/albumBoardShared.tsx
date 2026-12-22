/* eslint-disable @next/next/no-img-element */
'use client';

import type { CSSProperties } from 'react';
import { CassetteTape, Disc, Disc3, LayoutGrid, LayoutList, Music } from 'lucide-react';
import type { Album } from '../types';
import { albumHasAllTimeYear, releaseYearFromAlbum } from '../utils';
import { getMoodGradientPair, hexToRgba } from '../moodGradient';
import {
  normalizeAlbumAllTimeTier,
  TASTE_SCORE_ALL_TIME_TIER_LABELS,
} from '@/lib/albumTasteScore';

export type LibraryViewMode = 'list' | 'moodboard' | 'genreboard';

export const SELECTED_BUTTON_STYLE = {
  background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
  color: 'var(--accent)',
  border: '1px solid color-mix(in srgb, var(--accent) 45%, transparent)',
} as const satisfies CSSProperties;

const coverBadgeStyle = {
  background: '#2F3440',
  color: '#EAEAF0',
  boxShadow: '0 6px 18px rgba(var(--shadow-tint), 0.18)',
} as const;

const allTimeTierBadgeStyle = {
  background: '#1A1A1A',
  color: '#F5F5F7',
  boxShadow: '0 6px 18px rgba(var(--shadow-tint), 0.28)',
} as const satisfies CSSProperties;

export function albumCoverBadges(album: Album): string[] {
  const badges: string[] = [];
  const releaseYear = releaseYearFromAlbum(album);
  if (releaseYear != null) badges.push(String(releaseYear));
  if (albumHasAllTimeYear(album.year)) badges.push('All Time');
  return badges;
}

export function PhysicalOwnedBadges({ album }: { album: Album }) {
  const labels = [
    album.owns_cd ? 'CD' : null,
    album.owns_lp ? 'LP' : null,
    album.owns_cassette ? '카세트' : null,
  ].filter((label): label is string => Boolean(label));
  if (labels.length === 0) return null;
  return (
    <>
      {labels.map((label) => (
        <span
          key={label}
          className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full badge-apple"
        >
          {label}
        </span>
      ))}
    </>
  );
}

const PHYSICAL_OWNED_COVER_ICONS = [
  { key: 'cd', label: 'CD', owned: (album: Album) => Boolean(album.owns_cd), Icon: Disc },
  { key: 'lp', label: 'LP', owned: (album: Album) => Boolean(album.owns_lp), Icon: Disc3 },
  {
    key: 'cassette',
    label: '카세트',
    owned: (album: Album) => Boolean(album.owns_cassette),
    Icon: CassetteTape,
  },
] as const;

export function PhysicalOwnedCoverIcons({ album }: { album: Album }) {
  const items = PHYSICAL_OWNED_COVER_ICONS.filter((item) => item.owned(album));
  if (items.length === 0) return null;
  return (
    <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1 pointer-events-none">
      {items.map(({ key, label, Icon }) => (
        <span
          key={key}
          className="inline-flex size-6 items-center justify-center rounded-full sm:size-7"
          style={{ background: 'rgba(0, 0, 0, 0.55)', color: '#F5F5F7' }}
          title={label}
          aria-label={label}
        >
          <Icon className="size-3.5 sm:size-4" strokeWidth={2} aria-hidden />
        </span>
      ))}
    </div>
  );
}

export function BoardCollage({ albums }: { albums: Album[] }) {
  const slots = Array.from({ length: 6 }, (_, i) => albums[i] ?? null);
  return (
    <div className="grid grid-cols-3 gap-1 mb-3 w-full aspect-[3/2]">
      {slots.map((item, i) => (
        <div
          key={i}
          className="relative rounded-md overflow-hidden min-h-0"
          style={{ background: 'var(--badge-bg)' }}
        >
          {item?.cover_image_url ? (
            <img
              src={item.cover_image_url}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[10px] opacity-40">—</div>
          )}
        </div>
      ))}
    </div>
  );
}

export function BoardExpandedAlbumGrid({
  albums,
  onAlbumClick,
  popularAlbumId = null,
  hideCoverBadges = false,
  subtitle = 'artist',
  coverClassName = 'rounded-xl',
}: {
  albums: Album[];
  onAlbumClick: (album: Album) => void;
  popularAlbumId?: number | null;
  hideCoverBadges?: boolean;
  subtitle?: 'artist' | 'releaseDate';
  coverClassName?: string;
}) {
  return (
    <div className="grid grid-cols-2 items-start gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {albums.map((item) => {
        const isAllTime = albumHasAllTimeYear(item.year);
        const badges = hideCoverBadges ? [] : albumCoverBadges(item);
        const allTimeTierLabel = isAllTime
          ? TASTE_SCORE_ALL_TIME_TIER_LABELS[normalizeAlbumAllTimeTier(item.all_time_tier)]
          : null;
        const subtitleText =
          subtitle === 'releaseDate'
            ? item.release_date?.trim()
              ? item.release_date.slice(0, 10)
              : '발매일 미상'
            : (item.artist ?? '');
        return (
        <button
          key={item.id}
          type="button"
          className="group flex w-full flex-col text-left"
          onClick={() => onAlbumClick(item)}
        >
          <div
            className={`relative mb-2 aspect-square shrink-0 overflow-hidden ${coverClassName} transition-transform duration-300 group-hover:scale-[1.02]`}
            style={{ boxShadow: 'var(--shadow)' }}
          >
            {hideCoverBadges && allTimeTierLabel ? (
              <span
                className="absolute left-2 top-2 z-10 inline-flex items-center justify-center rounded-full px-2 py-1 text-[11px] font-semibold leading-none"
                style={allTimeTierBadgeStyle}
                title={`All Time ${allTimeTierLabel}`}
              >
                {allTimeTierLabel}
              </span>
            ) : null}
            {badges.length > 0 ? (
              <div className="absolute left-2 top-2 z-10 flex flex-wrap items-center gap-1.5">
                {badges.map((label) => (
                  <span
                    key={label}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none"
                    style={coverBadgeStyle}
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : null}
            {popularAlbumId === item.id ? (
              <span
                className="absolute right-2 top-2 z-10 rounded-full px-2 py-1 text-[11px] font-semibold leading-none"
                style={coverBadgeStyle}
                title="인기 앨범"
              >
                🔥
              </span>
            ) : null}
            {item.cover_image_url ? (
              <img
                src={item.cover_image_url}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-xs opacity-45"
                style={{ background: 'var(--badge-bg)' }}
              >
                No Cover
              </div>
            )}
          </div>
          <p className="line-clamp-2 text-sm font-bold leading-tight">{item.album_name}</p>
          <p className="text-xs opacity-60 truncate mt-0.5">{subtitleText}</p>
          {item.owns_cd || item.owns_lp || item.owns_cassette ? (
            <div className="mt-1 flex flex-wrap gap-1">
              <PhysicalOwnedBadges album={item} />
            </div>
          ) : null}
        </button>
        );
      })}
    </div>
  );
}

export function LibraryViewModeIcons({
  viewMode,
  onViewModeChange,
  hiddenModes = [],
}: {
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
  hiddenModes?: LibraryViewMode[];
}) {
  const iconBtn = (
    mode: LibraryViewMode,
    Icon: typeof LayoutList,
    label: string,
  ) => (
    <button
      key={mode}
      type="button"
      title={label}
      aria-label={label}
      onClick={() => onViewModeChange(mode)}
      className="h-[38px] w-[38px] flex items-center justify-center rounded-lg shrink-0 transition-opacity hover:opacity-90"
      style={
        viewMode === mode
          ? SELECTED_BUTTON_STYLE
          : { background: 'var(--card-bg)', border: '1px solid var(--border)' }
      }
    >
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </button>
  );
  return (
    <div className="flex items-center gap-1 shrink-0">
      {!hiddenModes.includes('list') && iconBtn('list', LayoutList, '목록 뷰')}
      {!hiddenModes.includes('moodboard') && iconBtn('moodboard', LayoutGrid, '무드보드 뷰')}
      {!hiddenModes.includes('genreboard') && iconBtn('genreboard', Music, '장르보드 뷰')}
    </div>
  );
}

export function genreCardStyle(genreName: string): CSSProperties {
  const pair = getMoodGradientPair(genreName);
  return {
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    background: `linear-gradient(135deg, ${hexToRgba(pair.a, 0.28)}, ${hexToRgba(pair.b, 0.28)})`,
    border: '1px solid var(--border)',
  };
}

export const UNCLASSIFIED_GENRE = '미분류';

export function groupAlbumsByGenre1(library: Album[]): { genre: string; albums: Album[] }[] {
  const map = new Map<string, Album[]>();
  for (const album of library) {
    const key = album.genre1?.trim() || UNCLASSIFIED_GENRE;
    const list = map.get(key);
    if (list) list.push(album);
    else map.set(key, [album]);
  }
  return Array.from(map.entries())
    .map(([genre, albums]) => ({ genre, albums }))
    .filter((g) => g.albums.length > 0)
    .sort((a, b) => b.albums.length - a.albums.length || a.genre.localeCompare(b.genre, 'ko'));
}
