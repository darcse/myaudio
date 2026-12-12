update public.headfi h set volume = v.vol, volume_type = v.vt
from (values ('Sennheiser','HD505 Cooper Edition','A','혼합형'),('Sennheiser','HD620S','A','전압형')) as v(brand,model,vol,vt)
where h.category='헤드폰' and h.brand=v.brand and h.model=v.model and coalesce(h.volume,'')='' and coalesce(h.volume_type,'')='';
