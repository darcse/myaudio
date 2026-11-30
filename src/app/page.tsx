import { createClient } from '@/lib/supabase/server';
import { fetchAllRows, fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import type { Album } from '@/app/albums/types';
import type { Headfi } from '@/app/headfi/types';
import {
  buildWeeklyHotSnapshot,
  getRollingSevenDayRange,
} from '@/lib/weeklyHot';
import { DashboardContent } from './_components/DashboardContent';
import type { TodayAlbum } from './_components/DashboardTodayAlbum';

export const dynamic = 'force-dynamic';
export const preferredRegion = 'icn1';

type MonthlyListenJoinRow = {
  album_id: number | null;
  listened_at: string | null;
  created_at: string | null;
  album:
    | {
        id: number;
        album_name: string;
        artist: string | null;
        cover_image_url: string | null;
      }
    | {
        id: number;
        album_name: string;
        artist: string | null;
        cover_image_url: string | null;
      }[]
    | null;
};

function resolveJoinedAlbum(
  album: MonthlyListenJoinRow['album'],
): { id: number; album_name: string; artist: string | null; cover_image_url: string | null } | null {
  if (!album) return null;
  if (Array.isArray(album)) return album[0] ?? null;
  return album;
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function localDateKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function seoulDateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function hashDateKey(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export default async function Home() {
  const supabase = await createClient();
  const now = new Date();
  const weekRange = getRollingSevenDayRange(now);
  const weekStartKey = localDateKey(weekRange.startMs);

  const [
    albumsCountRes,
    headfiCountRes,
    headfiCatsRes,
    listenCountRes,
    recentListenRes,
    recentAlbumsRes,
    recentHeadfiRes,
    weeklyHistoryRes,
  ] = await Promise.all([
    supabase.from('album').select('*', { count: 'exact', head: true }),
    supabase.from('headfi').select('*', { count: 'exact', head: true }).eq('status2', '보유중'),
    fetchSmallTableRows<{ category: string | null; status2: string | null }>(({ countExact }) =>
      supabase
        .from('headfi')
        .select('category, status2', selectCountOptions(countExact))
        .not('status2', 'in', '(방출,양도)'),
    ),
    supabase.from('album_listen_history').select('*', { count: 'exact', head: true }),
    supabase
      .from('album_listen_history')
      .select('album_id, listened_at, created_at, album:album_id(id, album_name, artist, cover_image_url)')
      .order('created_at', { ascending: false, nullsFirst: false })
      .limit(80),
    supabase
      .from('album')
      .select('id,album_name,artist,cover_image_url,created_at')
      .order('created_at', { ascending: false })
      .limit(2),
    supabase
      .from('headfi')
      .select('id,brand,model,image_url,purchase_date')
      .order('purchase_date', { ascending: false, nullsFirst: false })
      .limit(2),
    fetchAllRows<{ album_id: number | null; listened_at: string | null }>(({ countExact }) =>
      supabase
        .from('album_listen_history')
        .select('album_id, listened_at', selectCountOptions(countExact))
        .gte('listened_at', weekStartKey)
        .order('listened_at', { ascending: false }),
    ),
  ]);

  const monthlyListenRows = (recentListenRes.data ?? []) as MonthlyListenJoinRow[];
  const monthlyListens = listenCountRes.count ?? 0;

  const listenCountByAlbumId = new Map<number, number>();
  const orderedRows = [...monthlyListenRows].sort((a, b) => {
    const aCreated = a.created_at?.trim() ?? '';
    const bCreated = b.created_at?.trim() ?? '';
    if (aCreated !== bCreated) return bCreated.localeCompare(aCreated);
    const aId = a.album_id ?? 0;
    const bId = b.album_id ?? 0;
    return bId - aId;
  });

  for (const row of orderedRows) {
    const album = resolveJoinedAlbum(row.album);
    if (!album || !Number.isInteger(album.id)) continue;
    listenCountByAlbumId.set(album.id, (listenCountByAlbumId.get(album.id) ?? 0) + 1);
  }

  const monthlyListenAlbums: {
    id: number;
    album_name: string;
    artist: string | null;
    cover_image_url: string | null;
    listenCount: number;
  }[] = [];
  const seenAlbumIds = new Set<number>();

  for (const row of orderedRows) {
    const album = resolveJoinedAlbum(row.album);
    if (!album || !Number.isInteger(album.id) || seenAlbumIds.has(album.id)) continue;
    seenAlbumIds.add(album.id);
    monthlyListenAlbums.push({
      id: album.id,
      album_name: String(album.album_name ?? ''),
      artist: album.artist ?? null,
      cover_image_url: album.cover_image_url ?? null,
      listenCount: listenCountByAlbumId.get(album.id) ?? 1,
    });
    if (monthlyListenAlbums.length >= 7) break;
  }

  const weeklyHistoryRows = weeklyHistoryRes.data;
  const weeklyAlbumIds = [
    ...new Set(
      weeklyHistoryRows
        .map((row) => row.album_id)
        .filter((id): id is number => Number.isInteger(id)),
    ),
  ];

  const totalAlbumCount = albumsCountRes.count;
  const todayOffset =
    totalAlbumCount && totalAlbumCount > 0
      ? hashDateKey(seoulDateKey(now)) % totalAlbumCount
      : null;

  const [weeklyAlbumsRes, todayAlbumRes] = await Promise.all([
    weeklyAlbumIds.length > 0
      ? supabase
          .from('album')
          .select('id, album_name, artist, cover_image_url, release_date')
          .in('id', weeklyAlbumIds)
      : Promise.resolve({ data: null }),
    todayOffset === null
      ? Promise.resolve({ data: null })
      : supabase
          .from('album')
          .select(
            'id, album_name, artist, cover_image_url, genre1, genre2, release_date, owns_cd, owns_lp, owns_cassette, manual_recommended_headphone_ids, ai_recommended_headphone_ids, dominant_colors',
          )
          .order('id')
          .range(todayOffset, todayOffset),
  ]);

  const weeklyAlbums = (weeklyAlbumsRes.data ?? []) as Album[];
  const todayAlbum = ((todayAlbumRes.data ?? [])[0] ?? null) as TodayAlbum | null;

  const weeklyHot = buildWeeklyHotSnapshot(weeklyAlbums, weeklyHistoryRows, now, 3);

  let weeklyHotArtistProfileUrl: string | null = null;
  if (weeklyHot.hotArtist) {
    const { data } = await supabase
      .from('artists')
      .select('profile_image_url')
      .eq('artist_name', weeklyHot.hotArtist.artistName)
      .maybeSingle();
    const url = data?.profile_image_url;
    weeklyHotArtistProfileUrl =
      typeof url === 'string' && url.trim() ? url.trim() : null;
  }

  return (
    <DashboardContent
      totalAlbums={albumsCountRes.count ?? 0}
      totalHeadfi={headfiCountRes.count ?? 0}
      monthlyListens={monthlyListens}
      headfiCategoryRows={headfiCatsRes.data as Pick<Headfi, 'category'>[]}
      monthlyListenAlbums={monthlyListenAlbums}
      recentAlbums={(recentAlbumsRes.data ?? []) as Album[]}
      recentHeadfi={(recentHeadfiRes.data ?? []) as Headfi[]}
      weeklyHot={weeklyHot}
      weeklyHotArtistProfileUrl={weeklyHotArtistProfileUrl}
      todayAlbum={todayAlbum}
    />
  );
}
