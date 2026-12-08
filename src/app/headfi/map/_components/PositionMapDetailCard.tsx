'use client';

import { Loader2, RefreshCw } from 'lucide-react';
import type { Headfi } from '@/app/headfi/types';
import type { PlottedDevice } from './positionMapTypes';
import {
  deviceModelName,
  formatScoreValue,
  getPositionDotColor,
  nearestPlotted,
  resolvePositionLabel,
} from './positionMapUtils';

type PositionMapDetailCardProps = {
  selectedItem: Headfi | null;
  selectedPlotted: PlottedDevice | null;
  plotted: PlottedDevice[];
  isAuthenticated: boolean | null;
  loading: boolean;
  onOpenDeviceDetail: (item: Headfi) => void;
  onAnalyze: (id: number) => void;
  onSelectNearest: (id: number) => void;
};

export function PositionMapDetailCard({
  selectedItem,
  selectedPlotted,
  plotted,
  isAuthenticated,
  loading,
  onOpenDeviceDetail,
  onAnalyze,
  onSelectNearest,
}: PositionMapDetailCardProps) {
  if (!selectedItem) {
    return (
      <div
        className="rounded-xl p-3 text-sm opacity-60"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
      >
        기기를 누르면 성향과 비슷한 기기가 여기에 나옵니다.
      </div>
    );
  }

  const nearest = selectedPlotted ? nearestPlotted(selectedPlotted, plotted) : [];

  return (
    <div
      className="rounded-xl p-3"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ background: getPositionDotColor(selectedItem) }}
            aria-hidden
          />
          <button
            type="button"
            onClick={() => onOpenDeviceDetail(selectedItem)}
            className="truncate text-left text-[15px] font-bold underline underline-offset-[3px]"
          >
            {deviceModelName(selectedItem)}
          </button>
        </div>
        {isAuthenticated ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => onAnalyze(selectedItem.id)}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: 'transparent' }}
            aria-label={`${deviceModelName(selectedItem)} 재분석`}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin opacity-70" strokeWidth={1.75} />
            ) : (
              <RefreshCw className="size-4 opacity-70" strokeWidth={1.75} />
            )}
          </button>
        ) : null}
      </div>

      <p className="mt-1 text-xs opacity-60">
        {[selectedItem.category, selectedItem.type1, selectedItem.status2]
          .filter((value) => value && String(value).trim())
          .join(' · ') || '—'}
      </p>

      {!selectedPlotted ? (
        <p className="mt-3 text-sm">평점이 부족해 좌표를 계산할 수 없습니다.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-[80px_1fr] gap-x-2 gap-y-0.5 text-xs">
            <span className="opacity-60">위치</span>
            <strong>
              {resolvePositionLabel(
                selectedItem,
                selectedPlotted.coords.x,
                selectedPlotted.coords.y,
              )}
            </strong>
            <span className="opacity-60">가로 / 세로</span>
            <span>
              {selectedPlotted.coords.xDisplay} / {selectedPlotted.coords.yDisplay}
            </span>
            <span className="opacity-60">해상·분리·정위</span>
            <span>
              {formatScoreValue(selectedItem.resolution)} ·{' '}
              {formatScoreValue(selectedItem.separation)} ·{' '}
              {formatScoreValue(selectedItem.imaging)}
            </span>
            <span className="opacity-60">음악성</span>
            <span>{formatScoreValue(selectedItem.musicality)}</span>
          </div>

          <p className="mt-3 text-xs opacity-60">가장 가까운 기기</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {nearest.map((row) => {
              const isHp = row.item.category === '헤드폰';
              return (
                <button
                  key={row.item.id}
                  type="button"
                  onClick={() => onSelectNearest(row.item.id)}
                  className="rounded-full px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    background: isHp
                      ? 'rgba(58,127,232,.16)'
                      : 'rgba(249,115,22,.17)',
                    border: isHp
                      ? '1px solid rgba(58,127,232,.55)'
                      : '1px solid rgba(249,115,22,.6)',
                  }}
                >
                  {deviceModelName(row.item)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
