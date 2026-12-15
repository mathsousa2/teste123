---
tipo: referencia
area: legal
---

# O leitor que interpreta — desenho

**31/08/2026.** Mudança de constituição do leitor, não fatia. Escrito antes de
qualquer código, para ser discutido.

---

## 1. O que motivou

O contrato da ACADEMIA diz, na cláusula 6.1, que a carência de 5 meses vai de
**11/11/2024 a 11/05/2025**. O aditivo, no recital (ii), descreve a mesma
carência indo de **11/11/2024 a 11/04/2025**. Li as duas páginas no PDF: não é
OCR, os dois papéis dizem coisas diferentes.

O leitor passou por cima. Extraiu os oito campos certos, gravou a observação com
a data do contrato, e **não notou que o outro documento da mesma cadeia dizia
outra**.

O Gustavo resolveu em duas frases, com uma informação que não está em papel
nenhum: o inquilino pediu um sexto mês de carência; em vez de conceder, o
locador concedeu uma rampa. **O escalonamento de 12k/30k/34k/38k *é* a carência,
em outra forma.** Não é aluguel subindo — é carência sendo devolvida aos poucos.

Isso não está escrito em lugar nenhum. Está na **relação** entre os dois
documentos.

---

## 2. A distinção que eu tinha errada

Eu vinha tratando "interpretar" como o inimigo. A regra 1 do leitor diz *nunca
deduza, nunca calcule, nunca converta*, e foi ela que impediu, hoje mesmo, um
`Do7º` lido pelo OCR de virar degrau errado no DRE.

Mas eu estava confundindo duas regras diferentes:

> **"O modelo tem de ser ignorante"** — que é o que eu vinha aplicando.
>
> **"Todo valor tem de estar impresso e citado"** — que é o que de fato protege.

Só a segunda é necessária. Um leitor que entendeu a cadeia inteira **extrai
melhor**, não pior: sabe que aqueles quatro degraus são o rabo de uma carência,
e escreve isso na observação. Continua sem poder inventar número — passa a saber
qual trecho citar.

---

## 3. O desenho: duas passadas

**Primeira — ler.** A cadeia inteira de uma vez, sem esquema de campos. O que
este contrato faz; o que cada aditivo mudou e por quê; onde os documentos
discordam entre si; o que é incomum; o que falta. Em prosa, com citação de
página e trecho, como um parecer de leitura.

**Segunda — extrair, com esse parecer em contexto.** Os mesmos campos, as mesmas
faixas, as mesmas travas: valor impresso, trecho conferido contra o texto da
página **no banco**, recusa quando não fecha, tudo-ou-nada nas faixas. Nada muda
nas regras de gravação. Muda o que o modelo sabe quando escolhe o que citar.

### A linha que não se cruza

> **A interpretação pode levantar uma pergunta. Nunca pode responder um campo.**

O parecer poderia ter dito hoje: *"o contrato diz término em 11/05 e o aditivo
diz 11/04 — os dois falam da mesma carência"*. Isso teria valido a sessão
inteira. O que ele não pode é gravar `11/04` em lugar nenhum de onde saia um
número.

Quem decide entre as duas datas é uma pessoa — e foi, hoje, com conhecimento de
negócio que não está em papel nenhum.

### O risco novo que a segunda passada cria

Se a primeira passada entender a história **errado**, a segunda pode citar o
trecho errado com confiança. As travas atuais não pegam isso: o valor está
impresso e o trecho existe na página — só é o trecho do documento errado.

**Regra de mitigação, que precisa nascer junto:** quando dois documentos da
cadeia afirmarem coisas diferentes sobre o mesmo campo, o extrator **registra as
duas e sinaliza**, nunca escolhe. Escolher é decisão de pessoa.

---

## 4. Onde o trabalho acontece — e o Lovable fica de fora

Isto **não passa pelo Lovable**, e vale dizer por quê: o leitor não mora no
projeto do Lovable. Ele mora no worker da Fly, no `leitor-extrai.js`, que é
arquivo do Gustavo, na máquina dele — editado direto, testado direto, publicado
com um `fly deploy`. É a decisão D18 desde o começo: **a chamada ao modelo vive
no worker, não dentro do projeto.**

| peça | onde | como |
|---|---|---|
| a leitura em duas passadas | `leitor-extrai.js`, worker da Fly | edito direto na pasta, `node --check`, `fly deploy` |
| a tabela da leitura | Postgres | `query_database`, direto |
| a comparação entre documentos da cadeia | `leitor-extrai.js` | idem — e sai pela `observacao` e pelo `faixas_aviso`, que a ficha **já** mostra |
| o parecer como seção da ficha | projeto do Lovable | **única** peça que precisa de prompt |

Consequência prática, e é a que mais importa para a ordem do trabalho: **a
capacidade (a) do §5 não toca no Lovable em lugar nenhum.** Ela nasce no worker,
grava numa coluna que já existe, e aparece numa tela que já sabe mostrá-la. Sem
prompt, sem round-trip, sem disciplina de escopo — porque o escopo é um arquivo
só, e sou eu quem edita.

**A dívida que esse caminho cria**, e que já cobramos hoje: mudança feita direto
no banco não vira migration. A coluna `legal_faixas.mes_ordinal`, criada hoje
assim, não está em nenhuma. Quem reconstruir o banco do zero não a terá. Toda
tabela nova deste desenho tem de vir com a migration registrada no projeto,
mesmo que o `apply` seja feito por fora.

---

## 5. As duas capacidades, na ordem em que valem

**(a) Comparar o mesmo conceito entre documentos da cadeia.** É a que teria
pegado 11/04 contra 11/05. Testável contra caso real, inteiramente no worker, e
é a "cadeia de aditivos" que está na lista desde o começo — atacada pelo lado
que rende primeiro.

**(b) O parecer de leitura como seção da ficha.** *O que este contrato faz ·
Onde os papéis discordam · O que perguntar.* Nunca lido por comparação nenhuma.

---

## 6. O conjunto de aferição já existe

Três casos reais, com resposta conhecida, para medir se a leitura funciona:

| caso | o que a leitura tem de perceber |
|---|---|
| ACADEMIA · carência | que 11/05 (contrato) e 11/04 (aditivo) falam da mesma coisa e discordam |
| ACADEMIA · escalonamento | que os quatro degraus **são** a carência prorrogada, não aluguel subindo |
| ESTACIONAMENTO · prazo | que o prazo é 120 meses mas a multa e a rescisão sem multa são construídas sobre 60 |

O terceiro é o mais interessante: é uma decisão que está parada com o Gustavo há
dias, e a leitura teria levantado a pergunta sozinha.

---

## 7. Como medir

A barra do leitor de campos é o par **(acurácia, tempo de conferência)**. A da
leitura é outra, e proponho esta:

| métrica | como se mede | alvo |
|---|---|---|
| **achados verdadeiros** | dos três casos do §6, quantos ela levanta | 3 de 3 |
| **ruído** | afirmações que a pessoa lê e descarta | ≤ 1 por cadeia |
| **falsidade** | afirmação sem trecho que a sustente | **zero, sempre** |

O terceiro é eliminatório. Prosa é onde um modelo inventa com mais facilidade, e
a única defesa é a mesma de sempre: sem citação, não entra.

---

## 8. Custo

Uma segunda chamada ao modelo por cadeia, com o texto inteiro — 23 páginas na
ACADEMIA. É a **conta da API**, a mesma que já paga o leitor hoje, e cabe no
`EXTRACAO_TIMEOUT_S` atual se for chamada separada, não uma maior.

Créditos do Lovable: **zero**. Nada aqui passa por ele, com a única exceção da
seção da ficha, no fim.

---

## 9. O que isto NÃO é

Não é parecer jurídico. Não decide entre duas datas, não diz qual cláusula
prevalece, não recomenda ação. Levanta a pergunta e mostra os dois trechos.

A regra 2 do desenho continua valendo inteira: **quem lança é uma pessoa.** Esta
mudança serve para que essa pessoa gaste dez minutos em vez de três horas — e
para que ela veja a pergunta que hoje ninguém faz.

