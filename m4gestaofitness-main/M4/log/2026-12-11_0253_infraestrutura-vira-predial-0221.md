---
data: 2026-12-11 02:53 UTC
titulo: Raiz «Infraestrutura» do inventário vira «Predial» (0221)
estado: APLICADO NO BANCO (0221), migration no ramo configuracoes-nova, NADA no main
resumo: infraestrutura era genérica (pegava ar, rede, catraca); «estrutura» descartada; ficou /inventario/predial, por peça
area: care
tipo: registro
---

- **Gustavo, 10/12**: «infraestrutura não é meio generalizado, pega até equipamentos?»; sugeriu «estrutura» e perguntou «o que acha?»; depois «acho que prefiro predial».
- **Por que não «estrutura»** (meu argumento): na obra é laje/pilar/viga (não inclui porta, iluminação, bebedouro, extintor) e no catálogo «estrutura» já é a estrutura da máquina («garantia: estrutura 7 anos»). «Predial» = o vocabulário de quem faz a manutenção (eletricista, encanador, serralheiro).
- **Regra**: predial = faz parte do prédio ou da segurança dele (espelho fixo, iluminação, elétrica, hidráulica, portas e portões, piso, divisórias, bebedouro, extintor); equipamento = máquina com função própria para a operação.
- **Banco**: care_categorias slug 'infraestrutura' → 'predial' (nome «Predial»). Medido antes: 0 produtos, 0 filhos. Raízes agora: equipamentos, predial, moveis, utensilios.
- ⚠️ Escrevi a migration para «estrutura» antes de ele responder «o que acha?» (não aplicada nem commitada); reescrita como predial.
- **PDF da proposta** regenerado. **Reversível**: update inverso.
