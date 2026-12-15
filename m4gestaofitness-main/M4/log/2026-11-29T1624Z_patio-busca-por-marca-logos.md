---
data: 2026-11-29 16:45 UTC
titulo: Pátio — busca agrupada por marca (proposta B) e logos Newtech/BootyBuilder no tamanho dos outros (0137)
estado: PREVIEW (ramo care-newtech-bootybuilder), 0137 APLICADA, falta publicar
resumo: busca do Pátio em blocos por marca (logo + contagem, mais resultados primeiro) com a linha como etiqueta; BootyBuilder sem a frase no PNG (aspecto 5,88 → 8,22) e Newtech otico 1,25
area: care
tipo: registro
---

- **Escolha do Gustavo**: «B» no mockup 7wjmfwaDDPw1rcyid2orZC. `ResultadosPorMarca` em PatioEditor.tsx: agrupa `modelos` por marca, ordena por quantidade e depois por nome, título com `LogoMarca` (nome em sr-only) ou o nome, cartão com etiqueta da linha (`linhaEtiqueta`); na vista em lista a marca sai do texto da linha. Aviso de corte (200) uma vez só, no fim.
- **Medido no preview** («abdominal»): 11 grupos — Technogym 9, Buckler 8, EvoGear 6, Life Fitness 6, Nautilus 6, Le Forzz 5, Movement 5, Hammer 4, Total Health 2, Cybex 1, Newtech 1. 97 testes do Pátio passam.
- **Logos menores** («impressao minha ou booty builder e new tech ficaram um pouco menores?»): causa = a frase embaixo do logo entra na área do `tamanhoLogo` e encolhe o nome. BootyBuilder: frase recortada dos dois PNG; Newtech: frase colada ao símbolo, compensada com `otico` 1,25. Medido na grade: BootyBuilder 135×16, Newtech 121×28 (Buckler 118×19, Technogym 99×28). 0137 = update de dado em marcas_logos (com snapshot e journal).
- ⚠️ **Erro meu**: publiquei os logos sem comparar com a grade das outras marcas; quem notou foi ele.
