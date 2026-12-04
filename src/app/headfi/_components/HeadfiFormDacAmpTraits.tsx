'use client';

import { useState } from 'react';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { HeadfiFormTraitInputs } from './HeadfiFormTraitInputs';

type HeadfiFormDacAmpTraitsProps = HeadfiFormSectionProps & {
  gearId: number | null;
};

export function HeadfiFormDacAmpTraits({ formData, setFormData, gearId }: HeadfiFormDacAmpTraitsProps) {
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftReason, setDraftReason] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);

  const brand = formData.brand?.trim() ?? '';
  const model = formData.model?.trim() ?? '';
  const canDraft = Boolean(brand && model);

  const handleDraft = async () => {
    if (!canDraft || draftLoading) return;
    setDraftLoading(true);
    setDraftError(null);
    setDraftReason(null);
    try {
      const body: Record<string, unknown> = {
        brand,
        model,
        category: formData.category,
        chipset: formData.chipset?.trim() || null,
        amp_type: formData.amp_type?.trim() || null,
      };
      if (gearId != null) body.headfiId = gearId;

      const res = await fetch('/api/headfi-trait-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        error?: string;
        trait_warmth?: number;
        trait_brightness?: number;
        trait_vocal_position?: number;
        trait_bass_decay?: number;
        reason?: string;
      };
      if (!res.ok) {
        setDraftError(data.error || '성향 초안을 만들지 못했습니다.');
        return;
      }
      setFormData((prev) => ({
        ...prev,
        trait_warmth: String(data.trait_warmth),
        trait_brightness: String(data.trait_brightness),
        trait_vocal_position: String(data.trait_vocal_position),
        trait_bass_decay: String(data.trait_bass_decay),
      }));
      setDraftReason(data.reason?.trim() || null);
    } catch {
      setDraftError('성향 초안 요청에 실패했습니다.');
    } finally {
      setDraftLoading(false);
    }
  };

  return (
    <div className="col-span-2 border-t pt-4 mt-2" style={{ borderColor: 'var(--border)' }}>
      <HeadfiFormTraitInputs
        formData={formData}
        setFormData={setFormData}
        showDraftButton
        draftLoading={draftLoading}
        draftReason={draftReason}
        draftError={draftError}
        onDraftClick={canDraft ? () => void handleDraft() : undefined}
      />
    </div>
  );
}
