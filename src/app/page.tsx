import { createClient } from '@/lib/supabase/server';
import { fetchAllRows, fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import type { Album } from '@/app/albums/types';
import type { Headfi } from '@/app/headfi/types';
import {
  buildWeeklyHotSnapshot,
  getRollingSevenDayRange,
} from '@/lib/weeklyHot';
import { TASTE_SCORE_EXCLUDED_ALBUM_TYPES } from '@/lib/albumTasteScore';
import { DashboardContent } from './_components/DashboardContent';
import type { TodayAlbum } from './_components/DashboardTodayAlbum';

export const dynamic = 'force-dynamic';
export const preferredRegion = 'icn1';

const TODAY_ALBUM_CANDIDATE_FILTER = `album_type.is.null,album_type.not.in.(${TASTE_SCORE_EXCLUDED_ALBUM_TYPES.map(
  (type) => `"${type}"`,
).join(',')})`;

const TODAY_ALBUM_NOT_CLASSIC_FILTER = 'genre1.is.null,genre1.neq.Classic';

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
    todayCandidateCountRes,
    headfiCountRes,
    headfiCatsRes,
    listenCountRes,
    weeklyHistoryRes,
  ] = await Promise.all([
    supabase.from('album').select('*', { count: 'exact', head: true }),
    supabase
      .from('album')
      .select('*', { count: 'exact', head: true })
      .or(TODAY_ALBUM_CANDIDATE_FILTER)
      .or(TODAY_ALBUM_NOT_CLASSIC_FILTER),
    supabase.from('headfi').select('*', { count: 'exact', head: true }).eq('status2', '보유중'),
    fetchSmallTableRows<{ category: string | null; status2: string | null }>(({ countExact }) =>
      supabase
        .from('headfi')
        .select('category, status2', selectCountOptions(countExact))
        .not('status2', 'in', '(방출,양도)'),
    ),
    supabase.from('album_listen_history').select('*', { count: 'exact', head: true }),
    fetchAllRows<{ album_id: number | null; listened_at: string | null }>(({ countExact }) =>
      supabase
        .from('album_listen_history')
        .select('album_id, listened_at', selectCountOptions(countExact))
        .gte('listened_at', weekStartKey)
        .order('listened_at', { ascending: false }),
    ),
  ]);

  const monthlyListens = listenCountRes.count ?? 0;

  const weeklyHistoryRows = weeklyHistoryRes.data;
  const weeklyAlbumIds = [
    ...new Set(
      weeklyHistoryRows
        .map((row) => row.album_id)
        .filter((id): id is number => Number.isInteger(id)),
    ),
  ];

  const todayCandidateCount = todayCandidateCountRes.count;
  const todayOffset =
    todayCandidateCount && todayCandidateCount > 0
      ? hashDateKey(seoulDateKey(now)) % todayCandidateCount
      : null;

  const [weeklyAlbumsRes, todayAlbumRes] = await Promise.all([
    weeklyAlbumIds.length > 0
      ? supabase
          .from('album')
          .select('id, album_name, artist, co_artists, genre1, cover_image_url, release_date')
          .in('id', weeklyAlbumIds)
      : Promise.resolve({ data: null }),
    todayOffset === null
      ? Promise.resolve({ data: null })
      : supabase
          .from('album')
          .select(
            'id, album_name, artist, cover_image_url, genre1, genre2, release_date, album_type, year, all_time_tier, owns_cd, owns_lp, owns_cassette, ai_recommended_headphone_ids, dominant_colors',
          )
          .or(TODAY_ALBUM_CANDIDATE_FILTER)
          .or(TODAY_ALBUM_NOT_CLASSIC_FILTER)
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
      weeklyHot={weeklyHot}
      weeklyHotArtistProfileUrl={weeklyHotArtistProfileUrl}
      todayAlbum={todayAlbum}
    />
  );
}
