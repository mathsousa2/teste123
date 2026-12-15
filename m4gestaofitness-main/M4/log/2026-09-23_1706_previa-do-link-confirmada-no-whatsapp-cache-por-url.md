---
data: 2026-09-23 17:06 UTC
titulo: Prévia do link confirmada no WhatsApp — o «M4 Finance» restante era cache por URL
estado: NO AR em 3584f35c
resumo: Com ?v=2 o WhatsApp do Mac mostrou «Vila Prudente — modelo 3D · M4». O endereço sem query segue com a prévia velha no cache do WhatsApp.
area: metodo
tipo: registro
---

- Print do Gustavo, 14:05: com ?v=2 a prévia saiu certa, com título, descrição e ícone M4. Os envios sem query, às 14:02 e 14:03, repetiram «M4 Finance».
- Antes do print eu descartei, medindo, as outras causas: HTML cru com 4 UAs do WhatsApp, o do Facebook e o do Telegram, com e sem query, e com leitura parcial de 4 KB; DOM renderizado aos 0,3/1/3/20 s; CDN (MISS, age 0); service worker (network-first para navegação, cache só offline).
- Lição: o WhatsApp guarda a prévia por URL e não busca de novo. Um link compartilhado ANTES da correção fica com a prévia velha nesse endereço. Para links novos do M4, a prévia deve estar certa antes do primeiro envio.
