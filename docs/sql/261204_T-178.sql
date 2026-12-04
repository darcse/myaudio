-- T-178 GEAR-060: 채점 기준 변경(Gemini 전환·루브릭)으로 옛 기준 매칭 점수 전체 삭제 (523건)
delete from headfi_match_cache;
select count(*) as remaining from headfi_match_cache;
