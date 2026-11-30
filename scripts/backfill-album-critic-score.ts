import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { buildCriticScoreSaved } from '@/lib/albumCriticScore';
import { isTasteScoreExcludedAlbumType } from '@/lib/albumTasteScore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(root, 'scripts', 'logs');
const PAGE_SIZE = 200;
const CONCURRENCY = 2;
const CALL_GAP_MS = 1500;
const PROGRESS_EVERY = 10;

interface TargetAlbum {
  id: number;
  artist: string | null;
  album_name: string | null;
  album_type: string | null;
  release_date: string | null;
}

function loadEnvLocal() {
  const text = readFileSync(join(root, '.env.local'), 'utf8');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function readOption(name: string): string | null {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

function parseArgs() {
  const force = process.argv.includes('--force');
  const limitRaw = readOption('--limit');
  const idsRaw = readOption('--ids');
  const limit = limitRaw != null ? parseInt(limitRaw, 10) : null;
  if (limitRaw != null && (limit == null || !Number.isInteger(limit) || limit < 1)) {
    throw new Error('--limit must be a positive integer');
  }
  const ids =
    idsRaw != null
      ? idsRaw
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => Number.isInteger(n))
      : null;
  if (idsRaw != null && (!ids || ids.length === 0)) {
    throw new Error('--ids must be a comma-separated list of integers');
  }
  return { force, limit, ids };
}

function csvCell(value: string | number | null): string {
  if (value == null) return '';
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required in .env.local');
  }
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY required in .env.local');
  }

  const { fetchAlbumCriticRatings } = await import('@/lib/gemini');
  const { force, limit, ids } = parseArgs();
  const supabase = createClient(url, key);

  const rows: TargetAlbum[] = [];
  if (ids) {
    const { data, error } = await supabase
      .from('album')
      .select('id, artist, album_name, album_type, release_date')
      .in('id', ids)
      .order('id', { ascending: true });
    if (error) throw error;
    rows.push(...((data ?? []) as TargetAlbum[]));
  } else {
    let from = 0;
    while (true) {
      let query = supabase
        .from('album')
        .select('id, artist, album_name, album_type, release_date')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (!force) query = query.is('score_critic_at', null);
      const { data, error } = await query;
      if (error) throw error;
      const page = (data ?? []) as TargetAlbum[];
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
  }

  const eligible = rows.filter((row) => !isTasteScoreExcludedAlbumType(row.album_type));
  const excludedCount = rows.length - eligible.length;
  const targets = limit != null ? eligible.slice(0, limit) : eligible;

  mkdirSync(LOG_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logPath = join(LOG_DIR, `album-critic-score-${stamp}.log`);
  const csvPath = join(LOG_DIR, `album-critic-score-${stamp}.csv`);
  writeFileSync(
    csvPath,
    'id,artist,album_name,source_count,normalized_average,score_critic,status,sources\n',
  );
  const log = (message: string) => appendFileSync(logPath, `${new Date().toISOString()} ${message}\n`);

  console.log(
    `대상 ${targets.length}건 (제외 유형 ${excludedCount}건 제외${force ? ', --force' : ''}) → ${logPath}`,
  );
  log(`start targets=${targets.length} excluded=${excludedCount} force=${force} limit=${limit ?? ''} ids=${ids?.join(',') ?? ''}`);

  let cursor = 0;
  let done = 0;
  let scored = 0;
  let noSources = 0;
  let failed = 0;

  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= targets.length) return;
      const album = targets[index];
      let status = 'failed';
      let sourceCount: number | null = null;
      let average: number | null = null;
      let score: number | null = null;
      let sourcesText = '';
      try {
        const fetched = await fetchAlbumCriticRatings(album);
        if (!fetched.ok) {
          log(`failed id=${album.id} reason=${fetched.reason}`);
        } else {
          const saved = buildCriticScoreSaved(fetched.sources, fetched.model, fetched.grounding);
          const { error } = await supabase.from('album').update(saved).eq('id', album.id);
          if (error) {
            log(`failed id=${album.id} reason=update_failed ${error.message}`);
          } else {
            const parsed = saved.score_critic_sources;
            sourceCount = parsed.sources.length;
            average = parsed.average;
            score = saved.score_critic;
            sourcesText = parsed.sources.map((s) => `${s.name} ${s.score}/${s.scale}`).join(' | ');
            status = sourceCount === 0 ? 'no_sources' : 'ok';
            log(
              `${status} id=${album.id} sources=${sourceCount} avg=${average ?? ''} score=${score ?? ''} [${sourcesText}]`,
            );
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        log(`failed id=${album.id} reason=exception ${message.replace(/\s+/g, ' ').slice(0, 300)}`);
      }

      if (status === 'ok') scored += 1;
      else if (status === 'no_sources') noSources += 1;
      else failed += 1;
      appendFileSync(
        csvPath,
        [
          album.id,
          album.artist,
          album.album_name,
          sourceCount,
          average,
          score,
          status,
          sourcesText,
        ]
          .map(csvCell)
          .join(',') + '\n',
      );
      done += 1;
      if (status === 'failed') console.log(`실패: id=${album.id}`);
      if (done % PROGRESS_EVERY === 0) {
        console.log(`진행: ${done}/${targets.length} (채점 ${scored}, 자료없음 ${noSources}, 실패 ${failed})`);
      }
      await sleep(CALL_GAP_MS);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker()));

  log(`end done=${done} scored=${scored} no_sources=${noSources} failed=${failed}`);
  console.log(`완료: ${done}건 (채점 ${scored}, 자료없음 ${noSources}, 실패 ${failed})`);
  console.log(`로그: ${logPath}`);
  console.log(`CSV: ${csvPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
