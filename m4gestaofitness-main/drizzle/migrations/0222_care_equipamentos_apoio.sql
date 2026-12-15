-- 0222 — Equipamentos › Apoio (Gustavo 10/12/2026): «extintor fica em predial e bebedouro vai para onde?» →
-- «sim pode gravar apoio». Critério de predial (afinado): faz parte da construção (cano, tomada, quadro, iluminação,
-- piso, portas, espelho colado) ou do projeto de incêndio aprovado (extintor). Aparelho que se desparafusa e leva embora
-- é equipamento: bebedouro de pressão, gerador, lavadora de piso, desumidificador → equipamentos/apoio, por peça
-- (número, QR, histórico de filtro e conserto). Slug sem prefixo, como os demais tipos; pai = 'equipamentos'.
-- Reversível: delete da categoria (sem produtos).
insert into public.care_categorias (slug, nome, pai, controle, ordem)
values ('apoio', 'Apoio', 'equipamentos', 'peca', 95);
