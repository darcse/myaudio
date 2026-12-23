'use client';

import { ArtistProfileHero } from '@/app/artists/_components/ArtistProfileImage';
import { RankImage, RankName } from '@/app/insights/_components/HallOfFame';
import type { AlbumListenRankItem } from '../albumListenStats';
import {
  WEEKLY_HOT_ALBUM_LIMIT,
  formatWeekRangeLabel,
  type WeekRange,
  type WeeklyHotArtistItem,
} from '@/lib/weeklyHot';

type WeeklyHotAlbumsSectionProps = {
  items: AlbumListenRankItem[];
  hotArtist: WeeklyHotArtistItem | null;
  artistProfileUrl: string | null;
  weekRange: WeekRange;
  onAlbumClick: (albumId: number) => void;
  onArtistClick: (artistName: string) => void;
};

function WeeklyHotAlbumItem({
  item,
  rank,
  withDivider,
  onClick,
}: {
  item: AlbumListenRankItem;
  rank: number;
  withDivider: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`grid min-w-0 cursor-pointer grid-cols-[96px_minmax(0,1fr)] items-center gap-4 transition-opacity hover:opacity-90 sm:block ${
        withDivider ? 'border-t border-[var(--border)] pt-4 sm:border-t-0 sm:pt-0' : ''
      }`}
    >
      <RankImage url={item.coverImageUrl} emptyLabel="No Cover" className="w-[96px] sm:w-full" />
      <div className="min-w-0 sm:mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={`text-xs tabular-nums ${rank === 1 ? 'font-bold text-[var(--gold)]' : 'opacity-60'}`}
          >
            {rank}위
          </span>
          <span className="shrink-0 text-base font-bold leading-none tabular-nums">
            {item.listenCount}회
          </span>
        </div>
        <RankName
          name={item.albumName}
          lines={2}
          className="mt-1 font-semibold leading-[1.25]"
          onActivate={onClick}
        />
        <p className="mt-0.5 truncate text-xs opacity-60">{item.artist || '—'}</p>
      </div>
    </div>
  );
}

function WeeklyHotArtist({
  artist,
  profileImageUrl,
  onClick,
}: {
  artist: WeeklyHotArtistItem | null;
  profileImageUrl: string | null;
  onClick: (artistName: string) => void;
}) {
  if (!artist) {
    return <p className="text-sm opacity-60">집계할 아티스트가 없습니다</p>;
  }

  return (
    <div
      onClick={() => onClick(artist.artistName)}
      className="@container min-w-0 cursor-pointer transition-opacity hover:opacity-90"
    >
      <ArtistProfileHero profileImageUrl={profileImageUrl} retryKey={0}>
        <RankName
          name={artist.artistName}
          lines={2}
          className="text-[22px] font-bold leading-[1.15] tracking-tight sm:text-[26px]"
          onActivate={() => onClick(artist.artistName)}
        />
        <p className="mt-2 text-sm tabular-nums opacity-70">청취 {artist.listenCount}회</p>
      </ArtistProfileHero>
    </div>
  );
}

export function WeeklyHotAlbumsSection({
  items,
  hotArtist,
  artistProfileUrl,
  weekRange,
  onAlbumClick,
  onArtistClick,
}: WeeklyHotAlbumsSectionProps) {
  const albumSlots = Array.from(
    { length: WEEKLY_HOT_ALBUM_LIMIT },
    (_, index) => items[index] ?? null,
  );

  return (
    <section className="mb-8">
      <header className="mb-[22px] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <h2 className="home-label text-[17px] font-semibold leading-none">Weekly Hot</h2>
        <p className="text-xs opacity-60">{formatWeekRangeLabel(weekRange)}</p>
      </header>

      {items.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium opacity-80">최근 7일 청취 기록이 없습니다.</p>
          <p className="mt-2 text-sm opacity-60">오늘 포함 최근 7일간 청취하면 여기에 표시됩니다.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)] lg:gap-8">
          <div className="min-w-0">
            <h3 className="mb-3 text-xs font-normal opacity-60">핫 아티스트</h3>
            <WeeklyHotArtist
              artist={hotArtist}
              profileImageUrl={artistProfileUrl}
              onClick={onArtistClick}
            />
          </div>
          <div className="min-w-0 lg:border-l lg:border-[var(--border)] lg:pl-8">
            <h3 className="mb-3 text-xs font-normal opacity-60">핫 앨범</h3>
            <div className="flex flex-col gap-4 sm:grid sm:grid-cols-3">
              {albumSlots.map((item, index) =>
                item ? (
                  <WeeklyHotAlbumItem
                    key={item.albumId}
                    item={item}
                    rank={index + 1}
                    withDivider={index > 0}
                    onClick={() => onAlbumClick(item.albumId)}
                  />
                ) : (
                  <div key={`hot-album-empty-${index}`} className="hidden min-w-0 sm:block" aria-hidden />
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
