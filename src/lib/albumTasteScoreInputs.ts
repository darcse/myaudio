import type { Album } from '@/app/albums/types';
import { albumHasAllTimeYear, isClassicGenre } from '@/app/albums/utils';
import {
  calcAlbumTasteScore,
  countListenMonths,
  isTasteScoreEligibleAlbumType,
  isTasteScoreExcludedAlbumType,
} from '@/lib/albumTasteScore';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';

interface ArtistAlbumRow {
  id: number;
  year?: string[] | null;
  album_type?: string | null;
}

export function isTasteScoreExcludedAlbum(album: {
  album_type: string | null | undefined;
  genre1: string | null | undefined;
}): boolean {
  return !isTasteScoreEligibleAlbumType(album.album_type) || isClassicGenre(album.genre1);
}

export function countArtistAllTimeAlbums(
  selfId: number,
  rows: readonly ArtistAlbumRow[],
): number {
  return rows.filter(
    (row) =>
      row.id !== selfId &&
      !isTasteScoreExcludedAlbumType(row.album_type) &&
      albumHasAllTimeYear(row.year),
  ).length;
}

export async function fetchArtistAllTimeCount(album: {
  id: number;
  artist: string | null;
}): Promise<number | null> {
  const artist = album.artist?.trim();
  if (!artist) return 0;
  const { data, error } = await createClient()
    .from('album')
    .select('id, year, album_type')
    .eq('artist', album.artist as string)
    .neq('id', album.id);
  if (error) return null;
  return countArtistAllTimeAlbums(album.id, (data ?? []) as ArtistAlbumRow[]);
}

export async function fetchArtistFavorite(artist: string | null): Promise<boolean | null> {
  const name = artist?.trim();
  if (!name) return false;
  const { data, error } = await createClient()
    .from('artists')
    .select('is_favorite')
    .eq('artist_name', name)
    .maybeSingle();
  if (error) return null;
  return data?.is_favorite === true;
}

export async function fetchAlbumListenStats(
  albumId: number,
): Promise<{ count: number; months: number } | null> {
  const { data, error } = await createClient()
    .from('album_listen_history')
    .select('listened_at')
    .eq('album_id', albumId);
  if (error || !data) return null;
  return {
    count: data.length,
    months: countListenMonths(data.map((row) => row.listened_at as string | null)),
  };
}

export interface TasteScoreBatchInputs {
  listenDatesByAlbum: Map<number, string[]>;
  favoriteArtists: Set<string>;
}

export async function fetchTasteScoreBatchInputs(): Promise<TasteScoreBatchInputs | null> {
  const client = createClient();
  const [listenRes, artistRes] = await Promise.all([
    fetchAllRows<{ album_id: number; listened_at: string | null }>(({ countExact }) =>
      client
        .from('album_listen_history')
        .select('album_id, listened_at', selectCountOptions(countExact)),
    ),
    fetchAllRows<{ artist_name: string | null; is_favorite: boolean | null }>(({ countExact }) =>
      client.from('artists').select('artist_name, is_favorite', selectCountOptions(countExact)),
    ),
  ]);
  if (listenRes.error || artistRes.error) return null;
  const listenDatesByAlbum = new Map<number, string[]>();
  for (const row of listenRes.data) {
    const dates = listenDatesByAlbum.get(row.album_id);
    if (dates) dates.push(row.listened_at ?? '');
    else listenDatesByAlbum.set(row.album_id, [row.listened_at ?? '']);
  }
  const favoriteArtists = new Set<string>();
  for (const row of artistRes.data) {
    const name = row.artist_name?.trim();
    if (name && row.is_favorite === true) favoriteArtists.add(name);
  }
  return { listenDatesByAlbum, favoriteArtists };
}

export function buildAlbumTasteScoreTotals(
  library: readonly Album[],
  inputs: TasteScoreBatchInputs,
): Map<number, number> {
  const albumsByArtist = new Map<string, Album[]>();
  for (const album of library) {
    if (!album.artist?.trim()) continue;
    const group = albumsByArtist.get(album.artist);
    if (group) group.push(album);
    else albumsByArtist.set(album.artist, [album]);
  }
  const totals = new Map<number, number>();
  for (const album of library) {
    if (isTasteScoreExcludedAlbum(album)) continue;
    const artist = album.artist?.trim() ?? '';
    const listenDates = inputs.listenDatesByAlbum.get(album.id) ?? [];
    const score = calcAlbumTasteScore({
      hasAllTime: albumHasAllTimeYear(album.year),
      allTimeTier: album.all_time_tier,
      listenCount: listenDates.length,
      albumType: album.album_type,
      revisitMonths: countListenMonths(listenDates),
      artistAllTimeCount: artist
        ? countArtistAllTimeAlbums(album.id, albumsByArtist.get(album.artist as string) ?? [])
        : 0,
      isFavorite: !!artist && inputs.favoriteArtists.has(artist),
      ownsCd: album.owns_cd,
      ownsLp: album.owns_lp,
      ownsCassette: album.owns_cassette,
    });
    totals.set(album.id, score.total);
  }
  return totals;
}
