---
data: 2026-10-03
titulo: Calculadora BTS — nome do PDF, proposta única por locatário e bloco «Entrega por player»
estado: #33 e #34 no ar (merge do Gustavo); ramo bts-entrega-opcional com preview READY, sem merge
resumo: PDF sai com o nome do projeto; entregas fixas diferentes viram uma proposta só; novo bloco opcional esconde a entrega de cada player nos documentos.
area: ferramentas
tipo: build
---

- #33 (bts-varios-terrenos + TanStack Start 1.168.60) e #34 (bts-nome-arquivo) entraram no main pelo Gustavo; produção d1501258 READY. O push direto para o main pelo Claude foi barrado pelo classificador de permissões («merge sem revisão») — o merge é dele, pelo PR.
- Nome do PDF: `nomeArquivoProposta` troca o document.title durante o print (volta no afterprint). Projeto «Proposta BTS - Projeto · Opção - dd-mm-aaaa»; avulso com nome; sem nome o endereço; sem nada, só a data.
- Bug do Vila Prudente: Academia só Turn Key + Farmácia só Shell saía como duas propostas idênticas. `turnKeyAtivo` agora exige alguém em «Os dois»; cartão único «PROPOSTA — ENTREGA POR LOCATÁRIO» (`cabecalhoPorLocatario`).
- Bloco novo `entregaPorPlayer` (padrão ligado) em Personalizar proposta; desligado, os documentos não dizem a entrega de cada player; com duas propostas os títulos Shell × Turn Key ficam. Ramo bts-entrega-opcional (660bc0ba), vitest 1596. Reversível: o bloco é um booleano.
