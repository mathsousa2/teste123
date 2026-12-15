---
data: 2026-09-08 18:10 UTC
titulo: A empresa vem antes da marca — e o registro do software pode esperar
estado: LEVANTADO E PUBLICADO, nada protocolado
---

## O pedido

> «preciso registrar oficialmente o M4, como posso fazer isso?» — Gustavo

Perguntei o que ele queria dizer, porque «registrar» são três coisas com custos e proteções
diferentes. **Ele quer as três**: marca, software e empresa.

## ⭐ A descoberta que decide a ordem

**A empresa tem de vir antes da marca**, e por dois motivos independentes:

- **Dinheiro:** depositar como pessoa física custa **R$ 880** — ⚠️ **ele não tem o desconto de PF
  porque é sócio de empresa** — e transferir depois para a ME custa mais **R$ 170**, além de meses
  de tramitação. Depositando já pela ME: **R$ 440**. **Economia de R$ 610.**
- 🔴 **Validade:** a LPI exige que o titular exerça atividade compatível com a classe. **Uma
  academia depositando marca de software é declaração frágil** — vira argumento de nulidade
  justamente quando a marca começar a valer alguma coisa. Dinheiro não conserta esse defeito.

## O que mudou a favor dele em set/2025

⭐ **A concessão e o primeiro decênio foram a R$ 0 e viraram automáticos** (Portaria MDIC 110/2025
+ INPI/PR 10/2025). **Acabou o risco clássico** de conquistar a marca e perdê-la por esquecer de
pagar a concessão. Em troca, a taxa de depósito subiu.

## O plano, em cinco passos

| | quando | o quê | custo |
|---|---|---|---|
| 1 | hoje | **busca prévia no pePI** — «M4», «M 4», «EME QUATRO» nas classes 42, 9, 35, 41 | **R$ 0** |
| 2 | esta semana | `zip` + `sha256sum` + **OpenTimestamps** no repositório | **R$ 0** |
| 3 | 2 a 6 semanas | **abrir a SLU/ME de software**, CNAE `6202-3/00` | ~R$ 700–1.300 |
| 4 | assim que sair o CNPJ | **depositar a marca**, classe 42, nominativa, código 389 | **R$ 440** |
| 5 | **adiar** | registro do software no INPI | R$ 1.350 |

🔴 **Se a busca prévia (passo 1) achar anterioridade na classe 42, todo o resto muda** — e custa
zero descobrir isso antes de gastar.

## A pressão de prazo é real

**O Brasil é first-to-file:** a propriedade da marca se adquire pelo **registro**, não pelo uso. E
⚠️ **o domínio `m4gestaofitness.com.br` não gera direito nenhum de marca** — são sistemas
independentes. Qualquer terceiro pode depositar «M4» na classe 42 amanhã, e a partir daí **ele vira
o infrator do próprio produto**. Com marca de dois caracteres num setor saturado, o risco é
concreto. **Semanas, não meses.**

## Sobre «M4» como marca

- **É registrável.** A lei veda letra ou número **isoladamente**; «M4» é combinação, e o Manual de
  Marcas cita casos análogos.
- ⚠️ **Mas é marca fraca:** duas posições, alta densidade de colisão. Exame mais duro, oposição mais
  provável, proteção estreita.
- **«Gestão Fitness» ajuda a registrar e atrapalha a proteger** — aumenta a distintividade do
  conjunto, mas são termos descritivos sem exclusividade possível.
- **Depositar nominativa** (`M4 GESTAO FITNESS`), não figurativa. Misto só depois, se o logo virar
  ativo.

⭐⭐ **E o achado que ele não pediu, e talvez seja o mais valioso:** a classe 41 é a de serviços de
academia — ou seja, **«Gaviões 24h»**, a marca que **já fatura** e que provavelmente não está
registrada. A do software protege o futuro; a da academia protege o presente.

## Sobre o registro do software — recomendei ADIAR

O git dá cronologia e autoria, mas ⚠️ **a data é autoatestada e reescrevível** (`rebase`,
`commit --date`). O INPI dá data certa perante terceiros, sigilo e presunção documental.

🔴 **Com o produto pré-lançamento e sem usuários, R$ 1.350 é gasto adiantado contra risco zero.**
Registrar quando ocorrer o primeiro destes: licenciar para academia de terceiro, entrar investidor,
ou contratar programador de fora. ⭐ **Enquanto isso, OpenTimestamps resolve a maior parte, de
graça.**

🔴 **E uma peça que o registro não cria e precisa existir antes:** **contrato de cessão de direitos
autorais** de quem escreveu código do M4. Sem isso o registro pode apontar para o titular errado —
defeito que só aparece na due diligence.

## Sobre a empresa

- 🔴 **MEI não serve** — desenvolvimento de software não está na lista de ocupações.
- **CNAE principal `6202-3/00`** (programas customizáveis — é o caso do M4, configurado por
  academia); `6209-1/00` como secundário.
- ⭐ **O Fator R vale ~R$ 11.400/ano.** Software cai no **Anexo V (15,5%)** por padrão; com folha —
  incluindo pró-labore — em **28% do faturamento**, cai no **Anexo III (6%)**. Faturando R$ 120 mil:
  R$ 18.600 contra R$ 7.200. O pró-labore custa ~11% de INSS, **que vira aposentadoria dele**.
- **JUCESP como ME: R$ 218,99.** Contador mensal R$ 300–800.
- ⚠️ **Usar o CNPJ de uma academia é ruim por cinco motivos**, e os dois que pesam:
  **investidor nenhum compra participação numa academia para ter o software**, e **um passivo
  trabalhista da academia alcança o ativo mais promissor que ele tem.**

## O que ficou publicado

Artefato **«Registrar o M4»** — dossiê com os cinco passos, as tabelas de taxas por código, os
prazos de cada etapa, o Fator R com exemplo, os erros caros, e a seção do que não foi confirmado.

## ⚠️ O que NÃO foi confirmado em fonte oficial

- **A taxa do registro de software:** três páginas do próprio gov.br divergem — R$ 210, R$ 908 e
  R$ 1.350. Conferir na emissão da guia.
- **A redação do desconto de PF** («participação em empresa» × «empresa **do ramo**») — decide entre
  R$ 440 e R$ 880 se depositar como PF. O PDF da portaria não abriu.
- **Fator R:** os 28% vêm de fontes contábeis convergentes; o Planalto trunca antes do artigo.
- 🔴 **A busca prévia no pePI não foi feita** — exige sessão interativa. É o passo 1 e precede
  qualquer gasto.

## Pendências

- ⏳ **Fazer a busca prévia.** Bloqueia tudo.
- ⏳ Decidir se «Gaviões 24h» entra na mesma rodada, na classe 41.
- ⏳ Contrato de cessão de direitos autorais do código.
- ⏳ Confirmar com contador o Fator R antes de calibrar pró-labore.

