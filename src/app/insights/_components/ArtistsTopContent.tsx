/* eslint-disable @next/next/no-img-element */
'use client';

import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import {
  buildAlbumTasteScoreTotals,
  fetchTasteScoreBatchInputs,
  type TasteScoreBatchInputs,
} from '@/lib/albumTasteScoreInputs';
import {
  ARTIST_TASTE_SCORE_TOP_ALBUMS,
  buildArtistTasteScoreRanking,
  type ArtistTasteScoreEntry,
} from '@/lib/artistTasteScore';
import { AlbumDetailModal } from '@/app/albums/_components/AlbumDetailModal';
import { AlbumForm } from '@/app/albums/_components/AlbumForm';
import { useAlbumMutations } from '@/app/albums/_hooks/useAlbumMutations';
import type { Album, AlbumFormData, SelectedAlbum } from '@/app/albums/types';
import { albumToFormData } from '@/app/albums/utils';
import { ArtistDetailModal } from '@/app/artists/_components/ArtistDetailModal';
import { applyAlbumNameRetarget } from '@/app/artists/lib/updateArtistNames';
import { applyAlbumProfileFieldsRetarget } from '@/app/artists/lib/updateArtistProfileFields';
import { buildListenHistoryIndex, countryFlag } from '@/app/artists/utils';
import { createAlbumCoverUploadHandler } from '@/app/albums/albumCoverUpload';
import { RankListSection } from './RankListSection';

const TOP_LIMIT = 30;

interface RankedArtist extends ArtistTasteScoreEntry {
  rank: number;
  imageUrl: string | null;
}

const initialAlbumFormData: AlbumFormData = {
  artist: '',
  artist_type: '',
  country: '',
  album_name: '',
  album_type: '',
  year: ['2026'],
  release_date: '',
  genre1: '',
  genre2: '',
  tags: [],
  classic_instrument: '',
  composer: '',
  composer_country: '',
  composer_era: '',
  composer_wiki_url: '',
  composers: [{ name: '', country: '', era: '', wiki_url: '' }],
  co_artists: [],
  cover_image_url: '',
  matching1: '',
  matching2: '',
  title_song_url: '',
  wiki_url: '',
  album_intro: '',
  best_match_combo_id: '',
  best_match_headphone_id: '',
  mood_names: [],
  owns_cd: false,
  owns_lp: false,
  owns_cassette: false,
  tracks: [],
};

const RISE_CSS = `
@media (prefers-reduced-motion: no-preference) {
  .hof-rise { animation: hof-rise 400ms ease-out backwards; }
}
@keyframes hof-rise {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}
`;

const RISE_STAGGER_MS = 60;

const FIRST_PLACE_STYLE = {
  borderColor: 'var(--accent)',
  boxShadow:
    '0 0 0 1px var(--accent), 0 0 28px color-mix(in srgb, var(--accent) 38%, transparent)',
} as const;

function RankBadge({ rank }: { rank: number }) {
  const background =
    rank === 1
      ? 'var(--accent)'
      : rank <= 3
        ? 'var(--foreground)'
        : 'color-mix(in srgb, var(--foreground) 72%, transparent)';
  return (
    <span
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
      style={{
        background,
        color: rank === 1 ? 'var(--accent-fg)' : 'var(--background)',
      }}
    >
      {rank}
    </span>
  );
}

function ScoreRing({ score }: { score: number }) {
  const percent = Math.min(100, Math.max(0, score));
  return (
    <div
      className="flex size-[52px] shrink-0 items-center justify-center rounded-full"
      style={{
        background: `conic-gradient(var(--accent) ${percent}%, var(--badge-bg) 0)`,
      }}
    >
      <div
        className="flex size-[42px] items-center justify-center rounded-full text-sm font-bold tabular-nums"
        style={{ background: 'var(--card-bg)' }}
      >
        {score}
      </div>
    </div>
  );
}

function ArtistRankCard({
  item,
  index,
  onArtistClick,
}: {
  item: RankedArtist;
  index: number;
  onArtistClick: (name: string) => void;
}) {
  const isPodium = item.rank <= 3;
  const averageLabel =
    item.albumCount < ARTIST_TASTE_SCORE_TOP_ALBUMS
      ? '평균'
      : `상위 ${ARTIST_TASTE_SCORE_TOP_ALBUMS}장 평균`;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onArtistClick(item.name);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onArtistClick(item.name)}
      onKeyDown={handleKeyDown}
      className={`hof-rise flex w-full min-w-0 cursor-pointer flex-col rounded-xl border transition-opacity hover:opacity-90 ${
        isPodium ? 'mx-auto max-w-sm gap-4 p-4 sm:max-w-none' : 'gap-3 p-3'
      }`}
      style={{
        borderColor: 'var(--border)',
        background: 'var(--card-bg)',
        animationDelay: `${index * RISE_STAGGER_MS}ms`,
        ...(item.rank === 1 ? FIRST_PLACE_STYLE : null),
      }}
    >
      <div
        className="relative aspect-square w-full overflow-hidden rounded-xl"
        style={{ background: 'var(--badge-bg)', boxShadow: 'var(--shadow)' }}
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-xs opacity-50">
            No Image
          </div>
        )}
        {isPodium ? (
          <div className="absolute left-2 top-2 z-10">
            <RankBadge rank={item.rank} />
          </div>
        ) : null}
      </div>
      <div className={`min-w-0 ${isPodium ? 'space-y-2.5' : 'space-y-2'}`}>
        <p
          className={`font-bold leading-tight ${isPodium ? 'line-clamp-2 text-base' : 'truncate text-sm'}`}
        >
          {item.name}
        </p>
        <div className="flex h-6 min-h-6 min-w-0 items-center gap-1 overflow-hidden">
          {item.country ? (
            <span className="badge-apple inline-flex max-w-full shrink-0 truncate px-2 py-0.5 text-[11px] font-semibold">
              {countryFlag(item.country) ? `${countryFlag(item.country)} ` : ''}
              {item.country}
            </span>
          ) : null}
          {item.artistType ? (
            <span className="badge-apple inline-flex max-w-full min-w-0 truncate px-2 py-0.5 text-[11px] font-semibold">
              {item.artistType}
            </span>
          ) : null}
        </div>
        <div className="py-1" aria-hidden>
          <div className="h-px w-full" style={{ background: 'var(--border)' }} />
        </div>
        <div className="relative min-w-0 pr-16">
          {item.isFavorite ? (
            <span className="badge-apple absolute right-0 top-0 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide">
              Favorite
            </span>
          ) : null}
          {isPodium ? (
            <>
              <div className="flex min-w-0 flex-wrap items-center gap-3 pt-1">
                <span className="text-4xl font-bold leading-none tabular-nums">
                  {item.displayScore}
                  <span className="ml-0.5 text-base font-semibold opacity-60">점</span>
                </span>
              </div>
              <p className="text-xs opacity-60">
                앨범 {item.albumCount}장 · 청취 {item.listenCount}회 · {averageLabel} {item.averageScore}
              </p>
            </>
          ) : (
            <div className="flex min-w-0 items-center gap-3 pt-1">
              <ScoreRing score={item.displayScore} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs opacity-70 [&_span]:leading-none">
                <span>앨범 {item.albumCount}장</span>
                <span>청취 {item.listenCount}회</span>
                <span>{averageLabel} {item.averageScore}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ArtistsTopContent() {
  const isAuthenticated = useAuthState();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [scoreInputs, setScoreInputs] = useState<TasteScoreBatchInputs | null>(null);
  const [profileUrls, setProfileUrls] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewingAlbum, setViewingAlbum] = useState<Album | null>(null);
  const [viewingArtistName, setViewingArtistName] = useState<string | null>(null);
  const [albumFormItem, setAlbumFormItem] = useState<SelectedAlbum | null>(null);
  const [albumFormData, setAlbumFormData] = useState<AlbumFormData>(initialAlbumFormData);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const { isSaving, isDeleting, albumIntroLoading, saveAlbum, deleteAlbum, refreshAlbumIntro } =
    useAlbumMutations({ isAuthenticated });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const client = createClient();
      const [albumRes, inputs, profileRes] = await Promise.all([
        fetchAllRows<Album>(({ countExact }) =>
          client.from('album').select('*', selectCountOptions(countExact)),
        ),
        fetchTasteScoreBatchInputs(),
        fetchAllRows<{ artist_name: string | null; profile_image_url: string | null }>(
          ({ countExact }) =>
            client.from('artists').select('artist_name, profile_image_url', selectCountOptions(countExact)),
        ),
      ]);
      const errors: string[] = [];
      if (albumRes.error) {
        errors.push('앨범 목록을 불러오지 못했습니다.');
        setAlbums([]);
      } else {
        setAlbums(albumRes.data);
      }
      if (!inputs) {
        errors.push('취향 점수를 불러오지 못했습니다.');
        setScoreInputs(null);
      } else {
        setScoreInputs(inputs);
      }
      if (profileRes.error) {
        setProfileUrls({});
      } else {
        const next: Record<string, string> = {};
        for (const row of profileRes.data) {
          const name = row.artist_name?.trim() ?? '';
          const url = row.profile_image_url?.trim() ?? '';
          if (name && url) next[name] = url;
        }
        setProfileUrls(next);
      }
      if (errors.length > 0) {
        const message = errors.join(' ');
        setLoadError(message);
        toast.error(message);
      }
    } catch {
      const message = '아티스트 순위를 불러오지 못했습니다.';
      setLoadError(message);
      toast.error(message);
      setAlbums([]);
      setScoreInputs(null);
      setProfileUrls({});
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated !== true) {
      if (isAuthenticated === false) setIsLoading(false);
      return;
    }
    void fetchData();
  }, [isAuthenticated, fetchData]);

  useEffect(() => {
    if (isAuthenticated !== true) {
      setHeadfiOwnedHeadphones([]);
      return;
    }
    void createClient()
      .from('headfi')
      .select('id, brand, model')
      .in('category', ['헤드폰', '이어폰'])
      .eq('status2', '보유중')
      .order('brand')
      .order('model')
      .then(({ data }) => {
        setHeadfiOwnedHeadphones(
          (data ?? []).map((row) => ({
            id: row.id,
            brand: row.brand || '',
            model: row.model || '',
          })),
        );
      });
  }, [isAuthenticated]);

  useEffect(() => {
    if (!viewingAlbum?.id) {
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingAlbum.audio_tags ?? []);
  }, [viewingAlbum?.id, viewingAlbum?.audio_tags]);

  const refreshScoreInputs = useCallback(async () => {
    const inputs = await fetchTasteScoreBatchInputs();
    if (!inputs) {
      toast.error('취향 점수를 불러오지 못했습니다.');
      return;
    }
    setScoreInputs(inputs);
  }, []);

  const closeAlbumModal = () => {
    setViewingAlbum(null);
    void refreshScoreInputs();
  };

  const handleAlbumEditClick = () => {
    if (!viewingAlbum) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    const item = viewingAlbum;
    setViewingAlbum(null);
    setAlbumFormItem(item);
    setAlbumFormData(
      albumToFormData(item, {
        album_intro: item.album_intro ?? item.ai_recommended_headphone_reason ?? '',
      }),
    );
  };

  const handleAlbumImageUpload = createAlbumCoverUploadHandler(setAlbumFormData);

  const handleAlbumSave = async () => {
    if (!albumFormItem) return;
    const result = await saveAlbum({ formItem: albumFormItem, formData: albumFormData });
    if (result.status === 'updated') {
      if (result.album) {
        setAlbums((prev) => prev.map((album) => (album.id === result.album!.id ? result.album! : album)));
        setViewingAlbum(result.album);
        setAudioTags(result.album.audio_tags ?? []);
      }
      setAlbumFormItem(null);
      return;
    }
    if (result.status === 'created') {
      await fetchData();
      setAlbumFormItem(null);
    }
  };

  const handleDeleteFromModal = async () => {
    const formId =
      albumFormItem && 'id' in albumFormItem && typeof albumFormItem.id === 'number'
        ? albumFormItem.id
        : null;
    const deletedId = formId ?? viewingAlbum?.id;
    if (deletedId == null) return;
    const deleted = await deleteAlbum({ albumId: deletedId });
    if (!deleted) return;
    setViewingAlbum(null);
    setAlbumFormItem(null);
    setAlbums((prev) => prev.filter((album) => album.id !== deletedId));
    await refreshScoreInputs();
  };

  const handleRefreshAlbumIntro = async () => {
    if (!viewingAlbum) return;
    await refreshAlbumIntro({
      album: viewingAlbum,
      onUpdated: (updated, tags) => {
        setViewingAlbum(updated);
        setAlbums((prev) => prev.map((album) => (album.id === updated.id ? updated : album)));
        setAudioTags(tags);
      },
    });
  };

  const ranking = useMemo<RankedArtist[]>(() => {
    if (!scoreInputs) return [];
    const totals = buildAlbumTasteScoreTotals(albums, scoreInputs);
    return buildArtistTasteScoreRanking(albums, totals, scoreInputs)
      .slice(0, TOP_LIMIT)
      .map((entry, index) => ({
        ...entry,
        rank: index + 1,
        imageUrl: profileUrls[entry.name] ?? entry.fallbackCoverUrl,
      }));
  }, [albums, scoreInputs, profileUrls]);

  const listenHistoryIndex = useMemo(() => {
    const rows: { album_id: number | null; listened_at: string | null }[] = [];
    if (scoreInputs) {
      for (const [albumId, dates] of scoreInputs.listenDatesByAlbum) {
        for (const date of dates) rows.push({ album_id: albumId, listened_at: date });
      }
    }
    return buildListenHistoryIndex(rows);
  }, [scoreInputs]);

  if (isAuthenticated === false) {
    return <p className="py-12 text-center text-sm opacity-70">로그인 후 볼 수 있습니다.</p>;
  }

  if (isAuthenticated === null || isLoading) {
    return <div className="py-16 text-center text-sm opacity-70">로딩 중...</div>;
  }

  return (
    <div className="relative min-w-0">
      {loadError ? <p className="mb-4 text-sm opacity-70">{loadError}</p> : null}

      <style>{RISE_CSS}</style>
      <header className="mb-8">
        <h2 className="text-2xl font-bold">Hall of Fame</h2>
        <p className="mt-1 text-sm opacity-60">아티스트 점수 Top 30</p>
      </header>

      {ranking.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ranking.slice(0, 3).map((item, index) => (
              <ArtistRankCard
                key={item.name}
                item={item}
                index={index}
                onArtistClick={setViewingArtistName}
              />
            ))}
          </div>
          {ranking.length > 3 ? (
            <>
              <div className="my-8 flex items-center gap-4" role="separator">
                <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
                <span className="text-xs tracking-[0.3em] opacity-60">4 – 15</span>
                <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {ranking.slice(3, 15).map((item, index) => (
                  <ArtistRankCard
                    key={item.name}
                    item={item}
                    index={index + 3}
                    onArtistClick={setViewingArtistName}
                  />
                ))}
              </div>
            </>
          ) : null}
          {ranking.length > 15 ? (
            <RankListSection
              items={ranking.slice(15)}
              renderRow={(item) => ({
                key: item.name,
                rank: item.rank,
                imageUrl: item.imageUrl,
                name: item.name,
                badges: [
                  item.country
                    ? `${countryFlag(item.country) ? `${countryFlag(item.country)} ` : ''}${item.country}`
                    : '',
                  item.artistType ?? '',
                ].filter(Boolean),
                meta: `앨범 ${item.albumCount}장 · 청취 ${item.listenCount}회`,
                score: item.displayScore,
                onActivate: () => setViewingArtistName(item.name),
              })}
            />
          ) : null}
        </>
      ) : (
        <div
          className="rounded-xl border px-6 py-16 text-center"
          style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
        >
          <p className="text-sm font-medium opacity-80">
            {scoreInputs ? '표시할 아티스트가 없습니다.' : '취향 점수를 불러오지 못해 순위를 표시할 수 없습니다.'}
          </p>
        </div>
      )}

      {viewingAlbum ? (
        <AlbumDetailModal
          viewingItem={viewingAlbum}
          albumIntro={(viewingAlbum.album_intro ?? '').trim()}
          audioTags={audioTags}
          albumIntroLoading={albumIntroLoading}
          onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
          onClose={closeAlbumModal}
          onEdit={handleAlbumEditClick}
          onDelete={() => void handleDeleteFromModal()}
          isDeleting={isDeleting}
          isAuthenticated={isAuthenticated}
          onAlbumPatch={(updated) => {
            setViewingAlbum(updated);
            setAlbums((prev) => prev.map((album) => (album.id === updated.id ? updated : album)));
          }}
        />
      ) : null}

      {viewingArtistName ? (
        <ArtistDetailModal
          artistName={viewingArtistName}
          albums={albums}
          listenHistoryIndex={listenHistoryIndex}
          isAuthenticated={isAuthenticated}
          onClose={() => {
            setViewingArtistName(null);
            void refreshScoreInputs();
          }}
          onAlbumClick={(album) => {
            setViewingArtistName(null);
            setViewingAlbum(album);
          }}
          onSelectArtist={setViewingArtistName}
          onArtistNamesUpdated={({ albumArtistName, recordArtistName, newName }) => {
            setViewingArtistName(newName);
            setAlbums((prev) =>
              prev.map((album) =>
                applyAlbumNameRetarget(album, albumArtistName, recordArtistName, newName),
              ),
            );
          }}
          onArtistProfileFieldsUpdated={({ name, patch, catalogScope }) => {
            setAlbums((prev) =>
              prev.map((album) =>
                applyAlbumProfileFieldsRetarget(album, 'artist', name, patch, catalogScope),
              ),
            );
          }}
        />
      ) : null}

      {albumFormItem ? (
        <AlbumForm
          selectedItem={albumFormItem}
          formData={albumFormData}
          setFormData={setAlbumFormData}
          headfiOwnedHeadphones={headfiOwnedHeadphones}
          onClose={() => setAlbumFormItem(null)}
          onSave={() => void handleAlbumSave()}
          onDelete={
            'id' in albumFormItem && typeof albumFormItem.id === 'number'
              ? () => void handleDeleteFromModal()
              : undefined
          }
          onImageUpload={handleAlbumImageUpload}
          isSaving={isSaving}
          isDeleting={isDeleting}
        />
      ) : null}
    </div>
  );
}
