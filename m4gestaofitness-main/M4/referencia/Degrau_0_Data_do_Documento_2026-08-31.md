---
tipo: referencia
area: legal
---

# Degrau 0 — a data do documento, e a cadeia na ordem certa

**31/08/2026.** Banco aplicado e conferido. Worker editado e testado de mesa,
**aguardando `fly deploy` do Gustavo**. Nada do Lovable foi tocado.

---

## 1. O que estava errado, medido

A cadeia era entregue ao modelo em **ordem de chegada**. E a ACADEMIA — a única
cadeia com dois documentos que existe — estava invertida:

| documento | papel | ordem | páginas | data do fecho |
|---|---|---|---|---|
| `Aditivo - RDP.pdf` | aditivo | **1** | 5 | 05/05/2025 |
| `Contrato Locacao - RDP.pdf` | contrato | **2** | 18 | 01/11/2024 |

O modelo lia cinco páginas de aditivo de maio/2025 e **depois** dezoito páginas de
contrato de novembro/2024. De trás para a frente.

**Havia duas causas, não uma.** A segunda só apareceu ao abrir o worker:

```sql
-- legal_worker_texto_da_cadeia
order by d.ordem, p.pagina          -- ordem = max(ordem)+1, carimbo de upload
```

```js
// blocosDaCadeia, em leitor-extrai.js
const docs = [...porDoc.values()].sort((a, b) => a.ordem - b.ordem);   // <—
```

**O JavaScript reordenava de novo.** Consertar só o SQL não teria resolvido nada:
a segunda cópia da regra desfazia a primeira. É o mesmo padrão das duas tabelas de
precedência independentes do `LegalMarcaBotao` — regra duplicada, cópias divergem.

---

## 2. Onde a data mora, medido página a página

| documento | o que "a primeira data" daria | a data do documento |
|---|---|---|
| contrato (18 pág.) | pág. 1 — *"8 de agosto de 1961"*, transcrição do imóvel | pág. **17** — **"São Paulo, 01 de novembro de 2024"** |
| | pág. 2 `11/11/2024` · pág. 6 `22/02/2025` · pág. 15 *"09 de dezembro de 2009"* | |
| aditivo (5 pág.) | pág. 1 `01/11/2024`, referência ao contrato original | pág. **3** — **"São Paulo, 05 de maio de 2025"** |

**"Primeira data do documento" devolveria 1961.** O sinal que funciona é o **fecho** —
`São Paulo, <data>`, logo antes das assinaturas. Apareceu **uma vez em cada documento**,
e certo nos dois. Por isso a instrução do leitor diz onde olhar, e diz explicitamente o
que **não** é.

---

## 3. O que foi feito no banco

### Colunas

```sql
alter table legal_documentos
  add column data_documento date,   -- a data do FECHO
  add column data_pagina    int,
  add column data_trecho    text,
  add column data_modelo    text,   -- procedencia: quem extraiu
  add column data_em        timestamptz;
```

Com a regra D4 no `check`: valor, página e trecho **viajam juntos, ou nenhum existe**.
Mais um intervalo de sanidade (1900–2100) contra ano lido errado pelo OCR.

### A RPC, com as mesmas travas de sempre

`legal_worker_data_documento(_documento_id, _data, _pagina, _trecho, _modelo)`

1. o documento tem de existir;
2. o trecho tem de ter ≥ 12 caracteres úteis;
3. **o trecho tem de aparecer na página citada** — conferido contra `legal_paginas`,
   igual ao `legal_worker_campo`;
4. **o contrato principal é o documento mais antigo da cadeia.** Um aditivo com data
   anterior a ele é recusado — *"ou a data foi lida errada, ou o papel está trocado"*.

Permissão igual às outras do worker: `service_role` e `worker_banco`. Nada para o
navegador.

### A ordem

```sql
order by (d.papel <> 'contrato'), d.data_documento nulls last, d.ordem, p.pagina
```

Contrato principal sempre primeiro; depois aditivos e anexos pela **data do próprio
papel**; `ordem` só como desempate.

> **O papel vindo primeiro já conserta a ACADEMIA hoje**, sem nenhuma data gravada e
> sem releitura. Conferido: a cadeia agora sai começando pelo contrato, mesmo ele sendo
> `ordem 2`.

---

## 4. O que foi feito no worker

`~/worker-banco/leitor-extrai.js` — backup em `.bak-antes-data-20260831`.
**11 edições**, `node --check` limpo, de 23.692 para ~28.900 bytes.

| # | mudança |
|---|---|
| 1 | `isoValido()` — uma regra só para "esta data existe?" |
| 2 | `dataDoFechoBR()` — lê "01 de novembro de 2024" e "01/11/2024" |
| 3 | `dataBR()` passa a usar `isoValido` — **corrige bug latente**, §5 |
| 4 | lista `datas` no esquema da ferramenta, e em `required` |
| 5 | instrução: onde o fecho fica, e o que **não** é a data do documento |
| 6 | **`.sort((a,b) => a.ordem - b.ordem)` removido** de `blocosDaCadeia` |
| 7 | `pedirFicha` devolve `datas` |
| 8 | `main` grava as datas, uma por documento, sem derrubar a cadeia se falhar |

A gravação da data é **não fatal** de propósito, como as faixas: os oito campos já
estão gravados e valem por si. Data que não converte vira linha de log, não erro da
cadeia.

---

## 5. Um bug latente que apareceu no teste

O teste de mesa pegou uma coisa que **já existia antes desta mudança**:

```js
return Number.isNaN(Date.parse(iso)) ? null : iso;   // o guard antigo
```

`Date.parse("2025-02-30")` **não devolve NaN** neste runtime — aceita e rola para 2 de
março. O `dataBR` original, que lê o `inicio_vigencia`, passava por isso: *"30 de
fevereiro"* descia até o Postgres para morrer lá com mensagem feia.

Corrigido com ida e volta: se o ISO que sai não for o mesmo que entrou, a data não
existe. Vale para as duas leituras de data, porque agora é **uma função só**.

---

## 6. Como foi conferido

**Banco — seis testes, em cadeia descartável apagada em seguida:**

| # | teste | resultado |
|---|---|---|
| 1 | contrato 01/11/2024 com citação válida | ✅ gravou |
| 2 | dois aditivos posteriores | ✅ gravou |
| 3 | aditivo **anterior** ao contrato | ✅ recusou, com a frase em português |
| 4 | trecho que **não está** na página | ✅ recusou |
| 5 | upload embaralhado (aditivo-B, aditivo-A, contrato) | ✅ leu `contrato → aditivo-A (05/05) → aditivo-B (20/12)` |
| 6 | a recusa do teste 3 fez **rollback** | ✅ a data anterior continuou intacta |

**Worker — 15 casos de mesa, 15 passaram**, incluindo `29 de fevereiro de 2024` (existe,
bissexto), `29 de fevereiro de 2025` (não existe), `31 de abril`, `31/04/2025`, e a
armadilha real `8 de agosto de 1961`.

**Estado depois de tudo:** 2 cadeias, 3 documentos, **16 campos, 16 conferidos**,
7 faixas, 5 correções vivas, zero sobra de teste.

---

## 7. O que falta

1. **`fly deploy` do `m4-worker-leitor`** — é do Gustavo, na máquina dele.
2. **Releitura das duas cadeias**, para as datas entrarem. **Agora é barata:** com a
   mudança de hoje (`Conferencia_Sobrevive_a_Releitura_2026-08-31.md`), os campos que
   voltarem iguais continuam conferidos.
3. **Lovable, e ficou menor do que era.** A trava dura já está no banco. Sobrou:
   fechar o caso da cadeia que perde o contrato principal e recebe aditivo depois, e
   mostrar a data do documento na ficha. Não é urgente.

## 8. A dívida de migration — ~~aberta~~ **quitada em 31/08, 19:19**

Como o `mes_ordinal` (29/08) e a conferência (hoje), nada disto estava em migration.
Quatro mudanças diretas no banco em três dias.

**Fechada** pelo prompt 31: `supabase/migrations/20260831191700_3f7c1a92-…​.sql`, 406
linhas, arquivo de recuperação com o **estado atual** — não os intermediários, porque
duas das funções mudaram mais de uma vez nesses três dias.

**Como o risco foi contido.** As cinco funções não foram digitadas no prompt: o agente
recebeu ordem de obtê-las do banco com `pg_get_functiondef` e colar verbatim, com um
"pare e diga" explícito caso não conseguisse ler. São ~350 linhas de plpgsql que gateiam
dado financeiro; transcrever à mão era a única forma de errar.

**A prova, guardada antes e conferida depois** — impressão digital das cinco definições:

```
cfeba6fbd9bbfcfe31c5f21d79d16067   (n = 5)
```

Igual antes e depois. E as contagens intactas: 2 cadeias, 3 documentos, 16 campos,
7 faixas, 5 correções.

Diff: **2 arquivos** — a migration nova e a regeneração de `types.ts` (esperada, não
revertida). Nenhum arquivo de código tocado.

### Um item de aceite meu que estava errado

O item 5 do prompt 31 mandava buscar `delete `, `update ` e `insert ` no arquivo e provar
**zero ocorrências**. Mas o item 5 do corpo mandava colar os corpos das funções verbatim
— e `legal_worker_faixas` contém `delete from public.legal_faixas`, `legal_worker_campo`
contém `insert into public.legal_campos`. **Os dois itens se contradiziam**: um arquivo
correto reprova naquele teste.

A intenção era "nenhum comando de dado **no nível da migration**", e foi isso que eu devia
ter escrito. É o mesmo defeito do prompt 26 (pedir prova impossível), noutra forma: teste
de aceite que briga com a instrução do próprio prompt. O que salvou foi o md5 — esse sim
não dá para satisfazer por engano.

