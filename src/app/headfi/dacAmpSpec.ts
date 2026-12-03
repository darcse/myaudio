export const AMP_DRIVE_OPTIONS = ['전류형', '혼합형', '전압형'] as const;
export const AMP_GRADE_OPTIONS = ['표준 범용형', '저전력 효율형', '광대역 전력형'] as const;

export const AMP_DRIVE_GRADE_OPTIONS = AMP_DRIVE_OPTIONS.flatMap((drive) =>
  AMP_GRADE_OPTIONS.map((grade) => `${drive} / ${grade}`),
) as readonly string[];

export const HEADFI_DAC_AMP_LABELS = {
  driveGrade: '구동방식/등급',
  chipset: 'Chipset',
  rk: '정합 임피던스 (Rk)',
  vrms32: 'Vrms@32Ω',
  vrms300: 'Vrms@300Ω',
} as const;

export function isAmpDriveGradeOption(v: string): boolean {
  return (AMP_DRIVE_GRADE_OPTIONS as readonly string[]).includes(v);
}

export function isLegacyGradeOnlyAmpType(v: string): boolean {
  return (AMP_GRADE_OPTIONS as readonly string[]).includes(v);
}

export function isLegacyAmpTypeValue(v: string): boolean {
  const trimmed = v.trim();
  if (!trimmed) return false;
  return !isAmpDriveGradeOption(trimmed);
}

export function formatVrms(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (Number.isNaN(n)) return null;
  return `${n}V`;
}

export function formatRkDisplay(v: unknown): string {
  if (v === null || v === undefined) return '-';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (!Number.isFinite(n)) return '-';
  return `${n} Ω`;
}

export function formatAmpTypeDisplay(v: string | null | undefined): string {
  const trimmed = v?.trim();
  if (!trimmed) return '-';
  if (isLegacyGradeOnlyAmpType(trimmed)) {
    return `${trimmed} (구동방식 미입력)`;
  }
  return trimmed;
}

export function formatDacAmpSpecsForPrompt(item: {
  amp_type?: string | null;
  chipset?: string | null;
  output_impedance?: number | null;
  vrms_bal?: number | null;
  vrms_single?: number | null;
}): {
  driveGrade: string;
  chipset: string;
  rk: string;
  vrms32: string;
  vrms300: string;
} {
  return {
    driveGrade: formatAmpTypeDisplay(item.amp_type),
    chipset: item.chipset?.trim() || '-',
    rk: formatRkDisplay(item.output_impedance),
    vrms32: formatVrms(item.vrms_bal) || '-',
    vrms300: formatVrms(item.vrms_single) || '-',
  };
}

export type OutputCalcResult = {
  rk: string;
  vrms32: string;
  vrms300: string;
  ampType: string;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatFixed2(n: number): string {
  return round2(n).toFixed(2);
}

export function calculateOutputSpecs(
  p32Mw: number,
  phighMw: number,
  rhighOhm: number,
): OutputCalcResult | null {
  if (!(p32Mw > 0 && phighMw > 0 && rhighOhm > 0)) return null;

  const imax = Math.sqrt(p32Mw / 1000 / 32);
  const vmax = Math.sqrt((phighMw / 1000) * rhighOhm);
  const rk = round2(vmax / imax);
  const vrms32 = round2(Math.sqrt((p32Mw / 1000) * 32));
  const vrms300 = round2(Math.min(vmax, imax * 300));

  const drive = rk >= 120 ? '전압형' : rk <= 40 ? '전류형' : '혼합형';
  const grade =
    vrms32 >= 10 && vrms300 >= 12
      ? '광대역 전력형'
      : vrms32 <= 3.5 && vrms300 <= 6
        ? '저전력 효율형'
        : '표준 범용형';

  return {
    rk: formatFixed2(rk),
    vrms32: formatFixed2(vrms32),
    vrms300: formatFixed2(vrms300),
    ampType: `${drive} / ${grade}`,
  };
}
