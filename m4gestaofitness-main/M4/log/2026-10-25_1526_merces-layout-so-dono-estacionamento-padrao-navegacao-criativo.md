---
data: 2026-10-25 15:26 UTC
titulo: Mercês — layout só o Gustavo edita, estacionamento só «Padrão», navegação Padrão + Criativo (0085 escrita, não aplicada)
estado: NÃO no main — ramo projetos-merces-dono-padrao-criativo (27ff88a0), no preview c69aefe8; 0085 não aplicada
resumo: Mercês com 1 versão de estacionamento (Padrão 58 vagas), 2 modos de navegação (Padrão = OrbitControls de antes de 24/10, Criativo) e editor de layout só para o dono; 0085 tranca proj_layouts (0 linhas) mas foi barrada no apply
area: metodo
tipo: registro
---

#### Pedidos do Gustavo (25/10)
- **«só eu posso editar os layouts nos projeto arrume isso»** — até aqui qualquer um editava: o convidado
  no navegador (localStorage) e qualquer logado gravava rascunhos em `proj_layouts` (policies da 0072).
- **«deixe apenas a versao padrao, pode excluir as outras»** (print do seletor Estacionamento: Padrão 58,
  Padrão + mezanino retângulo 58, Atual 58, Ampliado 69, Atual recuado 58, Ampliado recuado 69 + 11).
- **«aqui pode deixar apenas o criativo»** (print da barra Livre/Órbita/Mapa/Criativo/Voo), corrigido
  logo depois para **«criativo/versao padrao que ja tinha antes de desenharmos essa»** — ficam o
  Criativo e a navegação de antes de 24/10.

#### O que mudou (commit 27ff88a0)
- ⭐ **Layout só do dono** — `useEditorLayout` (`src/components/projetos/layout/EditorLayout.tsx`): o botão
  «Editar layout», o bloco de edição e salvar/propor/aprovar/excluir aparecem só com `dono`
  (`ehDonoProjetos()`, e-mail `DONO_PROJETOS`). Quem não é dono vê o layout de teste (`lerLocal` ignora o
  localStorage) e pode abrir layouts salvos para ver. Ao `dono` chegar (sessão chega depois da cena) relê
  o layout do navegador; se cair, sai da edição. A cena (`merces/subsolo/cena.ts`) já só deixa
  arrastar, abrir menu e usar a mira do Criativo com `editando` — por isso a trava no hook cobre tudo.
- **Banco: `drizzle/migrations/0085_proj_layouts_so_dono.sql`** (+ `meta/0085_snapshot.json` + journal
  idx 85): insert/update/delete de `proj_layouts` só com `lower(auth.jwt()->>'email')` = e-mail do
  Gustavo; select segue para qualquer logado. Tabela medida com **0 linhas** antes (nada a perder).
  ⚠️ **NÃO APLICADA**: o `apply_migration` foi barrado pelo classificador do modo automático
  («Production Deploy»). Até aplicar, a trava é só de tela.
- **Estacionamento** — `VERSOES` (`src/lib/projetos/mercesSubsolo.ts`) só com `ampliado-d600-l` «Padrão»;
  o seletor saiu da tela 3D (`MercesSubsoloTela.tsx`) e do croqui (`MercesCroqui.tsx`, PDF sempre
  «Mercês - croqui.pdf»); `?v=` antigo abre a Padrão. ⏳ O código das outras plantas em `montar()`
  ficou (os testes montam `atual-frente` etc.); só saiu do site.
- **Navegação** — `src/lib/projetos/navegacao3d.ts` reescrito com `ModoNavegacao = "padrao" | "criativo"`:
  «Padrão» é o OrbitControls puro de antes do 8cb60d0b (só `maxPolarAngle` e amortecimento 0,07, sem
  zoom no cursor, sem pivô sob o cursor, sem duplo clique); Criativo igual. Livre/Órbita/Mapa/Voo
  apagados (−283 linhas). Chave do localStorage passou a `m4:projetos:navegacao:3`, padrão «padrao».
- Teste `layoutMaquinas.test.ts` atualizado (a lista agora só tem a Padrão). tsc limpo, **140/140** testes
  de `src/lib/projetos`, porteira 0 bloqueios.

#### Dúvida respondida
- **«no croqui, não deveria ter uma folha apenas do mezanino com as dimensões dele?»** — já existe: folha
  **4 de 7**, «Mezanino · +…», com cotas (30,00, profundidade, braço, dente 5,00) e a tabela `cm`.

#### ⚠️ Erro meu
- Rodei `prettier --write` nos arquivos mexidos: o repo não segue o prettier e o diff virou +2.225/−1.488.
  Desfiz (`git checkout`) e reapliquei só as mudanças por script. Lição: neste repo, nunca prettier em
  arquivo inteiro.

#### Reversibilidade
- **Porta, não alçapão.** Tela e navegação voltam com um `git revert`; as plantas das outras versões
  seguem em `montar()` (voltar ao seletor = devolver as linhas de `VERSOES`). A 0085 só troca policies
  numa tabela vazia: desfazer é recriar as três da 0072.

#### Pendências
- ⚠️ Aplicar a 0085 no banco (pedir a ele ou liberar `apply_migration`), e conferir `pg_policies`.
- Publicar no `main` só com «pode publicar». Não conferido logado (sessão dele) no preview.
