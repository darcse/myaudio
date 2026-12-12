-- 837c502b(M33 R2R → E70 VELVET + S17 Pro Evo)는 헤드폰만 체크 상태라, 남아 있던 이어폰 점수 9행 삭제
DELETE FROM headfi_match_cache
WHERE combo_id = '837c502b-647e-42ff-806b-baefc84a5617'
  AND target_gear_id IN (SELECT id FROM headfi WHERE category = '이어폰');
