alter table public.album add column all_time_tier smallint;

alter table public.album add constraint album_all_time_tier_check check (all_time_tier is null or all_time_tier between 1 and 3);
