import type { Album } from '../types';
import { albumHasAllTimeYear } from '../utils';
import {
  TASTE_SCORE_CRITIC_MAX,
  TASTE_SCORE_RULE_MAX,
  calcAlbumTasteScore,
  isTasteScoreExcludedAlbumType,
} from '@/lib/albumTasteScore';

interface AlbumTasteScoreSectionProps {
  viewingItem: Album;
  listenCount: number;
}

export function AlbumTasteScoreSection({ viewingItem, listenCount }: AlbumTasteScoreSectionProps) {
  if (isTasteScoreExcludedAlbumType(viewingItem.album_type)) return null;
  const score = calcAlbumTasteScore({
    hasAllTime: albumHasAllTimeYear(viewingItem.year),
    listenCount,
    ownsCd: viewingItem.owns_cd,
    ownsLp: viewingItem.owns_lp,
    ownsCassette: viewingItem.owns_cassette,
  });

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
      <p className="text-xs tabular-nums opacity-60">
        내 기록 {score.rule}/{TASTE_SCORE_RULE_MAX} · 외부 평가 {score.critic}/
        {TASTE_SCORE_CRITIC_MAX}
        {score.criticIsNeutral ? ' (미집계 · 중립값)' : ''}
      </p>
    </div>
  );
}
