---
data: 2026-11-12 04:27 UTC
titulo: «Como chegar» abre as Rotas até o perfil exato de cada academia (RDP e ARI abriam lista) e o nome padrão no iPhone vira «M4 Gestão»
estado: NO AR (push no main a pedido, «pode publicar tudo», 12/11)
resumo: o link era uma BUSCA no Maps e as duas unidades da Av. Rio das Pedras devolviam lista; agora maps/dir com o nome exato do perfil + endereço (testado: os três resolvem no perfil; ARI só casa com «1793» sem ponto de milhar); apple-mobile-web-app-title e short_name = «M4 Gestão» (escolha dele; cabe nos ~12 caracteres)
area: infra
tipo: registro
---

- **Como chegar:** Gustavo mostrou que só Taipas abria a academia; RDP/ARI abriam a lista da busca (mesma avenida). E o habitual do botão é «Rotas» (Seu local → academia). Link = `google.com/maps/dir/?api=1&destination=<nome exato do perfil>, <endereço>&travelmode=driving`. Conferido no Chrome: o Maps troca o texto pelo endereço completo do perfil (= reconheceu o lugar) nos três; ARI com «1.793» não casava → número sem ponto de milhar no destino (o cartão continua «1.793»). Nomes: «Academia Gaviões 24h - Rio das Pedras», «Academia Gaviões 24h - Aricanduva», «Academia Gaviões - Taipas».
- **Nome no iPhone:** a tela «Adicionar à Tela de Início» vinha «M4» (DEFAULT_APPLE_TITLE). Perguntei; ele escolheu **«M4 Gestão»** (o completo seria cortado). Também o short_name do manifest. Prévia do compartilhar = ícone (confirmado «certo» no print dele).
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só front; revert simples.
