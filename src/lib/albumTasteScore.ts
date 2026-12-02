export const TASTE_SCORE_BASE_POINTS = 60;

export const TASTE_SCORE_RULE_MAX = 40;

export const TASTE_SCORE_MAX = 100;

export const TASTE_SCORE_ALL_TIME_POINTS = 20;

export const TASTE_SCORE_FAVORITE_POINTS = 5;

export const TASTE_SCORE_LISTEN_TIERS: readonly { min: number; points: number }[] = [
  { min: 50, points: 7 },
  { min: 25, points: 5 },
  { min: 10, points: 3 },
  { min: 3, points: 1 },
];

export const TASTE_SCORE_REVISIT_TIERS: readonly { min: number; points: number }[] = [
  { min: 4, points: 2 },
  { min: 2, points: 1 },
];

export const TASTE_SCORE_OWNED_TIERS: readonly { min: number; points: number }[] = [
  { min: 2, points: 3 },
  { min: 1, points: 1 },
];

export const TASTE_SCORE_ARTIST_TIERS: readonly { min: number; points: number }[] = [
  { min: 4, points: 3 },
  { min: 2, points: 2 },
  { min: 1, points: 1 },
];

export const TASTE_SCORE_EXCLUDED_ALBUM_TYPES: readonly string[] = [
  '플레이리스트',
  'Compilation',
  'Live',
  '베스트/스페셜',
];

export const TASTE_SCORE_ELIGIBLE_ALBUM_TYPES: readonly string[] = ['Album', 'EP', 'Single', '리메이크'];

export const TASTE_SCORE_SHORT_FORMAT_ALBUM_TYPES: readonly string[] = ['EP', 'Single'];

export const TASTE_SCORE_SHORT_FORMAT_LISTEN_SCALE = 1.5;

export const TASTE_SCORE_FILTER_RANGES: readonly { label: string; min: number; max: number }[] = [
  { label: '~79', min: 0, max: 79 },
  { label: '80~89', min: 80, max: 89 },
  { label: '90~100', min: 90, max: TASTE_SCORE_MAX },
];

export type AlbumTasteScoreItemKey = 'allTime' | 'listen' | 'revisit' | 'owned' | 'artist' | 'favorite';

export interface AlbumTasteScoreItem {
  key: AlbumTasteScoreItemKey;
  label: string;
  points: number;
}

export interface AlbumTasteScoreInput {
  hasAllTime: boolean;
  listenCount: number;
  albumType?: string | null;
  revisitMonths: number;
  artistAllTimeCount: number;
  isFavorite?: boolean;
  ownsCd?: boolean | null;
  ownsLp?: boolean | null;
  ownsCassette?: boolean | null;
}

export interface AlbumTasteScore {
  items: AlbumTasteScoreItem[];
  sum: number;
  total: number;
}

export function isTasteScoreExcludedAlbumType(albumType: string | null | undefined): boolean {
  const type = albumType?.trim();
  return !!type && TASTE_SCORE_EXCLUDED_ALBUM_TYPES.includes(type);
}

export function isTasteScoreEligibleAlbumType(albumType: string | null | undefined): boolean {
  const type = albumType?.trim();
  return !!type && TASTE_SCORE_ELIGIBLE_ALBUM_TYPES.includes(type);
}

function listenTiersForAlbumType(
  albumType: string | null | undefined,
): readonly { min: number; points: number }[] {
  const type = albumType?.trim();
  if (!type || !TASTE_SCORE_SHORT_FORMAT_ALBUM_TYPES.includes(type)) return TASTE_SCORE_LISTEN_TIERS;
  return TASTE_SCORE_LISTEN_TIERS.map((tier) => ({
    min: Math.ceil(tier.min * TASTE_SCORE_SHORT_FORMAT_LISTEN_SCALE),
    points: tier.points,
  }));
}

export function tasteScoreMatchesFilter(total: number, filterLabel: string): boolean {
  const range = TASTE_SCORE_FILTER_RANGES.find((item) => item.label === filterLabel);
  return !!range && total >= range.min && total <= range.max;
}

export function countListenMonths(listenedAtDates: readonly (string | null | undefined)[]): number {
  const months = new Set<string>();
  for (const date of listenedAtDates) {
    const month = date?.trim().slice(0, 7);
    if (month) months.add(month);
  }
  return months.size;
}

function safeCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function pointsForTier(
  value: number,
  tiers: readonly { min: number; points: number }[],
): number {
  return tiers.find((tier) => value >= tier.min)?.points ?? 0;
}

export function calcAlbumTasteScore(input: AlbumTasteScoreInput): AlbumTasteScore {
  const ownedCount = [input.ownsCd, input.ownsLp, input.ownsCassette].filter(Boolean).length;
  const items: AlbumTasteScoreItem[] = [
    { key: 'allTime', label: 'All Time', points: input.hasAllTime ? TASTE_SCORE_ALL_TIME_POINTS : 0 },
    {
      key: 'listen',
      label: '청취',
      points: pointsForTier(safeCount(input.listenCount), listenTiersForAlbumType(input.albumType)),
    },
    {
      key: 'revisit',
      label: '재방문',
      points: pointsForTier(safeCount(input.revisitMonths), TASTE_SCORE_REVISIT_TIERS),
    },
    { key: 'owned', label: '소장', points: pointsForTier(ownedCount, TASTE_SCORE_OWNED_TIERS) },
    {
      key: 'artist',
      label: '아티스트',
      points: pointsForTier(safeCount(input.artistAllTimeCount), TASTE_SCORE_ARTIST_TIERS),
    },
    { key: 'favorite', label: 'Favorite', points: input.isFavorite ? TASTE_SCORE_FAVORITE_POINTS : 0 },
  ];
  const sum = Math.min(
    TASTE_SCORE_RULE_MAX,
    items.reduce((acc, item) => acc + item.points, 0),
  );
  return { items, sum, total: Math.min(TASTE_SCORE_MAX, TASTE_SCORE_BASE_POINTS + sum) };
}
