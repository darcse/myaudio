-- GEAR-060: JW가 정한 DAC/AMP 계열 성향 4축(warmth / brightness / vocal_position / bass_decay) 반영 (12대)
update headfi as h set
  trait_warmth = v.w,
  trait_brightness = v.b,
  trait_vocal_position = v.vp,
  trait_bass_decay = v.d
from (values
  (110, -2,  2, 0, -2),
  (133, -1,  1, 1, -2),
  (159,  0,  1, 0, -1),
  (131,  0,  1, 0, -1),
  (139,  1,  0, 1, -1),
  (124,  1,  0, 0,  0),
  (79,   1,  0, 1,  1),
  (74,   2, -1, 1,  1),
  (75,   2, -1, 1,  2),
  (125,  2, -1, 2,  1),
  (116,  2, -1, 1,  1),
  (81,   2, -2, 1,  2)
) as v(id, w, b, vp, d)
where h.id = v.id;

-- 매칭 캐시는 SQL Editor에서 JW가 실행: delete from headfi_match_cache;
