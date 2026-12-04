const GEMINI_3_5_FLASH_LITE = 'gemini-3.5-flash-lite';
const GEMINI_3_8_FLASH = 'gemini-3.8-flash';
const GPT_5_4_MINI = 'gpt-5.4-mini';
const CLAUDE_SONNET_5_5 = 'claude-sonnet-5-5';

export const AI_MODELS = {
  gemini: GEMINI_3_5_FLASH_LITE,
  geminiMatchScore: GEMINI_3_8_FLASH,
  geminiReviewFromNote: GEMINI_3_8_FLASH,
  openaiArtistBio: GPT_5_4_MINI,
  anthropicHeadfi: CLAUDE_SONNET_5_5,
  anthropicLyricsTranslate: CLAUDE_SONNET_5_5,
} as const;

export function resolveGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || AI_MODELS.gemini;
}

export function resolveGeminiMatchScoreModel(): string {
  return process.env.GEMINI_MATCH_SCORE_MODEL?.trim() || AI_MODELS.geminiMatchScore;
}

export function resolveGeminiReviewFromNoteModel(): string {
  return process.env.GEMINI_REVIEW_NOTE_MODEL?.trim() || AI_MODELS.geminiReviewFromNote;
}

export function resolveOpenAIArtistBioModel(): string {
  return process.env.OPENAI_ARTIST_BIO_MODEL?.trim() || AI_MODELS.openaiArtistBio;
}

export function resolveAnthropicHeadfiModel(): string {
  return process.env.ANTHROPIC_HEADFI_MODEL?.trim() || AI_MODELS.anthropicHeadfi;
}

export function resolveAnthropicLyricsTranslateModel(): string {
  return (
    process.env.ANTHROPIC_LYRICS_TRANSLATE_MODEL?.trim() ||
    process.env.ANTHROPIC_HEADFI_MODEL?.trim() ||
    AI_MODELS.anthropicLyricsTranslate
  );
}

export type AnthropicThinkingOff = { type: 'disabled' } | { type: 'between_tools' };

export function resolveAnthropicThinkingOff(model: string): AnthropicThinkingOff {
  const id = model.trim().toLowerCase();
  if (id.includes('claude-sonnet-5-5')) {
    return { type: 'between_tools' };
  }
  return { type: 'disabled' };
}
