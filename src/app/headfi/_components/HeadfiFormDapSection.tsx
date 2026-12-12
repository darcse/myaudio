'use client';

import { HeadfiFormDacAmpSpecBlock } from './HeadfiFormDacAmpSpecBlock';
import type { HeadfiFormSectionProps } from './headfiFormTypes';

export function HeadfiFormDapSection({ formData, setFormData }: HeadfiFormSectionProps) {
  return <HeadfiFormDacAmpSpecBlock formData={formData} setFormData={setFormData} />;
}
