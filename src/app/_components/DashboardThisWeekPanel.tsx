/* eslint-disable @next/next/no-img-element */
'use client';

import { Crown, Disc, Flame, UserCircle } from 'lucide-react';
import type { AlbumListenRankItem } from '@/app/albums/stats/albumListenStats';
import {
  formatWeekRangeLabel,
  type WeekRange,
  type WeeklyHotArtistItem,
  type WeeklyListenStats,
} from '@/lib/weeklyHot';

type DashboardThisWeekPanelProps = {
  weekRange: WeekRange;
  hotArtist: WeeklyHotArtistItem | null;
  hotAlbums: AlbumListenRankItem[];
  stats: WeeklyListenStats;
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
}: {
  thumbnail: React.ReactNode;
  title: string;
  subtitle: string;
  ariaLabel: string;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${title} · ${subtitle}`}
      aria-label={ariaLabel}
      className={`flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
        highlight
          ? 'border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-gradient-to-r from-[color-mix(in_srgb,var(--accent)_16%,transparent)] to-transparent hover:from-[color-mix(in_srgb,var(--accent)_24%,transparent)]'
          : 'hover:bg-[var(--badge-bg)]'
      }`}
    >
      {thumbnail}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs opacity-60">{subtitle}</span>
      </span>
    </button>
  );
}

export function DashboardThisWeekPanel({
  weekRange,
  hotArtist,
  hotAlbums,
  stats,
  artistProfileUrl,
  onAlbumClick,
  onArtistClick,
}: DashboardThisWeekPanelProps) {
  const hasData = stats.listenCount > 0;
  const albums = hotAlbums.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h2 className="inline-flex items-center gap-1.5 text-[15px] font-semibold leading-none opacity-80">
            <Flame className="size-4 shrink-0 opacity-80" strokeWidth={1.5} aria-hidden />
            <span className="leading-none">이번 주</span>
          </h2>
          <p className="text-xs leading-none tabular-nums opacity-55">
            {formatWeekRangeLabel(weekRange)}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {hasData ? (
            <p className="text-xs leading-none tabular-nums opacity-70">
              아티스트 {stats.artistCount}명 · 앨범 {stats.albumCount}장 · 청취 {stats.listenCount}회
            </p>
          ) : null}
        </div>
      </div>

      {hasData ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <div className="flex w-full flex-col gap-1">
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
            {albums.map((item, index) => (
              <HotRow
                key={item.albumId}
                thumbnail={
                  <span className="relative flex size-10 shrink-0 items-center justify-center">
                    <span
                      className="flex size-10 items-center justify-center overflow-hidden rounded-lg"
                      style={{ background: 'var(--badge-bg)' }}
                    >
                      {item.coverImageUrl ? (
                        <img src={item.coverImageUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <Disc className="size-5 opacity-40" strokeWidth={1.5} aria-hidden />
                      )}
                    </span>
                    <span
                      className="absolute -left-1 -top-1 flex size-4 items-center justify-center rounded-full text-[10px] font-bold tabular-nums text-white"
                      style={{ background: 'rgba(0,0,0,0.55)' }}
                      aria-hidden
                    >
                      {index + 1}
                    </span>
                  </span>
                }
                title={item.albumName}
                subtitle={item.artist ? `${item.artist} · ${item.listenCount}회` : `${item.listenCount}회`}
                ariaLabel={`${item.albumName} 앨범 상세`}
                onClick={() => onAlbumClick(item.albumId)}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="flex min-h-0 flex-1 items-center text-sm opacity-60">이번 주 청취 기록이 없습니다</p>
      )}
    </div>
  );
}
