import { createClient } from '@/lib/supabase/client';

export type MatchedHeadphone = {
  id: number;
  brand: string;
  model: string;
  category: string;
  image_url?: string | null;
};

export async function fetchMatchedHeadphonesForGear(
  gearId: number,
): Promise<MatchedHeadphone[]> {
  const client = createClient();
  const idStr = String(gearId);

  const [legacyRes, comboRes] = await Promise.all([
    client
      .from('headfi')
      .select('id,brand,model,category,image_url')
      .in('category', ['헤드폰', '이어폰'])
      .eq('matching', idStr),
    client
      .from('headfi_combos')
      .select('id')
      .or(`select1_id.eq.${gearId},select2_id.eq.${gearId}`),
  ]);

  const byId = new Map<number, MatchedHeadphone>();

  for (const row of legacyRes.data || []) {
    byId.set(row.id, {
      id: row.id,
      brand: row.brand || '',
      model: row.model || '',
      category: row.category || '',
      image_url: row.image_url,
    });
  }

  const comboIds = (comboRes.data || []).map((row) => row.id as string);
  if (comboIds.length > 0) {
    const { data: pairingRows } = await client
      .from('headfi')
      .select('id,brand,model,category,image_url')
      .in('category', ['헤드폰', '이어폰'])
      .in('pairing_combo_id', comboIds);

    for (const row of pairingRows || []) {
      byId.set(row.id, {
        id: row.id,
        brand: row.brand || '',
        model: row.model || '',
        category: row.category || '',
        image_url: row.image_url,
      });
    }
  }

  return [...byId.values()].sort((a, b) => {
    const brandCmp = a.brand.localeCompare(b.brand, 'ko');
    if (brandCmp !== 0) return brandCmp;
    return a.model.localeCompare(b.model, 'ko');
  });
}
