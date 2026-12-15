---
data: 2026-12-13
titulo: Abrir/encerrar academia é em Configurações › Unidades — erro do assistente corrigido
estado: preview; nada no main
resumo: pus «Encerrar» em Contas › Unidades (lugar antigo); o Gustavo apontou «não é aí»; «Nova academia» foi para Configurações › Unidades e o Contas redireciona
area: telas, unidades
tipo: correcao, erro do assistente, decisao
---

- **Erro do assistente:** o commit 9bcdf27f trocou «Excluir» por «Encerrar» em Contas › Unidades. A decisão de 09/12 (memória «Painéis por unidade») põe a unidade em Configurações › Unidades. O Gustavo: «lançamento de unidade no contas? … não é aí».
- **Causa:** segui a tela que a varredura achou e não busquei antes onde ele tinha decidido que o cadastro mora (`feedback-conferir-combinado-apos-resumo`).
- **Correção** (21dbcac7, d49b1201):
  - `NovaAcademia` em `UnidadesM4.tsx` por marca, via `adminCreateUnit` → `m4_criar_unidade`;
  - encerrar e reabrir = campo Situação da ficha, que já existia;
  - `/contas/unidades` e `/unidades` redirecionam para `/configuracoes?item=unidades`;
  - item «Unidades» saiu do menu do Contas;
  - `adminEncerrarUnit` foi removido.
- Medido:
  - preview: o endereço antigo cai em Configurações › Unidades; o formulário abre legível e Cancelar fecha; nenhuma academia foi criada;
  - banco: todas as unidades continuam «ativa»;
  - suíte 2.617.
- Decisão D-28 na pasta «M4 · Estrutura da plataforma». Reversível pelo git.
- Sobras: `listUnitsAdmin`, `adminUpdateUnit` e `listClientesUnidade` ficaram sem uso; tirar na limpeza.
