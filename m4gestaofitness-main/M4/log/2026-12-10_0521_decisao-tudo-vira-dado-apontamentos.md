---
data: 2026-12-10 05:21 UTC
titulo: Decisão — tudo da unidade vira dado no banco; Contrato × Acordado × Feito gera apontamento quando UMA fonte não bate; apontamento fica no módulo que decide + sininho, nunca na tela de entrada
estado: DECISÃO, nada implementado (mockup só local, andaime fora do git)
resumo: princípio de cruzamento entre módulos; exemplo real RDP (royalties 8%×5%, fundo 1%×R$2.000, endereço CEP); tabela única proposta; PDF em ~/Downloads
area: produto
tipo: decisao
---

- **Princípio** (Gustavo): contratos digitalizados alimentam o banco da unidade; parametrizar com o banco e sincronizar com financeiro/DRE e extrato/API do banco para ver «o que está realmente sendo feito» — «Contrato x Acordado x Sendo feito x qualquer outra variável possível -> apontamento».
- ⭐ **Regra de disparo** (Gustavo): «nao precisa as 3 nao bater pra gerar apontamento acho que se alguma nao bater ja é o suficiente». ⚠️ Erro meu: eu tinha escrito «quando as três não batem».
- **Falta de fonte ≠ divergência**: «sem dado para conferir», separado do «não bate».
- **Onde guardar**: PROPOSTO uma tabela única de apontamentos para todos os módulos (unidade, assunto, fontes com valor, módulo que decide, estado aberto/justificado/resolvido). Ele não se opôs; aprovação expressa ainda não houve.
- **Onde aparece** (Gustavo: «voce acha que tem que ficar na tela da m4 esse apontamento?» → concordou com a proposta e «ok refaz o mockup assim»): **NÃO na tela de entrada** (é de entrada e vista por toda a equipe — royalties não podem vazar para quem não tem Contas); **dentro do módulo que decide** (royalties/fundo no Contas, endereço no Acordo); o outro módulo mostra só aviso com link; **sininho** só para quem decide; visão da unidade inteira ⏳ junto com o consolidado do Acordo, só Dono/Master.
- **Mockup**: 1ª rodada no painel da unidade (A faixa / B selo / C página) — descartada pela decisão acima. 2ª rodada dentro do casco real: `src/routes/_authenticated/contas/tela-teste-apontamentos.tsx`, `src/routes/_authenticated/acordo/tela-teste-apontamentos.tsx`, `src/components/tela-teste-apontamentos-comum.tsx`. ⚠️ O `.gitignore` só cobre `src/routes/tela-teste-*.tsx` (raiz): acrescentei `src/routes/**/tela-teste-*.tsx` e `src/components/tela-teste-*.tsx` em `.git/info/exclude` (local, não versionado). ⚠️ Não conferi na tela: as rotas pedem login no localhost e eu não faço login.
- **Intuitos de cruzamento** (mapa, nada construído): Acordo×Contas (royalties, fundo, aluguel, IPTU, multas × DRE/extrato); Contas×EVO (bruto como base dos %); Acordo×Unidades (endereço, partes, horário); Acordo×Agregadores; Acordo×Equipe; Acordo×Zelo; Acordo×Licenças; Insumo×Acordo/Contas quando existir.
- **Documento**: `~/Downloads/M4 — Tudo da unidade vira dado (cruzamento e apontamentos).pdf` (4 páginas, identidade M4).
- **Reversibilidade**: total — nada no banco nem no main.
