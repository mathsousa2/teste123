-- 0209 — Imóveis de Taipas (Gustavo 10/12: «pode criar taipas»). Taipas não tem contrato no Acordo nem
-- locação/IPTU no Contas (medido), então nada para ligar. ACADEMIA usa o endereço da unidade; ESTACIONAMENTO
-- é outro imóvel (ele, 10/12: RDP e Taipas têm estacionamento em outro imóvel) e fica com endereço VAZIO —
-- não sabemos; entra digitado ou pelo contrato quando vier ao Acordo. Pelo legal_unit_id 'tai'.
-- Reversível: delete das duas linhas enquanto nada as referenciar.
insert into public.m4_unidade_imoveis (unidade_id, nome, uso, mesmo_endereco_da_unidade)
select u.id, v.nome, v.uso, v.mesmo
  from public.m4_unidades u
  cross join (values ('ACADEMIA', 'academia', true), ('ESTACIONAMENTO', 'estacionamento', false)) v(nome, uso, mesmo)
 where u.legal_unit_id = 'tai'
on conflict do nothing;
