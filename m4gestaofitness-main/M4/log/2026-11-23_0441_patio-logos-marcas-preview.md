---
data: 2026-11-23
titulo: Pátio com logos das marcas (tela, PDF, PNG, filtros) — no PREVIEW; mockup do Care
estado: no preview (ramo patio-logos-marcas 206f0edb; preview d74c0c53); NÃO está no main
resumo: 12 marcas com logo oficial (Cybex do cybexintl.com antigo); versões que faltavam geradas só trocando a cor; tamanho por área em espaço fixo 120×28; Exportar escolhe logo original / tudo em marinho / só texto; Care só em mockup
area: ferramentas/patio
tipo: build
---

- **Pedido (23/11):** logos das marcas no catálogo do Pátio; padronizar tamanho; gerar as versões que faltavam; opção na exportação «logo original / tudo em marinho / só texto»; mockup de como seria no Care.
- **Conferência dos arquivos:** https://claude.ai/artifact/HJUN4AUzN4KD2D7LSUgY3r — fonte de cada logo. Cybex: a Life Fitness comprou e descontinuou; o site atual não tem o arquivo; veio do cybexintl.com pelo web.archive.org. Nenhum fabricante publica logo de LINHA → linha segue em texto.
- **Gerados (7):** Buckler, Cimerian, EvoGear horizontal, Le Forzz, Matrix, Total Health (escuros) e Movement (branco) — troca só das partes neutras para #1A1A1A/branco; vermelho da Matrix/Total Health mantido. Marcados `gerado: true` em `src/lib/marcas/logos.ts`.
- **Código (206f0edb):** `public/marcas/` (23 arquivos, 316 KB); `src/lib/marcas/logos.ts` (registro + `tamanhoLogo` por área); `modoLogo.ts` (preferência por pessoa, localStorage); `LogoMarca.tsx`; título do grupo em `PatioVer` (tela), `PatioPrint` (PDF) e `patioExport` (PNG, silhueta por `source-in`); chips de marca em Filtros e Exportar. Technogym fica no original no modo marinho (selo viraria bloco). Marca sem logo = texto como antes.
- **Medido na pasta limpa (git archive 206f0edb + bun install --frozen-lockfile):** `vite build` ok; vitest 139 arquivos / 2071 testes (+1 arquivo, +6 testes: `src/lib/marcas/__tests__/logos.test.ts`). `tsc --noEmit` limpo. No worktree o build falha por `@fontsource-variable/sora` ausente no node_modules emprestado do clone — não é do commit.
- **NÃO medido:** a tela do preview — o Chrome da sessão caiu no login da Vercel e o conector da Vercel deu 403/404 para o projeto. Conferência visual pendente com o Gustavo.
- **Care:** só mockup — https://claude.ai/artifact/898rTJCpQFWSQcpEswyYoa (cadastro por marca com envio/geração de versão, ajuste fino e régua; lista com logos; página do QR). Proposta: tabela de logos por NOME da marca (care_brands é por setor, a mesma marca repete), arquivos em bucket público, carga inicial com os 23 arquivos; Pátio passa a ler da tabela.
- **Reversibilidade:** total — nada no banco; o código sai por revert do ramo; preview volta avançando de novo.
