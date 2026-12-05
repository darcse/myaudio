import type { SupabaseClient } from '@supabase/supabase-js';
import type { HeadfiReviewSource } from '@/lib/headfiReviewSources';

export type HeadfiNoteSection = {
  title: string;
  body: string;
};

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

export function stripYamlFrontmatter(content: string): string {
  const text = content.replace(/^\uFEFF/, '');
  if (!text.startsWith('---')) return text;
  const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  if (!match) return text;
  return text.slice(match[0].length);
}

export function splitMarkdownSections(content: string): HeadfiNoteSection[] {
  const text = stripYamlFrontmatter(content);
  const lines = text.split(/\r?\n/);
  const sections: HeadfiNoteSection[] = [];
  let currentTitle = '';
  let currentBody: string[] = [];

  const flush = () => {
    if (!currentTitle) {
      currentBody = [];
      return;
    }
    sections.push({
      title: currentTitle,
      body: currentBody.join('\n').trim(),
    });
    currentBody = [];
  };

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      flush();
      currentTitle = heading[1].trim();
      continue;
    }
    if (currentTitle) currentBody.push(line);
  }
  flush();
  return sections;
}

export function findSectionBody(
  sections: HeadfiNoteSection[],
  match: (title: string) => boolean,
): string | null {
  const section = sections.find((row) => match(row.title));
  const body = section?.body.trim();
  return body ? body : null;
}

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

export function stripTrailingUrlPunctuation(url: string): string {
  return url.replace(/[.,;:)\]]+$/g, '');
}

export function extractSourcesFromNote(content: string): HeadfiReviewSource[] {
  const body = findSectionBody(
    splitMarkdownSections(content),
    (title) => title === 'Sources' || title.startsWith('Sources'),
  );
  if (!body) return [];

  const seen = new Set<string>();
  const sources: HeadfiReviewSource[] = [];
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!/^(?:[-*]\s+)?(?:\[\d+\]|\d+[.)])\s+/.test(line)) continue;
    const urlMatch = line.match(/https?:\/\/[^\s<>"]+/);
    if (!urlMatch) continue;
    const url = stripTrailingUrlPunctuation(urlMatch[0]);
    if (seen.has(url)) continue;
    seen.add(url);
    const title = line
      .replace(urlMatch[0], ' ')
      .replace(/^(?:[-*]\s+)?(?:\[\d+\]|\d+[.)])\s+/, '')
      .replace(/\s+[—–-]+\s*$/, '')
      .replace(/^\s*[—–-]+\s+/, '')
      .replace(/\s+[—–-]+\s+(?=[—–-]|$)/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    sources.push({ title: title || url, url });
  }
  return sources;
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
