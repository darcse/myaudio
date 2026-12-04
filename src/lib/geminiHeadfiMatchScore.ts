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
  const comboSection = base.combo_specs_block?.trim()
    ? `\n[조합 구성 — 신호 경로 순서]\n${base.combo_specs_block.trim()}\n\n위 조합 스펙·[신호 경로 해석 규칙](있을 경우)과 정확한 모델명을 준수하여, 최종적으로 헤드폰/이어폰을 구동하는 유효 출력·음색·장르 적합성을 평가하세요.\n`
    : '';
  const synergyCriterion = hasSource
    ? `- synergy: 두 기기의 음색 성향이 서로 보완하거나 시너지를 내는지 (성능 점수·성향 4축·musicality·AI 분석·FR 분석이 있으면 반드시 참고. 성향은 취향 거리로만). 소스가 있으면 기기1·2가 소스의 음색·해상·성향을 잘 살리는지도 synergy에 반영`
    : `- synergy: 두 기기의 음색 성향이 서로 보완하거나 시너지를 내는지 (성능 점수·성향 4축·musicality·AI 분석·FR 분석이 있으면 반드시 참고. 성향은 취향 거리로만)`;
  const sourceEvalNotes = hasSource
    ? `\n- 소스가 있는 조합이면 기기1·2가 소스의 특성을 잘 살려주는지도 평가하고, 총평(comment)에 그 관점을 한 문장 이상 포함`
    : '';
  const commentInstruction = hasSource
    ? `각 기기에 대해 구체적 근거와 함께 2~3줄 총평 작성. 소스 특성을 살리는지에 대한 평가를 반드시 한 문장 이상 포함.`
    : `각 기기에 대해 구체적 근거와 함께 2~3줄 총평 작성.`;

  const prompt = `너는 헤드파이 전문 리뷰어이자 오디오 엔지니어야.
실제 측정 데이터, 전문 리뷰, 유저 평가를 참고해서 아래 기기 조합의 궁합을 분석해줘.

[기준 조합] ${base.name}${comboSection}
[기준 조합 요약] 추천장르:${base.genres}${dacBaseSpecs}${baseListeningBlocks}${candidateSection}
[후보 기기 목록]
id|기기명|형식|연결단자|정합임피던스(Rk) 또는 헤드폰Ω|감도|Vrms(밸런스)|Vrms(싱글엔드)|저역|중역|고역|musicality|warmth|brightness|vocal|decay
${list}
연결단자=헤드폰/이어폰 입력 단자(없으면 '-'). 형식=type1/type2(예: 오픈형/평판형, 없으면 '-'). 저역=양감·깊이·컨트롤 평균, 중역=밀도감, 고역=공기감·부드러움 평균. musicality는 1~10 품질. warmth/brightness/vocal/decay는 성향 -2~+2(0=중립, '-'=모름). 성향은 우열이 아니라 시너지 힌트다.

공통 기준: 무난한 조합의 기준점은 75점. 90점 이상은 구체적 근거(스펙 수치·성향 보완)가 있을 때만. 단점(cons)을 먼저 쓰고 그에 맞게 감점할 것.

각 후보 기기와의 조합을 아래 기준으로 100점 만점 평가:
- drive: 해당 DAC/AMP/DAP가 헤드폰을 충분히 구동할 수 있는지 (정합 임피던스 Rk, Vrms(밸런스)·Vrms(싱글엔드), 헤드폰 임피던스·감도·연결 단자 매칭)
  · 92~100: 출력 여유 충분 + 출력 임피던스가 부하보다 충분히 낮음 + 체급에 맞는 전원부
  · 80~91: 볼륨은 충분하나 전원부 스케일·저역 제어 타협
  · 65~79: 소리는 나지만 헤드룸·다이내믹스 손실(저전력 앰프 + 평판형·고임피던스)
  · 64 이하: 구동 부족 또는 출력 임피던스 미스매치로 대역 왜곡
${synergyCriterion}
  · 90~98: 과잉/부족 성향을 체인이 정확히 상쇄(예: 밝은 헤드폰 + 따뜻한 체인, 저역이 퍼지는 헤드폰 + 타이트한 체인)
  · 78~86: 큰 단점 없으나 성향이 겹쳐 극적 보완 아님(중립+중립은 여기)
  · 65~77: 성향 과잉 중복(어두움+따뜻함 답답, 밝음+밝음 치찰음·피로)
  · 64 이하: 명백한 피로·밸런스 붕괴. 브랜드 이름만으로 성향을 단정하지 말고 제공된 성향 수치·분석을 우선
- genre: 조합이 특정 장르에서 강점을 보이는지
  · 90~98: 특정 핵심 장르에서 대체 불가급 강점
  · 75~88: 올라운더
  · 74 이하: 편식·표현 폭 좁음

상한 규칙(해당하면 반드시 적용):
1) 후보가 평판형이거나 임피던스 150Ω 이상이고, 헤드폰 직결 단(신호 경로 규칙상 drive 평가 대상 기기)의 구동방식이 '저전력 효율형'이거나 Vrms(밸런스)가 2V 미만이면 drive 최대 82.
2) 후보 brightness +1 이상이고 조합 기기 brightness도 +1 이상이면 synergy 최대 82.
3) 후보 감도가 높고(110dB 이상 수준) 임피던스 32Ω 이하인 이어폰에 '광대역 전력형' 직결 단이면 화이트노이즈·볼륨 미세조절 불리로 drive -5~-10.

평가 시 주의사항:
- 정합 임피던스(Rk), Vrms(밸런스), Vrms(싱글엔드), 헤드폰 임피던스/감도 수치를 반드시 고려해서 drive 점수 산정 (값이 '-'이면 해당 항목 없이 판단)
- DAC/AMP/DAP의 Vrms(밸런스)·Vrms(싱글엔드) 값이 있으면 후보의 연결 단자에 맞는 값을 사용. 싱글엔드(3.5mm·6.35mm) 단자면 Vrms(싱글엔드)를 쓰고, 싱글엔드 값이 없으면 밸런스 대비 절반 이하로 감안해 drive 평가. 단자가 '-'이면 이 항목 없이 판단
- 헤드폰/이어폰의 청음 평가 점수·AI 분석·FR 그래프 분석${hasHpListeningContext ? '을 위 컨텍스트에서' : '이 있으면'} synergy·genre 판단에 반영
- 음색이 겹치면 synergy 낮게, 상호 보완이면 높게${sourceEvalNotes}
- 학습된 리뷰·측정 지식을 바탕으로 판단
- 기준 조합·후보 기기 언급 시 프롬프트의 "정확한 모델명"·후보 목록의 기기명을 DB 등록값 그대로 인용. Studio/Pro/Evo/II 등 접미사가 다른 유사 모델과 혼동·축약·대체 금지

${commentInstruction}
응답은 cons(단점·리스크 근거) → pros(장점 근거) → drive/synergy/genre → comment 순으로 작성. cons/pros는 채점 근거용이며 comment는 2~3줄 총평.`;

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
      maxOutputTokens: 2048,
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
