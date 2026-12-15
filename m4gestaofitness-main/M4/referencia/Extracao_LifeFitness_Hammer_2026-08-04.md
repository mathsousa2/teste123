---
tipo: referencia
area: care
---

# Extração Life Fitness / Hammer Strength — fechamento

Atualizado em 2026-08-05. Substitui a versão de 04/08.

## Resultado

| | |
|---|---|
| Analisados | 200 |
| **A gravar** | **150** |
| Pendentes (sem medida confiável) | 8 |
| Duplicados barrados | 4 |
| Já no Care | 38 |

Arquivos: `M4_LifeFitness_conferencia_final.html`, `M4_LifeFitness_final_2026-08-05.xlsx`.

## Regra da medida (definida com o Gustavo)

1. A ficha **brasileira** manda.
2. O **cm** publicado no Brasil só vale quando confere com a **polegada** da própria ficha.
3. Quando as duas brigam, o site **australiano desempata** — ele é auditor, não fonte.
4. Sem ficha brasileira, entra a medida australiana (48 casos, marcados em amarelo).

Origem final: BR 100 · BR com desempate 2 · AU 48.

## Regra do setor (extraída do próprio Care)

**Toda máquina é `musculacao`** — seletorizada *e* plate loaded. Os 8 itens plate loaded
que já estavam no Care (HSLLP, IL-HR, IL-IP, IL-KLC, IL-ROW, PL-BSQ, PL-GLD, PL-GRIP)
estão todos em musculação.

**`peso_livre` é só** banco, rack, suporte de anilha/halter, plataforma e armário —
inclusive banco abdominal, glute ham, paralela e banco scott, que os fabricantes
vendem na linha de bancos.

## Regra do grupo muscular (extraída do próprio Care)

Item de `peso_livre` **não leva grupo**. Conferido: os 60 itens de peso livre já
cadastrados estão todos sem grupo, incluindo "Adjustable Abdominal Bench",
"Glute Ham", "Pull-Up/Dip/Leg Raise" e "Seated Preacher Curl".

Abdutora/adutora usa **Pernas**, não "Adutores/Abdutores" — é o que o SS-HAA já
cadastrado usa (a etiqueta Adutores/Abdutores só aparece 1× no banco inteiro).

## Códigos regionais — 4 duplicados barrados

O site australiano usa código diferente do brasileiro para o mesmo equipamento.
Comparação só por string de código não pega; foi preciso cruzar por medida.

| Código AU | É o mesmo que | Prova |
|---|---|---|
| `MTSLE` | `LUTA` (no Care) | a ficha pt-br da MTS Iso-Lateral Leg Extension publica "Código do produto: **LUTA**"; 122 × 145 nos dois |
| `HS-LLP` | `HSLLP` (no Care) | ficha pt-br publica HSLLP; 241 × 165 nos dois |
| `PL-BSQD` | `PL-BSQ` (no Care) | ficha pt-br publica PL-BSQ e a própria URL australiana é `/belt-squat-pl-bsq/`; 198 × 160 nos dois |
| `LBR-FS` | `OP-FS` (no Care) | Flexibility Trainer aparece duas vezes no catálogo, como Axiom e como banco; 54" × 23" × 43" nos dois |

Já confirmado antes: `PH-OPxx` (AU) = `OP-xx` (BR) — prefixo regional.

## Pendentes — 8

Não entram. Gravar com chute aqui é exatamente o risco de comprar a máquina errada.

- **OP-FLY** — a ficha brasileira se contradiz: 61" × 75" dá 155 × 190 cm, mas a
  própria ficha publica 193 × 198 cm (que corresponde a 76" × 78"). 38 cm de
  diferença em um eixo e não existe ficha australiana para desempatar.
- **LBR-OW** — os dois sites só publicam medida *relativa*: "acrescenta 71 cm de
  comprimento e 43 cm de largura ao banco olímpico". 71 × 43 não é a pegada.
- 6 racks sem dimensão em nenhum dos dois sites: `HDW-HR`, `HDW-SQST`,
  `HDW-HHCR-SS`, `HDW-PR-6P-FBC`, `HDW-PR-6P-PBC`, `HDU-4X14 RIG-STRD-HWC`.

## Fichas com defeito encontradas (e como foram resolvidas)

- **MTSIP** — a ficha brasileira erra só a **altura** (296 em vez de 196).
  Comprimento e largura conferem em polegada e em cm, e a AU confirma 102 × 173. **Entra.**
- **MTSCP** — a polegada BR diz 67" (170 cm) mas a ficha publica 102 × 173 e a AU
  confirma 173 (68"). O cm venceu.
- **SS-CPX** — o bloco em cm foi copiado do SS-CP (110 × 140). A polegada
  43,2" × 59,5" dá 110 × **151**, confirmado pela AU. A polegada venceu.
- **MTSSP** — cm BR publica 155 × 158, mas a polegada 45" × 62" dá 114 × 157 e a AU
  confirma. Já estava no Care em 115 × 158, correto.

## Conferência contra o Care — nada para corrigir

- **OP-LE**: Care tem 185 × 102. A ficha pt-br confirma (73" × 40" × 53" = 185 × 102 × 135).
  O site australiano publica 139 × 104 — **a AU é que está errada**. O Care está certo.
- **OP-LR**: Care tem 200 × 89, que é o cm publicado no Brasil. A polegada da ficha
  diz 81" (206). Diferença de 6 cm; mantido o do Care.

## Fonte

- Fonte: `lifefitness.com/pt-br/catalog/forca/...` (`/seletorizado/`, `/plate-loaded/`, `/benches/`)
- Auditor: `lifefitness.com.au/product/...`
- `www.lifefitness.com` bloqueia leitura automática ("Javascript is required") — o pt-br
  foi lido pelo Chrome.

