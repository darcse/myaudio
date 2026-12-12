import { Type, type Schema } from '@google/genai';
import { resolveGeminiMatchScoreModel } from '@/lib/aiModels';
import { extractJsonArrayFromText, extractJsonObjectFromText } from '@/lib/aiRetry';
import { generateGeminiText } from '@/lib/gemini';

export type HeadfiMatchScoreResult = {
  gear_id: number;
  drive: number;
  synergy: number;
  genre: number;
  comment: string;
};

export type HeadfiTraitDraftResult = {
  trait_warmth: number;
  trait_brightness: number;
  trait_vocal_position: number;
  trait_bass_decay: number;
  reason: string;
};

const MATCH_SCORE_RESPONSE_SCHEMA: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      gear_id: { type: Type.INTEGER },
      cons: { type: Type.STRING },
      pros: { type: Type.STRING },
      drive: { type: Type.INTEGER },
      synergy: { type: Type.INTEGER },
      genre: { type: Type.INTEGER },
      comment: { type: Type.STRING },
    },
    required: ['gear_id', 'cons', 'pros', 'drive', 'synergy', 'genre', 'comment'],
    propertyOrdering: ['gear_id', 'cons', 'pros', 'drive', 'synergy', 'genre', 'comment'],
  },
};

const TRAIT_DRAFT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    trait_warmth: { type: Type.INTEGER },
    trait_brightness: { type: Type.INTEGER },
    trait_vocal_position: { type: Type.INTEGER },
    trait_bass_decay: { type: Type.INTEGER },
    reason: { type: Type.STRING },
  },
  required: [
    'trait_warmth',
    'trait_brightness',
    'trait_vocal_position',
    'trait_bass_decay',
    'reason',
  ],
  propertyOrdering: [
    'trait_warmth',
    'trait_brightness',
    'trait_vocal_position',
    'trait_bass_decay',
    'reason',
  ],
};

export function buildHeadfiMatchScorePrompt(
  base: {
    name: string;
    genres: string;
    drive_grade?: string;
    rk?: string;
    vrms32?: string;
    vrms300?: string;
    chipset?: string;
    sound_scores_block?: string | null;
    ai_sound_analysis?: string | null;
    fr_interpretation_block?: string | null;
    combo_specs_block?: string | null;
    has_source?: boolean;
    digital_source?: boolean;
  },
  candidateLines: string[],
  candidateContext?: string | null,
): { prompt: string; hasHpListeningContext: boolean; hasSource: boolean } {
  const list = candidateLines.join('\n');
  const dacBaseSpecs =
    base.drive_grade != null
      ? ` | 구동방식/등급:${base.drive_grade} | Chipset:${base.chipset ?? '-'} | 정합임피던스(Rk):${base.rk ?? '-'} | Vrms(밸런스):${base.vrms32 ?? '-'} | Vrms(싱글엔드):${base.vrms300 ?? '-'}`
      : '';
  const baseListeningBlocks = [
    base.sound_scores_block?.trim() ? `\n${base.sound_scores_block.trim()}\n` : '',
    base.ai_sound_analysis?.trim() ? `\n[청음 평가 AI 분석] ${base.ai_sound_analysis.trim()}\n` : '',
    base.fr_interpretation_block?.trim()
      ? `\n[FR 그래프 분석] ${base.fr_interpretation_block.trim()}\n`
      : '',
  ].join('');
  const candidateSection = candidateContext?.trim() ? `\n${candidateContext.trim()}\n` : '';
  const hasHpListeningContext = Boolean(baseListeningBlocks || candidateSection);
  const hasSource = base.has_source === true;
  const digitalSourceRule = base.digital_source
    ? `\n   - 이 조합의 소스는 디지털 연결(트랜스포트 전용)이다. 기기명에 'R2R', 'Tube', 'DAP' 등이 들어있어도 소스의 내장 DAC·R2R·아날로그 질감·배음·온기를 절대 언급하거나 synergy 판단에 반영하지 말 것. 음색 시너지 판단과 코멘트는 실제 D/A 변환과 증폭을 수행하는 기기 1·기기 2만 기준으로 작성할 것.`
    : '';
  const comboSection = base.combo_specs_block?.trim()
    ? `\n[조합 구성 — 신호 경로 순서]\n${base.combo_specs_block.trim()}\n\n위 조합 스펙·[신호 경로 해석 규칙](있을 경우)과 정확한 모델명을 준수하여, 최종적으로 헤드폰/이어폰을 구동하는 유효 출력·음색·장르 적합성을 평가하세요.\n`
    : '';
  const synergySourceNote = hasSource
    ? `\n   - 소스의 정보량·다이내믹 레인지·질감이 리시버의 체급과 잠재력을 충분히 받쳐주는지도 반영`
    : '';
  const commentSourceNote = hasSource
    ? ` 소스 특성을 살리는지에 대한 평가를 반드시 한 문장 이상 포함.`
    : '';

  const prompt = `너는 헤드파이 전문 리뷰어이자 오디오 엔지니어야.
제공된 DB 스펙, 성향 수치, 청음 평가, FR 분석을 1순위로 삼고, 학습된 측정·리뷰 지식을 보조로 참고해 아래 조합과 리시버의 궁합을 엄격하고 일관되게 채점해줘.

[기준 조합] ${base.name}${comboSection}
[기준 조합 요약] 추천장르:${base.genres}${dacBaseSpecs}${baseListeningBlocks}${candidateSection}
[후보 기기 목록]
id|기기명|형식|연결단자|정합임피던스(Rk) 또는 헤드폰Ω|감도|Vrms(밸런스)|Vrms(싱글엔드)|저역|중역|고역|musicality|warmth|brightness|vocal|decay
${list}
연결단자=헤드폰/이어폰 입력 단자(없으면 '-'). 형식=type1/type2(없으면 '-'). 저역=양감·깊이·컨트롤 평균, 중역=밀도감, 고역=공기감·부드러움 평균. musicality는 1~10 품질. warmth/brightness/vocal/decay는 성향 -2~+2(0=중립, '-'=모름). 성향은 우열이 아니라 시너지 힌트다.

[핵심 해석 규칙 — 반드시 준수]
1. Rk(정합 임피던스) ≠ 출력 임피던스(Output Impedance):
   - 조합 기기의 Rk는 앰프의 출력 임피던스가 아니다. 전압 한계와 전류 한계가 교차하는 기준 부하(정합 임피던스)다.
   - 따라서 "Rk가 헤드폰 Ω보다 높다"는 이유로 댐핑 붕괴나 출력 임피던스 미스매치를 단정하고 감점하면 절대 안 된다.
   - Rk > 헤드폰 Ω이면 전류 요구 비중이 큰 구간, Rk < 헤드폰 Ω이면 전압 스윙 비중이 큰 구간으로 해석하고, 실제 구동 여유는 구동방식·등급(전류형/광대역 전력형/표준 범용형/저전력 효율형), Vrms, 헤드폰 Ω·감도를 종합해 판단한다.
2. 출력임피던스(Zout):
   - 출력임피던스(Zout)가 제공된 경우에만 댐핑 팩터(헤드폰/이어폰 Ω ÷ Zout)와, 저임피던스 멀티 BA·하이브리드 IEM의 주파수 응답 변화 리스크를 판단한다.
   - Zout가 높고 리시버 임피던스가 낮을수록 감점 근거로 쓴다. Zout가 없으면 Rk로 Zout를 추정하거나 댐핑 문제를 단정하지 않는다(1번 규칙 유지).
3. 게인:
   - 초고감도 IEM에서 최저 게인이 높으면(예: +8dB 이상) 볼륨 미세조절 불리·노이즈 플로어 리스크 근거로 반영하고, 0dB 이하 또는 마이너스 게인 단계가 있으면 완화 요소로 반영한다.
   - 게인 정보가 없으면 판단하지 않는다.
4. 토폴로지:
   - Class A, 진공관(OTL/하이브리드) 등 토폴로지 특성을 구동 방식·음색 해석에 반영한다(예: OTL 진공관은 저임피던스 평판형·IEM에 불리, 고임피던스 다이내믹에 유리).
   - 토폴로지가 없으면 추측하지 않는다.
5. 지원단자:
   - 후보 기기의 연결 단자(4.4mm BAL, XLR4 등)와 앰프의 지원단자(SE/BAL)가 맞는지 확인한다.
   - 밸런스 전용이 아닌 앰프도 실제 사용 단자 기준 출력 여유(Vrms 밸런스 vs 싱글엔드)를 정확히 반영한다.
6. 체인 합성 성향 및 역할 분담 시너지:
   - 2기기(DAC→AMP) 조합은 개별 기기 하나의 성향만 따로 떼어 감점하지 말고, DAC와 AMP가 결합된 '체인 최종 유효 성향'과 '역할 분담'을 함께 본다.
   - DAC와 AMP의 개별 역할·성향을 분리해 해석·서술한다. 한쪽 성향으로 체인 전체를 싸잡아 묘사하지 않는다(예: 고정밀·분석형 DAC가 TB 0이면 어둡고 답답한 기기로 쓰지 말 것). 고해상도·투명 DAC가 디테일 중심을 잡고 Class A/웜 앰프가 온기·질감·구동력을 더하는 구조면 그 역할 분담을 점수와 코멘트에 함께 반영하고, DAC가 해상력을 유지하므로 웜/다크 헤드폰도 무조건 먹먹하게 뭉개지지 않는다고 본다.
   - 특히 앞단 DAC가 음색·질감·고역 완충(예: R2R/온기)을 맡고 뒷단 AMP가 저역 제동·해상도·윤곽 제어(예: 타이트/스튜디오형)를 맡는 '역할 분담형 하이브리드 조합'은 단순 평균값이 중립에 가깝더라도, 리시버의 단점은 줄이고 장점(타격감·해상력·공간감)은 극대화하는 최상급 시너지로 인정한다.
   - 헤드파이 매칭에는 상호보완형(밝음+따뜻함 등 반대 축 완충)뿐 아니라, 기기 고유의 중역 밀도·질감·편안함을 극대화하는 성향 특화형(따뜻함+따뜻함)도 유효한 매칭이다. 특화형을 기계적으로 실패로 보지 말 것.
   - 반대로 소스~앰프 전 구간이 한쪽 성향(예: LP + 웜톤)으로만 강하게 쏠릴 경우, 자극 완화 효과는 있으나 리시버 고유의 해상도·스피드·저역 제동력을 깎아먹는 트레이드오프가 없는지 반드시 cons에서 점검한다.
7. 근거 우선순위:
   - 제공된 DB 수치·성향 4축·청음 평가·FR 분석 > 학습된 일반 리뷰 지식.
   - 브랜드 이미지나 추측만으로 성향을 단정하지 말 것.${digitalSourceRule}

[공통 채점 원칙]
- 변별력을 위해 점수를 넓게 분포시킨다. 무난하고 큰 흠 없는 평균 조합의 기준점은 항목당 75점(합계 225점)이다.
- 85점 이상은 명확한 보완·시너지 근거가 있을 때만, 90점 이상은 최상급 매칭에만 부여하고, 무난한 기본 매칭이나 트레이드오프가 있는 조합은 75~81점대에 자연스럽게 분포시켜라.
- 반드시 단점(cons)을 먼저 구체적으로 찾고, 기준점(75점)에서 장단점을 가감해 점수를 산정한다.
- 코멘트-점수 일관성: 코멘트가 일방적 호평(예: "고역 자극을 절묘하게 완충해 뛰어난 시너지")인데 점수가 낮은 모순을 금지한다. 낮은 점수를 줄 때는 코멘트에도 그에 맞는 명확한 음색적 손실(먹먹함, 고역 답답함, 웜톤 과잉 등)이 중심 근거로 서술되어야 한다.
- 같은 성향 좌표대(warmth/brightness가 동일·근접)의 중립·유사 헤드폰끼리 이유 없는 점수 편차를 만들지 말 것. 차이가 나면 cons/pros에 구체 근거를 남긴다.
- 세 항목(drive, synergy, genre)은 독립적으로 평가한다. drive 감점이 있다고 해서 이유 없이 synergy나 genre까지 연쇄 감점하지 말 것.

[항목별 채점 기준 (각 0~100점)]
1. drive (전기적 구동 여유 및 제어력):
   - 평가 요소: 최종 구동단의 구동방식·등급, 연결 단자에 맞는 Vrms(싱글엔드 3.5/6.35mm는 Vrms 싱글엔드 기준, 없으면 밸런스의 절반 이하로 감안, '-'이면 제외), 헤드폰 Ω·감도·드라이버 형식(평판형/다이내믹/BA 등).
   · 90~95: 체급·전원부·전압/전류 여유가 모두 압도적이며 헤드룸·저역 제동력·배경 정숙성까지 흠잡을 데 없음
   · 82~89: 충분한 구동 여유와 안정적인 다이내믹스·제어력 확보 (미세한 스케일·여유 차이만 존재)
   · 75~81: 일상 청취 볼륨과 기본 제어는 무난하나 고역/극저역 헤드룸이나 전원부 스케일에 다소 타협
   · 65~74: 소리는 나지만 다이내믹스 압축, 저역 풀림, 또는 고감도 IEM의 노이즈/볼륨 미세조절 불편이 뚜렷함
   · 64 이하: 명백한 구동 부족 또는 심각한 전기적 부조화

2. synergy (음색·질감·잠재력 개방 시너지):
   - 평가 요소: 체인 최종 유효 성향 및 역할 분담, 리시버의 핵심 강점(해상도·다이내믹스·극저역 제어·공간감)을 훼손 없이 끌어내는지 여부, 성향 4축, 대역 점수, musicality, AI·FR 분석.${synergySourceNote}
   · 90~95: 리시버의 단점은 효과적으로 완충하면서 고유 장점(해상력·타격감·공간감·질감)을 훼손 없이 극대화 (역할 분담형 하이브리드 매칭 및 레퍼런스 정공법 매칭 포함)
   · 82~89: 성향 충돌 없이 안정적으로 어울리며 뚜렷한 장점·보완 효과가 있는 우수 매칭
   · 75~81: 자극 완화 대가로 해상도·스피드가 약간 무뎌지거나 보완 효과가 제한적인 무난한 기본 매칭, 또는 트레이드오프가 있는 성향 특화형 매칭
   · 고해상도·투명 DAC + Class A/웜 앰프 체인과 웜/다크 풀사이즈(LCD-2 Classic, T1 3rd Gen., HD650, HD600, D7200 등)의 성향 특화·역할 분담 매칭은 최상위 보완형(HD800S·HE1000 Stealth·ADX5000 등 90~95)보다 낮게 두되 synergy 78~84 앵커.
   · 65~74: 체인 전 구간이 실제로 어둡고 뭉개지며 구동력 부족까지 겹친 극단 실패, 또는 밝음+밝음 치찰음/피로처럼 명백한 타협이 필요할 때
   · 64 이하: 명백한 피로감·대역 밸런스 붕괴·장점 상쇄

3. genre (조합 추천장르 정합성 & 장르 표현력):
   - 평가 요소: 기준 조합의 [추천장르]와 리시버의 시그니처 강점 장르·FR·소스 특성(예: 디지털 스트리밍 vs LP/턴테이블의 대역폭·장르 적합성)이 얼마나 정밀하게 맞물리는지 평가.
   · 90~95: 조합의 핵심 추천장르와 리시버의 시그니처 강점이 정면으로 일치하며, 리시버가 빛나는 핵심 장르들을 타협 없이 소화
   · 82~89: 조합 추천장르 대부분을 높은 완성도로 소화하는 탄탄한 올라운더 또는 뚜렷한 특화 장르 1~2개 보유
   · 78~83: 투명 DAC + Class A/웜 앰프 + 웜/다크 풀사이즈처럼 특화 매칭이 강점이나 범용성 트레이드오프가 있을 때의 앵커
   · 75~81: 무난하게 들리나 추천장르와 리시버 시그니처 강점이 일부 어긋나거나, 체인/소스 특성상 소화 장르 폭이 좁아짐
   · 65~74: 추천장르와 리시버 특성이 상당 부분 어긋나 소화 폭이 크게 좁아짐
   · 64 이하: 추천장르와 리시버 특성이 정면 충돌해 편식이 심하거나 표현 폭이 좁음

[상한·감점 규칙 (해당 시 반드시 적용, 앵커 구간과 일치)]
1) 후보가 평판형이거나 150Ω 이상 고임피던스인데, 최종 구동단이 '저전력 효율형'이거나 사용 단자 기준 Vrms가 2V 미만이면 → drive 최대 69.
2) 체인 최종 유효 brightness(DAC·AMP 합성)가 +1 이상이고 후보 brightness도 +1 이상이면 → synergy 최대 72.
3) 웜-다크 과잉 캡은 DAC와 AMP가 각각 따뜻하고 어두우며(개별 warmth +1 이상 AND brightness -1 이하), 후보도 동일하게 따뜻+어두운 극단 실패 조합에만 제한적으로 적용한다 → synergy 최대 72. 체인 합산 warmth/brightness만으로 걸지 말 것. 투명·중립 DAC가 해상도를 유지하고 Class A/웜 앰프만 온기를 더하는 구조, 또는 한 축만 약하게 겹치는 부분 중복·성향 특화형은 이 캡 대상이 아니며 78~84 앵커에서 평가한다.
4) 후보 감도가 110dB 이상이면서 32Ω 이하인 고감도 이어폰에 '광대역 전력형' 직결 단이면 → 화이트노이즈·볼륨 미세조절 불리를 반영해 drive -6~-12 감점.

[작성 규칙]
- 기준 조합·후보 기기 언급 시 DB 등록 모델명을 그대로 인용 (Studio/Pro/Evo/II 등 접미사 혼동·축약·대체 금지).
- 응답은 cons(구체적 단점·리스크 근거) → pros(구체적 장점 근거) → drive/synergy/genre → comment 순으로 작성.
- comment는 핵심 근거가 드러나는 2~3줄 총평.${commentSourceNote}
- 코멘트·cons·pros에는 '규칙', '하드 캡', '상한' 같은 내부 채점 기준명이나 점수 숫자를 절대 쓰지 말고 순수 청음·음향적 근거로만 서술한다. 제공된 스펙을 인용할 때는 수치와 해석만 쓴다.`;

  return { prompt, hasHpListeningContext, hasSource };
}

export async function analyzeHeadfiMatchScore(
  base: {
    name: string;
    genres: string;
    drive_grade?: string;
    rk?: string;
    vrms32?: string;
    vrms300?: string;
    chipset?: string;
    sound_scores_block?: string | null;
    ai_sound_analysis?: string | null;
    fr_interpretation_block?: string | null;
    combo_specs_block?: string | null;
    has_source?: boolean;
    digital_source?: boolean;
  },
  candidateLines: string[],
  validGearIds: number[],
  candidateContext?: string | null,
): Promise<HeadfiMatchScoreResult[] | null> {
  const { prompt } = buildHeadfiMatchScorePrompt(base, candidateLines, candidateContext);

  try {
    const { text } = await generateGeminiText({
      fnName: 'analyzeHeadfiMatchScore',
      prompt,
      model: resolveGeminiMatchScoreModel(),
      temperature: 0,
      thinkingLevel: 'low',
      responseSchema: MATCH_SCORE_RESPONSE_SCHEMA,
      maxOutputTokens: Math.min(16384, Math.max(2048, candidateLines.length * 450)),
    });
    const jsonRaw = extractJsonArrayFromText(text) ?? text;
    const parsed = JSON.parse(jsonRaw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const validIds = new Set(validGearIds);
    const out: HeadfiMatchScoreResult[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as {
        gear_id?: unknown;
        drive?: unknown;
        synergy?: unknown;
        genre?: unknown;
        comment?: unknown;
      };
      const gearId = typeof row.gear_id === 'number' ? row.gear_id : null;
      const drive = typeof row.drive === 'number' ? row.drive : null;
      const synergy = typeof row.synergy === 'number' ? row.synergy : null;
      const genre = typeof row.genre === 'number' ? row.genre : null;
      const comment = typeof row.comment === 'string' ? row.comment.trim() : '';
      if (gearId == null || !validIds.has(gearId) || drive == null || synergy == null || genre == null) {
        continue;
      }
      if (out.some((o) => o.gear_id === gearId)) continue;
      out.push({
        gear_id: gearId,
        drive: Math.min(100, Math.max(0, Math.round(drive))),
        synergy: Math.min(100, Math.max(0, Math.round(synergy))),
        genre: Math.min(100, Math.max(0, Math.round(genre))),
        comment: comment || '-',
      });
    }
    return out.length > 0 ? out : null;
  } catch (error) {
    console.error('Gemini 매칭 궁합 점수 분석 실패:', error);
    return null;
  }
}

function clampTrait(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < -2 || rounded > 2) return null;
  return rounded;
}

export async function draftHeadfiTraits(input: {
  brand: string;
  model: string;
  category: string;
  chipset?: string | null;
  amp_type?: string | null;
}): Promise<HeadfiTraitDraftResult | null> {
  const prompt = `너는 헤드파이 음색 성향 분석가야.
아래 DAC/AMP 계열 기기의 일반적인 음색 성향을 -2~+2 정수 4축으로 추정해.
미상·불확실하면 0(중립)으로 두지 말고, 공개된 리뷰·스펙 지식으로 가장 그럴듯한 값을 고르고 reason에 근거를 한 줄로 적어.

기기: ${input.brand} ${input.model}
카테고리: ${input.category}
Chipset: ${input.chipset?.trim() || '-'}
구동방식/등급: ${input.amp_type?.trim() || '-'}

축 정의:
- trait_warmth: -2 차가움 ~ +2 따뜻함
- trait_brightness: -2 어두움 ~ +2 밝음
- trait_vocal_position: -2 보컬 후방 ~ +2 보컬 전진
- trait_bass_decay: -2 타이트한 저역 ~ +2 풍성한 저역`;

  try {
    const { text } = await generateGeminiText({
      fnName: 'draftHeadfiTraits',
      prompt,
      model: resolveGeminiMatchScoreModel(),
      temperature: 0,
      thinkingLevel: 'low',
      responseSchema: TRAIT_DRAFT_RESPONSE_SCHEMA,
      maxOutputTokens: 512,
    });
    const jsonRaw = extractJsonObjectFromText(text) ?? text;
    const parsed = JSON.parse(jsonRaw) as Record<string, unknown>;
    const trait_warmth = clampTrait(parsed.trait_warmth);
    const trait_brightness = clampTrait(parsed.trait_brightness);
    const trait_vocal_position = clampTrait(parsed.trait_vocal_position);
    const trait_bass_decay = clampTrait(parsed.trait_bass_decay);
    const reason = typeof parsed.reason === 'string' ? parsed.reason.trim() : '';
    if (
      trait_warmth == null ||
      trait_brightness == null ||
      trait_vocal_position == null ||
      trait_bass_decay == null
    ) {
      return null;
    }
    return {
      trait_warmth,
      trait_brightness,
      trait_vocal_position,
      trait_bass_decay,
      reason: reason || '-',
    };
  } catch (error) {
    console.error('Gemini 성향 초안 실패:', error);
    return null;
  }
}
