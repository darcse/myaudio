import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type BatchArgs = {
  dryRun: boolean;
  ids: number[] | null;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseBatchArgs(argv: string[]): BatchArgs {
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
      ids = parsed;
      continue;
    }
    console.error(`unknown argument: ${arg}`);
    process.exit(1);
  }
  return { dryRun, ids };
}

export function createServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }
  return createClient(url, key);
}

export async function fetchHeldWiredGears<T>(
  supabase: SupabaseClient,
  select: string,
  ids: number[] | null,
): Promise<T[]> {
  let gearQuery = supabase
    .from('headfi')
    .select(select)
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

  return gears as T[];
}

export async function fetchNoteContentById(
  supabase: SupabaseClient,
  gearIds: number[],
): Promise<Map<number, string>> {
  const { data: notes, error: noteError } = await supabase
    .from('headfi_notes')
    .select('headfi_id, content')
    .in('headfi_id', gearIds);

  if (noteError || !notes) {
    console.error('headfi_notes query failed:', noteError?.message ?? 'unknown');
    process.exit(1);
  }

  const noteById = new Map<number, string>();
  for (const note of notes as { headfi_id: number; content: string }[]) {
    if (typeof note.content === 'string' && note.content.trim()) {
      noteById.set(note.headfi_id, note.content);
    }
  }
  return noteById;
}

export function formatGearLabel(row: {
  id?: number | null;
  brand?: string | null;
  model?: string | null;
}): string {
  const brand = typeof row.brand === 'string' ? row.brand.trim() : '';
  const model = typeof row.model === 'string' ? row.model.trim() : '';
  return [brand, model].filter(Boolean).join(' ') || `id=${row.id ?? '?'}`;
}

export async function runSequential<T>(
  targets: T[],
  handler: (item: T, index: number) => Promise<boolean>,
  delayMs = 1000,
): Promise<void> {
  let okCount = 0;
  let failCount = 0;

  for (let index = 0; index < targets.length; index += 1) {
    const ok = await handler(targets[index], index);
    if (ok) {
      okCount += 1;
    } else {
      failCount += 1;
    }

    if (index < targets.length - 1) {
      await sleep(delayMs);
    }
  }

  console.log(`done: OK ${okCount} / FAIL ${failCount}`);
  if (failCount > 0) {
    process.exit(1);
  }
}
