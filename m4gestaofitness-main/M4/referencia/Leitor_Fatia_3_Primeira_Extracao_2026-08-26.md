---
tipo: referencia
area: legal
---

# A primeira extração — 8 de 8, com citação verificada

**26/08/2026, 14h29 UTC.** O leitor extraiu os oito campos da cadeia da ACADEMIA
em **33,8 segundos**. Os oito com citação, e as oito citações passaram pela
verificação do banco.

Medido contra o gabarito escrito de manhã, antes de existir código de extração.

---

## 1. O placar

| Campo | Gabarito (lido à mão) | Extraído | |
|---|---|---|---|
| `aluguel_mensal` | R$ 38.000,00 | R$ 38.000,00 · `38000` | ✔ |
| `inicio_vigencia` | 11/11/2024 | 11/11/2024 · `2024-11-11` | ✔ |
| `prazo_meses` | 60 meses | 60 (sessenta) meses · `60` | ✔ |
| `indice_reajuste` | IGP-M/FGV | IGPM/FGV | ✔ |
| `dia_vencimento` | 12 | 12 · **confiança média** | ✔ |
| `locador` | APIÁ … CNPJ 07.124.783/0001-64 | idem | ✔ |
| `imovel_endereco` | Av. Rio das Pedras, 341 | idem | ✔ |
| `imovel_matricula` | 209.852 | 209.852 | ✔ |

**8/8, zero citação recusada.** Modelo `claude-opus-5`.

## 2. O que ele fez sem ninguém pedir — e que vale mais que o placar

### 2.1 Achou a contradição interna e não decidiu por conta própria

O gabarito registrava, em §3.1, que o item 6 diz *"Todo dia 12"* enquanto o item
6.1 e o aditivo inteiro falam em vencimentos no **dia 11**, e concluía: *"Nenhum
código resolve isso — é decisão de quem conhece o pagamento real."*

O leitor devolveu **12**, com **confiança `media`**, e escreveu na observação:

> *"Divergencia interna: o item 6 do Quadro Resumo diz dia 12, mas o item 6.1 do
> contrato fala em pagamento a partir de 12/05/2025, enquanto o Aditivo […]"*

Ele não escolheu em silêncio. Marcou a dúvida e explicou onde ela mora. É
exatamente o comportamento que a regra 2 existe para produzir.

### 2.2 Distinguiu duas matrículas que o documento coloca lado a lado

Armadilha que **não estava no gabarito**: o contrato traz duas matrículas — a do
imóvel locado (**209.852**) e a do apartamento dado em **caução** (204.507), no
item 2 da mesma página. Ele pegou a certa e avisou:

> *"Nao confundir com a matricula 204.507 do […]"*

### 2.3 Citou o OCR com os defeitos, e mesmo assim entregou o valor limpo

> *"OCR trocou \"CNPJ\" por \"CNP)\" no trecho."*
>
> *"OCR grafou \"98 Cartório\" onde se le \"9º Cartório\"."*

A instrução mandava citar **como está**, com os defeitos — para a citação poder
ser conferida contra o texto original. Ele obedeceu na citação e normalizou no
valor. As duas coisas ao mesmo tempo.

### 2.4 Entendeu que aditivo é event log

No `aluguel_mensal`, observou que o aditivo **não** alterou o item 5, mas alterou
temporariamente os vencimentos de maio a julho/2025 pelo item 6.1. No
`prazo_meses`, citou a cláusula de ratificação do aditivo para justificar que o
prazo não mudou.

## 3. Onde cada regra ficou guardada

| Regra | Onde ela vive |
|---|---|
| Todo campo carrega citação | `input_schema` da ferramenta exige `trecho` |
| **Sem citação, não grava** | `legal_worker_campo` **confere no banco** se o trecho existe na página citada e dá `raise exception` se não existir |
| O leitor lê, o código calcula | o modelo devolve `"R$ 38.000,00 (trinta e oito mil reais)"`; `leitor-extrai.js` produz `38000` |

A trava foi testada antes de rodar: citação inventada (`R$ 42.000,00`) → recusada
pelo banco; citação verdadeira → gravada. **O modelo não consegue inventar um
número** — não porque a interface o impeça, mas porque o Postgres recusa.

## 4. O desenho, em uma frase

Citação não ancora em PDF digitalizado, e `tool_use` não carrega citação da API.
Então a ficha sai por **strict tool use** e o modelo é obrigado a **transcrever**
o trecho dentro do próprio argumento — e o banco confere. **Verificação, não
confiança.**

## 5. Estado

| | |
|---|---|
| `legal_campos` + 4 funções `security definer` | no ar |
| `leitor-extrai.js` + `agenda-leitor.js` com a segunda tarefa | no ar |
| `ANTHROPIC_API_KEY` no cofre da Fly (só no leitor) | no ar |
| Primeira extração real, 8/8 | **feita** |
| Tela de conferência (passo 3) | falta |
| Comparação com o cadastro (passo 4 / D10) | falta |

## 6. O que a extração já revelou sobre o cadastro

O cadastro do Finance diz **Out/2024 → Set/2029**; o contrato diz
**11/11/2024 → 11/11/2029**. A janela inteira está deslocada, e o escalonamento
da carência (0 → 12k → 30k → 34k → 38k) não existe no cadastro.

Isso é o passo 4, e agora ele tem de onde partir: os oito campos estão no banco,
cada um com o trecho que o prova.

