-- 매칭 조합 헤드폰/이어폰 분리: is_matching = 헤드폰, is_matching_earphone = 이어폰(신규)
alter table headfi_combos add column if not exists is_matching_earphone boolean not null default false;
update headfi_combos set is_matching_earphone = is_matching where is_matching is not null;
