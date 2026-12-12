import { CLASSIC_INSTRUMENT_OPTIONS, countryOptions } from '@/app/albums/constants';
import type { Album } from '@/app/albums/types';
import {
  coArtistsFromAlbum,
  composersFromAlbum,
  normalizeComposerNameKey,
} from '@/app/albums/utils';
import type { ArtistStats, ArtistSummary, ListenHistoryEntry, RelatedArtist } from './types';

export function normalizeArtistNameAlt(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed || null;
}

export function normalizeArtistNameForCompare(name: string): string {
  return name.trim().normalize('NFKC');
}

export function isSameArtistName(a: string, b: string): boolean {
  return normalizeArtistNameForCompare(a) === normalizeArtistNameForCompare(b);
}

export function matchesArtistNameSearch(
  query: string,
  artistName: string,
  nameAlt?: string | null,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (artistName.toLowerCase().includes(q)) return true;
  const alt = nameAlt?.trim();
  return !!alt && alt.toLowerCase().includes(q);
}

export function buildArtistNameAltMap(
  rows: { artist_name: string | null; name_alt?: string | null }[],
): Record<string, string | null> {
  const map: Record<string, string | null> = {};
  for (const row of rows) {
    const name = typeof row.artist_name === 'string' ? row.artist_name.trim() : '';
    if (!name) continue;
    map[name] = normalizeArtistNameAlt(row.name_alt);
  }
  return map;
}

export function applyArtistNameAltMap(
  summaries: ArtistSummary[],
  nameAltByName: Record<string, string | null>,
): ArtistSummary[] {
  return summaries.map((summary) => ({
    ...summary,
    nameAlt: nameAltByName[summary.name] ?? null,
  }));
}

export function pickMostCommon(values: string[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

export function countryFlag(country: string | null | undefined): string {
  if (!country?.trim()) return '';
  return countryOptions.find((c) => c.name === country)?.flag ?? '';
}

export function buildArtistSummaries(
  albums: Album[],
  options?: { includeCoArtists?: boolean },
): ArtistSummary[] {
  type Hit = {
    album: Album;
    country: string;
    artistType: string;
    fromPrimary: boolean;
  };
  const map = new Map<string, Hit[]>();

  for (const album of albums) {
    const primaryName = album.artist?.trim() ?? '';
    const seenOnAlbum = new Set<string>();

    if (primaryName) {
      seenOnAlbum.add(normalizeArtistNameForCompare(primaryName));
      let mapKey = primaryName;
      if (options?.includeCoArtists) {
        for (const existing of map.keys()) {
          if (isSameArtistName(existing, primaryName)) {
            mapKey = existing;
            break;
          }
        }
      }
      const rows = map.get(mapKey) ?? [];
      rows.push({
        album,
        country: album.country?.trim() ?? '',
        artistType: album.artist_type?.trim() ?? '',
        fromPrimary: true,
      });
      map.set(mapKey, rows);
    }

    if (!options?.includeCoArtists) continue;

    for (const entry of coArtistsFromAlbum(album)) {
      const name = entry.name.trim();
      if (!name) continue;
      const compareKey = normalizeArtistNameForCompare(name);
      if (seenOnAlbum.has(compareKey)) continue;
      seenOnAlbum.add(compareKey);

      let mapKey = name;
      for (const existing of map.keys()) {
        if (isSameArtistName(existing, name)) {
          mapKey = existing;
          break;
        }
      }
      const rows = map.get(mapKey) ?? [];
      rows.push({
        album,
        country: entry.country.trim(),
        artistType: entry.artist_type.trim(),
        fromPrimary: false,
      });
      map.set(mapKey, rows);
    }
  }

  const summaries: ArtistSummary[] = [];
  for (const [name, hits] of map) {
    const albumById = new Map<number, Album>();
    for (const hit of hits) {
      albumById.set(hit.album.id, hit.album);
    }
    const artistAlbums = [...albumById.values()];
    const sortedAlbums = [...artistAlbums].sort((a, b) =>
      (b.release_date || '').localeCompare(a.release_date || ''),
    );
    const genres = [
      ...new Set(
        artistAlbums
          .map((a) => a.genre1?.trim())
          .filter((g): g is string => !!g),
      ),
    ].sort((a, b) => a.localeCompare(b, 'ko'));
    const primaryHits = hits.filter((hit) => hit.fromPrimary);
    const metaHits = primaryHits.length > 0 ? primaryHits : hits;
    summaries.push({
      name,
      nameAlt: null,
      albumCount: artistAlbums.length,
      country: pickMostCommon(metaHits.map((hit) => hit.country)),
      artistType: pickMostCommon(metaHits.map((hit) => hit.artistType)),
      genres,
      albums: sortedAlbums,
    });
  }

  return summaries.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

export function buildComposerSummaries(albums: Album[]): ArtistSummary[] {
  type ComposerHit = { album: Album; country: string; era: string };
  const map = new Map<string, { displayName: string; hits: ComposerHit[] }>();

  for (const album of albums) {
    const seenKeys = new Set<string>();
    for (const entry of composersFromAlbum(album)) {
      const displayName = entry.name.trim();
      if (!displayName) continue;
      const key = normalizeComposerNameKey(displayName);
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      const bucket = map.get(key) ?? { displayName, hits: [] };
      bucket.hits.push({
        album,
        country: entry.country.trim(),
        era: entry.era.trim(),
      });
      if (!map.has(key)) map.set(key, bucket);
    }
  }

  const summaries: ArtistSummary[] = [];
  for (const { displayName, hits } of map.values()) {
    const composerAlbums = hits.map((hit) => hit.album);
    const sortedAlbums = [...composerAlbums].sort((a, b) =>
      (b.release_date || '').localeCompare(a.release_date || ''),
    );
    const genres = [
      ...new Set(
        composerAlbums
          .map((a) => a.genre1?.trim())
          .filter((g): g is string => !!g),
      ),
    ].sort((a, b) => a.localeCompare(b, 'ko'));
    summaries.push({
      name: displayName,
      nameAlt: null,
      albumCount: hits.length,
      country: pickMostCommon(hits.map((hit) => hit.country)),
      artistType: null,
      era: pickMostCommon(hits.map((hit) => hit.era)),
      genres,
      albums: sortedAlbums,
    });
  }

  return summaries.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

export function getArtistMetaFromAlbums(
  albums: { country?: string | null; artist_type?: string | null; genre1?: string | null }[],
): { country: string | null; artistType: string | null; genres: string[] } {
  const genres = [
    ...new Set(
      albums
        .map((a) => a.genre1?.trim())
        .filter((g): g is string => !!g),
    ),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  return {
    country: pickMostCommon(albums.map((a) => a.country ?? '')),
    artistType: pickMostCommon(albums.map((a) => a.artist_type ?? '')),
    genres,
  };
}

export function findArtistWikiUrl(
  albums: Album[],
  artistName?: string,
): string | null {
  const target = artistName?.trim() ?? '';
  if (!target) {
    for (const album of albums) {
      const url = album.wiki_url?.trim();
      if (url) return url;
    }
    return null;
  }

  for (const album of albums) {
    if (!isSameArtistName(album.artist ?? '', target)) continue;
    const url = album.wiki_url?.trim();
    if (url) return url;
  }

  for (const album of albums) {
    for (const entry of coArtistsFromAlbum(album)) {
      if (!isSameArtistName(entry.name, target)) continue;
      const url = entry.wiki_url.trim();
      if (url) return url;
    }
  }

  return null;
}

export function findComposerWikiUrl(albums: Album[], composerName?: string): string | null {
  const targetKey = composerName?.trim()
    ? normalizeComposerNameKey(composerName)
    : null;
  const filled: { url: string; createdAt: string; id: number }[] = [];
  for (const album of albums) {
    for (const entry of composersFromAlbum(album)) {
      const url = entry.wiki_url.trim();
      if (!url || !entry.name.trim()) continue;
      if (targetKey && normalizeComposerNameKey(entry.name) !== targetKey) continue;
      filled.push({
        url,
        createdAt: album.created_at ?? '',
        id: album.id,
      });
    }
  }
  if (filled.length === 0) return null;

  const counts = new Map<string, number>();
  for (const row of filled) {
    counts.set(row.url, (counts.get(row.url) ?? 0) + 1);
  }

  let bestUrl: string | null = null;
  let bestCount = 0;
  let bestCreatedAt = '';
  let bestId = Number.NEGATIVE_INFINITY;

  for (const row of filled) {
    const count = counts.get(row.url) ?? 0;
    const isBetter =
      count > bestCount ||
      (count === bestCount &&
        (row.createdAt > bestCreatedAt || (row.createdAt === bestCreatedAt && row.id > bestId)));
    if (isBetter) {
      bestUrl = row.url;
      bestCount = count;
      bestCreatedAt = row.createdAt;
      bestId = row.id;
    }
  }

  return bestUrl;
}

export function buildListenHistoryIndex(
  rows: { album_id: number | null; listened_at: string | null }[],
): Map<number, ListenHistoryEntry> {
  const index = new Map<number, ListenHistoryEntry>();
  for (const row of rows) {
    const albumId = row.album_id;
    const listenedAt = row.listened_at?.trim();
    if (albumId == null || !listenedAt) continue;
    const prev = index.get(albumId);
    if (!prev) {
      index.set(albumId, { count: 1, latestListenedAt: listenedAt });
      continue;
    }
    index.set(albumId, {
      count: prev.count + 1,
      latestListenedAt: listenedAt > prev.latestListenedAt ? listenedAt : prev.latestListenedAt,
    });
  }
  return index;
}

export function getPrimaryGenre1(artist: ArtistSummary): string | null {
  return pickMostCommon(artist.albums.map((a) => a.genre1 ?? ''));
}

export function getClassicInstrumentFromAlbum(
  album: Pick<Album, 'artist' | 'classic_instrument' | 'co_artists'>,
  artistName: string,
): string | null {
  if (isSameArtistName(album.artist ?? '', artistName)) {
    const value = album.classic_instrument?.trim();
    return value || null;
  }
  for (const entry of coArtistsFromAlbum(album)) {
    if (!isSameArtistName(entry.name, artistName)) continue;
    const value = entry.instrument?.trim();
    return value || null;
  }
  return null;
}

export function getPrimaryClassicInstrument(artist: ArtistSummary): string | null {
  const counts = new Map<string, number>();
  for (const album of artist.albums) {
    const value = getClassicInstrumentFromAlbum(album, artist.name);
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  if (counts.size === 0) return null;

  const order = CLASSIC_INSTRUMENT_OPTIONS as readonly string[];
  let best: string | null = null;
  let bestCount = 0;
  let bestOrder = Number.POSITIVE_INFINITY;
  for (const [value, count] of counts) {
    const idx = order.indexOf(value);
    const orderRank = idx >= 0 ? idx : order.length;
    if (
      count > bestCount ||
      (count === bestCount && orderRank < bestOrder) ||
      (count === bestCount &&
        orderRank === bestOrder &&
        (best == null || value.localeCompare(best, 'ko') < 0))
    ) {
      best = value;
      bestCount = count;
      bestOrder = orderRank;
    }
  }
  return best;
}

type ArtistSimilarityProfile = {
  genre1: string | null;
  genre2: string | null;
  artistType: string | null;
  country: string | null;
};

function getArtistSimilarityProfile(artist: ArtistSummary): ArtistSimilarityProfile {
  return {
    genre1: pickMostCommon(artist.albums.map((a) => a.genre1 ?? '')),
    genre2: pickMostCommon(artist.albums.map((a) => a.genre2 ?? '')),
    artistType: artist.artistType ?? pickMostCommon(artist.albums.map((a) => a.artist_type ?? '')),
    country: artist.country ?? pickMostCommon(artist.albums.map((a) => a.country ?? '')),
  };
}

function scoreArtistSimilarity(
  current: ArtistSimilarityProfile,
  candidate: ArtistSimilarityProfile,
): number {
  let score = 0;
  if (current.genre2 && candidate.genre2 && current.genre2 === candidate.genre2) {
    score += 3;
  }
  if (current.genre1 && candidate.genre1 && current.genre1 === candidate.genre1) {
    score += 2;
  }
  if (current.artistType && candidate.artistType && current.artistType === candidate.artistType) {
    score += 1;
  }
  if (current.country && candidate.country && current.country === candidate.country) {
    score += 1;
  }
  return score;
}

export function getRelatedArtists(
  current: ArtistSummary,
  all: ArtistSummary[],
  profileUrls: Record<string, string | null> = {},
): RelatedArtist[] {
  const currentProfile = getArtistSimilarityProfile(current);

  return all
    .filter((artist) => artist.name !== current.name)
    .map((artist) => ({
      artist,
      score: scoreArtistSimilarity(currentProfile, getArtistSimilarityProfile(artist)),
    }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.artist.albumCount - a.artist.albumCount ||
        a.artist.name.localeCompare(b.artist.name, 'ko'),
    )
    .slice(0, 5)
    .map(({ artist }) => ({
      name: artist.name,
      albumCount: artist.albumCount,
      country: artist.country,
      artistType: artist.artistType,
      profileImageUrl: profileUrls[artist.name] ?? null,
    }));
}

export function getArtistStats(
  artist: ArtistSummary,
  listenIndex: Map<number, ListenHistoryEntry>,
): ArtistStats {
  let totalListenCount = 0;
  let latestListenedAt: string | null = null;
  for (const album of artist.albums) {
    const entry = listenIndex.get(album.id);
    if (!entry) continue;
    totalListenCount += entry.count;
    if (!latestListenedAt || entry.latestListenedAt > latestListenedAt) {
      latestListenedAt = entry.latestListenedAt;
    }
  }
  return {
    totalAlbums: artist.albumCount,
    totalListenCount,
    latestListenedAt,
  };
}

export function getPopularAlbumId(
  artist: ArtistSummary,
  listenIndex: Map<number, ListenHistoryEntry>,
): number | null {
  let bestId: number | null = null;
  let bestCount = 0;
  for (const album of artist.albums) {
    const entry = listenIndex.get(album.id);
    if (!entry || entry.count <= bestCount) continue;
    bestCount = entry.count;
    bestId = album.id;
  }
  return bestCount > 0 ? bestId : null;
}
