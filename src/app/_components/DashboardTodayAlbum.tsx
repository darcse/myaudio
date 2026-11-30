/* eslint-disable @next/next/no-img-element */
'use client';

import type { Album } from '@/app/albums/types';

export type TodayAlbum = Pick<
  Album,
  'id' | 'album_name' | 'artist' | 'cover_image_url' | 'genre1' | 'genre2'
>;

interface DashboardTodayAlbumProps {
  album: TodayAlbum | null;
  onAlbumClick: (albumId: number) => void;
}

export function DashboardTodayAlbum({ album, onAlbumClick }: DashboardTodayAlbumProps) {
  if (!album) return null;

  const title = album.album_name?.trim() || '앨범';
  const genres = [album.genre1, album.genre2]
    .map((genre) => genre?.trim())
    .filter((genre): genre is string => !!genre);

  return (
    <button
      type="button"
      onClick={() => onAlbumClick(album.id)}
      className="card-apple mb-8 flex w-full cursor-pointer items-center gap-4 p-4 text-left transition-opacity hover:opacity-90 sm:gap-5"
      aria-label={`오늘의 앨범 ${title}`}
    >
      <div
        className="relative size-24 shrink-0 overflow-hidden rounded-xl sm:size-32"
        style={{ boxShadow: 'var(--shadow)', border: '1px solid var(--border)' }}
      >
        {album.cover_image_url ? (
          <img
            src={album.cover_image_url}
            alt={title}
            width={128}
            height={128}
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
        <p className="text-[15px] font-semibold opacity-80">오늘의 앨범</p>
        <p className="mt-1 line-clamp-2 text-xl font-bold leading-tight sm:text-2xl">{title}</p>
        {album.artist ? (
          <p className="mt-1 truncate text-sm opacity-70">{album.artist}</p>
        ) : null}
        {genres.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {genres.map((genre) => (
              <span key={genre} className="badge-apple px-2 py-0.5 text-[11px] font-semibold">
                {genre}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </button>
  );
}
