---
data: 2026-09-23 17:10 UTC
titulo: Título «Vila Prudente - 3D»; o «M4 Finance» do link sem query é cache LOCAL do WhatsApp do Mac
estado: NÃO no main — ramo vilaprudente-titulo-3d, 1 commit à frente (c54701b1)
resumo: A aba e a prévia passam a dizer «Vila Prudente - 3D». O depurador da Meta provou que o cartão velho não está nos servidores da Meta.
area: infra
tipo: registro
---

- Decisão do Gustavo: o título segue o padrão «[nome do projeto] - 3D» (title, og:title, twitter:title). A descrição não mudou.
- Medido no depurador de compartilhamento da Meta, com print do Gustavo: «Essa URL não foi compartilhada no Facebook antes». Os servidores da Meta não guardam nada para o endereço, então o «M4 Finance» que o WhatsApp mostra no endereço sem query é cache local do app no Mac. Do lado do site não há o que fazer.
- Consequência deste commit: o ?v=2 já tem guardado o título antigo («Vila Prudente — modelo 3D · M4»). Para o título novo aparecer na prévia, é preciso um endereço nunca enviado (ex.: ?v=3), e só DEPOIS do merge.
