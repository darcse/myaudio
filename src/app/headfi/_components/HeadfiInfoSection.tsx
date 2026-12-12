/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Headphones, SlidersHorizontal } from 'lucide-react';
import { isDacAmpOnlyCategory } from '@/lib/headfiMatchScore';
import { displayLinkedAccessoriesForGear } from '../accessoryLinksCache';
import { fetchLinkedAccessoriesForGear } from '../fetchAccessoryLinks';
import {
  HEADFI_STATUS2_RELEASED,
  formatHeadfiStatus2Display,
  latestHeadfiGearSalePrice,
} from '../headfiStatus';
import { formatKrw } from '../spendingStats';
import type { Headfi, HeadfiAccessory, HeadfiAccessoryLinkedGear, HeadfiSale } from '../types';
import type { MatchedHeadphone } from '../fetchMatchedHeadphonesForGear';
import {
  formatOutputZDisplay,
  formatSpecGainDisplay,
  formatSpecOutputDisplay,
  HEADFI_DAC_AMP_LABELS,
  parseSpecDetail,
  showsTopologyForCategory,
  formatAmpTypeDisplay,
  formatRkDisplay,
  formatVrms,
} from '../dacAmpSpec';

function HeadfiSpecDetailView({
  specDetail,
  showTopology,
}: {
  specDetail: Headfi['spec_detail'];
  showTopology: boolean;
}) {
  const detail = parseSpecDetail(specDetail);
  return (
    <>
      <p>
        <strong>{HEADFI_DAC_AMP_LABELS.output}:</strong> {formatSpecOutputDisplay(detail?.output)}
      </p>
      {showTopology ? (
        <p>
          <strong>{HEADFI_DAC_AMP_LABELS.topology}:</strong>{' '}
          {typeof detail?.topology === 'string' && detail.topology.trim() ? detail.topology.trim() : '-'}
        </p>
      ) : null}
      <p>
        <strong>{HEADFI_DAC_AMP_LABELS.outputZ}:</strong> {formatOutputZDisplay(detail?.output_z)}
      </p>
      <p className="col-span-2">
        <strong>{HEADFI_DAC_AMP_LABELS.gain}:</strong> {formatSpecGainDisplay(detail?.gain)}
      </p>
    </>
  );
}

function AccessoryLinksSpinner() {
  return (
    <span className="ml-2 inline-flex align-middle" role="status" aria-label="액세서리 연결 불러오는 중">
      <span
        className="inline-block size-3.5 animate-spin rounded-full border-2"
        style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
      />
    </span>
  );
}

function HeadfiLinkedAccessories({
  headfiId,
  accessories,
  linkedGear,
  accessoryCacheReady,
}: {
  headfiId: number;
  accessories?: HeadfiAccessory[];
  linkedGear?: HeadfiAccessoryLinkedGear[];
  accessoryCacheReady?: boolean;
}) {
  const useCache = accessoryCacheReady !== undefined;
  const [rows, setRows] = useState<{ id: string; name: string; price: number | null; statusLabel: string | null }[]>([]);
  const [loading, setLoading] = useState(!useCache);

  useEffect(() => {
    if (useCache) return;
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const nextRows = await fetchLinkedAccessoriesForGear(headfiId);
        if (cancelled) return;
        setRows(nextRows);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setRows([]);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [headfiId, useCache]);

  const displayRows = useCache
    ? displayLinkedAccessoriesForGear(headfiId, accessories ?? [], linkedGear ?? [])
    : rows;
  const showLoading = useCache ? accessoryCacheReady === false : loading;

  return (
    <div className="col-span-2">
      <strong>연결된 액세서리:</strong>
      {showLoading ? (
        <AccessoryLinksSpinner />
      ) : displayRows.length === 0 ? (
        <span> -</span>
      ) : (
        <ul className="mt-1 space-y-1">
          {displayRows.map((row) => (
            <li key={row.id} className="text-sm">
              {row.name} | {row.price != null && Number.isFinite(Number(row.price)) ? formatKrw(Number(row.price)) : '0원'}
              {row.statusLabel ? <span className="ml-2 text-xs opacity-60">{row.statusLabel}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type HeadfiInfoSectionProps = {
  viewingItem: Headfi;
  matchedMatchingDevice: { id: number; brand: string; model: string } | null;
  pairingComboLabel?: string | null;
  matchedHeadphones: MatchedHeadphone[];
  accessories?: HeadfiAccessory[];
  linkedGear?: HeadfiAccessoryLinkedGear[];
  accessoryCacheReady?: boolean;
  sales?: HeadfiSale[];
  variant?: 'default' | 'tab';
};

function HeadfiPurchaseInfoLine({
  viewingItem,
  sales = [],
}: {
  viewingItem: Headfi;
  sales?: HeadfiSale[];
}) {
  const salePrice =
    viewingItem.status2 === HEADFI_STATUS2_RELEASED
      ? latestHeadfiGearSalePrice(sales, viewingItem.id)
      : null;
  return (
    <p>
      <strong>구매 정보:</strong>{' '}
      {viewingItem.status1 || '-'} /{' '}
      {viewingItem.price ? `${Number(viewingItem.price).toLocaleString()}원` : '-'} /{' '}
      <span className="font-semibold">{formatHeadfiStatus2Display(viewingItem.status2, salePrice)}</span>
    </p>
  );
}

export function HeadfiInfoHeroSection({
  viewingItem,
  sales,
}: Pick<HeadfiInfoSectionProps, 'viewingItem' | 'sales'>) {
  return (
    <div className="flex flex-col gap-6 px-6 pt-3 sm:flex-row">
      {viewingItem.image_url ? (
        <img
          src={viewingItem.image_url}
          alt="기기 이미지"
          className="mx-auto h-32 w-32 flex-shrink-0 rounded-xl object-cover sm:mx-0"
          style={{ border: '1px solid var(--border)' }}
        />
      ) : null}
      <div className="flex-1 space-y-2 text-sm opacity-90">
        <p><strong>브랜드:</strong> {viewingItem.brand}</p>
        <p><strong>모델명:</strong> {viewingItem.model}</p>
        <p><strong>카테고리:</strong> {viewingItem.category}</p>
        <p><strong>구입일:</strong> {viewingItem.purchase_date || '-'}</p>
        <HeadfiPurchaseInfoLine viewingItem={viewingItem} sales={sales} />
      </div>
    </div>
  );
}

export function HeadfiInfoSection({
  viewingItem,
  matchedMatchingDevice,
  pairingComboLabel = null,
  matchedHeadphones,
  accessories,
  linkedGear,
  accessoryCacheReady,
  sales,
  variant = 'default',
}: HeadfiInfoSectionProps) {
  const cat = viewingItem.category;
  const isWired = cat === '헤드폰' || cat === '이어폰';
  const isWireless = cat === '무선 헤드폰' || cat === '무선 이어폰';
  const isSpeaker = cat === '스피커';
  const isDacAmp = isDacAmpOnlyCategory(cat);
  const isSource = cat === 'Source';
  const showDacAmpSpecView = isDacAmp || isSource;
  const isDap = cat === 'DAP';
  const isSourceOrEtc = isSource || cat === '기타';

  const renderMatchingLink = (withGain = false) => (
    <>
      {pairingComboLabel ? (
        <span>{pairingComboLabel}</span>
      ) : viewingItem.matching && viewingItem.matching !== ' ' ? (
        matchedMatchingDevice ? (
          <Link href={`/headfi?view=${matchedMatchingDevice.id}`} className="link-apple">
            {matchedMatchingDevice.brand} {matchedMatchingDevice.model}
          </Link>
        ) : (
          <span>{viewingItem.matching}</span>
        )
      ) : (
        '-'
      )}
      {withGain && viewingItem.gain ? ` / ${viewingItem.gain}` : ''}
    </>
  );

  const [specOpen, setSpecOpen] = useState(() => variant === 'tab' || showDacAmpSpecView || isDap);

  useEffect(() => {
    setSpecOpen(variant === 'tab' || showDacAmpSpecView || isDap);
  }, [viewingItem.id, cat, variant, showDacAmpSpecView, isDap]);

  return (
    <>
      {variant === 'default' ? (
        <h2 className="section-title text-xl mb-4 pr-12">
          {viewingItem.brand} {viewingItem.model}
        </h2>
      ) : null}
      {variant === 'default' ? (
        <div className="mb-2 flex flex-col gap-6 pb-6 sm:flex-row">
          {viewingItem.image_url ? (
            <img
              src={viewingItem.image_url}
              alt="기기 이미지"
              className="mx-auto h-32 w-32 flex-shrink-0 rounded-xl object-cover sm:mx-0"
              style={{ border: '1px solid var(--border)' }}
            />
          ) : null}
          <div className="flex-1 space-y-2 text-sm opacity-90">
            <p><strong>브랜드:</strong> {viewingItem.brand}</p>
            <p><strong>모델명:</strong> {viewingItem.model}</p>
            <p><strong>카테고리:</strong> {viewingItem.category}</p>
            <p><strong>구입일:</strong> {viewingItem.purchase_date || '-'}</p>
            <HeadfiPurchaseInfoLine viewingItem={viewingItem} sales={sales} />
          </div>
        </div>
      ) : null}

      <div className={`${variant === 'tab' ? '' : 'pt-4 mt-2 border-t'}`} style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          onClick={() => setSpecOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-2 text-left mb-3 rounded-lg -mx-1 px-1 py-1 hover:opacity-90 transition-opacity"
          aria-expanded={specOpen}
        >
          <strong className="text-sm flex items-center gap-1.5 font-semibold">
            <SlidersHorizontal className="size-4 opacity-80 shrink-0" aria-hidden />
            상세 스펙
          </strong>
          <span className="text-sm opacity-60 tabular-nums shrink-0">{specOpen ? '▴' : '▾'}</span>
        </button>
        {specOpen ? (
          <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm mb-4 opacity-90">
            {isWired ? (
              <>
                <p className="col-span-2">
                  <strong>타입:</strong> {viewingItem.type1 || '-'} / {viewingItem.type2 || '-'}
                </p>
                <div className="col-span-2 grid grid-cols-[3fr_7fr] gap-x-6">
                  <p className="min-w-0">
                    <strong>임피던스:</strong>{' '}
                    {viewingItem.impedance ? `${viewingItem.impedance} Ω` : '-'}
                  </p>
                  <p className="min-w-0">
                    <strong>감도:</strong>{' '}
                    {[
                      viewingItem.db1 != null ? `${String(viewingItem.db1)} dB/SPL V` : null,
                      viewingItem.db2 != null ? `${String(viewingItem.db2)} dB/mW` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || '-'}
                  </p>
                </div>
                <p className="col-span-2">
                  <strong>연결 단자:</strong> {viewingItem.connector?.trim() || '-'}
                </p>
                {cat === '헤드폰' ? (
                  <p className="col-span-2">
                    <strong>구동력:</strong> {viewingItem.volume || '-'} / {viewingItem.volume_type || '-'}
                  </p>
                ) : null}
                <p className="col-span-2">
                  <strong>매칭 (매칭 기기 / gain):</strong> {renderMatchingLink(true)}
                </p>
                <p>
                  <strong>유닛:</strong> {viewingItem.unit || '-'}
                </p>
              </>
            ) : null}
            {isWireless ? (
              <>
                <p className="col-span-2">
                  <strong>타입:</strong> {viewingItem.type1 || '-'} / {viewingItem.type2 || '-'}
                </p>
                <p className="col-span-2">
                  <strong>매칭:</strong> {renderMatchingLink()}
                </p>
                <p className="col-span-2">
                  <strong>유닛:</strong> {viewingItem.unit || '-'}
                </p>
              </>
            ) : null}
            {isSpeaker ? (
              <>
                <p>
                  <strong>타입1:</strong> {viewingItem.speaker_type1 || '-'}
                </p>
                <p>
                  <strong>타입2:</strong> {viewingItem.speaker_type2 || '-'}
                </p>
              </>
            ) : null}
            {showDacAmpSpecView ? (
              <>
                <p>
                  <strong>{HEADFI_DAC_AMP_LABELS.driveGrade}:</strong> {formatAmpTypeDisplay(viewingItem.amp_type)}
                </p>
                <p>
                  <strong>{HEADFI_DAC_AMP_LABELS.chipset}:</strong> {viewingItem.chipset?.trim() || '-'}
                </p>
                <HeadfiSpecDetailView
                  specDetail={viewingItem.spec_detail}
                  showTopology={showsTopologyForCategory(cat)}
                />
                <p className="col-span-2">
                  <strong>{HEADFI_DAC_AMP_LABELS.rk}:</strong> {formatRkDisplay(viewingItem.output_impedance)}
                </p>
                <div className="col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.vrms32}:</strong> {formatVrms(viewingItem.vrms_bal) || '-'}
                  </p>
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.vrms300}:</strong> {formatVrms(viewingItem.vrms_single) || '-'}
                  </p>
                </div>
              </>
            ) : null}
            {isDap ? (
              <>
                <p className="col-span-2">
                  <strong>{HEADFI_DAC_AMP_LABELS.driveGrade}:</strong> {formatAmpTypeDisplay(viewingItem.amp_type)}
                </p>
                <div className="col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.chipset}:</strong> {viewingItem.chipset?.trim() || '-'}
                  </p>
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.rk}:</strong> {formatRkDisplay(viewingItem.output_impedance)}
                  </p>
                </div>
                <HeadfiSpecDetailView specDetail={viewingItem.spec_detail} showTopology={false} />
                <div className="col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.vrms32}:</strong> {formatVrms(viewingItem.vrms_bal) || '-'}
                  </p>
                  <p>
                    <strong>{HEADFI_DAC_AMP_LABELS.vrms300}:</strong> {formatVrms(viewingItem.vrms_single) || '-'}
                  </p>
                </div>
              </>
            ) : null}
            <HeadfiLinkedAccessories
              headfiId={viewingItem.id}
              accessories={accessories}
              linkedGear={linkedGear}
              accessoryCacheReady={accessoryCacheReady}
            />
            {(isWired || isWireless || isSpeaker || showDacAmpSpecView || isDap || isSourceOrEtc) &&
            viewingItem.etc?.trim() ? (
              <p className="col-span-2"><strong>기타:</strong> {viewingItem.etc.trim()}</p>
            ) : null}
            {(isWired || isWireless || isSpeaker || showDacAmpSpecView || isDap || isSourceOrEtc) ? (
              viewingItem.memo ? (
                <div className="col-span-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                  <strong className="block mb-2">특징</strong>
                  <p
                    className="p-4 rounded-xl whitespace-pre-wrap leading-relaxed text-sm opacity-90"
                    style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
                  >
                    {viewingItem.memo}
                  </p>
                </div>
              ) : (
                <p className="col-span-2"><strong>특징:</strong> -</p>
              )
            ) : null}
          </div>
        ) : null}
      </div>

      {(isDacAmp || isDap) ? (
        <div className="pt-4 mt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <strong className="block mb-2 flex items-center">
            <Headphones className="size-4 opacity-80 shrink-0 mr-1.5" /> 매칭 모델
          </strong>
          {matchedHeadphones.length === 0 ? (
            <p className="text-sm opacity-70 py-2">이 기기를 매칭으로 선택한 헤드폰이 없습니다.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {matchedHeadphones.map((h) => (
                <Link
                  key={h.id}
                  href={`/headfi?view=${h.id}`}
                  className="flex items-center gap-3 rounded-xl p-3 transition-opacity hover:opacity-90"
                  style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
                >
                  {h.image_url ? (
                    <img
                      src={h.image_url}
                      alt=""
                      className="h-10 w-10 flex-shrink-0 rounded-lg object-cover"
                      style={{ border: '1px solid var(--border)' }}
                    />
                  ) : (
                    <div
                      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg"
                      style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
                    >
                      <Headphones className="size-4 opacity-40" strokeWidth={1.5} aria-hidden />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[11px] opacity-70">{h.devicesLabel}</p>
                    <p className="truncate text-sm font-semibold">{h.model}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
