'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { BoardExpandedAlbumGrid } from '@/app/albums/_components/albumBoardShared';
import { AlbumCoverBlurBackdrop } from '@/app/albums/_components/AlbumCoverBlurBackdrop';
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
import { ArtistProfileImage } from './ArtistProfileImage';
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
  const profileImageUrl = artistRecord?.profile_image_url?.trim() || null;
  const hasProfileBackdrop = Boolean(profileImageUrl);
  const backdropTagClassName =
    'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold text-white';
  const backdropTagStyle = { background: 'rgba(255,255,255,0.2)' };

  const profileImage = (
    <ArtistProfileImage
      profileImageUrl={artistRecord?.profile_image_url ?? null}
      artistName={artist.name}
      isAuthenticated={isAuthenticated}
      saving={profileSaving}
      onSave={onSaveProfileImage}
    />
  );

  const nameBlock = (
    <div className="flex min-w-0 items-start gap-2">
      {role !== 'composer' && isAuthenticated === true && artistRecord ? (
        <ArtistFavoriteToggle
          favorite={favorite}
          saving={favoriteSaving}
          onBackdrop={hasProfileBackdrop}
          onToggle={() => void handleToggleFavorite()}
        />
      ) : null}
      <div className="min-w-0">
        <h2 className="min-w-0 text-2xl font-bold tracking-tight">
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
          {nameAltDisplay ? (
            <span className="hidden text-base font-medium opacity-60 sm:inline">
              {' '}
              ({nameAltDisplay})
            </span>
          ) : null}
        </h2>
        {nameAltDisplay ? (
          <p className="mt-0.5 text-base font-medium opacity-60 sm:hidden">{nameAltDisplay}</p>
        ) : null}
        {favoriteFailed ? (
          <p role="alert" className="mt-0.5 text-xs text-red-500">
            Favorite 저장에 실패했습니다.
          </p>
        ) : null}
      </div>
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
    </div>
  );

  const metaBlock = (
    <>
      <ArtistExternalLinksSection
        artistRecord={artistRecord}
        linksSaving={linksSaving}
        editing={linksEditing}
        isAuthenticated={isAuthenticated}
        metaClassName={hasProfileBackdrop ? 'text-sm' : undefined}
        onEditingChange={setLinksEditing}
        onSaveLinks={onSaveLinks}
      >
        {artist.country ? (
          <span
            className={hasProfileBackdrop ? backdropTagClassName : undefined}
            style={hasProfileBackdrop ? backdropTagStyle : undefined}
          >
            {flag ? `${flag} ` : ''}
            {artist.country}
          </span>
        ) : null}
        {role === 'composer' && artist.era ? (
          <span
            className={
              hasProfileBackdrop
                ? backdropTagClassName
                : 'badge-apple inline-flex px-2 py-0.5 text-[11px] font-semibold'
            }
            style={hasProfileBackdrop ? backdropTagStyle : undefined}
          >
            {artist.era}
          </span>
        ) : null}
        {role !== 'composer' && artist.artistType ? (
          <span
            className={
              hasProfileBackdrop
                ? backdropTagClassName
                : 'badge-apple inline-flex px-2 py-0.5 text-[11px] font-semibold'
            }
            style={hasProfileBackdrop ? backdropTagStyle : undefined}
          >
            {artist.artistType}
          </span>
        ) : null}
        {primaryGenre1 ? (
          <span
            className={
              hasProfileBackdrop
                ? backdropTagClassName
                : 'badge-apple inline-flex px-2 py-0.5 text-[11px] font-semibold'
            }
            style={hasProfileBackdrop ? backdropTagStyle : undefined}
          >
            {primaryGenre1}
          </span>
        ) : null}
        {primaryInstrument ? (
          <span
            className={
              hasProfileBackdrop
                ? backdropTagClassName
                : 'badge-apple inline-flex px-2 py-0.5 text-[11px] font-semibold'
            }
            style={hasProfileBackdrop ? backdropTagStyle : undefined}
          >
            {primaryInstrument}
          </span>
        ) : null}
      </ArtistExternalLinksSection>
      {artistStats ? (
        <div className="sm:pt-4">
          <ArtistStatsSection stats={artistStats} />
        </div>
      ) : null}
    </>
  );

  return (
    <section
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border lg:overflow-visible"
      style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
    >
      <div
        className={`relative overflow-hidden rounded-t-xl border-b px-4 py-5 sm:px-6${hasProfileBackdrop ? ' text-white' : ''}`}
        style={{ borderColor: 'var(--border)' }}
      >
        {hasProfileBackdrop ? (
          <AlbumCoverBlurBackdrop
            coverImageUrl={profileImageUrl}
            overlayStyle="rgba(0,0,0,0.55)"
          />
        ) : null}
        <div className={hasProfileBackdrop ? 'relative z-10' : undefined}>
        {showMobileBack ? (
          <button
            type="button"
            onClick={onMobileBack}
            className="mb-3 inline-flex items-center gap-1 text-sm opacity-70 transition-opacity hover:opacity-100 lg:hidden"
          >
            <ChevronLeft className="size-4" strokeWidth={2} />
            목록
          </button>
        ) : null}
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-4 sm:hidden">
          <div className="row-start-1 col-start-1 self-start">{profileImage}</div>
          <div className="row-start-1 col-start-2 min-w-0 self-center">{nameBlock}</div>
          <div className="col-span-2 row-start-2 flex min-w-0 flex-col gap-4">{metaBlock}</div>
        </div>
        <div className="hidden items-start gap-5 sm:flex">
          {profileImage}
          <div className="flex min-h-[132px] min-w-0 flex-1 flex-col">
            {nameBlock}
            <div className="mt-2 flex flex-1 flex-col justify-between gap-4">{metaBlock}</div>
          </div>
        </div>
        </div>
      </div>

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
