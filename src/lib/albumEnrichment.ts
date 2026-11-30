import { isClassicGenre } from '@/app/albums/utils';
import { buildCriticScoreSaved, type AlbumCriticScoreSaved } from '@/lib/albumCriticScore';
import { isTasteScoreExcludedAlbumType } from '@/lib/albumTasteScore';
import {
  fetchAlbumCriticRatings,
  generateAlbumIntroAndTags,
  pickAlbumMoodGroupName,
} from '@/lib/gemini';
import { moveAlbumBetweenMoodGroups } from '@/lib/albumMoodMembership';
import { createClient } from '@/lib/supabase/server';

export async function runAlbumIntroGeneration(
  albumId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: album, error: albumError } = await supabase
    .from('album')
    .select('id, artist, album_name, genre1, genre2, release_date, country')
    .eq('id', albumId)
    .single();

  if (albumError || !album) {
    return { ok: false, error: 'Album not found' };
  }

  const generated = await generateAlbumIntroAndTags(album);
  if (!generated) {
    return { ok: false, error: 'Generation failed' };
  }

  const { error: updateError } = await supabase
    .from('album')
    .update({
      audio_tags: generated.audio_tags.length ? generated.audio_tags : null,
      album_intro: generated.album_intro || null,
      ai_recommended_headphone_ids: null,
      ai_recommended_headphone_reason: null,
    })
    .eq('id', albumId);

  if (updateError) {
    return { ok: false, error: 'Update failed' };
  }

  return { ok: true };
}

export async function runAlbumMoodAssign(
  albumId: number,
): Promise<
  | { ok: true; mood_name: string; skipped?: boolean }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data: album, error: albumError } = await supabase
    .from('album')
    .select('id, artist, album_name, genre1, genre2, audio_tags, mood_name, mood_manually_set')
    .eq('id', albumId)
    .single();
  if (albumError || !album) {
    return { ok: false, error: 'Album not found' };
  }

  if ((album as { mood_manually_set?: boolean | null }).mood_manually_set === true) {
    const manualMood = String((album as { mood_name?: unknown }).mood_name ?? '').trim();
    if (manualMood) {
      return { ok: true, mood_name: manualMood, skipped: true };
    }
  }

  if (isClassicGenre((album as { genre1?: string | null }).genre1)) {
    console.log('[album-mood-assign]', { reason: 'classic_skip', albumId });
    return { ok: true, mood_name: '', skipped: true };
  }

  const { data: moodRows, error: moodError } = await supabase
    .from('album_mood_groups')
    .select('id, mood_name, album_ids')
    .order('id', { ascending: true });
  if (moodError) {
    return { ok: false, error: moodError.message };
  }

  const groups = moodRows ?? [];
  const moodNames = groups
    .map((r) => String((r as { mood_name?: unknown }).mood_name ?? '').trim())
    .filter(Boolean);
  if (moodNames.length === 0) {
    console.error('[album-mood-assign]', { reason: 'mood_groups_empty', albumId });
    return { ok: false, error: 'Mood groups not found' };
  }

  const existingMood = String((album as { mood_name?: unknown }).mood_name ?? '').trim();
  const alreadyInGroup = groups.some((g) => {
    const ids = (g as { album_ids?: unknown }).album_ids;
    return Array.isArray(ids) && ids.some((id) => Number(id) === albumId);
  });

  if (existingMood && alreadyInGroup) {
    return { ok: true, mood_name: existingMood, skipped: true };
  }

  const mood_name =
    existingMood && moodNames.includes(existingMood)
      ? existingMood
      : await pickAlbumMoodGroupName(album, moodNames);
  if (!mood_name) {
    return { ok: false, error: 'Mood classification failed' };
  }

  if (!existingMood) {
    const { error: moodColErr } = await supabase.from('album').update({ mood_name }).eq('id', albumId);
    if (moodColErr) {
      return { ok: false, error: moodColErr.message };
    }
  }

  const targetGroup = groups.find(
    (g) => String((g as { mood_name?: unknown }).mood_name ?? '').trim() === mood_name,
  ) as { id: number; album_ids: (number | string)[] } | undefined;

  if (!targetGroup) {
    return { ok: false, error: 'Mood group not found' };
  }

  const current = Array.isArray(targetGroup.album_ids) ? targetGroup.album_ids : [];
  const next = current.some((id) => Number(id) === albumId) ? current : [...current, albumId];
  if (next.length !== current.length) {
    const { error: groupErr } = await supabase
      .from('album_mood_groups')
      .update({ album_ids: next, updated_at: new Date().toISOString() })
      .eq('id', targetGroup.id);
    if (groupErr) {
      return { ok: false, error: groupErr.message };
    }
  }

  return { ok: true, mood_name };
}

export async function setAlbumMoodManually(
  albumId: number,
  moodName: string,
): Promise<{ ok: true; mood_name: string } | { ok: false; error: string }> {
  const trimmed = moodName.trim();
  if (!trimmed) {
    return { ok: false, error: 'mood_name required' };
  }

  const supabase = await createClient();
  const { data: album, error: albumError } = await supabase
    .from('album')
    .select('id')
    .eq('id', albumId)
    .single();
  if (albumError || !album) {
    return { ok: false, error: 'Album not found' };
  }

  const { data: moodRows, error: moodError } = await supabase
    .from('album_mood_groups')
    .select('id, mood_name, album_ids')
    .order('id', { ascending: true });
  if (moodError) {
    return { ok: false, error: moodError.message };
  }

  const groups = (moodRows ?? []) as { id: number; mood_name: string; album_ids: unknown }[];
  const moodNames = groups.map((g) => String(g.mood_name ?? '').trim()).filter(Boolean);
  if (!moodNames.includes(trimmed)) {
    return { ok: false, error: 'Invalid mood_name' };
  }

  const move = await moveAlbumBetweenMoodGroups(supabase, groups, albumId, trimmed);
  if (!move.ok) return move;

  const { error: updateError } = await supabase
    .from('album')
    .update({ mood_name: trimmed, mood_manually_set: true })
    .eq('id', albumId);
  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  return { ok: true, mood_name: trimmed };
}

export async function runAlbumCriticScore(
  albumId: number,
): Promise<
  { ok: true; skipped: true } | ({ ok: true; skipped?: false } & AlbumCriticScoreSaved) | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data: album, error: albumError } = await supabase
    .from('album')
    .select('id, artist, album_name, album_type, release_date')
    .eq('id', albumId)
    .single();
  if (albumError || !album) {
    return { ok: false, error: 'Album not found' };
  }

  if (isTasteScoreExcludedAlbumType(album.album_type)) {
    return { ok: true, skipped: true };
  }

  const fetched = await fetchAlbumCriticRatings(album);
  if (!fetched.ok) {
    return {
      ok: false,
      error: fetched.reason === 'no_grounding' ? 'No search grounding' : 'Generation failed',
    };
  }

  const saved = buildCriticScoreSaved(fetched.sources, fetched.model, fetched.grounding);

  const { error: updateError } = await supabase.from('album').update(saved).eq('id', albumId);
  if (updateError) {
    return { ok: false, error: 'Update failed' };
  }

  return { ok: true, ...saved };
}

async function runNewAlbumCriticScore(albumId: number): Promise<void> {
  try {
    const result = await runAlbumCriticScore(albumId);
    if (!result.ok) {
      console.error('[album-enrichment]', { step: 'critic_failed', albumId, error: result.error });
      return;
    }
    console.log('[album-enrichment]', {
      step: 'critic_ok',
      albumId,
      skipped: result.skipped === true,
    });
  } catch (error) {
    const err = error as { message?: string };
    console.error('[album-enrichment]', {
      step: 'critic_failed',
      albumId,
      error: (typeof err.message === 'string' && err.message ? err.message : String(error))
        .replace(/\s+/g, ' ')
        .slice(0, 300),
    });
  }
}

export async function runNewAlbumEnrichment(albumId: number): Promise<void> {
  await Promise.all([runNewAlbumIntroAndMood(albumId), runNewAlbumCriticScore(albumId)]);
}

async function runNewAlbumIntroAndMood(albumId: number): Promise<void> {
  const started = Date.now();
  console.log('[album-enrichment]', { step: 'start', albumId });

  const introStarted = Date.now();
  const intro = await runAlbumIntroGeneration(albumId);
  const introMs = Date.now() - introStarted;
  if (!intro.ok) {
    console.error('[album-enrichment]', {
      step: 'intro_failed',
      albumId,
      error: intro.error,
      introMs,
      totalMs: Date.now() - started,
    });
    return;
  }
  console.log('[album-enrichment]', { step: 'intro_ok', albumId, introMs });

  console.log('[album-enrichment]', { step: 'mood_start', albumId });
  const moodStarted = Date.now();
  const mood = await runAlbumMoodAssign(albumId);
  const moodMs = Date.now() - moodStarted;
  if (!mood.ok) {
    console.error('[album-enrichment]', {
      step: 'mood_failed',
      albumId,
      error: mood.error,
      moodMs,
      totalMs: Date.now() - started,
    });
    return;
  }
  console.log('[album-enrichment]', {
    step: 'mood_ok',
    albumId,
    mood_name: mood.mood_name,
    skipped: mood.skipped === true,
    moodMs,
    totalMs: Date.now() - started,
  });
}
