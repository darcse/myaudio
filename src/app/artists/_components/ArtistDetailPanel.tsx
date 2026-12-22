'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ImagePlus } from 'lucide-react';
import { BoardExpandedAlbumGrid } from '@/app/albums/_components/albumBoardShared';
import type { Album } from '@/app/albums/types';
import type { CatalogScope } from '@/lib/catalogScope';
import { fetchArtistNote, type ArtistNoteRow } from '@/lib/artistNotes';
import { createClient } from '@/lib/supabase/client';
import {
  countryFlag,
  findArtistWikiUrl,
  findComposerWikiUrl,
  getPrimaryClassicInstrument,
  getPrimaryGenre1,
} from '../utils';
import type { ArtistLibraryRole, ArtistRecord, ArtistStats, ArtistSummary, RelatedArtist } from '../types';
import { ArtistBioSection } from './ArtistBioSection';
import type { ArtistProfileFieldsPatch } from '../lib/updateArtistProfileFields';
import { setArtistFavorite } from '../lib/setArtistFavorite';
import { ArtistFavoriteToggle } from './ArtistFavoriteToggle';
import { ArtistExternalLinksSection, type ArtistLinksPatch } from './ArtistExternalLinksSection';
import { ArtistInfoEditModal, type ArtistSaveOptions } from './ArtistInfoEditModal';
import { ArtistNoteModal } from './ArtistNoteModal';
import { ArtistProfileHero, ArtistProfileImageForm } from './ArtistProfileImage';
import { ArtistRelatedSection } from './ArtistRelatedSection';
import { ArtistStatsSection } from './ArtistStatsSection';
import { ArtistWikiSection } from './ArtistWikiSection';

type ArtistDetailPanelProps = {
  role?: ArtistLibraryRole;
  catalogScope?: CatalogScope;
  artist: ArtistSummary | null;
  artistRecord: ArtistRecord | null;
  artistStats: ArtistStats | null;
  popularAlbumId: number | null;
  relatedArtists: RelatedArtist[];
  bioLoading: boolean;
  linksSaving: boolean;
  profileSaving: boolean;
  nameSaving: boolean;
  profileFieldsSaving: boolean;
  isAuthenticated: boolean | null;
  showMobileBack?: boolean;
  onMobileBack?: () => void;
  onAlbumClick: (album: Album) => void;
  onAddAlbum?: () => void;
  onSelectArtist: (name: string) => void;
  onRefreshBio: () => void;
  onSaveLinks: (patch: ArtistLinksPatch) => Promise<boolean>;
  onSaveProfileImage: (profileImageUrl: string | null) => Promise<boolean>;
  onSaveNames: (
    patch: { name: string; nameAlt: string | null },
    options?: ArtistSaveOptions,
  ) => Promise<boolean>;
  onSaveProfileFields: (
    patch: ArtistProfileFieldsPatch,
    options?: ArtistSaveOptions,
  ) => Promise<boolean>;
  nameHref?: string;
  onNameClick?: () => void;
  onFavoriteChange?: (artistName: string, favorite: boolean) => void;
};

export function ArtistDetailPanel({
  role = 'artist',
  catalogScope = 'popular',
  artist,
  artistRecord,
  artistStats,
  popularAlbumId,
  relatedArtists,
  bioLoading,
  linksSaving,
  profileSaving,
  nameSaving,
  profileFieldsSaving,
  isAuthenticated,
  showMobileBack = false,
  onMobileBack,
  onAlbumClick,
  onAddAlbum,
  onSelectArtist,
  onRefreshBio,
  onSaveLinks,
  onSaveProfileImage,
  onSaveNames,
  onSaveProfileFields,
  nameHref,
  onNameClick,
  onFavoriteChange,
}: ArtistDetailPanelProps) {
  const [linksEditing, setLinksEditing] = useState(false);
  const [imageEditing, setImageEditing] = useState(false);
  const [photoRetryKey, setPhotoRetryKey] = useState(0);
  const [favoriteFailed, setFavoriteFailed] = useState(false);
  const [favoriteSaving, setFavoriteSaving] = useState(false);
  const [favoriteOverride, setFavoriteOverride] = useState<{ recordId: string; value: boolean } | null>(null);
  const [artistNote, setArtistNote] = useState<ArtistNoteRow | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const favorite =
    favoriteOverride && favoriteOverride.recordId === artistRecord?.id
      ? favoriteOverride.value
      : artistRecord?.is_favorite === true;

  const handleToggleFavorite = async () => {
    if (!artist || !artistRecord || favoriteSaving) return;
    const recordId = artistRecord.id;
    const next = !favorite;
    setFavoriteOverride({ recordId, value: next });
    onFavoriteChange?.(artist.name, next);
    setFavoriteSaving(true);
    setFavoriteFailed(false);
    let ok = false;
    try {
      ok = await setArtistFavorite(artist.name, next);
    } catch {}
    if (!ok) {
      setFavoriteOverride({ recordId, value: !next });
      onFavoriteChange?.(artist.name, !next);
      setFavoriteFailed(true);
    }
    setFavoriteSaving(false);
  };

  useEffect(() => {
    setLinksEditing(false);
    setImageEditing(false);
    setPhotoRetryKey((key) => key + 1);
    setFavoriteFailed(false);
    setNoteOpen(false);
  }, [artistRecord?.id, artist?.name]);

  useEffect(() => {
    if (role !== 'artist' || !artist?.name) {
      setArtistNote(null);
      return;
    }

    let cancelled = false;
    const artistName = artist.name;
    const supabase = createClient();
    setArtistNote(null);

    void (async () => {
      const note = await fetchArtistNote(supabase, artistName);
      if (cancelled) return;
      setArtistNote(note);
    })();

    return () => {
      cancelled = true;
    };
  }, [role, artist?.name]);

  if (!artist) {
    return (
      <div
        className="flex min-h-[20rem] flex-1 items-center justify-center rounded-xl border p-8 text-center"
        style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
      >
        <p className="text-sm opacity-60">
          {role === 'composer'
            ? '작곡가를 선택하면 상세 정보가 표시됩니다.'
            : '아티스트를 선택하면 상세 정보가 표시됩니다.'}
        </p>
      </div>
    );
  }

  const flag = countryFlag(artist.country);
  const wikiUrl =
    role === 'composer'
      ? findComposerWikiUrl(artist.albums, artist.name)
      : findArtistWikiUrl(artist.albums, artist.name);
  const isClassicScope = catalogScope === 'classic';
  const primaryGenre1 = isClassicScope ? null : getPrimaryGenre1(artist);
  const primaryInstrument =
    isClassicScope && role !== 'composer' ? getPrimaryClassicInstrument(artist) : null;
  const nameAlt = artistRecord?.name_alt ?? artist.nameAlt ?? null;
  const nameAltDisplay = nameAlt?.trim() || null;
  const metaItems = [
    artist.country ? `${flag ? `${flag} ` : ''}${artist.country}` : null,
    role === 'composer' ? artist.era : null,
    role !== 'composer' ? artist.artistType : null,
    primaryGenre1,
    primaryInstrument,
  ].filter((item): item is string => Boolean(item?.trim()));

  const nameBlock = (
    <div className={`flex min-w-0 items-start gap-2 ${nameHref ? 'pr-10 @xl:pr-0' : ''}`}>
      {role !== 'composer' && isAuthenticated === true && artistRecord ? (
        <div className="flex h-8 shrink-0 items-center @xl:h-9 @[44rem]:h-10">
          <ArtistFavoriteToggle
            favorite={favorite}
            saving={favoriteSaving}
            onToggle={() => void handleToggleFavorite()}
          />
        </div>
      ) : null}
      <div className="min-w-0">
        <h2 className="min-w-0 break-words text-2xl font-bold tracking-tight @xl:text-3xl @[44rem]:text-4xl">
          {nameHref ? (
            <Link
              href={nameHref}
              onClick={onNameClick}
              className="break-words underline-offset-2 transition-opacity hover:underline hover:opacity-80"
            >
              {artist.name}
            </Link>
          ) : (
            artist.name
          )}
        </h2>
        {nameAltDisplay ? (
          <p className="mt-1 break-words text-base font-medium" style={{ color: 'var(--muted)' }}>
            {nameAltDisplay}
          </p>
        ) : null}
        {favoriteFailed ? (
          <p role="alert" className="mt-0.5 text-xs text-[var(--danger)]">
            Favorite 저장에 실패했습니다.
          </p>
        ) : null}
      </div>
      <div className="flex h-8 shrink-0 items-center gap-0.5 @xl:h-9 @[44rem]:h-10">
        <ArtistInfoEditModal
          role={role}
          catalogScope={catalogScope}
          albumCount={artist.albumCount}
          artistName={artist.name}
          nameAlt={nameAlt}
          country={artist.country}
          wikiUrl={wikiUrl}
          artistType={artist.artistType}
          era={artist.era ?? null}
          instrument={primaryInstrument}
          saving={nameSaving || profileFieldsSaving}
          isAuthenticated={isAuthenticated}
          onSaveNames={onSaveNames}
          onSaveProfileFields={onSaveProfileFields}
        />
        {isAuthenticated === true ? (
          <button
            type="button"
            onClick={() => setImageEditing(true)}
            disabled={profileSaving}
            className="rounded-lg p-1 opacity-60 transition-opacity hover:opacity-100 disabled:opacity-40"
            title="프로필 이미지 편집"
            aria-label="프로필 이미지 편집"
            aria-expanded={imageEditing}
          >
            <ImagePlus className="size-4" strokeWidth={2} />
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <section className="@container flex min-h-0 flex-1 flex-col overflow-hidden lg:overflow-visible">
      {showMobileBack ? (
        <button
          type="button"
          onClick={onMobileBack}
          className="mb-3 inline-flex items-center gap-1 self-start text-sm opacity-70 transition-opacity hover:opacity-100 lg:hidden"
        >
          <ChevronLeft className="size-4" strokeWidth={2} />
          목록
        </button>
      ) : null}
      <ArtistProfileHero
        profileImageUrl={artistRecord?.profile_image_url ?? null}
        retryKey={photoRetryKey}
      >
        {nameBlock}
        <div className="mt-2">
          <ArtistExternalLinksSection
            artistRecord={artistRecord}
            linksSaving={linksSaving}
            editing={linksEditing}
            isAuthenticated={isAuthenticated}
            onEditingChange={setLinksEditing}
            onSaveLinks={onSaveLinks}
          >
            {metaItems.length > 0 ? <p>{metaItems.join(' · ')}</p> : null}
          </ArtistExternalLinksSection>
        </div>
        {imageEditing ? (
          <ArtistProfileImageForm
            key={artist.name}
            profileImageUrl={artistRecord?.profile_image_url ?? null}
            saving={profileSaving}
            onSave={onSaveProfileImage}
            onClose={() => {
              setImageEditing(false);
              setPhotoRetryKey((key) => key + 1);
            }}
          />
        ) : null}
        {artistStats ? (
          <div className="mt-5">
            <ArtistStatsSection stats={artistStats} />
          </div>
        ) : null}
      </ArtistProfileHero>

      <div className="min-h-0 flex-1 space-y-0 overflow-y-auto p-4 sm:p-6 lg:overflow-visible">
        <ArtistBioSection
          bio={artistRecord?.bio ?? null}
          bioLoading={bioLoading}
          isAuthenticated={isAuthenticated}
          onRefreshBio={onRefreshBio}
          hasNote={role === 'artist' && artistNote != null}
          onOpenNote={
            role === 'artist' && artistNote != null ? () => setNoteOpen(true) : undefined
          }
        />

        <ArtistWikiSection wikiUrl={wikiUrl} artistName={artist.name} />

        <div className="pt-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold opacity-90">등록 앨범</h3>
            {isAuthenticated === true && onAddAlbum ? (
              <button
                type="button"
                onClick={onAddAlbum}
                className="btn-apple btn-apple-secondary flex size-8 shrink-0 items-center justify-center"
                aria-label="앨범 등록"
              >
                <span className="text-lg leading-none">＋</span>
              </button>
            ) : null}
          </div>
          {artist.albums.length > 0 ? (
            <BoardExpandedAlbumGrid
              albums={artist.albums}
              onAlbumClick={onAlbumClick}
              popularAlbumId={popularAlbumId}
              hideCoverBadges
              subtitle="releaseDate"
              coverClassName="rounded-[4px]"
            />
          ) : (
            <p className="text-sm opacity-60">등록된 앨범이 없습니다.</p>
          )}
        </div>

        <ArtistRelatedSection
          relatedArtists={relatedArtists}
          onSelectArtist={onSelectArtist}
          title={role === 'composer' ? '유사한 작곡가' : '유사한 아티스트'}
        />
      </div>

      {noteOpen && artistNote ? (
        <ArtistNoteModal content={artistNote.content} onClose={() => setNoteOpen(false)} />
      ) : null}
    </section>
  );
}
