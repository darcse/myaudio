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

export type PaletteMode = 'wine' | 'indigo';

const PALETTE_STORAGE_KEY = 'palette-mode';

export function getStoredPaletteMode(): PaletteMode {
  if (typeof window === 'undefined') return 'wine';
  const stored = window.localStorage.getItem(PALETTE_STORAGE_KEY);
  return stored === 'indigo' ? 'indigo' : 'wine';
}

export function applyPalette(mode: PaletteMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'indigo') root.dataset.palette = 'indigo';
  else delete root.dataset.palette;
  window.dispatchEvent(new Event('palette-mode-change'));
}

export function persistPaletteMode(mode: PaletteMode) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PALETTE_STORAGE_KEY, mode);
  applyPalette(mode);
}

export function nextPaletteMode(current: PaletteMode): PaletteMode {
  return current === 'wine' ? 'indigo' : 'wine';
}
