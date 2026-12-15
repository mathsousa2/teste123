-- 0307_m4_unidade_redes_sociais — redes sociais na ficha da unidade (Configurações › Unidades › Identificação).
-- Pedido do Gustavo (15/12/2026): «deixe aqui na ficha da unidade as redes sociais para caso alterarmos os outros
-- lugares herdem a alteração». Uma linha por rede (dado estruturado, nunca texto livre — princípio de 10/12).
-- Quem lê: o site público («Nossas academias», o Instagram de cada unidade) e o crachá (rodapé com o @ da unidade).
-- Os três Instagrams vêm do site (src/lib/m4/academias.ts, passados pelo Gustavo em 11/11/2026).
-- Reversível: drop table public.m4_unidade_redes (o site cai no valor fixo do academias.ts).

create table if not exists public.m4_unidade_redes (
  unidade_id uuid not null references public.m4_unidades(id),
  rede text not null check (rede in ('instagram', 'facebook', 'tiktok', 'youtube', 'whatsapp', 'site')),
  -- o @ sem arroba (instagram/tiktok/youtube), a página (facebook), o número só com dígitos (whatsapp) ou o endereço (site).
  -- Vazio = a unidade não tem essa rede (a linha fica: nada se apaga).
  usuario text check (usuario is null or length(btrim(usuario)) between 1 and 200),
  atualizado_em timestamptz not null default now(),
  primary key (unidade_id, rede)
);

alter table public.m4_unidade_redes enable row level security;
create policy m4_unidade_redes_ler on public.m4_unidade_redes for select using (has_role(auth.uid(), 'admin'::app_role));
revoke insert, update, delete on public.m4_unidade_redes from anon, authenticated;

insert into public.m4_unidade_redes (unidade_id, rede, usuario)
select u.id, 'instagram', v.usuario
from public.m4_unidades u
join (values
  ('riodaspedras', 'gavioes24h_riodaspedras'),
  ('aricanduva', 'academiagavioes24haricanduva'),
  ('taipas', 'academiagavioestaipas24h')
) as v(slug, usuario) on v.slug = u.slug
on conflict (unidade_id, rede) do nothing;
