---
tipo: referencia
area: care
---

# Extração do catálogo Total Health — 04/08/2026

> Primeira rodada da varredura das URLs dos fabricantes (trabalho aberto registrado em `Documento_Bruto.md`, S118).
> Escopo: **Total Health, incluindo cardio**. As outras 8 marcas seguem pendentes.
> **Status: concluída e gravada no Care em 04/08/2026, com aprovação do Gustavo.** O catálogo Total Health foi de **61 para 163 produtos**, sem nenhum campo obrigatório em aberto.

## Entregas
- `M4_TotalHealth_conferencia_2026-08-04.xlsx` — abas **Conferência** (166 linhas), **Resumo**, **Achados**
- `M4_TotalHealth_conferencia_visual.html` — grade de cartões com foto + código legível (artefato `th-conferencia-visual`)

## Método da varredura
1. Partiu das **60 URLs da Total Health cadastradas no Care**.
2. Do site: 12 páginas de listagem (Total Strength, RRX Premium, RRF, Bancos e Hacks, Peso Livre, Powerlifting, Total Access, Estações, Máquinas e as 5 de cardio) + 6 páginas por grupo muscular. Paginação `?pagina=N`; algumas categorias com 12 itens/página, outras 16.
3. **164 URLs de produto únicas.** Cada uma aberta individualmente. Zero falhas de carregamento.
4. Por produto, da própria página: nome, código, linha (breadcrumb), medida (`Dimensão (C x L x H)`), foto principal e, na segunda passada, os campos CARGA e PESO.
5. Cruzamento por **código de fabricante**.
6. Os 6 achados de gravidade alta foram re-verificados por um segundo agente instruído a refutá-los. **6/6 confirmados.**

## Erros que a varredura expôs no cadastro (todos já corrigidos pelo Gustavo)
| Código | Achado | Situação |
|---|---|---|
| **606RX → 806RX** | O código 606RX não existe no site — `606RXS`/`606RRF` são **flexoras deitadas**. O Smith Press é `806RX`, medida 121 × 214 idêntica à do Care. Dígito trocado; pedido por 606RX poderia vir flexora. | corrigido |
| **503RX** | O código é do **Scott Bench** (98 × 60); a URL cadastrada apontava para a Biceps Arm Curl Machine (`502RRF`, 133 × 116); a medida do Care não batia com nenhuma das duas. | corrigido para o Scott Bench |
| **646RRX · 658RXS · 680RXS** | Estavam sem medida. Site: 80 × 65 · 200 × 115 · 190 × 180. | preenchidos |
| **806RRX** | URL antiga `/produto/160/smith-inclinado`. | padronizada |
| **637RXS** | Marcado DIVERGE, mas **o Care estava certo** — os 75 cm de largura são erro do site, corrigido em 12/07 pela referência da LF Insignia. | mantido em 218 × 162 |

**⚠️ Ainda com a medida antiga, por decisão não registrada:** `643RXS` Glute Drive PRÓ (Care 160 × 155, site 185 × 170 — o 160 × 155 é a medida do Glute Drive comum), `670RXS` Squat Pendulum PRÓ (Care 240 × 125, site 260 × 140 — o 240 × 125 é a do Squat Pendulum comum) e `714RXS` Paralela (Care 125 × 75, site 135 × 75).

## Erros do próprio site (conferir com a fábrica)
- `635RXS` × `645RXS` — Belt Squat e Belt Squat **Compact** publicam a mesma medida (200 × 157 × 155), com pesos diferentes (220 kg × 200 kg).
- `418RRX` — Smith Dual System Decline publica 418RRX, mas todas as fotos da galeria têm arquivo `417rrx-*` (código do Upper).
- `652RXS` — código impresso 652RXS, arquivo da foto `652rrx-1.jpg`.
- `830RXS` — quebra a numeração da família Seated Row (RRF=380, Access=381). Página também sem foto.
- `302RRX` — altura de 55 cm para uma barra dorsal em pé; provável troca de eixos na ficha.
- `307RRF` — URL `/lat-pulldown-machine-puxada-baixa` para uma página de Low Row. Slug errado, dado certo.
- `624RRX` — CARGA 110 kg maior que o PESO 90 kg da própria máquina.

## O que foi gravado no Care (04/08/2026)

**102 produtos novos · 8 linhas novas · 84 vínculos de grupo muscular.** Nenhum código duplicado.

| | antes | depois |
|---|---|---|
| Musculação | 48 | **125** |
| Peso livre | 12 | **19** |
| Cardio | 1 | **19** |
| **Total Total Health** | **61** | **163** |

Estado final do cadastro: **0** produtos de musculação sem grupo muscular · **0** sem tipo de carga · **0** sem medida · **3** sem foto (os que o site publica com placeholder: `429RXS`, `429RRF`, `830RXS`).

Distribuição por grupo muscular: Pernas 55 · Costas 27 · Peito 17 · Multi 17 · Ombros 9 · Glúteos 6 · Tríceps 4 · Bíceps 3 · Abdômen 3 · Panturrilha 2.

**Linhas criadas:** `Total Access`, `Estações`, `Powerlifting` (musculação) · `Esteiras`, `Elípticos`, `Bicicletas Ergométricas`, `Bicicletas Spinning`, `Escadas` (cardio).

### Regras de preenchimento usadas
- **Setor** — a categoria "Bancos e Hacks" do site vira `peso_livre`; "Cardio" vira `cardio`; o resto vira `musculacao`. Regra derivada do cadastro que já existia: bate com os 12 `peso_livre` anteriores, 12 de 12.
- **Grupo muscular, 58 dos 77** — veio das **páginas de categoria por grupo do próprio fabricante** (`/aparelhos-de-academia-para-costas`, `/ombro`, `/abdomen`, `/braco`, `/perna`, `/peito`). Classificação do fabricante, não julgamento. Onde o site diz "Braço", o nome do produto resolve entre Bíceps e Tríceps.
- **Grupo muscular, os 19 restantes** — o site não os classificou. Preenchidos por **precedente do próprio cadastro do Gustavo**, aprovados por ele item a item. Convenções aplicadas: Cross Over e estações → `Multi`; Smith → `Multi` (+ `Pernas` nos retos, + `Peito` no declinado); puxada/remada → `Costas`; abdutora/adutora → `Pernas` (o cadastro não usa o subgrupo Adutores/Abdutores); glúteo → `Glúteos + Pernas`. Julgamentos explicitamente confirmados: `690RXS` Monolift → Pernas · `450RXS` Squat Bench Press Dória → Multi + Pernas + Peito · `640RRX` Squat Station → Multi + Pernas · `417RRX` Smith Upper → Multi · `418RRX` Smith Decline → Multi + Peito · `804RRF` Graviton → Costas + Tríceps.
- **Tipo de carga** — ⚠️ **o campo CARGA do site NÃO significa bateria de placas.** Em 8 produtos a CARGA em kg é maior que o peso da própria máquina (Monolift "500 kg" pesando 225 kg): ali é capacidade máxima de anilhas. O que decidiu foi a **linha**: `RRF`, `RRX Premium`, `Total Access` e `Estações` são `bateria`; `RRX`, `Peso Livre`, `Total Strength` e `Powerlifting` são `anilheiro`. Essa regra bate com o cadastro anterior em 48 de 48, e concorda com a razão CARGA/PESO em 78 de 78 novos — duas evidências independentes, mesma resposta.
- **Foto** — só a da página daquele código exato. Nenhuma buscada por semelhança de nome.
- **Cardio** — `electric` e `voltage` só onde a ficha publica. As bikes eletromagnéticas (`34.LCD7`, `35.LCD7`, `85.LCD10`) ficaram com `electric` nulo: a página não diz se são autogeradoras.
- Todos entraram com `approved_at` preenchido, ou seja, já valendo no catálogo — não foram para o inbox de pendentes.

### Segurados de propósito (2 produtos, não gravados) — pendência real
- **`301RX` Back Extension / Extensor Lombar** — é quase certamente o **Banco Romano** que já está no Care sem código: mesma medida (132 × 79) e a foto que o Care já usa é literalmente o arquivo da página do 301RX. Gravar criaria duplicata no catálogo de compra. Falta confirmar e completar o registro existente com código e URL.
- **`10441` Total Cross Opcional** — a página mostra 10441 no bloco do produto e **10440 na ficha técnica**, com specs idênticas às do Total Cross. Sem saber se é máquina ou acessório, não entrou.

### Nota sobre a interface (para quem for editar depois)
Catálogo em **Care → Equipamentos → aba "Catálogo de máquinas"**. A busca aceita código do fabricante. Clicar no card abre "Editar produto"; a seção chama-se **"Agrupamento muscular (um ou mais)"** e só aparece quando o Tipo é Musculação. Clicar num grupo pai **não** marca os filhos — só os revela. **Não existe edição em lote.** A RLS só deixa `admin` gravar (gerente vê os botões e toma erro no salvar). Ao salvar um produto de musculação o form exige nome, tipo, marca, modelo, **carga** e ≥1 agrupamento — por isso todos os 102 entraram já com carga preenchida.

## Próximo passo
As 8 marcas restantes, por tamanho no parque: **Hammer Strength** (30, lifefitness.com, precisa de JS), **Nautilus** (14, corehandf.com), **Life Fitness** (12), **Movement** (6, cardio), **Cybex** (4), **Cimerian** (4), **Buckler** (3), **EvoGear** (2).

