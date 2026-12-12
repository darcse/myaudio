'use client';

import {
  HeadfiFormAmpTypeSelect,
  HeadfiFormDacPurchaseRow,
  HeadfiFormMemoField,
  HeadfiFormTextInput,
} from './HeadfiFormSharedFields';
import { HeadfiFormOutputCalcRow } from './HeadfiFormOutputCalcRow';
import {
  HeadfiFormSpecGainFields,
  HeadfiFormSpecOutputTopologyRow,
  HeadfiFormSpecOutputZField,
} from './HeadfiFormSpecDetailFields';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { HEADFI_DAC_AMP_LABELS } from '../dacAmpSpec';
import { INPUT_BASE_CLASS } from './headfiFormUtils';

export function HeadfiFormDacAmpSpecBlock({ formData, setFormData }: HeadfiFormSectionProps) {
  return (
    <>
      <div>
        <label className="block text-sm font-semibold mb-1 opacity-90">Chipset</label>
        <input
          type="text"
          className={INPUT_BASE_CLASS}
          value={formData.chipset}
          onChange={(e) => setFormData({ ...formData, chipset: e.target.value })}
        />
      </div>
      <HeadfiFormAmpTypeSelect formData={formData} setFormData={setFormData} />
      <HeadfiFormSpecOutputTopologyRow formData={formData} setFormData={setFormData} />
      <HeadfiFormOutputCalcRow formData={formData} setFormData={setFormData} />
      <div className="col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">
        <HeadfiFormTextInput
          label={HEADFI_DAC_AMP_LABELS.rk}
          field="output_impedance"
          type="number"
          formData={formData}
          setFormData={setFormData}
        />
        <HeadfiFormSpecOutputZField formData={formData} setFormData={setFormData} />
      </div>
      <HeadfiFormSpecGainFields formData={formData} setFormData={setFormData} />
      <div className="col-span-2 border-t pt-4 mt-2" style={{ borderColor: 'var(--border)' }}>
        <HeadfiFormDacPurchaseRow formData={formData} setFormData={setFormData} />
      </div>
      <div className="col-span-2">
        <HeadfiFormTextInput label="기타" field="etc" formData={formData} setFormData={setFormData} />
      </div>
      <HeadfiFormMemoField formData={formData} setFormData={setFormData} />
    </>
  );
}
