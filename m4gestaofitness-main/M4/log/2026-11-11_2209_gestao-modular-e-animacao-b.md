---
data: 2026-11-11 22:09 UTC
titulo: Home fala de gestão modular por setor (não de módulo um a um) e ganha a opção B da animação — planta de obra
estado: NÃO no main — ramo landing-marca (b555c06b); no preview junto com projetos-jabaquara-rev00; ⏳ escolha A/B pendente
resumo: Seção de módulos vira «Gestão modular, setor por setor» (setores do registry como peças + próximo setor); animação B (planta com varredura e carimbo) atrás de ?animacao=b para comparar com a fita (A).
area: infra
tipo: registro
---

- **Pedido do Gustavo** — «ao inves de falar sobre os moudlos um á um, por que nao falar de maneira mais abrangeente como falar sobre gestao modular por setor e etc? e faça uma sgeunda opçao da animaçao caracteriazada com "site em desenvolvimento"».
- **Gestão modular** — título «Gestão modular, setor por setor.»; peças com o SETOR de cada módulo (`subtitle` + `color` do registry; nenhum nome de produto, nenhum estado) e uma peça tracejada «Próximo setor»; três ideias: «Cada setor no seu módulo», «Tudo conectado», «Cresce por encaixe» (texto meu — conferir).
- **Opção B (`MarcaPlanta` em `src/components/marca/MarcaM4.tsx`)** — grade fixa, contorno tracejado do M4, varredura (semiplano paralelo à diagonal do 4, animado na normal: −110·n → +120·n) que preenche o símbolo em 8 s com a linha verde na frente, pausa e recomeça; carimbo de planta «M4 GESTÃO FITNESS / SITE EM DESENVOLVIMENTO». Com `prefers-reduced-motion`: símbolo construído, sem linha.
- ⏳ **Seletor temporário** — `window.location.search` em `PaginaEntrada`: `/` = A (fita), `/?animacao=b` = B. Tirar junto com a opção perdedora quando ele escolher.
- **Medições** — `tsc` = 0; `eslint` = 0; build na pasta limpa = sucesso; captura CDP: B em 1,8 s mostra o 4 parcialmente preenchido com a linha verde passando (a varredura anda); a seção modular em 1440 px conferida. ⚠️ As linhas horizontais da grade da B começavam em x=60 e passavam por trás do título — corrigido para x=118 como na A.
- **Reversibilidade** — total; `main` não tocado.
