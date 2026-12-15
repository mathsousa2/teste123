---
data: 2026-12-11 03:28 UTC
titulo: Configurações por cargo — admin abre a unidade por Unidades › academia › Inventário; quem tem 1 ou 2 unidades vê o cartão da unidade filtrado pelo padrão de 09/12
estado: DESENHADO, mockup local /tela-teste-unidade (fora do git), nada implementado
resumo: admin = cartão M4 fixo (+Catálogo), Inventário vira parte da ficha em Unidades; não-admin = cartão da unidade com itens pelo m4-padrao-cargo.json; Matheus IV só para quem tem acesso
area: care
tipo: registro
---

- **Gustavo, 11/12**: «a minha não precisa ser assim, eu já tenho acesso a todas unidades … é só clicar em unidades escolher rio das pedras» → para admin, Configurações como hoje (cartão M4 fixo, sem seletor); Inventário entra como PARTE da ficha da academia em Unidades (ao lado de Imóveis, que já mora lá). Catálogo = item novo do cartão M4.
- **Gustavo**: «faz também um mockup de quem só tem acesso a uma unidade ou 2 (lembre-se que o matheus é apenas pra quem tem acesso também)».
- **Mockup** (src/routes/tela-teste-unidade.tsx, 3ª versão) com «ver como»:
  - Você (admin): Você (com Matheus IV) + M4 (Empresa, Pessoas e acessos, Unidades, Catálogo, Integrações). Unidades › Rio das Pedras abre a ficha com a parte «Inventário» (selo novo): 4 grupos + árvore, 180 peças.
  - Gerente de unidade · só RDP (padrão 09/12: Zelo Equip/Estrutura, Equipe, Acordo = Editar): nome da unidade FIXO no subtítulo (sem seta, como o SeletorPainel com 1 painel); cartão RDP: A unidade (leitura) · Inventário (4 grupos) · Imóvel · Documentos (em breve) · Pessoas da unidade.
  - Técnico de manutenção · RDP + Aricanduva (padrão: Equipamentos Editar, Estrutura —, Equipe/Acordo Próprio): seletor com as 2; cartão: A unidade · Inventário só com Equipamentos.
  - Caixa «tem acesso ao Matheus IV» (padrão ligado só no admin).
- **Regra usada (proposta, não decidida)**: Inventário pelos grupos do Zelo (Equipamentos → equipamentos; Estrutura → predial); Imóvel/Documentos = Acordo Ver/Editar; Pessoas da unidade = Equipe Ver/Editar; «Próprio» não abre item da unidade. ⚠️ Móveis/utensílios: atribuí à Estrutura sem decisão dele. ⚠️ Professor tem Zelo·Equipamentos Editar no padrão — isso daria Inventário a professor; provável que o «Editar» dele seja abrir chamado, não mexer no inventário: perguntar.
- ⚠️ O trilho do mockup é o real e mostra Ferramentas pela conta logada (a dele), mesmo no modo técnico/gerente.
- **Reversível**: só desenho.
