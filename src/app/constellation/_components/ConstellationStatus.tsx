import type { ReactNode } from 'react';

export const CONSTELLATION_HEIGHT_CLASS = 'h-[calc(100dvh-var(--app-header-height)-1px-var(--player-inset))]';

interface ConstellationStatusProps {
  children: ReactNode;
  busy?: boolean;
}

export function ConstellationStatus({ children, busy }: ConstellationStatusProps) {
  return (
    <div
      className={`flex ${CONSTELLATION_HEIGHT_CLASS} min-h-[360px] flex-col items-center justify-center gap-3 px-6 text-center text-[14px]`}
      style={{ color: 'var(--muted)' }}
      aria-busy={busy || undefined}
    >
      {children}
    </div>
  );
}

export function ConstellationLoading() {
  return (
    <ConstellationStatus busy>
      <span className="animate-pulse">그래프를 그리는 중…</span>
    </ConstellationStatus>
  );
}
