---
data: 2026-09-09T20:54:00Z
titulo: COF de franquia lida inteira — 18 campos desenhados, gabarito segurado à espera do contrato assinado
estado: DESENHADO, NADA IMPLEMENTADO
---

- **O Gustavo perguntou se dava para «aproveitar essa leva para examinar um contrato meu de franquia e já fazer o worker»** e mandou `COF_Rio_das_Pedras.pdf`. **Correção registrada: o worker não precisa de mudança nenhuma** — ele é dirigido por gabarito e não tem um só `if (perfil)`. O que falta à franquia é uma linha em `legal_perfis` e as linhas de `legal_gabaritos`. Nem migration de constraint, porque `franquia` já está nas três listas desde sempre.

- **🔴 O documento é uma COF, não o contrato.** Circular de Oferta de Franquia da ACADEMIA GAVIÕES FRANQUEADORA LTDA. Pela Lei 13.966/2019 ela é entregue dez dias ANTES da assinatura e **descreve** a oferta; quem obriga é o contrato. Na `PERFIL_FICHA` o `papelPrincipal` da franquia é `contrato` e a COF é o papel `cof` — uma cadeia só com COF nasce com a pendência `sem_contrato_principal`.

- **Medido: 95 páginas, 233.424 caracteres de texto embutido, zero digitalização.** O oposto de todo o resto do acervo. O papel se numera como **92** páginas num PDF de **95**, e a capa diz «Versão SETEMBRO 2023» enquanto o nome interno do arquivo diz `COF_GAVIOES_2023_ATUALIZADA_OUTUBRO_24_10_24_…` — **três respostas conflitantes para a versão**, e por isso `versao_cof` foi descartado como campo.

- **A COF propriamente dita são ~34 páginas.** O resto é anexo: a **Lei 13.966 reproduzida literalmente** (37–40), balanços que são só imagem (42–44), listas de unidades próprias e franqueadas com **nome, telefone e e-mail de pessoas** (45–48), a minuta do PRÉ-contrato (49–57), a minuta do CONTRATO (58–84) e o **Quadro Resumo** (85–95).
  - **⚠️ Armadilha nomeada no preâmbulo do gabarito:** os incisos da Lei reproduzida («b) valor da taxa inicial de filiação ou taxa de franquia») parecem cláusulas e **são a exigência da lei, sem quantia nenhuma**. Campo tirado dali é campo que não existe em contrato nenhum.

- **🔴 Os números vivem em TRÊS camadas que discordam entre si:**
  1. **Quadro Resumo** — preenchido, responde nove campos, é a melhor prova do lote;
  2. **corpo da COF** — responde os mesmos nove com números que **divergem em pelo menos três linhas**;
  3. **minuta do contrato** — é MODELO, com ramos editoriais alternativos ainda abertos («OU no caso de não haver sócio remanescente») e **numeração furada: a cláusula 119 é seguida da 121.1, e a 97 remete a uma 22.7 que não existe**.
  - E a carta de abertura, na p.2, declara **todo dado de investimento da Circular como estimativa sem compromisso** — e vale para a Circular inteira, não só para as tabelas.

- **⚠️ O contrato autoriza a franqueadora a ALTERAR o Quadro Resumo por simples aviso escrito, sem aditivo.** Consequência de desenho registrada: **valor conferido sem a data em que foi conferido mente em silêncio nesta categoria**, e não existe hoje campo que carregue essa data.

- **🔴 O que o log da Clicksign registra, medido por mim no próprio arquivo (páginas 93–95):**
  - **18/11/2024 09:48** — o operador monta a lista com QUATRO signatários: franqueado, duas testemunhas e a **franqueadora**;
  - **20/11/2024 11:45** — o franqueado assina e rubrica todas as páginas;
  - **11/12/2024 12:04:04 a 12:04:19** — o operador **remove da lista** a franqueadora e as duas testemunhas, uma a uma, em quinze segundos;
  - **11/12/2024 12:04:19** — o operador **finaliza o processo**.
  - **O documento fechou com uma assinatura só**, três semanas depois. **Nada na aparência do PDF avisa disso.** Não é matéria de sistema e não emiti juízo jurídico — está registrado porque foi medido.

- **O gabarito desenhado: 18 campos.** `taxa_inicial_franquia`, `royalties_percentual`, `royalties_base`, `dia_vencimento`, `fundo_propaganda_percentual`, `divulgacao_local_percentual`, `marketing_inaugural`, `software_mensal`, `taxa_renovacao_percentual`, `prazo_anos`, `data_inicio`, `franqueadora_razao_social`, `franqueadora_cnpj`, `empresa_razao_social`, `empresa_cnpj`, `unidade_endereco`, `territorio`, `marca_registro_inpi`. **Dezenove campos foram considerados e DESCARTADOS com motivo** — entre eles `formato_unidade`, `investimento_total_estimado`, `seguro_valor_minimo`, `multa_rescisoria` e `numero_unidades_rede`.

- **🔴 Três campos esta COF não pode responder, estruturalmente:** `data_inicio` (o fecho da minuta está em branco — «São Paulo, _____de ________________de 202__»), `empresa_razao_social` e `empresa_cnpj` (só linhas em branco com «(Razão Social)» e «inscrita no CNPJ/MF sob nº _____»). **A COF diz por escrito que a franqueada pode nem existir ainda:** «constituir, ANTES do início da operação, uma pessoa jurídica que assumirá as obrigações de franqueada».

- **⚠️ `formato_unidade` — academia ou qual dos três estúdios — não é declarado em nenhuma das 92 páginas**, e ele governa taxa inicial, equipamentos, piso do seguro e todas as indenizações pré-fixadas, **todos impressos em pares**. Enquanto não for medido, metade do dinheiro deste tipo de contrato fica sem endereço.

- **⚠️ Rateio com Master Franqueada:** a COF diz que taxa de franquia e royalties «poderão ser pagos a ambos, franqueadora e Master Franqueada, conforme proporcionalidade a ser informada previamente». **A proporção não está impressa em lugar nenhum**, e a ficha nomeia um credor só.

- **⭐ Brinde útil ao M4:** a **EVO**, que o grupo já usa, aparece na lista de fornecedores homologados de software de gestão da rede.

- **A DECISÃO, do Gustavo: segurar.** A recomendação do fechamento era gravar agora (porque hoje franquia não degrada, quebra), mas ele respondeu **«estou esperando me mandaram»** — o contrato assinado está a caminho. **⏳ O gabarito fica pronto e não gravado até ele chegar**; quando chegar, responde de uma vez os três campos vazios. Se a espera esticar, grava-se a versão-COF como paliativo.

- **⚠️ Erro meu:** a matriz de presença que eu escrevi marcou `empresa_razao_social` e `empresa_cnpj` como «INVENTADO — 0 de 8 fatias». **O veredito é da minha régua, não dos campos:** eu contei presença na COF, e esses dois só existem no contrato assinado. **Ausência num pré-contrato não é prova de invenção.** O agente de fechamento manteve os dois, com razão.

- **Método:** 18 agentes, 0 erros — 8 fatias de 12 páginas lidas em paralelo (texto extraído, não imagem), 1 síntese, 8 conferentes de volta contra o texto, 1 fechamento. **2.141.646 tokens de subagente.**
