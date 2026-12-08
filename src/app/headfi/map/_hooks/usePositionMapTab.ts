'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Headfi } from '@/app/headfi/types';
import { hasPositionCoordinates } from '@/lib/headfiPosition';
import type {
  BarSortKey,
  CategoryFilter,
  MapViewMode,
  PlottedDevice,
  StatusFilter,
} from '../_components/positionMapTypes';
import {
  MOBILE_MAX_WIDTH_MQ,
  matchesMapFilters,
  nearestPlotted,
  patchItemPosition,
  toPlottedDevice,
} from '../_components/positionMapUtils';

type UsePositionMapTabParams = {
  library: Headfi[];
  isAuthenticated: boolean | null;
  onRefresh: () => Promise<void>;
};

export function usePositionMapTab({ library, isAuthenticated, onRefresh }: UsePositionMapTabParams) {
  const [items, setItems] = useState(library);
  const [regenerating, setRegenerating] = useState(false);
  const [regenerateConfirmOpen, setRegenerateConfirmOpen] = useState(false);
  const [loadingIds, setLoadingIds] = useState<Set<number>>(() => new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('보유중');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('헤드폰');
  const [viewMode, setViewMode] = useState<MapViewMode>('quad');
  const [barSortKey, setBarSortKey] = useState<BarSortKey>('x');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingHeadfi, setViewingHeadfi] = useState<Headfi | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(library);
  }, [library]);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MAX_WIDTH_MQ);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const filteredItems = useMemo(
    () => items.filter((item) => matchesMapFilters(item, statusFilter, categoryFilter)),
    [items, statusFilter, categoryFilter],
  );

  const { plotted, missing } = useMemo(() => {
    const plottedRows: PlottedDevice[] = [];
    const missingRows: Headfi[] = [];
    for (const item of filteredItems) {
      const row = toPlottedDevice(item);
      if (row) plottedRows.push(row);
      else missingRows.push(item);
    }
    return { plotted: plottedRows, missing: missingRows };
  }, [filteredItems]);

  const selectedPlotted = useMemo(
    () => (selectedId == null ? null : plotted.find((row) => row.item.id === selectedId) ?? null),
    [plotted, selectedId],
  );

  const selectedItem = useMemo(() => {
    if (selectedId == null) return null;
    return filteredItems.find((item) => item.id === selectedId) ?? null;
  }, [filteredItems, selectedId]);

  const nearestIds = useMemo(() => {
    if (!selectedPlotted) return null;
    return new Set([
      selectedPlotted.item.id,
      ...nearestPlotted(selectedPlotted, plotted).map((row) => row.item.id),
    ]);
  }, [plotted, selectedPlotted]);

  const filteredPlottedCount = useMemo(
    () => filteredItems.filter((item) => hasPositionCoordinates(item)).length,
    [filteredItems],
  );

  useEffect(() => {
    if (selectedId == null) return;
    if (!filteredItems.some((item) => item.id === selectedId)) {
      setSelectedId(null);
    }
  }, [filteredItems, selectedId]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDocClick = (event: MouseEvent) => {
      if (searchWrapRef.current?.contains(event.target as Node)) return;
      setSearchOpen(false);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [searchOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (viewingHeadfi) {
        setViewingHeadfi(null);
        return;
      }
      if (searchOpen) {
        setSearchOpen(false);
        return;
      }
      if (isMobile && selectedId != null) {
        setSelectedId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobile, searchOpen, selectedId, viewingHeadfi]);

  const setLoading = (id: number, on: boolean) => {
    setLoadingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const applyPositionResult = (id: number, result: { x: number; y: number; label: string }) => {
    setItems((prev) => patchItemPosition(prev, id, result));
    setViewingHeadfi((prev) =>
      prev && prev.id === id
        ? { ...prev, position_x: result.x, position_y: result.y, position_label: result.label }
        : prev,
    );
  };

  const analyzeOne = async (id: number, force = false) => {
    if (!isAuthenticated) {
      toast.error('로그인이 필요합니다.');
      return;
    }
    setLoading(id, true);
    try {
      const res = await fetch('/api/headfi-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headfiId: id, force }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        x?: number;
        y?: number;
        label?: string;
      };
      if (!res.ok || data.x == null || data.y == null) {
        toast.error(data.error || '포지션 분석에 실패했습니다.');
        return;
      }
      applyPositionResult(id, { x: data.x, y: data.y, label: data.label || '' });
      if (force) toast.success('좌표를 갱신했습니다.');
    } catch {
      toast.error('포지션 분석에 실패했습니다.');
    } finally {
      setLoading(id, false);
    }
  };

  const requestRegenerateAll = () => {
    if (filteredPlottedCount === 0) {
      toast.error('새로고침할 기기가 없습니다.');
      return;
    }
    setRegenerateConfirmOpen(true);
  };

  const confirmRegenerateAll = async () => {
    setRegenerateConfirmOpen(false);
    setRegenerating(true);
    try {
      const res = await fetch('/api/headfi-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerateAll: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        results?: { id: number; x: number; y: number; label: string }[];
        failed?: number[];
      };
      if (!res.ok) {
        toast.error(data.error || '전체 새로고침에 실패했습니다.');
        return;
      }
      const results = Array.isArray(data.results) ? data.results : [];
      setItems((prev) =>
        results.reduce(
          (acc, row) => patchItemPosition(acc, row.id, { x: row.x, y: row.y, label: row.label }),
          prev,
        ),
      );
      const fail = Array.isArray(data.failed) ? data.failed.length : 0;
      if (fail > 0) {
        toast.warning(`좌표 갱신 ${results.length}건, 실패 ${fail}건`);
      } else {
        toast.success(`좌표 ${results.length}건을 갱신했습니다.`);
      }
      void onRefresh();
    } catch {
      toast.error('전체 새로고침에 실패했습니다.');
    } finally {
      setRegenerating(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedId((prev) => (prev === id ? null : id));
    setSearchOpen(false);
  };

  const selectDevice = (id: number) => {
    setSelectedId(id);
    setSearchOpen(false);
  };

  const clearSelection = () => setSelectedId(null);

  const handleSearchToggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    setSearchOpen((open) => {
      if (!open) setSearchQuery('');
      return !open;
    });
  };

  const openDeviceDetail = (item: Headfi) => {
    setViewingHeadfi(item);
  };

  const applyHeadfiPatch = (patch: Partial<Headfi>) => {
    const id = viewingHeadfi?.id;
    if (id == null) return;
    setViewingHeadfi((prev) => (prev && prev.id === id ? { ...prev, ...patch } : prev));
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const effectiveViewMode: MapViewMode = isMobile ? 'grid' : viewMode;

  return {
    searchWrapRef,
    statusFilter,
    categoryFilter,
    viewMode: effectiveViewMode,
    barSortKey,
    selectedId,
    selectedItem,
    selectedPlotted,
    nearestIds,
    searchOpen,
    searchQuery,
    viewingHeadfi,
    isMobile,
    filteredItems,
    plotted,
    missing,
    filteredPlottedCount,
    regenerating,
    regenerateConfirmOpen,
    loadingIds,
    setStatusFilter,
    setCategoryFilter,
    setViewMode,
    setBarSortKey,
    setSearchQuery,
    setRegenerateConfirmOpen,
    setViewingHeadfi,
    handleSearchToggle,
    toggleSelect,
    selectDevice,
    clearSelection,
    requestRegenerateAll,
    confirmRegenerateAll,
    analyzeOne,
    openDeviceDetail,
    applyHeadfiPatch,
  };
}
