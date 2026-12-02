'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuthState } from '@/hooks/useAuthState';
import {
  buildAlbumTasteScoreTotals,
  fetchTasteScoreBatchInputs,
  isTasteScoreExcludedAlbum,
} from '@/lib/albumTasteScoreInputs';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import type { Album } from '@/app/albums/types';
import { releaseYearFromAlbum } from '@/app/albums/utils';

type LibraryAlbum = Pick<
  Album,
  | 'id'
  | 'artist'
  | 'genre1'
  | 'album_type'
  | 'year'
  | 'all_time_tier'
  | 'country'
  | 'release_date'
  | 'owns_cd'
  | 'owns_lp'
  | 'owns_cassette'
>;

type CountRow = { label: string; count: number };

const LIBRARY_COLUMNS =
  'id, artist, genre1, album_type, year, all_time_tier, country, release_date, owns_cd, owns_lp, owns_cassette';
const UNSET_LABEL = '미입력';
const OTHER_LABEL = '기타';
const COUNTRY_TOP_LIMIT = 10;
const SCORE_BUCKETS = ['60~69', '70~79', '80~89', '90~100'] as const;

function isPlaylistAlbum(album: LibraryAlbum): boolean {
  return album.album_type === '플레이리스트' || (album.genre1 ?? '').trim() === 'Playlist';
}

function sortedCounts(map: Map<string, number>): CountRow[] {
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function bump(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function formatPercent(count: number, total: number): string {
  if (total <= 0) return '0%';
  return `${((count / total) * 100).toFixed(1)}%`;
}

function scoreBucketLabel(total: number): (typeof SCORE_BUCKETS)[number] {
  if (total >= 90) return '90~100';
  if (total >= 80) return '80~89';
  if (total >= 70) return '70~79';
  return '60~69';
}

function StatCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      className="min-w-0 rounded-xl border"
      style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
    >
      <div
        className="rounded-t-xl border-b px-4 py-3 sm:px-5"
        style={{ borderColor: 'var(--border)', background: 'var(--badge-bg)' }}
      >
        <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
      </div>
      <div className="space-y-3 px-4 py-3 sm:px-5 sm:py-4">{children}</div>
    </section>
  );
}

function CountList({ rows, total }: { rows: CountRow[]; total: number }) {
  return (
    <ul className="space-y-1 text-xs">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate">{row.label}</span>
          <span className="shrink-0 tabular-nums opacity-70">
            {row.count.toLocaleString()}장 · {formatPercent(row.count, total)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function HorizontalBarChart({ rows }: { rows: CountRow[] }) {
  const height = Math.max(120, rows.length * 28 + 24);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <YAxis
          type="category"
          dataKey="label"
          width={84}
          interval={0}
          tick={{ fontSize: 11, fill: 'var(--foreground)' }}
        />
        <Tooltip
          cursor={{ fill: 'var(--badge-bg)' }}
          contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
          formatter={(value) => [`${value}장`, '앨범 수']}
        />
        <Bar dataKey="count" fill="var(--accent)" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function VerticalBarChart({ rows }: { rows: CountRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" interval={0} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <YAxis allowDecimals={false} width={36} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <Tooltip
          cursor={{ fill: 'var(--badge-bg)' }}
          contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
          formatter={(value) => [`${value}장`, '앨범 수']}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {rows.map((row) => (
            <Cell key={row.label} fill={row.label === UNSET_LABEL ? 'var(--border)' : 'var(--accent)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LibraryStatsContent() {
  const isAuthenticated = useAuthState();
  const [albums, setAlbums] = useState<LibraryAlbum[]>([]);
  const [scoreTotals, setScoreTotals] = useState<Map<number, number> | null>(null);
  const [scoreFailed, setScoreFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const client = createClient();
        const res = await fetchAllRows<LibraryAlbum>(({ countExact }) =>
          client.from('album').select(LIBRARY_COLUMNS, selectCountOptions(countExact)),
        );
        if (cancelled) return;
        if (res.error) {
          setLoadError('앨범 목록을 불러오지 못했습니다.');
          setAlbums([]);
        } else {
          setAlbums(res.data);
        }
      } catch {
        if (cancelled) return;
        setLoadError('앨범 목록을 불러오지 못했습니다.');
        setAlbums([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated !== true || albums.length === 0) {
      setScoreTotals(null);
      setScoreFailed(false);
      return;
    }
    let cancelled = false;
    setScoreFailed(false);
    void (async () => {
      try {
        const inputs = await fetchTasteScoreBatchInputs();
        if (cancelled) return;
        if (!inputs) {
          setScoreTotals(null);
          setScoreFailed(true);
          return;
        }
        setScoreTotals(buildAlbumTasteScoreTotals(albums as Album[], inputs));
        setScoreFailed(false);
      } catch {
        if (!cancelled) {
          setScoreTotals(null);
          setScoreFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, albums]);

  const stats = useMemo(() => {
    const population = albums.filter((album) => !isPlaylistAlbum(album));
    const total = population.length;

    const genreMap = new Map<string, number>();
    const countryMap = new Map<string, number>();
    const decadeMap = new Map<number, number>();
    let decadeUnset = 0;
    let cd = 0;
    let lp = 0;
    let cassette = 0;
    let none = 0;

    for (const album of population) {
      bump(genreMap, album.genre1?.trim() || UNSET_LABEL);
      bump(countryMap, album.country?.trim() || UNSET_LABEL);
      const year = releaseYearFromAlbum(album as Album);
      if (year == null) {
        decadeUnset += 1;
      } else {
        const decade = Math.floor(year / 10) * 10;
        decadeMap.set(decade, (decadeMap.get(decade) ?? 0) + 1);
      }
      const hasCd = album.owns_cd === true;
      const hasLp = album.owns_lp === true;
      const hasCassette = album.owns_cassette === true;
      if (hasCd) cd += 1;
      if (hasLp) lp += 1;
      if (hasCassette) cassette += 1;
      if (!hasCd && !hasLp && !hasCassette) none += 1;
    }

    const genreRows = sortedCounts(genreMap);

    const unsetCountryCount = countryMap.get(UNSET_LABEL) ?? 0;
    const countrySorted = sortedCounts(countryMap).filter(
      (row) => row.label !== OTHER_LABEL && row.label !== UNSET_LABEL,
    );
    const top = countrySorted.slice(0, COUNTRY_TOP_LIMIT);
    const otherCount =
      (countryMap.get(OTHER_LABEL) ?? 0) +
      countrySorted.slice(COUNTRY_TOP_LIMIT).reduce((sum, row) => sum + row.count, 0);
    const countryRows: CountRow[] = [...top];
    if (otherCount > 0) countryRows.push({ label: OTHER_LABEL, count: otherCount });
    if (unsetCountryCount > 0) countryRows.push({ label: UNSET_LABEL, count: unsetCountryCount });

    const decadeRows: CountRow[] = Array.from(decadeMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([decade, count]) => ({ label: `${decade}s`, count }));
    if (decadeUnset > 0) decadeRows.push({ label: UNSET_LABEL, count: decadeUnset });

    const physicalRows: CountRow[] = [
      { label: 'CD', count: cd },
      { label: 'LP', count: lp },
      { label: '카세트', count: cassette },
      { label: '소장 없음', count: none },
    ];

    let scoreRows: CountRow[] | null = null;
    let scoredCount = 0;
    if (isAuthenticated === true && scoreTotals) {
      const bucketMap = new Map<string, number>(SCORE_BUCKETS.map((label) => [label, 0]));
      for (const album of population) {
        if (isTasteScoreExcludedAlbum(album)) continue;
        const score = scoreTotals.get(album.id);
        if (score == null) continue;
        bump(bucketMap, scoreBucketLabel(score));
        scoredCount += 1;
      }
      scoreRows = SCORE_BUCKETS.map((label) => ({ label, count: bucketMap.get(label) ?? 0 }));
    }

    return { total, genreRows, countryRows, decadeRows, physicalRows, scoreRows, scoredCount };
  }, [albums, scoreTotals, isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div
          className="size-8 animate-spin rounded-full border-2"
          style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
        />
      </div>
    );
  }

  if (loadError) {
    return <p className="py-12 text-center text-sm opacity-70">{loadError}</p>;
  }

  if (stats.total === 0) {
    return <p className="py-12 text-center text-sm opacity-70">집계할 앨범이 없습니다.</p>;
  }

  return (
    <div className="min-w-0 space-y-6">
      <p className="text-sm opacity-80">
        집계 대상 앨범 <span className="font-semibold tabular-nums">{stats.total.toLocaleString()}</span>장
        <span className="opacity-70"> · 플레이리스트 제외</span>
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StatCard title="장르1별">
          <HorizontalBarChart rows={stats.genreRows} />
          <CountList rows={stats.genreRows} total={stats.total} />
        </StatCard>

        <StatCard title="국가별">
          <HorizontalBarChart rows={stats.countryRows} />
          <CountList rows={stats.countryRows} total={stats.total} />
        </StatCard>

        <StatCard title="연대별">
          <VerticalBarChart rows={stats.decadeRows} />
          <CountList rows={stats.decadeRows} total={stats.total} />
        </StatCard>

        <StatCard title="실물 소장 현황">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.physicalRows.map((row) => (
              <div
                key={row.label}
                className="rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--border)', background: 'var(--badge-bg)' }}
              >
                <p className="text-xs opacity-70">{row.label}</p>
                <p className="text-lg font-semibold tabular-nums">{row.count.toLocaleString()}</p>
                <p className="text-xs tabular-nums opacity-70">{formatPercent(row.count, stats.total)}</p>
              </div>
            ))}
          </div>
          <p className="text-xs opacity-60">복수 보유 앨범은 CD·LP·카세트 각 항목에 중복 집계됩니다.</p>
        </StatCard>

        <StatCard title="취향 점수 분포">
          {isAuthenticated === true && stats.scoreRows ? (
            <>
              <p className="text-xs opacity-70">
                채점 대상 <span className="font-semibold tabular-nums">{stats.scoredCount.toLocaleString()}</span>장
              </p>
              <VerticalBarChart rows={stats.scoreRows} />
              <CountList rows={stats.scoreRows} total={stats.scoredCount} />
            </>
          ) : (
            <p className="py-8 text-center text-sm opacity-70">
              {isAuthenticated === false
                ? '로그인하면 볼 수 있어요'
                : isAuthenticated === true && scoreFailed
                  ? '취향 점수를 불러오지 못했습니다.'
                  : '취향 점수를 불러오는 중...'}
            </p>
          )}
        </StatCard>
      </div>
    </div>
  );
}
