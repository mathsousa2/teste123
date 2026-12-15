---
tipo: referencia
area: care
---

# Extração do catálogo Le Forzz — 18/08/2026

> Quarta rodada da varredura de fabricantes, depois de Total Health (`M4/Extracao_TotalHealth_2026-08-04.md`), Nautilus (`M4/Extracao_Nautilus_2026-08-04.md`) e Life Fitness/Hammer (`M4/Extracao_LifeFitness_Hammer_2026-08-04.md`).
> **Status: CONCLUÍDA E FECHADA.** Marca nova no parque — a Le Forzz não existia no catálogo antes desta rodada.
> Quatro passadas no mesmo dia: (1) varredura do site, (2) PDF da Zenith, (3) PDF da Intensity, (4) PDF da Strong. **Toda a musculação da marca está conferida contra fonte oficial, com foto.**

## A lição principal desta rodada
**O site da Le Forzz publica só 74% do catálogo oficial, e organiza as linhas de um jeito que o fabricante não usa.**

| Linha (como o fabricante organiza) | Site publica | Catálogo PDF | Faltavam |
|---|---|---|---|
| Zenith | 18 | **21** | 3 |
| Intensity (só bateria de peso) | 11 | **25** | **14** |
| Standard (anilheiro, bancos, racks) | 20 | **27** | 7 |
| Strong (iso-lateral + glute building) | 21 | **21** | 0 |
| **Total** | **70** | **94** | **24** |

Em compensação, **onde as duas fontes se cruzam elas batem**: das 70 máquinas que aparecem nos dois lugares, medida e bateria de peso são idênticas em todas. O site erra por **omissão**, não por dado errado — com uma única exceção (a panturrilha sentado, abaixo).

## Entregas
- `M4_LeForzz_catalogo_completo_2026-08-18.xlsx` — abas **Catálogo** (94 linhas), **Resumo**, **Achados**
- `M4_LeForzz_catalogo_visual.html` — grade com foto de todas as 94 e a tabela de achados
- **24 fotos** extraídas dos PDFs e **já subidas no bucket `care-photos`** (ver abaixo)
- *(Arquivos da primeira passada, superados: `M4_LeForzz_conferencia_2026-08-18.xlsx` e `..._visual.html`, com 70 linhas.)*

## Método
O site roda em **VTEX** (conta `casadofitness`): os dados saíram da **API pública de catálogo**, que é a mesma fonte da ficha do produto na tela. Depois cada linha foi conferida página a página contra o catálogo PDF oficial que o Gustavo mandou.

Conferências:
1. **Contagem do site batida contra o próprio site** (API de busca inteligente): Zenith 18 · Intensity 31 · Strong 21 = 70. Exato.
2. **Cobertura**: 89 produtos Le Forzz no site (84 musculação + 5 cardio Verse); musculação = 18+31+21+14 (Konnect) = 84. Nenhuma órfã.
3. **Impressão digital SHA-256** do conjunto extraído, calculada no navegador e recalculada no arquivo transcrito — bateram (`acea0e0ae2219fc5`). Zero erro de transcrição em 70 linhas × 12 campos.
4. **70/70 fotos e 70/70 páginas de produto** do site respondem 200.
5. **Depois de gravar**, MD5 da base × arquivo local: `45c426eab8da8d03d6a311ed701cfb35` (rodada do site) e `36eca1be40c9325f55fe543543051589` (catálogo final de 94, 14 campos). Batem nos dois lados, incluindo os vínculos de grupo muscular.
6. **Contagem final por linha batida contra os três PDFs**: 21 + 25 + 27 + 21 = 94. Exato.
7. **Conferência visual das 24 fotos novas**: contact sheet com foto + código + nome, olhada uma a uma antes de dar por fechado. Nenhuma foto no código errado.

## O que está gravado

**94 produtos · 2 marcas · 4 linhas · 100% com foto.**

| | |
|---|---|
| Le Forzz musculação | **73** (Zenith 21 · Intensity 25 · Standard 6 · Strong 21) |
| Le Forzz peso livre | **21** (todos Standard) |
| Catálogo total | 522 → **616** |

Estado final: **0** sem grupo muscular (fora os 3 racks de armazenagem, que por convenção não têm) · **0** sem medida · **0** sem código · **0** sem linha · **0** sem foto · **0** código duplicado · **0** foto repetida entre produtos.

### A decisão de estrutura: a linha Standard
O site chama de **Intensity** tudo que tem código `LFI-`. O fabricante não: nos catálogos oficiais, **Intensity** é só a família de bateria de peso, e crossovers, Smith, racks, bancos, leg press 45 e hack squat formam a linha **Standard** — que aparece dentro do catálogo da Strong, não do da Intensity. **Decisão do Gustavo: seguir o fabricante.** Os 27 equipamentos foram movidos para uma linha `Standard` nova (6 musculação + 21 peso livre), e a navegação marca → linha → modelo do pátio passou a espelhar o catálogo que o vendedor da Le Forzz usa.

### Regras de preenchimento
- **Setor** — bancos, suportes, racks e Smith entram como **peso livre**; mesma régua da Nautilus e da Total Health. São 21. Decisão do Gustavo.
- **Tipo de carga** — `Com placas` = **bateria** (49) · `Com anilhas` = **anilheiro** (24) · peso livre **sem carga** (21).
- **Medida** — ⚠️ **nenhuma das quatro fontes rotula os eixos.** Site e os três PDFs trazem só "Dimensões" e três números em metros. Leitura adotada: **C × L × A**, sustentada por (a) o terceiro número sempre coerente com altura — nos bancos cai para 0,38–0,48 m, nas 25 Intensity de bateria é 1,65 m em 24 delas (altura da torre); (b) no Cable Crossover o primeiro número é 4,14 m, o vão do equipamento. Comprimento = 1º, largura = 2º; altura vai nas observações. **É a única suposição não confirmada da rodada.**
- **Grupo muscular** — "Braços" do fabricante vira Bíceps e/ou Tríceps conforme a máquina; estação multifuncional e Smith entram como **Multi**; adutora e abdutora como **Adutores/Abdutores + Pernas** (padrão Nautilus); racks de armazenagem ficam **sem grupo**, igual Nautilus, Life Fitness e Hammer. 26 dos 70 do site tiveram o grupo ajustado, com justificativa registrada.
- **Conjugado** — 5: `LFI-002AC-V2` e `LFZ-002A` (Pec Fly / Rear Delt), `LFI-008-V2` e `LFZ-008` (Assisted Chin / Dip), `LFI-018-V2` (Adductor | Abductor).
- **Sistema de seleção** — nulo. A Le Forzz usa pino seletor comum, mas o campo só está preenchido na Nautilus (Lock N Load®).
- **Preço** — não gravado, por decisão do Gustavo.
- **Nome** — curto em português no principal, nome em inglês do fabricante no secundário (padrão Nautilus).
- **Observações** — `notes` carrega modelo do fabricante, sistema, peso do equipamento, bateria de peso, carga máxima, **altura**, ajustes, garantia e a origem do dado.
- **Garantia** — os PDFs dão o detalhe que o site resume como "até 7 anos", e **ele muda por linha**: Zenith dá 2 anos em pesos, guias e polias; Intensity dá 1 ano nos mesmos itens. Estrutura é 7 anos nas duas.

---

## As 24 máquinas que só existem no catálogo PDF

**Zenith (3)** — `LFZ-003A` Elevação Lateral · `LFZ-008` Graviton · `LFZ-014` Cadeira Extensora.

**Intensity (14)** — `LFI-003-V2` Desenvolvimento de Ombro · `LFI-003A-V2` Elevação Lateral · `LFI-006A-V2` Rosca Bíceps Unilateral · `LFI-007-V2` Tríceps · `LFI-009-V2` Lombar · `LFI-010-V2` Abdominal · `LFI-011-V2` Rotary Torso · `LFI-013A-V2` Mesa Flexora · `LFI-014-V2` Cadeira Extensora · `LFI-015-V2` Leg Press · `LFI-016-V2` Apolete · `LFI-016A-V2` Glúteo Máquina · `LFI-017-V2` Panturrilha · `LFI-018-V2` Adutora/Abdutora.

**Standard (7)** — `LFI-004AH-V2` Hack Squat · `LFI-023A` Banco Supino Reto · `LFI-024A` Banco Supino Declinado · `LFI-025A` Banco Supino Inclinado · `LFI-030` Suporte de Halteres · `LFI-041` Suporte de Anilhas · `LFI-039` Suporte de Barras.

### Como as fotos dessas 24 entraram (18/08/2026)
Elas não existem no site, então a foto veio do próprio PDF: recorte da região da imagem em 200 dpi, fundo do catálogo trocado por branco (tolerância curta, sem tocar na máquina), redimensionado para 900 px e salvo em JPEG q84 — ~55 KB cada.

O upload foi feito **pelo navegador do Gustavo**, logado no M4: os 24 arquivos entraram num `input type=file` criado na página e subiram para o bucket privado `care-photos` pela API de storage, com a sessão dele. **Caminho no mesmo padrão das outras 80** (`products/<epoch>-<rand6>.jpg`), então o `carePhotoPath` do Care e o assinador em lote do Pátio funcionam sem mudança nenhuma de código.

Por que não deu para fazer de outro jeito: o ambiente do assistente **não tem saída de rede**, e o `photo_url` não aceita data URI — o `usePatioFoto` só resolve `https://` ou caminho de bucket, qualquer outra coisa cai no placeholder com o código.

## Achados

| Situação | Item | O que é |
|---|---|---|
| ✅ **Resolvido** | `LFI-029` Panturrilha Sentado | O site publicava 2,00 × 1,76 × 1,73 m e modelo "Hack Squat Standard" — **medida e modelo do V-Squat/Hack Squat `LFI-004AH-V2`**, que o site não publica. O PDF da Strong deu a medida certa: **1,36 × 0,74 × 0,79 m**, coerente com os 52 kg. Corrigido. |
| ✅ **Resolvido** | `LFZ-016A` Glúteo Kickback | Referência do site dizia LFZ-016; nome, URL e foto diziam LFZ-016A. O PDF confirma **LFZ-016A**. Corrigido; nome comercial é Glúteo 4 Apoios. |
| ✅ **Falso alarme** | `LFS-002` e `LFS-018` | A medida idêntica (1,98 × 1,97 × 1,75 m) em máquinas diferentes está no catálogo oficial. Não é erro do site. |
| ✅ **Resolvido** | `LFI-012-V2` | O site não publica o campo Modelo; o PDF publica: Lat Pull Down. |
| ⚠️ **Erro do site** | `LFI-037` Banco Ajustável | Site publica modelo "Olympic Incline Bench Standard"; o PDF confirma que é o Multi Adjustable Bench / Banco Regulável (0 a 85°). |
| ⚠️ **Erro do site** | `LFI-028` | O site escreve "Prancha Abdo**n**inal" no nome e na URL. O PDF escreve certo. |
| ⚠️ **Da fábrica** | `LFI-020` e `LFI-021` | Raízes de código repetidas em três e dois produtos diferentes. O PDF repete as mesmas raízes — é da fábrica, não do site. |
| 🔴 **Divergência aberta** | `LFG-311` V Squat | Site: "Limite de Peso 150 kg". PDF: "Carga Máxima 200 kg". Conferir com a fábrica. |
| 🔴 **Em aberto** | Todas | **Ordem das medidas** — nenhuma fonte rotula os eixos. Ver acima. |
| ▫️ Erro de texto | `LFZ-019` | Descrição do PDF diz "região posterior de coxa"; abdutora trabalha a face externa. Sem efeito no cadastro. |
| ▫️ Erro de texto | `LFI-006A-V2`, `LFI-015-V2` | Descrições do PDF copiadas do Pec Fly \| Rear Delt. Sem efeito no cadastro. |
| ▫️ Erro de texto | `LFZ-014` | Índice do PDF imprime "LFZ-01A"; a ficha diz LFZ-014. Gravado LFZ-014. |
| ▫️ Não existe | `LFZ-005` | Não aparece no site nem no PDF. Código provavelmente nunca usado. |

## O que ficou de fora, e por quê
- **Konnect (14 produtos)** — fora do escopo. As fichas Konnect no site não publicam Linha, Tipo nem Grupo Muscular, só dimensão e peso; uma rodada da Konnect vai precisar do PDF ou de leitura da descrição item a item.
- **Verse (5 de cardio)** — Runverse, B-Verse, R-Verse, E-Verse, Climbverse. Ficha rica (painel touch, conectividade, motor, potência, velocidade, inclinação, limite de peso). Entram numa rodada de cardio.
- **Starke (2 acessórios)** — outra marca dentro da mesma loja.

## Estado do catálogo depois desta rodada
**616 produtos.** A Le Forzz entra com 94 e vira a **terceira maior marca** do catálogo, atrás de Total Health e Nautilus. É a primeira marca do catálogo com **100% de foto, medida, código e grupo muscular**.

## Próximo passo
- Perguntar à Le Forzz: ordem dos eixos da medida, e a carga máxima do V-Squat.
- Konnect e Verse, se o Gustavo quiser fechar a marca — pedir os PDFs, que provou-se serem mais completos que o site.
- Marcas do parque ainda sem varredura: Movement (cardio), Cimerian, Buckler, EvoGear.

