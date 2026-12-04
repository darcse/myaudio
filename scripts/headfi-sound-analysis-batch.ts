import { createClient } from '@supabase/supabase-js';
import { analyzeHeadfiSound } from '../src/lib/anthropicHeadfi';
import {
  buildHeadfiSoundAnalysisInput,
  HEADFI_SOUND_ANALYSIS_SELECT,
  type HeadfiSoundAnalysisRow,
} from '../src/lib/headfiSoundAnalysisInput';
import { headfiHasSoundScores } from '../src/lib/headfiSoundScores';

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

function label(row: HeadfiSoundAnalysisRow): string {
  const brand = typeof row.brand === 'string' ? row.brand.trim() : '';
  const model = typeof row.model === 'string' ? row.model.trim() : '';
  return [brand, model].filter(Boolean).join(' ') || `id=${row.id ?? '?'}`;
}

function shortError(message: string): string {
  return message.replace(/\s+/g, ' ').trim().slice(0, 80);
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
    .select(HEADFI_SOUND_ANALYSIS_SELECT)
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

  const gearRows = gears as HeadfiSoundAnalysisRow[];
  if (gearRows.length === 0) {
    console.log('no target gears');
    return;
  }

  const gearIds = gearRows
    .map((row) => row.id)
    .filter((id): id is number => typeof id === 'number' && Number.isFinite(id));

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

  const targets: HeadfiSoundAnalysisRow[] = [];
  let skippedNoScores = 0;
  for (const gear of gearRows) {
    const scores = buildHeadfiSoundAnalysisInput(gear, noteById.get(gear.id ?? -1) ?? null);
    if (!headfiHasSoundScores(scores)) {
      skippedNoScores += 1;
      continue;
    }
    targets.push(gear);
  }

  if (dryRun) {
    for (const gear of targets) {
      console.log(`${gear.id} ${label(gear)} dry-run`);
    }
    console.log(`excluded no-scores: ${skippedNoScores}`);
    return;
  }

  if (targets.length === 0) {
    console.log('no gears with sound scores');
    console.log(`done: OK 0 / FAIL 0`);
    return;
  }

  let okCount = 0;
  let failCount = 0;

  for (let index = 0; index < targets.length; index += 1) {
    const gear = targets[index];
    const noteContent = typeof gear.id === 'number' ? (noteById.get(gear.id) ?? null) : null;
    const scores = buildHeadfiSoundAnalysisInput(gear, noteContent);
    const generated = await analyzeHeadfiSound(scores);

    if (!generated.ok) {
      console.log(
        `${gear.id} ${label(gear)} 0 FAIL ${shortError(generated.error || 'analyze failed')}`,
      );
      failCount += 1;
    } else {
      const analysis = generated.analysis;
      const { error: updateError } = await supabase
        .from('headfi')
        .update({ ai_sound_analysis: analysis })
        .eq('id', gear.id);

      if (updateError) {
        console.log(
          `${gear.id} ${label(gear)} ${analysis.length} FAIL ${shortError(updateError.message)}`,
        );
        failCount += 1;
      } else {
        console.log(`${gear.id} ${label(gear)} ${analysis.length} OK`);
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
