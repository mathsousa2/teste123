-- 0137 — Logos Newtech e BootyBuilder pareciam menores que os outros na grade de marcas do Pátio
-- (Gustavo, 29/11: «booty builder e new tech ficaram um pouco menores?»).
-- BootyBuilder: o arquivo trazia a frase «The original hip thrust machine» embaixo; recortada nos dois PNG,
-- a proporção muda (claro 5,882 → 8,219; escuro 5,825 → 8,034). Newtech: a frase «STRENGTH EQUIPMENT» fica
-- colada ao símbolo e não sai no recorte — compensa no ajuste ótico, como as outras marcas (1,12–1,22).
-- Reversível: voltar os números de cima (e os PNG pelo git).
update public.marcas_logos set claro_aspecto = 8.219, escuro_aspecto = 8.034 where chave = 'bootybuilder';
update public.marcas_logos set otico = 1.25 where chave = 'newtech';
