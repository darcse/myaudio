'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useAlbumMutations } from '@/app/albums/_hooks/useAlbumMutations';
import type { Album, AlbumFormData, SelectedAlbum } from '@/app/albums/types';
import { albumToFormData, releaseYearFromAlbum } from '@/app/albums/utils';
import { ArtistDetailModal } from '@/app/artists/_components/ArtistDetailModal';
import { applyAlbumNameRetarget } from '@/app/artists/lib/updateArtistNames';
import { applyAlbumProfileFieldsRetarget } from '@/app/artists/lib/updateArtistProfileFields';
import { buildListenHistoryIndex } from '@/app/artists/utils';
import { createAlbumCoverUploadHandler } from '@/app/albums/albumCoverUpload';
import { normalizeDominantColors } from '@/lib/albumCoverColors';
import {
  AlbumArtistLine,
  HallOfFameHeader,
  MidRankGrid,
  MidRankItem,
  PodiumLayout,
  PodiumText,
  RankImage,
  RankSection,
  RunnerUpItem,
  joinDot,
  riseDelay,
} from './HallOfFame';
import { RankListSection } from './RankListSection';

const TOP_LIMIT = 30;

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

function ownedMedia(album: Album): string {
  return joinDot([
    album.owns_lp ? 'LP' : null,
    album.owns_cd ? 'CD' : null,
    album.owns_cassette ? 'Cassette' : null,
  ]);
}

function AlbumFirstPlace({
  item,
  onAlbumClick,
  onArtistClick,
}: {
  item: RankedAlbum;
  onAlbumClick: (album: Album) => void;
  onArtistClick: (name: string) => void;
}) {
  const { album } = item;
  const tintColor = normalizeDominantColors(album.dominant_colors)[0];

  return (
    <div
      onClick={() => onAlbumClick(album)}
      className="hof-rise flex min-w-0 cursor-pointer flex-col gap-5 transition-opacity hover:opacity-90 sm:flex-row sm:items-center sm:gap-7"
      style={riseDelay(0)}
    >
      <div className="relative isolate w-full max-w-[414px] shrink-0 sm:w-[46%]">
        {tintColor ? (
          <div
            className="pointer-events-none absolute inset-0 -z-10 rounded-full blur-3xl"
            style={{ background: `color-mix(in srgb, ${tintColor} 30%, transparent)` }}
            aria-hidden
          />
        ) : null}
        <div className="home-vinyl absolute bottom-[4%] right-0 top-[4%] aspect-square" aria-hidden />
        <RankImage
          url={album.cover_image_url}
          emptyLabel="No Cover"
          className="w-[82%] border border-[var(--border)] shadow-[0_18px_30px_rgba(0,0,0,0.35)]"
        />
      </div>
      <div className="min-w-0 flex-1">
        <PodiumText
          name={album.album_name}
          subtitle={
            <AlbumArtistLine
              artist={album.artist?.trim() ?? ''}
              year={releaseYearFromAlbum(album)}
              onArtistClick={onArtistClick}
            />
          }
          info={joinDot([
            album.genre1,
            album.genre2,
            ownedMedia(album),
            `청취 ${item.listenCount}회`,
          ])}
          scoreLabel="취향 점수"
          score={item.score}
          onActivate={() => onAlbumClick(album)}
        />
      </div>
    </div>
  );
}

function albumItemProps(
  item: RankedAlbum,
  index: number,
  onAlbumClick: (album: Album) => void,
  onArtistClick: (name: string) => void,
) {
  const { album } = item;
  return {
    rank: item.rank,
    index,
    imageUrl: album.cover_image_url,
    emptyLabel: 'No Cover',
    name: album.album_name,
    subtitle: (
      <AlbumArtistLine
        artist={album.artist?.trim() ?? ''}
        year={releaseYearFromAlbum(album)}
        onArtistClick={onArtistClick}
      />
    ),
    score: item.score,
    onActivate: () => onAlbumClick(album),
  };
}

function compareReleaseDateAsc(a: string | null | undefined, b: string | null | undefined): number {
  const x = a?.trim() ?? '';
  const y = b?.trim() ?? '';
  if (!x && !y) return 0;
  if (!x) return 1;
  if (!y) return -1;
  return x < y ? -1 : x > y ? 1 : 0;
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
        compareReleaseDateAsc(a.album.release_date, b.album.release_date) ||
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

      <HallOfFameHeader subtitle="취향 점수 Top 30" />

      {ranking.length > 0 ? (
        <>
          <PodiumLayout
            first={
              <AlbumFirstPlace
                item={ranking[0]}
                onAlbumClick={setViewingAlbum}
                onArtistClick={setViewingArtistName}
              />
            }
            rest={
              ranking.length > 1
                ? ranking.slice(1, 3).map((item, index) => (
                    <RunnerUpItem
                      key={item.album.id}
                      {...albumItemProps(item, index + 1, setViewingAlbum, setViewingArtistName)}
                      withDivider={index > 0}
                    />
                  ))
                : null
            }
          />
          {ranking.length > 3 ? (
            <RankSection title="4 – 15위">
              <MidRankGrid>
                {ranking.slice(3, 15).map((item, index) => (
                  <MidRankItem
                    key={item.album.id}
                    {...albumItemProps(item, index + 3, setViewingAlbum, setViewingArtistName)}
                    info={joinDot([
                      item.album.genre2?.trim() || item.album.genre1,
                      ownedMedia(item.album),
                    ])}
                  />
                ))}
              </MidRankGrid>
            </RankSection>
          ) : null}
          {ranking.length > 15 ? (
            <RankListSection
              items={ranking.slice(15)}
              renderRow={(item) => {
                const { subtitle, name, imageUrl, score, onActivate } = albumItemProps(
                  item,
                  0,
                  setViewingAlbum,
                  setViewingArtistName,
                );
                return {
                  key: String(item.album.id),
                  rank: item.rank,
                  imageUrl,
                  name,
                  subtitle,
                  score,
                  onActivate,
                };
              }}
            />
          ) : null}
        </>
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
