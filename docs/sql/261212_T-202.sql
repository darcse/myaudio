alter table public.headfi
  add column if not exists p32_mw numeric,
  add column if not exists phigh_mw numeric,
  add column if not exists rhigh_ohm numeric,
  add column if not exists spec_detail jsonb;
