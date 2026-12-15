---
data: 2026-12-10T19:36:48Z
titulo: Decisão A — valor lido do documento preenche o vazio da ficha do imóvel com «lido, a conferir»; quem confere no Acordo é o advogado
estado: DECISÃO, nada implementado
resumo: Gustavo escolheu A (preenche já, selo amarelo); conferência no Acordo por pessoa com cargo advogado — hoje a função legal_pode_conferir também aceita admin, diretor, gerente geral, diretor financeiro/operações; ninguém tem o cargo advogado
area: legal
tipo: decisao
---

- **Gustavo, 10/12**: «A - No acordo uma pessoa com o cargo advogado confere.» (sobre o mockup `/tela-teste-lido`).
- **Regra A**: valor lido pelo Acordo preenche SÓ campo vazio da ficha do imóvel, com selo «do <documento> · lido, a conferir»; conferido no Acordo → selo «conferido», valor igual; digitado nunca é sobrescrito, divergência vira apontamento.
- **Medido 10/12**: `legal_pode_conferir` (0186) aceita admin global, `legal_user_roles` admin/diretor/gerente_geral/advogado e `m4_pode(acordo, editar)` com cargo diretor, diretor_financeiro, diretor_operacoes ou advogado. `m4_atuacoes`: 1 diretor, **0 advogado**; `legal_user_roles`: 1 admin.
- ⚠️ **Aberto**: «o advogado confere» é a regra exclusiva (tirar diretor/gerente da conferência) ou o papel esperado? Restringir é mudança de permissão — não fazer sem ele dizer. Enquanto ninguém tiver o cargo advogado, restringir deixaria só o admin global conferindo.
- **Implementação** entra no passo 4 da ordem de construção (preenchimento automático a partir de `legal_campos`).
- **Reversibilidade**: decisão de produto; nada no banco nem no código.
