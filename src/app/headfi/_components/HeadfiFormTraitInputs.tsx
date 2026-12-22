'use client';

import type { CSSProperties } from 'react';
import { LISTENING_TRAIT_DISPLAY, LISTENING_TRAIT_STEPS } from '../listeningEvaluation';
import type { HeadfiFormData } from '../types';
import { SELECTED_BUTTON_STYLE } from '@/lib/toggleStyles';

function traitButtonStyle(active: boolean): CSSProperties {
  if (active) return SELECTED_BUTTON_STYLE;
  return {
    background: 'var(--badge-bg)',
    color: 'var(--foreground)',
    border: '1px solid var(--border)',
  };
}

type HeadfiFormTraitInputsProps = {
  formData: HeadfiFormData;
  setFormData: (data: HeadfiFormData) => void;
  draftReason?: string | null;
  draftError?: string | null;
  draftLoading?: boolean;
  onDraftClick?: () => void;
  showDraftButton?: boolean;
};

export function HeadfiFormTraitInputs({
  formData,
  setFormData,
  draftReason,
  draftError,
  draftLoading = false,
  onDraftClick,
  showDraftButton = false,
}: HeadfiFormTraitInputsProps) {
  const setField = (key: keyof HeadfiFormData, value: string) => {
    setFormData({ ...formData, [key]: value });
  };

  return (
    <div className="col-span-2">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold opacity-90">성향 (선택, 중앙=중립)</h3>
        {showDraftButton ? (
          <button
            type="button"
            className="btn-apple px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onDraftClick}
            disabled={draftLoading || !onDraftClick}
            aria-busy={draftLoading}
          >
            {draftLoading ? '초안 작성 중…' : 'AI 초안'}
          </button>
        ) : null}
      </div>
      <p className="mb-3 text-xs opacity-60">
        미선택은 — 입니다. 같은 칸을 다시 누르면 해제됩니다. 0(중립)과 미입력은 다릅니다.
      </p>
      <div className="space-y-3">
        {LISTENING_TRAIT_DISPLAY.map((row) => {
          const current = String(formData[row.key] ?? '').trim();
          return (
            <div key={row.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-2">
              <span className="text-right text-xs opacity-70">{row.left}</span>
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center gap-1">
                  {LISTENING_TRAIT_STEPS.map((step) => {
                    const selected = current === String(step);
                    return (
                      <button
                        key={step}
                        type="button"
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors"
                        style={traitButtonStyle(selected)}
                        aria-pressed={selected}
                        aria-label={`${row.en} ${step}`}
                        onClick={() => setField(row.key, selected ? '' : String(step))}
                      >
                        {step > 0 ? `+${step}` : String(step)}
                      </button>
                    );
                  })}
                </div>
                {current === '' ? <span className="text-[10px] leading-none opacity-50">—</span> : null}
              </div>
              <span className="text-xs opacity-70">{row.right}</span>
            </div>
          );
        })}
      </div>
      {draftError ? (
        <p className="mt-2 text-xs" style={{ color: 'var(--danger)' }}>
          {draftError}
        </p>
      ) : null}
      {draftReason ? <p className="mt-2 text-[11px] leading-relaxed opacity-60">{draftReason}</p> : null}
    </div>
  );
}
