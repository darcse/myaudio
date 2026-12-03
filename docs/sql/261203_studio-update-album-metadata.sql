create table public.studio_access (
  token_hash text primary key,
  label text,
  created_at timestamptz not null default now()
);
alter table public.studio_access enable row level security;

create or replace function public.update_album_metadata(p_token text, p_id int, p_patch jsonb)
returns table (
  id int,
  artist text,
  album_name text,
  year text[],
  genre1 text,
  genre2 text,
  tags text[],
  manual_recommended_headphone_ids int[]
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  k text;
  cur public.album%rowtype;
  v_name text;
  v_year text[];
  v_genre2 text;
  v_tags text[];
  v_ids int[];
  v_tier smallint;
begin
  if p_token is null or not exists (
    select 1 from public.studio_access s
    where s.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'patch must be a json object';
  end if;

  for k in select jsonb_object_keys(p_patch) loop
    if k <> all (array['album_name', 'year', 'genre2', 'tags', 'manual_recommended_headphone_ids']) then
      raise exception 'field not allowed: %', k;
    end if;
  end loop;

  select * into cur from public.album a where a.id = p_id;
  if not found then
    raise exception 'album not found: %', p_id;
  end if;

  v_name := cur.album_name;
  v_year := cur.year;
  v_genre2 := cur.genre2;
  v_tags := cur.tags;
  v_ids := cur.manual_recommended_headphone_ids;
  v_tier := cur.all_time_tier;

  if p_patch ? 'album_name' then
    v_name := btrim(p_patch ->> 'album_name');
    if v_name is null or v_name = '' or length(v_name) > 200 then
      raise exception 'invalid album_name';
    end if;
  end if;

  if p_patch ? 'year' then
    if jsonb_typeof(p_patch -> 'year') = 'null' then
      v_year := null;
    elsif jsonb_typeof(p_patch -> 'year') = 'array' then
      select coalesce(array_agg(s.y order by s.ord), '{}')
        into v_year
        from (
          select btrim(t.y) as y, min(t.ord) as ord
          from jsonb_array_elements_text(p_patch -> 'year') with ordinality t(y, ord)
          group by btrim(t.y)
        ) s;
      if exists (select 1 from unnest(v_year) u(y) where u.y !~ '^\d{4}$' and u.y <> 'All Time') then
        raise exception 'invalid year (use YYYY or All Time)';
      end if;
      if cardinality(v_year) = 0 then
        v_year := null;
      end if;
    else
      raise exception 'year must be an array';
    end if;
    if v_year is null or not ('All Time' = any (v_year)) then
      v_tier := null;
    end if;
  end if;

  if p_patch ? 'genre2' then
    if jsonb_typeof(p_patch -> 'genre2') = 'null' then
      v_genre2 := null;
    else
      v_genre2 := nullif(btrim(p_patch ->> 'genre2'), '');
      if v_genre2 is not null and length(v_genre2) > 100 then
        raise exception 'invalid genre2';
      end if;
    end if;
  end if;

  if p_patch ? 'tags' then
    if cur.genre1 = 'Classic' then
      raise exception 'tags not allowed for Classic albums';
    end if;
    if jsonb_typeof(p_patch -> 'tags') <> 'array' then
      raise exception 'tags must be an array';
    end if;
    select coalesce(array_agg(s.t order by s.ord), '{}')
      into v_tags
      from (
        select distinct on (lower(q.t)) q.t, q.ord
        from (
          select btrim(a.x) as t, a.ord
          from jsonb_array_elements_text(p_patch -> 'tags') with ordinality a(x, ord)
        ) q
        where q.t <> '' and length(q.t) <= 50
        order by lower(q.t), q.ord
      ) s;
  end if;

  if p_patch ? 'manual_recommended_headphone_ids' then
    if jsonb_typeof(p_patch -> 'manual_recommended_headphone_ids') = 'null' then
      v_ids := null;
    elsif jsonb_typeof(p_patch -> 'manual_recommended_headphone_ids') = 'array' then
      select coalesce(array_agg(s.i order by s.ord), '{}')
        into v_ids
        from (
          select t.x::int as i, min(t.ord) as ord
          from jsonb_array_elements_text(p_patch -> 'manual_recommended_headphone_ids') with ordinality t(x, ord)
          group by t.x::int
        ) s;
      if cardinality(v_ids) > 2
         or exists (select 1 from unnest(v_ids) u(i) where not exists (select 1 from public.headfi h where h.id = u.i)) then
        raise exception 'invalid headphone ids (max 2, must exist)';
      end if;
      if cardinality(v_ids) = 0 then
        v_ids := null;
      end if;
    else
      raise exception 'manual_recommended_headphone_ids must be an array';
    end if;
  end if;

  update public.album a
     set album_name = v_name,
         year = v_year,
         all_time_tier = v_tier,
         genre2 = v_genre2,
         tags = v_tags,
         manual_recommended_headphone_ids = v_ids
   where a.id = p_id;

  return query
    select a.id, a.artist, a.album_name, a.year, a.genre1, a.genre2, a.tags, a.manual_recommended_headphone_ids
    from public.album a
    where a.id = p_id;
end;
$$;

revoke all on function public.update_album_metadata(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.update_album_metadata(text, int, jsonb) to anon, authenticated;
