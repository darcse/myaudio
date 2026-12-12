'use client';

import { calculateOutputSpecs, HEADFI_DAC_AMP_LABELS } from '../dacAmpSpec';
import { HeadfiFormVrmsField } from './HeadfiFormSharedFields';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { INPUT_BASE_CLASS } from './headfiFormUtils';

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function HeadfiFormOutputCalcRow({ formData, setFormData }: HeadfiFormSectionProps) {
  const applyIfComplete = (nextP32: string, nextPhigh: string, nextRhigh: string) => {
    const p32N = parsePositiveNumber(nextP32);
    const phighN = parsePositiveNumber(nextPhigh);
    const rhighN = parsePositiveNumber(nextRhigh);
    if (p32N === null || phighN === null || rhighN === null) return;

    const result = calculateOutputSpecs(p32N, phighN, rhighN);
    if (!result) return;

    setFormData((prev) => ({
      ...prev,
      output_impedance: result.rk,
      vrms_bal: result.vrms32,
      vrms_single: result.vrms300,
      amp_type: result.ampType,
    }));
  };

  return (
    <div className="col-span-2">
      <p className="mb-2 text-xs opacity-60">
        P32·Phigh·Rhigh는 저장됩니다. 세 값을 모두 입력하면 아래 Rk·Vrms·구동방식/등급이 자동으로 채워집니다.
      </p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 sm:gap-x-6">
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.p32}</label>
          <input
            type="number"
            step="any"
            className={INPUT_BASE_CLASS}
            value={formData.p32_mw}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, p32_mw: value }));
              applyIfComplete(value, formData.phigh_mw, formData.rhigh_ohm);
            }}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.phigh}</label>
          <input
            type="number"
            step="any"
            className={INPUT_BASE_CLASS}
            value={formData.phigh_mw}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, phigh_mw: value }));
              applyIfComplete(formData.p32_mw, value, formData.rhigh_ohm);
            }}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.rhigh}</label>
          <input
            type="number"
            step="any"
            className={INPUT_BASE_CLASS}
            value={formData.rhigh_ohm}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, rhigh_ohm: value }));
              applyIfComplete(formData.p32_mw, formData.phigh_mw, value);
            }}
          />
        </div>
        <HeadfiFormVrmsField label={HEADFI_DAC_AMP_LABELS.vrms32} field="vrms_bal" formData={formData} setFormData={setFormData} />
        <HeadfiFormVrmsField label={HEADFI_DAC_AMP_LABELS.vrms300} field="vrms_single" formData={formData} setFormData={setFormData} />
      </div>
    </div>
  );
}
