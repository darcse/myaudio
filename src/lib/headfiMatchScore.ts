import type { Headfi } from '@/app/headfi/types';
import { formatVrms, formatDacAmpSpecsForPrompt } from '@/app/headfi/dacAmpSpec';
import { formatComboConnectionSuffix } from '@/app/headfi/headfiComboUtils';
import { formatFrInterpretationForPrompt } from '@/lib/headfiAlbumMatch';
import {
  buildHeadfiSoundScoresPromptBlock,
  formatTraitAxisForPrompt,
} from '@/lib/headfiSoundScores';

export { parseFrInterpretationSummary } from '@/lib/headfiAlbumMatch';

export type HeadfiMatchScoreMode = 'dac_amp' | 'headphone';

export const HEADFI_CATEGORY_OPTIONS = [
  '헤드폰',
  '이어폰',
  '무선 헤드폰',
  '무선 이어폰',
  '스피커',
  'DAC',
  'AMP',
  'DAC/AMP',
  'DAP',
  'Source',
  '기타',
] as const;

/** 판매관리 전용 — 기기 카테고리 + 독립 액세서리(headfi_accessories) */
export const HEADFI_SALE_ACCESSORY_CATEGORY = '액세서리' as const;
/** 과거 표기(악세서리) — 기존 headfi_sales 행 조회 호환 */
export const HEADFI_SALE_ACCESSORY_CATEGORY_LEGACY = '악세서리' as const;

export function isHeadfiSaleAccessoryCategory(category: string | null | undefined): boolean {
  const value = (category ?? '').trim();
  return value === HEADFI_SALE_ACCESSORY_CATEGORY || value === HEADFI_SALE_ACCESSORY_CATEGORY_LEGACY;
}

export const HEADFI_SALE_CATEGORY_OPTIONS = [
  ...HEADFI_CATEGORY_OPTIONS,
  HEADFI_SALE_ACCESSORY_CATEGORY,
] as const;

export const DAC_AMP_ONLY_CATEGORIES = ['DAC', 'AMP', 'DAC/AMP'] as const;
export const DAC_AMP_DAP_CATEGORIES = ['DAC', 'AMP', 'DAC/AMP', 'DAP'] as const;
export const WIRED_HP_IEM_CATEGORIES = ['헤드폰', '이어폰'] as const;

export function isDacAmpOnlyCategory(category: string | null | undefined): boolean {
  return category === 'DAC' || category === 'AMP' || category === 'DAC/AMP';
}

export function isDacAmpDapCategory(category: string | null | undefined): boolean {
  return category === 'DAC' || category === 'AMP' || category === 'DAC/AMP' || category === 'DAP';
}

export function isWiredHeadphoneEarphoneCategory(category: string | null | undefined): boolean {
  return category === '헤드폰' || category === '이어폰';
}

export type CompressedCandidate = {
  id: number;
  name: string;
  formType: string;
  connector: string;
  rkOrImpedance: string;
  db1: string;
  vrms32: string;
  vrms300: string;
  low: string;
  mid: string;
  high: string;
  musicality: string;
  trait_warmth: string;
  trait_brightness: string;
  trait_vocal_position: string;
  trait_bass_decay: string;
};

function deviceName(brand: string | null, model: string | null): string {
  return `${brand ?? ''} ${model ?? ''}`.trim() || '-';
}

export function formatExactGearName(item: Headfi): string {
  return deviceName(item.brand, item.model);
}

function formatScoreOrDash(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return '-';
  return String(value);
}

function avgScoreOrDash(...values: (number | null | undefined)[]): string {
  const nums = values.filter((v): v is number => v != null && Number.isFinite(Number(v)));
  if (nums.length === 0) return '-';
  const sum = nums.reduce((acc, v) => acc + Number(v), 0);
  return String(Math.round((sum / nums.length) * 10) / 10);
}

export function compressHeadfiAudioBands(item: Headfi): { low: string; mid: string; high: string } {
  return {
    low: avgScoreOrDash(item.bass_quantity, item.bass_depth, item.bass_control),
    mid: avgScoreOrDash(item.midrange_body),
    high: avgScoreOrDash(item.treble_airiness, item.treble_smoothness),
  };
}

export function formatGenres(genres: string[] | null | undefined, max = 3): string {
  if (!Array.isArray(genres) || genres.length === 0) return '-';
  return genres.slice(0, max).join(', ');
}

function formatFormType(item: Headfi): string {
  const type1 = item.type1?.trim() || '';
  const type2 = item.type2?.trim() || '';
  if (!type1 && !type2) return '-';
  if (type1 && type2) return `${type1}/${type2}`;
  return type1 || type2;
}

function formatComboTraitLine(item: Headfi): string | null {
  const warmth = item.trait_warmth;
  const brightness = item.trait_brightness;
  const vocal = item.trait_vocal_position;
  const decay = item.trait_bass_decay;
  const hasAny =
    (warmth != null && Number.isFinite(Number(warmth))) ||
    (brightness != null && Number.isFinite(Number(brightness))) ||
    (vocal != null && Number.isFinite(Number(vocal))) ||
    (decay != null && Number.isFinite(Number(decay)));
  if (!hasAny) return null;
  const axis = (value: number | null | undefined) => {
    const formatted = formatTraitAxisForPrompt(value);
    if (formatted === '모름') return '-';
    const n = Number(formatted);
    if (Number.isFinite(n) && n > 0) return `+${n}`;
    return formatted;
  };
  return `성향 warmth:${axis(warmth)} brightness:${axis(brightness)} vocal:${axis(vocal)} decay:${axis(decay)}`;
}

export function compressCandidateRow(item: Headfi): CompressedCandidate {
  const isWired = isWiredHeadphoneEarphoneCategory(item.category);
  const isDacSide = isDacAmpDapCategory(item.category);
  const bands = isWired ? compressHeadfiAudioBands(item) : null;
  const rkOrImpedance = isDacSide
    ? item.output_impedance != null && Number.isFinite(Number(item.output_impedance))
      ? String(item.output_impedance)
      : '-'
    : item.impedance != null && Number.isFinite(Number(item.impedance))
      ? String(item.impedance)
      : '-';
  const db1 =
    item.db1 != null && Number.isFinite(Number(item.db1)) ? String(item.db1) : '-';
  const vrms32 = isDacSide ? formatVrms(item.vrms_bal) || '-' : '-';
  const vrms300 = isDacSide ? formatVrms(item.vrms_single) || '-' : '-';

  return {
    id: item.id,
    name: deviceName(item.brand, item.model),
    formType: isWired ? formatFormType(item) : '-',
    connector: isWired ? item.connector?.trim() || '-' : '-',
    rkOrImpedance,
    db1,
    vrms32,
    vrms300,
    low: bands ? bands.low : '-',
    mid: bands ? bands.mid : '-',
    high: bands ? bands.high : '-',
    musicality: isWired ? formatScoreOrDash(item.musicality) : '-',
    trait_warmth: isWired ? formatScoreOrDash(item.trait_warmth) : '-',
    trait_brightness: isWired ? formatScoreOrDash(item.trait_brightness) : '-',
    trait_vocal_position: isWired ? formatScoreOrDash(item.trait_vocal_position) : '-',
    trait_bass_decay: isWired ? formatScoreOrDash(item.trait_bass_decay) : '-',
  };
}

export function candidateLine(row: CompressedCandidate): string {
  return `${row.id}|${row.name}|${row.formType}|${row.connector}|${row.rkOrImpedance}|${row.db1}|${row.vrms32}|${row.vrms300}|${row.low}|${row.mid}|${row.high}|${row.musicality}|${row.trait_warmth}|${row.trait_brightness}|${row.trait_vocal_position}|${row.trait_bass_decay}`;
}

export function buildHeadphoneListeningContextForPrompt(item: Headfi): string | null {
  if (!isWiredHeadphoneEarphoneCategory(item.category)) return null;

  const parts: string[] = [];
  const scoresBlock = buildHeadfiSoundScoresPromptBlock(item);
  if (scoresBlock) parts.push(scoresBlock);

  const ai = item.ai_sound_analysis?.trim();
  if (ai) parts.push(`[청음 평가 AI 분석] ${ai}`);

  const fr = formatFrInterpretationForPrompt(item.fr_interpretation);
  if (fr) parts.push(`[FR 그래프 분석] ${fr}`);

  if (parts.length === 0) return null;
  return `[${deviceName(item.brand, item.model)} | id:${item.id}]\n${parts.join('\n')}`;
}

export function buildHeadphoneListeningContextSections(items: Headfi[]): string | null {
  const blocks = items
    .map((item) => buildHeadphoneListeningContextForPrompt(item))
    .filter((block): block is string => Boolean(block));
  if (blocks.length === 0) return null;
  return `[후보 헤드폰/이어폰 청음·FR 상세 (있는 항목만)]\n\n${blocks.join('\n\n')}`;
}

function buildComboGearSpecBlock(
  item: Headfi,
  slotLabel: string,
  options?: { forceOutputSpecs?: boolean },
): string {
  const exactName = formatExactGearName(item);
  const lines = [
    `[${slotLabel}] 정확한 모델명: "${exactName}" | DB카테고리: ${item.category}`,
  ];
  if (isDacAmpDapCategory(item.category) || options?.forceOutputSpecs) {
    const specs = formatDacAmpSpecsForPrompt(item);
    let specLine = `  구동방식/등급:${specs.driveGrade} | Chipset:${specs.chipset} | Rk:${specs.rk} | Vrms(밸런스):${specs.vrms32} | Vrms(싱글엔드):${specs.vrms300}`;
    const hasExtraSpec =
      specs.output !== '-' ||
      specs.topology !== '-' ||
      specs.outputZ !== '-' ||
      specs.gain !== '-';
    if (hasExtraSpec) {
      specLine += ` | 출력:${specs.output} | 토폴로지:${specs.topology} | 출력임피던스:${specs.outputZ} | 게인:${specs.gain}`;
    }
    lines.push(specLine);
  }
  const traitLine = formatComboTraitLine(item);
  if (traitLine) {
    lines.push(`  ${traitLine}`);
  }
  return lines.join('\n');
}

export type ComboPathLinks = {
  source_media?: string | null;
  source_link?: string | null;
  device_link?: string | null;
};

function trimPathLink(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

function hasAnyComboPathLink(links?: ComboPathLinks | null): boolean {
  if (!links) return false;
  return Boolean(
    trimPathLink(links.source_media) ||
      trimPathLink(links.source_link) ||
      trimPathLink(links.device_link),
  );
}

function buildSourceMediaRuleLine(media: string): string | null {
  if (!media) return null;
  const analogNote =
    media === 'LP' || media === 'Cassette'
      ? ' 아날로그 매체 특성(노이즈·대역·다이나믹)을 고려할 것.'
      : '';
  return `- 소스 재생 매체: ${media}.${analogNote}`;
}

const SOURCE_LINK_PREFIX = '- 소스→기기 1 연결: ';
const DUAL_CHAIN_HEADER = '[신호 경로 해석 규칙 — 2기기 조합]';
const SOURCE_INCLUSIVE_HEADER = '[신호 경로 해석 규칙 — 소스 포함 조합]';
const BT_DEVICE_LINK_LINE = '- 기기 간 연결: 블루투스(무선).';
const NO_ROLE_SWAP_LINE = '- 소스·기기 1·기기 2를 서로 역할이 바뀐 독립 앰프들로 해석하지 말 것.';

function appendLines(base: string, lines: (string | null)[]): string {
  const notes = lines.filter((line): line is string => Boolean(line));
  return notes.length > 0 ? `${base}\n${notes.join('\n')}` : base;
}

function buildSourceLinkRuleLine(sourceLink: string, sourceName: string, name1: string): string | null {
  if (!sourceLink) return null;
  if (sourceLink === 'USB' || sourceLink === '광(옵티컬)' || sourceLink === '동축') {
    return `${SOURCE_LINK_PREFIX}${sourceLink}(디지털). 소스 "${sourceName}"는 디지털 전송만 담당하고, DAC 변환은 기기 1 "${name1}"이 담당.`;
  }
  if (sourceLink === '아날로그 라인아웃') {
    return `${SOURCE_LINK_PREFIX}아날로그 라인아웃. 소스 "${sourceName}"의 DAC·아날로그 음색이 반영됨.`;
  }
  if (sourceLink === '포노 아웃') {
    return `${SOURCE_LINK_PREFIX}포노 아웃. 소스 "${sourceName}"는 포노 레벨(RIAA 미보정) 신호를 출력하므로 기기 1 "${name1}"이 포노 앰프(증폭·RIAA 보정) 역할을 하는 것으로 해석하고, 기기 1에 포노 입력이 없으면 매칭이 성립하기 어려운 점을 감안.`;
  }
  if (sourceLink === '블루투스') {
    return `${SOURCE_LINK_PREFIX}블루투스(무선). 코덱 손실 가능성을 고려.`;
  }
  if (sourceLink === 'AirPlay') {
    return `${SOURCE_LINK_PREFIX}AirPlay(무선, 최대 16bit/44.1kHz ALAC 무손실 전송). 블루투스보다 손실이 적음.`;
  }
  return `${SOURCE_LINK_PREFIX}${sourceLink}.`;
}

function buildDeviceLinkAnalogNote(deviceLink: string): string | null {
  const label =
    deviceLink === 'XLR' || deviceLink === '4.4mm to 4.4mm'
      ? `${deviceLink}(밸런스 아날로그 전송)`
      : deviceLink === 'RCA'
        ? 'RCA(아날로그 전송)'
        : null;
  if (!label) return null;
  return `- 기기 간 연결: ${label}. 기기 1 DAC → 기기 2 AMP 역할은 위와 동일.`;
}

function buildBluetoothDeviceLines(name1: string, name2: string): string {
  return `${BT_DEVICE_LINK_LINE}
- 기기 1 "${name1}": 무선 송신(동글 등)만 담당. DAC·AMP·헤드폰 구동으로 해석하지 말 것.
- 기기 2 "${name2}": DAC·AMP 모두 담당. 무선 수신→DAC→헤드폰 구동. drive·Vrms·Rk·출력 여유는 기기 2 기준으로 평가.`;
}

function buildLineOutDevice1Line(select1: Headfi, name1: string, flow: string): string {
  const role = select1.category === 'Source' ? '소스 기기(재생·라인 출력).' : 'DAC 전용.';
  return `- 기기 1 "${name1}": ${role} ${flow}`;
}

function buildAmpDevice2Line(name2: string): string {
  return `- 기기 2 "${name2}": AMP. 기기 1 라인아웃→헤드폰 구동. drive·Vrms·Rk·출력 여유는 기기 2 기준으로 평가.`;
}

function buildDualChainRoleBlock(
  select1: Headfi,
  select2: Headfi,
  deviceLink: string = '',
): string {
  const name1 = formatExactGearName(select1);
  const name2 = formatExactGearName(select2);
  if (deviceLink === '블루투스') {
    return `${DUAL_CHAIN_HEADER}
${buildBluetoothDeviceLines(name1, name2)}
- "${name1}"를 DAC로, "${name2}"를 AMP만으로 해석하지 말 것.`;
  }
  const base = `${DUAL_CHAIN_HEADER}
${buildLineOutDevice1Line(select1, name1, '디지털 입력→아날로그 라인아웃 출력만 담당. 헤드폰 직접 구동·헤드폰단 앰핑은 하지 않음.')}
${buildAmpDevice2Line(name2)}
- "${name1}"와 "${name2}"를 각각 독립 앰프 2대로 해석하거나, 기기 1을 DAC/AMP 겸용으로 가정하지 말 것.`;
  return appendLines(base, [buildDeviceLinkAnalogNote(deviceLink)]);
}

function buildSourceDeviceSoloPathRoleBlock(select1: Headfi): string {
  const name1 = formatExactGearName(select1);
  return `[신호 경로 해석 규칙 — 소스 기기 단독]
- 기기 1 "${name1}": 소스 기기로 재생과 헤드폰 직접 구동을 모두 담당. drive·Vrms·Rk·출력 여유는 기기 1 출력 기준으로 평가.
- 별도 DAC/AMP 단을 가정하지 말 것.`;
}

const DIGITAL_SOURCE_LINKS = new Set([
  'USB',
  '광(옵티컬)',
  '동축',
  '블루투스',
  'AirPlay',
  'Optical',
  'Coaxial',
  'I2S',
]);

export function isDigitalSourceLink(sourceLink: string | null | undefined): boolean {
  return DIGITAL_SOURCE_LINKS.has(trimPathLink(sourceLink));
}

function buildDigitalTransportBlock(source: Headfi, links?: ComboPathLinks | null): string {
  const media = trimPathLink(links?.source_media);
  const link = trimPathLink(links?.source_link);
  const parts = [
    `[소스 — 디지털 트랜스포트] 정확한 모델명: "${formatExactGearName(source)}"`,
    '역할: 디지털 트랜스포트 (내장 DAC·앰프 미사용, 음색 영향 없음)',
  ];
  if (media) parts.push(`재생 매체: ${media}`);
  if (link) parts.push(`연결: ${link}`);
  return parts.join(' | ');
}

function buildSourceGearSpecBlock(source: Headfi): string {
  const slotLabel =
    source.category === 'DAP'
      ? '소스 — DAP(재생·출력, 헤드폰 구동 주체 아님)'
      : '소스 — 재생·출력(헤드폰 구동 주체 아님)';
  const lines = [buildComboGearSpecBlock(source, slotLabel)];
  const scoresBlock = buildHeadfiSoundScoresPromptBlock(source);
  if (scoresBlock) lines.push(`  ${scoresBlock.replace(/\n/g, '\n  ')}`);
  const ai = source.ai_sound_analysis?.trim();
  if (ai) lines.push(`  청음 AI 분석: ${ai}`);
  return lines.join('\n');
}

function buildSourceInclusivePathRoleBlock(
  source: Headfi,
  select1: Headfi,
  select2: Headfi | null,
  links?: ComboPathLinks | null,
): string {
  const sourceName = formatExactGearName(source);
  const name1 = formatExactGearName(select1);
  const name2 = select2 ? formatExactGearName(select2) : null;
  const dapNote =
    source.category === 'DAP'
      ? ' DAP는 재생·디지털/아날로그 출력을 담당하는 소스로만 보고, 헤드폰 구동 주체·최종 앰프로 해석하지 말 것.'
      : '';
  const media = trimPathLink(links?.source_media);
  const sourceLink = trimPathLink(links?.source_link);
  const deviceLink = trimPathLink(links?.device_link);
  const digitalTransport = isDigitalSourceLink(sourceLink);
  const extraLines = [
    buildSourceMediaRuleLine(media),
    buildSourceLinkRuleLine(sourceLink, sourceName, name1),
    digitalTransport
      ? `- 소스 "${sourceName}"의 내장 DAC·앰프·아날로그 출력단은 사용되지 않으므로 소스의 음색·질감·배음·온기를 평가·언급하지 말 것. 음색은 기기 1·기기 2만 기준으로 판단.`
      : null,
  ];
  const chain = name2 ? `기기 1 "${name1}" → 기기 2 "${name2}"` : `기기 1 "${name1}"`;
  const header = `${SOURCE_INCLUSIVE_HEADER}
- 신호 경로: 소스 "${sourceName}" → ${chain} → 헤드폰/이어폰.
- 소스 "${sourceName}": 재생·출력 담당.${dapNote} drive·Vrms·Rk·헤드폰 구동력은 소스 기준으로 평가하지 말 것.`;
  const select1IsSourceDevice = select1.category === 'Source';
  const keepNotes = hasAnyComboPathLink(links) || select1IsSourceDevice;

  if (name2 != null) {
    if (deviceLink === '블루투스') {
      return `${appendLines(header, extraLines)}
${buildBluetoothDeviceLines(name1, name2)}
${NO_ROLE_SWAP_LINE}`;
    }
    const base = `${header}
${buildLineOutDevice1Line(select1, name1, '소스 출력→아날로그 라인아웃. 헤드폰 직접 구동은 하지 않음.')}
${buildAmpDevice2Line(name2)}
${NO_ROLE_SWAP_LINE}`;
    if (!keepNotes) return base;
    return appendLines(base, [...extraLines, buildDeviceLinkAnalogNote(deviceLink)]);
  }

  const device1SoloLine = select1IsSourceDevice
    ? `- 기기 1 "${name1}": 소스 기기로 재생과 헤드폰 직접 구동을 담당. drive는 기기 1 출력 기준으로 평가.`
    : `- 기기 1 "${name1}": 소스 이후 단에서 헤드폰 구동·음색을 담당. drive는 기기 1 기준으로 평가.`;
  const base = `${header}
${device1SoloLine}
- 소스를 최종 헤드폰 앰프로 해석하지 말 것.`;
  if (!keepNotes) return base;
  return appendLines(base, extraLines);
}

function buildComboDisplayName(
  select1: Headfi,
  select2: Headfi | null,
  source: Headfi | null = null,
  links?: ComboPathLinks | null,
): string {
  const name1 = formatExactGearName(select1);
  const suffix = formatComboConnectionSuffix(links ?? {});
  const prefix = source ? `${formatExactGearName(source)} (${source.category}) → ` : '';
  if (!select2) {
    return `${prefix}${name1} (${select1.category})${suffix}`;
  }
  const name2 = formatExactGearName(select2);
  if (trimPathLink(links?.device_link) === '블루투스') {
    return `${prefix}${name1} (TX) → ${name2} (DAC/AMP)${suffix}`;
  }
  return `${prefix}${name1} (DAC) → ${name2} (AMP)${suffix}`;
}

export function buildComboBaseForPrompt(
  select1: Headfi,
  select2: Headfi | null,
  source: Headfi | null = null,
  links?: ComboPathLinks | null,
): {
  name: string;
  genres: string;
  combo_specs_block: string;
  has_source?: boolean;
  digital_source?: boolean;
} {
  const dualChain = select2 != null;
  const deviceLink = trimPathLink(links?.device_link);
  const deviceLinkBt = dualChain && deviceLink === '블루투스';
  const select1IsSourceDevice = select1.category === 'Source';
  const select1SlotLabel = dualChain
    ? deviceLinkBt
      ? '기기 1 — 무선 송신'
      : select1IsSourceDevice
        ? '기기 1 — 소스 기기(재생·라인 출력)'
        : '기기 1 — DAC(라인아웃 출력 전용)'
    : '기기 1';
  const blocks: string[] = [];
  const digitalSource = source != null && isDigitalSourceLink(links?.source_link);
  if (source) {
    blocks.push(digitalSource ? buildDigitalTransportBlock(source, links) : buildSourceGearSpecBlock(source));
  }
  blocks.push(
    buildComboGearSpecBlock(select1, select1SlotLabel, {
      forceOutputSpecs: select1IsSourceDevice,
    }),
  );
  if (select2) {
    blocks.push(
      buildComboGearSpecBlock(select2, deviceLinkBt ? '기기 2 — DAC·AMP' : '기기 2 — AMP'),
    );
  }
  if (source) {
    blocks.push(buildSourceInclusivePathRoleBlock(source, select1, select2, links));
  } else if (select2) {
    blocks.push(buildDualChainRoleBlock(select1, select2, deviceLink));
  } else if (select1IsSourceDevice) {
    blocks.push(buildSourceDeviceSoloPathRoleBlock(select1));
  }
  return {
    name: buildComboDisplayName(select1, select2, source, links),
    genres: '-',
    combo_specs_block: blocks.join('\n\n'),
    ...(source && !digitalSource ? { has_source: true as const } : {}),
    ...(digitalSource ? { digital_source: true as const } : {}),
  };
}

export function isMasterPairing(
  pairingComboId: string | null | undefined,
  comboId: string,
): boolean {
  const normalized = pairingComboId?.trim();
  if (!normalized) return false;
  return normalized === comboId;
}

export type MatchScoreDisplay = {
  total: number;
  isMasterPairing: boolean;
};

export function computeMatchScoreDisplay(
  drive: number,
  synergy: number,
  genre: number,
  pairingComboId: string | null | undefined,
  comboId: string,
): MatchScoreDisplay {
  return {
    total: drive + synergy + genre,
    isMasterPairing: isMasterPairing(pairingComboId, comboId),
  };
}

export function formatMatchScoreTotalLine(score: MatchScoreDisplay): string {
  if (score.isMasterPairing) {
    return `합계 ${score.total} · 마스터 페어링`;
  }
  return `합계 ${score.total}`;
}

const HARD_CAP_DRIVE_MAX = 69;
const HARD_CAP_SYNERGY_MAX = 75;

function finiteOrNull(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function isPlanarReceiver(item: Headfi): boolean {
  const type2 = item.type2?.trim() ?? '';
  if (item.category === '이어폰') return type2.split(' + ').some((part) => part.trim() === 'Planar');
  return type2 === '평판형';
}

function usedConnectorVrms(chainEnd: Headfi, receiver: Headfi): number | null {
  const connector = receiver.connector?.trim() ?? '';
  const bal = finiteOrNull(chainEnd.vrms_bal);
  const single = finiteOrNull(chainEnd.vrms_single);
  if (connector === '3.5mm' || connector === '6.35mm') {
    return single ?? (bal != null ? bal / 2 : null);
  }
  if (connector.includes('밸런스') || connector === 'XLR4') return bal;
  return null;
}

function chainTraitSum(chain: Headfi[], key: 'trait_warmth' | 'trait_brightness'): number | null {
  const values = chain.map((item) => finiteOrNull(item[key])).filter((v): v is number => v != null);
  if (values.length === 0) return null;
  return Math.max(-2, Math.min(2, values.reduce((acc, v) => acc + v, 0)));
}

export function applyMatchScoreHardCaps<T extends { drive: number; synergy: number }>(
  score: T,
  chain: Headfi[],
  receiver: Headfi,
): T {
  let { drive, synergy } = score;
  const chainEnd = chain[chain.length - 1];

  const impedance = finiteOrNull(receiver.impedance);
  const demanding = isPlanarReceiver(receiver) || (impedance != null && impedance >= 150);
  if (demanding && chainEnd) {
    const lowPower = chainEnd.amp_type?.includes('저전력 효율형') === true;
    const vrms = usedConnectorVrms(chainEnd, receiver);
    if (lowPower || (vrms != null && vrms < 2)) drive = Math.min(drive, HARD_CAP_DRIVE_MAX);
  }

  const chainB = chainTraitSum(chain, 'trait_brightness');
  const candW = finiteOrNull(receiver.trait_warmth);
  const candB = finiteOrNull(receiver.trait_brightness);

  if (chainB != null && candB != null && chainB >= 1 && candB >= 1) {
    synergy = Math.min(synergy, HARD_CAP_SYNERGY_MAX);
  }

  // 웜-다크 캡: 체인 합산이 아니라 DAC·AMP 각 기기가 개별적으로 따뜻+어두울 때만.
  // 투명 DAC(예: W0/B0) + Class A 웜 앰프처럼 한쪽만 어두운 체인은 제외.
  const candWarmDark = isIndividuallyWarmDark(candW, candB);
  if (candWarmDark && isExtremeWarmDarkChain(chain)) {
    synergy = Math.min(synergy, HARD_CAP_SYNERGY_MAX);
  }

  return { ...score, drive, synergy };
}

function isIndividuallyWarmDark(warmth: number | null, brightness: number | null): boolean {
  return warmth != null && brightness != null && warmth >= 1 && brightness <= -1;
}

function isExtremeWarmDarkChain(chain: Headfi[]): boolean {
  const scored = chain
    .map((item) => ({
      warmth: finiteOrNull(item.trait_warmth),
      brightness: finiteOrNull(item.trait_brightness),
    }))
    .filter((t) => t.warmth != null && t.brightness != null);
  const minKnown = chain.length >= 2 ? 2 : 1;
  if (scored.length < minKnown) return false;
  return scored.every((t) => isIndividuallyWarmDark(t.warmth, t.brightness));
}
