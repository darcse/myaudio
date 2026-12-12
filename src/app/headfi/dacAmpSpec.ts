import type {
  HeadfiFormData,
  HeadfiFormGainStage,
  HeadfiSpecDetail,
  HeadfiSpecGainStage,
  HeadfiSpecGainTier,
  HeadfiSpecOutput,
} from './types';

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
  output: '출력',
  topology: '토폴로지',
  outputZ: '출력 임피던스',
  gain: '게인',
  p32: 'P32 (mW)',
  phigh: 'Phigh (mW)',
  rhigh: 'Rhigh (Ω)',
} as const;

export const HEADFI_TOPOLOGY_OPTIONS = [
  'Class A',
  'Class AB',
  'Class D',
  '진공관(하이브리드)',
  '진공관(OTL)',
  '기타',
] as const;

export const HEADFI_SPEC_GAIN_TIER_OPTIONS = [
  { value: 'none', label: '없음' },
  { value: '2', label: '2단' },
  { value: '3', label: '3단' },
  { value: '4', label: '4단' },
] as const;

export function showsTopologyForCategory(category: string): boolean {
  return category === 'DAC/AMP' || category === 'AMP';
}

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

function formatCompactNumber(n: number): string {
  if (!Number.isFinite(n)) return '';
  return String(Number(n.toPrecision(12)));
}

function formatMatchPromptGain(gain: HeadfiSpecGainStage[] | undefined): string | null {
  if (!gain || gain.length === 0) return null;
  const parts = gain
    .map((g) => {
      const name = typeof g.name === 'string' ? g.name.trim() : '';
      const hasDb = typeof g.db === 'number' && Number.isFinite(g.db);
      if (!name && !hasDb) return null;
      if (!hasDb) return name || null;
      const db = formatCompactNumber(g.db as number);
      return name ? `${name} ${db}dB` : `${db}dB`;
    })
    .filter((part): part is string => Boolean(part));
  return parts.length > 0 ? `게인: ${parts.join(' / ')}` : null;
}

function formatMatchPromptOutputMw(
  p32Mw: number | null | undefined,
  phighMw: number | null | undefined,
  rhighOhm: number | null | undefined,
): string | null {
  const parts: string[] = [];
  if (typeof p32Mw === 'number' && Number.isFinite(p32Mw)) {
    parts.push(`32Ω ${formatCompactNumber(p32Mw)}mW`);
  }
  const hasPhigh = typeof phighMw === 'number' && Number.isFinite(phighMw);
  const hasRhigh = typeof rhighOhm === 'number' && Number.isFinite(rhighOhm);
  if (hasPhigh && hasRhigh) {
    parts.push(`${formatCompactNumber(rhighOhm)}Ω ${formatCompactNumber(phighMw)}mW`);
  } else if (hasPhigh) {
    parts.push(`${formatCompactNumber(phighMw)}mW`);
  } else if (hasRhigh) {
    parts.push(`${formatCompactNumber(rhighOhm)}Ω`);
  }
  return parts.length > 0 ? `출력(mW): ${parts.join(' / ')}` : null;
}

export function formatDacAmpExtraSpecsForPrompt(item: {
  p32_mw?: number | null;
  phigh_mw?: number | null;
  rhigh_ohm?: number | null;
  spec_detail?: HeadfiSpecDetail | null | unknown;
}): string[] {
  const detail = parseSpecDetail(item.spec_detail);
  const parts: string[] = [];

  if (typeof detail?.output_z === 'number' && Number.isFinite(detail.output_z)) {
    parts.push(`출력임피던스(Zout): ${formatCompactNumber(detail.output_z)}Ω`);
  }
  if (typeof detail?.topology === 'string' && detail.topology.trim()) {
    parts.push(`토폴로지: ${detail.topology.trim()}`);
  }
  const gain = formatMatchPromptGain(detail?.gain);
  if (gain) parts.push(gain);
  if (Array.isArray(detail?.output) && detail.output.length > 0) {
    const outputs = detail.output.filter((v): v is HeadfiSpecOutput => v === 'SE' || v === 'BAL');
    if (outputs.length > 0) parts.push(`지원단자: ${outputs.join(', ')}`);
  }
  const outputMw = formatMatchPromptOutputMw(item.p32_mw, item.phigh_mw, item.rhigh_ohm);
  if (outputMw) parts.push(outputMw);

  return parts;
}

export function formatDacAmpSpecsForPrompt(item: {
  amp_type?: string | null;
  chipset?: string | null;
  output_impedance?: number | null;
  vrms_bal?: number | null;
  vrms_single?: number | null;
  p32_mw?: number | null;
  phigh_mw?: number | null;
  rhigh_ohm?: number | null;
  spec_detail?: HeadfiSpecDetail | null | unknown;
}): {
  driveGrade: string;
  chipset: string;
  rk: string;
  vrms32: string;
  vrms300: string;
  extraSpecParts: string[];
} {
  return {
    driveGrade: formatAmpTypeDisplay(item.amp_type),
    chipset: item.chipset?.trim() || '-',
    rk: formatRkDisplay(item.output_impedance),
    vrms32: formatVrms(item.vrms_bal) || '-',
    vrms300: formatVrms(item.vrms_single) || '-',
    extraSpecParts: formatDacAmpExtraSpecsForPrompt(item),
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

export function emptySpecGainStages(): HeadfiFormGainStage[] {
  return [
    { name: '', db: '' },
    { name: '', db: '' },
    { name: '', db: '' },
    { name: '', db: '' },
  ];
}

export function parseSpecDetail(raw: unknown): HeadfiSpecDetail | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const detail: HeadfiSpecDetail = {};

  if (Array.isArray(obj.output)) {
    const output = obj.output.filter((v): v is HeadfiSpecOutput => v === 'SE' || v === 'BAL');
    if (output.length > 0) detail.output = output;
  }

  if (typeof obj.topology === 'string') {
    detail.topology = obj.topology;
  }

  if (typeof obj.output_z === 'number' && Number.isFinite(obj.output_z)) {
    detail.output_z = obj.output_z;
  }

  if (Array.isArray(obj.gain)) {
    const gain: HeadfiSpecGainStage[] = [];
    for (const item of obj.gain) {
      if (item == null || typeof item !== 'object' || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      if (typeof row.name !== 'string') continue;
      if (row.db !== null && !(typeof row.db === 'number' && Number.isFinite(row.db))) continue;
      gain.push({ name: row.name, db: row.db });
    }
    if (gain.length > 0) detail.gain = gain;
  }

  return Object.keys(detail).length > 0 ? detail : null;
}

export function formFieldsFromSpecDetail(detail: HeadfiSpecDetail | null | undefined): {
  spec_output: HeadfiSpecOutput[];
  spec_topology: string;
  spec_output_z: string;
  spec_gain_tier: HeadfiSpecGainTier;
  spec_gain: HeadfiFormGainStage[];
} {
  const spec_output = Array.isArray(detail?.output)
    ? detail.output.filter((v): v is HeadfiSpecOutput => v === 'SE' || v === 'BAL')
    : [];
  const topology = typeof detail?.topology === 'string' ? detail.topology.trim() : '';
  const outputZ =
    typeof detail?.output_z === 'number' && Number.isFinite(detail.output_z)
      ? String(detail.output_z)
      : '';
  const gainRaw = Array.isArray(detail?.gain) ? detail.gain : [];
  const stages = emptySpecGainStages();
  gainRaw.slice(0, 4).forEach((g, i) => {
    stages[i] = {
      name: typeof g.name === 'string' ? g.name : '',
      db: g.db != null && Number.isFinite(g.db) ? String(g.db) : '',
    };
  });
  const filledCount = gainRaw.length;
  const spec_gain_tier: HeadfiSpecGainTier =
    filledCount >= 4 ? '4' : filledCount === 3 ? '3' : filledCount >= 1 ? '2' : 'none';

  return {
    spec_output,
    spec_topology: topology,
    spec_output_z: outputZ,
    spec_gain_tier,
    spec_gain: stages,
  };
}

export function buildSpecDetailFromForm(
  data: Pick<
    HeadfiFormData,
    'spec_output' | 'spec_topology' | 'spec_output_z' | 'spec_gain_tier' | 'spec_gain'
  >,
  options: { includeTopology: boolean },
): HeadfiSpecDetail | null {
  const detail: HeadfiSpecDetail = {};

  const output = (data.spec_output ?? []).filter((v): v is HeadfiSpecOutput => v === 'SE' || v === 'BAL');
  if (output.length > 0) detail.output = output;

  if (options.includeTopology) {
    const topology = data.spec_topology?.trim() ?? '';
    if (topology) detail.topology = topology;
  }

  const outputZRaw = data.spec_output_z?.trim() ?? '';
  if (outputZRaw !== '') {
    const n = Number(outputZRaw);
    if (Number.isFinite(n)) detail.output_z = n;
  }

  if (data.spec_gain_tier && data.spec_gain_tier !== 'none') {
    const count = Number(data.spec_gain_tier);
    const rows = (data.spec_gain ?? []).slice(0, count);
    const gain = rows
      .map((row) => {
        const name = row.name?.trim() ?? '';
        const dbRaw = row.db?.trim() ?? '';
        if (name === '' && dbRaw === '') return null;
        if (dbRaw === '') return { name, db: null as number | null };
        const db = Number(dbRaw);
        if (!Number.isFinite(db)) {
          if (name === '') return null;
          return { name, db: null as number | null };
        }
        return { name, db };
      })
      .filter((row): row is { name: string; db: number | null } => row != null);
    if (gain.length > 0) detail.gain = gain;
  }

  return Object.keys(detail).length > 0 ? detail : null;
}

export function formatSpecOutputDisplay(output: unknown): string {
  if (!Array.isArray(output) || output.length === 0) return '-';
  const values = output.filter((v): v is HeadfiSpecOutput => v === 'SE' || v === 'BAL');
  return values.length > 0 ? values.join(' / ') : '-';
}

export function formatSpecGainDisplay(gain: unknown): string {
  if (!Array.isArray(gain) || gain.length === 0) return '-';
  const lines = gain
    .map((g) => {
      if (!g || typeof g !== 'object') return null;
      const name = typeof (g as { name?: unknown }).name === 'string' ? (g as { name: string }).name.trim() : '';
      const dbRaw = (g as { db?: unknown }).db;
      const hasDb = typeof dbRaw === 'number' && Number.isFinite(dbRaw);
      if (!name && !hasDb) return null;
      if (!hasDb) return name || null;
      return name ? `${name} ${dbRaw} dB` : `${dbRaw} dB`;
    })
    .filter((line): line is string => Boolean(line));
  return lines.length > 0 ? lines.join(', ') : '-';
}

export function formatOutputZDisplay(v: unknown): string {
  if (v === null || v === undefined || v === '') return '-';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (!Number.isFinite(n)) return '-';
  return `${n} Ω`;
}
