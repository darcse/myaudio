-- 매칭 평가 프롬프트에 DAC·AMP 상세 스펙(spec_detail·출력 mW) 반영 전 점수 캐시 전체 초기화
-- 실행: JW가 Supabase SQL Editor에서 수동 실행 (삭제 전 194행, 기준 조합 9개, 전부 헤드폰·이어폰 대상)
DELETE FROM headfi_match_cache
WHERE base_gear_id IN (SELECT id FROM headfi WHERE category IN ('헤드폰', '이어폰'))
   OR target_gear_id IN (SELECT id FROM headfi WHERE category IN ('헤드폰', '이어폰'));
