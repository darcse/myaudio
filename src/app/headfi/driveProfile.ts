export type DriveProfileKind = 'headphone' | 'earphone';

export type DriveProfileInput = {
  impedance: string | number | null | undefined;
  dbV: string | number | null | undefined;
  dbMw: string | number | null | undefined;
  isPlanar: boolean;
  isElectrostatic: boolean;
  kind: DriveProfileKind;
};

export type DriveProfile = {
  volumeType: string;
  volume: string;
};

const VOLUME_GRADES = ['S', 'A', 'B', 'C', 'D'] as const;
type VolumeGrade = (typeof VOLUME_GRADES)[number];

function parseFiniteNumber(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return n;
}

function volumeTypeForImpedance(impedance: number, isPlanar: boolean): string {
  if (isPlanar) {
    if (impedance <= 80) return '전류형';
    if (impedance <= 120) return '혼합형';
    return '전압형';
  }
  if (impedance <= 60) return '전류형';
  if (impedance <= 120) return '혼합형';
  return '전압형';
}

function volumeFromDbV(dbV: number, kind: DriveProfileKind): VolumeGrade {
  if (kind === 'earphone') {
    if (dbV > 125) return 'S';
    if (dbV >= 120) return 'A';
    if (dbV >= 113) return 'B';
    if (dbV >= 105) return 'C';
    return 'D';
  }
  if (dbV > 116) return 'S';
  if (dbV >= 106) return 'A';
  if (dbV >= 100) return 'B';
  if (dbV >= 95) return 'C';
  return 'D';
}

function demoteVolume(volume: VolumeGrade, kind: DriveProfileKind): VolumeGrade {
  if (kind === 'earphone') {
    if (volume === 'C' || volume === 'D') return volume;
  }
  const idx = VOLUME_GRADES.indexOf(volume);
  if (idx < 0 || idx >= VOLUME_GRADES.length - 1) return volume;
  return VOLUME_GRADES[idx + 1];
}

export function isEarphonePlanarOnly(type2: string | null | undefined): boolean {
  if (!type2) return false;
  const parts = String(type2)
    .split(' + ')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length === 1 && parts[0] === 'Planar';
}

export function calculateReceiverDriveProfile(input: DriveProfileInput): DriveProfile | null {
  if (input.isElectrostatic) {
    return { volumeType: '전용 앰프', volume: '전용' };
  }

  const impedance = parseFiniteNumber(input.impedance);
  const dbV = parseFiniteNumber(input.dbV);
  const dbMw = parseFiniteNumber(input.dbMw);

  if (impedance === null || impedance <= 0 || dbV === null || dbMw === null) {
    return null;
  }

  const volumeType = volumeTypeForImpedance(impedance, input.isPlanar);
  let volume = volumeFromDbV(dbV, input.kind);
  if (input.isPlanar && dbMw <= 93) {
    volume = demoteVolume(volume, input.kind);
  }

  return { volumeType, volume };
}
