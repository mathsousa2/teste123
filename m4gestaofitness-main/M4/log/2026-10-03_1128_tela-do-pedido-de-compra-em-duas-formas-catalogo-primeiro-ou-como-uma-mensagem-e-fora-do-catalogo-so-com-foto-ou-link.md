---
data: 2026-10-03 11:28 UTC
titulo: A tela do pedido de compra em duas formas, renderizadas lado a lado no app — A «catálogo primeiro» × B «como uma mensagem» (recomendada) — e fora do catálogo só com foto ou link
estado: PROTÓTIPO, NADA COMMITADO — `tela-teste-supply.tsx` (ignorado pelo git) no worktree `.claude/worktrees/supply`, ramo `supply-desenho` = `origin/main` 2189c7ac; passo 1 em localhost:5177/tela-teste-supply?passo=1; desenho atualizado (§6 e D18–D19)
resumo: pedido do Gustavo — desenhar a tela que os funcionários abrem para pedir; duas formas com as mesmas partes (unidade para quem cobre mais de uma, para quando, para quê, foto ou link fora do catálogo) e porta de entrada diferente; B recomendada porque 36 % das compras do WhatsApp tinham o item só na foto e o link era o jeito comum de pedir; medido no app: sugestão do catálogo ao digitar, trava «falta foto ou link» nomeando o item, envio liberado com a foto, 0 rolagem lateral a 390 px; tsc 0
area: supply
tipo: registro
---

- **O pedido:** «vamos desenhar a tela do pedido de compras que os funcionários têm que abrir para fazer o pedido».
  É a tela que tira a compra do WhatsApp — tem de ser mais rápida que mandar a mensagem.
- **Duas formas, renderizadas dentro do app, lado a lado no passo 1** (regra da `design-m4`: até três opções, com o que
  ganham e o que perdem, e a recomendação com motivo):
  - **A · Catálogo primeiro** — busca, os 10 grupos da árvore e a lista; o item fora do catálogo no fim. Ganha dado
    arrumado desde o primeiro dia e a navegação por grupo para quem não sabe o nome; perde porque o fora do catálogo — a
    peça quebrada, o link do Mercado Livre — fica no fim da tela, e é justamente o pedido que hoje vai para o WhatsApp.
  - **B · Como uma mensagem** — um campo no topo: escreve, fotografa ou cola o link como faria no grupo, e o M4 sugere o
    item do catálogo enquanto digita; os mais pedidos a um toque; os 10 grupos a dois. Perde o grupo um toque atrás, e o
    que não casar com o catálogo chega como texto para o comprador transformar em item.
  - **Descartada sem renderizar:** passo a passo em três telas — três telas para pedir papel toalha é mais lento que o
    WhatsApp.
- **Partes comuns às duas, escritas uma vez só** (componentes compartilhados no andaime): o cabeçalho com **«Para»** e as
  unidades de quem pede (quem cobre mais de uma escolhe — o gerente operacional de ARI e RDP, a gerente que faz a folha
  das três); **«Para quando»** (urgente pede o motivo); **«Para quê»** opcional, que é o «motivo do pedido» que o
  aprovador lê no passo 5; e a regra **fora do catálogo só vai com foto ou link** — a descrição sozinha não basta.
- ⭐ **Recomendação: B (D18)**, com motivo que não é gosto: no WhatsApp **36 % das compras (196 de 543) tinham o item só
  na foto**, e o link do Mercado Livre/Shopee era o jeito comum de pedir online; o risco nº 1 do módulo é adoção (o
  fluxo de compras do Care tem 0 pedidos), e B se parece com o que a pessoa já faz; o item do catálogo continua a um
  toque e o catálogo cresce com o que se escreve.
- **Medido no app** (iframe e rota solo a 390 px):
  - B: «papel» sugere papel toalha, higiênico e sulfite; um toque põe no pedido (3 → 4 itens) e limpa o campo;
    «fechadura do armário 12» avisa que não está no catálogo, entra como «fora do catálogo» com «falta foto ou link», e o
    envio trava dizendo qual item («Fora do catálogo vai com foto ou link: «fechadura do armário 12».»); com a foto, o
    aviso some e o botão libera («Enviar pedido · 5 itens»);
  - A: «Adicionar» desligado sem anexo e ligado com o link; o item entra como «fora do catálogo · com link», o botão volta
    para pôr outro (mais de um item fora do catálogo agora cabe), envio com 4 itens;
  - as duas: 0 rolagem lateral; o passo 1 mostra os dois iframes sem rolagem a 1280 px; `bunx tsc --noEmit` = 0; das 193
    palavras tomadas por classe, 15 sem ocorrência em arquivo rastreado e nenhuma é classe.
- **Decisões novas no desenho:** **D18** A ou B (recomendada B) · **D19** foto ou link obrigatório fora do catálogo
  (recomendada sim).
- **Reversibilidade:** total — andaime ignorado pelo git; nada no banco nem no código rastreado.
- ⏳ **Aberto:** D18, D19 e as anteriores (D1–D8, D10–D17); aba Fornecedores pendente; integração com o Care.
