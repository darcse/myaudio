'use client';

export function CatalogLibraryRefreshingHint({ visible }: { visible: boolean }) {
  return (
    <span
      className={`shrink-0 text-xs ${visible ? 'opacity-60' : 'invisible'}`}
      aria-live="polite"
      aria-hidden={!visible}
    >
      목록 갱신 중…
    </span>
  );
}
