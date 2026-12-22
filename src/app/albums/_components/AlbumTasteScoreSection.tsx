'use client';

import type { Album } from '../types';
import { TASTE_SCORE_BASE_POINTS } from '@/lib/albumTasteScore';
import { useAlbumTasteScore, type AlbumListenStats } from '@/hooks/useAlbumTasteScore';

interface AlbumTasteScoreSectionProps {
  viewingItem: Album;
  listenStats: AlbumListenStats | null;
}

export function AlbumTasteScoreSection({ viewingItem, listenStats }: AlbumTasteScoreSectionProps) {
  const score = useAlbumTasteScore(viewingItem, { enabled: true, listenStats });
  if (!score) return null;
  const breakdown = [
    `기본 ${TASTE_SCORE_BASE_POINTS}`,
    ...score.items.filter((item) => item.points > 0).map((item) => `${item.label} ${item.points}`),
  ].join(' · ');

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold opacity-80">취향 점수</span>
        <span className="text-2xl font-bold tabular-nums" style={{ color: 'var(--gold)' }}>
          {score.total}
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ background: 'var(--badge-bg)' }}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${score.total}%`,
            background: 'linear-gradient(90deg, var(--meter-start), var(--gold))',
          }}
        />
      </div>
      <p className="text-xs tabular-nums opacity-60">{breakdown}</p>
    </div>
  );
}
