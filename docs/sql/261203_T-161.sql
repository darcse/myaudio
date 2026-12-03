alter table public.album add column best_match_combo_id uuid references public.headfi_combos(id) on delete set null;

alter table public.album add column best_match_headphone_id integer references public.headfi(id) on delete set null;

update public.album set best_match_headphone_id = manual_recommended_headphone_ids[1] where cardinality(manual_recommended_headphone_ids) > 0 and best_match_headphone_id is null;

select count(*) filter (where best_match_headphone_id is not null) as migrated, count(*) filter (where best_match_headphone_id is distinct from manual_recommended_headphone_ids[1] and cardinality(manual_recommended_headphone_ids) > 0) as mismatch from public.album;
