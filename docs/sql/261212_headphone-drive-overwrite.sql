-- 이전 값(복구용): LCD-2 Classic A/혼합형, JT7 A/전류형, Edition XS A/전류형, HE1000 Stealth A/전류형, HD490 PRO B/혼합형, HD660S2 A/전압형
update public.headfi h set volume = v.vol, volume_type = v.vt
from (values
 ('AUDEZE LCD-2 Classic','A','전류형'),
 ('FiiO Jadeaudio JT7','B','전류형'),
 ('HIFIMAN Edition XS','B','전류형'),
 ('HIFIMAN HE1000 Stealth','B','전류형'),
 ('Sennheiser HD490 PRO','B','전압형'),
 ('Sennheiser HD660S2','B','전압형')
) as v(name,vol,vt)
where h.category='헤드폰' and h.brand||' '||h.model = v.name;
