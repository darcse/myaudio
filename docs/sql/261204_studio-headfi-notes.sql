create table public.headfi_notes (
  headfi_id int primary key references public.headfi(id) on delete cascade,
  content text not null,
  note_path text,
  note_updated date,
  synced_at timestamptz not null default now()
);
alter table public.headfi_notes enable row level security;
create policy select_headfi_notes on public.headfi_notes
  for select to authenticated using (true);

create or replace function public.upsert_headfi_note(
  p_token text,
  p_headfi_id int,
  p_content text,
  p_note_path text default null,
  p_note_updated date default null
)
returns table (headfi_id int, brand text, model text, note_path text, note_updated date, content_length int, synced_at timestamptz)
language plpgsql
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

  if p_content is null or length(btrim(p_content)) = 0 then
    raise exception 'content is empty';
  end if;

  if length(p_content) > 200000 then
    raise exception 'content too long (max 200000 chars)';
  end if;

  if not exists (select 1 from public.headfi h where h.id = p_headfi_id) then
    raise exception 'headfi not found: %', p_headfi_id;
  end if;

  insert into public.headfi_notes as n (headfi_id, content, note_path, note_updated, synced_at)
  values (p_headfi_id, p_content, nullif(btrim(p_note_path), ''), p_note_updated, now())
  on conflict (headfi_id) do update
    set content = excluded.content,
        note_path = excluded.note_path,
        note_updated = excluded.note_updated,
        synced_at = now();

  return query
    select n.headfi_id, h.brand, h.model, n.note_path, n.note_updated, length(n.content)::int, n.synced_at
    from public.headfi_notes n
    join public.headfi h on h.id = n.headfi_id
    where n.headfi_id = p_headfi_id;
end;
$$;

revoke all on function public.upsert_headfi_note(text, int, text, text, date) from public, anon, authenticated;
grant execute on function public.upsert_headfi_note(text, int, text, text, date) to anon, authenticated;

create or replace function public.list_headfi_notes(p_token text)
returns table (headfi_id int, brand text, model text, category text, status2 text, note_path text, note_updated date, content_length int, synced_at timestamptz)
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
    select n.headfi_id, h.brand, h.model, h.category, h.status2, n.note_path, n.note_updated, length(n.content)::int, n.synced_at
    from public.headfi_notes n
    join public.headfi h on h.id = n.headfi_id
    order by n.headfi_id;
end;
$$;

revoke all on function public.list_headfi_notes(text) from public, anon, authenticated;
grant execute on function public.list_headfi_notes(text) to anon, authenticated;
