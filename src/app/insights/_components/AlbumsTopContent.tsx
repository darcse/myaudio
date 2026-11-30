/* eslint-disable @next/next/no-img-element */
'use client';

import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Disc } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import {
  buildAlbumTasteScoreTotals,
  fetchTasteScoreBatchInputs,
  type TasteScoreBatchInputs,
} from '@/lib/albumTasteScoreInputs';
import { AlbumDetailModal } from '@/app/albums/_components/AlbumDetailModal';
import { AlbumForm } from '@/app/albums/_components/AlbumForm';
import { PhysicalOwnedBadges } from '@/app/albums/_components/albumBoardShared';
import { useAlbumMutations } from '@/app/albums/_hooks/useAlbumMutations';
import type { Album, AlbumFormData, SelectedAlbum } from '@/app/albums/types';
import { albumToFormData, releaseYearFromAlbum } from '@/app/albums/utils';
import { ArtistDetailModal } from '@/app/artists/_components/ArtistDetailModal';
import { applyAlbumNameRetarget } from '@/app/artists/lib/updateArtistNames';
import { applyAlbumProfileFieldsRetarget } from '@/app/artists/lib/updateArtistProfileFields';
import { buildListenHistoryIndex } from '@/app/artists/utils';
import { createAlbumCoverUploadHandler } from '@/app/albums/albumCoverUpload';

const TOP_LIMIT = 15;
const GENRE1_CHIP_STYLE = {
  background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
  color: 'var(--accent)',
} as const;

interface RankedAlbum {
  album: Album;
  rank: number;
  score: number;
  listenCount: number;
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
  cover_image_url: '',
  matching1: '',
  matching2: '',
  title_song_url: '',
  wiki_url: '',
  album_intro: '',
  recommended_hp1: '',
  recommended_hp2: '',
  recommended_hp3: '',
  mood_names: [],
  owns_cd: false,
  owns_lp: false,
  owns_cassette: false,
  tracks: [],
};

function RankBadge({ rank }: { rank: number }) {
  const highlight = rank <= 3;
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
      style={{
        background: highlight ? 'var(--foreground)' : 'var(--badge-bg)',
        color: highlight ? 'var(--background)' : 'var(--foreground)',
        opacity: highlight ? 1 : 0.75,
      }}
    >
      {rank}
    </span>
  );
}

function AlbumRankCard({
  item,
  onAlbumClick,
  onArtistClick,
}: {
  item: RankedAlbum;
  onAlbumClick: (album: Album) => void;
  onArtistClick: (name: string) => void;
}) {
  const { album } = item;
  const artistName = album.artist?.trim() ?? '';
  const releaseYear = releaseYearFromAlbum(album);
  const genre1 = album.genre1?.trim() ?? '';
  const genre2 = album.genre2?.trim() ?? '';
  const hasPhysical = Boolean(album.owns_cd || album.owns_lp || album.owns_cassette);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onAlbumClick(album);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onAlbumClick(album)}
      onKeyDown={handleKeyDown}
      className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-opacity hover:opacity-90"
      style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
    >
      <RankBadge rank={item.rank} />
      <div
        className="relative size-16 shrink-0 overflow-hidden rounded-lg sm:size-[4.5rem]"
        style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
      >
        {album.cover_image_url ? (
          <img
            src={album.cover_image_url}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Disc className="size-[40%] opacity-40" strokeWidth={1.5} aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-bold leading-tight">{album.album_name}</p>
        {artistName ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onArtistClick(artistName);
            }}
            className="block max-w-full cursor-pointer truncate text-left text-xs opacity-60 hover:underline hover:opacity-90"
          >
            {artistName}
          </button>
        ) : (
          <p className="truncate text-xs opacity-60">-</p>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {releaseYear != null ? (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide badge-apple">
              {releaseYear}
            </span>
          ) : null}
          {genre1 ? (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide"
              style={GENRE1_CHIP_STYLE}
            >
              {genre1.toUpperCase()}
            </span>
          ) : null}
          {genre2 ? (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide badge-apple">
              {genre2}
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <span className="text-sm font-bold tabular-nums">{item.score}점</span>
          {hasPhysical ? <PhysicalOwnedBadges album={album} /> : null}
        </div>
      </div>
    </div>
  );
}

export function AlbumsTopContent() {
  const isAuthenticated = useAuthState();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [scoreInputs, setScoreInputs] = useState<TasteScoreBatchInputs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewingAlbum, setViewingAlbum] = useState<Album | null>(null);
  const [viewingArtistName, setViewingArtistName] = useState<string | null>(null);
  const [albumFormItem, setAlbumFormItem] = useState<SelectedAlbum | null>(null);
  const [albumFormData, setAlbumFormData] = useState<AlbumFormData>(initialAlbumFormData);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [recommendedHeadphones, setRecommendedHeadphones] = useState<
    { id: number; brand: string; model: string; image_url?: string | null }[]
  >([]);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const { isSaving, isDeleting, albumIntroLoading, saveAlbum, deleteAlbum, refreshAlbumIntro } =
    useAlbumMutations({ isAuthenticated });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const client = createClient();
      const [albumRes, inputs] = await Promise.all([
        fetchAllRows<Album>(({ countExact }) =>
          client.from('album').select('*', selectCountOptions(countExact)),
        ),
        fetchTasteScoreBatchInputs(),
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
      if (errors.length > 0) {
        const message = errors.join(' ');
        setLoadError(message);
        toast.error(message);
      }
    } catch {
      const message = '앨범 순위를 불러오지 못했습니다.';
      setLoadError(message);
      toast.error(message);
      setAlbums([]);
      setScoreInputs(null);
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
      setRecommendedHeadphones([]);
      setAudioTags([]);
      return;
    }
    setAudioTags(viewingAlbum.audio_tags ?? []);
    const ids = (viewingAlbum.manual_recommended_headphone_ids ?? []).slice(0, 2);
    if (ids.length === 0) {
      setRecommendedHeadphones([]);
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
        setRecommendedHeadphones(ordered);
      });
  }, [viewingAlbum?.id, viewingAlbum?.manual_recommended_headphone_ids, viewingAlbum?.audio_tags]);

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

  const ranking = useMemo<RankedAlbum[]>(() => {
    if (!scoreInputs) return [];
    const totals = buildAlbumTasteScoreTotals(albums, scoreInputs);
    const entries: Omit<RankedAlbum, 'rank'>[] = [];
    for (const album of albums) {
      const score = totals.get(album.id);
      if (score == null) continue;
      entries.push({
        album,
        score,
        listenCount: scoreInputs.listenDatesByAlbum.get(album.id)?.length ?? 0,
      });
    }
    entries.sort(
      (a, b) =>
        b.score - a.score ||
        b.listenCount - a.listenCount ||
        a.album.album_name.localeCompare(b.album.album_name, 'ko'),
    );
    return entries.slice(0, TOP_LIMIT).map((entry, index) => ({ ...entry, rank: index + 1 }));
  }, [albums, scoreInputs]);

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

      {ranking.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ranking.map((item) => (
            <AlbumRankCard
              key={item.album.id}
              item={item}
              onAlbumClick={setViewingAlbum}
              onArtistClick={setViewingArtistName}
            />
          ))}
        </div>
      ) : (
        <div
          className="rounded-xl border px-6 py-16 text-center"
          style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
        >
          <p className="text-sm font-medium opacity-80">
            {scoreInputs ? '표시할 앨범이 없습니다.' : '취향 점수를 불러오지 못해 순위를 표시할 수 없습니다.'}
          </p>
        </div>
      )}

      {viewingAlbum ? (
        <AlbumDetailModal
          viewingItem={viewingAlbum}
          recommendedHeadphones={recommendedHeadphones}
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
