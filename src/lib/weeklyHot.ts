import type { Album } from '@/app/albums/types';
import {
  buildAlbumListenRankings,
  type AlbumListenRankItem,
} from '@/app/albums/stats/albumListenStats';
import { getAlbumStatArtistNames, isVariousArtistName } from '@/app/albums/utils';
import { buildListenHistoryIndex } from '@/app/artists/utils';

export const WEEKLY_HOT_ALBUM_LIMIT = 3;

export type WeekRange = {
  startMs: number;
  endMs: number;
};

export type WeeklyHotArtistItem = {
  artistName: string;
  listenCount: number;
  albumCount: number;
};

export type WeeklyListenStats = {
  artistCount: number;
  albumCount: number;
  listenCount: number;
};

export type WeeklyDailyCount = {
  dateKey: string;
  weekday: string;
  listenCount: number;
};

export type WeeklyHotSnapshot = {
  weekRange: WeekRange;
  hotArtist: WeeklyHotArtistItem | null;
  hotAlbums: AlbumListenRankItem[];
  stats: WeeklyListenStats;
  dailyCounts: WeeklyDailyCount[];
};

type HistoryRow = { album_id: number | null; listened_at: string | null };

const DAY_MS = 24 * 60 * 60 * 1000;
// Asia/Seoul은 서머타임이 없어 +09:00 고정으로 계산한다.
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

function seoulDayStartMs(ms: number): number {
  return Math.floor((ms + SEOUL_OFFSET_MS) / DAY_MS) * DAY_MS - SEOUL_OFFSET_MS;
}

function seoulDateParts(ms: number) {
  const shifted = new Date(ms + SEOUL_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

function parseListenedAtMs(listenedAt: string): number | null {
  const trimmed = listenedAt.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map((part) => parseInt(part, 10));
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
    return Date.UTC(year, month - 1, day) - SEOUL_OFFSET_MS;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getRollingSevenDayRange(reference = new Date()): WeekRange {
  const todayStartMs = seoulDayStartMs(reference.getTime());
  return {
    startMs: todayStartMs - 6 * DAY_MS,
    endMs: todayStartMs + DAY_MS - 1,
  };
}

export function formatWeekRangeLabel(range: WeekRange): string {
  const start = seoulDateParts(range.startMs);
  const end = seoulDateParts(range.endMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${start.month}/${pad(start.day)} ~ ${end.month}/${pad(end.day)}`;
}

export function buildWeeklyDailyCounts(week: WeekRange, filtered: HistoryRow[]): WeeklyDailyCount[] {
  const pad = (value: number) => String(value).padStart(2, '0');
  const days = Array.from({ length: 7 }, (_, index) => {
    const parts = seoulDateParts(week.startMs + index * DAY_MS);
    return {
      dateKey: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
      weekday: WEEKDAY_LABELS[parts.weekday],
      listenCount: 0,
    };
  });
  for (const row of filtered) {
    const ms = row.listened_at ? parseListenedAtMs(row.listened_at) : null;
    if (ms == null) continue;
    const index = Math.floor((ms - week.startMs) / DAY_MS);
    if (index >= 0 && index < days.length) days[index].listenCount += 1;
  }
  return days;
}

export function filterHistoryByWeek(rows: HistoryRow[], week: WeekRange): HistoryRow[] {
  return rows.filter((row) => {
    const listenedAt = row.listened_at?.trim();
    if (!listenedAt || row.album_id == null) return false;
    const ms = parseListenedAtMs(listenedAt);
    if (ms == null) return false;
    return ms >= week.startMs && ms <= week.endMs;
  });
}

export function buildWeeklyHotAlbumRankings(
  albums: Album[],
  historyRows: HistoryRow[],
  reference = new Date(),
  limit = WEEKLY_HOT_ALBUM_LIMIT,
): AlbumListenRankItem[] {
  const range = getRollingSevenDayRange(reference);
  const filtered = filterHistoryByWeek(historyRows, range);
  return buildAlbumListenRankings(albums, filtered, limit);
}

export function buildWeeklyHotArtist(
  albums: Album[],
  historyRows: HistoryRow[],
  reference = new Date(),
): WeeklyHotArtistItem | null {
  const range = getRollingSevenDayRange(reference);
  const filtered = filterHistoryByWeek(historyRows, range);
  return rankWeeklyHotArtist(albums, filtered);
}

function rankWeeklyHotArtist(albums: Album[], filtered: HistoryRow[]): WeeklyHotArtistItem | null {
  const index = buildListenHistoryIndex(filtered);
  const artistMap = new Map<string, { listenCount: number; albumCount: number }>();

  for (const album of albums) {
    const entry = index.get(album.id);
    if (!entry || entry.count <= 0) continue;
    for (const name of getAlbumStatArtistNames(album)) {
      if (isVariousArtistName(name)) continue;
      const prev = artistMap.get(name) ?? { listenCount: 0, albumCount: 0 };
      artistMap.set(name, {
        listenCount: prev.listenCount + entry.count,
        albumCount: prev.albumCount + 1,
      });
    }
  }

  const ranked = [...artistMap.entries()]
    .map(([artistName, data]) => ({ artistName, ...data }))
    .sort((a, b) => {
      const byCount = b.listenCount - a.listenCount;
      if (byCount !== 0) return byCount;
      const byAlbums = b.albumCount - a.albumCount;
      if (byAlbums !== 0) return byAlbums;
      return a.artistName.localeCompare(b.artistName, 'ko');
    });

  return ranked[0] ?? null;
}

export function buildWeeklyListenStats(albums: Album[], filtered: HistoryRow[]): WeeklyListenStats {
  const albumIds = new Set<number>();
  for (const row of filtered) {
    if (row.album_id != null) albumIds.add(row.album_id);
  }

  const albumById = new Map(albums.map((album) => [album.id, album]));
  const artists = new Set<string>();
  for (const id of albumIds) {
    const album = albumById.get(id);
    if (!album) continue;
    for (const name of getAlbumStatArtistNames(album)) {
      if (isVariousArtistName(name)) continue;
      artists.add(name);
    }
  }

  return {
    artistCount: artists.size,
    albumCount: albumIds.size,
    listenCount: filtered.length,
  };
}

export function buildWeeklyHotSnapshot(
  albums: Album[],
  historyRows: HistoryRow[],
  reference = new Date(),
  albumLimit = WEEKLY_HOT_ALBUM_LIMIT,
): WeeklyHotSnapshot {
  const weekRange = getRollingSevenDayRange(reference);
  const filtered = filterHistoryByWeek(historyRows, weekRange);
  return {
    weekRange,
    hotArtist: rankWeeklyHotArtist(albums, filtered),
    hotAlbums: buildAlbumListenRankings(albums, filtered, albumLimit),
    stats: buildWeeklyListenStats(albums, filtered),
    dailyCounts: buildWeeklyDailyCounts(weekRange, filtered),
  };
}
