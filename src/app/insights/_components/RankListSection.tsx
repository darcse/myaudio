'use client';

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { RankImage, RankName, RankSection } from './HallOfFame';

export interface RankListRowView {
  key: string;
  rank: number;
  imageUrl: string | null;
  imageClassName?: string;
  name: string;
  isFavorite?: boolean;
  subtitle: ReactNode;
  info: string;
  score: number;
  onActivate: () => void;
}

interface RankListSectionProps<T> {
  items: readonly T[];
  renderRow: (item: T) => RankListRowView;
}

function RankListRow({ row }: { row: RankListRowView }) {
  return (
    <div
      onClick={row.onActivate}
      className="grid min-w-0 cursor-pointer grid-cols-[24px_44px_minmax(0,1fr)_34px] items-center gap-3 border-t border-[var(--border)] px-0.5 py-[9px] hover:bg-[var(--badge-bg)]"
    >
      <span className="text-right text-xs tabular-nums opacity-60">{row.rank}</span>
      <RankImage url={row.imageUrl} className="w-[44px]" imageClassName={row.imageClassName} />
      <div className="min-w-0">
        <RankName
          name={row.name}
          isFavorite={row.isFavorite}
          className="font-semibold"
          onActivate={row.onActivate}
        />
        <div className="flex min-w-0 whitespace-pre text-xs opacity-60">
          <div className="min-w-0 truncate">{row.subtitle}</div>
          <span className="shrink-0">{` · ${row.info}`}</span>
        </div>
      </div>
      <span className="text-right text-base font-bold tabular-nums">{row.score}</span>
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
    <RankSection title="16 – 30위">
      {expanded ? (
        <div className="grid grid-cols-1 gap-x-9 lg:grid-cols-2">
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
        className="mt-3 block w-full cursor-pointer rounded-[8px] border border-[var(--border)] px-3 py-2.5 text-sm text-[var(--foreground)] hover:bg-[var(--badge-bg)]"
      >
        {expanded ? '접기' : `16 – 30위 더 보기 (${items.length})`}
      </button>
    </RankSection>
  );
}
