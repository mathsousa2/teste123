create table public.legal_gabaritos (
  perfil          text    not null,
  campo           text    not null,
  ordem           integer not null,
  rotulo          text    not null,
  tipo            text    not null,
  obrigatorio     boolean not null default true,
  o_que_procurar  text    not null,
  ativo           boolean not null default true,
  primary key (perfil, campo),
  constraint legal_gabaritos_perfil_ck
    check (perfil = any (array['locacao','franquia','iptu'])),
  constraint legal_gabaritos_tipo_ck
    check (tipo = any (array['texto','numero','data','moeda','percentual']))
);

alter table public.legal_gabaritos enable row level security;

-- Ler: quem usa o M4 Legal. O gabarito é configuração global, não tem unidade —
-- por isso `legal_pode`, e não `legal_pode_unidade` como em `legal_campos`.
create policy legal_gabaritos_ler on public.legal_gabaritos
  for select to authenticated
  using (public.legal_pode(auth.uid()));

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values
  ('locacao','aluguel_mensal',   1,'Aluguel mensal',      'moeda', true,'o valor do aluguel mensal, como está impresso'),
  ('locacao','inicio_vigencia',  2,'Início da vigência',  'data',  true,'a data de início da locação'),
  ('locacao','prazo_meses',      3,'Prazo em meses',      'numero',true,'o prazo do contrato em meses'),
  ('locacao','indice_reajuste',  4,'Índice de reajuste',  'texto', true,'o índice de reajuste (IGP-M, IPCA, INPC…)'),
  ('locacao','dia_vencimento',   5,'Dia do vencimento',   'numero',true,'o dia do mês em que o aluguel vence'),
  ('locacao','locador',          6,'Locador',             'texto', true,'quem recebe o aluguel: razão social e CNPJ, ou nome e CPF'),
  ('locacao','imovel_endereco',  7,'Endereço do imóvel',  'texto', true,'o endereço do imóvel locado, com o número'),
  ('locacao','imovel_matricula', 8,'Matrícula do imóvel', 'texto', true,'o número da matrícula do imóvel e o cartório');

insert into public.legal_gabaritos (perfil, campo, ordem, rotulo, tipo, obrigatorio, o_que_procurar) values
  ('iptu','exercicio',           1,'Exercício',              'numero', true,
   'o exercício do lançamento, no cabeçalho, em "EXERCÍCIO" — é o ano a que o imposto se refere'),
  ('iptu','total_a_pagar',       2,'Total a pagar',          'moeda',  true,
   'o "TOTAL A PAGAR" do bloco VALOR A PAGAR. ATENÇÃO: não é o "imposto a pagar" do demonstrativo predial — o TOTAL A PAGAR já desconta o valor compensado e soma a atualização monetária'),
  ('iptu','vencimento_primeira', 3,'Vencimento da 1ª',       'data',   true,
   'a "DATA DE VENCIMENTO DA 1ª PRESTAÇÃO"'),
  ('iptu','cadastro_imovel',     4,'Cadastro do imóvel',     'texto',  true,
   'o "CADASTRO DO IMÓVEL" no cabeçalho — o SQL, onze dígitos no formato 999.999.9999-9'),
  ('iptu','notificacao_numero',  5,'Número da notificação',  'texto',  true,
   'o número da notificação de lançamento, o "NL" do cabeçalho — dentro de um mesmo exercício, a de número maior cancela e substitui a anterior'),
  ('iptu','endereco_imovel',     6,'Endereço do imóvel',     'texto',  true,
   'o endereço do imóvel lançado, com o número'),
  ('iptu','contribuinte',        7,'Contribuinte',           'texto',  true,
   'o contribuinte: quem deve o imposto, com nome e CPF ou razão social e CNPJ. Se o documento disser "INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente — é uma resposta, não uma falha'),
  ('iptu','solicitante',         8,'Solicitante',            'texto',  false,
   'o solicitante da 2ª via, no rodapé. NÃO é o contribuinte: quase sempre é outra pessoa, e confundir os dois é erro grave'),
  ('iptu','uso',                 9,'Uso do imóvel',          'texto',  false,
   'o uso do imóvel: comercial, residencial, ou comercial/residencial'),
  ('iptu','area_construida',    10,'Área construída',        'numero', false,
   'a área construída em metros quadrados'),
  ('iptu','area_terreno',       11,'Área do terreno',        'numero', false,
   'a área do terreno em metros quadrados');

create function public.legal_worker_gabarito(_perfil text)
returns table(campo text, ordem integer, rotulo text, tipo text,
              obrigatorio boolean, o_que_procurar text)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select g.campo, g.ordem, g.rotulo, g.tipo, g.obrigatorio, g.o_que_procurar
    from public.legal_gabaritos g
   where g.perfil = _perfil and g.ativo
   order by g.ordem;
$function$;

-- Toda função criada em `public` neste projeto nasce com EXECUTE para `anon` e
-- `authenticated` (ALTER DEFAULT PRIVILEGES). `revoke from public` NÃO alcança
-- papel nomeado: tem de ser pelo nome. O gabarito não é do navegador.
revoke execute on function public.legal_worker_gabarito(text) from anon, authenticated;
grant  execute on function public.legal_worker_gabarito(text) to service_role, worker_banco;