'use client';

import { Suspense, use } from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import type { Headfi } from '@/app/headfi/types';
import { Pulse } from '@/components/RouteSkeleton';
import { buildSortedHeadfiCategories, HEADFI_CATEGORY_ICON } from './dashboard-icons';
import { DashboardThisWeekPanel } from './DashboardThisWeekPanel';
import { DashboardTodayAlbum, type TodayAlbum } from './DashboardTodayAlbum';
import type { DashboardCounts, DashboardWeekly } from './dashboardHomeTypes';

const headfiCategoryRowClass =
  'scrollbar-hide flex gap-2 overflow-x-auto lg:grid lg:auto-cols-fr lg:grid-flow-col lg:overflow-visible';
const headfiCategoryItemClass = 'min-h-[2.75rem] w-[6.5rem] shrink-0 lg:w-auto lg:min-w-0';

function CountsSkeleton() {
  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-4 text-sm"
      style={{ borderColor: 'var(--border)' }}
      aria-hidden
    >
      <Pulse className="h-4 w-20 rounded" />
      <span className="opacity-40">·</span>
      <Pulse className="h-4 w-16 rounded" />
      <span className="opacity-40">·</span>
      <Pulse className="h-4 w-24 rounded" />
    </div>
  );
}

function HeadfiCardSkeleton() {
  return (
    <>
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <h2 className="home-label text-[15px] font-semibold">보유 기기</h2>
        <Pulse className="h-7 w-12 rounded-full" />
      </div>
      <div className={headfiCategoryRowClass} aria-hidden>
        {Array.from({ length: 11 }, (_, i) => (
          <Pulse key={i} className={`${headfiCategoryItemClass} rounded-xl`} />
        ))}
      </div>
    </>
  );
}

function WeeklySkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" aria-hidden>
      <div className="flex shrink-0 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-x-2">
          <Pulse className="h-[17px] w-16 rounded" />
          <Pulse className="h-3 w-24 rounded" />
        </div>
        <Pulse className="h-4 w-40 rounded" />
      </div>
      <Pulse className="h-28 w-full shrink-0 rounded" />
      <div className="flex w-full flex-col gap-2">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <Pulse className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Pulse className="h-3.5 rounded" style={{ width: '55%' }} />
            <Pulse className="h-3 rounded" style={{ width: '20%' }} />
          </div>
        </div>
        {[65, 50, 60].map((width) => (
          <div key={width} className="flex items-center gap-2.5 px-0.5 py-2.5">
            <Pulse className="size-11 shrink-0 rounded-[3px]" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Pulse className="h-3.5 rounded" style={{ width: `${width}%` }} />
              <Pulse className="h-3 rounded" style={{ width: '35%' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <Pulse className="h-[17px] w-24 rounded" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
        <Pulse className="aspect-square w-full max-w-[340px] shrink-0 rounded-[4px] sm:w-[46%]" />
        <div className="min-w-0 flex-1 space-y-3">
          <Pulse className="h-9 rounded" style={{ width: '80%' }} />
          <Pulse className="h-4 rounded" style={{ width: '50%' }} />
          <div className="flex gap-1.5 pt-1">
            <Pulse className="h-5 w-12 rounded-md" />
            <Pulse className="h-5 w-10 rounded-md" />
          </div>
          <Pulse className="mt-5 h-[52px] w-full rounded" />
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Pulse className="h-[58px] rounded-xl" />
            <Pulse className="h-[58px] rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardCountsRow({ countsPromise }: { countsPromise: Promise<DashboardCounts> }) {
  const { totalAlbums, totalHeadfi, monthlyListens } = use(countsPromise);
  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-4 text-sm tabular-nums"
      style={{ borderColor: 'var(--border)' }}
    >
      <span>
        <span className="opacity-60">앨범</span> {totalAlbums}
      </span>
      <span className="opacity-40" aria-hidden>
        ·
      </span>
      <span>
        <span className="opacity-60">기기</span> {totalHeadfi}
      </span>
      <span className="opacity-40" aria-hidden>
        ·
      </span>
      <span>
        <span className="opacity-60">최근 청취</span> {monthlyListens}
      </span>
    </div>
  );
}

function DashboardHeadfiCategoriesBody({
  headfiCategoriesPromise,
}: {
  headfiCategoriesPromise: Promise<Pick<Headfi, 'category'>[]>;
}) {
  const headfiCategoryRows = use(headfiCategoriesPromise);
  const sortedHeadfiCategories = buildSortedHeadfiCategories(headfiCategoryRows);
  const ownedHeadfiTotal = sortedHeadfiCategories.reduce((sum, [, n]) => sum + n, 0);
  const ownedHeadfiListHref = `/headfi?status=${encodeURIComponent('보유중')}`;

  return (
    <>
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <Link
          href={`/headfi?status=${encodeURIComponent('보유중')}`}
          className="inline-flex min-w-0 items-center rounded-lg transition-opacity hover:opacity-90"
        >
          <h2 className="home-label text-[15px] font-semibold">보유 기기</h2>
        </Link>
        <Link
          href={ownedHeadfiListHref}
          className="shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums transition-opacity hover:opacity-90"
          style={{ background: 'var(--badge-bg)', color: 'var(--accent)' }}
        >
          {ownedHeadfiTotal}대
        </Link>
      </div>
      <div className="flex min-h-0 flex-col">
        {sortedHeadfiCategories.length === 0 ? (
          <p className="flex min-h-[2.75rem] items-center text-sm opacity-60">보유 중인 기기가 없습니다.</p>
        ) : (
          <div className={headfiCategoryRowClass}>
            {sortedHeadfiCategories.map(([cat, count]) => (
              <Link
                key={cat}
                href={`/headfi?category=${encodeURIComponent(cat)}&status=${encodeURIComponent('보유중')}`}
                className={`${headfiCategoryItemClass} flex flex-row items-center justify-start gap-2 rounded-xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)] px-2.5 py-2 lg:gap-1.5 lg:px-2 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]`}
              >
                <span
                  className="shrink-0 [&_svg]:size-4"
                  style={{ color: 'var(--foreground)', opacity: 0.7 }}
                >
                  {HEADFI_CATEGORY_ICON[cat] ?? <Package className="size-4" strokeWidth={1.5} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="shrink-0 text-sm font-bold tabular-nums leading-none">{count}</span>
                  <span className="min-w-0 truncate text-[10px] leading-tight opacity-60 lg:whitespace-normal lg:break-keep">{cat}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function DashboardWeeklyBody({
  weeklyPromise,
  onAlbumClick,
  onArtistClick,
}: {
  weeklyPromise: Promise<DashboardWeekly>;
  onAlbumClick: (albumId: number) => void;
  onArtistClick: (artistName: string) => void;
}) {
  const { weeklyHot, weeklyHotArtistProfileUrl } = use(weeklyPromise);
  return (
    <DashboardThisWeekPanel
      weekRange={weeklyHot.weekRange}
      hotArtist={weeklyHot.hotArtist}
      hotAlbums={weeklyHot.hotAlbums}
      stats={weeklyHot.stats}
      dailyCounts={weeklyHot.dailyCounts}
      artistProfileUrl={weeklyHotArtistProfileUrl}
      onAlbumClick={onAlbumClick}
      onArtistClick={onArtistClick}
    />
  );
}

function DashboardTodayBody({
  todayPromise,
  canGenerate,
  onAlbumClick,
  onRandomClick,
}: {
  todayPromise: Promise<TodayAlbum | null>;
  canGenerate: boolean;
  onAlbumClick: (albumId: number) => void;
  onRandomClick: () => void;
}) {
  const todayAlbum = use(todayPromise);
  if (!todayAlbum) return null;
  return (
    <DashboardTodayAlbum
      album={todayAlbum}
      canGenerate={canGenerate}
      onAlbumClick={onAlbumClick}
      onRandomClick={onRandomClick}
    />
  );
}

export function DashboardCountsSlot({
  countsPromise,
}: {
  countsPromise: Promise<DashboardCounts>;
}) {
  return (
    <Suspense fallback={<CountsSkeleton />}>
      <DashboardCountsRow countsPromise={countsPromise} />
    </Suspense>
  );
}

export function DashboardHeadfiCard({
  headfiCategoriesPromise,
}: {
  headfiCategoriesPromise: Promise<Pick<Headfi, 'category'>[]>;
}) {
  return (
    <section className="card-glass mb-8 p-4">
      <Suspense fallback={<HeadfiCardSkeleton />}>
        <DashboardHeadfiCategoriesBody headfiCategoriesPromise={headfiCategoriesPromise} />
      </Suspense>
    </section>
  );
}

export function DashboardWeeklyCard({
  weeklyPromise,
  onAlbumClick,
  onArtistClick,
}: {
  weeklyPromise: Promise<DashboardWeekly>;
  onAlbumClick: (albumId: number) => void;
  onArtistClick: (artistName: string) => void;
}) {
  return (
    <section
      className="flex min-w-0 flex-col border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
      style={{ borderColor: 'var(--border)' }}
    >
      <Suspense fallback={<WeeklySkeleton />}>
        <DashboardWeeklyBody
          weeklyPromise={weeklyPromise}
          onAlbumClick={onAlbumClick}
          onArtistClick={onArtistClick}
        />
      </Suspense>
    </section>
  );
}

export function DashboardTodaySlot({
  todayPromise,
  canGenerate,
  onAlbumClick,
  onRandomClick,
}: {
  todayPromise: Promise<TodayAlbum | null>;
  canGenerate: boolean;
  onAlbumClick: (albumId: number) => void;
  onRandomClick: () => void;
}) {
  return (
    <section className="min-w-0 lg:col-span-2 lg:pr-8">
      <Suspense fallback={<TodaySkeleton />}>
        <DashboardTodayBody
          todayPromise={todayPromise}
          canGenerate={canGenerate}
          onAlbumClick={onAlbumClick}
          onRandomClick={onRandomClick}
        />
      </Suspense>
    </section>
  );
}
