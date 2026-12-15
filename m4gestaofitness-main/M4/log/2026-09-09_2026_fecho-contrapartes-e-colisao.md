---
data: 2026-09-09
titulo: Fecho — a razão social da LEPADA, o porquê da Padaria, e a colisão de numeração
estado: 12 commits na ramificação `saldo-e-contrapartes`, NADA no `main`
---

## O que fechou

- `banco_contrapartes` conferida contra o registro público: os cinco CNPJs passam
  nos dígitos verificadores; `31652586000100` é **LEPADA PRODUTOS ALIMENTICIOS
  LTDA** e `46279600000131` é **INDUSTRIA E COMERCIO DE PANIFICACAO ROSA DE OURO
  LTDA**, exatamente o que estava semeado.
- Migration `0043` (ver abaixo): razão social da LEPADA, apelido da Padaria no
  singular, e a nota de cada uma explicando **por que a Padaria nunca aparece**.

## 🔴 Erro do assistente: perguntei o que a minha tabela já respondia

Investiguei do zero por que a `Padaria Rosa de Ouro` casava zero em 11.985 linhas,
levantei a hipótese «ou o CNPJ está errado, ou ela não transaciona», e **perguntei
ao Gustavo**. A resposta já estava na coluna `notas` da própria linha, semeada por
mim na `0040`: *«titular dos financiamentos FGI 2 Milhoes e FGI 600K»*.

⚠️ É a terceira vez com a mesma forma: passei um dia inventando classificação sem
abrir o cadastro `extras`; disse que «nada no M4 sabe que a Aricanduva deve
R$ 49.862,81» quando estava lá; e agora isto. ⭐ **A regra que sai: cadastro que
casa zero não é convite para investigar — é convite para ler a nota primeiro.**

## 🔴 Colisão de numeração de migration, e a regra que faltava

Conferi o `_journal.json` antes de escrever: o `0041` estava livre. Escrevi,
apliquei, e só então descobri que **outra sessão já tinha aplicado DOIS `0041` no
banco** — `0041_gabarito_clt` (19h52) e `0041_gabarito_estagio` (19h53), os
gabaritos de CLT e estágio do M4 Legal. O meu foi às 20h23.

**Desempate: quem aplicou primeiro fica com o número.** O meu virou `0043`; 0041 e
0042 ficam para eles.

⭐ **A REGRA DE MÉTODO QUE FALTA NO §4.3 DO `CLAUDE.md`.** Ele manda conferir o
`_journal.json` — e isso NÃO BASTA quando outra conversa está rodando, porque ela
**aplica no banco antes de escrever o arquivo**. A conferência que pega é a do
banco:

```sql
select version, name from supabase_migrations.schema_migrations
 order by version desc limit 5;
```

⚠️ E fica um desencontro deliberado: o arquivo é `0043`, a etiqueta em
`supabase_migrations` é `0041_contrapartes_razao_social_e_porque`. Renomear linha
de livro-caixa é o que custou caro em 07 e 08/09 — o conteúdo é o que vale, e está
aplicado e conferido.

## Estado ao fechar

- **12 commits** em `saldo-e-contrapartes`, **nada no `main`** — nada publicado.
- Suíte **88 arquivos / 1139 testes**, conferida em árvore limpa com
  `git archive` + `bun install --frozen-lockfile`.
- ⚠️ **Dez andaimes `tela-teste-*` vivos**, e o dev server regenera o
  `routeTree.gen.ts` com eles a cada `dev`/`build`/`test`. Antes de qualquer
  commit: `grep -c "tela-teste" src/routeTree.gen.ts` tem de dar **0**.

## Aberto, em ordem de valor

1. **A terceira fonte.** `historico` não precisa de tabela nova (é o texto do
   banco: CONTAMAX, TARIFA, PREST. EMPREST) e é `prova`. `cronograma` tem 420
   parcelas prontas. `pessoa` é a primeira na ordem e a última a construir —
   `banco_conciliacoes` está vazia, ela só sabe o que alguém já respondeu.
2. **O interruptor do Diretor.** As três funções de papel APAGAM antes de
   inserir; não existe caminho de tela para dar nem tirar `diretor`.
3. **A regra do §4.3** acima — proposta ao Gustavo, não aplicada.
4. Dinheiro com destino `extra` não tem seção «Conciliado neste mês» no painel
   do DRE; e o `label` colapsa na volta (o último vence).
