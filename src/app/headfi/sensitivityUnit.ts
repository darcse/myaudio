export type SensitivityBasis = 'db1' | 'db2';

function parseFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return n;
}

function parsePositiveNumber(raw: string): number | null {
  const n = parseFiniteNumber(raw);
  if (n === null || n <= 0) return null;
  return n;
}

export function sensitivityOffsetDb(impedance: number): number | null {
  if (!Number.isFinite(impedance) || impedance <= 0) return null;
  return 10 * Math.log10(1000 / impedance);
}

export function dbPerMwToDbPerV(dbPerMw: number, impedance: number): string | null {
  const offset = sensitivityOffsetDb(impedance);
  if (offset === null || !Number.isFinite(dbPerMw)) return null;
  return String(Math.round(dbPerMw + offset));
}

export function dbPerVToDbPerMw(dbPerV: number, impedance: number): string | null {
  const offset = sensitivityOffsetDb(impedance);
  if (offset === null || !Number.isFinite(dbPerV)) return null;
  return String(Math.round(dbPerV - offset));
}

export function applySensitivityFromDb1(
  form: { impedance: string; db1: string; db2: string },
  db1Raw: string,
): { db1: string; db2: string } {
  const next = { db1: db1Raw, db2: form.db2 };
  const z = parsePositiveNumber(form.impedance);
  const db1 = parseFiniteNumber(db1Raw);
  if (z === null || db1 === null) return next;
  const computed = dbPerVToDbPerMw(db1, z);
  if (computed === null) return next;
  return { ...next, db2: computed };
}

export function applySensitivityFromDb2(
  form: { impedance: string; db1: string; db2: string },
  db2Raw: string,
): { db1: string; db2: string } {
  const next = { db1: form.db1, db2: db2Raw };
  const z = parsePositiveNumber(form.impedance);
  const db2 = parseFiniteNumber(db2Raw);
  if (z === null || db2 === null) return next;
  const computed = dbPerMwToDbPerV(db2, z);
  if (computed === null) return next;
  return { ...next, db1: computed };
}

export function applySensitivityFromImpedance(
  form: { impedance: string; db1: string; db2: string },
  impedanceRaw: string,
  basis: SensitivityBasis,
): { impedance: string; db1: string; db2: string } {
  const next = { impedance: impedanceRaw, db1: form.db1, db2: form.db2 };
  const z = parsePositiveNumber(impedanceRaw);
  const basisRaw = basis === 'db1' ? form.db1 : form.db2;
  const basisVal = parseFiniteNumber(basisRaw);
  if (z === null || basisVal === null) return next;
  if (basis === 'db1') {
    const computed = dbPerVToDbPerMw(basisVal, z);
    if (computed === null) return next;
    return { ...next, db2: computed };
  }
  const computed = dbPerMwToDbPerV(basisVal, z);
  if (computed === null) return next;
  return { ...next, db1: computed };
}
