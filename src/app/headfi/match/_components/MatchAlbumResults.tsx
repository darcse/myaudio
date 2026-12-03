/* eslint-disable @next/next/no-img-element */
'use client';

import { Disc3 } from 'lucide-react';
import type { Album } from '@/app/albums/types';

export type MatchAlbumResultItem = {
  album_id: number;
  reason: string;
  album: Album;
};

type MatchAlbumResultsProps = {
  results: MatchAlbumResultItem[];
  contextLabel: string;
  onOpenAlbum: (albumId: number) => void;
};

function RankBadge({ rank, large }: { rank: number; large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md font-bold tabular-nums ${
        large ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[10px]'
      }`}
      style={{
        background: rank === 1 ? 'var(--accent)' : 'var(--badge-bg)',
        color: rank === 1 ? 'var(--accent-fg)' : 'var(--foreground)',
        border: rank === 1 ? 'none' : '1px solid var(--border)',
      }}
    >
      #{rank}
    </span>
  );
}

function TagChips({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, 2).map((tag) => (
        <span
          key={tag}
          className="rounded-md px-2 py-0.5 text-[10px] font-medium"
          style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
        >
          {tag}
        </span>
      ))}
    </div>
  );
}

export function MatchAlbumResults({ results, contextLabel, onOpenAlbum }: MatchAlbumResultsProps) {
  const top = results[0];
  const rest = results.slice(1, 5);
  if (!top) return null;

  return (
    <section className="mt-12 border-t pt-10" style={{ borderColor: 'var(--border)' }}>
      <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="section-title text-lg">추천 앨범</h2>
        <p className="text-xs opacity-60">{contextLabel}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={() => onOpenAlbum(top.album_id)}
            className="card-apple flex h-full w-full flex-col gap-4 p-4 text-left transition-opacity hover:opacity-95"
          >
            <div
              className="relative aspect-square w-full overflow-hidden rounded-xl"
              style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
            >
              {top.album.cover_image_url ? (
                <img
                  src={top.album.cover_image_url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Disc3 className="size-16 opacity-40" strokeWidth={1.25} />
                </div>
              )}
              <div className="absolute left-3 top-3">
                <RankBadge rank={1} large />
              </div>
            </div>
            <TagChips tags={Array.isArray(top.album.audio_tags) ? top.album.audio_tags : []} />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold leading-tight">{top.album.artist || '—'}</p>
              <p className="mt-1 truncate text-sm opacity-80">{top.album.album_name}</p>
              <p className="mt-3 text-sm leading-relaxed opacity-70 whitespace-pre-line">{top.reason}</p>
            </div>
          </button>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-1 lg:grid-rows-4">
          {rest.map((item, index) => {
            const rank = index + 2;
            return (
              <li key={item.album_id} className="h-full">
                <button
                  type="button"
                  onClick={() => onOpenAlbum(item.album_id)}
                  className="card-apple flex h-full w-full gap-3 p-3 text-left lg:items-center lg:gap-4 lg:p-4 transition-opacity hover:opacity-95"
                >
                  <div
                    className="relative h-[72px] w-[72px] shrink-0 lg:h-24 lg:w-24 overflow-hidden rounded-lg"
                    style={{ border: '1px solid var(--border)', background: 'var(--badge-bg)' }}
                  >
                    {item.album.cover_image_url ? (
                      <img
                        src={item.album.cover_image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Disc3 className="size-7 opacity-40" strokeWidth={1.25} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1">
                      <RankBadge rank={rank} />
                    </div>
                    <p className="truncate text-sm font-semibold">{item.album.artist || '—'}</p>
                    <p className="truncate text-xs opacity-80">{item.album.album_name}</p>
                    <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed opacity-70 whitespace-pre-line">
                      {item.reason}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
