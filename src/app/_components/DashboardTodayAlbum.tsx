/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useRef, useState } from 'react';
import { Headphones, Shuffle } from 'lucide-react';
import type { Album } from '@/app/albums/types';
import { normalizeDominantColors } from '@/lib/albumCoverColors';
import { useAlbumTasteScore } from '@/hooks/useAlbumTasteScore';
import { createClient } from '@/lib/supabase/client';

const METER_TICK_COUNT = 36;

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
  | 'album_intro'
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
  const intro = album.album_intro?.trim() || '';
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
  const litTicks = tasteScore ? Math.round((tasteScore.total / 100) * METER_TICK_COUNT) : 0;

  return (
    <div className="relative h-full">
    <button
      type="button"
      onClick={() => onAlbumClick(album.id)}
      className="flex h-full w-full cursor-pointer flex-col gap-4 text-left transition-opacity hover:opacity-90"
      aria-label={`오늘의 앨범 ${title}`}
    >
      <p className="home-label pr-28 text-[17px] font-semibold leading-none">오늘의 앨범</p>
      <div className="flex w-full flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
        <div
          className="relative isolate w-full max-w-[414px] shrink-0 sm:w-[46%]"
        >
          {tintColor ? (
            <div
              className="pointer-events-none absolute inset-0 -z-10 rounded-full blur-3xl"
              style={{ background: `color-mix(in srgb, ${tintColor} 30%, transparent)` }}
              aria-hidden
            />
          ) : null}
          <div
            className="home-vinyl absolute bottom-[4%] right-0 top-[4%] aspect-square"
            aria-hidden
          />
          <div
            className="relative aspect-square w-[82%] overflow-hidden rounded-[4px]"
            style={{
              boxShadow: '0 18px 30px rgba(0, 0, 0, 0.35)',
              border: '1px solid var(--border)',
            }}
          >
            {album.cover_image_url ? (
              <img
                src={album.cover_image_url}
                alt={title}
                width={340}
                height={340}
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
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 text-[26px] font-bold leading-[1.08] tracking-tight [overflow-wrap:anywhere] sm:text-[30px] lg:text-[36px]">
            {title}
          </p>
          {artistLine ? <p className="mt-2 truncate text-base opacity-70">{artistLine}</p> : null}
          {badges.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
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
          {tasteScore ? (
            <div className="mt-5 w-full">
              <div className="flex items-baseline justify-between">
                <span className="text-xs opacity-60">취향 점수</span>
                <span className="text-[32px] font-bold leading-none tabular-nums">
                  {tasteScore.total}
                  <span className="text-xs font-normal opacity-60"> / 100</span>
                </span>
              </div>
              <div className="mt-2 flex h-5 items-center justify-between gap-1" aria-hidden>
                {Array.from({ length: METER_TICK_COUNT }, (_, index) => {
                  const lit = index < litTicks;
                  const peak = index === litTicks - 1;
                  return (
                    <i
                      key={index}
                      className={`block max-w-[3px] flex-1 rounded-[1px] ${
                        peak ? 'h-[19px]' : index % 5 === 0 ? 'h-3.5' : 'h-2'
                      }`}
                      style={{
                        background: lit
                          ? 'var(--gold)'
                          : 'color-mix(in srgb, var(--foreground) 22%, transparent)',
                        boxShadow: peak
                          ? '0 0 10px 2px color-mix(in srgb, var(--gold) 60%, transparent)'
                          : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ) : null}
          {showReceivers ? (
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              {receiverIds.length === 0 ? (
                <p className="col-span-2 flex h-[58px] items-center text-xs opacity-60">
                  추천 리시버를 찾는 중…
                </p>
              ) : receiversLoading ? (
                receiverIds.map((id) => <div key={id} className="h-[58px]" aria-hidden />)
              ) : (
                receivers.map((receiver) => (
                  <div
                    key={receiver.id}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] p-2"
                  >
                    <div
                      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg"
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
                        {receiver.model}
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
        </div>
      </div>
      {intro ? (
        <div className="hidden w-full border-t border-[var(--border)] pt-4 lg:block">
          <p className="text-xs opacity-60">앨범 소개</p>
          <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed opacity-80">{intro}</p>
        </div>
      ) : null}
    </button>
    <button
      type="button"
      onClick={onRandomClick}
      className="absolute right-0 top-0.5 inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold leading-none transition-opacity hover:opacity-80"
      style={{ color: 'var(--accent)' }}
      aria-label="랜덤 추천"
    >
      <Shuffle className="size-3.5 opacity-80" strokeWidth={1.75} aria-hidden />
      랜덤 추천
    </button>
    </div>
  );
}
