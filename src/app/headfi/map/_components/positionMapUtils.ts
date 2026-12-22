import type { Headfi } from '@/app/headfi/types';
import {
  fallbackWiredPositionLabel,
  isPositionMapCategory,
  resolveDisplayPositionCoords,
} from '@/lib/headfiPosition';
import type {
  CategoryFilter,
  PlottedDevice,
  SpreadPoint,
  StatusFilter,
} from './positionMapTypes';

export const POSITION_DOT_LEGEND = [
  { label: '오픈형 헤드폰', color: '#57C1FF' },
  { label: '밀폐형 헤드폰', color: 'var(--dot-closed-hp)' },
  { label: '커널형 이어폰', color: '#EF4444' },
  { label: '오픈형 이어폰', color: '#F97316' },
  { label: '세미 오픈/기타', color: '#888888' },
] as const;

export const STATUS_FILTER_OPTIONS: StatusFilter[] = ['전체', '보유중', '방출'];
export const CATEGORY_FILTER_OPTIONS: CategoryFilter[] = ['전체', '헤드폰', '이어폰'];

export const MOBILE_MAX_WIDTH_MQ = '(max-width: 639px)';

export function getPositionDotColor(item: Headfi): string {
  if (item.category === '헤드폰' && item.type1 === '오픈형') return '#57C1FF';
  if (item.category === '헤드폰' && item.type1 === '밀폐형') return 'var(--dot-closed-hp)';
  if (item.category === '이어폰' && item.type1 === '커널형') return '#EF4444';
  if (item.category === '이어폰' && item.type1 === '오픈형') return '#F97316';
  return '#888888';
}

export function deviceDisplayName(item: Headfi): string {
  return `${item.brand ?? ''} ${item.model ?? ''}`.trim() || '—';
}

export function deviceModelName(item: Headfi): string {
  return item.model?.trim() || '—';
}

export function filterToggleStyle(active: boolean): React.CSSProperties {
  return {
    fontSize: '12px',
    background: active ? 'var(--foreground)' : 'var(--badge-bg)',
    color: active ? 'var(--background)' : 'var(--foreground)',
    border: '1px solid var(--border)',
  };
}

export function matchesMapFilters(
  item: Headfi,
  statusFilter: StatusFilter,
  categoryFilter: CategoryFilter,
): boolean {
  if (!isPositionMapCategory(item.category)) return false;
  if (statusFilter === '방출') {
    if (item.status2 !== '방출' && item.status2 !== '양도') return false;
  } else if (statusFilter !== '전체' && item.status2 !== statusFilter) {
    return false;
  }
  if (categoryFilter !== '전체' && item.category !== categoryFilter) return false;
  return true;
}

export function toPlottedDevice(item: Headfi): PlottedDevice | null {
  const coords = resolveDisplayPositionCoords(item);
  if (!coords) return null;
  return { item, coords };
}

export function resolvePositionLabel(item: Headfi, x: number, y: number): string {
  const label = item.position_label?.trim();
  if (label) return label;
  return fallbackWiredPositionLabel(x, y);
}

export function computeFitRange(plotted: PlottedDevice[]): { rx: number; ry: number } {
  if (plotted.length === 0) return { rx: 1, ry: 1 };
  const rx = Math.max(0.25, ...plotted.map((row) => Math.abs(row.coords.x))) * 1.15;
  const ry = Math.max(0.12, ...plotted.map((row) => Math.abs(row.coords.y))) * 1.2;
  return { rx, ry };
}

export function coordToPlotPercent(
  x: number,
  y: number,
  rx: number,
  ry: number,
): { leftPct: number; topPct: number } {
  return {
    leftPct: 50 + (x / rx) * 43,
    topPct: 50 - (y / ry) * 43,
  };
}

export function buildSpreadPoints(plotted: PlottedDevice[], rx: number, ry: number): SpreadPoint[] {
  const groups = new Map<string, PlottedDevice[]>();
  for (const row of plotted) {
    const key = `${row.coords.x},${row.coords.y}`;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }

  const points: SpreadPoint[] = [];
  for (const group of groups.values()) {
    const { leftPct, topPct } = coordToPlotPercent(group[0].coords.x, group[0].coords.y, rx, ry);
    if (group.length === 1) {
      points.push({
        item: group[0].item,
        coords: group[0].coords,
        leftPct,
        topPct,
        offsetX: 0,
        offsetY: 0,
      });
      continue;
    }
    group.forEach((row, index) => {
      points.push({
        item: row.item,
        coords: row.coords,
        leftPct,
        topPct,
        offsetX: (index % 2) * 14 - 7,
        offsetY: (index - (group.length - 1) / 2) * 13,
      });
    });
  }
  return points;
}

export function distanceBetween(a: PlottedDevice, b: PlottedDevice): number {
  return Math.hypot(a.coords.x - b.coords.x, a.coords.y - b.coords.y);
}

export function nearestPlotted(
  target: PlottedDevice,
  plotted: PlottedDevice[],
  limit = 4,
): PlottedDevice[] {
  return plotted
    .filter((row) => row.item.id !== target.item.id)
    .sort((a, b) => distanceBetween(target, a) - distanceBetween(target, b))
    .slice(0, limit);
}

export function gridColumnIndex(x: number): 0 | 1 | 2 {
  if (x < -0.1) return 0;
  if (x > 0.1) return 2;
  return 1;
}

export function gridRowIndex(y: number): 0 | 1 | 2 {
  if (y > 0.07) return 0;
  if (y < -0.07) return 2;
  return 1;
}

export function formatScoreValue(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return '-';
  return String(value);
}

export function patchItemPosition(
  items: Headfi[],
  id: number,
  position: { x: number; y: number; label: string } | null,
): Headfi[] {
  return items.map((item) => {
    if (item.id !== id) return item;
    if (!position) {
      return { ...item, position_x: null, position_y: null, position_label: null };
    }
    return {
      ...item,
      position_x: position.x,
      position_y: position.y,
      position_label: position.label,
    };
  });
}
