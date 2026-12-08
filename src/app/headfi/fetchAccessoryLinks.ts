import { createClient } from '@/lib/supabase/client';
import { headfiAccessoryOutOfCollectionLabel } from './headfiStatus';
import type { HeadfiAccessory, HeadfiAccessoryLinkedGear } from './types';

type AccessoryEmbed = {
  id: string;
  name: string;
  price: number | null;
  status: HeadfiAccessory['status'];
};

type LinkedAccessoryDisplay = {
  id: string;
  name: string;
  price: number | null;
  statusLabel: string | null;
};

type LinkedAccessoryRow = {
  accessory_id: string;
  headfi_id: number;
  headfi_accessories: AccessoryEmbed | AccessoryEmbed[] | null;
};

type LinkedGearEmbed = {
  id: number;
  brand: string | null;
  model: string | null;
  status2: string | null;
};

type LinkedGearRow = {
  accessory_id: string;
  headfi_id: number;
  headfi: LinkedGearEmbed | LinkedGearEmbed[] | null;
};

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function fetchLinkedAccessoriesForGear(headfiId: number): Promise<LinkedAccessoryDisplay[]> {
  const client = createClient();
  const { data, error } = await client
    .from('headfi_accessory_links')
    .select('accessory_id,headfi_id,headfi_accessories(id,name,price,status)')
    .eq('headfi_id', headfiId);
  if (error) throw new Error(error.message);
  const rows: LinkedAccessoryDisplay[] = [];
  for (const raw of (data ?? []) as LinkedAccessoryRow[]) {
    const accessory = asSingle(raw.headfi_accessories);
    if (!accessory) continue;
    rows.push({
      id: accessory.id,
      name: accessory.name,
      price: accessory.price,
      statusLabel: headfiAccessoryOutOfCollectionLabel(accessory.status),
    });
  }
  return rows;
}

export async function fetchAccessoryLinkedGear(): Promise<HeadfiAccessoryLinkedGear[]> {
  const client = createClient();
  const { data, error } = await client
    .from('headfi_accessory_links')
    .select('accessory_id,headfi_id,headfi(id,brand,model,status2)');
  if (error) throw new Error(error.message);
  const rows: HeadfiAccessoryLinkedGear[] = [];
  for (const raw of (data ?? []) as unknown as LinkedGearRow[]) {
    const gear = asSingle(raw.headfi);
    if (!gear) continue;
    rows.push({
      accessory_id: raw.accessory_id,
      headfi_id: gear.id,
      brand: gear.brand ?? '',
      model: gear.model ?? '',
      status2: gear.status2,
    });
  }
  return rows;
}
