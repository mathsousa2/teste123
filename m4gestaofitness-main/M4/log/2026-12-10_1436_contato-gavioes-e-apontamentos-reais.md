---
data: 2026-12-10 14:36 UTC
titulo: Itens 1 e 2 da ordem de construção no preview — contato da Gaviões separado (0202) e Apontamentos de verdade (0203) com 3 abertos de Rio das Pedras
estado: NÃO no main — ramo configuracoes-nova (62c8cd51, 2d1a4c5a); preview avançado (98359a2c); 0202 e 0203 APLICADAS no banco
resumo: 0202 sede/matriz/contato da marca; 0203 m4_apontamentos (RLS sem policy) + decidir pela direção + aviso no sino; aba fixa Contas (2) e Acordo (3); Correções dentro; suíte 2.536
area: finance
tipo: registro
---

- **Item 1 — contato da Gaviões (0202, aplicada)**: «Contato» virou três partes em Marcas: **sede da franqueadora** (endereço), **empresa matriz** (razão social + CNPJ) e **contato** (nome, e-mail, telefone — vazios, sem fonte). Sede e matriz preenchidas pela COF (pág. 58). A coluna antiga `contato` fica só de leitura («Anotação antiga, guardada»), nada apagado. Conferido no preview em Configurações › Unidades › Marcas › Gaviões.
- **Item 2 — Apontamentos (0203, aplicada)**: tabela `m4_apontamentos` (uma para todos os módulos; `modulos text[]`, `fontes jsonb`, `correcao jsonb`, estado aberto|corrigido|nao_corrigido, motivo, vale_ate, antes/depois). RLS ligado **sem policy** — só o servidor lê, depois de conferir admin/diretor.
  - `m4_apontamento_decidir(_uid,_id,_saida,_motivo,_vale_ate)`: confere admin/diretor no corpo; «não corrigir» exige motivo ≥ 12; «corrigir» grava **linha nova** em `m4_unidade_contratos` (o anterior fica) ou atualiza o endereço guardando o «antes». ACL medida: só `postgres` e `service_role`.
  - Gatilho `m4_apontamento_avisar`: aviso para cada diretor aprovado no sino do módulo (medido: 2 em `finance_notifications`, 3 em `legal_notificacoes`).
  - **3 apontamentos reais de Rio das Pedras**: royalties (COF 8% dia 10 × padrão 5%), fundo (COF 1% dia 10 × R$ 2.000 fixo) — Acordo e Contas; endereço (COF Aricanduva/03453-100 × ficha Parque Maria Luiza/03453-000) — só Acordo. «Feito» = «sem dado para conferir» (extrato/EVO não ligados).
- **Tela**: aba fixa **Apontamentos** no Contas (no lugar de «Correções», porta da direção) e no Acordo (barra nova «Contratos | Apontamentos», vinda do `registry.ts` campo `abas`). Abertos | Histórico; Histórico junta as decisões novas e as **8 correções antigas** de `legal_correcoes`. Número na aba só quando > 0 (null não desenha). `/contas/correcoes` redireciona. Pedidos do Acordo (`PedidosDeCorrecao`) aparecem no topo da aba no Contas; «Devolver» virou **«Não corrigir»** (mesma RPC, motivo obrigatório).
- **Medido no preview**: Acordo «Apontamentos 3», Histórico 8; Contas «Apontamentos 2»; sino com os dois avisos novos. **Nenhuma decisão foi clicada** — corrigir ou não é dele.
- **Suíte**: 2.533 → **2.536** (+3 de `apontamentos.test.ts`); tsc limpo; build ok.
- ⚠️ **Erro meu**: depois de gerar o `routeTree` sem os andaimes, devolvi os `tela-teste-*` com o `dev` (:5193) ainda rodando — ele regenerou o arquivo com 26 linhas de tela-teste e eu fiz `git add` disso. Peguei antes do commit (`grep -c` = 26), parei o dev e gerei de novo (staged = 0). Lição: parar o dev antes de mexer nos andaimes.
- ⚠️ No localhost a tela de Unidades não abre (sem `SUPABASE_SERVICE_ROLE_KEY` local) — conferência só pelo preview; não mexi na chave.
- **Pendente**: «quem decide» A (por par) × B (direção do Contas) — hoje admin/diretor decide tudo; regra fica para ele. Reversibilidade: tudo aditivo; decisão «corrigir» deixa o anterior no histórico; nada publicado no main.
