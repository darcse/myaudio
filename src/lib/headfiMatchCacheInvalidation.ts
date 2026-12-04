import {
  isDacAmpDapCategory,
  isWiredHeadphoneEarphoneCategory,
} from '@/lib/headfiMatchScore';

type HeadfiMatchRow = Record<string, unknown>;

const WIRED_HP_IEM_MATCH_FIELDS = [
  'category',
  'status2',
  'type1',
  'type2',
  'impedance',
  'connector',
  'db1',
  'bass_quantity',
  'bass_depth',
  'midrange_body',
  'treble_smoothness',
  'treble_airiness',
  'resolution',
  'separation',
  'soundstage',
  'imaging',
  'bass_control',
  'dynamic_range',
  'musicality',
  'listening_comfort',
  'trait_warmth',
  'trait_brightness',
  'trait_vocal_position',
  'trait_bass_decay',
  'ai_sound_analysis',
  'fr_interpretation',
  'recommended_genres',
] as const;

const DAC_AMP_DAP_MATCH_FIELDS = [
  'category',
  'status2',
  'amp_type',
  'chipset',
  'output_impedance',
  'vrms_bal',
  'vrms_single',
  'trait_warmth',
  'trait_brightness',
  'trait_vocal_position',
  'trait_bass_decay',
] as const;

function normalizeScalar(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'string') return value.trim();
  return String(value).trim();
}

function normalizeGenres(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value
    .map((item) => String(item).trim())
    .filter(Boolean)
    .join('\u0001');
}

function normalizeField(field: string, value: unknown): string {
  if (field === 'recommended_genres') return normalizeGenres(value);
  return normalizeScalar(value);
}

function isDacAmpDapOrSourceCategory(category: string): boolean {
  return isDacAmpDapCategory(category) || category === 'Source';
}

function matchFieldsForCategory(category: unknown): readonly string[] {
  const cat = typeof category === 'string' ? category : '';
  if (isWiredHeadphoneEarphoneCategory(cat)) return WIRED_HP_IEM_MATCH_FIELDS;
  if (isDacAmpDapOrSourceCategory(cat)) return DAC_AMP_DAP_MATCH_FIELDS;
  return ['category', 'status2'];
}

export function hasHeadfiMatchAffectingChange(before: HeadfiMatchRow, after: HeadfiMatchRow): boolean {
  const fields = new Set<string>([
    ...matchFieldsForCategory(before.category),
    ...matchFieldsForCategory(after.category),
  ]);
  for (const field of fields) {
    if (normalizeField(field, before[field]) !== normalizeField(field, after[field])) {
      return true;
    }
  }
  return false;
}
