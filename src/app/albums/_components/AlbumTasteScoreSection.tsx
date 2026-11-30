'use client';

import { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Album } from '../types';
import { albumHasAllTimeYear } from '../utils';
import {
  TASTE_SCORE_CRITIC_MAX,
  TASTE_SCORE_RULE_MAX,
  calcAlbumTasteScore,
  isTasteScoreExcludedAlbumType,
} from '@/lib/albumTasteScore';
import type { AlbumCriticSourcesStored } from '@/lib/albumCriticScore';
import { invalidateCatalogLibraryCache } from '@/lib/catalogLibraryCache';

interface AlbumTasteScoreSectionProps {
  viewingItem: Album;
  listenCount: number;
  onAlbumPatch?: (album: Album) => void;
}

interface CriticScorePayload {
  error?: string;
  skipped?: boolean;
  score_critic?: number | null;
  score_critic_sources?: AlbumCriticSourcesStored | null;
  score_critic_at?: string | null;
  score_critic_model?: string | null;
}

function formatSourceNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function AlbumTasteScoreSection({
  viewingItem,
  listenCount,
  onAlbumPatch,
}: AlbumTasteScoreSectionProps) {
  const [loadingAlbumId, setLoadingAlbumId] = useState<number | null>(null);
  const [errorState, setErrorState] = useState<{ albumId: number; message: string } | null>(null);
  const viewingItemRef = useRef(viewingItem);
  viewingItemRef.current = viewingItem;

  if (isTasteScoreExcludedAlbumType(viewingItem.album_type)) return null;
  const score = calcAlbumTasteScore({
    hasAllTime: albumHasAllTimeYear(viewingItem.year),
    listenCount,
    ownsCd: viewingItem.owns_cd,
    ownsLp: viewingItem.owns_lp,
    ownsCassette: viewingItem.owns_cassette,
    scoreCritic: viewingItem.score_critic,
  });
  const criticStatus = score.criticIsNeutral
    ? viewingItem.score_critic_at
      ? ' (평가 자료 부족 · 중립값)'
      : ' (미집계 · 중립값)'
    : '';
  const criticSources = viewingItem.score_critic_sources?.sources ?? [];
  const loading = loadingAlbumId === viewingItem.id;
  const error = errorState?.albumId === viewingItem.id ? errorState.message : null;

  const handleRescore = async () => {
    const albumId = viewingItem.id;
    setLoadingAlbumId(albumId);
    setErrorState(null);
    try {
      const res = await fetch('/api/album-critic-score', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumId }),
      });
      let payload: CriticScorePayload = {};
      try {
        payload = await res.json();
      } catch {
        throw new Error('parse');
      }
      if (!res.ok) throw new Error(payload.error ?? 'Scoring failed');
      if (payload.skipped) return;
      if (viewingItemRef.current.id === albumId) {
        onAlbumPatch?.({
          ...viewingItemRef.current,
          score_critic: payload.score_critic ?? null,
          score_critic_sources: payload.score_critic_sources ?? null,
          score_critic_at: payload.score_critic_at ?? null,
          score_critic_model: payload.score_critic_model ?? null,
        });
      }
      invalidateCatalogLibraryCache();
    } catch {
      setErrorState({ albumId, message: '외부 평가를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    } finally {
      setLoadingAlbumId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold opacity-80">취향 점수</span>
        <div className="flex items-center gap-1">
          <span className="text-2xl font-bold tabular-nums">{score.total}</span>
          {onAlbumPatch ? (
            <button
              type="button"
              onClick={() => void handleRescore()}
              disabled={loading}
              aria-busy={loading}
              className="shrink-0 p-1.5 rounded-lg transition-opacity hover:opacity-90 disabled:opacity-40 disabled:pointer-events-none"
              style={{ color: 'var(--foreground)' }}
              title="외부 평가 재채점"
              aria-label="외부 평가 재채점"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          ) : null}
        </div>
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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs tabular-nums opacity-60">
            내 기록 {score.rule}/{TASTE_SCORE_RULE_MAX} · 외부 평가 {score.critic}/
            {TASTE_SCORE_CRITIC_MAX}
            {criticStatus}
          </p>
          {criticSources.length > 0 ? (
            <p className="mt-0.5 text-[10px] tabular-nums opacity-40">
              {criticSources
                .map((source) => `${source.name} ${formatSourceNumber(source.score)}/${formatSourceNumber(source.scale)}`)
                .join(' · ')}
            </p>
          ) : null}
          {error ? (
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
