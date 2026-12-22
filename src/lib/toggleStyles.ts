import type { CSSProperties } from 'react';

export const SELECTED_BUTTON_STYLE = {
  background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
  color: 'var(--accent)',
  border: '1px solid color-mix(in srgb, var(--accent) 45%, transparent)',
} as const satisfies CSSProperties;

export function filterToggleStyle(active: boolean): CSSProperties {
  if (active) return { fontSize: '12px', ...SELECTED_BUTTON_STYLE };
  return {
    fontSize: '12px',
    background: 'var(--badge-bg)',
    color: 'var(--foreground)',
    border: '1px solid var(--border)',
  };
}
