-- 0146 — Care: o 3D do Hammer Strength MTS Desenvolvimento de Ombro (MTSSP) vinha da Life Fitness com um braço
-- erguido (fim do movimento) e o outro em repouso. Gustavo, 01/12/2026: «só essa está assim» → os dois em repouso.
-- O GLB novo (public/care/modelos-3d/mtssp.glb) usa só a geometria do fabricante: o braço erguido saiu e entrou o
-- espelho do braço em repouso. Aqui só a nota, para quem abrir a ficha saber.
-- Reversível: notes volta a null; o GLB antigo está no git (commit anterior a este).
update public.care_products
set notes = '3D ajustado pela M4: no arquivo da Life Fitness um braço vinha erguido; os dois braços ficaram em repouso (espelho do braço original).'
where id = 'a9683398-5af3-41cd-9500-56ad92c93073' and manufacturer_code = 'MTSSP' and notes is null;
