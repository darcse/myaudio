-- T-175 GEAR-057 사전 데이터 정리: 시트 수식(구동방식 Rk / 등급 Vrms@32·@300) 기준으로 기존 amp_type 보정
update headfi set amp_type = '혼합형 / 표준 범용형'
where (brand='FiiO' and model in ('M23','M33 R2R') and coalesce(amp_type,'')='')
   or (brand='iFi' and model='ZEN DAC 3' and amp_type='혼합형 / 저전력 효율형')
returning brand, model, amp_type;
