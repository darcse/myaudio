'use client';

import {
  HEADFI_DAC_AMP_LABELS,
  HEADFI_SPEC_GAIN_TIER_OPTIONS,
  HEADFI_TOPOLOGY_OPTIONS,
  showsTopologyForCategory,
} from '../dacAmpSpec';
import type { HeadfiFormGainStage, HeadfiSpecGainTier, HeadfiSpecOutput } from '../types';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { INPUT_BASE_CLASS } from './headfiFormUtils';

function gainTierCount(tier: HeadfiSpecGainTier): number {
  if (tier === '2') return 2;
  if (tier === '3') return 3;
  if (tier === '4') return 4;
  return 0;
}

export function HeadfiFormSpecOutputTopologyRow({ formData, setFormData }: HeadfiFormSectionProps) {
  const showTopology = showsTopologyForCategory(formData.category);
  const hasSe = formData.spec_output.includes('SE');
  const hasBal = formData.spec_output.includes('BAL');

  const toggleOutput = (value: HeadfiSpecOutput, checked: boolean) => {
    setFormData((prev) => {
      const next = new Set(prev.spec_output);
      if (checked) next.add(value);
      else next.delete(value);
      const ordered: HeadfiSpecOutput[] = [];
      if (next.has('SE')) ordered.push('SE');
      if (next.has('BAL')) ordered.push('BAL');
      return { ...prev, spec_output: ordered };
    });
  };

  return (
    <div className={`col-span-2 grid grid-cols-1 gap-4 sm:gap-x-6 ${showTopology ? 'sm:grid-cols-2' : ''}`}>
      <div>
        <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.output}</label>
        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={hasSe}
              onChange={(e) => toggleOutput('SE', e.target.checked)}
            />
            SE
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={hasBal}
              onChange={(e) => toggleOutput('BAL', e.target.checked)}
            />
            BAL
          </label>
        </div>
      </div>
      {showTopology ? (
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.topology}</label>
          <select
            className={INPUT_BASE_CLASS}
            value={formData.spec_topology}
            onChange={(e) => setFormData((prev) => ({ ...prev, spec_topology: e.target.value }))}
          >
            <option value="">선택</option>
            {HEADFI_TOPOLOGY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );
}

export function HeadfiFormSpecOutputZField({ formData, setFormData }: HeadfiFormSectionProps) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.outputZ}</label>
      <div className="relative">
        <input
          type="number"
          step="any"
          className={`${INPUT_BASE_CLASS} pr-8`}
          value={formData.spec_output_z}
          onChange={(e) => setFormData((prev) => ({ ...prev, spec_output_z: e.target.value }))}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm opacity-60">Ω</span>
      </div>
    </div>
  );
}

export function HeadfiFormSpecGainFields({ formData, setFormData }: HeadfiFormSectionProps) {
  const visibleGainCount = gainTierCount(formData.spec_gain_tier);

  const updateGainStage = (index: number, patch: Partial<HeadfiFormGainStage>) => {
    setFormData((prev) => {
      const next = prev.spec_gain.map((row, i) => (i === index ? { ...row, ...patch } : row));
      return { ...prev, spec_gain: next };
    });
  };

  return (
    <div className="col-span-2">
      <label className="block text-sm font-semibold mb-1 opacity-90">{HEADFI_DAC_AMP_LABELS.gain}</label>
      <select
        className={`${INPUT_BASE_CLASS} max-w-xs`}
        value={formData.spec_gain_tier}
        onChange={(e) =>
          setFormData((prev) => ({
            ...prev,
            spec_gain_tier: e.target.value as HeadfiSpecGainTier,
          }))
        }
      >
        {HEADFI_SPEC_GAIN_TIER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {visibleGainCount > 0 ? (
        <div className="mt-3 space-y-3">
          {formData.spec_gain.slice(0, visibleGainCount).map((row, index) => (
            <div key={index} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-6">
              <div>
                <label className="block text-sm font-semibold mb-1 opacity-90">이름</label>
                <input
                  type="text"
                  className={INPUT_BASE_CLASS}
                  placeholder="예: iEMatch"
                  value={row.name}
                  onChange={(e) => updateGainStage(index, { name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1 opacity-90">dB</label>
                <input
                  type="number"
                  step="any"
                  className={INPUT_BASE_CLASS}
                  placeholder="예: -16"
                  value={row.db}
                  onChange={(e) => updateGainStage(index, { db: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
