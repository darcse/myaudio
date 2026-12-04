'use client';

import { useCallback, useMemo } from 'react';
import {
  buildListenHistoryComboLabels,
  isActiveHeadfiCombo,
  isSourceOnlyCombo,
  resolvePairingComboLabel,
} from './headfiComboUtils';
import type { Headfi } from './types';
import { useHeadfiComboData } from './useHeadfiComboData';

export function useHeadfiComboOptions(isAuthenticated: boolean | null) {
  const { combos, gearById } = useHeadfiComboData(isAuthenticated);

  const comboOptions = useMemo(() => {
    const filtered = combos.filter(
      (combo) => isActiveHeadfiCombo(combo) && !isSourceOnlyCombo(combo),
    );
    const labels = buildListenHistoryComboLabels(filtered, gearById);
    return filtered.map((combo) => ({
      id: combo.id,
      label: labels.get(combo.id) ?? '',
    }));
  }, [combos, gearById]);

  const getPairingComboLabel = useCallback(
    (item: Headfi) => resolvePairingComboLabel(item.pairing_combo_id, combos, gearById),
    [combos, gearById],
  );

  return { combos, comboOptions, gearById, getPairingComboLabel };
}
