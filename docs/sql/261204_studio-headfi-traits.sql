create or replace function public.update_headfi_traits(
  p_token text,
  p_id int,
  p_patch jsonb
)
returns table (
  id int,
  brand text,
  model text,
  category text,
  trait_warmth int,
  trait_brightness int,
  trait_vocal_position int,
  trait_bass_decay int,
  changed boolean,
  match_cache_cleared int
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_allowed constant text[] := array['trait_warmth', 'trait_brightness', 'trait_vocal_position', 'trait_bass_decay'];
  v_key text;
  v_val jsonb;
  v_before record;
  v_after record;
  v_changed boolean;
  v_cleared int := 0;
  v_n int;
begin
  if p_token is null or not exists (
    select 1 from public.studio_access s
    where s.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    raise exception 'patch must be a non-empty object';
  end if;

  for v_key, v_val in select * from jsonb_each(p_patch) loop
    if not (v_key = any (v_allowed)) then
      raise exception 'unknown key: % (allowed: %)', v_key, array_to_string(v_allowed, ', ');
    end if;
    if jsonb_typeof(v_val) = 'null' then
      continue;
    end if;
    if jsonb_typeof(v_val) <> 'number'
       or (v_val #>> '{}')::numeric <> trunc((v_val #>> '{}')::numeric)
       or (v_val #>> '{}')::numeric not between -2 and 2 then
      raise exception '% must be an integer between -2 and 2 or null', v_key;
    end if;
  end loop;

  select h.trait_warmth, h.trait_brightness, h.trait_vocal_position, h.trait_bass_decay
    into v_before
    from public.headfi h
    where h.id = p_id
    for update;
  if not found then
    raise exception 'headfi not found: %', p_id;
  end if;

  update public.headfi h set
    trait_warmth = case when p_patch ? 'trait_warmth' then (p_patch->>'trait_warmth')::int else h.trait_warmth end,
    trait_brightness = case when p_patch ? 'trait_brightness' then (p_patch->>'trait_brightness')::int else h.trait_brightness end,
    trait_vocal_position = case when p_patch ? 'trait_vocal_position' then (p_patch->>'trait_vocal_position')::int else h.trait_vocal_position end,
    trait_bass_decay = case when p_patch ? 'trait_bass_decay' then (p_patch->>'trait_bass_decay')::int else h.trait_bass_decay end
  where h.id = p_id
  returning h.trait_warmth, h.trait_brightness, h.trait_vocal_position, h.trait_bass_decay
    into v_after;

  v_changed := v_before is distinct from v_after;

  if v_changed then
    delete from public.headfi_match_cache c
      where c.combo_id in (
        select cb.id from public.headfi_combos cb
        where cb.select1_id = p_id or cb.select2_id = p_id or cb.source_id = p_id
      );
    get diagnostics v_n = row_count;
    v_cleared := v_n;
    delete from public.headfi_match_cache c where c.target_gear_id = p_id;
    get diagnostics v_n = row_count;
    v_cleared := v_cleared + v_n;
  end if;

  return query
    select h.id, h.brand, h.model, h.category,
           h.trait_warmth::int, h.trait_brightness::int, h.trait_vocal_position::int, h.trait_bass_decay::int,
           v_changed, v_cleared
    from public.headfi h
    where h.id = p_id;
end;
$$;

revoke all on function public.update_headfi_traits(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.update_headfi_traits(text, int, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
