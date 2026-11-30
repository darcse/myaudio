'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Album } from '@/app/albums/types';
import type { Headfi } from '@/app/headfi/types';
import type { MonthlyListenAlbum } from './DashboardContent';

type JoinedAlbum = {
  id: number;
  album_name: string;
  artist: string | null;
  cover_image_url: string | null;
};

type MonthlyListenJoinRow = {
  album_id: number | null;
  listened_at: string | null;
  created_at: string | null;
  album: JoinedAlbum | JoinedAlbum[] | null;
};

function resolveJoinedAlbum(album: MonthlyListenJoinRow['album']): JoinedAlbum | null {
  if (!album) return null;
  if (Array.isArray(album)) return album[0] ?? null;
  return album;
}

function buildMonthlyListenAlbums(rows: MonthlyListenJoinRow[]): MonthlyListenAlbum[] {
  const listenCountByAlbumId = new Map<number, number>();
  const orderedRows = [...rows].sort((a, b) => {
    const aCreated = a.created_at?.trim() ?? '';
    const bCreated = b.created_at?.trim() ?? '';
    if (aCreated !== bCreated) return bCreated.localeCompare(aCreated);
    const aId = a.album_id ?? 0;
    const bId = b.album_id ?? 0;
    return bId - aId;
  });

  for (const row of orderedRows) {
    const album = resolveJoinedAlbum(row.album);
    if (!album || !Number.isInteger(album.id)) continue;
    listenCountByAlbumId.set(album.id, (listenCountByAlbumId.get(album.id) ?? 0) + 1);
  }

  const result: MonthlyListenAlbum[] = [];
  const seenAlbumIds = new Set<number>();

  for (const row of orderedRows) {
    const album = resolveJoinedAlbum(row.album);
    if (!album || !Number.isInteger(album.id) || seenAlbumIds.has(album.id)) continue;
    seenAlbumIds.add(album.id);
    result.push({
      id: album.id,
      album_name: String(album.album_name ?? ''),
      artist: album.artist ?? null,
      cover_image_url: album.cover_image_url ?? null,
      listenCount: listenCountByAlbumId.get(album.id) ?? 1,
      lastListenedAt: row.listened_at ?? null,
    });
    if (result.length >= 6) break;
  }

  return result;
}

export function useDashboardBelowFold(enabled: boolean, refreshKey: number) {
  const [monthlyListenAlbums, setMonthlyListenAlbums] = useState<MonthlyListenAlbum[]>([]);
  const [recentAlbums, setRecentAlbums] = useState<Album[]>([]);
  const [recentHeadfi, setRecentHeadfi] = useState<Headfi[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const load = async () => {
      let nextMonthlyListenAlbums: MonthlyListenAlbum[] = [];
      let nextRecentAlbums: Album[] = [];
      let nextRecentHeadfi: Headfi[] = [];
      try {
        const supabase = createClient();
        const [recentListenRes, recentAlbumsRes, recentHeadfiRes] = await Promise.all([
          supabase
            .from('album_listen_history')
            .select('album_id, listened_at, created_at, album:album_id(id, album_name, artist, cover_image_url)')
            .order('created_at', { ascending: false, nullsFirst: false })
            .limit(80),
          supabase
            .from('album')
            .select('id,album_name,artist,cover_image_url,created_at')
            .order('created_at', { ascending: false })
            .limit(2),
          supabase
            .from('headfi')
            .select('id,brand,model,image_url,purchase_date')
            .order('purchase_date', { ascending: false, nullsFirst: false })
            .limit(2),
        ]);
        nextMonthlyListenAlbums = buildMonthlyListenAlbums(
          (recentListenRes.data ?? []) as unknown as MonthlyListenJoinRow[],
        );
        nextRecentAlbums = (recentAlbumsRes.data ?? []) as Album[];
        nextRecentHeadfi = (recentHeadfiRes.data ?? []) as Headfi[];
      } catch {
        nextMonthlyListenAlbums = [];
        nextRecentAlbums = [];
        nextRecentHeadfi = [];
      }
      if (cancelled) return;
      setMonthlyListenAlbums(nextMonthlyListenAlbums);
      setRecentAlbums(nextRecentAlbums);
      setRecentHeadfi(nextRecentHeadfi);
      setLoaded(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, refreshKey]);

  return { monthlyListenAlbums, recentAlbums, recentHeadfi, loaded };
}
