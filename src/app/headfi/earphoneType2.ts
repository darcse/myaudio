export const EARPHONE_TYPE2_OPTIONS = [
  'DD',
  'BA',
  'Planar',
  'EST',
  'BCD(골전도)',
  'MEMS',
  'PZT(압전)',
  '기타',
] as const;

export type EarphoneType2Option = (typeof EARPHONE_TYPE2_OPTIONS)[number];

const TYPE2_SEPARATOR = ' + ';

export function parseEarphoneType2(type2: string | null | undefined): EarphoneType2Option[] {
  if (!type2) return [];
  const parts = new Set(
    String(type2)
      .split(TYPE2_SEPARATOR)
      .map((part) => part.trim())
      .filter(Boolean),
  );
  return EARPHONE_TYPE2_OPTIONS.filter((option) => parts.has(option));
}

export function serializeEarphoneType2(selected: readonly string[]): string {
  const selectedSet = new Set(selected);
  return EARPHONE_TYPE2_OPTIONS.filter((option) => selectedSet.has(option)).join(TYPE2_SEPARATOR);
}

export function toggleEarphoneType2(
  type2: string | null | undefined,
  option: string,
  checked: boolean,
): string {
  const selected = new Set<string>(parseEarphoneType2(type2));
  if (checked) selected.add(option);
  else selected.delete(option);
  return serializeEarphoneType2([...selected]);
}
