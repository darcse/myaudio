'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
const SCORE_SLICE_MIX = [30, 50, 75, 100] as const;
const OWNED_LABEL = '소장 있음';
const NONE_OWNED_LABEL = '소장 없음';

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

function accentMix(percent: number): string {
  return `color-mix(in srgb, var(--accent) ${percent}%, transparent)`;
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

function HorizontalBarChart({ rows, total }: { rows: CountRow[]; total: number }) {
  const height = Math.max(120, rows.length * 28 + 24);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 88, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <YAxis
          type="category"
          dataKey="label"
          width={108}
          interval={0}
          tick={{ fontSize: 11, fill: 'var(--foreground)' }}
        />
        <Tooltip
          cursor={{ fill: 'var(--badge-bg)' }}
          contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
          formatter={(value) => {
            const count = typeof value === 'number' ? value : Number(value) || 0;
            return [`${count.toLocaleString()}장 · ${formatPercent(count, total)}`, '앨범 수'];
          }}
        />
        <Bar dataKey="count" fill="var(--accent)" radius={[0, 4, 4, 0]}>
          <LabelList
            dataKey="count"
            position="right"
            style={{ fontSize: 10, fill: 'var(--foreground)' }}
            formatter={(value) => {
              const count = typeof value === 'number' ? value : Number(value) || 0;
              return `${count.toLocaleString()}장 · ${formatPercent(count, total)}`;
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function VerticalBarChart({ rows, total }: { rows: CountRow[]; total: number }) {
  const compact = rows.length >= 8;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 28, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" interval={0} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <YAxis allowDecimals={false} width={36} tick={{ fontSize: 10, fill: 'var(--foreground)' }} />
        <Tooltip
          cursor={{ fill: 'var(--badge-bg)' }}
          contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
          formatter={(value) => {
            const count = typeof value === 'number' ? value : Number(value) || 0;
            return [`${count.toLocaleString()}장 · ${formatPercent(count, total)}`, '앨범 수'];
          }}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {rows.map((row) => (
            <Cell key={row.label} fill={row.label === UNSET_LABEL ? 'var(--border)' : 'var(--accent)'} />
          ))}
          <LabelList
            dataKey="count"
            position="top"
            style={{ fontSize: compact ? 9 : 10, fill: 'var(--foreground)' }}
            formatter={(value) => {
              const count = typeof value === 'number' ? value : Number(value) || 0;
              if (compact) return `${count.toLocaleString()}`;
              return `${count.toLocaleString()}장 · ${formatPercent(count, total)}`;
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function DonutLegend({
  rows,
  total,
  colors,
}: {
  rows: CountRow[];
  total: number;
  colors: string[];
}) {
  return (
    <ul className="space-y-1.5 text-xs">
      {rows.map((row, index) => (
        <li key={row.label} className="flex items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-sm"
            style={{ background: colors[index] ?? 'var(--accent)' }}
          />
          <span className="min-w-0 flex-1 truncate">{row.label}</span>
          <span className="shrink-0 tabular-nums opacity-70">
            {row.count.toLocaleString()}장 · {formatPercent(row.count, total)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ScoreDonutChart({ rows, scoredCount }: { rows: CountRow[]; scoredCount: number }) {
  const colors = SCORE_SLICE_MIX.map((percent) => accentMix(percent));
  const slices = rows
    .map((row, index) => ({ ...row, fill: colors[index] ?? accentMix(100) }))
    .filter((row) => row.count > 0);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative mx-auto h-44 w-44 shrink-0 sm:mx-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
            >
              {slices.map((slice) => (
                <Cell key={slice.label} fill={slice.fill} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
              formatter={(value, name) => {
                const count = typeof value === 'number' ? value : Number(value) || 0;
                return [`${count.toLocaleString()}장 · ${formatPercent(count, scoredCount)}`, String(name)];
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-[10px] opacity-70">채점 대상</p>
          <p className="text-sm font-semibold tabular-nums">{scoredCount.toLocaleString()}장</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <DonutLegend rows={rows} total={scoredCount} colors={colors} />
      </div>
    </div>
  );
}

function PhysicalDonutChart({
  ownedCount,
  noneCount,
  total,
}: {
  ownedCount: number;
  noneCount: number;
  total: number;
}) {
  const rows: CountRow[] = [
    { label: OWNED_LABEL, count: ownedCount },
    { label: NONE_OWNED_LABEL, count: noneCount },
  ];
  const colors = [accentMix(100), 'var(--border)'];
  const slices = rows
    .map((row, index) => ({ ...row, fill: colors[index] }))
    .filter((row) => row.count > 0);
  const ownedPercent = formatPercent(ownedCount, total);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative mx-auto h-44 w-44 shrink-0 sm:mx-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
            >
              {slices.map((slice) => (
                <Cell key={slice.label} fill={slice.fill} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--border)', fontSize: 12 }}
              formatter={(value, name) => {
                const count = typeof value === 'number' ? value : Number(value) || 0;
                return [`${count.toLocaleString()}장 · ${formatPercent(count, total)}`, String(name)];
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-[10px] opacity-70">{OWNED_LABEL}</p>
          <p className="text-sm font-semibold tabular-nums">{ownedPercent}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <DonutLegend rows={rows} total={total} colors={colors} />
      </div>
    </div>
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
      { label: NONE_OWNED_LABEL, count: none },
    ];
    const mediaRows = physicalRows.filter((row) => row.label !== NONE_OWNED_LABEL);
    const ownedCount = total - none;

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

    return {
      total,
      genreRows,
      countryRows,
      decadeRows,
      mediaRows,
      ownedCount,
      noneCount: none,
      scoreRows,
      scoredCount,
    };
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
          <HorizontalBarChart rows={stats.genreRows} total={stats.total} />
        </StatCard>

        <StatCard title="국가별">
          <HorizontalBarChart rows={stats.countryRows} total={stats.total} />
        </StatCard>

        <StatCard title="연대별">
          <VerticalBarChart rows={stats.decadeRows} total={stats.total} />
        </StatCard>

        <StatCard title="실물 소장 현황">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <PhysicalDonutChart
                ownedCount={stats.ownedCount}
                noneCount={stats.noneCount}
                total={stats.total}
              />
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-3 gap-3">
              {stats.mediaRows.map((row) => (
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
          </div>
          <p className="text-xs opacity-60">복수 보유 앨범은 CD·LP·카세트 각 항목에 중복 집계됩니다.</p>
        </StatCard>

        <StatCard title="취향 점수 분포">
          {isAuthenticated === true && stats.scoreRows ? (
            <ScoreDonutChart rows={stats.scoreRows} scoredCount={stats.scoredCount} />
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
