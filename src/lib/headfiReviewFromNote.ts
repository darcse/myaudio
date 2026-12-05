import { summarizeHeadfiReviewFromNote } from '@/lib/gemini';
import { buildReviewNoteExcerpt, extractSourcesFromNote } from '@/lib/headfiNotes';
import {
  parseHeadfiReviewSources,
  truncateReviewSummary,
  type HeadfiReviewSource,
} from '@/lib/headfiReviewSources';

export async function generateReviewFromNote(
  content: string,
): Promise<{ summary: string; sources: HeadfiReviewSource[] } | null> {
  const excerpt = buildReviewNoteExcerpt(content);
  const generated = await summarizeHeadfiReviewFromNote(excerpt);
  if (!generated) return null;
  return {
    summary: truncateReviewSummary(generated.summary),
    sources: parseHeadfiReviewSources(extractSourcesFromNote(content)),
  };
}
