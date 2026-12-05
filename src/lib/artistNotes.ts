import type { SupabaseClient } from '@supabase/supabase-js';
import { splitMarkdownSections, stripTrailingUrlPunctuation, stripYamlFrontmatter } from '@/lib/headfiNotes';

export type ArtistNoteRow = {
  slug: string;
  content: string;
};

export type ArtistNoteSource = {
  title: string;
  url: string;
};

export type ArtistNoteSection = {
  title: string;
  body: string;
};

export type ParsedArtistNote = {
  nameEn: string | null;
  nameKo: string | null;
  summary: string | null;
  sections: ArtistNoteSection[];
  sources: ArtistNoteSource[];
};

const HIDDEN_SECTION_TITLES = new Set(['메모', '연결된 앨범', '출처']);

export function normalizeArtistNoteKey(name: string): string {
  return name.trim().toLowerCase();
}

function unquoteFrontmatterValue(raw: string): string {
  const value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1).trim();
  }
  return value;
}

function parseFrontmatterFields(content: string): {
  nameEn: string | null;
  nameKo: string | null;
  summary: string | null;
} {
  const text = content.replace(/^\uFEFF/, '');
  if (!text.startsWith('---')) {
    return { nameEn: null, nameKo: null, summary: null };
  }
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return { nameEn: null, nameKo: null, summary: null };
  }

  let nameEn: string | null = null;
  let nameKo: string | null = null;
  let summary: string | null = null;

  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const sep = line.indexOf(':');
    if (sep <= 0) continue;
    const key = line.slice(0, sep).trim();
    const value = unquoteFrontmatterValue(line.slice(sep + 1));
    if (!value) continue;
    if (key === 'name_en') nameEn = value;
    else if (key === 'name_ko') nameKo = value;
    else if (key === 'summary') summary = value;
  }

  return { nameEn, nameKo, summary };
}

export function cleanArtistNoteMarkdown(body: string): string {
  return body
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/<span\b[^>]*>([\s\S]*?)<\/span>/gi, '$1')
    .replace(/\[(\d+)\](?!\()/g, '')
    .replace(/(\S)[ \t]{2,}/g, '$1 ')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

function extractArtistNoteSources(content: string): ArtistNoteSource[] {
  const sections = splitMarkdownSections(content);
  const sourceSection = sections.find((section) => section.title === '출처');
  if (!sourceSection) return [];

  const sources: ArtistNoteSource[] = [];
  const seen = new Set<string>();

  for (const rawLine of sourceSection.body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || !/^\[\d+\]\s+/.test(line)) continue;
    const urlMatch = line.match(/https?:\/\/[^\s<>"|]+/);
    if (!urlMatch || urlMatch.index == null) continue;
    const url = stripTrailingUrlPunctuation(urlMatch[0]);
    if (seen.has(url)) continue;
    seen.add(url);

    const title = line
      .slice(0, urlMatch.index)
      .replace(/^\[\d+\]\s+/, '')
      .replace(/\|/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    sources.push({ title: title || url, url });
  }

  return sources;
}

export function parseArtistNote(content: string): ParsedArtistNote {
  const { nameEn, nameKo, summary } = parseFrontmatterFields(content);
  const body = stripYamlFrontmatter(content);
  const sections = splitMarkdownSections(body)
    .filter((section) => !HIDDEN_SECTION_TITLES.has(section.title))
    .map((section) => ({
      title: section.title,
      body: section.body.trim(),
    }))
    .filter((section) => section.body.length > 0);

  return {
    nameEn,
    nameKo,
    summary,
    sections,
    sources: extractArtistNoteSources(content),
  };
}

export async function fetchArtistNote(
  supabase: SupabaseClient,
  artistName: string,
): Promise<ArtistNoteRow | null> {
  const key = normalizeArtistNoteKey(artistName);
  if (!key) return null;

  const { data, error } = await supabase
    .from('artist_notes')
    .select('slug, content')
    .overlaps('match_keys', [key])
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('[artistNotes] fetchArtistNote failed', error);
    return null;
  }
  if (!data) return null;

  const slug = typeof data.slug === 'string' ? data.slug : '';
  const content = typeof data.content === 'string' ? data.content : '';
  if (!slug || !content.trim()) return null;
  return { slug, content };
}
