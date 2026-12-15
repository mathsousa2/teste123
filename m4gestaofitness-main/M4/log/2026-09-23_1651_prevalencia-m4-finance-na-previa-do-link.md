---
data: 2026-09-23 16:51 UTC
titulo: A prévia do link de Vila Prudente dizia «M4 Finance» — o __root.tsx é o padrão de todo o site
estado: NÃO no main — ramo vilaprudente-previa-link, 1 commit à frente (8d4a92f2)
resumo: O WhatsApp mostrou «M4 Finance · DRE, dashboard…» no link público. A rota passa a declarar og:/twitter: próprios.
area: infra
tipo: registro
---

- Causa, medida no HTML cru de produção (User-Agent do WhatsApp): o title e a description eram da rota, mas og:title, og:description, twitter:title e twitter:description vinham do __root.tsx («M4 Finance»). O root aplica esses valores a toda rota que não é do Care.
- Correção só na rota. Medido no HTML cru local, em duas leituras: os quatro dizem Vila Prudente, sem duplicata. __root.tsx ficou intocado porque é peça compartilhada.
- Achado fora do escopo: /ferramentas/bts em produção ainda sai com twitter:title = «M4 Finance», porque só troca o og:title. E o hub, as Ferramentas e qualquer rota sem head próprio saem como «M4 Finance» na prévia. O certo seria o root ter um padrão neutro «M4 Gestão Fitness» fora do Finance, mas isso é decisão do Gustavo, porque mexe em todas as prévias.
- O WhatsApp guarda a prévia em cache: a mensagem já enviada não muda. Para ver a prévia nova, reenviar o link, se preciso com ?v=2.
