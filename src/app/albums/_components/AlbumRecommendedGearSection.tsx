'use client';

import Image from 'next/image';
import { Headphones, RefreshCw, Sparkles } from 'lucide-react';
import { stripHeadphoneIdSuffixes } from '@/lib/utils';
import { useAlbumBestMatch } from '../_hooks/useAlbumBestMatch';

type HeadphoneRow = { id: number; brand: string; model: string; image_url?: string | null };

type AlbumRecommendedGearSectionProps = {
  albumId: number;
  bestMatchComboId?: string | null;
  bestMatchHeadphoneId?: number | null;
  refreshKey?: number;
  aiRecommendedHeadphones: HeadphoneRow[];
  aiRecommendReason: string | null;
  albumIntroLoading: boolean;
  aiRecommendLoading: boolean;
  isAuthenticated: boolean | null;
  onClose: () => void;
  onHeadfiClick?: (headfiId: number) => void;
  onRefreshAiRecommend?: () => void;
};

function HeadphoneThumb({ imageUrl, alt }: { imageUrl?: string | null; alt: string }) {
  const boxClass = 'relative size-11 shrink-0 overflow-hidden rounded-lg';
  const boxStyle = { background: 'var(--card-bg)', border: '1px solid var(--border)' };
  if (!imageUrl?.trim()) {
    return (
      <div className={`${boxClass} flex items-center justify-center`} style={boxStyle}>
        <Headphones className="size-5 opacity-35" strokeWidth={1.5} aria-hidden />
      </div>
    );
  }
  return (
    <div className={boxClass} style={boxStyle}>
      <Image
        src={imageUrl}
        alt={alt}
        fill
        className="object-cover"
        sizes="44px"
        loading="lazy"
        unoptimized
      />
    </div>
  );
}

function HeadphoneGrid({
  headphones,
  onClose,
  onHeadfiClick,
  showRank,
}: {
  headphones: HeadphoneRow[];
  onClose: () => void;
  onHeadfiClick?: (headfiId: number) => void;
  showRank?: boolean;
}) {
  if (headphones.length === 0) return null;
  return (
    <div className={`grid gap-2 ${showRank ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
      {headphones.map((h, idx) => {
        const cardClass =
          'flex w-full min-h-[4.5rem] items-center gap-2.5 rounded-xl p-2.5 text-left text-[11px] font-semibold leading-tight transition-opacity hover:opacity-90';
        const cardStyle = {
          background: 'var(--badge-bg)',
          border: '1px solid var(--border)',
          color: 'var(--foreground)',
        };
        const thumbAlt = `${h.brand} ${h.model}`.trim() || '리시버';
        const inner = (
          <>
            <HeadphoneThumb imageUrl={h.image_url} alt={thumbAlt} />
            <div className="min-w-0 flex-1">
              {showRank ? (
                <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide tabular-nums opacity-60">
                  {idx + 1}순위
                </span>
              ) : null}
              <span className="line-clamp-1 block w-full">{h.brand}</span>
              <span className="line-clamp-2 block w-full text-[10px] font-medium opacity-75">{h.model}</span>
            </div>
          </>
        );
        if (onHeadfiClick) {
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => onHeadfiClick(h.id)}
              className={cardClass}
              style={cardStyle}
            >
              {inner}
            </button>
          );
        }
        return (
          <a
            key={h.id}
            href={`/headfi?view=${h.id}`}
            className={cardClass}
            style={cardStyle}
            onClick={onClose}
          >
            {inner}
          </a>
        );
      })}
    </div>
  );
}

export function AlbumRecommendedGearSection({
  albumId,
  bestMatchComboId,
  bestMatchHeadphoneId,
  refreshKey = 0,
  aiRecommendedHeadphones,
  aiRecommendReason,
  albumIntroLoading,
  aiRecommendLoading,
  isAuthenticated,
  onClose,
  onHeadfiClick,
  onRefreshAiRecommend,
}: AlbumRecommendedGearSectionProps) {
  const bestMatch = useAlbumBestMatch(
    {
      id: albumId,
      best_match_combo_id: bestMatchComboId,
      best_match_headphone_id: bestMatchHeadphoneId,
    },
    refreshKey,
  );
  const aiReason = stripHeadphoneIdSuffixes(aiRecommendReason?.trim() ?? '');
  const aiBusy = aiRecommendLoading || albumIntroLoading;
  const hasBestMatchContent = Boolean(bestMatch.comboLabel || bestMatch.headphone);

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold opacity-90">
          <Headphones className="size-4 shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
          베스트 매칭
        </h3>
        <p className="mb-3 text-[11px] opacity-60">
          수동 추천을 변경하려면 우측 상단 「정보 수정하기」에서 편집해 주세요.
        </p>
        {bestMatch.loading ? (
          <p className="text-xs opacity-60">베스트 매칭을 불러오는 중…</p>
        ) : hasBestMatchContent ? (
          <div className="space-y-3">
            {bestMatch.source === 'history' && bestMatch.historyCount != null ? (
              <p className="text-[11px] tabular-nums opacity-60">
                감상 기록 기준 · {bestMatch.historyCount}회
              </p>
            ) : null}
            {bestMatch.comboLabel ? (
              <p
                className="rounded-xl px-3 py-2 text-xs font-medium"
                style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
              >
                {bestMatch.comboLabel}
              </p>
            ) : null}
            {bestMatch.headphone ? (
              <HeadphoneGrid
                headphones={[bestMatch.headphone]}
                onClose={onClose}
                onHeadfiClick={onHeadfiClick}
              />
            ) : null}
          </div>
        ) : (
          <p className="text-xs opacity-60">
            베스트 매칭이 아직 없습니다. 정보 수정하기에서 지정하거나 감상 기록을 남겨 주세요.
          </p>
        )}
      </section>

      <section className="border-t pt-6" style={{ borderColor: 'var(--border)' }}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold opacity-90">
            <Sparkles className="size-4 shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
            AI 추천 리시버
          </h3>
          {isAuthenticated === true && onRefreshAiRecommend ? (
            <button
              type="button"
              onClick={onRefreshAiRecommend}
              disabled={aiBusy}
              className="shrink-0 rounded-lg p-1.5 transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
              style={{ color: 'var(--foreground)' }}
              title="AI 추천 리시버 다시 생성"
              aria-label="AI 추천 리시버 다시 생성"
            >
              <RefreshCw className={`size-4 ${aiRecommendLoading ? 'animate-spin' : ''}`} />
            </button>
          ) : null}
        </div>
        {aiRecommendLoading ? (
          <div className="mb-4 flex flex-col items-center justify-center gap-3 py-6">
            <div
              className="h-6 w-6 animate-spin rounded-full border-2"
              style={{
                borderColor: 'var(--border)',
                borderTopColor: 'var(--foreground)',
              }}
              aria-hidden
            />
            <p className="text-xs opacity-70">Gemini가 리시버 추천을 분석 중이에요...</p>
          </div>
        ) : albumIntroLoading ? (
          <p className="mb-4 text-xs opacity-60">앨범 소개 생성 중입니다.</p>
        ) : aiReason ? (
          <p
            className="mb-4 whitespace-pre-line rounded-xl p-3 text-xs leading-relaxed opacity-80"
            style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
          >
            {aiReason}
          </p>
        ) : (
          <p className="mb-4 text-xs opacity-60">AI 추천 이유가 아직 없습니다.</p>
        )}
        {!aiRecommendLoading && aiRecommendedHeadphones.length > 0 ? (
          <HeadphoneGrid
            headphones={aiRecommendedHeadphones.slice(0, 2)}
            onClose={onClose}
            onHeadfiClick={onHeadfiClick}
            showRank
          />
        ) : !aiRecommendLoading ? (
          <p className="text-xs opacity-60">AI 추천 리시버가 없습니다.</p>
        ) : null}
      </section>
    </div>
  );
}
