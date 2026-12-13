'use client';

import { Suspense, use } from 'react';
import Link from 'next/link';
import { Headphones, Package } from 'lucide-react';
import type { Headfi } from '@/app/headfi/types';
import { Pulse } from '@/components/RouteSkeleton';
import { buildSortedHeadfiCategories, HEADFI_CATEGORY_ICON } from './dashboard-icons';
import { DashboardThisWeekPanel } from './DashboardThisWeekPanel';
import { DashboardTodayAlbum, type TodayAlbum } from './DashboardTodayAlbum';
import type { DashboardCounts, DashboardWeekly } from './dashboardHomeTypes';

const summaryCardClass = 'card-glass flex flex-col overflow-hidden p-4';

function CountsSkeleton() {
  return (
    <div
      className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-4 text-sm"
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
        <h2 className="flex items-center gap-2 text-[15px] font-semibold opacity-80">
          <Headphones className="size-4 shrink-0 opacity-80" strokeWidth={1.5} aria-hidden />
          보유 기기
        </h2>
        <Pulse className="h-7 w-12 rounded-full" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col" aria-hidden>
        <div className="grid grid-cols-3 gap-2">
          <Pulse className="min-h-[2.75rem] rounded-xl" />
          <Pulse className="min-h-[2.75rem] rounded-xl" />
          <Pulse className="min-h-[2.75rem] rounded-xl" />
          <Pulse className="min-h-[2.75rem] rounded-xl" />
          <Pulse className="min-h-[2.75rem] rounded-xl" />
        </div>
      </div>
    </>
  );
}

function WeeklySkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" aria-hidden>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <Pulse className="h-4 w-16 rounded" />
          <Pulse className="h-3 w-24 rounded" />
        </div>
        <Pulse className="h-3 w-40 rounded" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <div className="flex w-full flex-col gap-1">
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <Pulse className="size-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Pulse className="h-3.5 rounded" style={{ width: '55%' }} />
              <Pulse className="h-3 rounded" style={{ width: '20%' }} />
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <Pulse className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Pulse className="h-3.5 rounded" style={{ width: '65%' }} />
              <Pulse className="h-3 rounded" style={{ width: '40%' }} />
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <Pulse className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Pulse className="h-3.5 rounded" style={{ width: '50%' }} />
              <Pulse className="h-3 rounded" style={{ width: '35%' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="order-first lg:order-none" aria-hidden>
      <div className={`${summaryCardClass} h-full gap-3`}>
        <Pulse className="h-4 w-24 rounded" />
        <div className="flex items-center gap-3">
          <Pulse className="size-20 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Pulse className="h-4 rounded" style={{ width: '75%' }} />
            <Pulse className="h-3 rounded" style={{ width: '50%' }} />
            <div className="flex gap-1.5 pt-1">
              <Pulse className="h-5 w-12 rounded-md" />
              <Pulse className="h-5 w-10 rounded-md" />
            </div>
          </div>
        </div>
        <Pulse className="h-16 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-2">
          <Pulse className="h-[46px] rounded-xl" />
          <Pulse className="h-[46px] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function DashboardCountsRow({ countsPromise }: { countsPromise: Promise<DashboardCounts> }) {
  const { totalAlbums, totalHeadfi, monthlyListens } = use(countsPromise);
  return (
    <div
      className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-4 text-sm tabular-nums"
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
          <h2 className="flex items-center gap-2 text-[15px] font-semibold opacity-80">
            <Headphones className="size-4 shrink-0 opacity-80" strokeWidth={1.5} aria-hidden />
            보유 기기
          </h2>
        </Link>
        <Link
          href={ownedHeadfiListHref}
          className="shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums transition-opacity hover:opacity-90"
          style={{ background: 'var(--badge-bg)', color: 'var(--accent)' }}
        >
          {ownedHeadfiTotal}대
        </Link>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {sortedHeadfiCategories.length === 0 ? (
          <p className="flex flex-1 items-center text-sm opacity-60">보유 중인 기기가 없습니다.</p>
        ) : (
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-3 gap-2">
            {sortedHeadfiCategories.map(([cat, count]) => (
              <Link
                key={cat}
                href={`/headfi?category=${encodeURIComponent(cat)}&status=${encodeURIComponent('보유중')}`}
                className="flex min-h-[2.75rem] min-w-0 flex-row items-center justify-start gap-2 rounded-xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)] px-2.5 py-2 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))]"
              >
                <span
                  className="shrink-0 [&_svg]:size-4"
                  style={{ color: 'var(--foreground)', opacity: 0.7 }}
                >
                  {HEADFI_CATEGORY_ICON[cat] ?? <Package className="size-4" strokeWidth={1.5} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="shrink-0 text-sm font-bold tabular-nums leading-none">{count}</span>
                  <span className="min-w-0 truncate text-[10px] leading-tight opacity-60">{cat}</span>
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
    <div className="order-first lg:order-none">
      <DashboardTodayAlbum
        album={todayAlbum}
        canGenerate={canGenerate}
        onAlbumClick={onAlbumClick}
        onRandomClick={onRandomClick}
      />
    </div>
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
    <div className={summaryCardClass}>
      <Suspense fallback={<HeadfiCardSkeleton />}>
        <DashboardHeadfiCategoriesBody headfiCategoriesPromise={headfiCategoriesPromise} />
      </Suspense>
    </div>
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
    <div className={summaryCardClass}>
      <Suspense fallback={<WeeklySkeleton />}>
        <DashboardWeeklyBody
          weeklyPromise={weeklyPromise}
          onAlbumClick={onAlbumClick}
          onArtistClick={onArtistClick}
        />
      </Suspense>
    </div>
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
    <Suspense fallback={<TodaySkeleton />}>
      <DashboardTodayBody
        todayPromise={todayPromise}
        canGenerate={canGenerate}
        onAlbumClick={onAlbumClick}
        onRandomClick={onRandomClick}
      />
    </Suspense>
  );
}
