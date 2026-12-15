---
tipo: referencia
area: legal
---

# Fatia 1 do leitor, medida — OCR + validadores determinísticos

**25/08/2026.** Primeiro pedaço do leitor construído e rodado sobre os 10
contratos reais. **Nenhum modelo envolvido**: é OCR mais código.
Complementa `Leitor_de_Contratos_Documento_Vivo.md` e
`Leitor_Prontidao_e_Cobertura.md`.

---

## 1. O que foi construído

| Peça | Estado |
|---|---|
| Pipeline de OCR — `pdftoppm` 200 DPI cinza → `tesseract -l por` | rodou nas 106 páginas |
| `validadores.py` — parser de extenso, detector de divergência, 7 regras legais, conferência de prazo/faixas/janela | funcionando, com testes de mesa |
| Extração dos 41 campos | **não** — precisa de chamada a modelo com chave |

**O tesseract não vem com português.** Foi preciso instalar `tesseract-ocr-por`
tanto no contêiner quanto — se for rodar local — na máquina, que também só tinha
`eng` e `osd`.

---

## 2. OCR — o insumo é viável

| Documento | Pág | chars/pág | pior página | ilegíveis |
|---|---|---|---|---|
| Aditivo · MF63 | 5 | 1.894 | 402 | 0 |
| Aditivo · RDP | 5 | 1.566 | 247 | 0 |
| Averbação · Taipas | 14 | 1.522 | 1.175 | 0 |
| Contrato · MF63 | 20 | 1.659 | 0 | 1 |
| Contrato · RDP | 18 | 1.888 | 1.341 | 0 |
| Contrato · Taipas | 10 | 1.937 | 846 | 0 |
| Estacionamento · RDP | 8 | 2.788 | 1.176 | 0 |
| Estacionamento · X4 | 7 | 1.785 | 1.080 | 0 |
| Renovação · Taipas | 5 | 3.523 | 1.726 | 0 |
| contrato escaneado | 14 | 2.522 | 0 | 1 |
| **TOTAL** | **106** | **2.008** | — | **2** |

**104 de 106 páginas renderam texto** — 98%. As duas vazias são páginas em branco
ou puramente gráficas, não falha de OCR. Média de 2.008 caracteres por página é
texto de contrato de verdade, não ruído.

> **Conclusão: OCR não é o gargalo deste acervo.** A premissa que eu tinha medo
> de errar — "digitalização ruim demais para ler" — não se confirmou.

### O número operacional que importa

**~18 segundos por página** a 200 DPI com 4 núcleos. As 106 páginas levaram
**cerca de 30 minutos**.

Consequência de produto, não detalhe: **o OCR tem que ser job de fundo**. Quem
sobe um contrato de 20 páginas não pode ficar olhando a tela por seis minutos.
O fluxo é: sobe → "lendo, avisamos quando terminar" → volta para conferir.

Isso muda o desenho do protótipo, onde a leitura aparece como uma barra que
enche em segundos.

---

## 3. Validadores — o que eles acharam

Sete regras rodando sobre o texto do OCR, sem modelo:

| Documento | Pág | Alertas |
|---|---|---|
| Estacionamento · X4 | 7 | `CAUCAO_DINHEIRO_LIMITE` · `REAJUSTE_SUBANUAL` · `SUBLOCACAO_DECLARADA` |
| Contrato · RDP | 18 | `CAUCAO_IMOVEL` · `FUNDO_RESERVA` |
| Contrato · Taipas | 10 | `REAJUSTE_SUBANUAL` · `SALARIO_MINIMO` |
| Renovação · Taipas | 5 | `REAJUSTE_SUBANUAL` · `SALARIO_MINIMO` |
| Aditivo · RDP | 5 | `CAUCAO_IMOVEL` |
| Averbação · Taipas | 14 | `REAJUSTE_SUBANUAL` |
| Contrato · MF63 | 20 | `TAXA_ADMINISTRACAO` |
| contrato escaneado | 14 | `CAUCAO_IMOVEL` |
| Aditivo · MF63 · Estacionamento · RDP | 5 · 8 | — |
| | **106** | **13** |

**Todos os 13 foram conferidos lendo o trecho.** Nenhum sobrou como suspeita.

### A divergência algarismo × extenso

Uma, e é a real:

```
Estacionamento · X4 — pág 2
  5.000,00  ×  'seis mil reais' = 6.000,00
  "…o valor do aluguel pela locação do imóvel pactuado é no importe de
   R$ 5.000,00 (seis mil reais), cumulado co…"
```

**Scan de papel → OCR → código → erro real do contrato, com o trecho de prova.**
Sem modelo nenhum.

### Achado novo, que a leitura à mão não tinha pego

**Contrato · MF63, pág 6:** comissão de **R$ 500,00** para a BERNARDO CONSULTORIA
IMOBILIÁRIA e, nos demais meses, **4,5% ao mês de taxa de administração sobre o
valor do aluguel**.

O art. 22, VII da Lei 8.245/91 põe a taxa de administração imobiliária no
**locador**; repassá-la ao locatário é vedado e o art. 43, I trata como
contravenção. **Mas o texto não diz quem paga.** Por isso a regra foi reescrita
para "conferir QUEM paga" em vez de afirmar irregularidade. É item para o
advogado, com o trecho já localizado.

---

## 4. O que a medição corrigiu no próprio leitor

Rodar sobre documento real achou **três defeitos meus** que teste de mesa não
acharia. Isto é o valor de medir antes de construir no app.

**a) "dez por cento" virava 110.** O parser de extenso somava `dez`(10) +
`cento`(100). Duas das três "divergências" da primeira rodada eram esse bug.
Precisão da regra: **33% antes, 100% depois.** Correção: remover o bigrama
`por cento` antes de parsear — `cento e vinte` continua 120.

**b) A regra de sublocação disparava na cláusula que a proíbe.** Todo contrato
tem "fica vedada a cessão e sublocação" — isso não é achado, é o normal. A regra
passou a exigir que o instrumento **se declare** sublocação
(`contrato de sublocação`, `presente sublocação`). O X4 continua marcado, porque
ele de fato se declara; o falso positivo sumiu.

**c) Caução em dinheiro estava sendo lida como caução em imóvel.** Eram coisas
com bases legais diferentes — art. 38, §1º (averbação na matrícula) contra
art. 38, §2º (teto de 3 aluguéis, poupança conjunta). Viraram duas regras.

**d) Alerta é propriedade do contrato, não da página.** A regra de caução
disparou **11 vezes**, das quais **8 eram a mesma cláusula** repetida na
qualificação das partes página após página. Sem deduplicar por documento, a tela
de conferência afogaria o usuário em repetição. Virou `validar_documento()`.

> Nenhum desses quatro apareceria numa suíte de teste escrita por mim. Todos
> apareceram no primeiro contato com papel de verdade.

---

## 5. O que isto ainda não mede

**Não mede a extração dos 41 campos.** O que está medido é a camada
determinística — a que lê texto e aplica regra. A que preenche
`valor_mensal`, `data_inicio`, `escalonamento[]` precisa de chamada a modelo com
chave, e aí a comparação é contra o gabarito da auditoria.

Ordem de grandeza a esperar, da pesquisa: extração de 40+ campos de locação fica
em **F1 0,43** sem pipeline forte; um pipeline multi-estágio sobre documentos
financeiros digitalizados chega a **~81% de acurácia por campo**. O par que
importa segue sendo (acurácia, tempo de conferência).

---

## 6. Onde os arquivos estão

Tudo no contêiner desta sessão, que é efêmero:

```
/home/claude/leitor/
  validadores.py     ← as 7 regras + parser de extenso + conferência de faixas
  ocr.py             ← driver do OCR, 4 workers
  ocr/*.txt          ← 106 páginas de texto
```

**Se for reaproveitar, o `validadores.py` é o que vale salvar** — é código puro,
sem dependência, com os testes de mesa embutidos rodando os números reais do
acervo (total de R$ 2.052.000 da ACADEMIA e R$ 1.407.000 do estacionamento).

---

## 7. Próximo passo

Com o insumo provado viável e a camada determinística funcionando, o passo 2 é a
extração com modelo — e ela precisa de uma decisão que é do Gustavo: **onde a
chamada roda e com que chave**. Edge function no Supabase, integração de IA do
Lovable, ou fora do app. Custo e chave são dele.

Enquanto isso, o passo 1 no app (guardar + OCR + buscar) já pode ser construído:
não depende de acurácia nenhuma e tira os contratos da pasta do Downloads.

