'use client';

import Link from 'next/link';
import { BarChart3 } from 'lucide-react';
import { SELECTED_BUTTON_STYLE } from '@/lib/toggleStyles';

export type InsightsTabId = 'ranking' | 'trend' | 'usage' | 'genre' | 'albums' | 'artists' | 'library' | 'recordshelf';

const TABS: { id: InsightsTabId; label: string }[] = [
  { id: 'ranking', label: 'Ranking' },
  { id: 'genre', label: 'Genres' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'library', label: 'Library' },
  { id: 'recordshelf', label: 'RecordShelf' },
  { id: 'usage', label: 'Usage' },
  { id: 'trend', label: 'Timeline' },
];

function tabHref(id: InsightsTabId): string {
  return `/insights?tab=${id}`;
}

function tabButtonClass(active: boolean): string {
  return `shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
    active ? '' : 'opacity-70 hover:opacity-100'
  }`;
}

type InsightsTabNavProps = {
  activeTab: InsightsTabId;
};

export function InsightsTabNav({ activeTab }: InsightsTabNavProps) {
  return (
    <div
      className="mb-6 flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-center sm:justify-between"
      style={{ borderColor: 'var(--border)' }}
    >
      <h1 className="page-title flex shrink-0 items-center gap-2">
        <BarChart3 className="size-7 shrink-0 opacity-80" strokeWidth={1.5} aria-hidden />
        Insights
      </h1>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tabHref(tab.id)}
              className={tabButtonClass(active)}
              style={
                active
                  ? SELECTED_BUTTON_STYLE
                  : {
                      background: 'var(--badge-bg)',
                      color: 'var(--foreground)',
                      border: '1px solid var(--border)',
                    }
              }
              aria-current={active ? 'page' : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
