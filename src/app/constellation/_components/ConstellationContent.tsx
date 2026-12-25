'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import {
  ensureCatalogLibrary,
  filterDeletedAlbumsFromCatalog,
  getCatalogLibraryCache,
  getFreshCatalogLibraryCache,
  getStaleCatalogLibrarySnapshot,
  isCatalogLibraryStale,
  reconcileCatalogAlbumDeletedMarks,
  resolveCatalogCacheUserId,
  revalidateCatalogLibrary,
  subscribeCatalogLibraryCache,
  type CatalogLibraryData,
} from '@/lib/catalogLibraryCache';
import { buildConstellationGraph } from '@/lib/constellation/graph';
import { computeLayout, type ConstellationView } from '@/lib/constellation/layout';
import { SELECTED_BUTTON_STYLE } from '@/lib/toggleStyles';
import { ConstellationCanvas, type ConstellationCanvasHandle } from './ConstellationCanvas';
import { ConstellationPanel } from './ConstellationPanel';
import { ConstellationSearch } from './ConstellationSearch';
import { CONSTELLATION_HEIGHT_CLASS, ConstellationLoading, ConstellationStatus } from './ConstellationStatus';

const VIEW_OPTIONS: { value: ConstellationView; label: string }[] = [
  { value: 'link', label: '연결' },
  { value: 'genre', label: '장르' },
  { value: 'mood', label: '무드' },
  { value: 'hue', label: '색' },
];

const ZOOM_STEP = 1.35;

const segmentClass = 'flex rounded-full border p-[3px]';
const segmentStyle = {
  background: 'color-mix(in srgb, var(--card-bg) 92%, transparent)',
  borderColor: 'var(--border)',
};
const segmentButtonClass =
  'h-[34px] whitespace-nowrap rounded-full border border-transparent px-2.5 text-[14px] transition-colors min-[641px]:px-[13px]';

export function ConstellationContent() {
  const { detailAlbumId, expanded } = useAlbumPlayer();
  const [catalog, setCatalog] = useState<CatalogLibraryData | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<ConstellationView>('link');
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const canvasHandleRef = useRef<ConstellationCanvasHandle>(null);
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);
  const userIdRef = useRef<string | null>(null);
  const appliedRawRef = useRef<CatalogLibraryData | null>(null);
  const refetchingRef = useRef(false);
  const overlayOpenRef = useRef(false);

  useLayoutEffect(() => {
    overlayOpenRef.current = detailAlbumId != null || expanded;
  }, [detailAlbumId, expanded]);

  const applyCachedCatalog = useCallback((data: CatalogLibraryData) => {
    appliedRawRef.current = data;
    setCatalog(filterDeletedAlbumsFromCatalog(data));
    setFailed(false);
  }, []);

  const applyFetchedCatalog = useCallback(
    (data: CatalogLibraryData) => {
      reconcileCatalogAlbumDeletedMarks(data);
      if (data === appliedRawRef.current) return;
      applyCachedCatalog(data);
    },
    [applyCachedCatalog],
  );

  const loadCatalog = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () => mountedRef.current && requestId === requestIdRef.current;
    setFailed(false);
    const userId = await resolveCatalogCacheUserId();
    if (!isCurrent()) return;
    userIdRef.current = userId;

    const freshCached = getFreshCatalogLibraryCache(userId);
    if (freshCached) {
      setCatalog(freshCached);
      const cachedBefore = getCatalogLibraryCache();
      try {
        const fresh = await revalidateCatalogLibrary(userId);
        if (!isCurrent()) return;
        if (fresh === cachedBefore) applyCachedCatalog(fresh);
        else applyFetchedCatalog(fresh);
      } catch {
        /* keep cached */
      }
      return;
    }

    const staleCached = getStaleCatalogLibrarySnapshot(userId);
    if (staleCached) {
      setCatalog(staleCached);
      try {
        const fresh = await ensureCatalogLibrary({ userId, force: true });
        if (isCurrent()) applyFetchedCatalog(fresh);
      } catch {
        if (isCurrent()) toast.error('앨범 목록을 불러오지 못했습니다.');
      }
      return;
    }

    try {
      const fresh = await ensureCatalogLibrary({ userId, force: true });
      if (isCurrent()) applyFetchedCatalog(fresh);
    } catch {
      if (isCurrent()) setFailed(true);
    }
  }, [applyCachedCatalog, applyFetchedCatalog]);

  useEffect(() => {
    mountedRef.current = true;
    void loadCatalog();
    return () => {
      mountedRef.current = false;
    };
  }, [loadCatalog]);

  useEffect(
    () =>
      subscribeCatalogLibraryCache(() => {
        const cached = getCatalogLibraryCache();
        if (!cached) {
          appliedRawRef.current = null;
          setCatalog(null);
          setSelectedName(null);
          void loadCatalog();
          return;
        }
        if (cached.userId !== userIdRef.current) return;
        if (cached !== appliedRawRef.current) applyCachedCatalog(cached);
        if (!isCatalogLibraryStale() || refetchingRef.current) return;
        refetchingRef.current = true;
        const userId = cached.userId;
        ensureCatalogLibrary({ userId, force: true })
          .then((fresh) => {
            if (mountedRef.current && userIdRef.current === userId) applyFetchedCatalog(fresh);
          })
          .catch(() => {
            if (mountedRef.current) toast.error('앨범 목록을 불러오지 못했습니다.');
          })
          .finally(() => {
            refetchingRef.current = false;
          });
      }),
    [applyCachedCatalog, applyFetchedCatalog, loadCatalog],
  );

  const graph = useMemo(
    () => (catalog ? buildConstellationGraph(catalog.albums, catalog.listenHistory, catalog.artistsMeta) : null),
    [catalog],
  );
  const layout = useMemo(() => (graph ? computeLayout(graph.nodes, graph.links, view) : null), [graph, view]);

  const selectedIndex = useMemo(() => {
    if (!graph || selectedName == null) return null;
    const index = graph.nodes.findIndex((node) => node.name === selectedName);
    return index < 0 ? null : index;
  }, [graph, selectedName]);

  const focusArtist = useCallback(
    (index: number) => {
      const node = graph?.nodes[index];
      if (!node) return;
      setSelectedName(node.name);
      canvasHandleRef.current?.focus(index);
    },
    [graph],
  );

  const handleCanvasSelect = useCallback(
    (index: number | null) => {
      if (index == null) setSelectedName(null);
      else focusArtist(index);
    },
    [focusArtist],
  );

  const closePanel = useCallback(() => setSelectedName(null), []);

  useEffect(() => {
    if (graph && selectedName != null && selectedIndex == null) setSelectedName(null);
  }, [graph, selectedName, selectedIndex]);

  useEffect(() => {
    if (selectedIndex == null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || overlayOpenRef.current) return;
      const target = event.target;
      if (target instanceof HTMLInputElement && target.dataset.constellationSearch != null && target.value) return;
      setSelectedName(null);
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [selectedIndex]);

  const changeView = (next: ConstellationView) => {
    if (next === view) return;
    setSelectedName(null);
    setView(next);
  };

  const showAll = () => {
    setSelectedName(null);
    canvasHandleRef.current?.fitAll();
  };

  if (!graph || !layout) {
    if (failed) {
      return (
        <ConstellationStatus>
          <p>앨범 목록을 불러오지 못했습니다.</p>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="rounded-full border px-4 py-2 text-[13px] font-medium transition-colors hover:bg-[var(--badge-bg)]"
            style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
          >
            다시 시도
          </button>
        </ConstellationStatus>
      );
    }
    return <ConstellationLoading />;
  }

  if (!graph.nodes.length) {
    return (
      <ConstellationStatus>
        <p>그래프에 보여줄 아티스트가 없습니다.</p>
        <p className="text-[13px]">앨범을 등록하면 아티스트가 여기에 나옵니다.</p>
      </ConstellationStatus>
    );
  }

  const strongLinkCount = graph.links.filter((link) => !link.weak).length;
  const selectedNode = selectedIndex != null ? graph.nodes[selectedIndex] : null;

  return (
    <div
      className={`relative ${CONSTELLATION_HEIGHT_CLASS} min-h-[360px] overflow-hidden`}
      style={{ background: 'var(--background)', color: 'var(--foreground)' }}
    >
      <ConstellationCanvas
        graph={graph}
        layout={layout}
        view={view}
        selectedIndex={selectedIndex}
        onSelect={handleCanvasSelect}
        handleRef={canvasHandleRef}
      />

      <div className="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-start justify-between gap-2.5">
        <div className="pointer-events-auto min-w-0">
          <h1 className="text-[17px] font-semibold tracking-tight">Constellation</h1>
          <p className="text-[12.5px]" style={{ color: 'var(--muted)' }}>
            {graph.nodes.length}명 · 강한 연결 {strongLinkCount}개
            <span className="hidden min-[641px]:inline">
              {' '}
              · 약한 연결 {graph.links.length - strongLinkCount}개
            </span>
          </p>
        </div>
        <div className="pointer-events-auto">
          <ConstellationSearch nodes={graph.nodes} onPick={focusArtist} />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-4 bottom-3.5 z-10 flex flex-wrap gap-2">
        <div className={`pointer-events-auto ${segmentClass}`} style={segmentStyle} role="group" aria-label="보기">
          {VIEW_OPTIONS.map((option) => {
            const active = option.value === view;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => changeView(option.value)}
                className={`${segmentButtonClass} ${active ? 'font-semibold' : ''}`}
                style={active ? SELECTED_BUTTON_STYLE : { color: 'var(--muted)' }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <div
          className={`pointer-events-auto min-[641px]:ml-auto ${segmentClass}`}
          style={segmentStyle}
          role="group"
          aria-label="확대와 축소"
        >
          <button
            type="button"
            onClick={() => canvasHandleRef.current?.zoomBy(1 / ZOOM_STEP)}
            className={segmentButtonClass}
            style={{ color: 'var(--muted)' }}
            aria-label="축소"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => canvasHandleRef.current?.zoomBy(ZOOM_STEP)}
            className={segmentButtonClass}
            style={{ color: 'var(--muted)' }}
            aria-label="확대"
          >
            +
          </button>
          <button type="button" onClick={showAll} className={segmentButtonClass} style={{ color: 'var(--muted)' }}>
            전체 보기
          </button>
        </div>
      </div>

      {selectedNode && selectedIndex != null ? (
        <ConstellationPanel
          key={selectedNode.name}
          node={selectedNode}
          nodes={graph.nodes}
          neighbors={graph.neighbors[selectedIndex]}
          onSelect={focusArtist}
          onClose={closePanel}
        />
      ) : null}
    </div>
  );
}
