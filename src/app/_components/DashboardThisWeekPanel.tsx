/* eslint-disable @next/next/no-img-element */
'use client';

import { Crown, Disc, UserCircle } from 'lucide-react';
import type { AlbumListenRankItem } from '@/app/albums/stats/albumListenStats';
import {
  formatWeekRangeLabel,
  type WeekRange,
  type WeeklyDailyCount,
  type WeeklyHotArtistItem,
  type WeeklyListenStats,
} from '@/lib/weeklyHot';

type DashboardThisWeekPanelProps = {
  weekRange: WeekRange;
  hotArtist: WeeklyHotArtistItem | null;
  hotAlbums: AlbumListenRankItem[];
  stats: WeeklyListenStats;
  dailyCounts: WeeklyDailyCount[];
  artistProfileUrl: string | null;
  onAlbumClick: (albumId: number) => void;
  onArtistClick: (artistName: string) => void;
};

function HotRow({
  thumbnail,
  title,
  subtitle,
  ariaLabel,
  onClick,
  highlight = false,
  rank,
  trailing,
}: {
  thumbnail: React.ReactNode;
  title: string;
  subtitle: string;
  ariaLabel: string;
  onClick: () => void;
  highlight?: boolean;
  rank?: string;
  trailing?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={[title, subtitle, trailing].filter(Boolean).join(' · ')}
      aria-label={ariaLabel}
      className={`flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
        highlight
          ? 'rounded-lg border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-gradient-to-r from-[color-mix(in_srgb,var(--accent)_16%,transparent)] to-transparent px-1.5 py-1 hover:from-[color-mix(in_srgb,var(--accent)_24%,transparent)]'
          : 'border-t border-[var(--border)] px-0.5 py-2.5 hover:bg-[var(--badge-bg)]'
      }`}
    >
      {rank ? (
        <span className="w-4 shrink-0 text-xs tabular-nums opacity-60" aria-hidden>
          {rank}
        </span>
      ) : null}
      {thumbnail}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs opacity-60">{subtitle}</span>
      </span>
      {trailing ? <span className="shrink-0 text-xs tabular-nums opacity-80">{trailing}</span> : null}
    </button>
  );
}

function formatDayTitle(day: WeeklyDailyCount): string {
  const [, month, date] = day.dateKey.split('-').map((part) => parseInt(part, 10));
  return `${month}/${date} ${day.listenCount}회`;
}

function WeeklyDailyChart({ dailyCounts }: { dailyCounts: WeeklyDailyCount[] }) {
  const maxCount = Math.max(0, ...dailyCounts.map((day) => day.listenCount));
  const summary = `최근 7일 일별 청취: ${dailyCounts
    .map((day) => `${day.weekday} ${day.listenCount}회`)
    .join(', ')}`;
  return (
    <div role="img" aria-label={summary} className="flex h-28 shrink-0 gap-2">
      {dailyCounts.map((day, index) => {
        const isToday = index === dailyCounts.length - 1;
        const ratio = maxCount > 0 ? day.listenCount / maxCount : 0;
        return (
          <div
            key={day.dateKey}
            title={formatDayTitle(day)}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex w-full flex-1 items-end justify-center border-b border-[var(--border)]">
              {day.listenCount > 0 ? (
                <div
                  className="w-[70%] rounded-t-[2px]"
                  style={{
                    height: `${Math.max(ratio * 100, 4)}%`,
                    background: isToday ? 'var(--gold)' : 'var(--chart-bar)',
                  }}
                />
              ) : null}
            </div>
            <span className={`text-[11px] leading-none ${isToday ? 'font-semibold' : 'opacity-60'}`}>
              {day.weekday}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function DashboardThisWeekPanel({
  weekRange,
  hotArtist,
  hotAlbums,
  stats,
  dailyCounts,
  artistProfileUrl,
  onAlbumClick,
  onArtistClick,
}: DashboardThisWeekPanelProps) {
  const hasData = stats.listenCount > 0;
  const albums = hotAlbums.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex shrink-0 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <h2 className="home-label text-[17px] font-semibold leading-none">이번 주</h2>
          <p className="text-xs leading-none tabular-nums opacity-55">
            {formatWeekRangeLabel(weekRange)}
          </p>
        </div>
        {hasData ? (
          <p className="text-xs tabular-nums opacity-70">
            아티스트 {stats.artistCount}명 · 앨범 {stats.albumCount}장 · 청취 {stats.listenCount}회
          </p>
        ) : null}
      </div>

      {hasData ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <WeeklyDailyChart dailyCounts={dailyCounts} />
          <div className="flex w-full flex-col gap-2">
            {hotArtist ? (
              <HotRow
                highlight
                thumbnail={
                  <span className="relative flex size-10 shrink-0 items-center justify-center">
                    <span
                      className="flex size-10 items-center justify-center overflow-hidden rounded-full"
                      style={{ background: 'var(--badge-bg)' }}
                    >
                      {artistProfileUrl ? (
                        <img src={artistProfileUrl} alt="" className="size-full object-cover object-top" />
                      ) : (
                        <UserCircle className="size-6 opacity-40" strokeWidth={1.25} aria-hidden />
                      )}
                    </span>
                    <span
                      className="absolute -left-1 -top-1 flex size-4 items-center justify-center rounded-full text-white"
                      style={{ background: 'rgba(0,0,0,0.55)' }}
                      aria-hidden
                    >
                      <Crown className="size-2.5" strokeWidth={1.75} />
                    </span>
                  </span>
                }
                title={hotArtist.artistName}
                subtitle={`${hotArtist.listenCount}회`}
                ariaLabel={`${hotArtist.artistName} 아티스트 상세`}
                onClick={() => onArtistClick(hotArtist.artistName)}
              />
            ) : null}
            <div className="flex w-full flex-col">
              {albums.map((item, index) => (
                <HotRow
                  key={item.albumId}
                  rank={String(index + 1).padStart(2, '0')}
                  thumbnail={
                    <span
                      className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[3px]"
                      style={{ background: 'var(--badge-bg)' }}
                    >
                      {item.coverImageUrl ? (
                        <img src={item.coverImageUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <Disc className="size-5 opacity-40" strokeWidth={1.5} aria-hidden />
                      )}
                    </span>
                  }
                  title={item.albumName}
                  subtitle={item.artist ?? ''}
                  trailing={`${item.listenCount}회`}
                  ariaLabel={`${item.albumName} 앨범 상세`}
                  onClick={() => onAlbumClick(item.albumId)}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className="flex min-h-0 flex-1 items-center text-sm opacity-60">이번 주 청취 기록이 없습니다</p>
      )}
    </div>
  );
}
