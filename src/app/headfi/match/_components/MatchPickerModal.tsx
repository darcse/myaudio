'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { SELECTED_BUTTON_STYLE } from '@/lib/toggleStyles';

export type MatchPickerItem = {
  id: string;
  primary: string;
  secondary?: string;
  searchText: string;
  badge?: ReactNode;
};

type FilterChip = {
  id: string;
  label: string;
};

type MatchPickerModalProps = {
  open: boolean;
  title: string;
  description?: string;
  items: MatchPickerItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  searchPlaceholder?: string;
  emptyMessage?: string;
  filterChips?: FilterChip[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
};

export function MatchPickerModal({
  open,
  title,
  description,
  items,
  selectedId,
  onSelect,
  onClose,
  searchPlaceholder = '검색',
  emptyMessage = '항목이 없습니다.',
  filterChips,
  activeFilter,
  onFilterChange,
}: MatchPickerModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.searchText.toLowerCase().includes(q));
  }, [items, query]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="modal-overlay-apple fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="modal-panel-apple relative flex max-h-[min(90dvh,36rem)] w-full max-w-md flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {description ? <p className="mt-1 text-xs opacity-60">{description}</p> : null}
          </div>
          <button
            type="button"
            className="flex size-8 shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
            aria-label="닫기"
            onClick={onClose}
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-3 border-b px-5 py-3" style={{ borderColor: 'var(--border)' }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg px-3 py-2 text-sm outline-none"
            style={{
              background: 'var(--badge-bg)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
            }}
            autoFocus
          />
          {filterChips && filterChips.length > 0 && onFilterChange ? (
            <div className="flex flex-wrap gap-1.5">
              {filterChips.map((chip) => {
                const active = activeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    className="rounded-full px-2.5 py-1 text-[11px] font-medium transition-opacity"
                    style={
                      active
                        ? SELECTED_BUTTON_STYLE
                        : {
                            background: 'var(--badge-bg)',
                            color: 'var(--foreground)',
                            border: '1px solid var(--border)',
                          }
                    }
                    onClick={() => onFilterChange(chip.id)}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm opacity-60">{emptyMessage}</li>
          ) : (
            filtered.map((item) => {
              const selected = selectedId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors"
                    style={{
                      background: selected ? 'var(--badge-bg)' : undefined,
                      border: selected ? '1px solid var(--foreground)' : '1px solid transparent',
                    }}
                    onClick={() => {
                      onSelect(item.id);
                      onClose();
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.primary}</p>
                      {item.secondary ? (
                        <p className="mt-0.5 truncate text-[11px] opacity-60">{item.secondary}</p>
                      ) : null}
                    </div>
                    {item.badge ? <div className="shrink-0">{item.badge}</div> : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
