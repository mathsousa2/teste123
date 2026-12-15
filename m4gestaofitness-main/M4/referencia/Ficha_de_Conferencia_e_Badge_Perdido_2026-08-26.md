---
tipo: referencia
area: legal
---

# Ficha de conferência revisada, e um badge que sumiu sem ninguém ver

26/08/2026 · `ed30025` ("Adicionou página de conferência") + `aea2dea` ("Corrigiu pendência na
Conciliação") · **liberado para publicar**

## 1. O que a ficha faz agora

Rota `/legal/contratos/$contratoId`, só admin. Conferido no Chrome, no preview:

- Cabeçalho: `ACADEMIA · Rio das Pedras · 2 documentos · 23 páginas`, a linha
  *"extraído em 26/08/2026, 11:28 por claude-opus-5"* e o andamento **0 de 8 conferidos**.
- Botão de lote com a conta certa: **Confirmar 7 campos de confiança alta** — o oitavo é o
  `dia_vencimento`, que veio `media` e por isso exige olhar.
- Cada campo mostra valor, confiança, **o trecho literal do documento** em serifa itálica, a
  procedência (`Contrato · página 2 · ver no PDF ›`) e a nota do leitor **na tela**, não em
  tooltip.
- `ver no PDF ›` **funciona**: abre o `Contrato Locacao - RDP.pdf` direto na **página 2 de 18**,
  usando a URL assinada de 60 segundos com `#page=N` — a porta que a fatia 1 deixou aberta de
  propósito.

Na página 2, a olho nu, aparecem os dois imóveis: a matrícula **204.507** do apartamento dado
em caução e, logo abaixo, a **209.852** do imóvel locado. É exatamente a confusão que o leitor
apontou sozinho na nota. A citação não é decoração — ela leva a pessoa ao lugar onde a
conferência acontece.

## 2. As quatro armadilhas do pedido passaram

Verificadas linha a linha no diff de `ed30025`:

| armadilha | resultado |
|---|---|
| `window.open("", "_blank")` **antes** do `await`, sem `noopener`, `opener = null` depois | correto |
| `conferirCampo` grava `valor_confirmado` e **nunca** `valor_texto` | correto |
| lote com `&&` de verdade, incluindo a checagem de `nao_encontrado` | correto |
| contar pendentes **depois** da escrita, relendo o banco | correto |

Escopo respeitado: sete arquivos, e o único fora das pastas do Legal é o `routeTree.gen.ts`,
gerado pelo plugin do router. Nenhum hex cravado, nenhuma classe de cor inventada.

## 3. Três defeitos encontrados — e corrigidos em `aea2dea`

**D1 — o valor digitado à mão desaparecia depois de gravado.** O bloco do valor renderizava sob
`if (citado)`, e um campo `nao_encontrado` nunca vira `citado` — digitar não cria trecho. Assim
que a pessoa gravava, o input sumia e o valor não aparecia em lugar nenhum. Era o caminho
inteiro do Item 3 do pedido, e passou porque os oito campos da ACADEMIA vieram todos com
citação: o ramo nunca rodou. Agora: `{(citado || conferido) && …}`.

**D2 — `acertarStatusDaCadeia` promovia qualquer estado a `conferido`.** Faltava o filtro de
origem que o ramo inverso tinha. Uma cadeia `arquivado` se desarquivava sozinha; uma cadeia
`lendo` ficava verde no meio da leitura. Agora exige `atual === "lido"`, com quatro testes
novos cobrindo `lido → conferido`, `conferido → lido`, `arquivado` e `lendo`.

**D3 — a faixa verde dizia "Confere com o cadastro".** Esse texto nasceu quando `conferido` era
inalcançável. A ficha o tornou alcançável — e a frase afirmava justamente o que a build, por
decisão explícita, não faz. Agora: **"Conferido campo a campo — ainda não comparado com este
cadastro"**.

Também entraram: a linha do motivo some depois de conferido; reconfirmar sem valor não apaga
uma correção humana; e confirmar um campo não trava mais os outros sete.

## 4. As quatro ocorrências de segurança — nenhuma é do Legal

Todas `Warning`, todas anteriores a este trabalho:

1. `care_maintenance_rules_read` — dá SELECT a qualquer usuário com **alguma** linha em
   `care_user_roles`, sem escopo de unidade.
2. `care_units_read` — qualquer usuário aprovado lê **todas** as unidades (nome, código,
   janelas de treino), não só as que acessa.
3. `cn_insert` em `care_notifications` — checa que ambos são "membros", mas não impede um
   membro de criar notificação em nome de outro.
4. Lint `0028` do Supabase — **35** funções `SECURITY DEFINER` executáveis **sem login**
   (84 por usuário logado).

Medido no banco: das **9** funções `legal_*`, **zero** estão expostas a `anon` ou
`authenticated` — todas foram revogadas e concedidas só ao `worker_banco`. As quatro tabelas
`legal_*` têm RLS ligada com política.

**Não clicar em "Tentar corrigir tudo".** Isso soltaria o agente do Lovable em cima de RLS do
M4 Care sem pedido nenhum — o módulo em produção com gente usando. Tratar em separado, item a
item.

## 5. O achado sério: a aba Conciliação tinha perdido o número de pendentes

Fora do Legal, e mais grave que qualquer coisa da ficha.

O commit **`cdb619a2`** ("Corrigiu seletor de banco e UI", 25/08) removeu, de carona com uma
mudança sem relação, três blocos de `src/components/app/AppShell.tsx`: o import de
`getBancoPendentesContagem`, o `useQuery` da contagem e o `<span>` do badge. O comentário foi
reescrito de *"com o número de lançamentos pendentes"* para *"sem etiqueta"* — foi edição
consciente, não acidente de merge, mas a mensagem do commit não menciona.

A limpeza ficou pela metade: a server function continuou viva, a RPC
`banco_pendentes_contagem` saudável, e `conciliacao.tsx` ainda invalidando
`["banco-pendentes-contagem"]` em três pontos — para ninguém.

Pendentes hoje:

| conta | pendentes |
|---|---|
| Rio das Pedras | 5.338 |
| Aricanduva | 3.431 |
| Taipas | 2.304 |
| **total** | **11.073** |

Restaurado em `aea2dea`, agora com `bg-warning/15 text-warning` (em vez dos literais
`amber-500`/`amber-600`) e `aria-label` dizendo o que o número significa. Conferido na tela:
**CONCILIAÇÃO `3431`**.

### Uma decisão que ficou aberta

O badge mostrou **3.431** com o seletor em **"Todas as unidades"** — porque a função resolve
"a primeira conta ativa" quando não há unidade específica. O admin olhando a rede inteira vê o
número de **uma** unidade, não os 11.073. Era assim antes de sumir e foi restaurado como
estava. Decidir se, em `ALL`, o badge soma as contas.

## 6. Lição

O scanner do Lovable achou o sumiço do badge; a nossa revisão de diff, não. Ela olha o que
**entra** na build, e uma remoção de carona num commit sobre outro assunto passa por baixo.
Vale, de vez em quando, a pergunta ao contrário: *o que estava na tela e não está mais?*

