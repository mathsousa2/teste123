---
tipo: referencia
area: evo
---

# As filiais do EVO — descobertas, gravadas, e o que apareceu junto

**24/08/2026.** O `evo_branch_id` estava nulo em Aricanduva e Taipas desde sempre.
Enquanto está nulo, a importação de recebíveis filtra por um **palpite escrito no
código** (`DEFAULT_BRANCH_MAP`), e se o palpite estivesse errado ela descartaria
100% dos registros **em silêncio** — dizendo que deu certo e gravando zero linhas.

## O que foi medido

Botão "Descobrir" novo: uma requisição a `/api/v1/receivables`, últimos 30 dias,
sem gravar nada. Agrupa por `idBranchMember` **antes de qualquer filtro**.

| Unidade | Descoberto (amostra de 50 recebíveis, 26/07 a 24/08) | Palpite do código | |
|---|---|---|---|
| Rio das Pedras | **54** (50 de 50) | 54 | bate |
| Taipas | **13** (50 de 50) | 13 | bate |
| Aricanduva | **14** (48) · 58 (1) · 29 (1) | 14 | bate no dominante |

**Os três palpites estavam certos.** O código vinha acertando sem ninguém saber.
Agora está gravado em `evo_credentials` — conferido por consulta direta:
`ari` 14, `rdp` 54, `tai` 13.

A Rio das Pedras serviu de controle: como o 54 já estava salvo, encontrá-lo prova
que a sondagem funciona antes de confiar no número das outras duas.

## O achado: a chave de Aricanduva enxerga mais de uma filial

Apareceram **58** e **29**, um recebível cada. A proteção pedida no prompt
funcionou — a tela não sugeriu nada e escreveu *"esta chave enxerga mais de uma
filial — confirme qual é a desta unidade antes de salvar"*. Rio das Pedras e
Taipas vieram limpas.

**Por que isso importa, e não é detalhe.** Já está registrado em
`Planos_RDP_e_Varredura` §5 que `idBranchMember` é o **vínculo do aluno com a
unidade**, não o lugar onde a venda aconteceu. Se for isso mesmo, aqueles dois
recebíveis podem ser de alunos vinculados a outras filiais que pagaram algo na
Aricanduva — e o filtro por `idBranchMember` estaria **descartando receita
legítima**.

Dois em cinquenta é 4%. Sobre R$ 224 mil/mês de bruto, 4% seriam ~R$ 9 mil.

## Como isso se responde sozinho

Não precisa de investigação nova. O diagnóstico da importação **já conta**: quando
rodou na Rio das Pedras mostrou *"50 vieram da API · 50 gravados · descartados: 0
sem status recebido · 0 cancelados · **0 de outra filial**"*.

Basta rodar um mês de Aricanduva e ler o "de outra filial". Se vier 2, é ruído. Se
vier 40, ninguém deve confiar em número dessa unidade até entender.

**Não conclua nada sobre Aricanduva antes de ler esse número.**

## Ressalva de leitura da sondagem

O código pede `take=200` mas voltam **50** — é o teto de página do EVO, o mesmo
que já tinha causado o bug de paginação em 20/08. Então as contagens (48/1/1) são
de uma **amostra de 50**, não do mês inteiro. Serve para identificar a filial; não
serve para medir proporção.

## Outras duas coisas da mesma rodada

**O mapa da tela foi removido.** `EVO_BRANCH_MAP` em `integracao-evo.tsx` tinha só
as chaves longas (`"aricanduva"`), enquanto os `unit_id` reais são `ari` e `tai` —
o lookup nunca casava, e salvar a credencial pela tela **nunca preenchia o
`evo_branch_id`**. Foi removido em vez de completado, de propósito: completar
gravaria o palpite como se fosse valor conferido e o aviso âmbar sumiria, deixando
chute e fato indistinguíveis.

**`evo_sales_dump.id_branch_member` nulo em 100% das linhas — resolvido.** Os
dumps de vendas são de 11/08 e o campo `idBranchMember` só entrou no mapeamento em
20/08. São linhas velhas, anteriores à coluna. O conserto é reimportar o mês.
Comentário deixado no código para ninguém voltar a caçar esse campo.

## Erro meu, para o registro

Eu testei no preview antes de ele reconstruir e afirmei que a interface "não
chegou à tela". Estava tudo no código; o preview é que estava atrasado — a própria
janela da Lovable avisava *"Preview is behind the latest changes"*. Conferir a URL
e o estado do build antes de declarar ausência.

