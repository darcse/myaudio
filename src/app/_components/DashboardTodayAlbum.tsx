/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useRef, useState } from 'react';
import { Headphones, Shuffle } from 'lucide-react';
import type { Album } from '@/app/albums/types';
import { normalizeDominantColors } from '@/lib/albumCoverColors';
import { useAlbumTasteScore } from '@/hooks/useAlbumTasteScore';
import { createClient } from '@/lib/supabase/client';

export type TodayAlbum = Pick<
  Album,
  | 'id'
  | 'album_name'
  | 'artist'
  | 'cover_image_url'
  | 'genre1'
  | 'genre2'
  | 'release_date'
  | 'album_type'
  | 'year'
  | 'all_time_tier'
  | 'owns_cd'
  | 'owns_lp'
  | 'owns_cassette'
  | 'ai_recommended_headphone_ids'
  | 'dominant_colors'
>;

interface RecommendedReceiver {
  id: number;
  brand: string | null;
  model: string | null;
  image_url: string | null;
}

interface DashboardTodayAlbumProps {
  album: TodayAlbum | null;
  canGenerate: boolean;
  onAlbumClick: (albumId: number) => void;
  onRandomClick: () => void;
}

export function DashboardTodayAlbum({
  album,
  canGenerate,
  onAlbumClick,
  onRandomClick,
}: DashboardTodayAlbumProps) {
  const albumId = album?.id ?? null;
  const registeredIds = (album?.ai_recommended_headphone_ids ?? []).slice(0, 2);
  const [generated, setGenerated] = useState<{ albumId: number; ids: number[] } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [fetched, setFetched] = useState<{ key: string; items: RecommendedReceiver[] } | null>(null);
  const attemptedAlbumIdRef = useRef<number | null>(null);
  const generatedIds = generated && generated.albumId === albumId ? generated.ids : [];
  const receiverIds = registeredIds.length > 0 ? registeredIds : generatedIds;
  const receiverKey = receiverIds.join(',');
  const receiversLoading = receiverIds.length > 0 && fetched?.key !== receiverKey;
  const receivers = fetched?.key === receiverKey ? fetched.items : [];
  const hasRegistered = registeredIds.length > 0;

  useEffect(() => {
    if (albumId == null || hasRegistered || !canGenerate) return;
    if (attemptedAlbumIdRef.current === albumId) return;
    attemptedAlbumIdRef.current = albumId;
    const storageKey = `today-album-recommend-${albumId}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, '1');
    } catch {}
    setGenerating(true);
    void (async () => {
      try {
        const res = await fetch('/api/album-headphone-recommend', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ albumId }),
        });
        if (!res.ok) return;
        const payload = (await res.json()) as { headphone_ids?: number[] };
        const ids = (payload.headphone_ids ?? []).slice(0, 2);
        if (ids.length > 0) setGenerated({ albumId, ids });
      } catch {
      } finally {
        setGenerating(false);
      }
    })();
  }, [albumId, hasRegistered, canGenerate]);

  const tasteScore = useAlbumTasteScore(album, { enabled: canGenerate });

  useEffect(() => {
    if (!receiverKey) return;
    let cancelled = false;
    const key = receiverKey;
    const ids = receiverKey.split(',').map(Number);
    void (async () => {
      try {
        const { data, error } = await createClient()
          .from('headfi')
          .select('id, brand, model, image_url')
          .in('id', ids);
        if (cancelled) return;
        const rows = error ? [] : ((data ?? []) as RecommendedReceiver[]);
        const items = ids
          .map((id) => rows.find((row) => row.id === id))
          .filter((row): row is RecommendedReceiver => !!row);
        setFetched({ key, items });
      } catch {
        if (!cancelled) setFetched({ key, items: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [receiverKey]);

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
  const showReceivers =
    receiverIds.length > 0 ? receiversLoading || receivers.length > 0 : generating;
  const tintColor = normalizeDominantColors(album.dominant_colors)[0];

  return (
    <div className="relative h-full">
    <button
      type="button"
      onClick={() => onAlbumClick(album.id)}
      className="card-glass flex h-full w-full cursor-pointer flex-col gap-3 p-4 text-left transition-opacity hover:opacity-90"
      style={
        tintColor
          ? {
              backgroundImage: `linear-gradient(color-mix(in srgb, color-mix(in srgb, ${tintColor} 35%, black) 8%, transparent), color-mix(in srgb, color-mix(in srgb, ${tintColor} 35%, black) 8%, transparent)), linear-gradient(145deg, var(--card-bg) 0%, var(--glass-end) 100%)`,
            }
          : undefined
      }
      aria-label={`오늘의 앨범 ${title}`}
    >
      <p className="pr-28 text-[15px] font-semibold opacity-80">오늘의 앨범</p>
      <div className="flex w-full items-center gap-3">
        <div
          className="relative size-20 shrink-0 overflow-hidden rounded-xl"
          style={{ boxShadow: 'var(--shadow)', border: '1px solid var(--border)' }}
        >
          {album.cover_image_url ? (
            <img
              src={album.cover_image_url}
              alt={title}
              width={80}
              height={80}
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
          {badges.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {badges.map((badge) => (
                <span
                  key={badge}
                  className="rounded-md border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] px-2 py-0.5 text-[10.5px] opacity-70"
                >
                  {badge}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {tasteScore ? (
        <div className="w-full rounded-2xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs opacity-60">취향 점수</span>
            <span className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--gold)' }}>
              {tasteScore.total}
              <span className="text-[10px] font-normal opacity-60"> / 100</span>
            </span>
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
            style={{ background: 'var(--border)' }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${tasteScore.total}%`,
                background: 'linear-gradient(90deg, var(--accent), var(--gold))',
              }}
            />
          </div>
        </div>
      ) : null}
      {showReceivers ? (
        <div className="grid w-full grid-cols-2 gap-2">
          {receiverIds.length === 0 ? (
            <p className="col-span-2 flex h-[46px] items-center text-xs opacity-60">
              추천 리시버를 찾는 중…
            </p>
          ) : receiversLoading ? (
            receiverIds.map((id) => <div key={id} className="h-[46px]" aria-hidden />)
          ) : (
            receivers.map((receiver) => (
              <div
                key={receiver.id}
                className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] p-2"
              >
                <div
                  className="flex size-[30px] shrink-0 items-center justify-center overflow-hidden rounded-lg"
                  style={{ background: 'var(--badge-bg)' }}
                >
                  {receiver.image_url ? (
                    <img src={receiver.image_url} alt="" className="size-full object-contain" />
                  ) : (
                    <Headphones className="size-4 opacity-40" strokeWidth={1.5} aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">
                    {[receiver.brand, receiver.model].filter(Boolean).join(' ')}
                  </p>
                  <p className="text-[10.5px]" style={{ color: 'var(--accent)' }}>
                    추천 리시버
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}
    </button>
    <button
      type="button"
      onClick={onRandomClick}
      className="absolute right-4 top-4 inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold leading-none transition-opacity hover:opacity-80"
      style={{ color: 'var(--accent)' }}
      aria-label="랜덤 추천"
    >
      <Shuffle className="size-3.5 opacity-80" strokeWidth={1.75} aria-hidden />
      랜덤 추천
    </button>
    </div>
  );
}
