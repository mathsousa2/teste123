---
data: 2026-09-15 01:38 UTC
titulo: Pesquisa só-leitura de apólices de seguro empresarial para academia e estacionamento — 8 leiautes lidos e 40 campos medidos, Circular SUSEP 642/2021 art. 17 (23 incisos) e Lei 15.040/2024 art. 55 (12 incisos) como lista do obrigatório, Resolução CNSP 496/2026 descoberta com 27 dias de idade
estado: pesquisa, não é dev — referência nova em M4/referencia/, não commitada; clone principal em saldo-e-contrapartes (HEAD 15ffe9ce), nada no banco, nada publicado
resumo: para desenhar o cadastro de apólice do Legal, li 8 leiautes de apólice/cotação (Porto, Allianz, Tokio, Sompo, Bradesco, HDI, Mapfre, Essor) e medi campo a campo em quantos cada rótulo aparece; a lista do obrigatório é a Circ. SUSEP 642/2021 art. 17 (vigente, 23 incisos) mais a Lei 15.040 art. 55; a Res. CNSP 496/2026 (17/08/2026) vale para contratos a partir de 05/01/2027 e não revogou a 621/642; SulAmérica não tem produto; RC guarda de veículos tem sete nomes e uma só divisória (com ou sem colisão); Lei municipal SP 15.200/2010 obriga seguro de furto/roubo em estacionamento com mais de 50 vagas
area: legal
tipo: registro
---

# Pesquisa de apólices de seguro empresarial — academia e estacionamento

## O pedido

- Gustavo: pesquisa no Chrome, **só leitura** («não fazer cotação, não preencher formulário, não criar conta, não fazer login, não baixar arquivo executável»), para «desenhar os campos de um cadastro de apólice no meu sistema» — prédio de academia (24 h, musculação, ar-condicionado, público) e estacionamento anexo. Fontes em ordem: (a) condições gerais e modelos de apólice de Porto, Tokio, Allianz, Mapfre, SulAmérica, HDI, Bradesco, Sompo; (b) SUSEP; (c) corretoras/guias. Entregar UM markdown com (a) tabela de campos, (b) coberturas por imóvel, (c) 3–5 espécimes em PDF, (d) o que a SUSEP exige; toda afirmação com URL; «não encontrado» em vez de inferir; nenhum dado de pessoa nem número de apólice de terceiro; nenhum prêmio como referência de preço; resumo de dez linhas do que mais varia.
- Entregue: `M4/referencia/Seguro_Empresarial_Apolices_Pesquisa_2026-09-15.md` (66,7 KB — acima do grão típico de referência, como os inventários do EVO e do Kairos; é tabela, não prosa). Porteira: **0 bloqueios**, 8 «ver», todos rótulos («CPF/CNPJ», «Nome») — conferidos linha a linha.

## O que foi medido (por mim, nos arquivos, não por relatório)

- **8 leiautes de apólice/cotação** com texto extraído por pypdf e contagem por expressão regular sobre 40 campos, divergências conferidas à mão: Porto (apólice, Câmara de Assis, 10,6 MB, 108 p.), Allianz (apólice de pessoa física lida com máscara + cotação PJ), Tokio (apólice de pessoa física, máscara), Sompo (apólice 2017, Fomento Paraná), Bradesco (duas apólices, CBTM e GASAP), HDI (apólice de outro produto — condomínio —, máscara), Mapfre (cotação), Essor (apólice, CRC-RJ). Resultado-chave: 8/8 imprimem segurado, local de risco, atividade, vigência com 24 h, prêmio líquido, coberturas, LMI, franquia/POS, processo SUSEP, data de emissão; **5/8** imprimem o LMG da apólice; **2/8** imprimem número de endosso; **0/8** imprimem estipulante (todas individuais).
- **7 condições gerais** varridas por termo (academia/ginástica/musculação/estacionamento/garagista/guarda de veículo/manobrista/24 horas/primeiro risco/cobertura básica obrigatória), 1.434 páginas somadas: Porto 04/2025 (123 p.), Tokio 04/2022 em espelho de corretora (220 p.), Allianz PME 04/2025 (178 p.), Mapfre v2.4 (101 p.), HDI 16/06/2026 (337 p.), Bradesco 10/2025 (212 p.), Sompo v1.5 12/2025 (263 p.). Contagens: «academia» aparece 15× na CG da Porto, 4× na Tokio, 2× na Allianz, 1× na Bradesco, 0× em Mapfre/HDI/Sompo; «garagista» 20× na Mapfre, 7× na Tokio, 2× na Porto; «guarda de veículo» 12× Bradesco, 10× Sompo, 9× Porto, 8× HDI, 6× Allianz.
- **Normas lidas na fonte:** Lei 15.040/2024 (planalto, art. 55 I–XII e §§1–2 transcritos); Circular SUSEP 642/2021 (PDF oficial, 7 p.: art. 2º, 9º, 13, 16, 17 I–XXIII, 19 I–XI, 21, 28); Circular SUSEP 621/2021 (PDF oficial 9 p. + texto legisweb: art. 16, 18, 20, 25, 28 §3º, 32, 36, 48); Resolução CNSP 496/2026 (DOU via curl, 54 artigos: 4º, 6º, 7º, 14, 17, 18–19, 34, 46, 50, 53, 54); Circular 251/2004 (revogada pela 642 art. 28 I); Lei municipal SP 15.200/2010 (catálogo da Prefeitura, arts. 1º–8º). Situação da 642 conferida no portal de normas da SUSEP (ficha 50.223): alterada por 651/2021, 654/2022 e 682/2022, **não revogada**; o art. 17 intacto.
- **Lei municipal SP 15.200/2010** lida inteira: art. 1º obriga «cobertura de seguro contra furto e roubo dos veículos automotores e bicicletas» em estabelecimentos nR2/nR3 com estacionamento acima de 50 vagas; art. 3º exige comprovante «de acordo com as normas da empresa seguradora»; art. 4º multa diária de R$ 1.000,00 (IPC-FIPE); art. 8º **revoga** as leis 10.927/1991 e 11.362/1993 e o decreto 30.102/1991.

## Decisões desta sessão, e a reversibilidade

- **Arquivo em `M4/referencia/`** com o nome pela data UTC de gravação (15/09), embora a pesquisa tenha sido na noite de 14/09 em São Paulo — convenção do `cofre.md` (`date -u`). Reversível: renomear.
- **Contagem sobre 8 leiautes, contando duas apólices de pessoa física e uma de outro produto**, todas lidas com máscara e **sem link**: a alternativa era contar só as 5 de pessoa jurídica e perder Tokio, HDI e a apólice emitida da Allianz. A transparência de que são PF/outro produto está no cabeçalho da referência e em cada linha. Reversível: recontar sobre 5.
- **Essor incluída como 8º leiaute** (fora da lista pedida) por ser o espécime mais limpo para o leitor automático; marcada como extra. Reversível: apagar a linha.
- **Nada foi baixado além de PDF/HTML público para leitura**; o questionário de risco da Akad é `.docx` e ficou só como URL (não aberto). Nenhuma cotação, formulário, conta ou login.
- **Não commitei nem toquei em `M4/INDICE.md`** — o índice do clone principal tem edição não commitada de outra sessão (§6 do CLAUDE.md). O gancho para o índice fica aqui: `- [Seguro Empresarial — apólices para academia e estacionamento](referencia/Seguro_Empresarial_Apolices_Pesquisa_2026-09-15.md) — 8 leiautes medidos, Circ. 642 art. 17, Res. 496/2026, Lei SP 15.200/2010 (66 KB)`.

## Achados que mudam o desenho do cadastro

- ⭐ **A lista do obrigatório já existe e tem 23 itens** (Circ. 642 art. 17) — inclusive canais SAC/ouvidoria/consumidor.gov.br, chancela e data de emissão, que ninguém pediria num cadastro; e a Lei 15.040 art. 55 acrescenta glossário (§2º), regra de atualização monetária (V) e «modo de determinação» da vigência (IV).
- ⭐ **A regra das 24 horas é supletiva, não obrigatória**: Circ. 642 art. 9º manda imprimir **data e horário**; só «na falta de indicação expressa de horário» vale 24 h. As 8 apólices imprimem 24 h em cinco fraseados diferentes — o campo do cadastro precisa de data **e** hora, com 24:00 como padrão.
- ⭐ **Franquia e LMI não têm nome estável**: «P.O.S.» em três seguradoras, «Franquia» em quatro, os dois na Bradesco; «L.M.I.», «Limite Máximo de Indenização», «Lim. Máx. Garantia», «LMGCC», «Lim. Max. Ind.». O leitor automático precisa de tabela de sinônimos (está no §7 da referência).
- ⭐ **A cobertura de estacionamento é sempre adicional do empresarial** (nunca isolada) e a divisória é uma só — **com ou sem colisão em manobra** —, mas o nome muda em cada seguradora (sete nomes). A Tokio tem uma **RC Garagista nº 094 exclusiva para academias de ginástica**. Allianz exige «tickets numerados» com data/hora/placa; Porto, Allianz e Tokio exigem manobrista habilitado com vínculo CLT ou contrato.
- **Res. CNSP 496/2026 (17/08/2026)**: revoga só a Res. 407/2021 (grandes riscos); 621 e 642 seguem; adaptação dos planos até 04/01/2027, obrigatória nos contratos a partir de 05/01/2027; o único critério de «grande risco» que sobrou é LMG > R$ 15 mi para riscos nomeados/operacionais (art. 34). Para uma academia, o produto continua sendo o compreensivo empresarial.
- **SulAmérica não tem produto** — carteira de «Automóveis e Ramos Elementares» vendida à Allianz (notícia no portal da própria SulAmérica; conclusão em 2020). **Tokio migrou o site**: todos os PDFs de CG indexados dão 404 em 14/09; a página do produto lista as coberturas.

## Erros meus e lições de método

- ⚠️ **A máscara deixou passar um prenome isolado seguido de vírgula** (a saudação da carta de apresentação, «PRENOME,») na apólice de pessoa física da Tokio — a régua pedia duas palavras em maiúsculas seguidas. E deixou passar um **número de apólice pontuado em quatro blocos** («xx.xxx.xxx.xxxxxx») na apólice HDI — a régua só mascarava 7+ dígitos contíguos. Os dois valores passaram pela conversa; **nenhum entrou na referência**. Lição (a mesma de 11/09): régua nova entra **antes** de tocar em arquivo real, e o caso sintético tem de conter os formatos que o documento usa — li o formato do número da apólice na primeira página e não o pus no autoteste.
- ⚠️ **Atribuí uma exclusão à cobertura errada** na primeira versão da tabela do estacionamento: o trecho «salvo se o próprio veículo for roubado / apropriação indébita … por preposto» veio de outra cobertura da Porto (a busca pegou a ocorrência do meio do arquivo). Corrigido antes de fechar, com o texto real do 34.3.3.9. Lição do CLAUDE.md §1: `grep` acha candidato; só a leitura do item afirma.
- ⚠️ **Rodei a porteira sem argumentos** (`--help` não existe) e ela varreu o cofre inteiro — 30 avisos «ver» de arquivos antigos, todos já mascarados na saída, nada vazou; mas foi ruído e tempo. O script aceita caminhos posicionais.
- **Resumo do WebFetch inverteu uma revogação** («a lei foi revogada pelos decretos…» quando o art. 8º da lei é que revoga os decretos) — só a leitura do texto no navegador corrigiu. Resumo de ferramenta é relatório, não medição (§1).
- **Dois espécimes que a busca chamou de «HDI» eram de outras seguradoras** (Essor) ou de outra pessoa (o do Senado era Allianz) — o nome do arquivo e o título do resultado não dizem quem emitiu; só a primeira página diz.

## Pendências

- ⚠️ Apólice **emitida** com segurado PJ de Tokio, HDI e Mapfre: não encontrada. Se o Gustavo tiver as apólices reais das unidades, elas são os espécimes que faltam (com máscara antes de qualquer leitura por agente).
- ⚠️ Anexo I da Circular 682/2022 (tabela de ramos) não lido; os códigos 0118/0116/351 vêm dos espécimes.
- ⚠️ Equivalência nR2/nR3 (Lei 13.885/2004) na lei de zoneamento atual de SP não conferida — importa se algum estacionamento tiver mais de 50 vagas.
- ⚠️ CG vigente da Tokio (01/2026): esperar o site republicar ou pedir ao corretor.
- Índice `M4/INDICE.md` e `M4/indice/referencias.md`: gancho acima, a inserir quando o índice estiver livre de edição alheia.
- Push/commit: nenhum. O arquivo fica `??` no clone principal até o Gustavo decidir o ramo.
