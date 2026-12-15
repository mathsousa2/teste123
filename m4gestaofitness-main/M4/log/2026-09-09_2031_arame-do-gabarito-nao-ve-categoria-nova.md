---
data: 2026-09-09
titulo: 🔴 O arame do §2.2 NÃO vê categoria nova — e duas acabaram de entrar
estado: achado, não consertado. É território da sessão do M4 Legal.
---

## O achado

Em 09/09/2026, entre 19h36 e 19h53 UTC, outra sessão aplicou **dez migrations**
no banco criando dois perfis novos do M4 Legal — `trabalhista_clt` e
`trabalhista_estagio` — com `legal_perfis` e `legal_gabaritos` completos.

**A suíte continua verde: 88 arquivos, 1139 testes.**

O §2.2 do `CLAUDE.md` promete o contrário:

> *«O arame de tropeço é o teste `todo campo do gabarito tem contraparte
> declarada` — quando a suíte quebrar nele, é porque uma categoria nova chegou e
> ninguém a ensinou.»*

## Por que não disparou

`src/lib/legal/__tests__/legalPuro.test.ts:884`:

```ts
const GABARITO_04_09_2026 = [
  "aluguel_mensal","inicio_vigencia","prazo_meses","indice_reajuste",
  ...  // 19 campos, congelados em 04/09 — locação e IPTU
];
```

⚠️ **A lista é cópia em código, não leitura do gabarito.** Ela pega *campo
esquecido dentro das categorias que ela já conhece*; não pega **categoria nova
inteira**, porque uma categoria nova simplesmente não entra na lista.

## ⭐ E é o mesmo defeito que o §2.1 descreve, na mesma casa

O §2.1 conta que `CAMPO_LABEL`, em código, tinha os oito rótulos da locação e
**três já não batiam** com `legal_gabaritos`. Duas fontes para o mesmo dado, uma
virou cópia, a cópia divergiu em silêncio — e a tela mostrava a cópia.

Aqui é a mesma forma: `GABARITO_04_09_2026` é a cópia, `legal_gabaritos` é a
fonte, e a cópia envelheceu. A diferença é que desta vez quem mostra a cópia é o
**arame de tropeço** — ou seja, a peça cujo trabalho inteiro é avisar.

🔴 **Arame que envelhece junto com o que ele deveria vigiar não avisa nada.**

## O que NÃO fiz, e por quê

Não mexi. `comparacao.ts`, `legalPuro.test.ts` e os perfis novos são território
da sessão do Legal, que está no worktree `legal-trabalhista` (ramificação
`worktree-legal-trabalhista`) e ainda não escreveu os arquivos das dez migrations.
Mexer no teste de outra sessão enquanto ela trabalha é a receita do §6: o clone é
compartilhado e a edição de um vira commit do outro.

## Caminhos, para quem for consertar

1. **A lista sai do banco.** O teste passa a ler `legal_gabaritos` — mas teste
   puro não consulta banco, então isso viraria um script de conferência, não um
   teste da suíte.
2. **A lista congelada ganha um denominador.** Além dos 19 campos, congelar o
   número de PERFIS: `expect(PERFIS_CONHECIDOS).toHaveLength(N)`. Categoria nova
   quebra por contagem, mesmo sem ninguém listar os campos dela. ⭐ É o mais
   barato e é o que o §2.2 já pede em espírito — «o congelamento vale nos dois
   sentidos».
3. **Um eixo do §7.** Um md5 de `legal_gabaritos` agrupado por perfil, remedido
   quando um perfil entra de propósito.

⭐ Recomendo a **2**: pega o caso que acabou de passar, cabe na suíte, e não
inventa mecanismo novo.

## Nota de método

⚠️ **Conferir o `_journal.json` não basta quando outra conversa está rodando** —
ela aplica no banco antes de escrever o arquivo. Foi assim que descobri as dez:

```sql
select version, name from supabase_migrations.schema_migrations
 order by version desc limit 10;
```

O §4.3 hoje manda conferir só o journal. Isto é regra nova, proposta e ainda não
escrita lá.
