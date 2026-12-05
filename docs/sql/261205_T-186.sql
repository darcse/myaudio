create or replace function public.list_artist_candidates(p_token text)
returns table (artist text, artist_type text, album_count int, name_alt text, is_favorite boolean, has_note boolean)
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
    with grouped as (
      select
        al.artist as artist,
        mode() within group (order by al.artist_type) as artist_type,
        count(*)::int as album_count
      from public.album al
      where al.artist is not null and length(btrim(al.artist)) > 0
      group by al.artist
    )
    select
      g.artist,
      g.artist_type,
      g.album_count,
      ar.name_alt,
      coalesce(ar.is_favorite, false) as is_favorite,
      exists (
        select 1 from public.artist_notes n
        where n.match_keys && array_remove(
          array[lower(btrim(g.artist)), lower(btrim(coalesce(ar.name_alt, '')))],
          ''
        )
      ) as has_note
    from grouped g
    left join public.artists ar on ar.artist_name = g.artist
    order by coalesce(ar.is_favorite, false) desc, g.album_count desc, g.artist;
end;
$$;

revoke all on function public.list_artist_candidates(text) from public, anon, authenticated;
grant execute on function public.list_artist_candidates(text) to anon, authenticated;
