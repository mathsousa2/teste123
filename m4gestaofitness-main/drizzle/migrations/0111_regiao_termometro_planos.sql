-- 0111 · Termômetro Gaviões: plano mínimo de cada unidade nos agregadores (páginas públicas lidas em 26/11/2026).
-- Wellhub: todas «a partir do Basic+». TotalPass: página atual da unidade («A partir do plano TP X»); o blog de set/2025 está
-- desatualizado para 7 unidades. Paulicéia e São Mateus sem página no TotalPass → nulo («não sei»). Dado; reversível.
set search_path = public, extensions;
update public.regiao_termometro t set perfil = t.perfil || jsonb_build_object('wellhub', 'Basic+', 'totalpass', v.tp)
from (values ('DIADEMA','TP2'),('IPIRANGA','TP2'),('JARAGUÁ','TP1+'),('LAJEADO','TP1+'),('PIRITUBA','TP3'),('PAULICÉIA',null),
  ('TAIPAS','TP1+'),('RIO DAS PEDRAS','TP1+'),('SAPOPEMBA','TP1+'),('SIQUEIRA BUENO','TP1+'),('ARICANDUVA','TP1+'),('VILA MARIA','TP2'),
  ('SÃO MATEUS',null),('FERRAZÓPOLIS','TP1+'),('NORDESTINA','TP1+'),('CUMBICA','TP1+'),('BOM CLIMA','TP1+'),('CAJAMAR','TP2')) v(unidade, tp)
where t.unidade = v.unidade;
