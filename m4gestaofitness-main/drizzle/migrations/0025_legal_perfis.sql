create table public.legal_perfis (
  perfil        text primary key,
  preambulo     text not null,
  regra_cadeia  text not null,
  regra_data    text not null,
  avisos        text,
  usa_faixas    boolean not null default false,
  ativo         boolean not null default true,
  constraint legal_perfis_perfil_ck
    check (perfil = any (array['locacao','franquia','iptu']))
);

alter table public.legal_perfis enable row level security;

create policy legal_perfis_ler on public.legal_perfis
  for select to authenticated
  using (public.legal_pode(auth.uid()));

insert into public.legal_perfis (perfil, preambulo, regra_cadeia, regra_data, avisos, usa_faixas)
values (
  'locacao',
  'Você lê contratos de locação não residencial brasileiros e devolve uma ficha.',
$cadeia$Uma cadeia pode ter contrato e aditivos. O aditivo ALTERA o contrato: quando
os dois falarem do mesmo campo, vale o mais recente, e diga isso em
`observacao`, citando o aditivo.$cadeia$,
$data$A DATA DE CADA DOCUMENTO — a terceira lista, `datas`.
Para CADA documento da cadeia, devolva a data do FECHO: aquela que vem logo
antes das assinaturas, quase sempre com a cidade na frente — "São Paulo, 01 de
novembro de 2024". É ela que diz qual papel é mais novo.
NÃO é a primeira data que você encontrar. Um contrato de locação costuma citar
a transcrição do imóvel, contratos anteriores e o início da vigência ANTES de
chegar ao fecho — e nenhuma dessas é a data do documento. O fecho fica no fim,
e costuma ser a última data do texto.
Não achou o fecho de um documento? Deixe esse documento FORA da lista. Data
ausente é melhor que data errada: com ela a cadeia é ordenada e um aditivo
anterior ao contrato é recusado, então uma data errada aqui estraga a leitura
inteira.$data$,
  null,
  true
);

insert into public.legal_perfis (perfil, preambulo, regra_cadeia, regra_data, avisos, usa_faixas)
values (
  'iptu',
  'Você lê Notificações de Lançamento de IPTU da Prefeitura de São Paulo e devolve uma ficha.',
$cadeia$Uma cadeia pode ter mais de uma Notificação do mesmo exercício, e o número NL
as ordena: a de número MAIOR cancela e substitui a anterior. O próprio documento
diz isso, com a mensagem "RETIFICACAO-CANCELA E SUBSTITUI NR 01". Quando duas
falarem do mesmo campo, vale a de NL maior, e diga isso em `observacao`, citando
a retificação.$cadeia$,
$data$A DATA DE CADA DOCUMENTO — a terceira lista, `datas`.
A Notificação NÃO tem fecho nem assinatura. Não procure "São Paulo, <data>"
antes de assinaturas: isso não existe neste documento.
O que data a Notificação é o EXERCÍCIO, e o fato gerador é sempre 1º de janeiro
dele. Para cada documento, devolva 01/01/<exercício>, com o ano impresso no
cabeçalho em "EXERCÍCIO".
NÃO use a data de emissão do rodapé: ela é a data em que a 2ª via foi tirada,
não a do lançamento, e pode ser meses depois.$data$,
$avisos$DUAS ARMADILHAS DESTE DOCUMENTO.
O "TOTAL A PAGAR" não é o imposto calculado. O demonstrativo predial traz um
"imposto a pagar" maior, e o TOTAL A PAGAR já desconta o valor compensado e soma
a atualização monetária. É o TOTAL A PAGAR que vale.
Contribuinte e Solicitante são pessoas diferentes na maioria dos documentos. O
contribuinte é quem deve o imposto; o solicitante é quem tirou a 2ª via, e
aparece no rodapé. Não troque um pelo outro. E se o contribuinte estiver como
"INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente: é uma
resposta, não uma falha de leitura.$avisos$,
  false
);

create function public.legal_worker_perfil(_perfil text)
returns table(preambulo text, regra_cadeia text, regra_data text,
              avisos text, usa_faixas boolean)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select p.preambulo, p.regra_cadeia, p.regra_data, p.avisos, p.usa_faixas
    from public.legal_perfis p
   where p.perfil = _perfil and p.ativo;
$function$;

revoke execute on function public.legal_worker_perfil(text) from public, anon, authenticated;
grant  execute on function public.legal_worker_perfil(text) to service_role, worker_banco;