import { formatFrInterpretationForPrompt } from '@/lib/headfiAlbumMatch';
import { extractUnconfirmedItems } from '@/lib/headfiNotes';
import { parseHeadfiReviewSources } from '@/lib/headfiReviewSources';
import { pickHeadfiSoundScores, type HeadfiSoundScores } from '@/lib/headfiSoundScores';

export const HEADFI_SOUND_ANALYSIS_SELECT =
  'id, brand, model, category, type1, type2, impedance, db1, db2, unit, volume, volume_type, bass_quantity, bass_depth, bass_control, midrange_body, treble_airiness, treble_smoothness, resolution, dynamic_range, separation, soundstage, imaging, musicality, listening_comfort, trait_warmth, trait_brightness, trait_vocal_position, trait_bass_decay, fr_interpretation, ai_review_summary, ai_review_sources';

export type HeadfiSoundAnalysisRow = HeadfiSoundScores & {
  id?: number;
  brand?: string | null;
  model?: string | null;
  category?: string | null;
  type1?: string | null;
  type2?: string | null;
  impedance?: number | null;
  db1?: number | null;
  db2?: number | null;
  unit?: string | null;
  volume?: string | null;
  volume_type?: string | null;
  fr_interpretation?: string | null;
  ai_review_summary?: string | null;
  ai_review_sources?: unknown;
};

export type HeadfiSoundAnalysisInput = HeadfiSoundScores & {
  type1?: string | null;
  type2?: string | null;
  impedance?: number | null;
  db1?: number | null;
  db2?: number | null;
  unit?: string | null;
  volume?: string | null;
  volume_type?: string | null;
  fr_interpretation_block?: string | null;
  review_summary?: string | null;
  review_sources?: { title: string; url: string }[];
  unconfirmed_items?: string | null;
};

export function buildHeadfiSoundAnalysisInput(
  row: HeadfiSoundAnalysisRow,
  noteContent: string | null,
): HeadfiSoundAnalysisInput {
  const unconfirmedItems = noteContent ? extractUnconfirmedItems(noteContent) : null;
  return {
    ...pickHeadfiSoundScores(row),
    type1: row.type1,
    type2: row.type2,
    impedance: row.impedance,
    db1: row.db1,
    db2: row.db2,
    unit: row.unit,
    volume: row.volume,
    volume_type: row.volume_type,
    fr_interpretation_block: formatFrInterpretationForPrompt(row.fr_interpretation),
    review_summary: typeof row.ai_review_summary === 'string' ? row.ai_review_summary : null,
    review_sources: parseHeadfiReviewSources(row.ai_review_sources),
    unconfirmed_items: unconfirmedItems,
  };
}
