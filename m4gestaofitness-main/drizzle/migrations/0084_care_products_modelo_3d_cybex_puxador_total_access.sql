-- Corrige o 3D do Cybex Puxador Alto (Prestige Strength Total Access), ligado errado na 0083 ao 21020 Pulldown da
-- linha Prestige VRS (aparelho de alavanca, outro desenho). O ECDESIGN5 tem o próprio: "Selectorized - Prestige Total
-- Access/21530_lat pull total access" — conferido por render contra a foto do cadastro (arco superior, apoio de joelho,
-- torre lateral). 3D 139 × 230 × 141 — cadastro 140 × 140.
-- Altura: 230 só se ainda for os 190 que a 0083 gravou a partir do 3D errado.
-- Reversível: voltar model_3d_url para '/care/modelos-3d/cx-prestige-vrs-pulldown-21020.glb' (arquivo removido do repo).
update public.care_products
   set model_3d_url = '/care/modelos-3d/cx-prestige-total-access-lat-pull-21530.glb',
       height_cm = case when height_cm = 190 then 230 else height_cm end
 where id = '0d3e1659-9253-40d0-88ac-0813837f917f'::uuid
   and model_3d_url = '/care/modelos-3d/cx-prestige-vrs-pulldown-21020.glb';
