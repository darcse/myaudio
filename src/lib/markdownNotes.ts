import type { HeadfiReviewSource } from '@/lib/headfiReviewSources';

export type MarkdownNoteSection = {
  title: string;
  body: string;
};

export function extractYamlFrontmatterBlock(content: string): {
  frontmatter: string | null;
  body: string;
} {
  const text = content.replace(/^\uFEFF/, '');
  if (!text.startsWith('---')) {
    return { frontmatter: null, body: text };
  }
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { frontmatter: null, body: text };
  }
  return {
    frontmatter: match[1],
    body: text.slice(match[0].length),
  };
}

export function stripYamlFrontmatter(content: string): string {
  return extractYamlFrontmatterBlock(content).body;
}

export function splitMarkdownSections(content: string): MarkdownNoteSection[] {
  const text = stripYamlFrontmatter(content);
  const lines = text.split(/\r?\n/);
  const sections: MarkdownNoteSection[] = [];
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
  sections: MarkdownNoteSection[],
  match: (title: string) => boolean,
): string | null {
  const section = sections.find((row) => match(row.title));
  const body = section?.body.trim();
  return body ? body : null;
}

export function stripTrailingUrlPunctuation(url: string): string {
  return url.replace(/[.,;:)\]]+$/g, '');
}

export function extractNoteSources(
  content: string,
  matchSectionTitle: (title: string) => boolean,
  options?: { titleBeforeUrlOnly?: boolean },
): HeadfiReviewSource[] {
  const body = findSectionBody(splitMarkdownSections(content), matchSectionTitle);
  if (!body) return [];

  const titleBeforeUrlOnly = options?.titleBeforeUrlOnly === true;
  const seen = new Set<string>();
  const sources: HeadfiReviewSource[] = [];
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!/^(?:[-*]\s+)?(?:\[\d+\]|\d+[.)])\s+/.test(line)) continue;
    const urlMatch = line.match(/https?:\/\/[^\s<>"|]+/);
    if (!urlMatch || urlMatch.index == null) continue;
    const url = stripTrailingUrlPunctuation(urlMatch[0]);
    if (seen.has(url)) continue;
    seen.add(url);
    const title = titleBeforeUrlOnly
      ? line
          .slice(0, urlMatch.index)
          .replace(/^(?:[-*]\s+)?(?:\[\d+\]|\d+[.)])\s+/, '')
          .replace(/\|/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim()
      : line
          .replace(urlMatch[0], ' ')
          .replace(/^(?:[-*]\s+)?(?:\[\d+\]|\d+[.)])\s+/, '')
          .replace(/\|/g, ' ')
          .replace(/\s+[—–-]+\s*$/, '')
          .replace(/^\s*[—–-]+\s+/, '')
          .replace(/\s+[—–-]+\s+(?=[—–-]|$)/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
    sources.push({ title: title || url, url });
  }
  return sources;
}
