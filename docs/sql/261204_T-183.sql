-- T-183 GEAR-062: 외부 리뷰 요약 출처(노트/웹 검색) 구분
alter table public.headfi add column if not exists ai_review_origin text check (ai_review_origin in ('note', 'search'));
update public.headfi set ai_review_origin = 'search' where ai_review_origin is null and (ai_review_summary is not null or ai_review_fetched_at is not null);
