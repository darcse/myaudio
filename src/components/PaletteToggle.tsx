'use client';

import { useCallback, useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import {
  getStoredPaletteMode,
  nextPaletteMode,
  persistPaletteMode,
  type PaletteMode,
} from '@/lib/theme';

export function PaletteToggle() {
  const [paletteMode, setPaletteMode] = useState<PaletteMode>('wine');

  useEffect(() => {
    const initial = getStoredPaletteMode();
    setPaletteMode(initial);
    persistPaletteMode(initial);
  }, []);

  const handlePaletteToggle = useCallback(() => {
    const next = nextPaletteMode(paletteMode);
    setPaletteMode(next);
    persistPaletteMode(next);
  }, [paletteMode]);

  const label =
    paletteMode === 'indigo'
      ? '팔레트: 인디고·앰버 (클릭 시 와인·로즈, 다크 모드에서만 적용)'
      : '팔레트: 와인·로즈 (클릭 시 인디고·앰버, 다크 모드에서만 적용)';

  return (
    <button
      type="button"
      onClick={handlePaletteToggle}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors"
      style={{
        borderColor: 'var(--border)',
        color: paletteMode === 'indigo' ? 'var(--accent)' : 'var(--foreground)',
        background: 'var(--card-bg)',
      }}
      aria-label={label}
      title={label}
    >
      <Palette size={16} strokeWidth={2} />
    </button>
  );
}
