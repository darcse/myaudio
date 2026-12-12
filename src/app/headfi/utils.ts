import { emptySpecGainStages, formFieldsFromSpecDetail, parseSpecDetail } from './dacAmpSpec';
import type { Headfi, HeadfiFormData } from './types';

export const HEADFI_CONNECTOR_OPTIONS = [
  '4.4mm 밸런스',
  '3.5mm',
  '6.35mm',
  'XLR4',
  '2.5mm 밸런스',
  'USB-C',
] as const;

export type HeadfiConnector = (typeof HEADFI_CONNECTOR_OPTIONS)[number];

export function normalizeHeadfiConnector(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return null;
  return (HEADFI_CONNECTOR_OPTIONS as readonly string[]).includes(trimmed) ? trimmed : null;
}

export function isUsbCMatchExcluded(item: Pick<Headfi, 'connector'>): boolean {
  return item.connector?.trim() === 'USB-C';
}

export function createEmptyHeadfiFormData(): HeadfiFormData {
  return {
    brand: '',
    model: '',
    category: '',
    type1: '',
    type2: '',
    impedance: '',
    connector: '',
    db1: '',
    db2: '',
    volume: '',
    volume_type: '',
    purchase_date: '',
    price: '',
    status1: '',
    status2: '',
    unit: '',
    etc: '',
    speaker_type1: '',
    speaker_type2: '',
    dap_spec: '',
    dap_output: '',
    matching: '',
    pairing_combo_id: '',
    gain: '',
    bass_quantity: '',
    bass_depth: '',
    midrange_body: '',
    treble_smoothness: '',
    treble_airiness: '',
    resolution: '',
    separation: '',
    soundstage: '',
    imaging: '',
    bass_control: '',
    dynamic_range: '',
    musicality: '',
    listening_comfort: '',
    trait_warmth: '',
    trait_brightness: '',
    trait_vocal_position: '',
    trait_bass_decay: '',
    memo: '',
    image_url: '',
    fr_graph_url: '',
    amp_type: '',
    output_impedance: '',
    chipset: '',
    vrms_bal: '',
    vrms_single: '',
    p32_mw: '',
    phigh_mw: '',
    rhigh_ohm: '',
    spec_output: [],
    spec_topology: '',
    spec_output_z: '',
    spec_gain_tier: 'none',
    spec_gain: emptySpecGainStages(),
  };
}

export const emptyHeadfiFormData: HeadfiFormData = createEmptyHeadfiFormData();

function numberToFormString(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : String(value);
}

export function headfiToFormData(item: Headfi): HeadfiFormData {
  const itemWithoutTone: Record<string, unknown> = { ...item };
  delete itemWithoutTone.temp;
  delete itemWithoutTone.bright;
  delete itemWithoutTone.spec_detail;
  delete itemWithoutTone.p32_mw;
  delete itemWithoutTone.phigh_mw;
  delete itemWithoutTone.rhigh_ohm;
  delete itemWithoutTone.spec_output;
  delete itemWithoutTone.spec_topology;
  delete itemWithoutTone.spec_output_z;
  delete itemWithoutTone.spec_gain_tier;
  delete itemWithoutTone.spec_gain;

  const normalizedEntries = Object.entries(itemWithoutTone).map(([key, value]) => {
    if (value === null || value === undefined) return [key, ''];
    if (typeof value === 'number') return [key, String(value)];
    return [key, value];
  });

  const detail = parseSpecDetail(item.spec_detail);
  const specFields = formFieldsFromSpecDetail(detail);

  return {
    ...createEmptyHeadfiFormData(),
    ...Object.fromEntries(normalizedEntries),
    p32_mw: numberToFormString(item.p32_mw),
    phigh_mw: numberToFormString(item.phigh_mw),
    rhigh_ohm: numberToFormString(item.rhigh_ohm),
    ...specFields,
  };
}
