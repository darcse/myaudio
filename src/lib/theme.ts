export type ThemeMode = 'light' | 'dark' | 'auto';

const STORAGE_KEY = 'theme-mode';
const CYCLE: ThemeMode[] = ['light', 'dark', 'auto'];

export function applyTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('theme-light', 'theme-dark');
  if (mode === 'light') root.classList.add('theme-light');
  else if (mode === 'dark') root.classList.add('theme-dark');
  window.dispatchEvent(new Event('theme-mode-change'));
}

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'auto') return stored;
  return 'auto';
}

export function persistThemeMode(mode: ThemeMode) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, mode);
  applyTheme(mode);
}

export function nextThemeMode(current: ThemeMode): ThemeMode {
  const index = CYCLE.indexOf(current);
  return CYCLE[(index + 1) % CYCLE.length];
}

export type PaletteMode = 'auto' | 'wine' | 'indigo' | 'night';
export type ResolvedPalette = 'wine' | 'indigo' | 'night';

const PALETTE_STORAGE_KEY = 'palette-mode';
const PALETTE_CYCLE: PaletteMode[] = ['auto', 'wine', 'indigo', 'night'];

export function getStoredPaletteMode(): PaletteMode {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(PALETTE_STORAGE_KEY);
  return stored === 'wine' || stored === 'indigo' || stored === 'night' ? stored : 'auto';
}

export function resolvePalette(mode: PaletteMode, now: Date = new Date()): ResolvedPalette {
  if (mode !== 'auto') return mode;
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .split('-')
    .map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return dayNumber % 2 === 1 ? 'indigo' : 'wine';
}

export function applyPalette(mode: PaletteMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette = resolvePalette(mode);
  if (palette === 'wine') delete root.dataset.palette;
  else root.dataset.palette = palette;
  window.dispatchEvent(new Event('palette-mode-change'));
}

export function persistPaletteMode(mode: PaletteMode) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PALETTE_STORAGE_KEY, mode);
  applyPalette(mode);
}

export function nextPaletteMode(current: PaletteMode): PaletteMode {
  const index = PALETTE_CYCLE.indexOf(current);
  return PALETTE_CYCLE[(index + 1) % PALETTE_CYCLE.length];
}
