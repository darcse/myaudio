'use client';

import { useMemo, useRef, useState } from 'react';
import type { ConstellationNode } from '@/lib/constellation/graph';

const MAX_RESULTS = 7;

interface ConstellationSearchProps {
  nodes: ConstellationNode[];
  onPick: (index: number) => void;
}

export function ConstellationSearch({ nodes, onPick }: ConstellationSearchProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const keyword = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!keyword) return [];
    const hits: number[] = [];
    for (let index = 0; index < nodes.length && hits.length < MAX_RESULTS; index++) {
      const node = nodes[index];
      if (`${node.name} ${node.nameAlt ?? ''}`.toLowerCase().includes(keyword)) hits.push(index);
    }
    return hits;
  }, [keyword, nodes]);

  const pick = (index: number, refocus: boolean) => {
    setQuery('');
    onPick(index);
    if (refocus) inputRef.current?.focus();
  };

  return (
    <div className="relative w-[140px] min-[641px]:w-[210px]">
      <input
        ref={inputRef}
        type="search"
        value={query}
        data-constellation-search
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter' && results.length) pick(results[0], false);
          if (event.key === 'Escape' && query) {
            event.preventDefault();
            setQuery('');
          }
        }}
        placeholder="아티스트 찾기"
        aria-label="아티스트 찾기"
        className="h-[38px] w-full rounded-full border px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        style={{
          background: 'color-mix(in srgb, var(--card-bg) 92%, transparent)',
          borderColor: 'var(--border)',
          color: 'var(--foreground)',
        }}
      />
      {keyword ? (
        <ul
          className="absolute inset-x-0 top-[42px] z-30 rounded-xl border p-1 text-[14px] shadow-lg"
          style={{ background: 'var(--card-bg)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
        >
          {results.length ? (
            results.map((index) => {
              const node = nodes[index];
              return (
                <li key={node.name}>
                  <button
                    type="button"
                    onClick={() => pick(index, true)}
                    className="w-full rounded-lg px-2.5 py-[7px] text-left transition-colors hover:bg-[var(--badge-bg)]"
                  >
                    {node.name}
                    {node.nameAlt ? <span style={{ color: 'var(--muted)' }}> ({node.nameAlt})</span> : null}
                  </button>
                </li>
              );
            })
          ) : (
            <li className="px-2.5 py-[7px]" style={{ color: 'var(--muted)' }}>
              찾는 아티스트가 없습니다
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
