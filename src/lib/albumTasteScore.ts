export const TASTE_SCORE_ALL_TIME_POINTS = 20;

export const TASTE_SCORE_LISTEN_TIERS: readonly { min: number; points: number }[] = [
  { min: 50, points: 7 },
  { min: 25, points: 5 },
  { min: 10, points: 3 },
];

export const TASTE_SCORE_OWNED_TIERS: readonly { min: number; points: number }[] = [
  { min: 2, points: 3 },
  { min: 1, points: 1 },
];

export const TASTE_SCORE_RULE_MAX = 30;
export const TASTE_SCORE_CRITIC_MAX = 10;
export const TASTE_SCORE_CRITIC_NEUTRAL = 5;
export const TASTE_SCORE_TOTAL_MAX = TASTE_SCORE_RULE_MAX + TASTE_SCORE_CRITIC_MAX;

export const TASTE_SCORE_EXCLUDED_ALBUM_TYPES: readonly string[] = [
  '플레이리스트',
  'Compilation',
  'Live',
  '베스트/스페셜',
];

export interface AlbumTasteScoreInput {
  hasAllTime: boolean;
  listenCount: number;
  ownsCd?: boolean | null;
  ownsLp?: boolean | null;
  ownsCassette?: boolean | null;
  scoreCritic?: number | null;
}

export interface AlbumTasteScore {
  rule: number;
  critic: number;
  criticIsNeutral: boolean;
  total: number;
}

export function isTasteScoreExcludedAlbumType(albumType: string | null | undefined): boolean {
  const type = albumType?.trim();
  return !!type && TASTE_SCORE_EXCLUDED_ALBUM_TYPES.includes(type);
}

function pointsForTier(
  value: number,
  tiers: readonly { min: number; points: number }[],
): number {
  return tiers.find((tier) => value >= tier.min)?.points ?? 0;
}

export function calcAlbumTasteScore(input: AlbumTasteScoreInput): AlbumTasteScore {
  const listenCount = Number.isFinite(input.listenCount) ? Math.max(0, input.listenCount) : 0;
  const ownedCount = [input.ownsCd, input.ownsLp, input.ownsCassette].filter(Boolean).length;
  const rule = Math.min(
    TASTE_SCORE_RULE_MAX,
    (input.hasAllTime ? TASTE_SCORE_ALL_TIME_POINTS : 0) +
      pointsForTier(listenCount, TASTE_SCORE_LISTEN_TIERS) +
      pointsForTier(ownedCount, TASTE_SCORE_OWNED_TIERS),
  );
  const criticIsNeutral = input.scoreCritic == null || !Number.isFinite(input.scoreCritic);
  const critic = criticIsNeutral
    ? TASTE_SCORE_CRITIC_NEUTRAL
    : Math.min(TASTE_SCORE_CRITIC_MAX, Math.max(0, input.scoreCritic as number));
  return {
    rule,
    critic,
    criticIsNeutral,
    total: Math.round(((rule + critic) / TASTE_SCORE_TOTAL_MAX) * 100),
  };
}
