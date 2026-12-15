---
data: 2026-09-26T03:00:00Z
titulo: Vila Prudente — recepção e academia recuam juntas (meia farmácia e farmácia toda); corrige a leitura do «alinhe»
estado: APLICADO E CONFERIDO, falta publicar
---

- **Corrige o registro `2026-09-26_0254`** — lá, a versão `esquina-alinhada` (academia recuada 6,43 m) aparece como a interpretação do pedido "alinhe a academia com a recepção". O Gustavo contestou: "eu falei pra recuar até metade da farmácia, por que não recuou 7,675 ao invés de 6,43?". Pediu "uma simulação recuando a recepção e academia em 7,675 e também recuando tudo".
- ⚠️ **Erro meu registrado** — para alinhar academia e recepção, dava para trazer a academia até a recepção (6,43 m) ou levar a recepção até a academia (7,675 m). Escolhi a primeira pela frase "deixando a academia mais para frente" e **substituí** a versão de meia farmácia sem perguntar. Isso descartou a medida que ele tinha pedido. **Lição:** quando um pedido novo pode desfazer um parâmetro que o Gustavo fixou antes, perguntar antes de trocar, ou manter as duas versões.
- ⚠️ **Interpretação de "recuando tudo"** — li como o par que ele pediu antes ("metade da farmácia / farmácia toda"): recepção e academia recuam os 15,35 m. A outra leitura possível é recuar também a farmácia, o prédio inteiro. Não foi simulada e fica a confirmar.

#### Versões novas em `VERSOES` (`src/lib/projetos/vilaprudente.ts`)

- **`esquina-meia-junto` — recepção e academia recuam 7,675 m** (fachada em y 12,675):
  - A recepção vai para y 12,675–20,35 e fica com **8,97 × 7,68 m = 69 m²** (era 80). Os fundos param em 20,35, onde começa a fileira de vagas. Manter 80 m² custaria 4 vagas.
  - O pilar (24,7; 12,45) cairia 22 cm na frente da fachada e desce para y 12,7.
  - **Andar: 710 m²** (1.420 m² nos dois). **Vagas: 52 · 45 livres · 7 travadas**, iguais às da versão alinhada.
- **`esquina-toda-junto` — recepção e academia recuam 15,35 m** (fachada em y 20,35):
  - A recepção tem de ficar debaixo da academia para a escada e os elevadores subirem. O único lugar que não fecha o corredor de y 24,85 é a fileira de vagas atrás dela: **8,97 × 4,50 m = 40 m²**, e saem 4 vagas (x 14,6 · 16,8 · 19 · 21,2 em y 20,35).
  - O pátio da frente (15,35 m de fundo) vira estacionamento, como em `sem-corredor`: corredor de 6,35 m (x 16,03–25, y 9,5) saindo da entrada, com 2 fileiras de 4 vagas livres.
  - Pilares de x 24,7: os de y 5,05 e 12,45 saem (não há nada em cima). O de y 20,05 vai para 20,4.
  - **Andar: 526 m²** (1.052 m² nos dois). **Vagas: 56 · 49 livres · 7 travadas.**
  - ⚠️ 40 m² de recepção com escada e elevadores precisa ser validado.
- **Textos da recepção agora calculados** — `NUMEROS` "Recepção", `MEDIDAS.ct` "Recepção da academia", "Recuo da recepção" e "Lateral exposta", e as cotas e o rótulo da recepção em `cena.ts`. Antes estavam fixos em 8,97 × 8,92 m / 80 m² / 6,43 m.
- **Conferência** — `tsc` limpo. Contagens e colisões por script: as únicas sobreposições continuam sendo os 2 pilares do fundo. Render headless das duas versões.
- ⚠️ **Nada commitado.** A página `/projetos/vilaprudentemeiaesquina` continua apontando para `esquina-alinhada` (6,43 m). Trocar para `esquina-meia-junto` se o Gustavo escolher essa.
