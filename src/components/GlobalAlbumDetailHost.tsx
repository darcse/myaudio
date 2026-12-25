'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAlbumMutations } from '@/app/albums/_hooks/useAlbumMutations';
import type { Album, AlbumFormData } from '@/app/albums/types';
import { albumToFormData, emptyAlbumFormData } from '@/app/albums/utils';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import { useAuthState } from '@/hooks/useAuthState';
import { createClient } from '@/lib/supabase/client';

const AlbumDetailModal = dynamic(() =>
  import('@/app/albums/_components/AlbumDetailModal').then((m) => ({ default: m.AlbumDetailModal })),
);
const AlbumForm = dynamic(() =>
  import('@/app/albums/_components/AlbumForm').then((m) => ({ default: m.AlbumForm })),
);

export function GlobalAlbumDetailHost() {
  const router = useRouter();
  const isAuthenticated = useAuthState();
  const { detailAlbumId, closeAlbumDetail, patchCurrentMeta } = useAlbumPlayer();
  const { isSaving, isDeleting, albumIntroLoading, saveAlbum, deleteAlbum, refreshAlbumIntro } =
    useAlbumMutations({ isAuthenticated });
  const [album, setAlbum] = useState<Album | null>(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<AlbumFormData>(emptyAlbumFormData);
  const [headfiOwnedHeadphones, setHeadfiOwnedHeadphones] = useState<
    { id: number; brand: string; model: string }[]
  >([]);
  const [audioTags, setAudioTags] = useState<string[]>([]);
  const detailAlbumIdRef = useRef(detailAlbumId);

  useLayoutEffect(() => {
    detailAlbumIdRef.current = detailAlbumId;
  }, [detailAlbumId]);

  useEffect(() => {
    if (detailAlbumId == null) {
      setAlbum(null);
      setEditing(false);
      setAudioTags([]);
      return;
    }
    let cancelled = false;
    setEditing(false);
    setAlbum((prev) => (prev?.id === detailAlbumId ? prev : null));
    void createClient()
      .from('album')
      .select('*')
      .eq('id', detailAlbumId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          toast.error('앨범 정보를 불러오지 못했습니다.');
          closeAlbumDetail();
          return;
        }
        const next = data as Album;
        setAlbum(next);
        setAudioTags(next.audio_tags ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [detailAlbumId, closeAlbumDetail]);

  useEffect(() => {
    if (!editing || isAuthenticated !== true) return;
    void createClient()
      .from('headfi')
      .select('id,brand,model')
      .in('category', ['헤드폰', '이어폰'])
      .eq('status2', '보유중')
      .order('brand')
      .order('model')
      .then(({ data }) => {
        setHeadfiOwnedHeadphones(
          (data || []).map((r) => ({
            id: r.id,
            brand: r.brand || '',
            model: r.model || '',
          })),
        );
      });
  }, [editing, isAuthenticated]);

  const handleRefreshAlbumIntro = useCallback(async () => {
    if (!album) return;
    await refreshAlbumIntro({
      album,
      assignMood: true,
      onUpdated: (updated, tags) => {
        if (detailAlbumIdRef.current !== updated.id) return;
        setAlbum(updated);
        setAudioTags(tags);
      },
      onMoodAssigned: (albumId, moodName) => {
        setAlbum((prev) => (prev?.id === albumId ? { ...prev, mood_name: moodName } : prev));
      },
    });
  }, [album, refreshAlbumIntro]);

  const handleEdit = () => {
    if (!album) return;
    if (isAuthenticated === false) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    setFormData(albumToFormData(album));
    setEditing(true);
  };

  const handleSave = async () => {
    if (!album) return;
    const albumId = album.id;
    const result = await saveAlbum({
      formItem: album,
      formData,
    });
    if (result.status === 'skipped' || result.status === 'error') return;
    const isOpen = detailAlbumIdRef.current === albumId;
    if (result.status === 'updated' && result.album) {
      const next = result.album;
      if (isOpen) {
        setAlbum(next);
        setAudioTags(next.audio_tags ?? []);
      }
      patchCurrentMeta(next.id, {
        albumName: next.album_name,
        artist: next.artist ?? '',
        coverImageUrl: next.cover_image_url,
        playlistId: next.youtube_playlist_id ?? '',
        country: next.country,
      });
    }
    if (isOpen) setEditing(false);
  };

  const handleDelete = async () => {
    if (!album) return;
    const albumId = album.id;
    const deleted = await deleteAlbum({ albumId });
    if (!deleted) return;
    if (detailAlbumIdRef.current === albumId) closeAlbumDetail();
  };

  if (detailAlbumId == null || !album) return null;

  if (editing) {
    return (
      <AlbumForm
        selectedItem={album}
        formData={formData}
        setFormData={setFormData}
        headfiOwnedHeadphones={headfiOwnedHeadphones}
        onClose={() => setEditing(false)}
        onSave={() => void handleSave()}
        onDelete={() => void handleDelete()}
        isSaving={isSaving}
        isDeleting={isDeleting}
      />
    );
  }

  return (
    <AlbumDetailModal
      viewingItem={album}
      albumIntro={(album.album_intro ?? '').trim()}
      audioTags={audioTags}
      albumIntroLoading={albumIntroLoading}
      onRefreshAlbumIntro={() => void handleRefreshAlbumIntro()}
      onClose={closeAlbumDetail}
      onEdit={handleEdit}
      onDelete={() => void handleDelete()}
      isAuthenticated={isAuthenticated}
      isDeleting={isDeleting}
      onNavigateToMood={(moodName) => {
        closeAlbumDetail();
        router.push(`/albums?mood=${encodeURIComponent(moodName)}`);
      }}
      onAlbumPatch={(updated) => {
        if (detailAlbumIdRef.current === updated.id) setAlbum(updated);
        patchCurrentMeta(updated.id, {
          albumName: updated.album_name,
          artist: updated.artist ?? '',
          coverImageUrl: updated.cover_image_url,
          playlistId: updated.youtube_playlist_id ?? '',
          country: updated.country,
        });
      }}
      onHeadfiClick={(id) => {
        closeAlbumDetail();
        router.push(`/headfi?view=${id}`);
      }}
    />
  );
}
