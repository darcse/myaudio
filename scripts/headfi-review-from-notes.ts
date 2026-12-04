import { createClient } from '@supabase/supabase-js';
import { summarizeHeadfiReviewFromNote } from '../src/lib/gemini';
import {
  buildReviewNoteExcerpt,
  extractSourcesFromNote,
} from '../src/lib/headfiNotes';
import {
  parseHeadfiReviewSources,
  truncateReviewSummary,
} from '../src/lib/headfiReviewSources';

type GearRow = {
  id: number;
  brand: string | null;
  model: string | null;
  category: string | null;
  status2: string | null;
};

type NoteRow = {
  headfi_id: number;
  content: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv: string[]): { dryRun: boolean; ids: number[] | null } {
  let dryRun = false;
  let ids: number[] | null = null;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
      continue;
    }
    if (arg.startsWith('--ids=')) {
      const raw = arg.slice('--ids='.length);
      const parts = raw.split(',');
      const parsed: number[] = [];
      for (const part of parts) {
        const trimmed = part.trim();
        if (!/^\d+$/.test(trimmed)) {
          console.error(`invalid --ids item: ${part}`);
          process.exit(1);
        }
        parsed.push(Number.parseInt(trimmed, 10));
      }
      if (parsed.length === 0) {
        console.error('invalid --ids: no valid ids');
        process.exit(1);
      }
      ids = parsed;
      continue;
    }
    console.error(`unknown argument: ${arg}`);
    process.exit(1);
  }
  return { dryRun, ids };
}

function label(gear: GearRow): string {
  const brand = typeof gear.brand === 'string' ? gear.brand.trim() : '';
  const model = typeof gear.model === 'string' ? gear.model.trim() : '';
  return [brand, model].filter(Boolean).join(' ') || `id=${gear.id}`;
}

async function main() {
  const { dryRun, ids } = parseArgs(process.argv.slice(2));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  const supabase = createClient(url, key);

  let gearQuery = supabase
    .from('headfi')
    .select('id, brand, model, category, status2')
    .eq('status2', '보유중')
    .in('category', ['헤드폰', '이어폰'])
    .order('id', { ascending: true });

  if (ids) {
    gearQuery = gearQuery.in('id', ids);
  }

  const { data: gears, error: gearError } = await gearQuery;
  if (gearError || !gears) {
    console.error('headfi query failed:', gearError?.message ?? 'unknown');
    process.exit(1);
  }

  const gearRows = gears as GearRow[];
  if (gearRows.length === 0) {
    console.log('no target gears');
    return;
  }

  const gearIds = gearRows.map((row) => row.id);
  const { data: notes, error: noteError } = await supabase
    .from('headfi_notes')
    .select('headfi_id, content')
    .in('headfi_id', gearIds);

  if (noteError || !notes) {
    console.error('headfi_notes query failed:', noteError?.message ?? 'unknown');
    process.exit(1);
  }

  const noteById = new Map<number, string>();
  for (const note of notes as NoteRow[]) {
    if (typeof note.content === 'string' && note.content.trim()) {
      noteById.set(note.headfi_id, note.content);
    }
  }

  const targets = gearRows.filter((gear) => noteById.has(gear.id));
  if (targets.length === 0) {
    console.log('no gears with notes');
    return;
  }

  if (dryRun) {
    for (const gear of targets) {
      console.log(`${gear.id} ${label(gear)} dry-run`);
    }
    return;
  }

  let okCount = 0;
  let failCount = 0;

  for (let index = 0; index < targets.length; index += 1) {
    const gear = targets[index];
    const content = noteById.get(gear.id) ?? '';
    const excerpt = buildReviewNoteExcerpt(content);
    const generated = await summarizeHeadfiReviewFromNote(excerpt);
    if (!generated) {
      console.log(`${gear.id} ${label(gear)} 0 FAIL`);
      failCount += 1;
    } else {
      const summary = truncateReviewSummary(generated.summary);
      const sources = parseHeadfiReviewSources(extractSourcesFromNote(content));
      const fetched_at = new Date().toISOString();
      const { error: updateError } = await supabase
        .from('headfi')
        .update({
          ai_review_summary: summary,
          ai_review_sources: sources,
          ai_review_fetched_at: fetched_at,
          ai_review_origin: 'note',
        })
        .eq('id', gear.id);

      if (updateError) {
        console.log(`${gear.id} ${label(gear)} ${summary.length} FAIL`);
        failCount += 1;
      } else {
        console.log(`${gear.id} ${label(gear)} ${summary.length} OK`);
        okCount += 1;
      }
    }

    if (index < targets.length - 1) {
      await sleep(1000);
    }
  }

  console.log(`done: OK ${okCount} / FAIL ${failCount}`);
  if (failCount > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
