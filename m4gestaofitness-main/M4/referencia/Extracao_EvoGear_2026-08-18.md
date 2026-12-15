---
tipo: referencia
area: care
---

# Extração EvoGear → catálogo M4 (care_products)

**Data:** 18/08/2026
**Fonte:** evogear.com.br (site institucional, plataforma Duda)
**Resultado:** **281 produtos** da marca EvoGear no catálogo M4 (antes eram 2).

---

## 1. O problema desta marca: quase nada de medida

A EvoGear **não publica dimensões**. Das 281 fichas do site, só **12** trazem medida, e sempre escondida dentro do texto de marketing — nunca numa tabela. Não existe ficha técnica, catálogo em PDF, nem API. O site é um Duda institucional: descrição comercial, foto e preço.

Você decidiu importar assim mesmo, para conseguir montar a lista e mandar para o vendedor. Então:

- **281 produtos entraram** com nome, SKU, linha, categoria, setor, foto e grupos musculares.
- **14 têm medida** (12 do site + 2 medidos por você no RDP).
- Nos outros 267, o campo *notes* diz explicitamente: *"A EvoGear não publica as dimensões deste produto"*. Nenhum número foi inventado.

👉 **Para completar:** peça ao vendedor a planilha de dimensões (C × L × A) por SKU. Com ela eu preencho os 267 de uma vez — os SKUs já estão todos gravados e são únicos.

---

## 2. Descoberta importante: EvoGear = Rosen Fitness

A EvoGear é a operação brasileira da **Rosen Fitness**. O próprio site diz isso ("Rosen® Fitness" no menu) e as descrições citam os códigos de fábrica da Rosen — por exemplo, a *Pectoral Fly Ascend* é a **LJ-1000 da Rosen Fitness**.

Consegui capturar **25 códigos Rosen** nas descrições; estão gravados no campo *notes* de cada produto. Se o vendedor falar em código LJ-xxxx, é a mesma máquina.

---

## 3. Conferência feita

| Camada | O que foi feito | Resultado |
|---|---|---|
| Completude | Lista do sitemap.xml (281) × varredura das 18 páginas de categoria (renderizadas em iframe, porque o HTML estático não traz os links) | **281 = 281**, nenhum produto sobrando ou faltando dos dois lados |
| Dois parsers independentes | Duas leituras separadas das 281 páginas (nome, SKU, foto) | **0 divergências** — SKU e foto bateram 100% |
| Terceira leitura do nome | Regex direto no HTML, sem DOMParser | 0 divergências reais (só diferença de entidade HTML, `&aacute;` vs `á`) |
| Fotos | Carregamento real de cada imagem | 281 URLs distintas, **todas OK**, todas 1200×1200 |
| SKU | Unicidade | **281 SKUs únicos**, nenhum repetido, nenhum vazio |
| Dimensões | Frase de origem lida uma a uma, com a unidade | 12 conferidas manualmente (site mistura mm e cm) |
| Pós-gravação | Banco × fonte, 281 linhas × 13 campos + grupos musculares | **0 divergências** |

---

## 4. O que entrou

| Categoria | Qtde | Setor no M4 |
|---|---|---|
| Plate Loaded | 87 | musculação |
| Pin Loaded | 58 | musculação |
| Pesos e Anilhas | 34 | peso livre |
| Barras e Acessórios | 32 | peso livre |
| Bancos | 24 | peso livre |
| Estações | 20 | musculação |
| Racks & Suportes | 17 | peso livre |
| Cardio | 7 | cardio |
| Cross Over | 2 | musculação |
| **Total** | **281** | |

**Linhas (modelos no M4):** Vector 61 · Extremal 34 · Pesos e Anilhas 34 · Barras e Acessórios 32 · Edge 28 · Ascend 25 · Vault 21 · Forge 16 · DualStack 12 · Lever 10 · Torque 8.

- **Grupos musculares:** 265 vínculos em 198 produtos. Os 83 sem grupo são as anilhas, dumbbells, barras, puxadores, racks de guarda e as plataformas.
- **Tipo de carga:** Pin Loaded / Estações / Cross Over → bateria; Plate Loaded → anilheiro; bancos, racks, pesos e cardio → sem carga.
- **Conjugadas:** 6.
- Preço **não** foi gravado, conforme você pediu.

### Linhas antigas do RDP
Os 2 produtos EvoGear que já existiam (**Remada Orbital** Extremal e **Panturrilha Sentado** Vector) foram atualizados no lugar — mesmo id, nome, foto e as medidas que você mesmo mediu (150 × 185 e 124 × 84 cm) preservadas, com SKU, linha, categoria e URL preenchidos. Nenhuma duplicata criada.

---

## 5. Erros de catalogação do site (corrigidos na importação)

- **33 máquinas Vector Series não estavam marcadas em nenhuma categoria de tipo** (Supino Isolateral, Puxada Isolateral, Leg Press Linear, Smith Machine, Hack Squat 45º e outras). Classifiquei pelo que a própria descrição diz ("plate load" / "pin-loaded") e pelo título da página.
- **"Full Cage Squat Rack"** não tinha linha marcada; é Vector Series (confirmado pela URL e pelo título).
- Duas URLs do sitemap vêm com `&amp;` no lugar de `&` e davam 404 — corrigidas.
- Cinco URLs aparecem com grafias diferentes entre o sitemap e as páginas de categoria (`45º` vs `45o`, `Sentado(a)` vs `Sentadoa`) — reconciliadas.

---

## 6. Limite de 1.000 linhas do Pátio — resolvido

O catálogo passou de 973 para **1.252 produtos** com esta importação, e o Pátio lia `care_products` numa consulta única, cortada em 1.000 linhas pelo Supabase sem aviso nenhum.

`src/lib/tools/patioCatalog.ts` agora lê em páginas de 1.000 via `.range()`, para `care_products` e para `proj_equipamentos`. A correção foi publicada e **conferida no ar**: o Pátio mostra "catálogo inteiro em uma grade — 1.252 modelos", EvoGear 281 e Buckler 226.

---

## 7. Pendências

- **Dimensões dos 267 produtos EvoGear** — depende da planilha do fabricante.
- **Ordem dos eixos** dos 12 que têm medida: a EvoGear não declara se é C × L × A. Está anotado em cada um.
- O **Agachamento Squat Extremal** publica `1575 x 2330 x 1632 mm` — a segunda medida é maior que a primeira, ao contrário de todos os outros. Pode ser L × C × A nesse caso específico. Vale confirmar com o vendedor.

