'use client';

import { useCallback, useMemo } from 'react';
import { formatComboLabel, isActiveHeadfiCombo, isSourceOnlyCombo, resolvePairingComboLabel } from './headfiComboUtils';
import type { Headfi } from './types';
import { useHeadfiComboData } from './useHeadfiComboData';

export function useHeadfiComboOptions(isAuthenticated: boolean | null) {
  const { combos, gearById } = useHeadfiComboData(isAuthenticated);

  const comboOptions = useMemo(
    () =>
      combos
        .filter((combo) => isActiveHeadfiCombo(combo) && !isSourceOnlyCombo(combo))
        .map((combo) => ({
          id: combo.id,
          label: formatComboLabel(combo, gearById),
        })),
    [combos, gearById],
  );

  const getPairingComboLabel = useCallback(
    (item: Headfi) => resolvePairingComboLabel(item.pairing_combo_id, combos, gearById),
    [combos, gearById],
  );

  return { combos, comboOptions, gearById, getPairingComboLabel };
}
