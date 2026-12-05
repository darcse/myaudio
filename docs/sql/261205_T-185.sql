create table public.artist_notes (
  slug text primary key,
  match_keys text[] not null default '{}',
  content text not null,
  note_path text,
  note_updated date,
  synced_at timestamptz not null default now()
);
alter table public.artist_notes enable row level security;
create policy select_artist_notes on public.artist_notes
  for select to authenticated using (true);
create index artist_notes_match_keys_idx on public.artist_notes using gin (match_keys);

create or replace function public.upsert_artist_note(
  p_token text,
  p_slug text,
  p_content text,
  p_match_names text[],
  p_status text,
  p_note_path text default null,
  p_note_updated date default null
)
returns table (slug text, match_keys text[], note_path text, note_updated date, content_length int, synced_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_keys text[];
begin
  if p_token is null or not exists (
    select 1 from public.studio_access s
    where s.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_status is distinct from 'reviewed' then
    raise exception 'only reviewed notes are accepted';
  end if;

  if p_slug is null or length(btrim(p_slug)) = 0 then
    raise exception 'slug is empty';
  end if;

  if p_content is null or length(btrim(p_content)) = 0 then
    raise exception 'content is empty';
  end if;

  if length(p_content) > 200000 then
    raise exception 'content too long (max 200000 chars)';
  end if;

  select coalesce(array_agg(distinct lower(btrim(n))), '{}')
    into v_keys
    from unnest(coalesce(p_match_names, '{}')) as n
    where length(btrim(n)) > 0;

  if cardinality(v_keys) = 0 then
    raise exception 'match names are empty';
  end if;

  insert into public.artist_notes as a (slug, match_keys, content, note_path, note_updated, synced_at)
  values (btrim(p_slug), v_keys, p_content, nullif(btrim(p_note_path), ''), p_note_updated, now())
  on conflict (slug) do update
    set match_keys = excluded.match_keys,
        content = excluded.content,
        note_path = excluded.note_path,
        note_updated = excluded.note_updated,
        synced_at = now();

  return query
    select a.slug, a.match_keys, a.note_path, a.note_updated, length(a.content)::int, a.synced_at
    from public.artist_notes a
    where a.slug = btrim(p_slug);
end;
$$;

revoke all on function public.upsert_artist_note(text, text, text, text[], text, text, date) from public, anon, authenticated;
grant execute on function public.upsert_artist_note(text, text, text, text[], text, text, date) to anon, authenticated;

create or replace function public.list_artist_notes(p_token text)
returns table (slug text, match_keys text[], note_path text, note_updated date, content_length int, synced_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  if p_token is null or not exists (
    select 1 from public.studio_access s
    where s.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select a.slug, a.match_keys, a.note_path, a.note_updated, length(a.content)::int, a.synced_at
    from public.artist_notes a
    order by a.slug;
end;
$$;

revoke all on function public.list_artist_notes(text) from public, anon, authenticated;
grant execute on function public.list_artist_notes(text) to anon, authenticated;
