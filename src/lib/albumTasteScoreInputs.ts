import { albumHasAllTimeYear } from '@/app/albums/utils';
import { isTasteScoreExcludedAlbumType } from '@/lib/albumTasteScore';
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
