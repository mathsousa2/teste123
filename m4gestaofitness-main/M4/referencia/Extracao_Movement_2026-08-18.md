---
tipo: referencia
area: care
---

# Extração do catálogo Movement — 18/08/2026

> Quinta rodada da varredura de fabricantes, logo depois da Le Forzz (`M4/Extracao_LeForzz_2026-08-18.md`).
> **Status: CONCLUÍDA e gravada.** Primeira rodada com **cardio** no catálogo.
> Decisão do Gustavo: **importar tudo** que o fabricante publica, sem filtrar acessório. E: *"eu não vou conferir nada manualmente, por isso pedi pra você conferir direito"* — a conferência inteira foi feita por mim, com métodos independentes, e não em cima de planilha para revisão humana.

## Por que a Movement é a melhor fonte até agora
O site é WordPress com **API pública** e cada produto tem uma **ficha técnica em tabela** com ~27 campos. Duas coisas que nenhuma marca anterior tinha:

- **Os eixos são rotulados**: `COMPRIMENTO (CM)`, `LARGURA (CM)`, `ALTURA (CM)`. Não há suposição de ordem — o problema que ficou em aberto na Le Forzz aqui não existe.
- **`ÁREA OCUPADA (M²)` publicada**, o que permite uma **verificação aritmética real**: `C × L` tem que bater com a área. Foi essa conta que pegou a maior parte dos erros abaixo.

## Como foi conferido
1. **Duas leituras completas e independentes** do catálogo (139 × 139), comparadas campo a campo: idênticas. *(A primeira tentativa acusou 21 divergências — era erro meu: usei `?v2` como cache-buster e o site devolveu outra página. Refeito sem isso, zero divergência.)*
2. **Cruzamento `C × L` × área declarada** em 130 produtos.
3. **Checagem de faixa** em todas as medidas (comprimento entre 30 e 600 cm, largura entre 15 e 400).
4. **139/139 páginas e 139/139 fotos** respondendo 200.
5. **Segunda opinião independente para grupo muscular**: além de classificar pelo nome do exercício, varri o texto descritivo de cada produto atrás de menções a músculo e comparei as duas listas. Sobraram 10 divergências, revisadas uma a uma.
6. **Conferência ponta a ponta depois de gravar**: os 139 registros do banco comparados com a fonte em 11 campos (nome, secundário, setor, linha, código, comprimento, largura, carga, conjugado, foto, grupos musculares) — **0 divergências**.

## Os erros que a conferência pegou

**Três eram meus, e teriam entrado calados:**

| Erro | O que acontecia | Como apareceu |
|---|---|---|
| Leitura de decimal | O site mistura `1,77` e `1.77` na mesma tabela. Meu parser comia o ponto: `1.062 m²` virava `1062`. | A área não fechava com C × L |
| Unidade | Duas esteiras (Up Run e Up Run+) publicam em **milímetros**, o resto do site em centímetros. A Up Run entrava com **1870 cm** de comprimento. | Checagem de faixa |
| Ordem dos eixos | Os dois Aria Climber publicam `DIMENSÃO MONTADO C x A x L` — **altura no meio**. A largura entrava como 238 cm em vez de 78,5. | Leitura do rótulo, confirmada pela faixa |

**Um é do site:** o `Multi Cable Gym Next` declara **30,3 m²** de área ocupada para uma máquina de 1,74 × 1,74 m. O certo é 3,03 — errou uma casa decimal. Outros 14 produtos têm diferença de 5% a 30% entre área e C × L, o que é normal (a área real de pegada não é o retângulo do bounding box).

**Um achado de cadastro:** o **código de referência da Movement não é único**. Três pares de máquinas diferentes compartilham o mesmo Ref — `Adductor/Abductor Axis LC` com `Leg Extension/Leg Curl Axis LC`, `Prancha Abdominal` com `Banco Abdominal`, e `Banco Panturrilha` com `Banco Lombar`. O código foi gravado, mas **não serve como chave**.

## O que está gravado

**140 produtos Movement** (139 do site + 1 herdado do inventário que não casou).

| Setor | Qtd | Linhas |
|---|---|---|
| Musculação | **79** | Next, New Idea, Axis LC, Wire, Bolt, W, Bionic |
| Peso livre | **26** | Next, Pesos Livres, Axis LC, Bolt |
| Cardio | **35** | Aria, 300, LX, RT, X, Cycle, Rock, Up Run, Hill |

Estado: **0** sem grupo muscular · **0** sem foto · **0** sem código · **2** sem medida (`Totem de Treino Bionic` e `Power Hill`, que o site não publica) · **0** URL duplicada no catálogo inteiro.

Catálogo total: 616 → **750**.

### Regras usadas
- **Setor** — pela categoria do próprio site: `Cardio` e subcategorias (esteiras, bicicletas, elípticos, remos, simuladores) → cardio; `Pesos Livres` → peso livre; resto de `Musculação` → musculação. **Correção manual:** os três bancos da linha Bolt vinham marcados como "Para Anilhas" e foram para peso livre, pela mesma régua da Nautilus e da Le Forzz.
- **Tipo de carga** — `Para Anilhas` → anilheiro (26) · demais de musculação → bateria (53) · peso livre e cardio sem carga.
- **Linha** — derivada do sufixo do nome, não do campo `LINHA` da ficha, que vem inconsistente (`NEXT` e `Next`, `LX` truncado, 13 produtos sem valor). *(Duas armadilhas no caminho: `LX160i` casava com a regra do `X`, e `LXR G4` não casava com a regra do `LX`. As duas foram corrigidas e a soma bate: 139.)*
- **Nome** — português no campo principal, nome comercial do fabricante no secundário, padrão Nautilus/Le Forzz. Sem isso a busca do pátio não acha "extensora" numa máquina chamada *Leg Extension Next*. Nomes que já vinham em português (bancos, suportes, cardio) foram mantidos como estão.
- **Grupo muscular** — mesma régua da Le Forzz. Estação multifuncional, Smith e crossover → **Multi**; adutora/abdutora → **Adutores/Abdutores + Pernas**.
- **Uma correção que a segunda opinião trouxe:** o `Squat Lunge Next` ganhou **Ombros** além de Pernas e Glúteos — a descrição do fabricante lista "encolhimento para os ombros" entre os exercícios da máquina.

## Registros unificados com o inventário antigo
O inventário da Rio das Pedras já tinha 6 produtos Movement cadastrados à mão. Quatro eram **a mesma máquina** que o site publica, e teriam virado duplicata:

| Cadastro antigo | Máquinas apontando | Virou |
|---|---|---|
| "Elíptico" (210 × 59) | 4 | Elíptico Profissional RTE |
| "Bicicleta Vertical" (105 × 56) | 3 | Bicicleta Profissional Vertical LXU G4 |
| "Bicicleta Ergométrica Horizontal" (189 × 55) | 3 | Bicicleta Profissional Horizontal LXR G4 |
| "Bike Spinning" (137 × 54) | 5 | Bicicleta Spinning Tour |
| "Escada" (155 × 79) | 0 | Aria Climber Touch |

Em todos, **a linha antiga foi mantida** (é para ela que as máquinas da academia apontam) e recebeu os dados do site; a linha nova duplicada foi apagada. ⚠️ Atenção numa: a **horizontal LXR** estava cadastrada como 189 × 55 e o fabricante publica **168 × 61** — 21 cm de diferença no comprimento. Ficou com a medida do fabricante.

**Sobrou uma sem casar:** o produto `ESTEIRA`, código `RT 250 iLED`, com **25 máquinas** apontando para ele — é a esteira mais numerosa da Rio das Pedras. Esse código não existe no site hoje. A medida (212 × 86) bate no comprimento com a Aria LED/iLED 3.0 (212,4 × 91,6) mas não na largura. **Modelo descontinuado ou renomeado** — deixei o cadastro como estava, com alerta nas observações, porque errar aqui contamina 25 máquinas.

## Método técnico (para repetir)
A importação foi feita **pelo navegador do Gustavo**, logado no M4: os dados extraídos ficaram numa variável da página, foram passados para o domínio do M4 via `window.name` (que sobrevive à navegação entre domínios) e gravados pela API REST do Supabase com a sessão dele. **Não houve transcrição manual de dado nenhum** — que é a maior fonte de erro nas rodadas anteriores.

## Próximo passo
- **Buckler** — catálogo PDF de 88 páginas já em mãos, 128 produtos no site. Conferir máquina por máquina pelo link do site, como o Gustavo pediu. ⚠️ Descoberta: a linha **Infinite não é Buckler, é Realleader** (o catálogo mostra o logo da Realleader USA nessas páginas) — a Buckler revende.
- **EvoGear** — 238 produtos, a pior ficha das três: medida no meio do texto de venda e **sem rótulo de eixo**.
- ⚠️ **Atenção ao teto de 1.000 linhas**: o Pátio busca o catálogo inteiro numa requisição só, sem paginar. Hoje estamos em 750. A EvoGear cruza os 1.000 — se o PostgREST tiver `max-rows` configurado, o pátio **trunca em silêncio**. Conferir a contagem no momento em que passar, e paginar o `fetchPatioCatalog` se cortar.

