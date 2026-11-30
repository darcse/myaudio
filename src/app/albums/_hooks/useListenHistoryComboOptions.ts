'use client';

import { useMemo } from 'react';
import {
  buildListenHistoryComboLabels,
  formatListenHistoryComboBaseLabel,
  isActiveHeadfiCombo,
  isReleasedHeadfiCombo,
} from '@/app/headfi/headfiComboUtils';
import { useHeadfiComboData } from '@/app/headfi/useHeadfiComboData';

export type ListenHistoryComboOption = {
  id: string;
  label: string;
};

export function useListenHistoryComboOptions(isAuthenticated: boolean | null) {
  const { combos, gearById, loadError } = useHeadfiComboData(isAuthenticated);

  const selectableOptions = useMemo((): ListenHistoryComboOption[] => {
    const active = combos.filter(
      (combo) => isActiveHeadfiCombo(combo) && !isReleasedHeadfiCombo(combo, gearById),
    );
    const labels = buildListenHistoryComboLabels(active, gearById);
    return active
      .map((combo) => ({
        id: combo.id,
        label: labels.get(combo.id) ?? formatListenHistoryComboBaseLabel(combo, gearById),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'ko'));
  }, [combos, gearById]);

  const comboById = useMemo(() => new Map(combos.map((combo) => [combo.id, combo])), [combos]);

  const getComboLabel = (comboId: string | null | undefined): string | null => {
    if (!comboId?.trim()) return null;
    const combo = comboById.get(comboId);
    if (!combo) return null;
    return formatListenHistoryComboBaseLabel(combo, gearById);
  };

  return {
    combos,
    comboById,
    gearById,
    selectableOptions,
    getComboLabel,
    loadError,
  };
}
