---
data: 2026-10-06 19:49 UTC
titulo: Mercês — endereços trocados: farmácia em /projetos/mercespharma, só academia em /projetos/merces; /merces2 sai
estado: NÃO no main — ramo projetos-merces (e257f4c7), aguardando PR
resumo: pedido do Gustavo — a versão com farmácia vira /projetos/mercespharma («Mercês Pharma»), a só academia vira /projetos/merces («Mercês»); /projetos/merces2 deixa de existir (404 medido no dev)
area: projetos
tipo: registro
---

- **Pedido do Gustavo (06/10)**: «quero o projeto da farmácia como mercespharma e apenas academia como merces».
- **Feito**: `src/routes/projetos.merces.tsx` → `projetos.mercespharma.tsx` (título «Mercês Pharma - 3D», `versao="farmacia"`); `projetos.merces2.tsx` → `projetos.merces.tsx` (título «Mercês - 3D», `versao="academia"`). Na tela, o cabeçalho diz «Mercês Pharma» / «Mercês». Lib, cena e números não mudaram.
- **Medido no dev**: /projetos/merces → «MERCÊS», 62 vagas; /projetos/mercespharma → «MERCÊS PHARMA», farmácia 200 m²; /projetos/merces2 → 404. Suíte 111 arquivos, 1.623 testes; `tsc` limpo; `tela-teste` no routeTree = 0.
- ⚠️ **Registros anteriores de hoje** citam /projetos/merces como a versão com farmácia e /projetos/merces2 como a só academia — valiam até este commit.
- **Reversibilidade**: porta — só renomeação de rotas no ramo, nada publicado.
