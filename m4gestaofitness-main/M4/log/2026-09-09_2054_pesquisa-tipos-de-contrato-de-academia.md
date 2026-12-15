---
data: 2026-09-09T20:54:00Z
titulo: Varredura de tipos de contrato de academia — nove categorias recomendadas, duas violações de piso no acervo e o achado de que o M4 Legal cobre o custo e não a receita
estado: pesquisa, não é dev
---

- **O Gustavo pediu**: «faz uma pesquisa completa de contratos em geral / contratos CLT / contratos estagiários / em academias / de todos setores possíveis para academia, e de brinde também pesquise de prestadores de serviço / serviços terceiros / PJ / terceirizados … para aumentar seus parâmetros».

- **⚠️ Ajuste combinado na hora:** ele pediu «abre meu chrome», e eu **não** dirigi o Chrome dele — vinte agentes não dividem uma janela de navegador. A varredura foi por busca na web, que paraleliza. Ficou aberto: se houver fonte atrás de login, ele diz o site e eu abro direto.

- **Método:** 20 agentes, 0 erros. Doze frentes em paralelo, cada uma cega para as outras; depois um **crítico de completude**, cujos buracos viraram o prompt de seis agentes novos; depois o fechamento. **18 frentes ao fim, 4.904.686 tokens de subagente, 1.524 usos de ferramenta.**
- **Inventário medido:** 290 campos obrigatórios por lei, 499 frequentes, 248 documentos, **64 cargos**, 131 modelos de contrato, **378 fontes citadas**.

#### 🔴 O achado que mais vale, e que eu não tinha pensado

- **O M4 Legal cobre o CUSTO da academia e não cobre a RECEITA dela.** As doze frentes varreram quem *trabalha* na academia; **nenhuma varreu quem *paga***. Medido no EVO: **1.718 contratos de aluno distintos, 1.649 alunos com venda, 13.322 pagadores em recebíveis — contra 4 linhas em `legal_contratos`**.
- **⚠️ E isso não é «mais um gabarito»: é mudança de forma.** A árvore, o «X de Y» e a própria ideia de cadeia foram desenhados para dezenas de papéis conferidos um a um por uma pessoa. Contrato de aluno é categoria de milhares, renovados e cancelados o tempo todo, e **exige uma decisão de amostragem que ainda não existe**.

#### 🔴 Duas possíveis violações de piso no próprio acervo

- **Um recepcionista** admitido em 14/08/2025 com salário **R$ 0,40 abaixo** do piso SINDESPORTE — e o número tem cara de transposição de dígitos.
- **Um professor** admitido em 13/04/2026 com valor-hora **R$ 0,11 abaixo** do piso SINPEFESP — e esse valor **não corresponde a piso nenhum** de 2025/2026 nem de 2026/2027.
- **⚠️ NÃO VERIFIQUEI, e o próprio relatório põe a ressalva certa: foi medido contra o CONTRATO, não contra o holerite.** Reajuste posterior, complemento em rubrica separada ou erro do próprio papel explicam tudo e não foram testados. **Salário abaixo do piso é nulo, não «divergente»** — por isso vale a contabilidade olhar.

#### O campo `cct_aplicavel`, que é derivado e não lido

- **Uma academia paulista opera sob DUAS convenções ao mesmo tempo, com o mesmo sindicato patronal:** SINDESPORTE para recepção, limpeza, estacionamento e administrativo; **SINPEFESP/FEPEFI para o profissional de educação física, que é categoria diferenciada**.
- **A disputa de representação está resolvida no texto:** a cláusula 49 do SINDESPORTE parecia reivindicar todos — «seja qual for a sua função» — mas **termina em «exceto as diferenciadas»**.
- **⭐ O vão entre as duas é de 88%:** o mesmo valor-hora é violação sob uma CCT e está bem acima do piso sob a outra. **E o campo não se lê do papel:** medido, **3 de 3 contratos amostrados não citam convenção, sindicato, piso nem data-base em lugar nenhum** — e mesmo assim ela se aplica. Ele é **derivado do cargo**.
- **⚠️ E o CREF não é o que decide o enquadramento:** medido, a palavra «CREF» aparece **UMA única vez em 99.589 caracteres das duas convenções**, e é na lista de dados da carta de oposição ao desconto. O gancho é a FUNÇÃO exercida somada à Lei 9.696/1998 — **«professor sem registro no CREF» é pergunta que as duas CCTs NÃO respondem, e a resposta correta do módulo é «indeterminado»**.

#### Arames e campos novos para a CLT

- **🔴 ARAME, não campo: «mais de um documento com papel `prorrogacao_contrato` nesta cadeia».** Contrato de experiência prorrogado mais de uma vez **passa a vigorar sem determinação de prazo, automaticamente, sem que ninguém assine nada** (CLT arts. 445 § único e 451; Súmula 188 do TST). **É a primeira coisa que o M4 Legal pode enxergar e um sistema de folha não** — exige ver a CADEIA, não o documento. Medido: os 12 maços estão em **45 + 45 = 90 dias exatos, o máximo legal, sem folga**, em 4 de 4 amostrados.
- **CAMPO NOVO sugerido: `prorrogacao_data_assinatura`.** Comparada com o término da primeira fase, acha sozinha um vício que a jurisprudência discute — **e o acervo já tem um caso**: primeiro período de 21/03/2026 a 04/05/2026 com a prorrogação datada à mão de **27/03/2026**, seis dias depois do início e mais de um mês antes do fim.
- **⚠️ Término que não bate com início + prazo NÃO é necessariamente erro de leitura:** três mecanismos distintos movem o termo final e produzem a mesma aparência — a prorrogação do art. 451, a **suspensão** por acidente ou auxílio-doença («por período igual ao que faltar para completá-lo») e o afastamento por serviço militar.

#### As nove categorias recomendadas

- **AGORA — `trabalhista_aprendiz`**: não é hipótese, é **defeito ativo**. `Estágio/Recepçao/‹nome do aprendiz›.pdf` traz impresso «CONTRATO DE APRENDIZAGEM», com vínculo empregatício e responsável legal, dentro da pasta de estágio.
- **AGORA — `credenciamento` (maquininha)**: **fecha uma pendência já registrada e hoje irresolvível** — o EVO assume 2,00% fixo, o débito medido no extrato dá ~0,75%, e o DRE tira a linha «taxas» daí. Quem diz a verdade é o contrato de credenciamento.
- **AGORA — `vencimento` (licenças e laudos)**: alvará, AVCB/CLCB, cadastro sanitário, registro da PJ no CREF4/SP, certidões. **🔴 É a primeira classe de documento com data de VALIDADE**: o valor da tela deixa de ser «confere/diverge» e passa a ser «vence em N dias». **É mudança de forma, e fica mais cara a cada categoria que entra sem ela.**
- **PRÓXIMA:** `aluno`, `fornecedor`, `financiamento` (fecha a segunda pendência da memória — R$ 2,5 mi entre empresas do grupo, 48 lançamentos de parcelas de financiamento sem contrato), `prestador_pj`.
- **DEPOIS:** `seguro`.
- **`locacao`** — já no ar, citada só por um achado: `Averbacao taipas.pdf` **não é uma averbação avulsa**, é a certidão de inteiro teor da matrícula, com fé pública.
- **⚠️ `prestador_pj` é categoria própria e não `fornecedor` por um achado:** **o sentido do dinheiro é OPOSTO entre as três roupagens** — na prestação de serviços a academia PAGA o profissional; na cessão de espaço o profissional PAGA a academia.

#### Cargos e setores

- **13 setores sugeridos** a partir dos cargos reais: musculação, aulas coletivas, piscina, coordenação técnica, recepção, comercial, administrativo, limpeza, manutenção, estacionamento, portaria/segurança, kids, saúde e bem-estar. **As quatro pastas de hoje (Professores, Limpeza, Estacionamento, Recepção) cobrem quatro deles.**

#### ⚠️ Erro meu e limites declarados

- **⚠️ A regra de mascaramento que eu escrevi cobria só o outro workflow.** Instruí os leitores de contrato a devolver rótulo e formato, nunca valor — mas os agentes desta varredura também leram o acervo local (o inventário que o crítico pediu), e **valores reais de salário entraram no resultado deles**.
- **⭐ O relatório fecha com DEZOITO coisas que não conseguiu estabelecer**, e essa lista vale tanto quanto o resto. Entre elas: **o prazo em anos do AVCB e do CLCB** (o portal do CBPMESP publica só o cabeçalho e a API devolve «Post não foi encontrado»); a validade da CND federal e do CRF do FGTS (403/404 e CAPTCHA); o texto do art. 68 da Portaria MTE 3.872/2023 («socket hang up»); **se a entidade formadora declarada no contrato de aprendizagem do acervo é válida** — o papel declara «entidade formadora Academia Gaviões», que é a própria empregadora, e isso **foi medido como escrito, não como válido**; e **se as duas divergências de piso são reais na folha**.
- **⚠️ Contradição registrada sem escolher:** duas frentes decidiram em sentidos opostos se **artes marciais, dança e yoga** exigem CREF, e **nenhuma das duas posições foi lida em fonte primária** (a página do TRF1 devolveu HTTP 504 e o teor veio do título).
- **⚠️ O Tema 1389 do STF — licitude da contratação por PJ — está EM ABERTO, sem tese fixada.** Qualquer regra que um gabarito codifique hoje sobre validade de contrato PJ pode ser desmentida por decisão vinculante.
