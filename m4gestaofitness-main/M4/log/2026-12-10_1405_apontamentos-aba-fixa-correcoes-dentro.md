---
data: 2026-12-10 14:05 UTC
titulo: Apontamentos — aba fixa no Acordo e no Contas, Correções entra dentro, saídas «Corrigir o cadastro» e «Não corrigir» (com motivo e validade), histórico
estado: DECISÃO, nada implementado (mockup local; corrige o registro 2026-12-10_0521)
resumo: muda onde o apontamento aparece (agora nos DOIS módulos envolvidos, aba fixa) e junta Correções; fluxo e extras a aprimorar depois
area: produto
tipo: decisao
---

- **Corrige o registro `2026-12-10_0521`**: lá o apontamento ficava «no módulo que decide» com aviso no outro. Gustavo: «nesse caso poderia apontar no acordo e no contas. e acho poderia ser uma aba» → depois «pode deixar o apontamentos fixo. nao precisa aparecer só quando tiver».
- **Aba «Apontamentos» FIXA** no Contas e no Acordo; número só quando há aberto (regra do contador de Correções: `> 0`, consulta que falha não desenha número). O mesmo apontamento aparece nos módulos que envolve; decidir num fecha no outro.
- **Quem decide** (PROPOSTO, sem resposta expressa): depende do PAR — contrato×acordado e contrato×ficha → Acordo; acordado×feito → Contas. ⚠️ Erro meu: o 1º mockup pôs royalties no Contas, mas a dúvida hoje é contrato×acordado (foi para o jurídico da franquia).
- **Correções entra dentro de Apontamentos** (Gustavo: «pode juntar então»). Hoje: Acordo pede (`legal_correcao_pedir`), direção do Contas decide (`has_role diretor`): «Corrigir o cadastro» (grava `legal_correcoes` antes/depois, desfazível) ou «Devolver ao M4 Acordo» (motivo obrigatório). Banco em 10/12: 1 pedido (aplicado) e 8 correções em `legal_correcoes`, todas RDP. 🔴 Nada apagado: as tabelas ficam e entram no histórico.
- **Saídas**: «Corrigir o cadastro» e «Não corrigir» (junta Devolver + Justificar; motivo obrigatório, volta a quem pediu; «vale até» opcional — vencido, reabre).
- **Abertos | Histórico** — histórico com quem, quando, motivo.
- ⏳ «depois vamos aprimorando os apontamentos e seu fluxo/resoluções»: valor em jogo, linha do tempo por assunto, «sem dado para conferir», exportar para o jurídico, tolerância, filtros.
- **Mockup**: `src/routes/_authenticated/{contas,acordo}/tela-teste-apontamentos.tsx` + `src/components/tela-teste-apontamentos-comum.tsx` (fora do git por `.git/info/exclude`). A aba no casco exigiu edição TEMPORÁRIA no `AppShell.tsx`, já desfeita com `git checkout` (rever o mockup = reaplicar).
- **PDF** atualizado: `~/Downloads/M4 — Tudo da unidade vira dado (cruzamento e apontamentos).pdf`.
- **Reversibilidade**: total; nada no banco nem no main.
