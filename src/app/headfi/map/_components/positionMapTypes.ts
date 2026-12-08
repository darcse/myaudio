import type { Headfi } from '@/app/headfi/types';
import type { WiredPositionCoords } from '@/lib/headfiPosition';

export type StatusFilter = '전체' | '보유중' | '방출';
export type CategoryFilter = '전체' | '헤드폰' | '이어폰';
export type MapViewMode = 'quad' | 'grid' | 'bar';
export type BarSortKey = 'x' | 'y';

export type PlottedDevice = {
  item: Headfi;
  coords: WiredPositionCoords;
};

export type SpreadPoint = {
  item: Headfi;
  coords: WiredPositionCoords;
  leftPct: number;
  topPct: number;
  offsetX: number;
  offsetY: number;
};
