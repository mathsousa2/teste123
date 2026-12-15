---
data: 2026-10-15 03:26 UTC
titulo: Correção do plano M4 Fluxo — sai do Care (que é manutenção); local no M4 fica a definir
estado: DECISÃO, nada implementado — deck corrigido, 13 slides
resumo: Fluxo não vai no Care (registry: "Manutenção e ordens de serviço"); Gustavo decidiu "a definir local dentro do M4"; deck ganhou slide da ideia e benefícios
area: care
tipo: registro
---

- **Corrige** `M4/log/2026-10-15_0320_plano-m4-fluxo-cameras-ia.md`, que diz "encaixe no Care, como Fluxo".
- ⚠️ **Erro meu registrado** — propus o Care pelo nome das rotas (`care.estrutura`, `care.equipamentos`), supondo "operação física da unidade", sem ler a definição. Em `src/lib/modules/registry.ts` o Care é `subtitle: "MANUTENÇÃO"`, `desc: "Manutenção e ordens de serviço."`. O Gustavo perguntou "por que colocou no care?" e o erro apareceu.
- **Decisão do Gustavo** — "Coloca algo do tipo 'a definir local dentro do m4'". Candidatos levantados: dentro do **Human** (`desc: "Equipe, jornada e desempenho."`, `status: "soon"`) — recomendação minha, porque a pergunta principal é dimensionamento de equipe e o ponto mora lá; ou **módulo próprio** no registry. Nada decidido.
- **Deck atualizado** (https://claude.ai/artifact/WfJNZz4YtbqkcspY7C3TTA) — capa, arquitetura e fases sem "Care"; "Local no M4" entrou nas decisões em aberto; slide novo `ideia` (2º) com o que é, por que, e benefícios para gestão e para controle, a pedido do Gustavo.
- **Reversibilidade** — total, sem custo: nada no código nem no banco.
