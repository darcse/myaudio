import { createClient } from '@/lib/supabase/client';
import { ensureArtistRecord } from './ensureArtistRecord';

export async function setArtistFavorite(artistName: string, isFavorite: boolean): Promise<boolean> {
  const record = await ensureArtistRecord(artistName);
  if (!record) return false;
  const { error } = await createClient()
    .from('artists')
    .update({ is_favorite: isFavorite })
    .eq('id', record.id);
  return !error;
}
