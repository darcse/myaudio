/* eslint-disable @next/next/no-img-element */
'use client';

import { useState, type ReactNode } from 'react';
import { Heart } from 'lucide-react';
import { ScoreMeter } from '@/components/ScoreMeter';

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

export function riseDelay(index: number) {
  return { animationDelay: `${index * RISE_STAGGER_MS}ms` };
}

interface HallOfFameHeaderProps {
  subtitle: string;
}

export function HallOfFameHeader({ subtitle }: HallOfFameHeaderProps) {
  return (
    <>
      <style>{RISE_CSS}</style>
      <header className="mb-[22px] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <h2 className="home-label text-[17px] font-semibold leading-none">Hall of Fame</h2>
        <p className="text-xs opacity-60">{subtitle}</p>
      </header>
    </>
  );
}

interface RankSectionProps {
  title: string;
  children: ReactNode;
}

export function RankSection({ title, children }: RankSectionProps) {
  return (
    <section className="mt-9 border-t border-[var(--border)] pt-[26px]">
      <h3 className="home-label mb-[22px] text-[17px] font-semibold leading-none">{title}</h3>
      {children}
    </section>
  );
}

interface RankImageProps {
  url: string | null | undefined;
  emptyLabel?: string;
  className?: string;
  imageClassName?: string;
}

export function RankImage({ url, emptyLabel, className = '', imageClassName = '' }: RankImageProps) {
  const src = url?.trim() || null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = src != null && failedUrl !== src;

  return (
    <span
      className={`relative block aspect-square shrink-0 overflow-hidden rounded-[4px] [background:linear-gradient(var(--badge-bg),var(--badge-bg)),var(--background)] ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailedUrl(src)}
          className={`size-full object-cover ${imageClassName}`}
        />
      ) : emptyLabel ? (
        <span className="flex size-full items-center justify-center text-xs opacity-50">
          {emptyLabel}
        </span>
      ) : null}
    </span>
  );
}

function FavoriteHeart() {
  return (
    <span
      role="img"
      aria-label="Favorite"
      title="Favorite"
      className="inline-flex shrink-0 text-[var(--favorite-heart)]"
    >
      <Heart className="size-[0.7em]" fill="currentColor" strokeWidth={2} aria-hidden />
    </span>
  );
}

const NAME_CLAMP = { 1: 'truncate', 2: 'line-clamp-2', 3: 'line-clamp-3' } as const;

interface RankNameProps {
  name: string;
  isFavorite?: boolean;
  lines?: keyof typeof NAME_CLAMP;
  className?: string;
  onActivate?: () => void;
}

export function RankName({
  name,
  isFavorite = false,
  lines = 1,
  className = '',
  onActivate,
}: RankNameProps) {
  const text = <span className={`min-w-0 [overflow-wrap:anywhere] ${NAME_CLAMP[lines]}`}>{name}</span>;
  return (
    <p className={`flex min-w-0 items-baseline gap-1.5 ${className}`}>
      {onActivate ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onActivate();
          }}
          className="flex min-w-0 cursor-pointer rounded-sm text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {text}
        </button>
      ) : (
        text
      )}
      {isFavorite ? <FavoriteHeart /> : null}
    </p>
  );
}

export function joinDot(items: readonly (string | null | undefined)[]): string {
  return items.filter((item): item is string => Boolean(item?.trim())).join(' · ');
}

interface PodiumTextProps {
  name: string;
  isFavorite?: boolean;
  subtitle: ReactNode;
  info: string;
  scoreLabel: string;
  score: number;
  onActivate?: () => void;
}

export function PodiumText({
  name,
  isFavorite,
  subtitle,
  info,
  scoreLabel,
  score,
  onActivate,
}: PodiumTextProps) {
  return (
    <>
      <span className="mb-2 block text-[19px] font-bold leading-none text-[var(--gold)]">1위</span>
      <RankName
        name={name}
        isFavorite={isFavorite}
        lines={3}
        onActivate={onActivate}
        className="text-[26px] font-bold leading-[1.08] tracking-tight sm:text-[30px] lg:text-[36px]"
      />
      <div className="mt-2 truncate text-base opacity-70">{subtitle}</div>
      {info ? <p className="mt-1.5 text-xs leading-relaxed opacity-60">{info}</p> : null}
      <div className="mt-[22px] w-full">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs opacity-60">{scoreLabel}</span>
          <span className="text-[32px] font-bold leading-none tabular-nums">
            {score}
            <span className="text-xs font-normal opacity-60"> / 100</span>
          </span>
        </div>
        <ScoreMeter score={score} className="mt-2" />
      </div>
    </>
  );
}

interface PodiumLayoutProps {
  first: ReactNode;
  rest: ReactNode;
}

export function PodiumLayout({ first, rest }: PodiumLayoutProps) {
  return (
    <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
      {first}
      {rest ? (
        <div className="grid min-w-0 grid-cols-1 content-center gap-[22px] sm:grid-cols-2 lg:grid-cols-1 lg:border-l lg:border-[var(--border)] lg:pl-8">
          {rest}
        </div>
      ) : null}
    </div>
  );
}

interface RankItemProps {
  rank: number;
  index: number;
  imageUrl: string | null | undefined;
  emptyLabel: string;
  imageClassName?: string;
  name: string;
  isFavorite?: boolean;
  subtitle: ReactNode;
  score: number;
  onActivate: () => void;
}

interface RunnerUpItemProps extends RankItemProps {
  info?: string;
  withDivider: boolean;
}

export function RunnerUpItem({
  rank,
  index,
  imageUrl,
  emptyLabel,
  imageClassName,
  name,
  isFavorite,
  subtitle,
  score,
  onActivate,
  info,
  withDivider,
}: RunnerUpItemProps) {
  return (
    <div
      onClick={onActivate}
      className={`hof-rise grid min-w-0 cursor-pointer grid-cols-[112px_minmax(0,1fr)] items-center gap-4 transition-opacity hover:opacity-90 ${
        withDivider
          ? 'border-t border-[var(--border)] pt-[22px] sm:border-t-0 sm:pt-0 lg:border-t lg:pt-[22px]'
          : ''
      }`}
      style={riseDelay(index)}
    >
      <RankImage
        url={imageUrl}
        emptyLabel={emptyLabel}
        className="w-[112px]"
        imageClassName={imageClassName}
      />
      <div className="min-w-0">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="text-xs tabular-nums opacity-60">{rank}위</span>
          <span className="text-2xl font-bold leading-none tabular-nums">{score}</span>
        </div>
        <RankName
          name={name}
          isFavorite={isFavorite}
          lines={2}
          className="text-[17px] font-semibold leading-[1.25]"
          onActivate={onActivate}
        />
        <div className="mt-0.5 truncate text-xs opacity-60">{subtitle}</div>
        {info ? <p className="truncate text-xs opacity-60">{info}</p> : null}
        <ScoreMeter score={score} size="small" className="mt-[9px]" />
      </div>
    </div>
  );
}

interface MidRankItemProps extends RankItemProps {
  info: string;
}

export function MidRankItem({
  rank,
  index,
  imageUrl,
  emptyLabel,
  imageClassName,
  name,
  isFavorite,
  subtitle,
  info,
  score,
  onActivate,
}: MidRankItemProps) {
  return (
    <div
      onClick={onActivate}
      className="hof-rise grid min-w-0 cursor-pointer grid-cols-[96px_minmax(0,1fr)] items-center gap-4 border-t border-[var(--border)] py-4 transition-opacity hover:opacity-90"
      style={riseDelay(index)}
    >
      <RankImage
        url={imageUrl}
        emptyLabel={emptyLabel}
        className="w-[96px]"
        imageClassName={imageClassName}
      />
      <div className="min-w-0">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="text-xs tabular-nums opacity-60">{rank}위</span>
          <span className="text-xl font-bold leading-none tabular-nums">{score}</span>
        </div>
        <RankName name={name} isFavorite={isFavorite} className="font-semibold" onActivate={onActivate} />
        <div className="truncate text-xs opacity-60">{subtitle}</div>
        {info ? <p className="truncate text-xs opacity-60">{info}</p> : null}
        <ScoreMeter score={score} size="small" className="mt-[9px]" />
      </div>
    </div>
  );
}

export function MidRankGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

interface AlbumArtistLineProps {
  artist: string;
  year: number | string | null | undefined;
  onArtistClick: (name: string) => void;
}

export function AlbumArtistLine({ artist, year, onArtistClick }: AlbumArtistLineProps) {
  const yearText = year != null && String(year).trim() ? String(year) : '';
  if (!artist && !yearText) return <>-</>;
  return (
    <span className="flex min-w-0 whitespace-pre">
      {artist ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onArtistClick(artist);
          }}
          className="min-w-0 cursor-pointer truncate text-left hover:underline focus-visible:underline"
        >
          {artist}
        </button>
      ) : null}
      {yearText ? <span className="shrink-0">{`${artist ? ' · ' : ''}${yearText}`}</span> : null}
    </span>
  );
}
