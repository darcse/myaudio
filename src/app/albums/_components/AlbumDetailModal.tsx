'use client';

import type { CSSProperties } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { invalidateCatalogLibraryCache } from '@/lib/catalogLibraryCache';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { setPendingAlbumFormTab } from '../albumFormTabIntent';
import type { Album } from '../types';
import {
  hasLyricsTranslationContent,
  type LyricsTrackForMatch,
} from '../lyricsTrackMatch';
import { normalizeAlbumTracksFromDb } from '../utils';
import { AlbumInfoHeroSection, AlbumInfoSection } from './AlbumInfoSection';
import { AlbumIntroSection } from './AlbumIntroSection';
import { AlbumTasteScoreSection } from './AlbumTasteScoreSection';
import { AlbumRecommendedGearSection } from './AlbumRecommendedGearSection';
import { AlbumListenHistorySection } from './AlbumListenHistorySection';
import { AlbumDetailTracksSection } from './AlbumDetailTracksSection';

type DetailTab = 'info' | 'gear' | 'listen' | 'tracks';

interface AlbumDetailModalProps {
  viewingItem: Album;
  aiRecommendedHeadphones?: { id: number; brand: string; model: string; image_url?: string | null }[];
  albumIntro: string;
  audioTags: string[];
  albumIntroLoading: boolean;
  onRefreshAlbumIntro: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete?: () => void;
  isAuthenticated: boolean | null;
  isDeleting?: boolean;
  onNavigateToMood?: (moodName: string) => void;
  onAlbumPatch?: (album: Album) => void;
  onHeadfiClick?: (headfiId: number) => void;
}

const modalPanelStyle: CSSProperties = {
  padding: 0,
  background: 'var(--album-modal-bg)',
  maxHeight: 'min(56rem, calc(100dvh - 2rem))',
  height: 'min(56rem, calc(100dvh - 2rem))',
};

const modalBodyScrollStyle: CSSProperties = {
  flex: '1 1 0%',
  minHeight: 0,
  overflowY: 'auto',
  WebkitOverflowScrolling: 'touch',
};

const modalActionIconClass =
  'flex size-8 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40';

const TAB_ITEMS: { id: DetailTab; label: string }[] = [
  { id: 'info', label: '앨범 정보' },
  { id: 'gear', label: '추천 리시버' },
  { id: 'listen', label: '감상 기록' },
  { id: 'tracks', label: '트랙리스트' },
];

function tabButtonClass(active: boolean): string {
  return `inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-0.5 pb-3 text-xs transition-colors sm:gap-1.5 sm:px-1 sm:text-sm ${
    active
      ? 'border-[var(--active)] font-semibold text-[var(--active)] opacity-100'
      : 'border-transparent opacity-60 hover:opacity-90'
  }`;
}

const EMPTY_AI_RECOMMENDED_HEADPHONES: {
  id: number;
  brand: string;
  model: string;
  image_url?: string | null;
}[] = [];

export function AlbumDetailModal({
  viewingItem,
  aiRecommendedHeadphones = EMPTY_AI_RECOMMENDED_HEADPHONES,
  albumIntro,
  audioTags,
  albumIntroLoading,
  onRefreshAlbumIntro,
  onClose,
  onEdit,
  isAuthenticated,
  onNavigateToMood,
  onAlbumPatch,
  onHeadfiClick,
}: AlbumDetailModalProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DetailTab>('info');
  const [listenHistoryCount, setListenHistoryCount] = useState(0);
  const [listenHistoryMonths, setListenHistoryMonths] = useState(0);
  const [listenHistoryLoaded, setListenHistoryLoaded] = useState(false);
  const [hasLyricsTracks, setHasLyricsTracks] = useState(false);
  const [lyricsTracksForMatch, setLyricsTracksForMatch] = useState<LyricsTrackForMatch[]>([]);
  const tracksCount = normalizeAlbumTracksFromDb(viewingItem.tracks).length;
  const [localAiHeadphones, setLocalAiHeadphones] = useState(aiRecommendedHeadphones);
  const [localAiReason, setLocalAiReason] = useState<string | null>(
    viewingItem.ai_recommended_headphone_reason?.trim() || null,
  );
  const [aiRecommendLoading, setAiRecommendLoading] = useState(false);
  const [bestMatchRefreshKey, setBestMatchRefreshKey] = useState(0);

  useLockBodyScroll();

  useEffect(() => {
    setActiveTab('info');
    setListenHistoryCount(0);
    setListenHistoryMonths(0);
    setListenHistoryLoaded(false);
    setHasLyricsTracks(false);
    setLyricsTracksForMatch([]);
    setBestMatchRefreshKey(0);
  }, [viewingItem.id]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = createClient();
        const { data: trackRows, error: trackError } = await client
          .from('lyrics_translation_tracks')
          .select('id, track_number, track_title')
          .eq('album_id', viewingItem.id)
          .order('track_number');
        if (cancelled) return;
        if (trackError || !trackRows) {
          setHasLyricsTracks(false);
          setLyricsTracksForMatch([]);
          return;
        }
        setHasLyricsTracks(trackRows.length > 0);
        if (trackRows.length === 0) {
          setLyricsTracksForMatch([]);
          return;
        }

        const ids = trackRows.map((row) => row.id);
        const { data: translationRows, error: translationError } = await client
          .from('lyrics_translations')
          .select('track_id, lyrics_text, translated_lines')
          .in('track_id', ids);
        if (cancelled) return;
        if (translationError) {
          setLyricsTracksForMatch([]);
          return;
        }

        const hasLyricsByTrack = new Set<string>();
        for (const row of translationRows ?? []) {
          if (
            row?.track_id &&
            hasLyricsTranslationContent({
              lyrics_text: row.lyrics_text,
              translated_lines: row.translated_lines,
            })
          ) {
            hasLyricsByTrack.add(row.track_id);
          }
        }

        setLyricsTracksForMatch(
          trackRows.map((row) => ({
            id: row.id,
            track_number: Number(row.track_number),
            track_title: String(row.track_title ?? ''),
            hasLyrics: hasLyricsByTrack.has(row.id),
          })),
        );
      } catch {
        if (cancelled) return;
        setHasLyricsTracks(false);
        setLyricsTracksForMatch([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewingItem.id]);

  useEffect(() => {
    setLocalAiReason(viewingItem.ai_recommended_headphone_reason?.trim() || null);
  }, [viewingItem.id, viewingItem.ai_recommended_headphone_reason]);

  useEffect(() => {
    const ids = viewingItem.ai_recommended_headphone_ids ?? [];
    if (ids.length === 0) {
      setLocalAiHeadphones([]);
      return;
    }
    const propIds = aiRecommendedHeadphones.map((h) => h.id);
    const propMatches =
      propIds.length === ids.length && ids.every((id, idx) => propIds[idx] === id);
    if (propMatches) {
      setLocalAiHeadphones(aiRecommendedHeadphones);
      return;
    }
    void createClient()
      .from('headfi')
      .select('id, brand, model, image_url')
      .in('id', ids)
      .then(({ data }) => {
        const ordered = ids
          .map((id) => (data || []).find((h) => h.id === id))
          .filter(
            (h): h is { id: number; brand: string; model: string; image_url: string | null } => !!h,
          )
          .map((h) => ({
            id: h.id,
            brand: h.brand || '',
            model: h.model || '',
            image_url: h.image_url ?? null,
          }));
        setLocalAiHeadphones(ordered);
      });
  }, [viewingItem.id, viewingItem.ai_recommended_headphone_ids, aiRecommendedHeadphones]);

  const handleListenHistoryLoaded = useCallback(() => setListenHistoryLoaded(true), []);

  const handleRefreshAiRecommend = useCallback(async () => {
    if (isAuthenticated !== true || !onAlbumPatch) return;
    setAiRecommendLoading(true);
    try {
      const res = await fetch('/api/album-headphone-recommend', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumId: viewingItem.id }),
      });
      let payload: { error?: string; headphone_ids?: number[]; reason?: string } = {};
      try {
        payload = await res.json();
      } catch {
        throw new Error('parse');
      }
      if (!res.ok) throw new Error(payload.error ?? 'Recommendation failed');
      const ids = payload.headphone_ids ?? [];
      const reason = (payload.reason ?? '').trim();
      const updated: Album = {
        ...viewingItem,
        ai_recommended_headphone_ids: ids.length > 0 ? ids : null,
        ai_recommended_headphone_reason: reason || null,
      };
      onAlbumPatch(updated);
      setLocalAiReason(reason || null);
      if (ids.length > 0) {
        const { data } = await createClient()
          .from('headfi')
          .select('id, brand, model, image_url')
          .in('id', ids);
        const ordered = ids
          .map((id) => (data || []).find((h) => h.id === id))
          .filter(
            (h): h is { id: number; brand: string; model: string; image_url: string | null } => !!h,
          )
          .map((h) => ({
            id: h.id,
            brand: h.brand || '',
            model: h.model || '',
            image_url: h.image_url ?? null,
          }));
        setLocalAiHeadphones(ordered);
      } else {
        setLocalAiHeadphones([]);
      }
      invalidateCatalogLibraryCache();
      toast.success('AI 추천을 갱신했습니다.');
    } catch {
      toast.error('AI 추천 갱신에 실패했습니다.');
    } finally {
      setAiRecommendLoading(false);
    }
  }, [isAuthenticated, onAlbumPatch, viewingItem]);

  const modalTree = (
    <div className="modal-overlay-apple fixed inset-0 z-[60] box-border flex flex-col overflow-hidden p-4">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div
          className="modal-panel-apple relative flex min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-[var(--radius-lg)]"
          style={modalPanelStyle}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-4 z-20 w-8 h-8 flex items-center justify-center rounded-full text-lg font-semibold text-white transition-all hover:scale-110"
            style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
          >
            &times;
          </button>

          <AlbumInfoHeroSection
            viewingItem={viewingItem}
            onClose={onClose}
            isAuthenticated={isAuthenticated}
            onAlbumPatch={onAlbumPatch}
          />

          <div className="mt-4 shrink-0 border-b px-6" style={{ borderColor: 'var(--border)' }}>
            <div className="-mb-px flex items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto scrollbar-hide sm:gap-4">
                {TAB_ITEMS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={tabButtonClass(activeTab === tab.id)}
                    aria-pressed={activeTab === tab.id}
                  >
                    {tab.label}
                    {tab.id === 'listen' && listenHistoryCount > 0 ? (
                      <span className="badge-apple inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center px-1.5 text-[10px] font-semibold tabular-nums leading-none">
                        {listenHistoryCount}
                      </span>
                    ) : null}
                    {tab.id === 'tracks' && tracksCount > 0 ? (
                      <span className="badge-apple inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center px-1.5 text-[10px] font-semibold tabular-nums leading-none">
                        {tracksCount}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
              {isAuthenticated ? (
                <div className="flex shrink-0 items-center gap-0.5 pb-3">
                  <button
                    type="button"
                    onClick={onEdit}
                    className={modalActionIconClass}
                    style={{ color: 'var(--foreground)' }}
                    aria-label="정보 수정하기"
                    title="정보 수정하기"
                  >
                    <Pencil className="size-4" strokeWidth={2} />
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div className="scrollbar-hide min-h-0 flex-1 overscroll-y-contain" style={modalBodyScrollStyle}>
              <div className="min-w-0 p-6 space-y-5">
                <div className={activeTab === 'info' ? 'space-y-5' : 'hidden'} aria-hidden={activeTab !== 'info'}>
                  {isAuthenticated === true ? (
                    <AlbumTasteScoreSection
                      viewingItem={viewingItem}
                      listenStats={
                        listenHistoryLoaded
                          ? { count: listenHistoryCount, months: listenHistoryMonths }
                          : null
                      }
                    />
                  ) : null}
                  <AlbumInfoSection
                    viewingItem={viewingItem}
                    isAuthenticated={isAuthenticated}
                    onNavigateToMood={onNavigateToMood}
                    onAlbumPatch={onAlbumPatch}
                    onClose={onClose}
                  />
                  <AlbumIntroSection
                    viewingItem={viewingItem}
                    albumIntro={albumIntro}
                    audioTags={audioTags}
                    albumIntroLoading={albumIntroLoading}
                    onRefreshAlbumIntro={onRefreshAlbumIntro}
                    isAuthenticated={isAuthenticated}
                    variant="tab"
                  />
                </div>

                <div className={activeTab === 'gear' ? '' : 'hidden'} aria-hidden={activeTab !== 'gear'}>
                  <AlbumRecommendedGearSection
                    albumId={viewingItem.id}
                    bestMatchComboId={viewingItem.best_match_combo_id}
                    bestMatchHeadphoneId={viewingItem.best_match_headphone_id}
                    refreshKey={bestMatchRefreshKey}
                    aiRecommendedHeadphones={localAiHeadphones}
                    aiRecommendReason={localAiReason}
                    albumIntroLoading={albumIntroLoading}
                    aiRecommendLoading={aiRecommendLoading}
                    isAuthenticated={isAuthenticated}
                    onClose={onClose}
                    onHeadfiClick={onHeadfiClick}
                    onRefreshAiRecommend={
                      isAuthenticated === true && onAlbumPatch
                        ? () => void handleRefreshAiRecommend()
                        : undefined
                    }
                  />
                </div>

                <div className={activeTab === 'listen' ? '' : 'hidden'} aria-hidden={activeTab !== 'listen'}>
                  <AlbumListenHistorySection
                    albumId={viewingItem.id}
                    isAuthenticated={isAuthenticated}
                    variant="tab"
                    onHeadfiClick={onHeadfiClick}
                    onHistoryCountChange={setListenHistoryCount}
                    onHistoryMonthsChange={setListenHistoryMonths}
                    onHistoryLoaded={handleListenHistoryLoaded}
                    onHistoryChanged={() => setBestMatchRefreshKey((key) => key + 1)}
                  />
                </div>

                <div className={activeTab === 'tracks' ? '' : 'hidden'} aria-hidden={activeTab !== 'tracks'}>
                  <AlbumDetailTracksSection
                    viewingItem={viewingItem}
                    hasLyricsTracks={hasLyricsTracks}
                    lyricsTracks={lyricsTracksForMatch}
                    onOpenLyrics={() => {
                      onClose();
                      router.push(`/lyrics/${viewingItem.id}`);
                    }}
                    onOpenTrackLyrics={(trackId) => {
                      onClose();
                      router.push(`/lyrics/${viewingItem.id}/${trackId}`);
                    }}
                    onEditForTracks={() => {
                      setPendingAlbumFormTab('tracks');
                      onEdit();
                    }}
                    onAlbumPatch={onAlbumPatch}
                    onImported={() => {
                      invalidateCatalogLibraryCache();
                    }}
                    isAuthenticated={isAuthenticated}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalTree, document.body);
}
