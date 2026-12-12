'use client';

import type { CSSProperties } from 'react';
import type { ConnectionGroup } from './connectionGroup';
import { scoreCellBackground } from './matchMapScoreUi';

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

const LEGEND_ITEMS: { label: string; swatch?: string; master?: boolean }[] = [
  {
    label: '270+',
    swatch: scoreCellBackground(270),
  },
  {
    label: '260–269',
    swatch: scoreCellBackground(260),
  },
  {
    label: '245–259',
    swatch: scoreCellBackground(245),
  },
  {
    label: '230–244',
    swatch: scoreCellBackground(230),
  },
  {
    label: '229 이하',
    swatch: scoreCellBackground(229),
  },
  {
    label: '미평가',
    swatch: 'var(--badge-bg)',
  },
  {
    label: 'M 마스터 페어링',
    master: true,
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
              {item.master ? (
                <span
                  className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full text-[7px] font-bold leading-none"
                  style={{ background: 'var(--gold)', color: 'var(--background)' }}
                  aria-hidden
                >
                  M
                </span>
              ) : (
                <span
                  className="inline-block size-2.5 shrink-0 rounded-sm"
                  style={{
                    background: item.swatch,
                    border: '1px solid var(--border)',
                  }}
                  aria-hidden
                />
              )}
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
