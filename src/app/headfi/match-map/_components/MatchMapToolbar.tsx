'use client';

import type { CSSProperties } from 'react';
import type { ConnectionGroup } from './connectionGroup';

export type ConnectionFilter = '전체' | ConnectionGroup;
export type MatchMapListTab = 'headphone' | 'earphone' | 'combo';

type MatchMapToolbarProps = {
  listTab: MatchMapListTab;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  connectionFilter: ConnectionFilter;
  onConnectionFilterChange: (value: ConnectionFilter) => void;
};

const CONNECTION_FILTER_OPTIONS: ConnectionFilter[] = ['전체', 'USB', 'XLR', 'LP·CD·광'];

const LEGEND_ITEMS: { label: string; swatch: string }[] = [
  {
    label: '285+ · 마스터 M',
    swatch: 'color-mix(in srgb, #22a06b 62%, var(--card-bg))',
  },
  {
    label: '270–284',
    swatch: 'color-mix(in srgb, #e5a100 62%, var(--card-bg))',
  },
  {
    label: '240–269',
    swatch: 'color-mix(in srgb, #5bb8e8 55%, var(--card-bg))',
  },
  {
    label: '210–239',
    swatch: 'var(--match-score-gray-strong)',
  },
  {
    label: '~209',
    swatch: 'var(--match-score-gray-soft)',
  },
  {
    label: '미평가',
    swatch: 'var(--badge-bg)',
  },
];

function filterToggleStyle(active: boolean): CSSProperties {
  return {
    fontSize: '12px',
    background: active ? 'var(--foreground)' : 'var(--badge-bg)',
    color: active ? 'var(--background)' : 'var(--foreground)',
    border: '1px solid var(--border)',
  };
}

const dividerStyle: CSSProperties = {
  width: '1px',
  height: '1.25rem',
  background: 'var(--border)',
};

function searchPlaceholder(listTab: MatchMapListTab): string {
  if (listTab === 'headphone') return '헤드폰 검색';
  if (listTab === 'earphone') return '이어폰 검색';
  return '조합 검색';
}

export function MatchMapToolbar({
  listTab,
  searchQuery,
  onSearchChange,
  connectionFilter,
  onConnectionFilterChange,
}: MatchMapToolbarProps) {
  return (
    <div
      className="py-3"
      style={{
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder(listTab)}
          className="h-8 w-full rounded-md px-2.5 text-xs sm:w-60 sm:shrink-0"
          style={{
            background: 'var(--badge-bg)',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
          }}
        />
        {listTab === 'combo' ? (
          <>
            <span className="hidden h-5 sm:inline-block" style={dividerStyle} aria-hidden />
            <span className="shrink-0 text-xs font-semibold opacity-60">연결</span>
            {CONNECTION_FILTER_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onConnectionFilterChange(option)}
                className="flex h-8 shrink-0 items-center rounded-full px-2.5 font-medium transition-colors"
                style={filterToggleStyle(connectionFilter === option)}
                aria-pressed={connectionFilter === option}
              >
                {option}
              </button>
            ))}
          </>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="shrink-0 text-xs font-semibold opacity-60">등급</span>
          {LEGEND_ITEMS.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 text-[10px] opacity-80">
              <span
                className="inline-block size-2.5 shrink-0 rounded-sm"
                style={{
                  background: item.swatch,
                  border: '1px solid var(--border)',
                }}
                aria-hidden
              />
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
