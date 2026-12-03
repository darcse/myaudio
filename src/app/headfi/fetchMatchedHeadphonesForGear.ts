import { createClient } from '@/lib/supabase/client';

export type MatchedHeadphone = {
  id: number;
  brand: string;
  model: string;
  category: string;
  image_url?: string | null;
  devicesLabel: string;
};

type ComboRow = {
  id: string;
  select1_id: number | null;
  select2_id: number | null;
};

type GearLabelRow = {
  id: number;
  brand: string | null;
  model: string | null;
};

function gearModelLabel(
  item: { brand?: string | null; model?: string | null } | null | undefined,
): string {
  if (!item) return '알 수 없는 기기';
  return (item.model || item.brand || '—').trim();
}

function comboDevicesLabel(
  combo: ComboRow,
  gearById: Map<number, GearLabelRow>,
): string {
  const first =
    combo.select1_id != null ? gearById.get(combo.select1_id) : undefined;
  const second =
    combo.select2_id != null ? gearById.get(combo.select2_id) : undefined;
  const firstLabel = gearModelLabel(first);
  if (!second) return firstLabel;
  return `${firstLabel} + ${gearModelLabel(second)}`;
}

export async function fetchMatchedHeadphonesForGear(
  gearId: number,
): Promise<MatchedHeadphone[]> {
  const client = createClient();
  const idStr = String(gearId);

  const [legacyRes, comboRes, gearRes] = await Promise.all([
    client
      .from('headfi')
      .select('id,brand,model,category,image_url')
      .in('category', ['헤드폰', '이어폰'])
      .eq('matching', idStr),
    client
      .from('headfi_combos')
      .select('id,select1_id,select2_id')
      .or(`select1_id.eq.${gearId},select2_id.eq.${gearId}`),
    client.from('headfi').select('brand,model').eq('id', gearId).maybeSingle(),
  ]);

  const currentDevicesLabel = gearModelLabel(gearRes.data);

  const byId = new Map<number, MatchedHeadphone>();

  for (const row of legacyRes.data || []) {
    byId.set(row.id, {
      id: row.id,
      brand: row.brand || '',
      model: row.model || '',
      category: row.category || '',
      image_url: row.image_url,
      devicesLabel: currentDevicesLabel,
    });
  }

  const combos = (comboRes.data || []) as ComboRow[];
  const comboIds = combos.map((row) => row.id);
  if (comboIds.length > 0) {
    const deviceIds = new Set<number>();
    for (const combo of combos) {
      if (combo.select1_id != null) deviceIds.add(combo.select1_id);
      if (combo.select2_id != null) deviceIds.add(combo.select2_id);
    }

    const gearById = new Map<number, GearLabelRow>();
    if (deviceIds.size > 0) {
      const { data: deviceRows } = await client
        .from('headfi')
        .select('id,brand,model')
        .in('id', [...deviceIds]);
      for (const row of deviceRows || []) {
        gearById.set(row.id, {
          id: row.id,
          brand: row.brand,
          model: row.model,
        });
      }
    }

    const labelByComboId = new Map<string, string>();
    for (const combo of combos) {
      labelByComboId.set(combo.id, comboDevicesLabel(combo, gearById));
    }

    const { data: pairingRows } = await client
      .from('headfi')
      .select('id,brand,model,category,image_url,pairing_combo_id')
      .in('category', ['헤드폰', '이어폰'])
      .in('pairing_combo_id', comboIds);

    for (const row of pairingRows || []) {
      const comboId = row.pairing_combo_id as string | null;
      byId.set(row.id, {
        id: row.id,
        brand: row.brand || '',
        model: row.model || '',
        category: row.category || '',
        image_url: row.image_url,
        devicesLabel:
          (comboId ? labelByComboId.get(comboId) : undefined) ||
          currentDevicesLabel,
      });
    }
  }

  return [...byId.values()].sort((a, b) => {
    const brandCmp = a.brand.localeCompare(b.brand, 'ko');
    if (brandCmp !== 0) return brandCmp;
    return a.model.localeCompare(b.model, 'ko');
  });
}
