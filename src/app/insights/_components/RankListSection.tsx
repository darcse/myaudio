/* eslint-disable @next/next/no-img-element */
'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

export interface RankListRowView {
  key: string;
  rank: number;
  imageUrl: string | null;
  name: string;
  subtitle?: string | null;
  onSubtitleClick?: () => void;
  badges: readonly string[];
  meta: string;
  score: number;
  onActivate: () => void;
}

interface RankListSectionProps<T> {
  items: readonly T[];
  renderRow: (item: T) => RankListRowView;
}

function RankListRow({ row }: { row: RankListRowView }) {
  const percent = Math.min(100, Math.max(0, row.score));
  const imageUrl = row.imageUrl?.trim() || null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      row.onActivate();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={row.onActivate}
      onKeyDown={handleKeyDown}
      className="flex h-[52px] w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 transition-opacity hover:opacity-90"
      style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
    >
      <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums opacity-55">
        {row.rank}
      </span>
      <span
        className="size-10 shrink-0 overflow-hidden rounded-md"
        style={{ background: 'var(--badge-bg)' }}
      >
        {imageUrl ? (
          <img src={imageUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="min-w-0 truncate font-semibold">{row.name}</span>
        {row.subtitle ? (
          row.onSubtitleClick ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                row.onSubtitleClick?.();
              }}
              className="min-w-0 shrink cursor-pointer truncate text-left text-xs font-normal opacity-60 hover:underline hover:opacity-90"
            >
              {row.subtitle}
            </button>
          ) : (
            <span className="min-w-0 shrink truncate text-xs font-normal opacity-60">{row.subtitle}</span>
          )
        ) : null}
      </span>
      {row.badges.map((badge, index) => (
        <span
          key={`${badge}-${index}`}
          className="badge-apple hidden max-w-[8rem] shrink-0 truncate px-2 py-0.5 text-[11px] font-semibold @min-[561px]:inline-flex"
        >
          {badge}
        </span>
      ))}
      <span className="hidden shrink-0 whitespace-nowrap text-xs opacity-65 @min-[561px]:inline">
        {row.meta}
      </span>
      <span
        className="hidden h-1.5 w-[90px] shrink-0 overflow-hidden rounded-full @min-[561px]:block"
        style={{ background: 'var(--badge-bg)' }}
      >
        <span className="block h-full" style={{ width: `${percent}%`, background: 'var(--accent)' }} />
      </span>
      <span className="w-8 shrink-0 text-right font-bold tabular-nums">{row.score}</span>
    </div>
  );
}

export function RankListSection<T>({ items, renderRow }: RankListSectionProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const keepButtonVisibleRef = useRef(false);

  useLayoutEffect(() => {
    if (!keepButtonVisibleRef.current) return;
    keepButtonVisibleRef.current = false;
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [expanded]);

  if (items.length === 0) return null;

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setExpanded((open) => {
      if (open) keepButtonVisibleRef.current = true;
      return !open;
    });
  };

  return (
    <div className="@container">
      <div className="my-8 flex items-center gap-4" role="separator">
        <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
        <span className="text-xs tracking-[0.3em] opacity-60">16 – 30</span>
        <span className="h-px flex-1" style={{ background: 'var(--border)' }} />
      </div>
      {expanded ? (
        <div className="flex flex-col gap-1.5">
          {items.map((item) => {
            const row = renderRow(item);
            return <RankListRow key={row.key} row={row} />;
          })}
        </div>
      ) : null}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className="mt-2.5 block w-full cursor-pointer rounded-lg border px-3 py-2.5 text-sm"
        style={{
          borderColor: 'var(--border)',
          background: 'var(--card-bg)',
          color: 'var(--foreground)',
        }}
      >
        {expanded ? '접기' : `16 – 30위 더 보기 (${items.length})`}
      </button>
    </div>
  );
}
