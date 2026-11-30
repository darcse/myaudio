/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useRef, useState } from 'react';
import { Headphones } from 'lucide-react';
import type { Album } from '@/app/albums/types';
import { albumHasAllTimeYear } from '@/app/albums/utils';
import { normalizeDominantColors } from '@/lib/albumCoverColors';
import {
  calcAlbumTasteScore,
  countListenMonths,
  isTasteScoreExcludedAlbumType,
} from '@/lib/albumTasteScore';
import { fetchArtistAllTimeCount } from '@/lib/albumTasteScoreInputs';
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
  | 'owns_cd'
  | 'owns_lp'
  | 'owns_cassette'
  | 'manual_recommended_headphone_ids'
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
}

export function DashboardTodayAlbum({ album, canGenerate, onAlbumClick }: DashboardTodayAlbumProps) {
  const albumId = album?.id ?? null;
  const manualIds = album?.manual_recommended_headphone_ids ?? [];
  const registeredIds = (manualIds.length > 0 ? manualIds : (album?.ai_recommended_headphone_ids ?? [])).slice(0, 2);
  const [generated, setGenerated] = useState<{ albumId: number; ids: number[] } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [fetched, setFetched] = useState<{ key: string; items: RecommendedReceiver[] } | null>(null);
  const [listenStats, setListenStats] = useState<{
    albumId: number;
    count: number;
    months: number;
  } | null>(null);
  const [artistAllTime, setArtistAllTime] = useState<{ albumId: number; count: number } | null>(null);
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

  useEffect(() => {
    if (albumId == null || !canGenerate) return;
    let cancelled = false;
    void (async () => {
      try {
        const { data, error } = await createClient()
          .from('album_listen_history')
          .select('listened_at')
          .eq('album_id', albumId);
        if (cancelled || error || !data) return;
        setListenStats({
          albumId,
          count: data.length,
          months: countListenMonths(data.map((row) => row.listened_at as string | null)),
        });
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, canGenerate]);

  const artistName = album?.artist ?? null;

  useEffect(() => {
    if (albumId == null || !canGenerate) return;
    let cancelled = false;
    void (async () => {
      try {
        const count = await fetchArtistAllTimeCount({ id: albumId, artist: artistName });
        if (cancelled || count == null) return;
        setArtistAllTime({ albumId, count });
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [albumId, artistName, canGenerate]);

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
  const tasteScore =
    !isTasteScoreExcludedAlbumType(album.album_type) &&
    canGenerate &&
    listenStats?.albumId === album.id &&
    artistAllTime?.albumId === album.id
      ? calcAlbumTasteScore({
          hasAllTime: albumHasAllTimeYear(album.year),
          listenCount: listenStats.count,
          revisitMonths: listenStats.months,
          artistAllTimeCount: artistAllTime.count,
          ownsCd: album.owns_cd,
          ownsLp: album.owns_lp,
          ownsCassette: album.owns_cassette,
        })
      : null;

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
      {tasteScore ? (
        <div className="flex w-full items-center gap-2">
          <span className="shrink-0 text-xs opacity-70">취향 점수</span>
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full"
            style={{ background: 'var(--badge-bg)' }}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${tasteScore.total}%`, background: 'var(--accent)' }}
            />
          </div>
          <span className="shrink-0 text-sm font-bold tabular-nums">{tasteScore.total}</span>
        </div>
      ) : null}
      {showReceivers ? (
        <div className="flex w-full flex-col gap-1.5">
          <p className="text-xs opacity-60">추천 리시버</p>
          {receiverIds.length === 0 ? (
            <p className="flex h-6 items-center text-xs opacity-60">추천 리시버를 찾는 중…</p>
          ) : receiversLoading ? (
            receiverIds.map((id) => <div key={id} className="h-6" aria-hidden />)
          ) : (
            receivers.map((receiver) => (
              <div key={receiver.id} className="flex h-6 min-w-0 items-center gap-2">
                <div
                  className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md"
                  style={{ background: 'var(--badge-bg)' }}
                >
                  {receiver.image_url ? (
                    <img src={receiver.image_url} alt="" className="size-full object-contain" />
                  ) : (
                    <Headphones className="size-3.5 opacity-40" strokeWidth={1.5} aria-hidden />
                  )}
                </div>
                <p className="min-w-0 flex-1 truncate text-sm">
                  {[receiver.brand, receiver.model].filter(Boolean).join(' ')}
                </p>
              </div>
            ))
          )}
        </div>
      ) : null}
    </button>
  );
}
