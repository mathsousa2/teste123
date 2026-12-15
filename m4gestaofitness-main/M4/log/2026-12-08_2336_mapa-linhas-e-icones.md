---
data: 2026-12-08 23:36 UTC
titulo: Mapa do Zelo recupera o contorno das zonas (8 linhas) e os ícones dos módulos passam a fundo vivo
estado: NÃO no main — ramo rebranding-interno (a3f7d810, 9888d923), preview avançado; aguarda «pode publicar»
resumo: contorno da zona volta só como linha (rgba marinho 0,6), sem cor nem nome; ícones = quadrado vivo + símbolo escuro (kit Contas 13/Zelo 12/Acordo 12)
area: care
tipo: registro
---

- Gustavo, 08/12: «sumiu algumas linhas do mapa». Causa: escondi as zonas inteiras para não marcar setores; na planta da RDP o contorno da zona fecha paredes que o desenho não tem (lado esquerdo e fundo do térreo, divisões e fechamento do subsolo).
- **Erro do assistente:** ao tirar os setores não conferi o que mais as zonas desenhavam. Lição: antes de esconder uma camada, olhar o mapa sem ela nos dois andares.
- Correção (a3f7d810): na visão normal a zona é só linha (`P.contornoZona`: claro rgba(15,46,61,0.6), escuro rgba(127,163,168,0.75)), sem preenchimento e sem <title>; ao posicionar/editar, como antes. Medido no preview: 8 contornos no térreo; subsolo fechado.
- Gustavo, 08/12: «os icones ficaram muito escuros/apagados». O símbolo vivo sobre o quadrado escuro do mesmo tom tinha pouco contraste.
- Correção (9888d923): inverti `iconeFundo`/`iconeSimbolo` no registry, seguindo as versões do kit com fundo vivo (Contas #477C3E/#0C3004, Zelo #0E819D/#335A60, Acordo #2878C0/#0B3A5E, Equipe #5D51B7/#322762, Insumo #0D8777/#0F332D). Ícones de app, favicon, e-mail e splash regerados com scripts/build-modulos-icones.mjs; selo «M4 Acordo» passa ao tom escuro. Medido: cabeçalho do Zelo com fundo rgb(14,129,157).
- tsc ok; vitest 170/2499.
- Reversibilidade: total, dois commits no ramo; nada em produção. Apps já instalados podem guardar o ícone antigo até reinstalar.
