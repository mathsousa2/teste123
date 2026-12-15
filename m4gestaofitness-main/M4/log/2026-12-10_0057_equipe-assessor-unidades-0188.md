---
data: 2026-12-10 00:57 UTC
titulo: M4 Equipe abre com Colaboradores; Assessor na proposta 2; Minha função; Unidades e Marcas (0188 aplicada)
estado: NÃO no main — ramo configuracoes-nova, no preview (preview.m4gestaofitness.com.br)
resumo: /equipe com cadastro por permissão de cargo; Assessor proposta 2 em Configurações; Meu perfil › Minha função; Unidades e Marcas com 0188; suíte 172/2513
area: infra
tipo: registro
---

- **M4 Equipe** (`/equipe`): Colaboradores (lista, convites, cadastro em 4 passos) saiu de Configurações — Gustavo: «quem cadastra colaborador é o módulo Equipe». Registro `human` passa a «active». Configurações › Pessoas e acessos ficou com a matriz antiga + atalho para o Equipe.
- **Quem cadastra** (`poderDeEquipe` em `cadastro.functions.ts`): admin ou «editar» em Equipe pelo `m4_pode`, só nas unidades que cobre e só em cargos ABAIXO do seu (`m4_cargos.superior`).
  - ⚠️ **Diverge da tabela «Quem cadastra quem» do protótipo** (`QUEMCAD0`): pela regra atual o diretor financeiro não cadastra contador e o gerente de manutenção não cadastra técnicos. Tabela mandada ao Gustavo para validar; trocar quando ele validar.
- **Assessor (proposta 2)**: ficha marinho + «O que ele faz» com exemplos que abrem + Meus conectores; coluna Administração (só admin) com subpáginas `?sub=` (numeros, integracoes, modelos, atalhos, atividade). Título «Assessor». `getMeusConectores` passou a devolver o número do WhatsApp do assessor. Ícones relogio/tomada/documento-visto copiados de `icm4/desenhados.json`.
- **Minha função** (Meu perfil): `minhaAtuacao` lê o modelo novo (cargo, unidades, nível por frente pelo padrão do cargo). «Meus módulos» ficou, porque os módulos (menos o Equipe) ainda seguem o acesso antigo.
- **0188 `m4_unidades_marcas` APLICADA**:
  - colunas novas em `m4_unidades` (slug, modelo, situação, CNPJ, endereço…);
  - `m4_marcas` (Gaviões 5% + R$ 2.000 marcados «a conferir»);
  - `m4_unidade_contratos`, `m4_unidade_sistemas` (EVO sem data nas 3 da Gaviões), `m4_unidade_contas` e `m4_unidade_agregadores`, todas com RLS só-admin;
  - aditiva, sem apagar nada. Reversível com `drop` das tabelas novas e das colunas, perdendo o que for preenchido.
- **Tela Unidades**: cartões com o que falta, ficha em 8 partes e aba Marcas. Contrato e sistema novos viram histórico; conta sai com `ativa=false`.
- **Mockups entregues**, feitos por agentes:
  - `~/Downloads/M4 - Equipe (mockup interativo).html`
  - `~/Downloads/M4 - Integrações e Backup (mockup).html`
- ⚠️ **Erro de agente:** o do mockup de Integrações deu `pkill` no servidor da porta 8791, que era de outro agente. Avisado; o outro subiu numa porta nova.
- ⚠️ **Painéis por unidade: NÃO feitos.** A lista de troca de unidade ainda aguarda a escolha entre 5 propostas.
- **Medição:** `tsc` 0; vitest 172 arquivos / 2513 testes (antes 171 / 2507; +6 de `unidades.test.ts`); build OK; porteira 0; tela-teste 0. Telas conferidas no preview logado: Assessor, subpágina, Unidades, Franquia e Minha função.
