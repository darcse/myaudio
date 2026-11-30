'use client';

import { useEffect, useState } from 'react';
import type { Album } from '@/app/albums/types';
import { albumHasAllTimeYear } from '@/app/albums/utils';
import {
  calcAlbumTasteScore,
  isTasteScoreExcludedAlbumType,
  type AlbumTasteScore,
} from '@/lib/albumTasteScore';
import {
  fetchAlbumListenStats,
  fetchArtistAllTimeCount,
  fetchArtistFavorite,
} from '@/lib/albumTasteScoreInputs';

export type AlbumTasteScoreAlbum = Pick<
  Album,
  'id' | 'artist' | 'album_type' | 'year' | 'owns_cd' | 'owns_lp' | 'owns_cassette'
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
  const excluded = album ? isTasteScoreExcludedAlbumType(album.album_type) : true;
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
    listenCount: listen.count,
    revisitMonths: listen.months,
    artistAllTimeCount: fetched.artistCount,
    isFavorite: fetched.isFavorite,
    ownsCd: album.owns_cd,
    ownsLp: album.owns_lp,
    ownsCassette: album.owns_cassette,
  });
}
