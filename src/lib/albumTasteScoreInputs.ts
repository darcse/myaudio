import { albumHasAllTimeYear } from '@/app/albums/utils';
import { countListenMonths, isTasteScoreExcludedAlbumType } from '@/lib/albumTasteScore';
import { createClient } from '@/lib/supabase/client';

interface ArtistAlbumRow {
  id: number;
  year: string[] | null;
  album_type: string | null;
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
