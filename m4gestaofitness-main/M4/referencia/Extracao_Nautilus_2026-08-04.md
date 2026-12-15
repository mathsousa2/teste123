---
tipo: referencia
area: care
---

# Extração do catálogo Nautilus — 04/08/2026

> Segunda rodada da varredura das URLs dos fabricantes. A primeira foi a Total Health (`M4/Extracao_TotalHealth_2026-08-04.md`).
> **Status: CONCLUÍDA e gravada no Care em 04/08/2026, com aprovação do Gustavo.** A Nautilus foi de **14 para 154 produtos**.
> Escopo definido pelo próprio fabricante: a página `corehandf.com/pt-br/collections/nautilus` lista **10 linhas**, e foram essas as varridas.

## Entregas
- `M4_Nautilus_conferencia_2026-08-04.xlsx` — abas **Conferência** (157 linhas), **Resumo**, **Achados**
- `M4_Nautilus_conferencia_visual.html` — grade de cartões (artefato `nautilus-conferencia-visual`)
- `M4_Nautilus_grupos_revisar.html` — página de revisão dos grupos musculares, usada pelo Gustavo para aprovar antes da gravação

## Método
1. Coleções varridas (todas paginadas, todas bateram com o total declarado pelo site): **Inspiration** 20 · **Impact** 23 · **Instinct** 32 · **HumanSport** 7 · **Leverage** 17 · **Plate Loaded** 17 · **Benches** 28 · **Platforms & Racks** 24 · **Multi-Stations** 5 · **Pilates** 2.
2. **157 URLs de produto únicas** após dedupe. Cada uma aberta individualmente. **Zero falhas de carregamento.**
3. Terceira fonte cruzada: `catalogo_core_selecao_8.html`.
4. Os 7 achados de maior risco re-verificados por um segundo agente instruído a refutá-los. **7/7 confirmados.**

## ⚠️ Problema de método que esta rodada expôs
**A versão `/pt-br/` do site corrompe os rótulos de medida.** A tradução converte tanto *Width* quanto *Length* para "L", então várias fichas mostram **dois campos "L:"**; outras usam L/C/A ou L/P/A. Pior caso confirmado: na página do **Leverage Freedom Rack** a versão pt-br **omite a largura por completo**.

Toda ficha ambígua foi reconferida na versão em inglês. As URLs gravadas no Care são `/pt-br/` (por consistência), mas **para conferir medida, apague o `/pt-br` da URL** — a versão em inglês é a confiável.

## O que foi gravado no Care (04/08/2026)

**140 produtos novos · 1 marca nova · 7 linhas novas · 92 vínculos de grupo muscular.** Nenhum código duplicado.

| | antes | depois |
|---|---|---|
| Nautilus musculação | 14 | **100** |
| Nautilus peso livre | 0 | **54** |
| **Total Nautilus** | **14** | **154** |

Estado final: **0** sem grupo muscular · **0** sem tipo de carga · **0** sem foto · **0** sem código · 9 sem medida (os que o site não publica).

**Marca nova:** `Nautilus / peso_livre` (o Care separa marca por setor).
**Linhas criadas:** `HumanSport`, `Multi-Stations`, `Plate Loaded` (musculação) · `Benches`, `Instinct`, `Plate Loaded`, `Racks & Platforms` (peso livre).

### Regras de preenchimento usadas
- **Setor** — o que o fabricante lista nas coleções **Benches** e **Racks & Platforms** é `peso_livre`, mesmo quando treina um músculo específico. Isso alinha com a Total Health, onde `503RX` Scott Bench, `201RX` banco de desenvolvimento, `301RX` extensor lombar e `714RXS` paralela também são peso livre. Sem essa régua, 8 produtos (Military Press, Preacher Curl, Glute Ham, Back Extension…) teriam ido para musculação e as duas marcas ficariam incoerentes entre si.
- **Grupo muscular** — o site da Nautilus **não classifica por músculo** (diferente da Total Health, que tem páginas de categoria por grupo). Foram sugeridos por função e **aprovados item a item pelo Gustavo** na página de revisão. Dos 86 de musculação novos, 80 eram diretos pelo nome em inglês; 14 marcados para conferência. Único ajuste do Gustavo: **`9NL-D2120` Instinct Dual Multi-Press → Peito + Ombros**.
- **Tipo de carga** — pela linha, seguindo o cadastro que já existia: `Inspiration`, `Impact`, `Instinct`, `HumanSport` e `Multi-Stations` são `bateria`; `Leverage` e `Plate Loaded` são `anilheiro`; peso livre fica sem carga.
- **Sistema de seleção** — `Lock N Load®` só em `Inspiration` e `Impact`, que são as linhas onde o cadastro anterior já usava. Nas demais ficou nulo em vez de inventar.
- **Conjugado** — marcado onde o próprio nome do fabricante indica (contém "Dual" ou "/", ex.: *Dual Leg Extension/Leg Curl*).
- **Foto** — todas as 157 páginas publicam foto. Nenhum produto entrou sem foto.

### Decisões do Gustavo (04/08/2026)
- **Pilates (2) — ficam de fora.** `9-4780-MUNBP0` Wall Board e `9-4790-MUNBP0` Reformer. O Care só tem musculação, cardio e peso livre; Pilates não é nenhum dos três.
- **FXD Bench — fica de fora.** Aparece na coleção de bancos da Nautilus mas é da marca **Throwdown**. Entra numa eventual rodada da Throwdown.
- **`NP-L1132` (Belt Squat) e `NP-L1112` (Standing Calf) — códigos aprovados.** O site não publica SKU nesses dois; os códigos vêm do nome do arquivo da foto na página oficial **e** do arquivo da Core — duas fontes independentes.

### Erro cometido e corrigido durante a gravação
No script de inserção, os dois produtos cujo código veio de fonte externa (`NP-L1132`, `NP-L1112`) tiveram o grupo muscular procurado pelo código antigo `SEM_CODIGO` e entraram sem grupo. Corrigido em seguida: Belt Squat → `Pernas`, Standing Calf → `Panturrilha`.

## ✔️ ENCERRADO — os 20 códigos do `catalogo_core_selecao_8.html`
**Não é pendência. Não corrigir.** O Gustavo confirmou que o arquivo foi apenas referência do começo do projeto.

Registro do que a conferência achou: dos 146 itens Nautilus com código no arquivo, **114 batiam**, **20 divergiam** (prefixo `9NP3-` onde o fabricante publica `9NP-`, ou falta do "9" inicial) e **12 não existem mais no site**. **Nenhum desses 20 códigos existe no `care_products`** — o erro estava só no arquivo.

## Erros do próprio site (conferir com a fábrica)
- **`9NA-S1312` Impact Leg Extension** — a ficha publica `W: 38 IN (145 CM)` e `L: 57 IN (97 CM)`. Os centímetros estão **trocados** (38 in = 97 cm, 57 in = 145 cm). Gravado como o site publica. Verificado duas vezes.
- **`9NN-B7503` / `9NN-B7201`** Instinct Olympic Flat e Incline Bench — **fotos trocadas na origem**, em pt-br e em inglês.
- **`9NP-B7514` / `9NP-B7508`** e **`9NN-B7505` / `9NN-B7200`** — pares distintos publicando dimensão idêntica, com pesos diferentes.
- **`HDP6-BB2`** 6' Bamboo Platform II — comprimento 358 cm num produto chamado "6 pés".
- **`9NA-S1309`** Impact Standing Calf — altura "62 POL. (151 CM)"; 62 polegadas são ~157 cm.
- **`9TD-B7514`** — URL de abdominal para uma página de Back Extension; SKU `9TD-` diverge do arquivo da foto (`9NP-`).

## Sem medida publicada (9, gravados assim de propósito)
`IPVP5` Inspiration Chest Press · `IPSP5` Inspiration Shoulder Press · `IPGM5` Inspiration Glute Press · as 5 **Multi-Stations** (`9NP-M9201`, `9NP-M9601`, `9NP-M9605`, `9NP-M9619`, `9NP-M9620`) · `NP-L1112` Standing Calf (sem comprimento). A medida só existe no PDF de spec sheet. A aba Análise do Pátio os sinaliza como buraco de cadastro.

## Estado do catálogo do Care depois desta rodada
**378 produtos.** Total Health 163 · **Nautilus 154** · Hammer Strength 30 · Life Fitness 12 · Movement 6 · Cybex 4 · Cimerian 4 · Buckler 3 · EvoGear 2.

## Próximo passo
Marcas ainda não varridas, por tamanho no parque: **Hammer Strength** (30, lifefitness.com, precisa de JS), **Life Fitness** (12, mesmo site), **Movement** (6, cardio), **Cybex** (4, lifefitness.com), **Cimerian** (4), **Buckler** (3), **EvoGear** (2).

