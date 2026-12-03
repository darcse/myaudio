'use client';

import { useState } from 'react';
import { calculateOutputSpecs } from '../dacAmpSpec';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { INPUT_BASE_CLASS } from './headfiFormUtils';

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function HeadfiFormOutputCalcRow({ setFormData }: HeadfiFormSectionProps) {
  const [p32, setP32] = useState('');
  const [phigh, setPhigh] = useState('');
  const [rhigh, setRhigh] = useState('');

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
      <label className="block text-sm font-semibold mb-1 opacity-90">출력 수치 계산</label>
      <p className="mb-2 text-xs opacity-60">입력하면 아래 Rk·Vrms·구동방식/등급이 채워집니다(저장되지 않음)</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">P32 (mW)</label>
          <input
            type="number"
            step="any"
            className={INPUT_BASE_CLASS}
            value={p32}
            onChange={(e) => {
              const value = e.target.value;
              setP32(value);
              applyIfComplete(value, phigh, rhigh);
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-x-6">
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">Phigh (mW)</label>
            <input
              type="number"
              step="any"
              className={INPUT_BASE_CLASS}
              value={phigh}
              onChange={(e) => {
                const value = e.target.value;
                setPhigh(value);
                applyIfComplete(p32, value, rhigh);
              }}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">Rhigh (Ω)</label>
            <input
              type="number"
              step="any"
              className={INPUT_BASE_CLASS}
              value={rhigh}
              onChange={(e) => {
                const value = e.target.value;
                setRhigh(value);
                applyIfComplete(p32, phigh, value);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
