'use client';

import { Loader2, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { HeadfiDetailModal } from '@/app/headfi/_components/HeadfiDetailModal';
import type { Headfi } from '@/app/headfi/types';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { usePositionMapTab } from '../_hooks/usePositionMapTab';
import { PositionMapBarView } from './PositionMapBarView';
import { PositionMapDetailCard } from './PositionMapDetailCard';
import { PositionMapFilterBar } from './PositionMapFilterBar';
import { PositionMapGridView } from './PositionMapGridView';
import { PositionMapMissingList } from './PositionMapMissingList';
import { PositionMapQuadView } from './PositionMapQuadView';

type PositionMapTabProps = {
  library: Headfi[];
  isAuthenticated: boolean | null;
  onRefresh: () => Promise<void>;
};

export function PositionMapTab({ library, isAuthenticated, onRefresh }: PositionMapTabProps) {
  const router = useRouter();
  const {
    searchWrapRef,
    statusFilter,
    categoryFilter,
    viewMode,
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
  } = usePositionMapTab({ library, isAuthenticated, onRefresh });

  const mobileDetailOpen = isMobile && selectedItem != null;
  useLockBodyScroll(mobileDetailOpen);

  const missingIds = new Set(missing.map((item) => item.id));

  const view =
    viewMode === 'grid' ? (
      <PositionMapGridView plotted={plotted} selectedId={selectedId} onSelect={toggleSelect} />
    ) : viewMode === 'bar' ? (
      <PositionMapBarView
        plotted={plotted}
        selectedId={selectedId}
        sortKey={barSortKey}
        onSortKeyChange={setBarSortKey}
        onSelect={toggleSelect}
      />
    ) : (
      <PositionMapQuadView
        plotted={plotted}
        selectedId={selectedId}
        nearestIds={nearestIds}
        regenerating={regenerating}
        onSelect={toggleSelect}
      />
    );

  const detail = (
    <PositionMapDetailCard
      selectedItem={selectedItem}
      selectedPlotted={selectedPlotted}
      plotted={plotted}
      isAuthenticated={isAuthenticated}
      loading={selectedItem != null && loadingIds.has(selectedItem.id)}
      onOpenDeviceDetail={openDeviceDetail}
      onAnalyze={(id) => void analyzeOne(id, true)}
      onSelectNearest={toggleSelect}
    />
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm opacity-70">
          유선 헤드폰·이어폰 음색 성향을 2D 맵으로 시각화합니다.
        </p>
        {isAuthenticated ? (
          <button
            type="button"
            disabled={regenerating || filteredPlottedCount === 0}
            onClick={requestRegenerateAll}
            className="btn-apple btn-apple-secondary flex h-[38px] min-w-[7.5rem] items-center justify-center gap-1.5 px-3 text-sm disabled:opacity-50"
          >
            {regenerating ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <>
                <RefreshCw className="size-4" strokeWidth={1.75} />
                전체 새로고침
              </>
            )}
          </button>
        ) : null}
      </div>

      {regenerateConfirmOpen ? (
        <div
          className="rounded-lg border p-3"
          style={{ borderColor: 'var(--border)', background: 'var(--card-bg)' }}
        >
          <p className="text-sm font-medium">
            모든 기기의 포지션 좌표를 다시 생성합니다. 기존 좌표가 덮어씌워집니다. 계속하시겠습니까?
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              className="btn-apple btn-apple-secondary h-[34px] px-3 text-sm"
              onClick={() => setRegenerateConfirmOpen(false)}
              disabled={regenerating}
            >
              취소
            </button>
            <button
              type="button"
              className="btn-apple btn-apple-primary h-[34px] px-3 text-sm"
              onClick={() => void confirmRegenerateAll()}
              disabled={regenerating}
            >
              {regenerating ? '새로고침 중…' : '계속'}
            </button>
          </div>
        </div>
      ) : null}

      <PositionMapFilterBar
        statusFilter={statusFilter}
        categoryFilter={categoryFilter}
        viewMode={viewMode}
        isMobile={isMobile}
        plottedCount={plotted.length}
        missingCount={missing.length}
        searchOpen={searchOpen}
        searchQuery={searchQuery}
        searchWrapRef={searchWrapRef}
        selectedItem={selectedItem}
        searchItems={filteredItems}
        missingIds={missingIds}
        onStatusFilterChange={setStatusFilter}
        onCategoryFilterChange={setCategoryFilter}
        onViewModeChange={setViewMode}
        onSearchToggle={handleSearchToggle}
        onSearchQueryChange={setSearchQuery}
        onSelectDevice={selectDevice}
      />

      <div className="grid grid-cols-1 gap-3 min-[820px]:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">{view}</div>
        {!isMobile ? <div className="min-w-0">{detail}</div> : null}
      </div>

      <PositionMapMissingList items={missing} selectedId={selectedId} onSelect={toggleSelect} />

      {mobileDetailOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onClick={(event) => {
                if (event.target === event.currentTarget) clearSelection();
              }}
              role="presentation"
            >
              <div className="max-h-[82vh] w-full max-w-[358px] overflow-auto" role="dialog">
                {detail}
              </div>
            </div>,
            document.body,
          )
        : null}

      {viewingHeadfi ? (
        <HeadfiDetailModal
          viewingItem={viewingHeadfi}
          matchedMatchingDevice={null}
          matchedHeadphones={[]}
          onClose={() => setViewingHeadfi(null)}
          onEdit={() => {
            const id = viewingHeadfi.id;
            setViewingHeadfi(null);
            router.push(`/headfi?view=${id}`);
          }}
          onDelete={() => toast.info('삭제는 헤드파이 화면에서 진행해 주세요.')}
          onHeadfiPatch={applyHeadfiPatch}
          onAlbumClick={() => toast.info('앨범은 앨범 화면에서 확인해 주세요.')}
          isAuthenticated={isAuthenticated}
        />
      ) : null}
    </div>
  );
}
