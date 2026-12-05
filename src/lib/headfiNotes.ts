import type { SupabaseClient } from '@supabase/supabase-js';
import type { HeadfiReviewSource } from '@/lib/headfiReviewSources';
import {
  extractNoteSources,
  findSectionBody,
  splitMarkdownSections,
} from '@/lib/markdownNotes';

export type HeadfiNoteRow = {
  content: string;
  synced_at: string;
};

const REVIEW_SECTION_MATCHERS: Array<(title: string) => boolean> = [
  (title) => title === '한줄 요약' || title.startsWith('한줄 요약'),
  (title) => title.startsWith('소리 성향과 기능'),
  (title) => title.startsWith('국내외 평가') || title.startsWith('국내 평가'),
  (title) => title.startsWith('장점과 주의점'),
  (title) => title.startsWith('어떤 사용자에게 맞나'),
  (title) => title === '결론' || title.startsWith('결론 '),
];

export function buildReviewNoteExcerpt(content: string): string {
  const sections = splitMarkdownSections(content);
  const used = new Set<string>();
  const parts: string[] = [];

  for (const match of REVIEW_SECTION_MATCHERS) {
    for (const section of sections) {
      if (used.has(section.title) || !match(section.title)) continue;
      const body = section.body.trim();
      if (!body) continue;
      used.add(section.title);
      parts.push(`## ${section.title}\n${body}`);
    }
  }

  return parts.join('\n\n').trim();
}

export function extractUnconfirmedItems(content: string): string | null {
  return findSectionBody(splitMarkdownSections(content), (title) =>
    title.startsWith('확인되지 않은 항목'),
  );
}

export function extractSourcesFromNote(content: string): HeadfiReviewSource[] {
  return extractNoteSources(
    content,
    (title) => title === 'Sources' || title.startsWith('Sources'),
  );
}

export async function fetchHeadfiNote(
  supabase: SupabaseClient,
  headfiId: number,
): Promise<HeadfiNoteRow | null> {
  const { data, error } = await supabase
    .from('headfi_notes')
    .select('content, synced_at')
    .eq('headfi_id', headfiId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'headfi_notes query failed');
  }
  if (!data) return null;
  const content = typeof data.content === 'string' ? data.content : '';
  if (!content.trim()) return null;
  const syncedAt =
    typeof data.synced_at === 'string'
      ? data.synced_at
      : data.synced_at != null
        ? String(data.synced_at)
        : '';
  if (!syncedAt) return null;
  return { content, synced_at: syncedAt };
}
