'use client';

import type { MouseEvent, RefObject } from 'react';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import type { Headfi } from '@/app/headfi/types';
import type { CategoryFilter, MapViewMode, StatusFilter } from './positionMapTypes';
import {
  CATEGORY_FILTER_OPTIONS,
  STATUS_FILTER_OPTIONS,
  deviceDisplayName,
  deviceModelName,
  getPositionDotColor,
} from './positionMapUtils';
import { filterToggleStyle } from '@/lib/toggleStyles';

type PositionMapFilterBarProps = {
  statusFilter: StatusFilter;
  categoryFilter: CategoryFilter;
  viewMode: MapViewMode;
  isMobile: boolean;
  plottedCount: number;
  missingCount: number;
  searchOpen: boolean;
  searchQuery: string;
  searchWrapRef: RefObject<HTMLDivElement | null>;
  selectedItem: Headfi | null;
  searchItems: Headfi[];
  missingIds: Set<number>;
  onStatusFilterChange: (value: StatusFilter) => void;
  onCategoryFilterChange: (value: CategoryFilter) => void;
  onViewModeChange: (value: MapViewMode) => void;
  onSearchToggle: (event: MouseEvent) => void;
  onSearchQueryChange: (value: string) => void;
  onSelectDevice: (id: number) => void;
  isAuthenticated: boolean | null;
  regenerating: boolean;
  regenerateDisabled: boolean;
  onRegenerateAll: () => void;
};

export function PositionMapFilterBar({
  statusFilter,
  categoryFilter,
  viewMode,
  isMobile,
  plottedCount,
  missingCount,
  searchOpen,
  searchQuery,
  searchWrapRef,
  selectedItem,
  searchItems,
  missingIds,
  onStatusFilterChange,
  onCategoryFilterChange,
  onViewModeChange,
  onSearchToggle,
  onSearchQueryChange,
  onSelectDevice,
  isAuthenticated,
  regenerating,
  regenerateDisabled,
  onRegenerateAll,
}: PositionMapFilterBarProps) {
  const query = searchQuery.trim().toLowerCase();
  const found = searchItems.filter((item) =>
    deviceDisplayName(item).toLowerCase().includes(query),
  );

  return (
    <div className="space-y-3">
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onStatusFilterChange(option)}
              className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
              style={filterToggleStyle(statusFilter === option)}
              aria-pressed={statusFilter === option}
            >
              {option}
            </button>
          ))}
        </div>
        <span
          className="hidden h-[18px] w-px opacity-45 sm:block"
          style={{ background: 'var(--foreground)' }}
          aria-hidden
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_FILTER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onCategoryFilterChange(option)}
              className="shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors"
              style={filterToggleStyle(categoryFilter === option)}
              aria-pressed={categoryFilter === option}
            >
              {option}
            </button>
          ))}
        </div>
        <div className={isMobile ? undefined : 'relative'} ref={searchWrapRef}>
          <button
            type="button"
            onClick={onSearchToggle}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors"
            style={filterToggleStyle(searchOpen || selectedItem != null)}
            aria-expanded={searchOpen}
            aria-haspopup="listbox"
          >
            <Search className="size-3.5 opacity-80" strokeWidth={1.75} />
            {selectedItem ? deviceModelName(selectedItem) : '기기 검색'}
          </button>
          {searchOpen ? (
            <div
              className={
                isMobile
                  ? 'absolute inset-x-0 top-full z-40 mt-1.5 rounded-xl p-3 shadow-lg'
                  : 'absolute right-0 top-full z-40 mt-1.5 w-[min(300px,calc(100vw-2rem))] rounded-xl p-3 shadow-lg'
              }
              style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
              onClick={(event) => event.stopPropagation()}
              role="listbox"
              aria-label="기기 검색"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                placeholder="기기 이름 검색"
                className="mb-2 w-full rounded-lg px-2.5 py-1.5 text-sm outline-none"
                style={{
                  background: 'var(--background)',
                  border: '1px solid var(--border)',
                  color: 'var(--foreground)',
                }}
                autoFocus
              />
              <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
                {found.length === 0 ? (
                  <p className="px-2 py-3 text-xs opacity-60">
                    현재 필터 안에 일치하는 기기가 없습니다.
                  </p>
                ) : (
                  found.map((item) => {
                    const selected = selectedItem?.id === item.id;
                    const noCoords = missingIds.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => onSelectDevice(item.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors"
                        style={{
                          background: selected ? 'var(--badge-bg)' : 'transparent',
                          border: selected
                            ? '1px solid color-mix(in srgb, var(--link) 45%, var(--border))'
                            : '1px solid transparent',
                        }}
                      >
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: getPositionDotColor(item) }}
                          aria-hidden
                        />
                        <span className="min-w-0 truncate">
                          {deviceDisplayName(item)}
                          {noCoords ? ' · 좌표 없음' : ''}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-xs opacity-60">
          맵에 {plottedCount}개 표시 · 좌표 없음 {missingCount}개
        </span>
        {!isMobile ? (
          <div
            className="inline-flex items-center gap-0.5 rounded-full p-0.5"
            style={{ border: '1px solid var(--border)' }}
          >
            {(
              [
                ['quad', '사분면'],
                ['grid', '9칸'],
                ['bar', '막대'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onViewModeChange(mode)}
                className="rounded-full px-2.5 py-1 text-xs font-medium transition-colors"
                style={filterToggleStyle(viewMode === mode)}
                aria-pressed={viewMode === mode}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {isAuthenticated ? (
          <button
            type="button"
            disabled={regenerateDisabled}
            onClick={onRegenerateAll}
            className="btn-apple btn-apple-secondary ml-auto flex h-[38px] min-w-[7.5rem] items-center justify-center gap-1.5 px-3 text-sm disabled:opacity-50"
          >
            {regenerating ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <>
                <RefreshCw className="size-4" strokeWidth={1.75} />
                전체 새로고침
              </>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}
