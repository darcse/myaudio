import { analyzeHeadfiSound } from '../src/lib/anthropicHeadfi';
import {
  buildHeadfiSoundAnalysisInput,
  HEADFI_SOUND_ANALYSIS_SELECT,
  type HeadfiSoundAnalysisRow,
} from '../src/lib/headfiSoundAnalysisInput';
import { headfiHasSoundScores } from '../src/lib/headfiSoundScores';
import {
  createServiceClient,
  fetchHeldWiredGears,
  fetchNoteContentById,
  formatGearLabel,
  parseBatchArgs,
  runSequential,
} from './lib/headfiBatch';

function shortError(message: string): string {
  return message.replace(/\s+/g, ' ').trim().slice(0, 80);
}

async function main() {
  const { dryRun, ids } = parseBatchArgs(process.argv.slice(2));
  const supabase = createServiceClient();

  const gearRows = await fetchHeldWiredGears<HeadfiSoundAnalysisRow>(
    supabase,
    HEADFI_SOUND_ANALYSIS_SELECT,
    ids,
  );
  if (gearRows.length === 0) {
    console.log('no target gears');
    return;
  }

  const gearIds = gearRows
    .map((row) => row.id)
    .filter((id): id is number => typeof id === 'number' && Number.isFinite(id));

  const noteById = await fetchNoteContentById(supabase, gearIds);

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
      console.log(`${gear.id} ${formatGearLabel(gear)} dry-run`);
    }
    console.log(`excluded no-scores: ${skippedNoScores}`);
    return;
  }

  if (targets.length === 0) {
    console.log('no gears with sound scores');
    console.log(`done: OK 0 / FAIL 0`);
    return;
  }

  await runSequential(targets, async (gear) => {
    const noteContent = typeof gear.id === 'number' ? (noteById.get(gear.id) ?? null) : null;
    const scores = buildHeadfiSoundAnalysisInput(gear, noteContent);
    const generated = await analyzeHeadfiSound(scores);

    if (!generated.ok) {
      console.log(
        `${gear.id} ${formatGearLabel(gear)} 0 FAIL ${shortError(generated.error || 'analyze failed')}`,
      );
      return false;
    }

    const analysis = generated.analysis;
    const { error: updateError } = await supabase
      .from('headfi')
      .update({ ai_sound_analysis: analysis })
      .eq('id', gear.id);

    if (updateError) {
      console.log(
        `${gear.id} ${formatGearLabel(gear)} ${analysis.length} FAIL ${shortError(updateError.message)}`,
      );
      return false;
    }

    console.log(`${gear.id} ${formatGearLabel(gear)} ${analysis.length} OK`);
    return true;
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
