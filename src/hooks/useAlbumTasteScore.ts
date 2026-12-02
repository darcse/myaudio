'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Album } from '@/app/albums/types';
import { albumHasAllTimeYear } from '@/app/albums/utils';
import { calcAlbumTasteScore, type AlbumTasteScore } from '@/lib/albumTasteScore';
import {
  buildAlbumTasteScoreTotals,
  fetchAlbumListenStats,
  fetchArtistAllTimeCount,
  fetchArtistFavorite,
  fetchTasteScoreBatchInputs,
  isTasteScoreExcludedAlbum,
  type TasteScoreBatchInputs,
} from '@/lib/albumTasteScoreInputs';

export type AlbumTasteScoreAlbum = Pick<
  Album,
  | 'id'
  | 'artist'
  | 'genre1'
  | 'album_type'
  | 'year'
  | 'all_time_tier'
  | 'owns_cd'
  | 'owns_lp'
  | 'owns_cassette'
>;

export interface AlbumListenStats {
  count: number;
  months: number;
}

interface UseAlbumTasteScoreOptions {
  enabled: boolean;
  listenStats?: AlbumListenStats | null;
}

interface FetchedInputs {
  key: string;
  artistCount: number;
  isFavorite: boolean;
  listenStats: AlbumListenStats | null;
}

export function useAlbumTasteScore(
  album: AlbumTasteScoreAlbum | null,
  { enabled, listenStats }: UseAlbumTasteScoreOptions,
): AlbumTasteScore | null {
  const albumId = album?.id ?? null;
  const artist = album?.artist ?? null;
  const excluded = album ? isTasteScoreExcludedAlbum(album) : true;
  const active = enabled && albumId != null && !excluded;
  const fetchListen = listenStats === undefined;
  const key = `${albumId}:${artist ?? ''}`;
  const [fetched, setFetched] = useState<FetchedInputs | null>(null);

  useEffect(() => {
    if (!active || albumId == null) return;
    let cancelled = false;
    void (async () => {
      try {
        const [artistCount, isFavorite, ownListenStats] = await Promise.all([
          fetchArtistAllTimeCount({ id: albumId, artist }),
          fetchArtistFavorite(artist),
          fetchListen ? fetchAlbumListenStats(albumId) : Promise.resolve(null),
        ]);
        if (cancelled || artistCount == null || isFavorite == null) return;
        if (fetchListen && !ownListenStats) return;
        setFetched({ key, artistCount, isFavorite, listenStats: ownListenStats });
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [active, albumId, artist, fetchListen, key]);

  const listen = fetchListen ? fetched?.listenStats : listenStats;
  if (!album || !active || fetched?.key !== key || !listen) return null;
  return calcAlbumTasteScore({
    hasAllTime: albumHasAllTimeYear(album.year),
    allTimeTier: album.all_time_tier,
    listenCount: listen.count,
    albumType: album.album_type,
    revisitMonths: listen.months,
    artistAllTimeCount: fetched.artistCount,
    isFavorite: fetched.isFavorite,
    ownsCd: album.owns_cd,
    ownsLp: album.owns_lp,
    ownsCassette: album.owns_cassette,
  });
}

export function useAlbumTasteScoreTotals(
  library: readonly Album[],
  active: boolean,
): { totals: Map<number, number> | null; pending: boolean } {
  const [inputs, setInputs] = useState<TasteScoreBatchInputs | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void (async () => {
      try {
        const next = await fetchTasteScoreBatchInputs();
        if (cancelled) return;
        setInputs(next);
        setFailed(next == null);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active]);

  const totals = useMemo(
    () => (active && inputs ? buildAlbumTasteScoreTotals(library, inputs) : null),
    [active, inputs, library],
  );
  return { totals, pending: active && !inputs && !failed };
}
