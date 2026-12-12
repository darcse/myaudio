'use client';

import { HeadfiFormDacAmpSpecBlock } from './HeadfiFormDacAmpSpecBlock';
import type { HeadfiFormSectionProps } from './headfiFormTypes';

export function HeadfiFormDacAmpSection({ formData, setFormData }: HeadfiFormSectionProps) {
  return <HeadfiFormDacAmpSpecBlock formData={formData} setFormData={setFormData} />;
}
