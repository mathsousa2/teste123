---
data: 2026-11-11 23:38 UTC
titulo: Antes de publicar — fita com «SITE EM DESENVOLVIMENTO» inteiro ao abrir, coreografia M4→fita, e cache de ícones renovado (sw v3)
estado: no ramo landing-marca (230cf989); publicação no main autorizada («pode postar»), registrada no arquivo seguinte
resumo: Frase da fita cortada em 1000 px e no celular — corrigida pela caixa da arte; animação em sequência; m4-assets-v3 para o ícone novo valer em quem já visitou.
area: infra
tipo: registro
---

- **Autorização** — «por fim, pode postar. só verifique antes se ao baixar o app versão web vem com o novo ícone».
- **Ícone do app instalado — verificado** — manifesto (`m4-192/512`, `m4-maskable-512`, cores `#0F2E3D`) e `apple-touch-icon` (`m4-180`) apontam para os PNGs novos (md5 do commit = dos gerados; o `m4-192` do main era outro: `ceeaad41…` → `526e9da0…`). ⚠️ O service worker serve `/icons/` do cache e revalida depois → quem já visitou veria o ícone antigo na 1ª vez, inclusive ao instalar. **Correção:** `ASSET_CACHE` `m4-assets-v2` → `v3` (o `activate` apaga o cache antigo). App JÁ instalado: Android/Chrome troca o ícone sozinho quando relê o manifesto (pode levar dias); iPhone não troca — precisa remover e adicionar de novo à tela de início.
- **Correção pedida antes de publicar** — «ao abrir … não aparece logo de cara site em desenvolvimento, fica cortado … conciliar a animação do m4 com a da faixa».
  - ⭐ **Causa:** a frase parada caía no trecho da fita ACIMA do 4, que só existia se a arte sangrasse pela borda da janela; em 1000 px (a tela retina dele) e no celular o trecho era curto e cortava. **Correção:** a caixa da arte sobe (`viewBox 95 -45 235 275`, `inset: 0`) e a frase parada (x 98→216 na faixa, até (315, −30)) fica dentro dela; texto 8,2 px / 118 de largura.
  - **Coreografia:** grade → M e 4 (até 1,75 s) → fita entra pela diagonal (1,7–2,6 s) e para com a frase inteira; depois anda em passos (parada legível 55% de 8 s, puxa 168, para).
  - Conferido por captura em 1440, 1000 e 390 px a 5,2 s: frase inteira nas três.
