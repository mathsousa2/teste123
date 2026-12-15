---
data: 2026-09-10T18:20:00Z
titulo: As decisões que só existiam no andaime — extraídas antes que um `git clean` as apagasse
estado: extraído e conferido em 10/09/2026; os 15 arquivos-fonte seguem ignorados pelo git e só existem neste clone
---

# Decisões do andaime

> 🔴 **Por que este arquivo existe.** Treze rotas `tela-teste-*.tsx` e dois `andaime*.ts` carregam
> **38 KB de decisão de desenho** em blocos de comentário. Os quinze estão no `.gitignore` — e com
> razão, porque os vetores de dado dentro deles trazem nome inteiro de fornecedor e de funcionário,
> e o repositório vive no GitHub. ⚠️ **Consequência medida: um `git clean -fdx` apaga tudo isso e
> não há de onde reconstruir** — nenhum outro clone tem, e `tmutil destinationinfo` diz
> «No destinations configured», então não há Time Machine.
>
> ⭐ **O que se extraiu:** só os blocos de comentário, nunca uma linha de dado. O corte é mecânico —
> as expressões `/* … */` do arquivo, e nada mais.
>
> ⚠️ **Oito nomes vazaram do dado para dentro dos comentários e foram REDIGIDOS**, trocados por um
> rótulo derivado do contexto: `‹franqueadora›`, `‹empresa do grupo›`, `‹banco›`,
> `‹concessionária de energia›`, `‹fornecedor do aporte›`, `‹histórico de crédito›`,
> `‹PIX recebido›`, `‹prefixo comum›`. Conferido depois da troca: **zero** nomes do dado presentes,
> **zero** CPF ou CNPJ em qualquer formato. Os originais continuam nos arquivos-fonte deste clone.
>
> ⚠️ **Isto não substitui os arquivos.** É a decisão sem o dado. Quem precisar dos números por
> lançamento tem de abrir o andaime — e ele pode não existir mais.


---

## `src/routes/tela-teste-acento-m4.tsx`
*2 blocos de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste.

Compara cinco tratamentos do acento da área M4 na tela `/conta`.
`styles.css` e `registry.ts` continuam intocados: o token é sobrescrito só no
wrapper de cada bloco. Apagar depois da decisão.

O corpo abaixo é a marcação de `src/routes/conta.tsx` (cabeçalho do hub + as
três seções), sem os hooks de auth/mutação — estado local e falso, para a
rota abrir sem sessão.

Onde o acento aparece. `--primary` sozinho não separa fill de texto — as duas
utilidades leem a mesma variável —, então a C, que muda só o texto e a borda,
precisa trocar classe, não token.

---

## `src/routes/tela-teste-agrupamentos.tsx`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste. Apagar depois da decisão.

Simulação completa das opções de agrupamento da conciliação, com as 414
linhas REAIS de julho/2026 de Rio das Pedras. Nenhuma amostra, nenhum número
inventado.

🔴 TODO contador aqui é CALCULADO a partir de `JULHO` em tempo de render. Se
eu escrevesse os totais à mão, eles poderiam divergir do dado e a simulação
viraria desenho. É a regra do §1 do CLAUDE.md aplicada ao próprio mockup.

⭐ A opção D não estava nas três que eu propus: ela apareceu OLHANDO o dado
completo. Em 03/07 saem 17 PIX de exatamente R$ 104,20; em 31/07, 19 de
R$ 275,60 e 7 de R$ 265,00. São lotes de folha, e nenhuma das outras três os
enxerga.

---

## `src/routes/tela-teste-area-m4.tsx`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste, sem guarda de auth.

Refaz dentro do app as duas telas do mockup «Acima dos módulos»:
  Tela 1 — «Minha conta» como área do M4, com a seção «Meus módulos»
  Tela 2 — «Quem tem acesso a quê»

Casco do hub (`hub.tsx`), não `AppShell`: o rail de 60 px faz parte da tela.
O acento é sobrescrito SÓ no wrapper — `styles.css` e `registry.ts` intocados.
Apagar depois da decisão.

⚠️ Tudo marcado com INVENTADO abaixo não tem origem no banco.

---

## `src/routes/tela-teste-auditoria-evo.tsx`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste. Apagar depois da decisão.

A auditoria EVO × extrato, como FAIXA no topo da `/finance/conciliacao`.
Não é aba nem tela: auditoria não é destino — ninguém acorda querendo
auditar. É conferência que se consulta ENQUANTO se classifica, e quem
classifica é exatamente quem precisa dela.

🔴 Os números são REAIS, medidos em São Paulo em 08 e 09/09/2026, para
Rio das Pedras. Mockup com dado inventado esconderia o que a tela precisa
mostrar: o cartão fecha a 1,0% e o PIX tem um buraco de R$ 118 mil.

A faixa aparece aqui SOBRE um esboço da conciliação, de propósito. A
pergunta de desenho não é «a faixa está bonita?», é «ela grita mais alto
que o trabalho de classificar?» — e isso só se vê com o trabalho ao lado.

---

## `src/routes/tela-teste-conciliacao-legal.tsx`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste. Apagar depois da decisão.

Duas perguntas do Gustavo, no mesmo lugar porque a resposta é a mesma tela:
  1. «vem muitas linhas, podíamos agrupar né?»
  2. «reconhecimento de informações do Legal — locador, CNPJ — sinalizados
      nas linhas da conciliação?»

🔴 TODO número e TODO casamento aqui são MEDIDOS em 09/09/2026, contra o
Supabase de São Paulo. Rio das Pedras, julho/2026. Casamento inventado
provaria que a ideia é bonita, não que ela funciona.

⭐ ALINHAMENTO: o selo do Legal vem ANTES do valor, e a coluna do valor tem
largura fixa. Selo depois do número faz a coluna dançar conforme o texto do
selo — foi o que o Gustavo viu no primeiro corte, e ele tem razão: número que
não alinha se lê pior, e `tabular-nums` não salva se a coluna se move.

---

## `src/routes/tela-teste-eixos.tsx`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste. Apagar depois da decisão.

A ideia do Gustavo: agrupar a conciliação por MAIS DE UM eixo ao mesmo tempo —
«o que entrou / data / contraparte» e «o que saiu / data / contraparte».

🔴 Metade da ideia é ótima e a outra metade não paga, e o dado mostra as duas.
Medido sobre as 414 linhas reais de julho/2026, Rio das Pedras:

  histórico sozinho              21 nós
  direção > histórico            21 nós   ← a direção é DE GRAÇA
  direção > tipo > histórico     21 nós   ← «tipo» também
  direção > dia                  46 nós
  direção > contraparte         173 nós
  direção > dia > contraparte   384 nós   ← 1,1 linha por nó: inútil

⭐ A direção não fragmenta porque histórico NÃO atravessa direção: «PIX
ENVIADO» é sempre saída, «‹histórico de crédito›» é sempre entrada.
Ganha-se o significado sem pagar em linhas.

⚠️ Por isso esta tela mostra o CUSTO de cada eixo ao vivo. A decisão não é
«quais eixos são bonitos», é «quais dividem sem estilhaçar» — e isso só o
dado responde.

---

## `src/routes/tela-teste-evo-dados.tsx`
*3 blocos de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável, sem link, sem teste. Apagar depois da decisão.

Três formas de responder «quais dados eu tenho do EVO», lado a lado.

🔴 Os números são REAIS, medidos em São Paulo em 08/09/2026. Mockup com dado
inventado esconde exatamente o problema que a tela precisa mostrar: a
cobertura do EVO é um remendo, e só UM mês numa unidade tem os quatro
conjuntos.

Identidade lida do registro (§2 do CLAUDE.md), não cravada: o chão e o acento
saem de `MODULES.finance`. Fora do AppShell o `FaviconSwitcher` não roda, por
isso o chão é aplicado no wrapper — só aqui, e some com a rota.

A tela de hoje é um assistente de 4 passos (Credencial → Conferir conexão →
Trazer recebimentos → Lançar no DRE). Isso serve a quem CONFIGURA, uma vez. O
diretor financeiro vive no passo 4: ele está lançando, não configurando.

D recolhe o passo 1 na engrenagem e os passos 2–3 no menu, deixando na tela só
o que veio da API no mês. É a proposta do Gustavo, literal.

E é a mesma coisa MAIS uma faixa de estado que só aparece quando algo está
quebrado — porque recolher o caminho de recuperação dentro de um menu o torna
invisível justamente para quem já está perdido. Em 08/09/2026 a tela dizia
«credenciais não configuradas», que era verdade, e foi lida como «não está
respondendo».

O fluxo de lançar. Três guardas, e cada uma saiu de uma regra do CLAUDE.md:

§3 «meia contagem é contagem errada» → o total a lançar tem de bater com o
   total do mês. Desmarcar uma forma e lançar assim mesmo é lançar um pedaço
   sem que ninguém veja qual.
§3 «não sei ≠ não tem» → a auditoria contra o extrato tem TRÊS estados, não
   dois: confere, diverge, e «ainda não medi». Aqui ela está no terceiro, e
   diz isso — eu não posso consultar `banco_transacoes` (nome e CPF).
§4.4 «não apagar dado» → mês já lançado não relança em silêncio.

---

## `src/routes/tela-teste-lancar.tsx`
*38 blocos de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável. Apagar depois da decisão.

Pedido do Gustavo: juntar AGRUPAMENTO e FILTRO numa tela só, para um
financeiro LEIGO — «tem que entender e ficar muito intuitivo dele lançar o
que pagou/recebeu».

🔴 A decisão de desenho que muda tudo: leigo não CLASSIFICA, leigo RESPONDE.
Por isso a tela não é uma lista de 384 linhas com um seletor de categoria em
cada uma. É uma lista de PERGUNTAS, e cada pergunta cobre muitas linhas.
Medido: 384 lançamentos viram 15 perguntas.

⭐ E o filtro vira agrupamento, não escondimento. Hoje a tela tem
«Tudo / Saídas / Entradas» como filtro — e com «Saídas» escolhido você vê
R$ 554.705,36 saindo e NÃO vê os R$ 537.241,02 entrando, então o saldo do
mês não aparece em aba nenhuma. Aqui o cabeçalho mostra o mês inteiro
sempre, e o único filtro é «só o que falta», que não esconde dinheiro:
esconde trabalho já feito.

🔴 O extrato cru de agosto soma ZERO — o CONTAMAX varre o saldo todo dia e
devolve no seguinte, R$ 450.000,18 em 21 linhas. Somar o extrato e mostrar
«zero» seria verdade aritmética e mentira econômica. A tela separa isso.

Dados: 384 linhas reais, Rio das Pedras, agosto/2026, Santander.
CPF de aluno mascarado na origem.

CNPJ → nome, do registro público da Receita (brasilapi).

⭐ É isto que transforma «‹CNPJ redigido›» em «Wellhub» na tela. CNPJ é dado
público: nomear não custa chave, não custa permissão e não guarda dado
pessoal de ninguém.

O cronograma de financiamento do Finance, agosto/2026 (`financiamento_parcelas`).

🔴 POR QUE ISTO EXISTE: o Gustavo perguntou «esses 263 não está contando como
saída os financiamentos que paguei para minhas outras empresas?». Estava
contando — no balde errado.

Medido: das 15 saídas para empresas do grupo em agosto, **SETE são parcela de
financiamento**, R$ 154.820,40. A tela mostrava R$ 4.393,18 de financiamento,
porque só reconhecia a ÚNICA linha que o banco rotulou
(«‹banco›/FINANC. C/ GARANTIA»). Errava por 34 vezes.

⚠️ O crédito está em CNPJ de outra empresa do grupo de propósito — usam a
avaliação do grupo econômico para tomar crédito, e quem paga é a Rio das
Pedras. Por isso «PIX para empresa minha» NÃO é sinônimo de transferência.

A parcela que explica esta saída, se houver.

🔴 TOLERÂNCIA DE UM REAL, NÃO DE UM CENTAVO — e o número saiu de um erro.
Com tolerância de R$ 0,02 esta regra achava SEIS parcelas. A sétima, a
`CDC Aricanduva 370K`, tem R$ 9.846,72 no cronograma e saiu do banco por
R$ 9.846,76: **quatro centavos**. O cronograma é PROJEÇÃO, o extrato é o que
saiu — casar ao centavo exato perde parcela de verdade.

⚠️ E a janela é de 5 dias porque vencimento não é dia de pagamento: a
   `CDC Total Health` vence 15/08 e saiu 17/08.

A chave do GRUPO. Mais fina que `chave` de propósito.

🔴 Sem isto a tela mentia: Wellhub e TotalPass caíam no mesmo cartão, que
dizia «Repasse da Wellhub · vai para GymPass» com a linha da TotalPass
dentro. É o defeito do §3.1 do CLAUDE.md — o rótulo descrevendo UM membro
e valendo para todos. Cinco lotes de pagamento tinham o mesmo problema.

🔴 QUANDO A MÁQUINA NÃO PODE SABER, ELA PERGUNTA — não chuta.

Dinheiro que sai para uma empresa do grupo pode ser três coisas com
destinos OPOSTOS, e nenhuma pista no extrato distingue:
  · empréstimo → é ATIVO, a outra empresa deve, vai voltar
  · rateio     → é DESPESA, só dividida (medido: o boleto YAPAY de
                 R$ 2.142,60 com a Aricanduva pondo exatamente metade)
  · aporte     → decisão de sócio, não é despesa nem ativo circulante

⚠️ Em 09/09 eu li os R$ 49.862,81 como «duplicidade corrigida» a partir do
   padrão «duas saídas, uma volta». O Gustavo corrigiu: foi empréstimo
   informal. O padrão bate com as duas histórias, e eu escolhi a que me
   ocorreu primeiro em vez de admitir que não sabia. Daí esta lista.

🔴 FINANCIAMENTO ANTES DE GRUPO. A ordem é a decisão.

Invertida, R$ 154.820,40 de serviço de dívida viram «transferência entre
empresas suas» — e o resultado do mês passa a mentir por esse valor. É a
mesma regra que o registro de 09/09 já tinha escrito sobre a conciliação:
financiamento PRIMEIRO, grupo depois.

🔴 FRANQUEADORA ANTES DE GRUPO — e o nome quase me enganou.

«‹franqueadora›» começa igual a «‹prefixo comum›», que é
empresa do grupo. Eu classifiquei os R$ 25.666,39 como dinheiro entre
empresas suas por causa do prefixo. O Gustavo corrigiu: é a FRANQUEADORA,
cobrando royalties e fundo de propaganda — **despesa da operação**, que
reduz o resultado do mês.

⭐ Medido: chega por BOLETO, mensal, R$ 23.875 a R$ 25.747, começando em
julho/2026. Antes disso havia uma série por PIX, decrescente, sob o nome
curto — podem ser a mesma contraparte que trocou de canal, e por nome não
dá para decidir: PIX enviado não traz CNPJ. O contrato de franquia no Legal
resolve, e com ele o valor vira conferível contra o faturamento, como o
IPTU já é (R$ 118.575,70 ÷ 10 = R$ 11.857,57, exato).

🔴 PAGAMENTOS IGUAIS NO MESMO DIA — e por que isto NÃO mora dentro de um grupo.

O detector anterior vivia no cartão e casava por DESTINATÁRIO. Ele pegou os
R$ 49.862,81 da Aricanduva e **deixou passar R$ 20.331,71** — a conta de luz
de agosto, paga duas vezes no dia 17: uma por débito automático («luz enel»)
e outra pelo internet banking («‹concessionária de energia›»). Mesmo credor,
dois canais, dois nomes diferentes no extrato. Confirmado pelo Gustavo em
09/09: «houve um erro nesse mês e pagamos a conta de luz 2x».

⭐ Duplicata CRUZA categoria por natureza — a luz é «consumo», a Aricanduva é
«grupo». Um detector preso dentro de um cartão nunca veria as duas. Por isso
ele subiu para o mês inteiro.

⚠️ E ele ignora LOTE de propósito. Três ou mais pagamentos iguais no mesmo dia
é folha ou benefício — medido em agosto: 18 × R$ 275,60, 17 × R$ 117,83, cada
um para uma pessoa diferente. Duplicata é PAR.

⚠️ Piso de R$ 1.000: abaixo disso o par vira coincidência (dois PIX de R$ 140
para duas pessoas no mesmo dia). Medido em agosto: 8 pares no mês, 4 acima do
piso, e os 2 maiores são os 2 que interessam.

O que uma PESSOA já explicou sobre um par, com a data em que explicou.

🔴 POR QUE ISTO EXISTE E NÃO É GAMBIARRA. O empréstimo dos R$ 49.862,81 é
INFORMAL — não tem contrato, não tem prazo, não tem cronograma. Então o M4 é
o único lugar do mundo onde ele pode estar escrito. Conhecimento informal
precisa de onde morar, senão vive só na cabeça de quem estava na sala.

⚠️ E a tela nunca deve DEDUZIR isto. O padrão «duas saídas, uma volta» bate
com «pagou em duplicidade» E com «emprestou» — e a resposta real, dita pelo
Gustavo em 09/09/2026, é as DUAS: «foi um erro do financeiro por isso foi
devolvido, sendo configurado apenas 1 empréstimo de Rio das Pedras para
Aricanduva de 49.862». Eu já li esse padrão de um jeito e depois do outro,
cada vez escolhendo o que me ocorreu primeiro.

⭐ Na tela de verdade isto é linha de tabela, escrita por quem sabe. Aqui é
constante porque é andaime.

Aviso que só existe olhando o GRUPO inteiro, nunca uma linha.

⭐ Por isso mora aqui e não na ficha: a ficha é calculada por linha, e um
fato do conjunto calculado a partir de um membro é exatamente o defeito
que esta tela já cometeu uma vez.

Mesma saída, mesmo dia, mesmo destinatário, mais de uma vez.

🔴 E CONFERE SE VOLTOU. A primeira versão gritava «saíram 2 pagamentos
idênticos de R$ 49.862,81 para a Aricanduva no dia 24» e não sabia que
R$ 49.862,81 voltaram da Aricanduva **no mesmo dia**. O erro já estava
resolvido, e o aviso mandava a pessoa procurar um problema que não existia
mais.

⚠️ Alarme que ignora a correção é alarme falso — e alarme falso ensina a
   ignorar os verdadeiros, que é o pior estrago que um aviso pode fazer.

🔴 Ordem por PERGUNTA primeiro, dinheiro depois.

Ordenar só por valor põe «dinheiro indo e voltando da aplicação»
(R$ 450.000,18) no topo — a linha que menos exige da pessoa, ocupando o
lugar de quem chegou para trabalhar. O leigo abre a tela e tem de ver o
que depende dele.

⭐ O detalhe de cada linha da conta sai da MESMA `fichaDa`. Se saísse de uma
segunda regra, o número da linha e a lista que abre embaixo poderiam
discordar — e a tela se desmentiria ao ser aberta, que é o pior lugar para
discordar de si mesma.

🔴 AS PONTAS AGORA VÊM DO BANCO — e caem para a anotação quando ele não tem.

`banco_saldos` começou a ser gravado em 09/09/2026, então agosto NÃO tem
leitura nenhuma: a consulta devolve «não sei» nas duas pontas e a tela usa
as anotações do Gustavo e do financeiro. Em outubro as duas vêm do banco e
esta mesma tela troca de fonte sozinha, sem eu mexer em nada.

⚠️ A ordem é banco → anotação → «não sei», a mesma de `resolverPonta`. Não
é desconfiança da anotação: é que quando as duas existem, a DIFERENÇA entre
elas é a informação — foi ela que produziu os R$ 8,06.

🔴 TRÊS «SOBROU» DIFERENTES, E OS TRÊS SÃO VERDADE. Medido em agosto/2026,
Rio das Pedras, sobre as 384 linhas:

  sobrou na conta corrente ........  R$      0,00   (o CONTAMAX varre tudo)
  sobrou na posição (caixa) .......  −R$ 17.464,34
  RENDEU na operação .............. +R$ 220.653,60

A tela mostrava só o do meio, rotulado «Sobrou». Está certo e é a pergunta
errada: o leigo lia «−17 mil» e concluía que o mês foi ruim, quando a
operação ganhou R$ 220 mil. O que consumiu o caixa foi dinheiro indo para
as OUTRAS EMPRESAS do grupo — que não é prejuízo, continua sendo dele.

⭐ Por isso a conta sai da MESMA `fichaDa` que monta os cartões. Duas regras
para a mesma classificação é uma delas divergindo (§2 do CLAUDE.md) — e
seria pior aqui do que em qualquer outro lugar, porque o cabeçalho e a
lista se desmentiriam na mesma tela.

⚠️ O agregador NÃO tem balde próprio de propósito: ele É operação, e a
ponte tem de continuar fechando. Isto aqui é só uma CONTAGEM PARALELA,
para poder responder «e sem eles?» sem tirar o dinheiro do lugar certo.

🔴 JUROS SÃO DESPESA; AMORTIZAÇÃO NÃO É — correção do Gustavo, 09/09.

A tela tratava a parcela INTEIRA como se estivesse fora do resultado.
Está errado: parcela tem duas partes e só uma é despesa.
  · encargos remuneratórios (juros) → DESPESA FINANCEIRA, entra no resultado
  · amortização → abate dívida, é movimento de patrimônio, não despesa

Medido em agosto: dos R$ 159.213,58 pagos, R$ 72.650,19 são juros
(45,6%) e R$ 86.563,39 abatem dívida. Sem separar, o mês parecia render
R$ 220.653,60 quando rendeu R$ 148.003,41.

⚠️ A amortização sai por SUBTRAÇÃO (o que saiu do banco menos os juros),
   e não do cronograma. É de propósito: o cronograma é projeção e já
   divergiu do extrato em 4 centavos numa parcela. Assim a ponte fecha
   sempre, e a diferença de arredondamento cai onde deve cair.

🔴 ENTROU e SAIU de VERDADE — correção do Gustavo, 09/09.

A tela dizia «saiu R$ 263.569,94». Saíram R$ 554.705,36. Aquele número
é só a despesa da OPERAÇÃO: ficavam de fora o financiamento inteiro
(R$ 159.213,58) e o dinheiro que foi para as outras empresas
(R$ 131.921,84). Rótulo que promete o todo e entrega um terço é o mesmo
defeito do «onde foi» — a terceira vez nesta tela que eu escrevo um
rótulo mais largo do que o número que ele cobre.

⭐ Estes dois totais cobrem TUDO menos a troca de bolso do CONTAMAX, e a
diferença entre eles é o −R$ 17.464,34. O extrato fecha na própria tela.

⭐ «Quanto sobra depois de pagar o banco inteiro?» — a pergunta do
Gustavo, e provavelmente o número mais acionável da tela: é ele que
responde «posso investir? posso tirar?».

⚠️ NÃO é resultado, é CAIXA. Amortização não é despesa — pagar o
principal troca dinheiro por menos dívida, o patrimônio não muda. Por
isso ela entra AQUI e não no `rendeu`.

🔴 TRÊS ESTADOS PARA A CONSULTA, e não dois (§3 do CLAUDE.md).

«A consulta falhou» e «o banco não tem leitura desse dia» produzem a MESMA
tela se ninguém separar — e as duas viram «usei a anotação», que esconde a
diferença entre não conseguir olhar e ter olhado e não achar.

⚠️ Eu quase deixei passar: tentei medir se a consulta rodou chamando a
server fn por uma URL que inventei, tomei 500 e ia concluir alguma coisa
disso. 500 numa rota inexistente não prova nada. A tela dizendo é a
medição — e é também o que a pessoa precisa ver.

🔴 POR QUE ESTE BLOCO DE ESTILO EXISTE, e ele não é preguiça.
        Medido em 09/09/2026: **17 das 123 classes desta tela não geram CSS
        nenhum.** A causa é a proteção de dado pessoal que eu mesmo criei — o
        `.gitignore` esconde `src/routes/tela-teste-*.tsx`, e o Tailwind v4
        respeita o `.gitignore` ao varrer `@source "../src"`. Classe que só
        existe num andaime nunca é vista, e falha **em silêncio**.
        Provado por injeção: `max-w-[1200px]` (usada 22× no app) devolve 1200px;
        `max-w-[980px]` (só aqui) devolve `none`.
        ⚠️ Consequência que passou despercebida a sessão inteira: a caixa da
        conta ficou 1280px em vez de 980, as divisórias sumiram, o fundo dos
        ícones sumiu, a lista aberta parou de rolar — e a contrapartida de
        `prefers-reduced-motion`, que o padrão visual exige, não existia.
        ⭐ Aqui as regras nascem com os tokens do projeto, não com literais.

⭐ O QUE O GUSTAVO PEDIU: a linha inteira acende no hover.
           A ponte tem rótulo na esquerda e valor na direita, com ~900px de vão
           no meio — o olho perde a linha. Acender os dois lados junto resolve
           sem precisar de fio pontilhado.

🔴 O HERÓI É A SOBRA, NÃO O RESULTADO — decisão do Gustavo, 09/09:
            «o mês sobrou tem que estar em ênfase, não o que rendeu».

            O motivo é dele e é bom: a amortização não é despesa, mas também não
            é opcional. O R$ 148.003,41 responde «o negócio é saudável?»; o
            R$ 61.440,02 responde «posso tirar? posso investir?» — e é essa a
            pergunta que alguém faz abrindo a tela.

            ⚠️ E POR ISSO O SUBTÍTULO É OBRIGATÓRIO, não decoração. «Sobrou
            R$ 61.440,02» sozinho seria falso: sobrou DEPOIS DO BANCO e ANTES do
            dinheiro que foi para as outras empresas. A conta acabou em
            −R$ 17.464,34. O qualificador tem de morar no mesmo bloco do número,
            senão a ênfase vira mentira — que é o defeito que esta tela já
            cometeu três vezes.

🔴 «O MÊS SOBROU» ERA FALSO E A PRÓPRIA TELA DESMENTIA dez linhas
              abaixo, com «saiu a mais do que entrou −R$ 17.464,34».
              R$ 35.773,63 é o que resta DEPOIS do banco e ANTES do dinheiro que
              foi para as outras empresas — um ponto no meio da conta, não um
              saldo. O Gustavo: «não estou entendendo esse 35k».
              ⚠️ Eu tinha previsto exatamente isto quando ele pediu a sobra em
              destaque, recomendei o subtítulo completo, e não consertei. Prever
              o defeito e deixá-lo de pé é pior do que não ter previsto.

🔴 A DERIVAÇÃO É DO GUSTAVO, 09/09/2026, e é melhor que a minha.
              Ele definiu o herói como:
                  entrou da operação − despesas da operação − parcela inteira
              Medido: 484.223,54 − 289.236,33 − 159.213,58 = 35.773,63 — o MESMO
              número a que eu chegava por `rendeu − amortização`.
              ⭐ Mesma conta, história diferente: a minha obrigava a explicar
              juros contra amortização no topo da tela; a dele são três termos
              que qualquer um lê sem nota de rodapé. Quando duas derivações dão
              o mesmo número, ganha a que não precisa ser explicada.
              ⚠️ E os agregadores JÁ ESTÃO dentro dos R$ 484.223,54. Somá-los de
              novo daria R$ 299.372,91 — o «↳» da linha deles na conta abaixo
              existe para deixar isso visível.

⚠️ «da operação» NO COMEÇO DA LINHA, e não é enfeite. A versão
              anterior dizia «entrou … saiu …» solto, e o «saiu R$ 263.569,94»
              lia como o total do mês — quando saíram R$ 554.705,36. O Gustavo
              pegou: «263 é o que saiu mas sem contar com o financiamento, não
              é?». Era, e sem contar o dinheiro das outras empresas também.
              Estes três números são da OPERAÇÃO e somam o R$ 148.003,41 logo
              acima; o extrato inteiro está na caixa de baixo.

🔴 O NÚMERO QUE O DONO USA, dito por ele em 09/09: «contabilmente
              o mês rendeu 148, mas na prática rendeu menos porque temos que
              pagar o banco — por isso eu falo do 61».
{" "}
              Está certo, e as duas leituras convivem: R$ 148.003,41 é o que a
              operação PRODUZIU; R$ 61.440,02 é o que sobra para DECIDIR. A
              amortização não é despesa, mas também não é opcional.

              ⭐ Por que não são dois números grandes lado a lado: o §
              «gaste sua ousadia num lugar só» do padrão visual. O resultado
              lidera; a sobra vem logo abaixo, em peso médio, com a subtração
              explícita para ninguém precisar fazer a conta de cabeça.

🔴 «CAIU R$ 17.464,34» ERA FRASE SEM REFERENTE, e o Gustavo pegou:
              «17 mil menor em relação a qual número?». Em relação a nenhum —
              não temos o saldo de 01/08. Eu tinha oferecido três redações e as
              TRÊS carregavam o mesmo defeito, porque eu estava trocando as
              palavras em volta do número em vez de consertar o número.

              ⭐ «Saiu X a mais do que entrou» é afirmação COMPLETA sobre o mês:
              não pede saldo de partida, e confere somando as próprias linhas
              que estão logo abaixo. É a diferença entre comparar com um número
              ausente e descrever o que se tem.

⚠️ `conta.amortizacao` JÁ É NEGATIVO (é saída). Uma versão desta
                linha passava `-conta.amortizacao` e pintava R$ 86.563,39 de
                VERDE, como se dinheiro tivesse entrado. Inverter o sinal de um
                número que já tem sinal é o erro mais fácil de cometer e o mais
                difícil de ver: a soma continuava certa logo abaixo.

🔴 A CONFERÊNCIA. Duas fontes que não se falam — a anotação do
                financeiro e o extrato do banco — e a diferença entre elas.
                É esta linha que transforma a tela de relatório em prova.

🔴 ESTA FRASE JÁ DISSE O CONTRÁRIO DA TELA. Enquanto não havia
                  âncora, ela dizia «com quanto esta conta começou e terminou, ainda
                  não sei» — e passou a conviver, na MESMA caixa, com «SALDO EM 1º
                  DE AGOSTO» e «SALDO EM 31 DE AGOSTO» logo acima. Aviso que
                  desmente o número ao lado é pior que aviso nenhum: ensina a não
                  ler os avisos.

                  ⭐ O que continua verdade é a PROCEDÊNCIA: estas duas pontas vieram
                  de anotação humana, não do banco. É isso que ela diz agora.

⚠️ ERREI A DATA AQUI e o Gustavo puxou a pergunta que me fez ver.
                  Eu tinha escrito «o primeiro mês com as duas pontas é o fechamento
                  de setembro». Não é: o coletor começou a gravar em 09/09/2026, e
                  01/09 nunca foi lido. Setembro terá o FECHAMENTO medido pelo banco
                  (leitura de 01/10) e a ABERTURA vinda de anotação. O primeiro mês
                  com as DUAS pontas medidas é OUTUBRO.

🔴 O LIMITE ESTRUTURAL, dito uma vez e sem rodeio: dinheiro em
              espécie não passa pelo banco. Em agosto/2026 metade do aluguel do
              estacionamento — R$ 5.000 — foi paga em dinheiro, e nenhuma linha
              desta tela pode mostrar isso. O Gustavo descobriu ao ler esta
              conciliação e já pediu contrato retroativo.

              ⚠️ E ele fica FORA da ponte de propósito. A ponte tem que fechar
              EXATAMENTE com o banco — foi ela que provou os R$ 8,06 contra a
              anotação do financeiro. Somar espécie ali dentro mataria a prova.
              O que o banco não vê é AVISO, nunca linha da conta.

⚠️ «NADA VOLTOU» É VERDADE E É INCOMPLETO. A conta de luz de
                      agosto saiu duas vezes e a Enel vai COMPENSAR na fatura
                      seguinte — o dinheiro volta como desconto, não como
                      estorno. Quem lê «nada voltou» acha que tem R$ 20 mil a
                      cobrar.

                      🔴 E o número de agosto NÃO muda por causa disso. O
                      Gustavo cravou: «mesmo que ela compense no próximo mês, o
                      mês atual fica do jeito que está porque fechou desse
                      jeito». Está certo — esta tela é regime de CAIXA, e ela
                      mesma diz isso três parágrafos abaixo. Eu tinha proposto
                      corrigir agosto para R$ 142.668,73, o que seria misturar
                      competência numa tela de caixa. Não se corrige o passado:
                      avisa-se o que vem.

🔴 O AVISO TEM QUE DIZER O EFEITO NO NÚMERO, não só apontar o fato.
              Enquanto os R$ 20.331,71 da luz não voltam, eles estão dentro de
              «despesas da operação» e derrubam o resultado do mês por um valor
              que provavelmente não é despesa. Apontar sem dizer isso deixa a
              pessoa achando que o mês foi pior do que foi.

🔴 NÃO SOMAR. A primeira versão desta frase somava todos os pares
              que não voltaram e dizia «R$ 26.631,71 está contado como despesa e
              provavelmente não é». Errado: dos quatro pares, dois são
              COINCIDÊNCIA — R$ 5.000 para duas pessoas diferentes no dia 17,
              R$ 1.300 para outras duas no dia 6. A tela não sabe distinguir
              duplicidade de coincidência, e somar já é afirmar que todos são
              duplicidade.

              ⚠️ Quarta vez nesta tela que eu escrevo um rótulo mais largo do que
              o que ele cobre («onde foi», «caiu R$ 17.464,34», «saiu
              R$ 263.569,94», e este). O padrão é sempre o mesmo: um agregado
              que promete mais do que os seus membros sustentam.

Uma linha da conta do mês. Clicável quando tem detalhe.

🔴 O PEDIDO DO GUSTAVO, 09/09: «ao clicar temos que saber o que é também,
podia aparecer embaixo e aí clico de novo volta pro lugar».

⭐ E ele está certo sobre a ordem das coisas: o hover resolve LIGAR o rótulo
ao valor num vão de 900px; não resolve saber DO QUE o número é feito. São
duas perguntas diferentes e cada uma quer um gesto — passar o mouse e clicar.

⚠️ Linha sem detalhe NÃO vira botão: cursor de mão em coisa que não abre
   ensina a pessoa a desconfiar de todo cursor de mão da tela.

---

## `src/routes/tela-teste-lista-agrupada.tsx`
*2 blocos de decisão · o arquivo-fonte está ignorado pelo git*

A linha como ela é hoje, em `LinhaPendente`.

⭐ `soQuem` aplica a regra que os cartões já usam (conciliacao.tsx:973-980):
sob um cabeçalho que JÁ diz o histórico, repeti-lo em cada linha é «ruído com
aparência de rigor». Dentro da seção, quem identifica a linha é a contraparte.

S · SEÇÕES FIXAS — a única que não mexe no invariante `sel ⊆ visiveis`.

Nada recolhe. O cabeçalho é rótulo, não botão: sem estado novo, sem poda
nova, sem linha que some da tela e continua na seleção. Ganha-se a varredura
(21 títulos com contagem e soma); não se ganha rolagem.

---

## `src/routes/tela-teste-parcelas-variaveis.tsx`
*8 blocos de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — rota descartável. Apagar depois da decisão.

PEDIDO: um investimento parcelado cujas parcelas NÃO são todas iguais.
Caso real, medido no banco em 09/09/2026:
  `extras` id e659e644 · ‹fornecedor do aporte› · rdp · investimentos
  4 parcelas de 49.862,81 (mai–ago/2026)  +  1 de 27.158,76
  4 × 49.862,81 + 27.158,76 = R$ 226.610,00  (redondo — o resíduo fecha)

🔴 POR QUE «FAIXAS» COMO ESTÁ HOJE NÃO SERVE, medido:
  · o bloco Escalonado só renderiza sob `isLease` (cadastros.tsx:951);
  · `effectiveMonthlyValue` (combine.ts:24) é
      `if (e.kind !== "locacao") return base;`
    — ou seja, mesmo gravado, o `meta.steps` seria IGNORADO no DRE.
  Gravar faixa que o cálculo ignora é pior que não ter o campo: a tela
  passaria a mostrar um número que o DRE não usa.

⭐ O QUE ESTE ANDAIME DECIDE: como o dado ENTRA. São três formas, e a
diferença entre elas não é estética — é quantas fontes de verdade o app
passa a ter para a pergunta «quanto é a parcela 5?».

⚠️ O mês da 5ª parcela é SUPOSIÇÃO. Procurei 27.158,76 nas três contas
Santander (cobertura 01/09/2025–09/09/2026): zero linhas. Set/2026 está
aqui como exemplo e a tela diz que é suposição — §3 do CLAUDE.md.

Uma faixa diz «a partir da parcela N, o valor passa a ser V». É a mesma
forma do `meta.steps` da locação — só que a chave é o NÚMERO DA PARCELA,
não o mês. Mês já é função de parcela (start + n − 1); chavear por mês
criaria uma segunda maneira de dizer a mesma coisa, e duas maneiras é uma
delas divergindo (§2 do CLAUDE.md).

🔴 Este bloco existe porque o `.gitignore` esconde `tela-teste-*.tsx`
        e o Tailwind v4 respeita o `.gitignore` ao varrer `@source "../src"`:
        classe que só existe num andaime NÃO GERA CSS, e falha em silêncio.
        Tudo aqui nasce de token do projeto — nenhum literal de cor.

⭐ O bloco novo. É a MESMA moldura do «Escalonado» da locação —
          `rounded-md border bg-surface/40 p-3`, o mesmo interruptor à direita,
          o mesmo «+ Adicionar». Quem já cadastrou uma locação escalonada não
          aprende nada novo aqui, e é esse o objetivo.

⭐ A legenda derivada. Ela é o que separa este desenho de
                      «dois campos numéricos»: você digita a parcela, e a tela
                      devolve o INTERVALO e os MESES — que é a forma como o
                      extrato vai ser conferido depois.

🔴 O painel que o formulário de hoje já tem — mas as contas mudam.
          Hoje: saldo = restantes × valor_da_parcela. Com parcela variável isso
          é falso; aqui o saldo é a SOMA das parcelas ainda abertas, e o total
          do contrato é a soma de todas. Uma função só produz os dois.

🔴 CONSERTADO DEPOIS DE RENDERIZAR, e o defeito era meu: com a faixa
          fora do contrato a tela dizia «não dá para fechar a conta» e imprimia
          R$ 199.451,24 logo abaixo. Total que a própria tela acabou de dizer
          que não sabe somar é «não sei» vestido de número — §3 do CLAUDE.md.
          Sob conflito, o derivado é travessão. Não é enfeite: é o que impede
          alguém de ler o número e ignorar o aviso.

⚠️ A linha que só existe porque o número de hoje estaria errado.
            Mostrar os dois lado a lado é o que faz alguém perceber o defeito
            antes de salvar — depois de salvo, ninguém compara.

---

## `src/lib/finance/andaimeAgosto.ts`
*2 blocos de decisão · o arquivo-fonte está ignorado pelo git*

══════════════════════════════════════════════════════════════════════
ANDAIME — NÃO COMMITAR. Protegido em .gitignore.

As 384 linhas reais do extrato de Rio das Pedras em AGOSTO/2026,
Santander, como vieram de `banco_transacoes`.

🔴 CPF de aluno vem MASCARADO. O banco manda o CPF inteiro no PIX
   recebido; aqui só ficam três dígitos do meio, o bastante para a tela
   mostrar que são pessoas diferentes e não o bastante para identificar
   ninguém. Nome de funcionário e de fornecedor vêm inteiros — é por eles
   que este arquivo não pode ser commitado.

Conferência: 155 créditos + 229 débitos = 384. A soma dá ZERO ao centavo,
porque o CONTAMAX varre o saldo todo dia. Se a soma não der zero, alguma
linha se perdeu na transcrição.
══════════════════════════════════════════════════════════════════════

🔴 AS DUAS PONTAS DO MÊS — e elas NÃO vêm do banco.

A API do Santander só devolve o saldo de AGORA: `/balances/{id}` não tem
parâmetro de data. Então o saldo de 01/08 e o de 01/09 vieram de gente:

  · R$ 125.159,26 em 01/08 — dito pelo Gustavo, 09/09/2026
  · R$ 107.702,98 em 01/09 — anotação do financeiro, mesma data

⭐ As duas são fontes INDEPENDENTES uma da outra e do extrato. Por isso a
conferência vale alguma coisa: 125.159,26 menos o movimento de agosto dá
R$ 107.694,92 contra os R$ 107.702,98 anotados — **R$ 8,06 de diferença em
R$ 107 mil, sobre 384 lançamentos.** É a primeira prova de que o extrato
está completo, e ela não veio de conferir o extrato consigo mesmo.

⚠️ Os R$ 8,06 NÃO foram explicados. Procurei lançamento de valor próximo
   entre 28/08 e 03/09: não existe. Fica «não explicado», que é diferente
   de «ignorado».

⚠️ E isto é ANDAIME. Na tela de verdade as duas pontas saem de
   `banco_saldos`, que passou a ser coletado hoje — o primeiro mês com as
   duas pontas medidas pelo próprio banco é setembro.

---

## `src/lib/finance/andaimeJulho.ts`
*1 bloco de decisão · o arquivo-fonte está ignorado pelo git*

ANDAIME — dado bruto para os mockups de conciliação. Apagar com eles.

🔴 As linhas REAIS de julho/2026 de Rio das Pedras, extraídas do banco em
09/09/2026. Nenhuma inventada, nenhuma amostrada.

Formato: [dia, histórico, contraparte, valor, sinal]
  sinal `F|<label>` = casa com uma parcela de financiamento (valor exato,
                      data ±5 dias) — calculado no banco, não à mão
  sinal `L|<texto>` = casa com um contrato do M4 Legal
  sinal `null`      = nenhuma fonte reconhece esta linha

⚠️ Repare que em ‹PIX recebido› a contraparte é um CPF/CNPJ, não um nome — o
banco não manda o nome de quem paga por PIX. É por isso que agrupar o PIX
recebido por contraparte não serve para nada.
