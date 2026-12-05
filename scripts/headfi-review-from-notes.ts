import { generateReviewFromNote } from '../src/lib/headfiReviewFromNote';
import {
  createServiceClient,
  fetchHeldWiredGears,
  fetchNoteContentById,
  formatGearLabel,
  parseBatchArgs,
  runSequential,
} from './lib/headfiBatch';

type GearRow = {
  id: number;
  brand: string | null;
  model: string | null;
  category: string | null;
  status2: string | null;
};

async function main() {
  const { dryRun, ids } = parseBatchArgs(process.argv.slice(2));
  const supabase = createServiceClient();

  const gearRows = await fetchHeldWiredGears<GearRow>(
    supabase,
    'id, brand, model, category, status2',
    ids,
  );
  if (gearRows.length === 0) {
    console.log('no target gears');
    return;
  }

  const gearIds = gearRows.map((row) => row.id);
  const noteById = await fetchNoteContentById(supabase, gearIds);

  const targets = gearRows.filter((gear) => noteById.has(gear.id));
  if (targets.length === 0) {
    console.log('no gears with notes');
    return;
  }

  if (dryRun) {
    for (const gear of targets) {
      console.log(`${gear.id} ${formatGearLabel(gear)} dry-run`);
    }
    return;
  }

  await runSequential(targets, async (gear) => {
    const content = noteById.get(gear.id) ?? '';
    const generated = await generateReviewFromNote(content);
    if (!generated) {
      console.log(`${gear.id} ${formatGearLabel(gear)} 0 FAIL`);
      return false;
    }

    const { summary, sources } = generated;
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
      console.log(`${gear.id} ${formatGearLabel(gear)} ${summary.length} FAIL`);
      return false;
    }

    console.log(`${gear.id} ${formatGearLabel(gear)} ${summary.length} OK`);
    return true;
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
