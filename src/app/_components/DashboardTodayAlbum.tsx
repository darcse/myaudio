/* eslint-disable @next/next/no-img-element */
'use client';

import type { Album } from '@/app/albums/types';
import { normalizeDominantColors } from '@/lib/albumCoverColors';

export type TodayAlbum = Pick<
  Album,
  | 'id'
  | 'album_name'
  | 'artist'
  | 'cover_image_url'
  | 'genre1'
  | 'genre2'
  | 'release_date'
  | 'owns_cd'
  | 'owns_lp'
  | 'owns_cassette'
  | 'album_intro'
  | 'dominant_colors'
>;

const TASTE_SCORE_DUMMY = 78;

interface DashboardTodayAlbumProps {
  album: TodayAlbum | null;
  onAlbumClick: (albumId: number) => void;
}

export function DashboardTodayAlbum({ album, onAlbumClick }: DashboardTodayAlbumProps) {
  if (!album) return null;

  const title = album.album_name?.trim() || '앨범';
  const artist = album.artist?.trim() || '';
  const year = album.release_date?.trim().slice(0, 4) || '';
  const artistLine = [artist, year].filter(Boolean).join(' · ');
  const badges = [
    album.genre1?.trim(),
    album.genre2?.trim(),
    album.owns_lp ? 'LP' : null,
    album.owns_cd ? 'CD' : null,
    album.owns_cassette ? 'Cassette' : null,
  ].filter((badge): badge is string => !!badge);
  const intro = album.album_intro?.trim() || '';
  const introFirstSentence = intro.match(/^[\s\S]*?[.?!](?=\s|$)/)?.[0] ?? intro;
  const tintColor = normalizeDominantColors(album.dominant_colors)[0];

  return (
    <button
      type="button"
      onClick={() => onAlbumClick(album.id)}
      className="card-apple flex h-full w-full cursor-pointer flex-col gap-3 p-4 text-left transition-opacity hover:opacity-90"
      style={tintColor ? { background: `color-mix(in srgb, ${tintColor} 8%, var(--card-bg))` } : undefined}
      aria-label={`오늘의 앨범 ${title}`}
    >
      <p className="text-[15px] font-semibold opacity-80">오늘의 앨범</p>
      <div className="flex w-full items-center gap-3">
        <div
          className="relative size-16 shrink-0 overflow-hidden rounded-xl"
          style={{ boxShadow: 'var(--shadow)', border: '1px solid var(--border)' }}
        >
          {album.cover_image_url ? (
            <img
              src={album.cover_image_url}
              alt={title}
              width={64}
              height={64}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-xs opacity-50"
              style={{ background: 'var(--badge-bg)' }}
            >
              No Cover
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-bold leading-tight">{title}</p>
          {artistLine ? <p className="mt-1 truncate text-sm opacity-70">{artistLine}</p> : null}
        </div>
      </div>
      {badges.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span key={badge} className="badge-apple px-2 py-0.5 text-[11px] font-semibold">
              {badge}
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex w-full items-center gap-2" title="임시 값">
        <span className="shrink-0 text-xs opacity-70">취향 일치</span>
        <div
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full"
          style={{ background: 'var(--badge-bg)' }}
        >
          <div
            className="h-full rounded-full"
            style={{ width: `${TASTE_SCORE_DUMMY}%`, background: 'var(--accent)' }}
          />
        </div>
        <span className="shrink-0 text-sm font-bold tabular-nums">{TASTE_SCORE_DUMMY}</span>
      </div>
      {introFirstSentence ? (
        <div className="border-l-2 pl-3" style={{ borderColor: 'var(--accent)' }}>
          <p className="line-clamp-2 text-sm">{introFirstSentence}</p>
          <p className="mt-0.5 text-xs opacity-60">앨범 소개</p>
        </div>
      ) : null}
    </button>
  );
}
