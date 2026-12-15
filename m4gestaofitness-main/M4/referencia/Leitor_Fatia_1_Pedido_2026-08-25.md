---
tipo: referencia
area: legal
---

# Leitor de contratos — Fatia 1: guardar o documento e a fila

*25/08/2026. Parte A é SQL (não gasta crédito de agente). Parte B é o pedido para
colar no Lovable. Parte C é o que fica combinado para a fatia 2, que é minha.*

---

## 0. Duas descobertas que mudaram o desenho antes de escrever uma linha

Fui à documentação da API antes de projetar, e duas coisas derrubaram premissas
que estavam escritas no documento vivo.

**1. A citação não sai do PDF — sai do texto do OCR.** A Citations API ancora em
página quando o PDF tem camada de texto. Os nossos **não têm** — os dez são
imagem pura (D9). A documentação é explícita: PDF que é digitalização e não tem
texto extraível **não é citável**, e citação de imagem ainda não existe.

*Consequência, e ela é boa:* o documento que vai para o modelo é o **texto do
OCR**, mandado como *custom content* com **um bloco por página**. Aí a citação
volta com o índice do bloco — que é exatamente o número da página. A Regra 1
(documento + página + trecho literal) passa a ser garantida **pela API**, não
pela boa vontade do modelo. E o `cited_text` não conta como token de saída.

**2. Citação e `output_config.format` não convivem** — a API devolve 400. O
documento vivo dizia "structured output + citação obrigatória" no pipeline; isso,
literalmente, não roda.

*Consequência:* a ficha sai por **strict tool use** — uma ferramenta
`registrar_campo` com `input_schema` e `strict: true`. A incompatibilidade
declarada é só com `output_config.format`; strict tool use é feature separada.
**A confirmar na primeira chamada real** — se também barrar, o plano B é duas
passadas: extrair com citação, estruturar depois.

Nenhuma das duas muda a fatia 1. Mudam a 3. Ficam registradas aqui porque foi
aqui que apareceram.

---

## PARTE A — SQL

Rodar direto no banco (`query_database`), sem gastar crédito de agente. É tudo
aditivo: nenhuma tabela existente é tocada.

```sql
-- ─── o contrato: a cadeia inteira, uma linha ────────────────────────────
create table if not exists public.legal_contratos (
  id            uuid primary key default gen_random_uuid(),
  unit_id       text not null,
  perfil        text not null default 'locacao',   -- locacao | financiamento | adquirente…
  identificador text,                              -- LOC-2024/RDP-341
  titulo        text,
  status        text not null default 'recebido',  -- recebido|lendo|lido|conferido|arquivado|erro
  extra_id      uuid references public.extras(id) on delete set null,
  ficha         jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  updated_at    timestamptz not null default now()
);

-- ─── cada peça da cadeia: contrato, aditivo, averbação ──────────────────
create table if not exists public.legal_documentos (
  id           uuid primary key default gen_random_uuid(),
  contrato_id  uuid not null references public.legal_contratos(id) on delete cascade,
  papel        text not null default 'principal',  -- principal | aditivo | anexo
  ordem        int  not null default 1,
  nome_arquivo text not null,
  storage_path text not null,
  bytes        bigint,
  sha256       text,
  paginas      int,                                -- o worker preenche
  ocr_status   text not null default 'pendente',   -- pendente|rodando|ok|erro
  ocr_erro     text,
  ocr_inicio   timestamptz,
  ocr_fim      timestamptz,
  created_at   timestamptz not null default now(),
  created_by   uuid default auth.uid()
);
create unique index if not exists legal_documentos_sha_uq
  on public.legal_documentos (contrato_id, sha256) where sha256 is not null;
create index if not exists legal_documentos_fila
  on public.legal_documentos (ocr_status) where ocr_status = 'pendente';

-- ─── o texto do OCR: é ISTO que a citação ancora ────────────────────────
create table if not exists public.legal_paginas (
  id           uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.legal_documentos(id) on delete cascade,
  pagina       int  not null,
  texto        text not null default '',
  caracteres   int  not null default 0,
  created_at   timestamptz not null default now(),
  unique (documento_id, pagina)
);

alter table public.legal_contratos  enable row level security;
alter table public.legal_documentos enable row level security;
alter table public.legal_paginas    enable row level security;

-- ─── D19: admin lê e admin escreve. Por enquanto. ───────────────────────
create policy legal_contratos_admin on public.legal_contratos for all
  using      (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role))
  with check (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role));

create policy legal_documentos_admin on public.legal_documentos for all
  using      (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role))
  with check (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role));

create policy legal_paginas_admin on public.legal_paginas for all
  using      (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role))
  with check (public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role));

-- ─── o balde do arquivo: privado, 100 MB (o maior do acervo tem 90) ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('legal-contratos','legal-contratos', false, 104857600,
        array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy legal_bucket_admin on storage.objects for all
  using      (bucket_id='legal-contratos' and public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role))
  with check (bucket_id='legal-contratos' and public.is_approved(auth.uid()) and public.has_role(auth.uid(),'admin'::app_role));
```

**Três coisas que este desenho decide de propósito:**

- **A fila é uma coluna, não uma tabela.** `ocr_status='pendente'` é a fila; o
  índice parcial é o ponteiro. Nada de infraestrutura nova para ler.
- **`sha256` único por contrato.** O mesmo arquivo enviado duas vezes não entra
  duas vezes — e mandar o mesmo PDF de novo é o erro mais comum que existe.
- **O worker usa a service role e passa por cima da RLS.** Por isso a política
  pode ser tão estreita quanto o D19 pede sem quebrar a leitura.

---

## PARTE B — pedido para colar no Lovable

Copie tudo abaixo da linha, cole como **uma** mensagem, espere fechar, confira o
`bun run build`, teste no preview e só então publique.

---

**Build autocontido — não altere nada além do descrito. Rode `bun run build` e
confirme no final que passou. NÃO crie tabela, NÃO rode migração, NÃO altere RLS:
as tabelas `legal_contratos`, `legal_documentos`, `legal_paginas` e o bucket
`legal-contratos` já existem. Não toque no motor do DRE, na Conciliação Bancária,
no worker do banco nem em nenhuma outra tela além das descritas.**

# Objetivo

Primeira fatia do leitor de contratos do **M4 Legal**. Esta build **só guarda o
documento e o põe na fila**. Não lê nada, não extrai campo, não muda número
nenhum do DRE. Quem lê é um worker externo, que já sabe procurar
`legal_documentos.ocr_status = 'pendente'`.

# Identidade visual do M4 Legal

O módulo Legal tem cor e símbolo próprios, e eles aparecem aqui mesmo estando a
tela dentro do Finance — é como a pessoa sabe de quem é a ferramenta.

- Cor: **`#468ADD`**. Fundo do quadrado do ícone: **`#1A2130`**, borda `#27466F`.
  Os três andam **sempre juntos** — o contraste do símbolo sobre o quadrado é
  4,55:1, apenas 0,05 acima do mínimo AA, então trocar o fundo quebra a
  acessibilidade.
- Símbolo: a **balança** (`Scale`, do `lucide-react`), traço 1.9.
- Onde houver nome, escrever **M4 Legal** — nunca só "Legal".

# Item 1 — o menu da linha do cadastro de locação

Hoje as ações da linha são ícones soltos (`TrendingUp`, `Pencil`, `Trash2`) em
`src/routes/_authenticated/finance/cadastros.tsx`, no bloco `items.map(...)` do
`ExtrasPanel`.

**Só para `kind === "locacao"`**, agrupar essas ações num menu `⋮`
(`MoreVertical`) usando o `DropdownMenu` que já existe em
`src/components/ui/dropdown-menu.tsx` e hoje não é usado nessa tela.

Ordem dos itens, com o primeiro em destaque:

1. **Conciliar com contrato** — com a balança em `#468ADD` dentro de um quadrado
   `#1A2130`, e o selo `M4 Legal` ao lado. Descrição em uma linha:
   *"Anexa o contrato e confronta campo a campo com o que está lançado."*
2. separador
3. **Histórico de reajustes** — abre o `LeaseAdjustmentsModal` de hoje
4. **Editar** — o que o `Pencil` faz hoje
5. **Excluir** — o que o `Trash2` faz hoje, em âmbar

As permissões de hoje continuam valendo (`canEdit && ownedHere`). Para quem **não
é admin**, o item 1 aparece **desabilitado**, com a explicação *"só administrador
pode importar contrato"*. Não esconder: desabilitar e dizer por quê.

# Item 2 — a tela de envio

Clicar em "Conciliar com contrato" abre um painel (mesmo padrão do
`ExtraDialog`: cartão inline, não modal Radix) com cabeçalho
**"Importar contrato · via M4 Legal"** e a balança.

O painel mostra, em cima, de qual cadastro se trata — descrição, unidade,
vigência e valor mensal, como estão hoje na linha —, para a pessoa não errar de
locação.

Depois, uma área de arrastar-e-soltar:

- Aceita **PDF, JPG e PNG**, vários de uma vez, até **100 MB por arquivo**.
- Cada arquivo vira uma linha com: nome, tamanho, e um select de **papel**:
  `Contrato` *(padrão para o primeiro)*, `Aditivo`, `Anexo`.
- Dá para reordenar e remover antes de enviar.
- **Pelo menos um arquivo precisa ter papel `Contrato`** para o botão liberar.

Botão primário: **Enviar para leitura**.

# Item 3 — o que acontece ao enviar

Em ordem, e nesta ordem:

1. Para cada arquivo, calcular o **SHA-256 no navegador**
   (`crypto.subtle.digest('SHA-256', buffer)`, em hex minúsculo).
2. Criar **um** `legal_contratos` com `unit_id` e `extra_id` do cadastro,
   `perfil = 'locacao'`, `status = 'recebido'`.
3. Subir cada arquivo para o bucket `legal-contratos` no caminho
   `{contrato_id}/{ordem}-{nome-do-arquivo}`.
4. Inserir um `legal_documentos` por arquivo, com `papel`, `ordem`,
   `nome_arquivo`, `storage_path`, `bytes`, `sha256` e `ocr_status='pendente'`.
5. Fechar o painel com um aviso: **"2 documentos na fila. A leitura roda em
   segundo plano — leva cerca de 20 segundos por página, e avisamos quando
   terminar. Você pode fechar a tela."**

**Se o upload de qualquer arquivo falhar**, apagar o que já subiu e o
`legal_contratos` criado, e dizer o que falhou. Nada de contrato pela metade.

**Se o `sha256` bater com documento já existente do mesmo contrato**, o insert
viola índice único: mostrar *"Este arquivo já foi enviado"* e seguir com os
outros, sem desfazer nada.

# Item 4 — o estado aparece na linha do cadastro

Na linha da locação, quando existir `legal_contratos` ligado por `extra_id`,
acrescentar ao fim do bloco de subtítulo, discreto como as outras linhas:

| status | o que escrever |
|---|---|
| `recebido` | `contrato na fila de leitura` |
| `lendo` | `lendo o contrato — N de M páginas` |
| `lido` | `contrato lido · conferir` **em `#468ADD`, clicável** (por ora só leva à lista do item 5) |
| `conferido` / `arquivado` | `contrato arquivado no M4 Legal` |
| `erro` | `falha ao ler o contrato` em âmbar, com o `ocr_erro` no title |

Para `lendo`, `N` é `count(legal_paginas)` dos documentos do contrato e `M` é a
soma de `legal_documentos.paginas` (que pode ser `null` enquanto o worker não
contou — nesse caso escrever só `lendo o contrato`).

Sem contrato ligado, **não escrever nada** — nada de "sem contrato" ocupando linha.

# Item 5 — uma lista mínima em `/legal/contratos`

Rota nova, **autenticada e só para admin** (quem não for admin é mandado de volta
para `/finance/cadastros`). Cabeçalho com a balança, o nome **M4 Legal** e o
título **Contratos**.

Uma tabela: identificador (ou o nome do arquivo principal), unidade, cadastro
ligado, nº de documentos, nº de páginas lidas, status, data de envio. Ordenada da
mais recente para a mais antiga. Clicar numa linha ainda não faz nada.

Acima da tabela, quatro números: contratos, documentos, páginas lidas, e
contratos com falha.

**Não** criar item de menu nem aba nova no Finance para essa rota nesta build. O
caminho é o link do item 4.

# O que NÃO entra nesta build

- Ler o documento, extrair campo, mostrar ficha, conciliar, sugerir lançamento.
- Qualquer chamada a modelo de IA.
- Excluir contrato ou documento já enviado.
- Mudar o `ExtraDialog`, o motor do DRE ou a Conciliação Bancária.

# Aceite — testar antes de publicar

1. Linha de locação mostra `⋮`; as ações de hoje continuam todas lá dentro e
   funcionando (histórico de reajustes, editar, excluir).
2. Linha de IPTU e de "Outras fixas" **não** ganha `⋮` — segue como está.
3. Enviar um PDF como `Contrato` e outro como `Aditivo`: cria 1 contrato e 2
   documentos, os dois com `ocr_status='pendente'`, e os arquivos aparecem no
   bucket em `{contrato_id}/…`.
4. Reenviar o mesmo PDF no mesmo contrato: mensagem *"Este arquivo já foi
   enviado"*, sem duplicar linha.
5. A linha do cadastro passa a mostrar `contrato na fila de leitura`.
6. `/legal/contratos` lista o contrato; um usuário não-admin é redirecionado.
7. `bun run build` passa.

---

## PARTE C — o que fica combinado para a fatia 2 (minha)

O worker da Fly ganha um segundo trabalho, na mesma máquina que já está ligada,
pelo mesmo motivo que valeu para o banco: **o que guarda segredo não mora dentro
do projeto que se reescreve sozinho.**

Laço do worker, a cada minuto:

1. `select … from legal_documentos where ocr_status='pendente' order by created_at limit 1`
2. marca `rodando`, baixa do bucket, conta as páginas, grava `paginas`
3. por página: `pdftoppm -r 200 -gray -png -singlefile` → `tesseract -l por --psm 6`
4. insere em `legal_paginas` **página a página** — é o que faz a barra de
   progresso do item 4 andar de verdade
5. `ok` no fim, ou `erro` com a mensagem
6. quando todos os documentos do contrato estiverem `ok`, `legal_contratos.status='lido'`

Precisa no container: `poppler-utils`, `tesseract-ocr` e **`tesseract-ocr-por`**
(o pacote de português **não** vem por padrão — foi a primeira coisa que faltou
tanto aqui quanto na sua máquina).

Medido no acervo real: **104 de 106 páginas** deram texto, média de **2.008
caracteres por página**, cerca de **18 segundos por página**. As duas páginas
vazias são folhas em branco, não falha de OCR.

**A chave do modelo só entra na fatia 3.** Até lá, nada de segredo novo.

