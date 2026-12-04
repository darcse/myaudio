'use server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { hasHeadfiMatchAffectingChange } from '@/lib/headfiMatchCacheInvalidation';
import { toSupabaseErrorMessage } from '@/lib/supabase-error';
import type {
  HeadfiAccessoryFormData,
  HeadfiAccessoryLink,
  HeadfiAccessoryLinkedGear,
  HeadfiComboFormData,
  HeadfiComboLinksFormData,
  HeadfiDeviceSettingFormData,
  HeadfiFormData,
  HeadfiSaleFormData,
} from './types';
import {
  COMBO_DEVICE_LINK_OPTIONS,
  COMBO_SOURCE_LINK_OPTIONS,
  COMBO_SOURCE_MEDIA_OPTIONS,
  normalizeComboOptionValue,
} from './headfiComboUtils';
import { normalizeHeadfiAccessoryStatus } from './headfiStatus';
import { traitColumnsFromForm, wiredListeningScoreColumns } from './listeningEvaluation';
import { normalizeHeadfiConnector } from './utils';
import { HEADFI_SALE_ACCESSORY_CATEGORY, isHeadfiSaleAccessoryCategory } from '@/lib/headfiMatchScore';

function optionalFiniteNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = parseFloat(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

function parseIntOrNull(raw: string | undefined): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = parseInt(String(raw).trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function parseFloatOrNull(raw: string | undefined): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = parseFloat(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

function emptySoundScores() {
  return {
    bass_quantity: null as number | null,
    bass_depth: null as number | null,
    midrange_body: null as number | null,
    treble_smoothness: null as number | null,
    treble_airiness: null as number | null,
    resolution: null as number | null,
    separation: null as number | null,
    soundstage: null as number | null,
    imaging: null as number | null,
    bass_control: null as number | null,
    dynamic_range: null as number | null,
    musicality: null as number | null,
    listening_comfort: null as number | null,
    trait_warmth: null as number | null,
    trait_brightness: null as number | null,
    trait_vocal_position: null as number | null,
    trait_bass_decay: null as number | null,
  };
}

function emptyDacColumns() {
  return {
    amp_type: '',
    output_impedance: null as number | null,
    chipset: '',
    vrms_bal: null as number | null,
    vrms_single: null as number | null,
  };
}

function emptyWiredFields() {
  return {
    type1: '',
    type2: '',
    impedance: null as number | null,
    connector: null as string | null,
    db1: null as number | null,
    db2: null as number | null,
    volume: '',
    volume_type: '',
    unit: '',
    matching: '',
    pairing_combo_id: null as string | null,
    gain: null as string | null,
    fr_graph_url: '',
    speaker_type1: '',
    speaker_type2: '',
    dap_spec: '',
    dap_output: '',
    ...emptySoundScores(),
    ...emptyDacColumns(),
  };
}

const LEGACY_ACCESSORY_COLUMNS = [
  'cable',
  'cable_price',
  'eartip',
  'eartip_price',
  'accessory',
  'accessory_price',
] as const;

function omitLegacyAccessoryColumns(row: Record<string, unknown>): Record<string, unknown> {
  const next = { ...row };
  for (const key of LEGACY_ACCESSORY_COLUMNS) {
    delete next[key];
  }
  return next;
}

function normalizePersistedImageUrl(url: string | undefined): string {
  const trimmed = url?.trim() ?? '';
  if (trimmed.startsWith('data:')) {
    throw new Error('이미지 파일 업로드가 완료되지 않았습니다. 파일을 다시 선택해 주세요.');
  }
  return trimmed;
}

function mapHeadfiData(data: HeadfiFormData) {
  const fr = data.fr_graph_url?.trim() || null;
  const base = {
    brand: data.brand,
    model: data.model,
    category: data.category,
    purchase_date: data.purchase_date || null,
    price: parseInt(data.price, 10) || 0,
    status1: data.status1,
    status2: data.status2,
    etc: data.etc?.trim() ?? '',
    memo: data.memo,
    image_url: normalizePersistedImageUrl(data.image_url),
  };

  if (data.category === 'DAC' || data.category === 'AMP' || data.category === 'DAC/AMP') {
    return {
      ...base,
      ...emptyWiredFields(),
      etc: data.etc?.trim() ?? '',
      amp_type: data.amp_type?.trim() ?? '',
      output_impedance: optionalFiniteNumber(data.output_impedance),
      chipset: data.chipset?.trim() ?? '',
      vrms_bal: optionalFiniteNumber(data.vrms_bal),
      vrms_single: optionalFiniteNumber(data.vrms_single),
      ...traitColumnsFromForm(data),
    };
  }

  if (data.category === 'DAP') {
    return {
      ...base,
      ...emptyWiredFields(),
      chipset: data.chipset?.trim() ?? '',
      amp_type: data.amp_type?.trim() ?? '',
      output_impedance: optionalFiniteNumber(data.output_impedance),
      vrms_bal: optionalFiniteNumber(data.vrms_bal),
      vrms_single: optionalFiniteNumber(data.vrms_single),
      dap_spec: data.dap_spec?.trim() ?? '',
      dap_output: data.dap_output?.trim() ?? '',
      ...traitColumnsFromForm(data),
    };
  }

  if (data.category === '스피커') {
    return {
      ...base,
      ...emptyWiredFields(),
      speaker_type1: data.speaker_type1?.trim() ?? '',
      speaker_type2: data.speaker_type2?.trim() ?? '',
    };
  }

  if (data.category === '무선 헤드폰' || data.category === '무선 이어폰') {
    return {
      ...base,
      ...emptyWiredFields(),
      type1: data.type1,
      type2: data.type2,
      unit: data.unit?.trim() ?? '',
      matching: data.matching,
    };
  }

  if (data.category === 'Source') {
    return {
      ...base,
      ...emptyWiredFields(),
      amp_type: data.amp_type?.trim() ?? '',
      output_impedance: optionalFiniteNumber(data.output_impedance),
      chipset: data.chipset?.trim() ?? '',
      vrms_bal: optionalFiniteNumber(data.vrms_bal),
      vrms_single: optionalFiniteNumber(data.vrms_single),
      ...traitColumnsFromForm(data),
    };
  }

  if (data.category === '기타') {
    return {
      ...base,
      ...emptyWiredFields(),
    };
  }

  if (data.category === '헤드폰') {
    return {
      ...base,
      type1: data.type1,
      type2: data.type2,
      impedance: parseIntOrNull(data.impedance),
      connector: normalizeHeadfiConnector(data.connector),
      db1: parseFloatOrNull(data.db1),
      db2: parseFloatOrNull(data.db2),
      volume: data.volume,
      volume_type: data.volume_type,
      unit: data.unit?.trim() ?? '',
      matching: data.matching,
      pairing_combo_id: data.pairing_combo_id?.trim() || null,
      gain: data.gain ?? null,
      ...wiredListeningScoreColumns(data),
      fr_graph_url: fr,
      speaker_type1: '',
      speaker_type2: '',
      dap_spec: '',
      dap_output: '',
      ...emptyDacColumns(),
    };
  }

  if (data.category === '이어폰') {
    return {
      ...base,
      type1: data.type1,
      type2: data.type2,
      impedance: parseIntOrNull(data.impedance),
      connector: normalizeHeadfiConnector(data.connector),
      db1: parseFloatOrNull(data.db1),
      db2: parseFloatOrNull(data.db2),
      volume: '',
      volume_type: '',
      unit: data.unit?.trim() ?? '',
      matching: data.matching,
      pairing_combo_id: data.pairing_combo_id?.trim() || null,
      gain: data.gain ?? null,
      ...wiredListeningScoreColumns(data),
      fr_graph_url: fr,
      speaker_type1: '',
      speaker_type2: '',
      dap_spec: '',
      dap_output: '',
      ...emptyDacColumns(),
    };
  }

  return {
    ...base,
    ...emptyWiredFields(),
  };
}

export async function saveHeadfiToDB(data: HeadfiFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi')
    .insert([omitLegacyAccessoryColumns(mapHeadfiData(data) as Record<string, unknown>)])
    .select('id')
    .single();

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiInDB(id: number, data: HeadfiFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase.from('headfi').select('*').eq('id', id).single();
  if (fetchError || !existing) {
    throw new Error(fetchError ? toSupabaseErrorMessage(fetchError) : 'Headfi not found');
  }
  const mapped = omitLegacyAccessoryColumns(mapHeadfiData(data) as Record<string, unknown>);
  const row: Record<string, unknown> = { ...mapped };
  const mappedFr = mapped.fr_graph_url;
  const newFr =
    mappedFr != null && String(mappedFr).trim() !== '' ? String(mappedFr).trim() : null;
  const oldFr = existing.fr_graph_url?.trim() || null;
  if (newFr !== oldFr) {
    row.fr_interpretation = null;
  }
  const nextRow = { ...existing, ...row };
  const shouldClearMatchCache = hasHeadfiMatchAffectingChange(existing, nextRow);
  const { data: result, error } = await supabase.from('headfi').update(row).eq('id', id);

  if (error) throw new Error(toSupabaseErrorMessage(error));

  if (shouldClearMatchCache) {
    const { data: combos } = await supabase
      .from('headfi_combos')
      .select('id')
      .or(`select1_id.eq.${id},select2_id.eq.${id},source_id.eq.${id}`);
    const comboIds = (combos ?? []).map((row) => row.id as string);
    if (comboIds.length > 0) {
      const { error: comboCacheError } = await supabase
        .from('headfi_match_cache')
        .delete()
        .in('combo_id', comboIds);
      if (comboCacheError) throw new Error(toSupabaseErrorMessage(comboCacheError));
    }
    const { error: cacheError } = await supabase
      .from('headfi_match_cache')
      .delete()
      .eq('target_gear_id', id);
    if (cacheError) throw new Error(toSupabaseErrorMessage(cacheError));
  }

  return result;
}

const FR_GRAPH_IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
const DEVICE_IMAGE_EXT = FR_GRAPH_IMAGE_EXT;
const MAX_HEADFI_IMAGE_BYTES = 5 * 1024 * 1024;

function assertHeadfiImageFile(file: File, label: string): string {
  if (file.size > MAX_HEADFI_IMAGE_BYTES) {
    throw new Error(`${label}은(는) 5MB 이하만 업로드할 수 있습니다.`);
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!DEVICE_IMAGE_EXT.has(ext)) {
    throw new Error(`${label}은(는) png, jpg, jpeg, webp, gif만 업로드할 수 있습니다.`);
  }
  return ext;
}

export async function uploadHeadfiFrGraphImage(file: File) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const ext = assertHeadfiImageFile(file, 'FR 그래프');
  const supabase = await createClient();
  const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { data, error } = await supabase.storage.from('headfi-fr').upload(path, file, {
    contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
    upsert: false,
  });
  if (error) throw new Error(toSupabaseErrorMessage(error));
  const { data: pub } = supabase.storage.from('headfi-fr').getPublicUrl(data.path);
  return pub.publicUrl;
}

const HEADFI_DEVICE_IMAGE_BUCKET = 'lyrics-covers';

export async function uploadHeadfiDeviceImage(file: File) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const ext = assertHeadfiImageFile(file, '기기 이미지');
  const supabase = await createClient();
  const path = `${user.id}/headfi-device/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { data, error } = await supabase.storage.from(HEADFI_DEVICE_IMAGE_BUCKET).upload(path, file, {
    contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
    upsert: false,
  });
  if (error) throw new Error(toSupabaseErrorMessage(error));
  const { data: pub } = supabase.storage.from(HEADFI_DEVICE_IMAGE_BUCKET).getPublicUrl(data.path);
  return pub.publicUrl;
}

export async function deleteHeadfiFromDB(id: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { error } = await supabase.from('headfi').delete().eq('id', id);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return true;
}

function mapHeadfiAccessoryData(data: HeadfiAccessoryFormData) {
  const category = data.category.trim();
  const name = data.name.trim();
  if (!category) throw new Error('카테고리를 선택해 주세요.');
  if (!name) throw new Error('액세서리 이름을 입력해 주세요.');
  const status = normalizeHeadfiAccessoryStatus(data.status);
  return {
    category,
    name,
    price: parseIntOrNull(data.price) ?? 0,
    purchase_date: data.purchase_date.trim() || null,
    status,
  };
}

export async function listHeadfiAccessoryLinks(): Promise<HeadfiAccessoryLink[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('headfi_accessory_links')
    .select('id,headfi_id,accessory_id')
    .eq('user_id', user.id);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return (data ?? []) as HeadfiAccessoryLink[];
}

export async function listHeadfiAccessoryLinkedGear(): Promise<HeadfiAccessoryLinkedGear[]> {
  const links = await listHeadfiAccessoryLinks();
  if (links.length === 0) return [];
  const headfiIds = [...new Set(links.map((link) => link.headfi_id))];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('headfi')
    .select('id,brand,model,status2')
    .in('id', headfiIds);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  const gearById = new Map(
    ((data ?? []) as { id: number; brand: string | null; model: string | null; status2: string | null }[]).map(
      (row) => [row.id, row],
    ),
  );
  return links.flatMap((link) => {
    const gear = gearById.get(link.headfi_id);
    if (!gear) return [];
    return [
      {
        accessory_id: link.accessory_id,
        headfi_id: gear.id,
        brand: gear.brand ?? '',
        model: gear.model ?? '',
        status2: gear.status2,
      },
    ];
  });
}

export async function syncHeadfiAccessoryLinks(headfiId: number, accessoryIds: string[]): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const desired = [...new Set(accessoryIds.map((id) => id.trim()).filter(Boolean))];
  const { data: existing, error: existingError } = await supabase
    .from('headfi_accessory_links')
    .select('id,accessory_id')
    .eq('headfi_id', headfiId)
    .eq('user_id', user.id);
  if (existingError) throw new Error(toSupabaseErrorMessage(existingError));
  const current = existing ?? [];
  const currentIds = new Set(current.map((row) => row.accessory_id));
  const desiredSet = new Set(desired);
  const toDelete = current.filter((row) => !desiredSet.has(row.accessory_id)).map((row) => row.id);
  const toInsert = desired.filter((id) => !currentIds.has(id));
  if (toDelete.length > 0) {
    const { error } = await supabase
      .from('headfi_accessory_links')
      .delete()
      .eq('headfi_id', headfiId)
      .eq('user_id', user.id)
      .in('id', toDelete);
    if (error) throw new Error(toSupabaseErrorMessage(error));
  }
  if (toInsert.length > 0) {
    const { error } = await supabase.from('headfi_accessory_links').insert(
      toInsert.map((accessory_id) => ({
        headfi_id: headfiId,
        accessory_id,
        user_id: user.id,
      })),
    );
    if (error) throw new Error(toSupabaseErrorMessage(error));
  }
}

export async function saveHeadfiAccessoryToDB(data: HeadfiAccessoryFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_accessories')
    .insert([mapHeadfiAccessoryData(data)])
    .select('id')
    .single();

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiAccessoryInDB(id: string, data: HeadfiAccessoryFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_accessories')
    .update(mapHeadfiAccessoryData(data))
    .eq('id', id);

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function deleteHeadfiAccessoryFromDB(id: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { error } = await supabase.from('headfi_accessories').delete().eq('id', id);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return true;
}

function mapHeadfiSaleData(data: HeadfiSaleFormData) {
  const category = data.category.trim();
  const itemId = data.item_id.trim();
  const price = parseIntOrNull(data.price);
  const saleDate = data.sale_date.trim();
  if (!category) throw new Error('카테고리를 선택해 주세요.');
  if (!itemId) throw new Error('기기를 선택해 주세요.');
  if (price == null || price <= 0) throw new Error('가격을 입력해 주세요.');
  if (!saleDate) throw new Error('판매일을 입력해 주세요.');

  if (isHeadfiSaleAccessoryCategory(category)) {
    return {
      category: HEADFI_SALE_ACCESSORY_CATEGORY,
      headfi_gear_id: null,
      accessory_id: itemId,
      price,
      sale_date: saleDate,
    };
  }

  const headfiGearId = parseIntOrNull(itemId);
  if (headfiGearId == null) throw new Error('기기를 선택해 주세요.');
  return {
    category,
    headfi_gear_id: headfiGearId,
    accessory_id: null,
    price,
    sale_date: saleDate,
  };
}

export async function saveHeadfiSaleToDB(data: HeadfiSaleFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_sales')
    .insert([{ ...mapHeadfiSaleData(data), user_id: user.id }])
    .select('id')
    .single();

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiSaleInDB(id: number, data: HeadfiSaleFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_sales')
    .update(mapHeadfiSaleData(data))
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function deleteHeadfiSaleFromDB(id: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { error } = await supabase.from('headfi_sales').delete().eq('id', id).eq('user_id', user.id);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return true;
}

function mapHeadfiDeviceSettingData(data: HeadfiDeviceSettingFormData) {
  const dacAmpId = parseIntOrNull(data.dac_amp_id);
  if (dacAmpId == null) throw new Error('DAC/AMP/DAP를 선택해 주세요.');
  if (!Number.isFinite(data.headfi_id)) throw new Error('기기 정보가 올바르지 않습니다.');
  return {
    headfi_id: data.headfi_id,
    dac_amp_id: dacAmpId,
    setting_text: data.setting_text.trim(),
  };
}

export async function saveHeadfiDeviceSettingToDB(data: HeadfiDeviceSettingFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_device_settings')
    .insert([mapHeadfiDeviceSettingData(data)])
    .select('id, headfi_id, dac_amp_id, setting_text, created_at')
    .single();

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiDeviceSettingInDB(id: number, data: HeadfiDeviceSettingFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_device_settings')
    .update(mapHeadfiDeviceSettingData(data))
    .eq('id', id)
    .select('id, headfi_id, dac_amp_id, setting_text, created_at')
    .single();

  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function deleteHeadfiDeviceSettingFromDB(id: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { error } = await supabase.from('headfi_device_settings').delete().eq('id', id);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return true;
}

function mapHeadfiComboData(data: HeadfiComboFormData) {
  const select1Id = parseIntOrNull(data.select1_id);
  const select2Raw = data.select2_id.trim();
  const select2Id = select2Raw ? parseIntOrNull(select2Raw) : null;
  if (select2Raw && select2Id == null) throw new Error('기기 2 선택값이 올바르지 않습니다.');
  if (select1Id == null && select2Id != null) throw new Error('기기 2는 기기 1을 선택한 뒤 고를 수 있습니다.');
  if (select2Id != null && select2Id === select1Id) throw new Error('같은 기기는 조합할 수 없습니다.');
  const sourceRaw = data.source_id.trim();
  const sourceId = sourceRaw ? parseIntOrNull(sourceRaw) : null;
  if (sourceRaw && sourceId == null) throw new Error('소스 선택값이 올바르지 않습니다.');
  if (select1Id == null && sourceId == null) throw new Error('소스 또는 기기 1을 선택해 주세요.');
  if (sourceId != null && (sourceId === select1Id || sourceId === select2Id)) {
    throw new Error('소스는 기기 1·2와 다른 기기여야 합니다.');
  }
  const sourceMedia = normalizeComboOptionValue(data.source_media, COMBO_SOURCE_MEDIA_OPTIONS);
  if (!sourceMedia) throw new Error('매체를 선택해 주세요.');
  const sourceLink =
    sourceId != null
      ? normalizeComboOptionValue(data.source_link, COMBO_SOURCE_LINK_OPTIONS)
      : null;
  const deviceLink =
    select2Id != null
      ? normalizeComboOptionValue(data.device_link, COMBO_DEVICE_LINK_OPTIONS)
      : null;
  return {
    source_id: sourceId,
    select1_id: select1Id,
    select2_id: select2Id,
    source_media: sourceMedia,
    source_link: sourceLink,
    device_link: deviceLink,
  };
}

export async function saveHeadfiComboToDB(data: HeadfiComboFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_combos')
    .insert([mapHeadfiComboData(data)])
    .select(
      'id, source_id, select1_id, select2_id, source_media, source_link, device_link, is_matching, created_at',
    )
    .single();
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiComboMatchingInDB(id: string, isMatching: boolean) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: result, error } = await supabase
    .from('headfi_combos')
    .update({ is_matching: isMatching })
    .eq('id', id)
    .is('deleted_at', null)
    .select(
      'id, source_id, select1_id, select2_id, source_media, source_link, device_link, is_matching, created_at, deleted_at',
    )
    .single();
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return result;
}

export async function updateHeadfiComboLinksInDB(id: string, data: HeadfiComboLinksFormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { data: existing, error: existingError } = await supabase
    .from('headfi_combos')
    .select('id, source_id, select2_id, source_media, source_link, device_link')
    .eq('id', id)
    .is('deleted_at', null)
    .single();
  if (existingError || !existing) {
    throw new Error(existingError ? toSupabaseErrorMessage(existingError) : '조합을 찾을 수 없습니다.');
  }
  const sourceMedia = normalizeComboOptionValue(data.source_media, COMBO_SOURCE_MEDIA_OPTIONS);
  if (!sourceMedia) throw new Error('매체를 선택해 주세요.');
  const sourceLink =
    existing.source_id != null
      ? normalizeComboOptionValue(data.source_link, COMBO_SOURCE_LINK_OPTIONS)
      : null;
  const deviceLink =
    existing.select2_id != null
      ? normalizeComboOptionValue(data.device_link, COMBO_DEVICE_LINK_OPTIONS)
      : null;
  const changed =
    (existing.source_media ?? null) !== sourceMedia ||
    (existing.source_link ?? null) !== sourceLink ||
    (existing.device_link ?? null) !== deviceLink;
  const { data: result, error } = await supabase
    .from('headfi_combos')
    .update({
      source_media: sourceMedia,
      source_link: sourceLink,
      device_link: deviceLink,
    })
    .eq('id', id)
    .is('deleted_at', null)
    .select(
      'id, source_id, select1_id, select2_id, source_media, source_link, device_link, is_matching, created_at, deleted_at',
    )
    .single();
  if (error) throw new Error(toSupabaseErrorMessage(error));
  if (changed) {
    const { error: cacheError } = await supabase
      .from('headfi_match_cache')
      .delete()
      .eq('combo_id', id);
    if (cacheError) throw new Error(toSupabaseErrorMessage(cacheError));
  }
  return result;
}

export async function deleteHeadfiComboFromDB(id: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  const supabase = await createClient();
  const { error } = await supabase
    .from('headfi_combos')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .is('deleted_at', null);
  if (error) throw new Error(toSupabaseErrorMessage(error));
  return true;
}