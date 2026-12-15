---
data: 2026-09-09T20:54:00Z
titulo: M4 Legal ganha CLT e estágio — 33 campos gravados, e a validação em três maços de outro formato reprovou sete instruções
estado: APLICADO E CONFERIDO, falta publicar
---

- **A pergunta que abriu a sessão** — o Gustavo pediu para criar a categoria Trabalhista e perguntou se «nosso leitor já lê contratos trabalhistas/estagiários». **Resposta medida: não, e não por falta de treino — a categoria não existia.** `legal_perfis` tinha 2 linhas (iptu, locacao), `legal_gabaritos` 19 campos em 2 perfis, e o CHECK de três tabelas recusava `perfil='trabalhista'` no insert.

- **⭐ O motor já estava pronto, e isso decidiu o tamanho do trabalho** — medido nos três arquivos do worker e nas 15 funções `legal_worker_*`: **não existe um só `if (perfil)`**; as únicas menções a categoria são comentários. `leitor-ocr.js` não sabe o que é categoria. Tudo vem de `legal_worker_perfil()` e `legal_worker_gabarito()`. **O que faltava era dado, não código.**

- **A prova de que «existir na tela» ≠ «ser lido»: a franquia.** Está em `PERFIS`, na `PERFIL_FICHA` e no CHECK das três tabelas desde sempre, e tem **zero** linha de gabarito. Hoje, subir um contrato de franquia faz o OCR rodar e a extração morrer em `leitor-extrai.js:147` — `a categoria "franquia" não tem ficha em legal_perfis`. **Falha dura, não degradada.**

#### O recorte, decidido pelo Gustavo

- **Ele desenhou pastas:** `Trabalhistas > CLT's > Professores / Limpeza / Estacionamento / Recepção > Contratos`, e o mesmo sob `Estagiários`. **Isso são cinco níveis; a árvore tem três** — `nivel = !unidade ? 1 : !categoria ? 2 : 3` (`contratos.tsx:533`), com `validateSearch` aceitando só `unidade` e `categoria` (linhas 30–33).
- **Consequência: CLT e estágio são DOIS perfis**, porque a estrutura os põe como irmãos com conteúdo diferente embaixo, e gabarito é por perfil.
- **⏳ Adiado por decisão do Gustavo («leitor primeiro»):** o grupo «Trabalhistas», a coluna `setor` e a árvore de 5 níveis. Nada do primeiro passo precisa ser refeito.
- **Decisão registrada: `setor` será coluna NOVA, não o `tipo` emprestado.** `legal_contratos_tipo_ck` aceita só academia/estacionamento/outro e o sentido gravado é *o que é o imóvel*. «Estacionamento» passaria a significar imóvel numa categoria e setor de gente noutra, na mesma coluna.

#### As duas decisões do Gustavo sobre conferência

- **Cadastro por PESSOA** — «Um cadastro por pessoa (recomendado)». Por isso `valor_bolsa`, `data_inicio` e `data_fim` nascem `comparado`, com os três ramos escritos na mesma leva.
- **`salario` nasce `sem_contraparte`** — «Sem conferência por ora». Medido: `monthly_value` guarda valor MENSAL e **1 dos 12 maços é horista** (professor, R$/hora). Comparar R$/hora contra mensal produz divergência falsa, e divergência falsa treina quem confere a ignorar divergência. **Vira `comparado` no dia em que houver ramo que leia `unidade_salario` — e a decisão tem de vir COM o ramo, não sem ele.**

#### A restrição de arquitetura que decidiu quais campos se fundem

- **⭐ `legal_gabaritos` tem PK `(perfil, campo)`, mas `SEM_CONTRAPARTE` e `CAMPOS_COMPARADOS` em `comparacao.ts` são `Set<string>` de nome PURO, sem perfil.** Logo rótulo, ordem e instrução são por categoria; **a declaração de contraparte é global por nome**. Compartilhar nome obriga a compartilhar a declaração — e é esse o preço que decide o que funde.
- **Fundiram:** `pessoa_nome`, `pessoa_cpf`, `empresa_razao_social`, `empresa_cnpj`, `data_inicio`.
- **NÃO fundiram `salario` × `valor_bolsa`**, e o argumento é medido: a grandeza não é a mesma dentro do próprio campo da CLT (o horista), e um nome só obrigaria as duas a terem a mesma declaração de contraparte, que não pode ser.

#### O achado que mudou o desenho da CLT

- **🔴 Os 12 maços de CLT NÃO contêm contrato de trabalho.** Os doze têm exatamente a mesma pilha de cinco documentos: CONTRATO DE EXPERIÊNCIA, PRORROGAÇÃO DE CONTRATO DE EXPERIÊNCIA, REGISTRO DE EMPREGADO, ACORDO DE PRORROGAÇÃO DE HORAS TRABALHADAS, ACORDO DE COMPENSAÇÃO DE HORAS TRABALHADAS — 12/12 cada um. **Nenhum contrato por prazo indeterminado, em nenhum dos quatro setores.**
- **E pela cláusula 8 a experiência vira indeterminado sem documento novo.** Consequência de tela, registrada aqui porque não virou código: **a tela desta categoria NÃO pode derivar «vencido» de `termino_previsto` nem de `prorrogado_ate`** — o vínculo continua e não há papel novo para arquivar.

#### O que foi medido no acervo

- **16 contratos, 68 páginas**, lidos duas vezes cada (16 leitores + 16 conferentes, 37 agentes, 0 erros). **Zero campos inventados**: os 31 propostos existem no papel.
- **14 dos 16 são digitalização pura** (zero caracteres embutidos). Duas exceções no estágio: `‹estagiário A›.pdf` com **15.343** caracteres e `‹estagiária B›.pdf` com **823**.
- **A pasta «Estágio» tem 4 papéis e UM deles é CONTRATO DE APRENDIZAGEM** — Lei 10.097/2000, outro regime jurídico. Foi para isso que `base_legal` virou o primeiro campo e obrigatório.
- **⚠️ Contagem que não batia:** `inscr_orgao_classe` aparecia como 6/12, 3 e 2 em três lugares. Medido: **os três números mediam coisas diferentes** — a caixa existe nas 12 fichas (é campo impresso), tem valor em 3 (os professores), e 6 conferentes chamaram uma caixa impressa e vazia de «presente». **É a confusão entre «não sei» e «não tem» aparecendo entre dois agentes meus.**

#### A migration 0041

- **Numeração: 0041, com o vão de 0039–0040 de propósito** — a outra conversa já commitou `0039_banco_saldos` e `0040_banco_contrapartes` no ramo `saldo-e-contrapartes`. Tag colidindo é pior que buraco no journal.
- **`perfil` é `text` + CHECK, não enum** — então criar o valor e usá-lo cabem na MESMA migration. A armadilha do `ALTER TYPE ... ADD VALUE` do §4.3 não se aplica.
- Conteúdo: as três guardas de perfil, 2 fichas em `legal_perfis`, **33 campos em `legal_gabaritos`** (18 CLT, 15 estágio).
- Código: `PERFIS` e `PERFIL_FICHA` +2; `PAPEIS`/`PAPEL_LABEL` +7; `SEM_CONTRAPARTE` **12 → 37**; `CAMPOS_COMPARADOS` **7 → 10**; três ramos novos em `compararCampo`.
- **`kindDoFinance: null` nas duas, e não por esquecimento:** `perfilDoKind` procura com `PERFIS.find`, então duas categorias com o mesmo kind fariam a primeira ganhar sempre, calada. E não há kind de folha em `extras_kind_check`.
- **`data_inicio` sem `deslocamentoDoRegime`** — regime de pagamento é conceito da locação; reusar o ramo de `inicio_vigencia` imprimiria «sem regime respondido» numa ficha trabalhista, pedindo resposta que ninguém pode dar.
- **`valor_bolsa` em centavos, como `total_a_pagar`** — e não com `===` como `aluguel_mensal`, que é dívida conhecida. Dívida não se copia.
- **Faixa tirada do `valor_bolsa`:** medido em `normalizar()` no worker, `moeda` vai direto para `numeroBR` **sem passar por `naFaixa`** — só `decimal` e `percentual` usam faixa, e `numero` usa `inteiro`. Faixa em campo `moeda` é configuração morta.

#### 🔴 O arame do §2.2 não pega categoria nova — medido

- O teste `todo campo do gabarito tem contraparte declarada` (`legalPuro.test.ts`) lê **uma cópia à mão** dos campos, não o banco. **As 33 linhas entraram e a suíte continuou VERDE.** Ele pega campo esquecido DENTRO de uma categoria listada; a categoria inteira esquecida passa por baixo dele.
- **Correção aplicada:** a lista deixou de ser um vetor único e virou mapa por perfil, com `franquia: []` explícito, para que categoria ausente seja visível na leitura. Mais um teste novo sobre os cinco nomes compartilhados.
- **O outro arame — a lista congelada de `comparacao.test.ts` — disparou corretamente**, pela segunda vez na vida e desta vez para o lado previsto: a lista cresceu de 12 para 37.

#### A validação em três maços NOVOS, e o que ela derrubou

- **Três maços de TEXTO NATIVO** (três colaboradores), 10 páginas cada, **outra empresa do grupo: ACADEMIA X 4 LTDA**, contra os 12 digitalizados de Rio das Pedras.
- **⭐ Das 47 citações produzidas, 47 passam a REGRA 2** — conferidas com a mesma normalização de `legal_worker_campo` (`lower()` sem não-alfanuméricos, mínimo 12 caracteres úteis, contíguo na página citada). Nenhuma curta, nenhuma de página errada, nenhuma inexistente. **A regra de citação atravessa os dois caminhos de extração; a GEOMETRIA não.**
- **🔴 Sete das dezoito instruções reprovaram**, com duas causas raiz:
  1. **O gabarito prescrevia geometria.** Seis instruções mandavam «copie o BLOCO, linha de rótulos com linha de valores» — que descreve OCR de formulário. Em texto nativo os valores saem ANTES dos rótulos, fora da ordem de leitura, com rótulos concatenados sem separador (`Cart. Nac. HabilitaçãoUF CTPS`) e valores fundidos entre si. **Não há linha de valores onde ancorar.**
  2. **O maço não é uma admissão fotografada: é o histórico reimpresso hoje.** O contrato de experiência é regerado com os dados VIGENTES; a ficha guarda os da ADMISSÃO. **Até sete alterações datadas de salário e uma de cargo** no bloco que o gabarito descrevia como «um bloco em branco».
- **`jornada_expediente` reprovou em 3 de 3** — não há sete linhas «1º Dia» a «7º Dia» iguais: são três a seis linhas com nomes de dia da semana, algumas com «Folga», **com valores diferentes entre si**. A escolha da linha é a escolha do valor, e a instrução mandava só dizer qual linha foi usada — **documenta a escolha sem justificá-la**. Nos dois acordos as colunas saem invertidas e coladas.
- **`data_inicio`, `prazo_dias` e `termino_previsto` reprovaram juntos** num maço: a cláusula 5 veio **por preencher, com sentinela de sistema `01/01/1900`**. A âncora ortográfica que eu escrevi («término» com acento contra «inicio» sem) **acerta o lugar e entrega lixo** — quem seguir registra um contrato vencido em 1900, com toda a aparência de acerto.
- **`cnh` reprovou:** em texto nativo o número sai à **ESQUERDA** do CPF e **FUNDIDO** a ele, sem separador. Quem separa é a pontuação do CPF. E **«Categoria» tem TRÊS sentidos** nesta ficha (CNH, documento militar e cor/raça), não dois.
- **Os maços têm 12 a 14 documentos**, não cinco. Três o gabarito nunca viu, e um deles — **«INFORMAÇÕES DO CONTRATO DE PRAZO DETERMINADO»**, com colunas *Data início / Data final / Dias de prorrogação / Fim prorrogação* numa linha só e contígua — **é a melhor fonte do maço para os três campos que reprovaram**.
- **⚠️ Contradição registrada sem escolher:** num maço a coluna «Contrato de Experiência» dessa folha traz **«Não»** — o papel afirma por escrito que não houve contrato de experiência, contradizendo a cláusula 5 do próprio maço.
- **⚠️ Achado de infraestrutura, não de gabarito:** um dos PDFs tem **10 bytes NUL**, no lugar da ligadura «ti» que a fonte não mapeia. Consequência medida: `file` classifica o maço como «data» e o **`grep` se recusa a casar qualquer linha do arquivo inteiro, sem erro visível** — devolve nada e sai com código 1. Se alguma etapa do worker usar grep para triagem, um maço assim passa batido.

#### A migration 0042

- Conserta os sete: avisos 8 a 12 (os dois caminhos de extração, o maço reimpresso, a sentinela, a segunda folha, os outros documentos), a regra de desempate de `cargo`/`salario`/`unidade_salario`, o estado «cláusula vazia», as duas formas da tabela de jornada, o intervalo em palavras, a posição da CNH e o terceiro estado da prorrogação.
- **Decisão registrada: NÃO entram papéis novos.** O maço chega como **UM PDF** com 12 a 14 documentos dentro, e `legal_documentos.papel` descreve o ARQUIVO, não cada documento nele. Cinco papéis novos encompridariam o seletor sem resolver nada.
- **Medido: `legal_documentos.papel` não tem CHECK no banco** — papel novo custa uma linha em `PAPEIS`, sem migration.

#### ⚠️ Erros meus nesta sessão

- **🔴 Escrevi um aviso falso no banco e o corrigi 40 minutos depois.** O aviso 7(a) da CLT dizia que rótulos como «IMPOSTO DE RENDA» e «Meio de Transporte» são sempre decalque do verso e que **«nada disso pertence a este maço»**. Medido nos três maços novos: são **documentos próprios** — a Declaração de Encargos na página 5, a Solicitação de Vale-Transporte na 4, com a ficha nas 9 e 10 e sem nenhum deles. **Generalizei de 12 digitalizações para uma regra absoluta.** A regra certa é de POSIÇÃO: na própria folha sob título próprio é documento; dentro de um bloco em branco da ficha é decalque.
- **🔴 O defeito de fundo é meu e é o mesmo:** escrevi dezoito instruções a partir de doze maços de UM formato e prescrevi geometria como se fosse universal. **Sete reprovaram.** A lição: instrução que descreve POSIÇÃO só vale no caminho de extração em que foi medida; o que atravessa é a FORMA do valor.
- **⚠️ Minha régua de medição estava errada no workflow da franquia.** A matriz marcou `empresa_razao_social` e `empresa_cnpj` como «INVENTADO — 0 de 8 fatias». Eu contei presença **na COF**, e esses dois só existem no contrato assinado — numa COF a franqueada muitas vezes nem foi constituída. **Ausência num pré-contrato não é prova de invenção.** O agente de fechamento pegou; a régua que eu escrevi é que era cega.
- **⚠️ A regra de mascaramento cobria só um workflow.** Instruí os leitores dos contratos a devolver rótulo e formato, nunca valor — mas os agentes da varredura de pesquisa também leram o acervo local, e **valores reais de salário entraram no resultado deles**.
- **⚠️ Derrubei o conector do Supabase** tentando aplicar um insert de ~12 KB de uma vez. A transação caiu inteira (medido antes de repetir: nenhum estado parcial). Passei a aplicar em partes.
- **⚠️ Escrevi uma frase sem acento** no `unidade_salario` («o salario e numero falso»), destoando do resto do texto. Corrigido na aplicação e sincronizado no arquivo.

#### Estado e pendências

- **Banco de produção: APLICADO E CONFERIDO.** 4 fichas, 52 campos (iptu 11, locacao 8, CLT 18, estágio 15). **md5 das 15 funções `legal_worker_*` = `75aeec1318acd98ceb997be9f4a19ead`, idêntico ao de 04/09** — o arame provando que não toquei no que não devia. 0 funções alcançáveis por `anon`/`authenticated`. 14 tabelas `legal_*`, 14 com RLS.
- **⚠️ Dois eixos do §7 mudaram e NÃO foram por mim:** policies 26 contra 23, tabelas 14 contra 12. Medido: as duas a mais são `legal_perfis` e `legal_correcoes_pedidas`, criadas depois daquela medição. **A base do §7 é anterior ao corte do banco e precisa ser remedida à parte.**
- **🔴 NÃO PUBLICADO.** Três commits (`b6faedbd`, `64766c48`, `f83fdc27`) num ramo de worktree `worktree-legal-trabalhista`. **Medido: o ramo não existe no remoto e os commits não estão no `main`.** A Vercel nunca construiu. Na prática nada está visível: as linhas do banco são inertes enquanto o `PERFIS` do código não subir.
- **⚠️ Sessão isolada em worktree porque o clone mudou debaixo de mim:** no início a sessão estava em `main` no `48a7fc9b`; no meio o repositório estava em `saldo-e-contrapartes` no `56799dfb`, com edição não commitada de outra conversa em `finance/conciliacao.tsx`.
- **⏳ Pendências abertas:** o grupo «Trabalhistas» + coluna `setor` + árvore de 5 níveis; o ramo de `compararCampo` que lê `unidade_salario` (que libera `salario` para `comparado`); e remedir o §7 contra São Paulo.
- **Suíte: 82 arquivos, 1015 testes** — base era 1014; −2 `it`, +3 `it`. `tsc` limpo.
