---
data: 2026-09-04T14:45:00Z
titulo: O alarme do Lovable é de ontem — e parte dele fui eu
estado: DIAGNOSTICADO, nada mudado no banco — o que falta é o fly deploy
---

- **O gatilho:** e-mail automático do monitor do Lovable, *"Lovable found an issue to fix in
  your project"*, dizendo que a extração de contratos parou porque as chamadas às rotinas
  **`gabarito`, `perfil`, `extrair_pegar`** e **à própria tabela de contratos** são recusadas
  com `permission denied`.

- ⭐ **O alarme é verdadeiro e a janela está fechada. O último erro do lado do worker foi
  ontem, 03/09 às 19:23:55 UTC — 19 horas antes desta medição.**

#### As 11 negativas das últimas 24 horas, uma a uma

Lidas no `Cloud → Logs → PostgreSQL logs`, busca `permission denied`. ⚠️ **O painel mostra
horário de São Paulo; a coluna UTC abaixo é conversão minha, conferida contra o carimbo
`timestamp` cru de uma das linhas** (`1788461290222000 µs` = 03/09 18:48:10 UTC, que o painel
mostrava como 15:48).

| UTC | o quê |
|---|---|
| 03/09 15:56:38 | `permission denied for table legal_contratos` |
| 03/09 15:56:38 | `permission denied for table legal_contratos` |
| 03/09 15:56:54 | `permission denied for function legal_worker_extrair_pegar` |
| 03/09 15:57:11 | `permission denied to set role "worker_banco"` |
| 03/09 15:58:34 | `permission denied to set role "supabase_admin"` |
| 03/09 17:29:12 | `permission denied for function care_process_coverage_by_unit` |
| 03/09 18:00:13 | `permission denied for function legal_worker_perfil` |
| 03/09 18:48:10 | `permission denied for function legal_worker_gabarito` |
| **03/09 19:23:55** | `permission denied for function legal_worker_gabarito` — **a última do worker** |
| 04/09 14:38:26 | `permission denied to set role "worker_banco"` — 🔴 **fui eu, nesta sessão** |

- 🔴 **A última linha da tabela é minha.** Tentei `set role worker_banco` para testar as
  funções por dentro; o papel do MCP não tem essa permissão, e a tentativa **virou uma linha
  de ERROR no log de produção**. ⚠️ **Isso quer dizer que o monitor do Lovable pode
  re-disparar por causa dela**, e o e-mail seguinte não seria sobre o worker.
- ⚠️ **E o par das 15:57 / 15:58 de ontem tem a mesma cara** — `set role worker_banco` seguido
  de `set role supabase_admin`, um minuto depois. **Sessão sondando permissão, não worker em
  produção.** Ou seja: **parte do que o monitor resumiu como «o worker está bloqueado» é
  Claude testando o banco.**
- 🔴 **Não dá para separar worker de sonda pelo log, e isso é um limite real.** O JSON cru da
  linha tem **só** `event_message`, `id`, `log_level` e `timestamp` — **não traz papel
  conectado nem a consulta**. Registro como limite, não como conclusão.

#### O estado de hoje — as 7 impressões digitais do §7, todas batendo

Rodadas com a receita **exata** do `CLAUDE.md` §7, medida ontem às 19:50 UTC:

| eixo | esperado | medido |
|---|---|---|
| policies `legal_*` | 23 · `c3cfb442…8964` | ✅ idêntico |
| funções `legal_worker_*` | 15 · `992c8ce9…4f07` | ✅ idêntico |
| as mesmas sem a gabarito | 14 · `eab11d8a…bee2` | ✅ idêntico |
| **alcançáveis por `anon`** | **0** | ✅ **0** |
| gabarito · texto | `12f6c5a3…f209` | ✅ idêntico |
| gabarito · faixa | `f9296bf4…be0a` | ✅ idêntico |
| gabarito · tipos | `7c84a4e7…f6e0` | ✅ idêntico |

⭐ **Sete de sete, byte a byte. Nada no banco mudou desde ontem às 19:50 UTC.**

**E a prova nos dois sentidos, nas 15 `legal_worker_*`:**

| papel | alcança |
|---|---|
| `worker_banco` | **15 de 15** |
| `service_role` | **15 de 15** |
| `anon` | **0** |
| `authenticated` | **0** |

#### Nada está preso — conferido documento a documento

| documento | páginas | OCR | extração |
|---|---|---|---|
| `Contrato Locacao Estacionamento - RDP n° 262.pdf` | **8 de 8** | `ok` 31/08 15:43 | — |
| `Contrato Locacao - RDP.pdf` | **18 de 18** | `ok` 26/08 02:06 | — |
| `Aditivo - RDP.pdf` | **5 de 5** | `ok` 26/08 02:05 | — |

Os **dois** contratos estão `extracao_status = ok`, com **8 campos cada**, extraídos em 31/08
e com `status = conferido`. **`ocr_erro` e `extracao_erro` nulos nos dois.** ⭐ **A fila está
vazia: não existe documento esperando nem contrato travado.**

#### ⚠️ O erro meu — quase levantei alarme falso com o instrumento contra o qual o §7 avisa

- Medi o md5 das 15 funções com **receita minha** — separador `''` e `order by p.oid::text` —
  e deu **`b14f56b7…`**, diferente do `992c8ce9…` do §7. **Por dois minutos isso pareceu
  regressão.**
- 🔴 **A receita do §7 é `E'\n'` e `order by p.proname`.** Com a receita certa, bate exato.
  **Impressão digital só é arame de tropeço quando a consulta é a mesma; com consulta
  diferente ela é gerador de alarme falso.**
- ⚠️ **É a mesma família do erro de ontem às 19:55** — comparar contra um número que não é o
  número daquela medição. Ontem foi md5 velho sobre mudança intencional; hoje foi md5 novo
  com receita errada. ⭐ **Vale acrescentar ao §7:** *copie a consulta, não só o número*.

#### 🔴 O que este diagnóstico NÃO prova

- **Que o leitor funciona de ponta a ponta.** Com a fila vazia, worker saudável e worker
  morto produzem exatamente o mesmo silêncio no log. **A ausência de erro não é prova de
  vida.**
- ⏳ **O `fly deploy` do worker continua pendente** desde ontem — é o mesmo item aberto nos
  logs das 19:55 e das 20:15. **Enquanto não sobe, a corrente L69→L74 não está no ar**, e o
  teste de verdade — cadastrar o IPTU de Taipas e ver o campo sair do outro lado — não pode
  ser feito.
- ⚠️ **`worker_banco` não tem privilégio nenhum de tabela**, e isso é **de propósito**:
  nenhuma migration jamais deu tabela a ele; ele fala **só** por função `SECURITY DEFINER`.
  🔴 **Então as duas linhas `permission denied for table legal_contratos` das 15:56:38 não
  podem ser o worker fazendo o trabalho normal dele** — ou foi consulta direta de alguém
  usando o papel, ou existe um caminho no código que fura as funções. ⏳ **Não resolvido.**

#### Achado separado, que não estava no e-mail

- 🔴 **`care_process_coverage_by_unit`, negada em 03/09 17:29:12 UTC.** É do módulo Care, não
  do Legal, e **não aparece no alarme do Lovable**. Uma ocorrência só, sem repetição.
  ⏳ **Não investigada.**

#### Pendências

- ⏳ **`fly deploy` do worker** — é dele, e é o que destrava tudo.
- ⏳ **Cadastrar o IPTU de Taipas**, o teste de ponta a ponta.
- ⏳ **Publicar o `63ff961b`** e **fundir a branch `claude/claude-md`** (`9ce4b510`).
- ⏳ **`care_process_coverage_by_unit`** — entender a negativa de ontem.
- ⏳ **As duas negativas em `legal_contratos`** — de onde saiu a consulta direta.
- ⏳ **`care_mark_invite_sent`** — a guarda que a auditoria de ontem pediu.
