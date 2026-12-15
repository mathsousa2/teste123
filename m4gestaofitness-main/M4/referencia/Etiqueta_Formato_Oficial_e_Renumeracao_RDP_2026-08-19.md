---
tipo: referencia
area: care
---

# M4 Care › Etiqueta — formato OFICIAL fechado + renumeração da RDP

> 19/08/2026. Fecha a pendência de tamanho que estava aberta desde a S33 (50×80 vs 55×85).
> **Decisão: 55 × 80 mm.** Arquivo de referência: `M4Care_RDP_177_etiquetas_CMYK.pdf` (177 páginas).

## 1. Especificação medida do arquivo oficial

Medida por dentro (geometria vetorial + render a 600 dpi), não estimada.

**Página** — 57,4 × 82,4 mm = arte **55 × 80 mm** + **1,2 mm de sangria** por lado. Uma etiqueta por página.

**Cores (CMYK)** — âmbar `C1 M37 Y100 K0` · preto rico `C40 M30 Y30 K100` · branco `C0 M0 Y0 K0` ·
magenta de corte `M100`. O âmbar é o da gráfica (aquele `C1 M37 Y100 K0` da S94), não o nosso antigo.

**Camadas** (mm, origem no canto superior esquerdo):

| # | Elemento | Geometria | Acabamento |
|---|---|---|---|
| 1 | Moldura âmbar | (0, 0, 57,4 × 82,4) r 6,4 | preenchida; cantos ficam brancos |
| 2 | Linha de corte | (1,2, 1,2, 55 × 80) | contorno 0,25 pt magenta puro |
| 3 | Painel preto | (2,41, 2,41, 52,58 × 77,56) r ≈ 4,2 | preto rico |
| 4 | Selo do ícone | (14,9, 6,44, 6,46 × 6,46) | contorno 1,134 pt âmbar + chave |
| 4b | "M4 Care" | à direita do selo | Poppins Bold · "M4 " branco, "Care" âmbar |
| 5 | Painel do QR | (6,60, 15,79, 44,16 × 44,11) r ≈ 2,65 | branco |
| 6 | QR | 33 × 33 módulos · módulo 1,1263 mm (37,17 mm) | preto rico, centralizado |
| 7 | Número | base y = 69,68 · centralizado | Poppins Bold 27 pt âmbar |
| 8 | Nome | base y = 77,22 · centralizado | Poppins Bold 12,23 pt branco |

Nome encolhe se passar de **46,4 mm** de largura. Número sempre com 3 dígitos (`007`).

## 2. ⭐ O QR usa a forma COMPACTA — descoberta que quase passou batida

Decodifiquei os 177 QRs do arquivo oficial. Nenhum usa o código canônico:

```
https://m4gestaofitness.com.br/care/m/RDP128     ← é isto que está colado nas máquinas
https://m4gestaofitness.com.br/care/m/RDP-MAQ-128  ← NÃO é isto
```

É intencional — encurtar o link derruba o QR para 33 módulos, que é o que cabe legível nos
44 mm do painel. O `parseMachineCode` já aceita as três formas e documenta a compacta como
"impresso nas etiquetas físicas". **Quem regerar etiqueta com o código canônico quebra o padrão**
(QR maior, arte diferente da que já está na parede).

Correção de erro: **Q (25%)**. Com esse link dá os mesmos 33 módulos e sobra tolerância a risco
e álcool — o oficial provavelmente usou M; Q é gratuito em tamanho e melhor em campo.

## 3. ⚠️ A extração da Movement quebrou o nome de 13 etiquetas

O arquivo oficial imprimiu `Bicicleta Vertical`, `Elíptico`, `Bike Spinning`. Depois disso, a
importação do site da Movement (18/08) renomeou os produtos para `Bicicleta Profissional Vertical
LXU G4`, `Elíptico Profissional RTE`, `Bicicleta Spinning Tour` — e como esses produtos estavam
**sem `label_name`**, a etiqueta passou a herdar o nome comercial inteiro. Quem reimprimisse hoje
receberia uma etiqueta diferente da colada na máquina, com 38 caracteres no lugar de 18.

**Corrigido** — `label_name` gravado nos quatro produtos, restaurando o texto do arquivo oficial:

| Produto | label_name | Máquinas |
|---|---|---|
| Bicicleta Profissional Vertical LXU G4 | **Bicicleta Vertical** | 170–172, 179 |
| Elíptico Profissional RTE | **Elíptico** | 163–166 |
| Bicicleta Spinning Tour | **Bike Spinning** | 173–177 |
| AB Board (Banco Abdominal) EQL701RX | **Banco Abdominal** | 178 |

**Regra que fica**: renomear produto no catálogo **não pode** mudar a etiqueta de máquina já
impressa. Sempre que uma importação trocar o nome de um produto que tem máquina em campo,
gravar o texto antigo em `label_name` antes. Vale para as próximas extrações (Buckler, EvoGear).

Também corrigido o acento: `Triceps Mergulho` → **Tríceps Mergulho** (mesmo caso de `TrÍceps
Scott` e `Eliptico` na S95).

## 4. Renumeração da RDP — 180 → 179 máquinas

Pedido do Gustavo: a 128 (Banco Regulável) entrou a mais e sai permanentemente; as três máquinas
novas assumem os números liberados.

| Antes | Depois | Máquina |
|---|---|---|
| 128 | **removida** | Banco Regulável (sem histórico — 0 eventos, 0 ocorrências) |
| 178 | **128** | Tríceps Mergulho |
| 179 | **178** | AB Board / Banco Abdominal |
| 181 | **179** | Bicicleta Vertical |

⚠️ **Desvio consciente do pedido**: o Gustavo pediu `181 → 180`. Mas **o 180 nunca existiu** —
as três máquinas novas entraram como 178, 179 e 181, com o 180 vago. Aplicar 181→180 deixaria o
**179 vazio**, criando exatamente o buraco que a operação toda existe para evitar. Levei para 179.
Resultado conferido: **1 a 179 corrido, 179 máquinas, zero buracos**. Reverter para 180 é um
comando, se ele preferir reservar o 179.

⚠️ **Blocos**: o Tríceps Mergulho é musculação e foi ocupar o 128, que fica dentro do bloco de
**bancos e suportes (108–132)**. O mapa de blocos da S95 (bateria 001–061 · anilheiro 062–107 ·
bancos e suportes 108–132 · cardio 133–177) agora tem **uma exceção**, e o bloco de cardio ganhou
dois vizinhos de outro tipo no fim (178 banco, 179 bike). Foi a troca escolhida: uma exceção no
mapa em vez de reimprimir dezenas de etiquetas.

## 5. Entregas

- **PDF das três etiquetas novas** (128 · 178 · 179) no formato oficial, CMYK, QRs conferidos por
  decodificação — os três abrem o link certo.
- **Gerador reconstruído** (`etiqueta.py`): usa uma página do arquivo oficial como template
  vetorial — moldura, linha de corte, painel e cabeçalho vêm do próprio arquivo aprovado — e
  sobrepõe só QR, número e nome. Validado regerando a etiqueta 170 e comparando pixel a pixel
  com a página 170 do oficial: **0,56 % de diferença fora do QR**, só antialiasing de contorno
  de glifo. Número e nome com bounding box idêntico ao milésimo.
- **Spec enviada ao Lovable** para o gerador dentro do app passar a produzir esse mesmo formato.

