import { TASTE_SCORE_CRITIC_MAX } from '@/lib/albumTasteScore';

export const CRITIC_SCORE_AVERAGE_FLOOR = 60;
export const CRITIC_SCORE_AVERAGE_CEIL = 90;
export const CRITIC_SOURCE_MIN_COUNT = 30;
export const CRITIC_GROUNDING_MAX_COUNT = 5;

export const CRITIC_ALLOWED_SOURCES = [
  { name: 'Rate Your Music', scale: 5, keys: ['rateyourmusic', 'rym'], minCount: CRITIC_SOURCE_MIN_COUNT },
  { name: 'Metacritic', scale: 100, keys: ['metacritic'], minCount: null },
  { name: 'AlbumOfTheYear', scale: 100, keys: ['albumoftheyear', 'aoty'], minCount: null },
] as const;

export interface AlbumCriticSource {
  name: string;
  score: number;
  scale: number;
  count: number | null;
  normalized: number;
}

export interface AlbumCriticGroundingLink {
  title: string;
  url: string;
}

export interface AlbumCriticSourcesStored {
  sources: AlbumCriticSource[];
  average: number | null;
  grounding?: AlbumCriticGroundingLink[];
}

export interface AlbumCriticScoreResult {
  sources: AlbumCriticSource[];
  average: number | null;
  score: number | null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function sourceKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveAllowedSource(name: string) {
  const key = sourceKey(name);
  if (!key) return null;
  return (
    CRITIC_ALLOWED_SOURCES.find((source) =>
      source.keys.some((allowedKey) => key === allowedKey || key.startsWith(allowedKey)),
    ) ?? null
  );
}

export function parseCriticSources(raw: unknown): AlbumCriticSource[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const sources: AlbumCriticSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const allowed = typeof row.name === 'string' ? resolveAllowedSource(row.name) : null;
    const score = toFiniteNumber(row.score);
    const scale = toFiniteNumber(row.scale);
    if (!allowed || score == null || scale == null) continue;
    if (scale !== allowed.scale) continue;
    if (score < 0 || score > scale) continue;
    if (seen.has(allowed.name)) continue;
    const countValue = toFiniteNumber(row.count);
    const count =
      countValue != null && countValue > 0 && countValue <= 1e9 ? Math.round(countValue) : null;
    if (allowed.minCount != null && count != null && count < allowed.minCount) continue;
    seen.add(allowed.name);
    sources.push({
      name: allowed.name,
      score,
      scale,
      count,
      normalized: round2((score / scale) * 100),
    });
  }
  return sources;
}

export function calcCriticScoreFromSources(sources: AlbumCriticSource[]): {
  average: number | null;
  score: number | null;
} {
  if (sources.length === 0) return { average: null, score: null };
  const average = sources.reduce((sum, source) => sum + source.normalized, 0) / sources.length;
  const ratio =
    (average - CRITIC_SCORE_AVERAGE_FLOOR) / (CRITIC_SCORE_AVERAGE_CEIL - CRITIC_SCORE_AVERAGE_FLOOR);
  const score = Math.min(TASTE_SCORE_CRITIC_MAX, Math.max(0, ratio * TASTE_SCORE_CRITIC_MAX));
  return { average: round2(average), score: round2(score) };
}

export function buildCriticScoreResult(raw: unknown): AlbumCriticScoreResult {
  const sources = parseCriticSources(raw);
  return { sources, ...calcCriticScoreFromSources(sources) };
}

export interface AlbumCriticScoreSaved {
  score_critic: number | null;
  score_critic_sources: AlbumCriticSourcesStored;
  score_critic_at: string;
  score_critic_model: string;
}

export function buildCriticScoreSaved(
  raw: unknown,
  model: string,
  grounding: AlbumCriticGroundingLink[],
): AlbumCriticScoreSaved {
  const result = buildCriticScoreResult(raw);
  return {
    score_critic: result.score,
    score_critic_sources: {
      sources: result.sources,
      average: result.average,
      grounding: grounding.slice(0, CRITIC_GROUNDING_MAX_COUNT),
    },
    score_critic_at: new Date().toISOString(),
    score_critic_model: model,
  };
}
