---
data: 2026-11-11 23:19 UTC
titulo: Área M4 inteira na identidade nova — hub, ferramentas (Pátio, BTS), configurações, perfil, projetos, ícones e aparência clara/escura
estado: NÃO no main — ramo landing-marca (a86d745b); no preview junto com projetos-jabaquara-rev00
resumo: Trilho único, tema .m4-tema por tokens (claro creme / escuro grafite em blocos), Aparência em Configurações, ícones M4 e Projetos novos, /projetos (lista) e Projetos em Ferramentas; hub sem a seção Ferramentas.
area: infra
tipo: registro
---

#### O que o Gustavo pediu (11/11, em sequência)
- «faltou as outras telas do hub» (Ferramentas, Configurações, Meu perfil); ícones das ferramentas «vermelhos … têm que ser adaptados para identidade nova» (o vermelho do Finance fica).
- «deixe uma opção também no hub nas configurações de darkmode/modo claro».
- «pode aplicar nesses também» (Pátio e BTS); «crie um ícone para /projetos/ do m4 e aplique a idv aqui também»; «não esquece de mudar a logo do topo ali, ícone» (favicon).
- Escuro: 1ª versão marinho → «ficou muito azul junto»; 2ª grafite → «deixou tudo da mesma cor de novo, com diferença nos tons»; 3ª: blocos de cor do material (topo marinho, corpo grafite, módulos grafite claro, ferramentas/projetos marinho, destaques verde).
- «cadê o ícone de /projetos/ em Ferramentas»; «tire ferramentas de onde está no /hub/ e deixe apenas em /ferramentas/».

#### Como foi feito
- ⭐ **Tema por tokens, não por componente** — `.m4-tema` (`src/components/marca/area.css`) sobrescreve `--background/--card/--primary/...` SÓ dentro do wrapper (caminho da `design-m4` para tratamento alternativo); `styles.css` e `registry.ts` (exceto `DEFAULT_THEME_COLOR`) intocados. Tabelas, chips, campos e botões de `src/components/ui/` recolorem sozinhos. Fontes: `@theme inline` crava Montserrat nas utilidades, então `.m4-tema .font-display, h1–h4` trocam para Sora.
- **Trilho único** — `TrilhoM4` + `TopoCelularM4` (`src/components/marca/TrilhoM4.tsx`) substituem o rail copiado em hub, configurações, conta e nas 6 telas de projeto (literais `#141b17`, `#0a0a0a`, `MAIL_M4.headerBg`, acento off-white local). No celular, topo com hub/perfil/sair (antes não existia).
- **Aparência** — Configurações → Aparência: Claro / Escuro / Automático; guardada no aparelho (`localStorage m4_aparencia`), atributo `data-m4-aparencia` no `<html>`. ⚠️ Não acompanha a pessoa entre aparelhos — isso pede coluna no banco (decisão dele).
- **Ferramentas** — `ToolHeader` novo (topo marinho, símbolo, abas da BTS como filhos); paleta `C` da BTS aponta para tokens (texto `#fff` sobre o acento → `--primary-foreground`); `text-amber-500` do Pátio → `--warning`. ⚠️ O PDF da proposta BTS (`BtsPropostaPrint`) NÃO mudou.
- **Projetos** — 6 telas (Mercês, Mercês subsolo, Santana, Jabaquara, Vila Prudente, Petrópolis) com o casco novo; Sheet do celular leva o tema; modelo 3D intocado. `/projetos` nova (lista em `src/lib/projetos/lista.ts`, 19 páginas em 5 terrenos; só logado). Ferramentas ganha «Projetos» (`TOOLS.projetos`, `iconeImagem`).
- **Ícones** — `/icons/m4.svg` + `m4-180/192/512` + `m4-maskable-512` (símbolo sobre marinho) — ⚠️ o `m4-192` é também o logo do e-mail M4 (`registry.ts` `logoUrl`); `/icons/projetos.svg` + `-180/192/512` (símbolo sobre verde com grade); `FaviconSwitcher` ganha tabela `AREAS` (prefixo → ícone). `theme-color`/manifest: `#0a0a0a` → `#0F2E3D`.

#### Medições
- Contraste (WCAG) de todos os tokens claro e escuro está em comentário no `area.css` (menor texto: 5,77; borda de campo: 3,40 claro, 3,64 escuro).
- `tsc` = 0; vitest `lib/tools lib/projetos lib/modules` = 17 arquivos / 213 testes passando; eslint dos arquivos novos = 0, e os arquivos antigos ficaram com MENOS erros de prettier que no main (configurações 81 vs 82, conta 17 vs 21, hub 4 vs 13); build na pasta limpa (`git archive a86d745b`) = sucesso; `routeTree.gen.ts` commitado com a rota `/projetos/` e 0 `tela-teste`.
- Tela conferida por captura CDP em rotas descartáveis `tela-teste-*` com dados falsos no cache (sem login); Mercês aberto como convidado (WebGL indisponível no headless — o 3D não foi visto).

#### ⚠️ Erros meus
- `prettier --write src/lib/tools` reformatou 9 arquivos fora do escopo (cálculo e testes da BTS/Pátio); desfeito com `git checkout` antes do commit, diff final só em `registry.ts` e `toolIcons.tsx`.
- Restaurei o `routeTree.gen.ts` do commit depois de criar `/projetos` e ele ficou sem a rota nova; regenerado e conferido (8 ocorrências de `ProjetosIndex`, 0 `tela-teste`).
- O capturador simulava celular abaixo de 600 px e esticou os PNGs dos ícones na 1ª tentativa; refeitos em HTML de tamanho fixo e conferidos (180/192/512).
- Escuro em duas tentativas antes do certo (marinho total; grafite em tons).

#### Pendências
- Publicar no `main` só com «pode publicar».
- `/conta` não foi capturada (ela usa `Route.useSearch` e não roda em rota de teste) — conferir logado.
- Atualizar a `design-m4` se a identidade nova virar a oficial do app (ela ainda descreve a Gaviões).
