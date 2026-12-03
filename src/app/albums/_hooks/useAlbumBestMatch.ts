'use client';

import { useEffect, useState } from 'react';
import {
  buildGearByIdMap,
  formatListenHistoryComboBaseLabel,
  HEADFI_COMBO_SELECT,
} from '@/app/headfi/headfiComboUtils';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import { createClient } from '@/lib/supabase/client';

export type AlbumBestMatchHeadphone = {
  id: number;
  brand: string;
  model: string;
  image_url?: string | null;
};

export type AlbumBestMatch = {
  source: 'manual' | 'history' | 'none';
  comboId: string | null;
  comboLabel: string | null;
  headphone: AlbumBestMatchHeadphone | null;
  historyCount: number | null;
  loading: boolean;
};

type HistoryRow = {
  combo_id: string | null;
  headphone_id: number | null;
  listened_at: string | null;
};

type PairAgg = {
  comboId: string | null;
  headphoneId: number | null;
  count: number;
  latestAt: number;
};

type BestMatchState = {
  source: 'manual' | 'history' | 'none';
  comboId: string | null;
  comboLabel: string | null;
  headphone: AlbumBestMatchHeadphone | null;
  historyCount: number | null;
  loading: boolean;
};

function pairKey(comboId: string | null, headphoneId: number | null): string {
  return `${comboId ?? ''}|${headphoneId ?? ''}`;
}

function pickTopHistoryPair(rows: HistoryRow[]): PairAgg | null {
  const map = new Map<string, PairAgg>();
  for (const row of rows) {
    if (row.combo_id == null && row.headphone_id == null) continue;
    const key = pairKey(row.combo_id, row.headphone_id);
    const listenedAt = row.listened_at ? new Date(row.listened_at).getTime() : 0;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        comboId: row.combo_id,
        headphoneId: row.headphone_id,
        count: 1,
        latestAt: listenedAt,
      });
      continue;
    }
    existing.count += 1;
    if (listenedAt > existing.latestAt) existing.latestAt = listenedAt;
  }
  let best: PairAgg | null = null;
  for (const agg of map.values()) {
    if (
      !best ||
      agg.count > best.count ||
      (agg.count === best.count && agg.latestAt > best.latestAt)
    ) {
      best = agg;
    }
  }
  return best;
}

async function fetchHeadphone(
  headphoneId: number | null | undefined,
): Promise<AlbumBestMatchHeadphone | null> {
  if (headphoneId == null) return null;
  const { data } = await createClient()
    .from('headfi')
    .select('id, brand, model, image_url')
    .eq('id', headphoneId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    brand: data.brand || '',
    model: data.model || '',
    image_url: data.image_url ?? null,
  };
}

async function fetchComboLabel(comboId: string | null | undefined): Promise<string | null> {
  if (!comboId?.trim()) return null;
  const client = createClient();
  const { data: combo } = await client
    .from('headfi_combos')
    .select(HEADFI_COMBO_SELECT)
    .eq('id', comboId)
    .maybeSingle();
  if (!combo) return null;
  const typedCombo = combo as HeadfiCombo;
  const gearIds = [typedCombo.source_id, typedCombo.select1_id, typedCombo.select2_id].filter(
    (id): id is number => id != null,
  );
  if (gearIds.length === 0) {
    return formatListenHistoryComboBaseLabel(typedCombo, new Map());
  }
  const { data: gearRows } = await client
    .from('headfi')
    .select('id, brand, model, category, status2')
    .in('id', gearIds);
  const gearById = buildGearByIdMap((gearRows as Headfi[]) || []);
  return formatListenHistoryComboBaseLabel(typedCombo, gearById);
}

export function useAlbumBestMatch(
  album: {
    id: number;
    best_match_combo_id?: string | null;
    best_match_headphone_id?: number | null;
  } | null,
  refreshKey = 0,
): AlbumBestMatch {
  const manualComboId = album?.best_match_combo_id?.trim() || null;
  const manualHeadphoneId = album?.best_match_headphone_id ?? null;
  const hasManual = Boolean(manualComboId || manualHeadphoneId != null);

  const [state, setState] = useState<BestMatchState>({
    source: 'none',
    comboId: null,
    comboLabel: null,
    headphone: null,
    historyCount: null,
    loading: Boolean(album?.id),
  });

  useEffect(() => {
    if (!album?.id) {
      setState({
        source: 'none',
        comboId: null,
        comboLabel: null,
        headphone: null,
        historyCount: null,
        loading: false,
      });
      return;
    }

    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));

    void (async () => {
      if (hasManual) {
        const [comboLabel, headphone] = await Promise.all([
          fetchComboLabel(manualComboId),
          fetchHeadphone(manualHeadphoneId),
        ]);
        if (cancelled) return;
        setState({
          source: 'manual',
          comboId: manualComboId,
          comboLabel,
          headphone,
          historyCount: null,
          loading: false,
        });
        return;
      }

      const { data, error } = await createClient()
        .from('album_listen_history')
        .select('combo_id, headphone_id, listened_at')
        .eq('album_id', album.id);
      if (cancelled) return;
      if (error) {
        setState({
          source: 'none',
          comboId: null,
          comboLabel: null,
          headphone: null,
          historyCount: null,
          loading: false,
        });
        return;
      }

      const top = pickTopHistoryPair((data ?? []) as HistoryRow[]);
      if (!top) {
        setState({
          source: 'none',
          comboId: null,
          comboLabel: null,
          headphone: null,
          historyCount: null,
          loading: false,
        });
        return;
      }

      const [comboLabel, headphone] = await Promise.all([
        fetchComboLabel(top.comboId),
        fetchHeadphone(top.headphoneId),
      ]);
      if (cancelled) return;
      setState({
        source: 'history',
        comboId: top.comboId,
        comboLabel,
        headphone,
        historyCount: top.count,
        loading: false,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [album?.id, hasManual, manualComboId, manualHeadphoneId, refreshKey]);

  return state;
}
