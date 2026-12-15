---
data: 2026-12-14
titulo: Correções no cadastro no padrão da ficha (DS-28)
estado: no preview (ed63d693), fora do main
resumo: a linha começa pelo que mudou (valor novo em negrito), ícone por alvo, quem aplicou, «ver trecho» da justificativa, desfazer com pergunta; vale para todo contrato
area: tela
tipo: build
---
- `mudancaDaCorrecao` (src/lib/legal/correcao.ts): no escalonamento diz QUAL degrau mudou (o resumo antigo dava «de 3 degraus para 3 degraus»); 4 testes novos, suíte 2795 → 2799.
- `fichaDoContrato`: `legal_correcoes` passa a trazer `aplicado_por` (nome por `profiles.display_name`, uma consulta; falhou = null, a tela diz «Aplicada em») e o 1º trecho de `justificativa`.
- Ícone por ALVO num mapa (`CORRECAO_ALVO`), nunca `if (alvo)`. Desfazer: pergunta antes, inline, dizendo para quanto volta; quem não é diretor vê a frase de sempre.
- Medido no banco: 8 correções (6 ativas), todas em imovel_locacao. Medido na tela do Estacionamento: 3 linhas iguais ao Figma 191:2; pergunta aberta e fechada em «Cancelar» — nada desfeito.
- Reversível: ramo/preview.
