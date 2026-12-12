-- 매칭 평가 프롬프트 교체(기준점 70) 후 기존 점수 캐시 초기화
-- 실행: JW가 Supabase SQL Editor에서 수동 실행 (삭제 전 247행, 조합 12개)
DELETE FROM headfi_match_cache
WHERE base_gear_id IN (SELECT id FROM headfi WHERE category IN ('헤드폰', '이어폰'))
   OR target_gear_id IN (SELECT id FROM headfi WHERE category IN ('헤드폰', '이어폰'));
