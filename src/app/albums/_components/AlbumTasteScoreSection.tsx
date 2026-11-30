'use client';

import { useEffect, useState } from 'react';
import type { Album } from '../types';
import { albumHasAllTimeYear } from '../utils';
import { calcAlbumTasteScore, isTasteScoreExcludedAlbumType } from '@/lib/albumTasteScore';
import { fetchArtistAllTimeCount } from '@/lib/albumTasteScoreInputs';

interface AlbumTasteScoreSectionProps {
  viewingItem: Album;
  listenCount: number;
  revisitMonths: number;
}

export function AlbumTasteScoreSection({
  viewingItem,
  listenCount,
  revisitMonths,
}: AlbumTasteScoreSectionProps) {
  const albumId = viewingItem.id;
  const artist = viewingItem.artist;
  const excluded = isTasteScoreExcludedAlbumType(viewingItem.album_type);
  const [artistCount, setArtistCount] = useState<{ key: string; count: number } | null>(null);
  const artistKey = `${albumId}:${artist ?? ''}`;

  useEffect(() => {
    if (excluded) return;
    let cancelled = false;
    void (async () => {
      try {
        const count = await fetchArtistAllTimeCount({ id: albumId, artist });
        if (cancelled || count == null) return;
        setArtistCount({ key: artistKey, count });
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [excluded, albumId, artist, artistKey]);

  if (excluded || artistCount?.key !== artistKey) return null;
  const score = calcAlbumTasteScore({
    hasAllTime: albumHasAllTimeYear(viewingItem.year),
    listenCount,
    revisitMonths,
    artistAllTimeCount: artistCount.count,
    ownsCd: viewingItem.owns_cd,
    ownsLp: viewingItem.owns_lp,
    ownsCassette: viewingItem.owns_cassette,
  });
  const breakdown = score.items
    .filter((item) => item.points > 0)
    .map((item) => `${item.label} ${item.points}`)
    .join(' · ');

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold opacity-80">취향 점수</span>
        <span className="text-2xl font-bold tabular-nums">{score.total}</span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ background: 'var(--badge-bg)' }}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${score.total}%`, background: 'var(--accent)' }}
        />
      </div>
      {breakdown ? <p className="text-xs tabular-nums opacity-60">{breakdown}</p> : null}
    </div>
  );
}
