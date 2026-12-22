'use client';

import type { ArtistStats } from '../types';

type ArtistStatsSectionProps = {
  stats: ArtistStats;
};

function formatListenDate(value: string | null): string {
  if (!value?.trim()) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString('ko-KR');
}

export function ArtistStatsSection({ stats }: ArtistStatsSectionProps) {
  const items = [
    { label: '등록 앨범', value: `${stats.totalAlbums}장` },
    { label: '총 청취', value: `${stats.totalListenCount}회` },
    { label: '최근 청취일', value: formatListenDate(stats.latestListenedAt) },
  ];

  return (
    <dl className="flex flex-wrap items-stretch gap-y-2">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`shrink-0 ${index === 0 ? 'pr-4' : 'border-l px-4 last:pr-0'}`}
          style={index === 0 ? undefined : { borderColor: 'var(--border)' }}
        >
          <dt className="whitespace-nowrap text-xs" style={{ color: 'var(--muted)' }}>
            {item.label}
          </dt>
          <dd className="mt-0.5 whitespace-nowrap text-lg font-bold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
