# Coletor do M4 (Fly.io) — concorrência agora, imóveis depois

Máquina pequena no Fly que liga no horário, coleta, CONFERE, grava no banco do M4 e desliga. Não depende do Mac
(decisão do Gustavo, 27/11/2026). Custo estimado: US$ 1 a 3/mês.

## Regras (não mudam)

- 🔴 Nunca contornar bloqueio de robô, captcha ou limite de acesso, nem disfarçar o programa como navegador.
  Site que bloquear: aquela fonte fica com o último dado e o coletor AVISA.
- 🔴 Uma requisição por vez, com pausa (`base.PAUSA_S`). Nada de rajada.
- 🔴 Coleta que vier muito menor que a anterior (site mudou, API caiu) NÃO apaga nada: guarda o dado anterior e avisa
  (`conferir.py`). «Não veio» ≠ «fechou».
- Quem sumiu de verdade (duas coletas boas seguidas sem a unidade) fica como «saiu em DD/MM», nunca é apagado.
- Nada de credencial no código: o acesso ao banco vem do segredo `DB_URL` do Fly (o Gustavo põe no painel).

## Módulos

| módulo | o quê | frequência |
|---|---|---|
| `redes/` | um arquivo por rede: lista de unidades (endereço, posição, status, planos) | unidades todo dia; planos toda semana |
| `totalpass/` | diretório oficial de SP: lista (quem entrou/saiu) todo dia; detalhe de 1/14 por dia | diário |
| `wellhub/` | aceite por unidade das redes | semanal |
| `iptu/` | arquivo anual da Prefeitura → `casar_iptu.py` | anual (fevereiro) |
| `imoveis/` | (futuro) captação de ponto — combinar com a frente captacao-terrenos | — |

## Formato de cada rede

`redes/<slug>.py` expõe `REDE = "Nome"` e `def coletar(http) -> list[dict]` com as chaves de `base.CAMPOS`.
`planos` é uma lista `[{"nome": "FIT", "valor": 119.9, "promo": None}]`. Sem dado = `None` (nunca inventar).

Testar uma rede aqui no Mac (escreve a planilha no formato que `scripts/regiao/carregar_concorrencia.py` já lê):

    cd <raiz do repo> && python3 -m coletor.rodar redes --rede smart-fit --saida /tmp/teste-coletor

## Fila de redes novas (levantamento nacional de 27/11/2026, por imprensa — confirmar pela lista oficial de cada rede)

- **Próximas (pesam na Grande SP):** Evoque + Ph.D Sports (integradas em 2026; ~40 em SP, 225+ no total), Action 360 (funcional, 55+;
  hoje só aparece como academia de bairro pelo TotalPass), Companhia Athletica (premium), Reebok Sports Club (premium).
- **Quando o estudo for nacional:** Engenharia do Corpo (RS), Contorno do Corpo (MG), Wellness Club (ES), Usina do Corpo (RS),
  AD3 (SC), UFit, Force One (PR), Top Up Fitness e MaxForma (CE), Corpo e Saúde (DF/GO), Machida Fight Fit (PA), Overall Gym (PR).
