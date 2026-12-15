-- 0198 — M4 Acordo: categorias e subcategorias (PDF «M4 Acordo — categorias (M4 e unidades)», Gustavo 10/12;
-- respostas: Fornecedores da unidade = Manutenção de equipamentos + Manutenção de estrutura (as frentes do Zelo);
-- contrato de gestão = UM contrato, visto na M4 e na unidade; gabaritos na ordem Franquia → Gestão → Trabalho →
-- Licenças → Agregadores).
-- Passo 1, só ADITIVO (o Acordo do main segue lendo unit_id/perfil e as policies de sempre):
--   · m4_acordo_categorias / m4_acordo_subcategorias (escopo m4 | academia | ambos; perfil = o tipo que o Acordo
--     já sabe ler, quando houver);
--   · legal_contratos.unidade_id (a ficha da unidade, o CNPJ) e .subcategoria, preenchidas por gatilho a partir de
--     unit_id/perfil enquanto o código antigo gravar só esses dois;
--   · legal_contrato_partes: o mesmo contrato visto por mais de uma unidade (gestão: M4 contratada, academia
--     contratante).
-- Os 4 contratos existentes: locação → imovel_locacao, IPTU → imovel_iptu. Nada apagado.
-- Fica para o passo 2: contrato da Sede (unit_id é obrigatório e as policies leem unit_id).

create table public.m4_acordo_categorias (
  key text primary key check (key ~ '^[a-z_]+$'),
  nome text not null,
  nome_na_m4 text,
  ordem int not null
);
comment on table public.m4_acordo_categorias is 'Categorias do M4 Acordo. nome_na_m4 = como a categoria se chama do lado da M4 (gestão = «Clientes»).';

create table public.m4_acordo_subcategorias (
  key text primary key check (key ~ '^[a-z_]+$'),
  categoria text not null references public.m4_acordo_categorias(key),
  nome text not null,
  escopo text not null check (escopo in ('m4', 'academia', 'ambos')),
  perfil text,
  ordem int not null
);
comment on table public.m4_acordo_subcategorias is 'Subcategorias do M4 Acordo. escopo: onde aparece. perfil: o tipo que o Acordo já lê (gabarito); null = guarda e classifica, ainda sem leitura.';

insert into public.m4_acordo_categorias (key, nome, nome_na_m4, ordem) values
  ('gestao', 'Gestão (M4)', 'Clientes', 1),
  ('societario', 'Societário', null, 2),
  ('projetos', 'Projetos e expansão', null, 3),
  ('trabalho', 'Trabalho', null, 4),
  ('prestadores', 'Prestadores', null, 5),
  ('confidencialidade', 'Confidencialidade', null, 6),
  ('servicos_digitais', 'Termos e proteção de dados de serviços digitais', null, 7),
  ('propriedade_intelectual', 'Propriedade intelectual', null, 8),
  ('fornecedores', 'Fornecedores', null, 9),
  ('imovel', 'Imóvel', null, 10),
  ('bancos', 'Bancos e financeiro', null, 11),
  ('comercial', 'Comercial', null, 12),
  ('licencas', 'Licenças e alvarás', null, 13),
  ('aluno', 'Aluno', null, 14),
  ('regulatorio', 'Regulatório e LGPD', null, 15),
  ('contencioso', 'Contencioso', null, 16),
  ('rede_marca', 'Rede e marca', null, 17);

insert into public.m4_acordo_subcategorias (key, categoria, nome, escopo, perfil, ordem) values
  ('gestao_contrato', 'gestao', 'Contrato de gestão', 'ambos', null, 1),
  ('gestao_dados_lgpd', 'gestao', 'Contrato de dados (LGPD)', 'ambos', null, 2),
  ('gestao_aditivo', 'gestao', 'Aditivos', 'ambos', null, 3),
  ('gestao_pessoas', 'gestao', 'Pessoas da M4 que atuam na unidade', 'ambos', null, 4),
  ('gestao_por_modulo', 'gestao', 'Gestão por módulo', 'm4', null, 5),
  ('assinatura_plataforma', 'gestao', 'Assinatura da plataforma', 'm4', null, 6),
  ('propostas', 'gestao', 'Propostas', 'm4', null, 7),
  ('contrato_social', 'societario', 'Contrato social e alterações', 'ambos', null, 1),
  ('acordo_socios', 'societario', 'Acordo de sócios', 'ambos', null, 2),
  ('procuracoes', 'societario', 'Procurações', 'ambos', null, 3),
  ('cotas_equity', 'societario', 'Cotas e Equity Partners (M4 Business)', 'm4', null, 4),
  ('bts', 'projetos', 'Built to suit (BTS)', 'm4', null, 1),
  ('turn_key', 'projetos', 'Turn key', 'm4', null, 2),
  ('estudo_ponto', 'projetos', 'Estudos de ponto e consultoria', 'm4', null, 3),
  ('carta_intencao', 'projetos', 'Cartas de intenção e reserva de terreno', 'm4', null, 4),
  ('trabalho_clt', 'trabalho', 'CLT', 'ambos', 'trabalhista_clt', 1),
  ('trabalho_pj', 'trabalho', 'PJ', 'ambos', null, 2),
  ('trabalho_mei', 'trabalho', 'MEI', 'ambos', null, 3),
  ('trabalho_estagio', 'trabalho', 'Estágio', 'ambos', 'trabalhista_estagio', 4),
  ('trabalho_jovem_aprendiz', 'trabalho', 'Jovem aprendiz', 'ambos', null, 5),
  ('trabalho_rpa', 'trabalho', 'Autônomo (RPA)', 'ambos', null, 6),
  ('trabalho_terceirizado', 'trabalho', 'Terceirizado', 'ambos', null, 7),
  ('trabalho_distrato', 'trabalho', 'Distratos e rescisões', 'ambos', null, 8),
  ('prest_desenvolvimento', 'prestadores', 'Desenvolvimento', 'm4', null, 1),
  ('prest_design', 'prestadores', 'Design e marca', 'm4', null, 2),
  ('prest_contabilidade', 'prestadores', 'Contabilidade', 'm4', null, 3),
  ('prest_advocacia', 'prestadores', 'Advocacia', 'm4', null, 4),
  ('prest_arquitetura', 'prestadores', 'Arquitetura e engenharia', 'm4', null, 5),
  ('nda', 'confidencialidade', 'NDA e termos de confidencialidade', 'm4', null, 1),
  ('cessao_direitos', 'confidencialidade', 'Cessão de direitos de código e de criação', 'm4', null, 2),
  ('dig_hospedagem', 'servicos_digitais', 'Hospedagem e banco de dados', 'm4', null, 1),
  ('dig_whatsapp', 'servicos_digitais', 'WhatsApp Business/Meta', 'm4', null, 2),
  ('dig_google', 'servicos_digitais', 'Google Workspace', 'm4', null, 3),
  ('dig_email', 'servicos_digitais', 'E-mail', 'm4', null, 4),
  ('dig_ia', 'servicos_digitais', 'APIs de IA', 'm4', null, 5),
  ('dig_mapas', 'servicos_digitais', 'Mapas', 'm4', null, 6),
  ('dig_dominios', 'servicos_digitais', 'Domínios', 'm4', null, 7),
  ('pi_marca', 'propriedade_intelectual', 'Registro de marca no INPI (M4, módulos, IAs)', 'm4', null, 1),
  ('pi_software', 'propriedade_intelectual', 'Registro de software', 'm4', null, 2),
  ('pi_licencas', 'propriedade_intelectual', 'Licenças de uso (bibliotecas 3D, fontes)', 'm4', null, 3),
  ('forn_marcas_equipamentos', 'fornecedores', 'Acordos com marcas de equipamentos (descontos, representação)', 'm4', null, 1),
  ('forn_manutencao_escritorio', 'fornecedores', 'Manutenção predial do escritório', 'm4', null, 2),
  ('forn_outros', 'fornecedores', 'Outros serviços', 'm4', null, 3),
  ('forn_manut_equipamentos', 'fornecedores', 'Manutenção de equipamentos (máquinas)', 'academia', null, 4),
  ('forn_manut_estrutura', 'fornecedores', 'Manutenção de estrutura (ar-condicionado, elétrica, hidráulica, elevador, gerador, dedetização)', 'academia', null, 5),
  ('forn_compra_equipamentos', 'fornecedores', 'Equipamentos (compra e garantia)', 'academia', null, 6),
  ('forn_limpeza', 'fornecedores', 'Limpeza', 'academia', null, 7),
  ('forn_seguranca', 'fornecedores', 'Segurança e portaria', 'academia', null, 8),
  ('forn_software', 'fornecedores', 'Software (EVO etc.)', 'academia', null, 9),
  ('forn_energia', 'fornecedores', 'Energia e utilidades', 'academia', null, 10),
  ('imovel_locacao', 'imovel', 'Locação', 'ambos', 'locacao', 1),
  ('imovel_iptu', 'imovel', 'IPTU', 'ambos', 'iptu', 2),
  ('imovel_condominio', 'imovel', 'Condomínio', 'ambos', null, 3),
  ('imovel_bts', 'imovel', 'Built to suit (BTS)', 'academia', null, 4),
  ('imovel_comodato', 'imovel', 'Comodato e cessão de espaço (lanchonete, loja)', 'academia', null, 5),
  ('banco_conta_pj', 'bancos', 'Conta PJ', 'ambos', null, 1),
  ('banco_convenio', 'bancos', 'Convênio de cobrança (boleto/Pix)', 'ambos', null, 2),
  ('banco_api', 'bancos', 'Acesso por API', 'ambos', null, 3),
  ('banco_emprestimo', 'bancos', 'Empréstimos e financiamentos', 'ambos', null, 4),
  ('banco_leasing', 'bancos', 'Leasing e locação de máquinas', 'academia', null, 5),
  ('banco_maquininha', 'bancos', 'Maquininhas e adquirência', 'academia', null, 6),
  ('banco_seguro', 'bancos', 'Seguros', 'ambos', null, 7),
  ('com_agregador', 'comercial', 'Agregadores (Wellhub, TotalPass)', 'academia', null, 1),
  ('com_parceria', 'comercial', 'Parcerias e convênios com empresas', 'academia', null, 2),
  ('com_patrocinio', 'comercial', 'Patrocínios e permutas', 'academia', null, 3),
  ('com_personal', 'comercial', 'Personal externo (cessão de espaço)', 'academia', null, 4),
  ('lic_alvara', 'licencas', 'Alvará de funcionamento', 'academia', null, 1),
  ('lic_avcb', 'licencas', 'AVCB/bombeiros', 'academia', null, 2),
  ('lic_vigilancia', 'licencas', 'Vigilância Sanitária', 'academia', null, 3),
  ('lic_pmoc', 'licencas', 'PMOC e ART do ar-condicionado', 'academia', null, 4),
  ('lic_cref', 'licencas', 'Registro no CREF e responsável técnico', 'academia', null, 5),
  ('lic_certificado', 'licencas', 'Certificado digital', 'academia', null, 6),
  ('aluno_adesao', 'aluno', 'Termo de adesão (versões)', 'academia', null, 1),
  ('aluno_regulamento', 'aluno', 'Regulamento interno', 'academia', null, 2),
  ('aluno_parq', 'aluno', 'PAR-Q e termo de responsabilidade', 'academia', null, 3),
  ('aluno_privacidade', 'aluno', 'Política de privacidade (LGPD)', 'academia', null, 4),
  ('reg_privacidade', 'regulatorio', 'Política de privacidade', 'm4', null, 1),
  ('reg_termos_uso', 'regulatorio', 'Termos de uso da plataforma', 'm4', null, 2),
  ('reg_certificado', 'regulatorio', 'Certificado digital', 'm4', null, 3),
  ('cont_trabalhista', 'contencioso', 'Trabalhista', 'ambos', null, 1),
  ('cont_civel', 'contencioso', 'Cível', 'ambos', null, 2),
  ('cont_procon', 'contencioso', 'Procon e consumidor', 'academia', null, 3),
  ('cont_notificacoes', 'contencioso', 'Notificações recebidas e enviadas', 'ambos', null, 4),
  ('rede_franquia', 'rede_marca', 'Franquia (COF, contrato)', 'academia', 'franquia', 1),
  ('rede_licenca_marca', 'rede_marca', 'Licença de marca', 'academia', null, 2);

create table public.legal_contrato_partes (
  contrato_id uuid not null references public.legal_contratos(id),
  unidade_id uuid not null references public.m4_unidades(id),
  papel text not null check (papel in ('contratante', 'contratada', 'parte')),
  primary key (contrato_id, unidade_id)
);
comment on table public.legal_contrato_partes is 'Unidades (CNPJ) que são parte de um contrato além da dona — o contrato de gestão aparece na M4 e na academia.';

alter table public.m4_acordo_categorias enable row level security;
alter table public.m4_acordo_subcategorias enable row level security;
alter table public.legal_contrato_partes enable row level security;
create policy "m4_acordo_categorias ler" on public.m4_acordo_categorias for select to authenticated using (true);
create policy "m4_acordo_subcategorias ler" on public.m4_acordo_subcategorias for select to authenticated using (true);
create policy "legal_contrato_partes ler" on public.legal_contrato_partes for select using (has_role(auth.uid(), 'admin'::app_role));

alter table public.legal_contratos
  add column unidade_id uuid references public.m4_unidades(id),
  add column subcategoria text references public.m4_acordo_subcategorias(key);

create or replace function public.legal_contrato_preencher_novo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.unit_id is distinct from old.unit_id and new.unidade_id is not distinct from old.unidade_id then
    new.unidade_id := null;
  end if;
  if tg_op = 'UPDATE' and new.perfil is distinct from old.perfil and new.subcategoria is not distinct from old.subcategoria then
    new.subcategoria := null;
  end if;
  if new.unidade_id is null then
    select id into new.unidade_id from public.m4_unidades where legal_unit_id = new.unit_id;
  end if;
  if new.subcategoria is null then
    select key into new.subcategoria from public.m4_acordo_subcategorias where perfil = new.perfil order by ordem limit 1;
  end if;
  return new;
end;
$$;
revoke all on function public.legal_contrato_preencher_novo() from public, anon, authenticated;
grant execute on function public.legal_contrato_preencher_novo() to service_role;

create trigger legal_contratos_preencher_novo before insert or update of unit_id, perfil on public.legal_contratos
  for each row execute function public.legal_contrato_preencher_novo();

update public.legal_contratos c set
  unidade_id = (select u.id from public.m4_unidades u where u.legal_unit_id = c.unit_id),
  subcategoria = (select s.key from public.m4_acordo_subcategorias s where s.perfil = c.perfil order by s.ordem limit 1);
