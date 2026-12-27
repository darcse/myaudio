import type { Album } from '@/app/albums/types';
import { pickMostCommon } from '@/app/artists/utils';
import type { TasteScoreBatchInputs } from '@/lib/albumTasteScoreInputs';

export const ARTIST_TASTE_SCORE_MAX = 100;

export const ARTIST_TASTE_SCORE_MIN_ALBUMS = 3;

export const ARTIST_TASTE_SCORE_TOP_ALBUMS = 5;

export const ARTIST_TASTE_SCORE_FILL_SCORE = 70;

export const ARTIST_TASTE_SCORE_OWNED_TIERS: readonly { min: number; points: number }[] = [
  { min: 8, points: 5 },
  { min: 5, points: 4 },
  { min: 3, points: 2 },
];

export const ARTIST_TASTE_SCORE_LISTEN_TIERS: readonly { min: number; points: number }[] = [
  { min: 200, points: 5 },
  { min: 120, points: 4 },
  { min: 70, points: 3 },
  { min: 40, points: 2 },
  { min: 20, points: 1 },
];

export interface ArtistTasteScoreEntry {
  name: string;
  score: number;
  displayScore: number;
  albumCount: number;
  listenCount: number;
  totalAlbumCount: number;
  totalListenCount: number;
  averageScore: number;
  isFavorite: boolean;
  fallbackCoverUrl: string | null;
  country: string | null;
  artistType: string | null;
}

function pointsForTier(
  value: number,
  tiers: readonly { min: number; points: number }[],
): number {
  return tiers.find((tier) => value >= tier.min)?.points ?? 0;
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

const ARTIST_TASTE_SCORE_EXCLUDED_ARTIST_TYPES: ReadonlySet<string> = new Set([
  '음악감독',
  '기타',
  '지휘자',
]);

export function isArtistTasteScoreExcludedAlbum(album: {
  album_type: string | null | undefined;
  artist: string | null | undefined;
  artist_type?: string | null | undefined;
}): boolean {
  const artist = album.artist?.trim() ?? '';
  if (!artist) return true;
  if (/^various/i.test(artist)) return true;
  if (ARTIST_TASTE_SCORE_EXCLUDED_ARTIST_TYPES.has(album.artist_type?.trim() ?? '')) return true;
  return album.album_type?.trim() === 'Compilation';
}

export function buildArtistTasteScoreRanking(
  library: readonly Album[],
  totals: ReadonlyMap<number, number>,
  inputs: TasteScoreBatchInputs,
): ArtistTasteScoreEntry[] {
  const groups = new Map<
    string,
    {
      scores: number[];
      listenCount: number;
      totalAlbumCount: number;
      totalListenCount: number;
      fallbackCoverUrl: string | null;
      coverScore: number;
      countries: string[];
      artistTypes: string[];
    }
  >();

  for (const album of library) {
    const albumScore = totals.get(album.id);
    if (albumScore == null) continue;
    if (isArtistTasteScoreExcludedAlbum(album)) continue;
    const name = album.artist?.trim() ?? '';
    if (!name) continue;
    const listenCount = inputs.listenDatesByAlbum.get(album.id)?.length ?? 0;
    const coverUrl = album.cover_image_url?.trim() || null;
    const existing = groups.get(name);
    if (!existing) {
      groups.set(name, {
        scores: [albumScore],
        listenCount,
        totalAlbumCount: 0,
        totalListenCount: 0,
        fallbackCoverUrl: coverUrl,
        coverScore: coverUrl ? albumScore : -1,
        countries: [album.country ?? ''],
        artistTypes: [album.artist_type ?? ''],
      });
      continue;
    }
    existing.scores.push(albumScore);
    existing.listenCount += listenCount;
    existing.countries.push(album.country ?? '');
    existing.artistTypes.push(album.artist_type ?? '');
    if (coverUrl && albumScore >= existing.coverScore) {
      existing.fallbackCoverUrl = coverUrl;
      existing.coverScore = albumScore;
    }
  }

  for (const album of library) {
    const group = groups.get(album.artist?.trim() ?? '');
    if (!group) continue;
    group.totalAlbumCount += 1;
    group.totalListenCount += inputs.listenDatesByAlbum.get(album.id)?.length ?? 0;
  }

  const entries: ArtistTasteScoreEntry[] = [];
  for (const [name, group] of groups) {
    const albumCount = group.scores.length;
    if (albumCount < ARTIST_TASTE_SCORE_MIN_ALBUMS) continue;
    const topScores = [...group.scores]
      .sort((a, b) => b - a)
      .slice(0, ARTIST_TASTE_SCORE_TOP_ALBUMS);
    const topTotal = topScores.reduce((sum, score) => sum + score, 0);
    const fillScore = Math.min(ARTIST_TASTE_SCORE_FILL_SCORE, topTotal / topScores.length);
    const fillTotal = (ARTIST_TASTE_SCORE_TOP_ALBUMS - topScores.length) * fillScore;
    const averageScore = (topTotal + fillTotal) / ARTIST_TASTE_SCORE_TOP_ALBUMS;
    const raw =
      averageScore +
      pointsForTier(albumCount, ARTIST_TASTE_SCORE_OWNED_TIERS) +
      pointsForTier(group.listenCount, ARTIST_TASTE_SCORE_LISTEN_TIERS);
    const score = roundToTenth(Math.min(ARTIST_TASTE_SCORE_MAX, raw));
    entries.push({
      name,
      score,
      displayScore: Math.round(score),
      albumCount,
      listenCount: group.listenCount,
      totalAlbumCount: group.totalAlbumCount,
      totalListenCount: group.totalListenCount,
      averageScore: roundToTenth(averageScore),
      isFavorite: inputs.favoriteArtists.has(name),
      fallbackCoverUrl: group.fallbackCoverUrl,
      country: pickMostCommon(group.countries),
      artistType: pickMostCommon(group.artistTypes),
    });
  }

  entries.sort(
    (a, b) =>
      b.score - a.score ||
      b.listenCount - a.listenCount ||
      a.name.localeCompare(b.name, 'ko'),
  );
  return entries;
}
