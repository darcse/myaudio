'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { buildGearByIdMap, HEADFI_COMBO_SELECT } from './headfiComboUtils';
import type { Headfi, HeadfiCombo } from './types';

export function useHeadfiComboData(isAuthenticated: boolean | null) {
  const [combos, setCombos] = useState<HeadfiCombo[]>([]);
  const [gearLibrary, setGearLibrary] = useState<Headfi[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (isAuthenticated !== true) {
      setCombos([]);
      setGearLibrary([]);
      setLoadError(false);
      return;
    }
    const client = createClient();
    void Promise.all([
      fetchSmallTableRows<HeadfiCombo>(({ countExact }) =>
        client
          .from('headfi_combos')
          .select(HEADFI_COMBO_SELECT, selectCountOptions(countExact))
          .order('created_at', { ascending: false }),
      ),
      fetchSmallTableRows<Headfi>(({ countExact }) =>
        client
          .from('headfi')
          .select('id, brand, model, category, status2', selectCountOptions(countExact)),
      ),
    ]).then(([comboRes, gearRes]) => {
      setCombos(comboRes.data);
      setGearLibrary(gearRes.data);
      setLoadError(Boolean(comboRes.error || gearRes.error));
    });
  }, [isAuthenticated]);

  const gearById = useMemo(() => buildGearByIdMap(gearLibrary), [gearLibrary]);

  return { combos, gearById, loadError };
}
