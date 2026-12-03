create or replace function public.read_studio_table(
  p_token text,
  p_table text,
  p_limit int default 1000,
  p_offset int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if p_token is null or not exists (
    select 1 from public.studio_access s
    where s.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_table is null or p_table <> all (array[
    'headfi_accessories',
    'headfi_accessory_links',
    'headfi_device_settings',
    'headfi_sales',
    'album_listen_history'
  ]) then
    raise exception 'table not allowed: %', p_table;
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'invalid limit (1-1000)';
  end if;

  if p_offset is null or p_offset < 0 then
    raise exception 'invalid offset';
  end if;

  execute format(
    'select coalesce(jsonb_agg(to_jsonb(t) order by t.id), ''[]''::jsonb) from (select * from public.%I order by id limit %s offset %s) t',
    p_table, p_limit, p_offset
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.read_studio_table(text, text, int, int) from public, anon, authenticated;
grant execute on function public.read_studio_table(text, text, int, int) to anon, authenticated;
