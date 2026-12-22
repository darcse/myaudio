'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Palette } from 'lucide-react';
import {
  applyPalette,
  getStoredPaletteMode,
  nextPaletteMode,
  persistPaletteMode,
  resolvePalette,
  type PaletteMode,
  type ResolvedPalette,
} from '@/lib/theme';

const PALETTE_NAMES: Record<ResolvedPalette, string> = {
  wine: '와인·로즈',
  indigo: '인디고·앰버',
  night: '심야 청음실',
};

const MODE_NAMES: Record<PaletteMode, string> = {
  auto: '매일 교대',
  wine: '와인·로즈 고정',
  indigo: '인디고·앰버 고정',
  night: '심야 청음실 고정',
};

export function PaletteToggle() {
  const [paletteMode, setPaletteMode] = useState<PaletteMode>('auto');
  const [todayPalette, setTodayPalette] = useState<ResolvedPalette>(() => resolvePalette('auto'));

  useEffect(() => {
    const initial = getStoredPaletteMode();
    setPaletteMode(initial);
    persistPaletteMode(initial);
    setTodayPalette(resolvePalette('auto'));
  }, []);

  useEffect(() => {
    if (paletteMode !== 'auto') return;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      applyPalette('auto');
      setTodayPalette(resolvePalette('auto'));
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [paletteMode]);

  const handlePaletteToggle = useCallback(() => {
    const next = nextPaletteMode(paletteMode);
    setPaletteMode(next);
    persistPaletteMode(next);
    setTodayPalette(resolvePalette('auto'));
  }, [paletteMode]);

  const appliedPalette = paletteMode === 'auto' ? todayPalette : paletteMode;
  const nextMode = nextPaletteMode(paletteMode);
  const current =
    paletteMode === 'auto'
      ? `${MODE_NAMES.auto}, 오늘은 ${PALETTE_NAMES[todayPalette]}`
      : MODE_NAMES[paletteMode];
  const label = `팔레트: ${current} (클릭 시 ${MODE_NAMES[nextMode]}, 다크 모드에서만 적용)`;
  const iconColor = appliedPalette !== 'wine' ? 'var(--accent)' : 'var(--foreground)';

  return (
    <button
      type="button"
      onClick={handlePaletteToggle}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors"
      style={{
        borderColor: 'var(--border)',
        color: iconColor,
        background: 'var(--card-bg)',
      }}
      aria-label={label}
      title={label}
    >
      {paletteMode === 'auto' ? (
        <CalendarDays size={16} strokeWidth={2} />
      ) : (
        <Palette size={16} strokeWidth={2} />
      )}
    </button>
  );
}
