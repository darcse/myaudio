import type { ReviewOrigin } from '@/lib/headfiReviewSources';

/** FR 그래프 Gemini Vision 해석 (JSON으로 직렬화해 DB 저장) */
export type HeadfiFrInterpretation = {
  bass: string;
  mid: string;
  treble: string;
  summary: string;
};

export type HeadfiSpecOutput = 'SE' | 'BAL';

export type HeadfiSpecGainStage = {
  name: string;
  db: number | null;
};

export type HeadfiSpecDetail = {
  output?: HeadfiSpecOutput[];
  topology?: string;
  output_z?: number;
  gain?: HeadfiSpecGainStage[];
};

export type HeadfiSpecGainTier = 'none' | '2' | '3' | '4';

export type HeadfiFormGainStage = {
  name: string;
  db: string;
};

/** DB/라이브러리 헤드파이 기기 (Supabase headfi 테이블) */
export interface Headfi {
  id: number;
  brand: string;
  model: string;
  category: string;
  type1: string | null;
  type2: string | null;
  impedance: number | null;
  connector?: string | null;
  db1: number | null;
  db2: number | null;
  volume: string | null;
  volume_type: string | null;
  purchase_date: string | null;
  price: number;
  status1: string | null;
  status2: string | null;
  cable: string | null;
  cable_price: number | null;
  eartip?: string | null;
  eartip_price?: number | null;
  accessory?: string | null;
  accessory_price?: number | null;
  unit: string | null;
  etc: string | null;
  speaker_type1?: string | null;
  speaker_type2?: string | null;
  dap_spec?: string | null;
  dap_output?: string | null;
  matching: string | null;
  pairing_combo_id?: string | null;
  gain: string | null;
  temp: string | null;
  bright: string | null;
  bass_quantity?: number | null;
  bass_depth?: number | null;
  bass_speed?: number | null;
  dynamics_slam?: number | null;
  midrange_body?: number | null;
  tone_warmth?: number | null;
  vocal_position?: number | null;
  midrange_clarity?: number | null;
  treble_brightness?: number | null;
  treble_smoothness?: number | null;
  treble_airiness?: number | null;
  resolution?: number | null;
  separation?: number | null;
  soundstage?: number | null;
  imaging?: number | null;
  timbre?: number | null;
  bass_control?: number | null;
  dynamic_range?: number | null;
  musicality?: number | null;
  listening_comfort?: number | null;
  trait_warmth?: number | null;
  trait_brightness?: number | null;
  trait_vocal_position?: number | null;
  trait_bass_decay?: number | null;
  ai_sound_analysis?: string | null;
  ai_review_summary?: string | null;
  ai_review_sources?: { title: string; url: string }[] | null;
  ai_review_fetched_at?: string | null;
  ai_review_origin?: ReviewOrigin | null;
  ai_recommended_album_ids?: number[] | null;
  ai_recommended_album_reason?: string | null;
  ai_recommended_genres?: string[] | null;
  ai_recommended_at?: string | null;
  position_x?: number | null;
  position_y?: number | null;
  position_label?: string | null;
  /** 유선 헤드폰/이어폰 커뮤니티 기반 추천 장르(서술형, 최대 4개) */
  recommended_genres?: string[] | null;
  memo: string | null;
  image_url: string | null;
  /** 주파수 응답 그래프 이미지 URL (GEAR-007) */
  fr_graph_url?: string | null;
  /** FR 그래프 Gemini Vision 해석 JSON 문자열 (GEAR-008) */
  fr_interpretation?: string | null;
  /** DAC/AMP 전용 (GEAR-012) */
  amp_type?: string | null;
  /** Rk(Ω), DB 컬럼명 output_impedance */
  output_impedance?: number | null;
  chipset?: string | null;
  vrms_bal?: number | null;
  vrms_single?: number | null;
  /** 출력 계산 입력값 (GEAR-064) */
  p32_mw?: number | null;
  phigh_mw?: number | null;
  rhigh_ohm?: number | null;
  /** 출력·토폴로지·출력 임피던스·게인 (GEAR-064) */
  spec_detail?: HeadfiSpecDetail | null;
  created_at?: string;
  [key: string]: unknown;
}

export type HeadfiAccessoryStatus = 'owned' | 'released' | 'transferred';

export interface HeadfiAccessory {
  id: string;
  category: string;
  name: string;
  price: number | null;
  purchase_date: string | null;
  status?: HeadfiAccessoryStatus | null;
  created_at?: string | null;
}

export interface HeadfiAccessoryLinkedGear {
  accessory_id: string;
  headfi_id: number;
  brand: string;
  model: string;
  status2: string | null;
}

export interface HeadfiAccessoryFormData {
  category: string;
  name: string;
  price: string;
  purchase_date: string;
  status: HeadfiAccessoryStatus;
}

export interface HeadfiSale {
  id: number;
  category: string;
  headfi_gear_id: number | null;
  accessory_id: string | null;
  price: number | null;
  sale_date: string | null;
  created_at?: string | null;
}

export interface HeadfiSaleFormData {
  category: string;
  item_id: string;
  price: string;
  sale_date: string;
}

export interface HeadfiDeviceSetting {
  id: number;
  headfi_id: number;
  dac_amp_id: number;
  setting_text: string;
  created_at?: string | null;
}

export interface HeadfiDeviceSettingFormData {
  headfi_id: number;
  dac_amp_id: string;
  setting_text: string;
}

export interface HeadfiCombo {
  id: string;
  source_id?: number | null;
  select1_id: number | null;
  select2_id: number | null;
  source_media?: string | null;
  source_link?: string | null;
  device_link?: string | null;
  is_matching?: boolean;
  is_matching_earphone?: boolean;
  created_at?: string | null;
  deleted_at?: string | null;
}

export interface HeadfiComboFormData {
  source_id: string;
  select1_id: string;
  select2_id: string;
  source_media: string;
  source_link: string;
  device_link: string;
}

export interface HeadfiComboLinksFormData {
  source_media: string;
  source_link: string;
  device_link: string;
}

/** 폼에서 액션으로 넘기는 데이터 (모든 필드 문자열) */
export interface HeadfiFormData {
  brand: string;
  model: string;
  category: string;
  type1: string;
  type2: string;
  impedance: string;
  connector: string;
  db1: string;
  db2: string;
  volume: string;
  volume_type: string;
  purchase_date: string;
  price: string;
  status1: string;
  status2: string;
  unit: string;
  etc: string;
  speaker_type1: string;
  speaker_type2: string;
  dap_spec: string;
  dap_output: string;
  matching: string;
  pairing_combo_id: string;
  gain: string;
  bass_quantity: string;
  bass_depth: string;
  midrange_body: string;
  treble_smoothness: string;
  treble_airiness: string;
  resolution: string;
  separation: string;
  soundstage: string;
  imaging: string;
  bass_control: string;
  dynamic_range: string;
  musicality: string;
  listening_comfort: string;
  trait_warmth: string;
  trait_brightness: string;
  trait_vocal_position: string;
  trait_bass_decay: string;
  memo: string;
  image_url: string;
  /** FR 그래프: Storage 공개 URL 또는 외부 이미지 URL (유선 헤드폰·이어폰만 폼에서 편집) */
  fr_graph_url: string;
  /** DAC/AMP 전용 (GEAR-012) */
  amp_type: string;
  output_impedance: string;
  chipset: string;
  vrms_bal: string;
  vrms_single: string;
  /** 출력 계산 입력값 (GEAR-064) — 저장됨 */
  p32_mw: string;
  phigh_mw: string;
  rhigh_ohm: string;
  /** spec_detail 폼 필드 (GEAR-064) */
  spec_output: HeadfiSpecOutput[];
  spec_topology: string;
  spec_output_z: string;
  spec_gain_tier: HeadfiSpecGainTier;
  spec_gain: HeadfiFormGainStage[];
}

/** 폼에 넘길 선택 기기 (DB 기기 수정 | 수동 등록) */
export type SelectedHeadfi = Headfi | { isManual: true };
