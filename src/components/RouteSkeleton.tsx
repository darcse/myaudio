import type { CSSProperties } from 'react';

type RouteSkeletonVariant =
  | 'catalog'
  | 'catalogPlain'
  | 'artists'
  | 'cardGrid'
  | 'rows'
  | 'insights';

type RouteSkeletonProps = {
  title?: string;
  variant?: RouteSkeletonVariant;
  showTabs?: boolean;
};

export function Pulse({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`animate-pulse ${className ?? ''}`.trim()}
      style={{ background: 'var(--badge-bg)', ...style }}
      aria-hidden
    />
  );
}

function CatalogGrid() {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="min-w-0">
          <Pulse className="mb-3 aspect-square rounded-xl" />
          <Pulse className="mb-2 h-4 rounded" style={{ width: '75%' }} />
          <Pulse className="h-3 rounded" style={{ width: '50%' }} />
        </div>
      ))}
    </div>
  );
}

function CardGrid() {
  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col rounded-xl p-4"
          style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
        >
          <Pulse className="mb-4 aspect-square rounded-lg" />
          <Pulse className="mb-2 h-4 rounded" style={{ width: '70%' }} />
          <Pulse className="h-3 rounded" style={{ width: '45%' }} />
        </div>
      ))}
    </div>
  );
}

function RowList() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl border p-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <Pulse className="size-14 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Pulse className="h-4 rounded" style={{ width: '40%' }} />
            <Pulse className="h-3 rounded" style={{ width: '28%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ArtistsSplit() {
  return (
    <div className="hidden gap-6 lg:grid lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
      <div className="space-y-2">
        {Array.from({ length: 10 }, (_, i) => (
          <Pulse key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
      <div className="min-w-0 space-y-4">
        <Pulse className="h-40 w-full rounded-2xl" />
        <Pulse className="h-6 rounded" style={{ width: '40%' }} />
        <Pulse className="h-4 rounded" style={{ width: '70%' }} />
        <Pulse className="h-4 rounded" style={{ width: '55%' }} />
      </div>
    </div>
  );
}

function InsightsBlocks() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Pulse key={i} className="h-8 w-20 rounded-full" />
        ))}
      </div>
      <Pulse className="h-48 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Pulse key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function RouteSkeleton({
  title,
  variant = 'catalog',
  showTabs,
}: RouteSkeletonProps) {
  const tabsVisible =
    showTabs ?? (variant === 'catalog' || variant === 'artists');

  return (
    <div
      className="relative mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6"
      style={{ color: 'var(--foreground)' }}
      aria-busy
      aria-label={title ? `${title} 로딩 중` : '로딩 중'}
    >
      {title || tabsVisible || (variant !== 'artists' && variant !== 'insights') ? (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            {title ? <h1 className="page-title">{title}</h1> : null}
            {tabsVisible ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Pulse className="h-8 w-14 rounded-full" />
                <Pulse className="h-8 w-16 rounded-full" />
              </div>
            ) : null}
          </div>
          {variant !== 'artists' && variant !== 'insights' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Pulse className="h-[42px] w-[42px] rounded-xl" />
              <Pulse className="h-[42px] w-[42px] rounded-xl" />
            </div>
          ) : null}
        </div>
      ) : null}

      {variant === 'catalog' || variant === 'catalogPlain' ? <CatalogGrid /> : null}
      {variant === 'cardGrid' ? <CardGrid /> : null}
      {variant === 'artists' ? (
        <>
          <div className="space-y-2 lg:hidden">
            {Array.from({ length: 8 }, (_, i) => (
              <Pulse key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
          <ArtistsSplit />
        </>
      ) : null}
      {variant === 'rows' ? <RowList /> : null}
      {variant === 'insights' ? <InsightsBlocks /> : null}
    </div>
  );
}

export function AlbumsPageSkeleton() {
  return <RouteSkeleton title="Albums" variant="catalog" />;
}

export function ArtistsPageSkeleton() {
  return <RouteSkeleton title="Artists" variant="artists" />;
}

export function ClassicPageSkeleton() {
  return <RouteSkeleton variant="catalog" showTabs />;
}

export function RecordShelfPageSkeleton() {
  return <RouteSkeleton title="RecordShelf" variant="catalogPlain" showTabs={false} />;
}

export function HeadfiPageSkeleton() {
  return <RouteSkeleton title="Head-fi" variant="cardGrid" showTabs={false} />;
}

export function LyricsPageSkeleton() {
  return <RouteSkeleton title="Lyrics" variant="cardGrid" showTabs={false} />;
}

export function WorksPageSkeleton() {
  return <RouteSkeleton title="Works" variant="rows" showTabs={false} />;
}

export function InsightsPageSkeleton() {
  return <RouteSkeleton title="Insights" variant="insights" />;
}
