---
tipo: referencia
area: care
---

# M4 Care — Etiqueta de equipamento · ESPECIFICAÇÃO 100% PANTONE

**Arte:** adesivo de identificação de máquina (número + QR)
**Formato final:** 55 × 80 mm · cantos arredondados r 5,4 mm · sangria 3 mm
**Material:** vinil adesivo branco (laminação fosca opcional)
**Corte:** kiss-cut no contorno arredondado
**Tiragem inicial:** 175 unidades (unidade Rio das Pedras) — dados variáveis

> **Revisão 27/07/2026:** a Tinta 2 foi corrigida de **Black 6 C** para **Black 7 C**.
> O Black 6 C é o mais escuro do leque, mas é um preto **frio (azulado)**, e o preto da marca é
> **quente**. Na simulação lado a lado a peça inteira puxava para o azul. O Black 7 C é quente e,
> com **dupla passagem**, chega à densidade necessária (ΔE 0,8 contra a arte original).
> Onde este documento dizia Black 6 C, leia **Black 7 C**.

---

## CORES — 2 TINTAS SPOT, SEM CMYK

| # | Onde aplica | Tinta | Cobertura |
|---|---|---|---|
| **Tinta 1** | Moldura da borda (0,6 mm), texto "Care", borda do selo (0,4 mm), número grande | **PANTONE 143 C** | chapado 100% |
| **Tinta 2** | Fundo da etiqueta, fundo do selo, módulos do QR | **PANTONE Black 7 C** — **imprimir em DUPLA PASSAGEM (double hit)** | chapado 100% |
| — | Caixa branca do QR, texto "M4", nome da máquina | **sem tinta** (branco do vinil) | — |

### Por que dupla passagem no preto
O fundo da arte original é um preto muito profundo (L\* ≈ 4). Uma passagem única de qualquer preto
Pantone fica visivelmente mais clara, o que "lava" a peça e reduz o contraste do QR. Com **double
hit** (duas passagens da mesma tinta), o preto atinge densidade equivalente à arte original.
**Não substituir por preto de escala.** Se a gráfica só puder rodar uma passagem, avisar antes —
a peça sairá mais clara que a referência.

### Nenhuma tinta de escala (CMYK) é usada
Toda a arte é composta por áreas chapadas nas 2 tintas acima. Não há degradê, meio-tom,
transparência ou imagem em tom contínuo. Não há necessidade de retícula.

### O selo usa a MESMA tinta do fundo
Na versão de tela o selo da chave é levemente mais claro que o fundo. **Na versão Pantone isso é
descartado**: selo e fundo são a mesma Tinta 2, para a peça fechar em 2 tintas. Não criar uma
terceira tinta nem retícula para o selo.

---

## ESTRUTURA DA ARTE (medidas a partir do topo, dentro dos 55 × 80 mm)

| Elemento | Medida |
|---|---|
| Selo da chave (quadrado com borda) | topo a **5,04 mm** · **6,86 × 6,86 mm** · r 1,86 mm · borda 0,4 mm |
| Texto "M4 Care" | 12,5 pt · Poppins SemiBold (600) · centralizado com o selo |
| Caixa branca do QR | topo a **14,56 mm** · **44,2 × 44,2 mm** · r 2,7 mm · zona de silêncio interna 2,4 mm |
| Número da máquina | topo do glifo a **61,43 mm** · 27 pt · Poppins Bold (700) · Tinta 1 |
| Nome da máquina | topo do glifo a **72,56 mm** · 12,5 pt · Poppins SemiBold (600) · branco · uma linha |
| Moldura da borda | retângulo a 0,3 mm da borda · r 5,2 mm · traço 0,6 mm · Tinta 1 |

**Tipografia:** Poppins (SemiBold 600 e Bold 700) — fonte gratuita do Google Fonts.
Nos arquivos entregues o texto vai **vivo**; se a gráfica preferir, pedir a versão em curvas.

---

## QR CODE — ATENÇÃO

- Cada etiqueta tem um QR **único** (aponta para a ficha da máquina no sistema).
- Conteúdo: `https://m4gestaofitness.com.br/care/m/<CÓDIGO>` — ex.: `.../care/m/RDP-MAQ-002`.
- Correção de erro nível **M**. Versão 4 (33 × 33 módulos) para os códigos atuais.
- Módulo de **1,194 mm** com a caixa de 44,2 mm e a zona de silêncio de 2,4 mm. **Não reduzir a
  zona de silêncio.**
- Imprimir os módulos na **Tinta 2 sobre o branco do vinil**. Não inverter, não aplicar fundo
  colorido atrás do QR, não arredondar os módulos.
- **Impressão de dados variáveis obrigatória**: número, nome e QR mudam a cada etiqueta.
- ⚠️ Serigrafia normalmente **não** faz dados variáveis. Confirmar o processo com a gráfica antes
  de fechar a tiragem.

---

## ARQUIVOS

- **SVG editável** com as camadas nomeadas por tinta: `TINTA-1-AMBAR`, `TINTA-2-PRETO`,
  `QR-TINTA-2`, `BRANCO-SEM-TINTA`, `SANGRIA-TINTA-2` e `TEXTO`. Trocar a cor de uma tinta é
  selecionar a camada e reatribuir — não é preciso refazer a arte.
- **PDF vetorial** 61 × 86 mm (55 × 80 + 3 mm de sangria em cada lado), sem imagem rasterizada.
- Se a gráfica preferir, podem ser entregues as **separações por tinta** (uma chapa por tinta).

---

## REFERÊNCIA DE COR (apenas para conferência em tela — não usar para casar cor)

| Tinta | Pantone | Aproximação em tela |
|---|---|---|
| 1 | PANTONE 143 C | #EEAF30 |
| 2 | PANTONE Black 7 C (dupla passagem) | #0F0C0A |

A cor válida é a do leque Pantone físico, não a da tela. Solicitar **prova impressa no material
definitivo (vinil)** antes de rodar a tiragem completa.

---

*Especificação gerada em 25/07/2026 · revisada em 27/07/2026 · M4 Gestão Fitness*

