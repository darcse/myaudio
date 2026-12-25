'use client';

import { useMemo, useState } from 'react';
import { BarChart2 } from 'lucide-react';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { SELECTED_BUTTON_STYLE } from '@/lib/toggleStyles';
import type { Headfi, HeadfiAccessory, HeadfiSale } from '../types';
import {
  buildHeadfiSpendingStats,
  formatCategorySpendingLabel,
  formatKrw,
  type SpendingCategoryBucket,
  type SpendingMonthBucket,
  type SpendingYearBucket,
} from '../spendingStats';

type HeadfiSpendingStatsModalProps = {
  open: boolean;
  onClose: () => void;
  library: Headfi[];
  accessories: HeadfiAccessory[];
  sales: HeadfiSale[];
};

type BarDatum = {
  label: string;
  value: number;
};

function formatBarAmount(amount: number): string {
  if (amount === 0) return '-';
  if (amount >= 100000000) {
    const eok = amount / 100000000;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(1).replace(/\.0$/, '')}억`;
  }
  if (amount >= 10000) return `${Math.round(amount / 10000)}만`;
  return amount.toLocaleString('ko-KR');
}

function MonthlyBarChart({ data }: { data: BarDatum[] }) {
  const chartHeight = 200;
  const barWidth = 24;
  const gap = 8;
  const valueLabelHeight = 26;
  const monthLabelHeight = 22;
  const maxValue = Math.max(...data.map((item) => item.value), 1);
  const slotWidth = barWidth + gap;
  const width = data.length * slotWidth + gap;
  const height = valueLabelHeight + chartHeight + monthLabelHeight;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full min-h-[260px]"
      role="img"
      aria-label="월별 구매액 바 차트"
    >
      {data.map((item, index) => {
        const barHeight = maxValue > 0 ? (item.value / maxValue) * chartHeight : 0;
        const x = gap / 2 + index * slotWidth;
        const barTop = valueLabelHeight + chartHeight - barHeight;
        return (
          <g key={item.label} aria-label={`${item.label}월 ${formatKrw(item.value)}`}>
            <title>{`${item.label}월 ${formatKrw(item.value)}`}</title>
            {item.value > 0 ? (
              <text
                x={x + barWidth / 2}
                y={barTop - 4}
                textAnchor="middle"
                fontSize="9"
                fontWeight="600"
                fill="var(--foreground)"
              >
                {formatBarAmount(item.value)}
              </text>
            ) : null}
            <rect
              x={x}
              y={barTop}
              width={barWidth}
              height={barHeight}
              rx={4}
              fill="var(--link)"
              opacity={item.value > 0 ? 1 : 0.25}
            />
            <text
              x={x + barWidth / 2}
              y={valueLabelHeight + chartHeight + 14}
              textAnchor="middle"
              fontSize="10"
              fill="var(--muted)"
            >
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SpendingTable({
  rows,
  labelHeader = '항목',
  amountHeader = '지출',
}: {
  rows: SpendingYearBucket[];
  labelHeader?: string;
  amountHeader?: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border text-sm" style={{ borderColor: 'var(--border)' }}>
      <table className="w-full">
        <thead style={{ background: 'var(--badge-bg)' }}>
          <tr>
            <th className="px-3 py-2 text-left font-semibold opacity-80">{labelHeader}</th>
            <th className="px-3 py-2 text-right font-semibold opacity-80">{amountHeader}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t" style={{ borderColor: 'var(--border)' }}>
              <td className="px-3 py-2 align-top opacity-90">{row.label}</td>
              <td className="px-3 py-2 text-right">
                <p className="tabular-nums font-medium">{formatKrw(row.amount)}</p>
                <p className="mt-0.5 text-xs font-normal tabular-nums opacity-55">
                  (총지출 {formatKrw(row.gross)} − 판매 {formatKrw(row.sales)})
                </p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function YearlyTable({ rows }: { rows: SpendingYearBucket[] }) {
  return <SpendingTable rows={rows} labelHeader="연도" amountHeader="순지출 (총지출−판매)" />;
}

function CategorySpendingTable({ rows }: { rows: SpendingCategoryBucket[] }) {
  return (
    <div className="overflow-hidden rounded-xl border text-sm" style={{ borderColor: 'var(--border)' }}>
      <table className="w-full">
        <thead style={{ background: 'var(--badge-bg)' }}>
          <tr>
            <th className="px-3 py-2 text-left font-semibold opacity-80">항목</th>
            <th className="px-3 py-2 text-right font-semibold opacity-80">지출</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t" style={{ borderColor: 'var(--border)' }}>
              <td className="px-3 py-2 opacity-90">{formatCategorySpendingLabel(row)}</td>
              <td className="px-3 py-2 text-right tabular-nums font-medium">{formatKrw(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HeadfiSpendingStatsModal({ open, onClose, library, accessories, sales }: HeadfiSpendingStatsModalProps) {
  const [statsTab, setStatsTab] = useState<'period' | 'type'>('period');
  const [pickedMonthlyYear, setMonthlyYear] = useState<number | null>(null);
  const stats = useMemo(() => buildHeadfiSpendingStats(library, accessories, sales), [library, accessories, sales]);
  const monthlyYear =
    pickedMonthlyYear != null && stats.monthlyYears.includes(pickedMonthlyYear)
      ? pickedMonthlyYear
      : stats.defaultMonthlyYear;

  const monthlyChartData = useMemo<BarDatum[]>(
    () =>
      stats.monthlyByYear[monthlyYear].map((row: SpendingMonthBucket) => ({
        label: String(row.month),
        value: row.amount,
      })),
    [stats.monthlyByYear, monthlyYear],
  );

  useLockBodyScroll(open);

  if (!open) return null;

  return (
    <div className="modal-overlay-apple fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="modal-panel-apple relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          <h2 className="section-title flex items-center gap-2 text-xl">
            <BarChart2 className="size-5 opacity-80" strokeWidth={1.5} aria-hidden />
            소비 통계
          </h2>
          <button
            type="button"
            className="text-2xl font-semibold opacity-60 transition-opacity hover:opacity-100"
            onClick={onClose}
            aria-label="닫기"
          >
            &times;
          </button>
        </div>

        <section className="mb-6 text-center">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide opacity-60">순지출</p>
          <p className="text-3xl font-bold tabular-nums">{formatKrw(stats.total)}</p>
          <p className="mt-1 text-xs tabular-nums opacity-55">
            총지출 {formatKrw(stats.grossTotal)} - 총판매액 {formatKrw(stats.totalSales)}
          </p>
        </section>

        <div className="mb-5 flex gap-1 rounded-xl p-1" style={{ background: 'var(--badge-bg)' }}>
          {([
            { id: 'period' as const, label: '기간별' },
            { id: 'type' as const, label: '종류별' },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="btn-apple flex-1 px-3 py-2 text-sm font-medium"
              style={
                statsTab === tab.id
                  ? SELECTED_BUTTON_STYLE
                  : { background: 'transparent', color: 'var(--foreground)' }
              }
              onClick={() => setStatsTab(tab.id)}
              aria-pressed={statsTab === tab.id}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {statsTab === 'period' ? (
        <section className="space-y-4">
          <h3 className="text-sm font-semibold opacity-90">연도별 순지출</h3>
          <YearlyTable rows={stats.yearly} />

          <div className="flex items-center justify-between gap-2 pt-2">
            <h3 className="text-sm font-semibold opacity-90">월별 구매액</h3>
            <div className="flex flex-wrap justify-end gap-1">
              {stats.monthlyYears.map((year) => (
                <button
                  key={year}
                  type="button"
                  className="btn-apple px-3 py-1.5 text-xs"
                  style={
                    monthlyYear === year
                      ? SELECTED_BUTTON_STYLE
                      : {
                          background: 'var(--badge-bg)',
                          color: 'var(--foreground)',
                          border: '1px solid var(--border)',
                        }
                  }
                  onClick={() => setMonthlyYear(year)}
                >
                  {year}
                </button>
              ))}
            </div>
          </div>
          <MonthlyBarChart data={monthlyChartData} />
          <p className="text-xs opacity-55">
            구매 없는 달은 0원으로 표시됩니다. 바 위 금액은 만·억 단위로 축약 표시됩니다. 월별 차트는 구매액만 합산하며, 연도별 표와 상단 순지출은 총지출에서 판매를 뺀 금액입니다.
          </p>
        </section>
        ) : (
        <section className="space-y-6">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold opacity-90">카테고리별 지출</h3>
            {stats.byCategory.length > 0 ? (
              <CategorySpendingTable rows={stats.byCategory} />
            ) : (
              <p className="text-sm opacity-70">표시할 지출이 없습니다.</p>
            )}
          </div>
          {stats.byAccessory.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold opacity-90">액세서리별 지출</h3>
              <CategorySpendingTable rows={stats.byAccessory} />
            </div>
          ) : null}
        </section>
        )}
      </div>
    </div>
  );
}
