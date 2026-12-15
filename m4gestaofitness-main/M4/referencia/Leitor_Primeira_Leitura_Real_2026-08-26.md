---
tipo: referencia
area: legal
---

# A primeira leitura de verdade — fatia 2 concluída

**26/08/2026, 02h06 UTC.** O leitor leu os dois documentos da cadeia da ACADEMIA
em produção. **23 páginas, 56 segundos de máquina, 41.108 caracteres, zero página
vazia.** A fatia 2 está de pé.

---

## 1. O que foi medido

| | Aditivo - RDP.pdf | Contrato Locacao - RDP.pdf |
|---|---|---|
| tamanho | 20,8 MB | **86,1 MB** |
| páginas | 5 | 18 |
| tempo total | **16 s** | **40 s** |
| por página | 3,3 s | **2,2 s** |
| caracteres | 7.310 | 33.798 |
| média por página | 1.462 | 1.878 |
| menor / maior página | 296 / 2.232 | 1.074 / 2.186 |
| páginas vazias | 0 | 0 |

A estimativa que a gente carregava desde 25/08 era de **18 segundos por página**,
medida num MacBook. O número real numa `shared-cpu-1x` da Fly é **2,2 s** — oito
vezes melhor. Não porque a máquina seja rápida, mas porque o gargalo real nunca
foi o OCR; era o desenho da imagem, e ele estava errado. Ver §3.

## 2. O documento certo está na cadeia certa — conferido pelo texto

A regra de 25/08 diz que casar imóvel por rua é armadilha: Rio das Pedras (nº 341)
e Aricanduva (nº 1.793) dividem a mesma avenida. O texto lido responde sozinho:

| | menciona "Rio das Pedras" | menciona "341" | menciona "1.793" | matrícula 209.852 |
|---|---|---|---|---|
| Aditivo | 1 pág. | 1 pág. | **0** | 1 pág. |
| Contrato | 17 de 18 pág. | 17 pág. | **0** | 2 pág. |

Zero menção ao número da Aricanduva nos dois. E a matrícula — o âncora que a regra
exige — saiu legível: *"registrado à margem da matrícula de nº 209.852 perante o 9º
Cartório de Registro"*. Os acentos corretos (`LOCAÇÃO`, `NÃO`, `AVENÇAS`, `nº`, `9º`)
provam que o `por.traineddata` carregou; em inglês o texto sairia esfarelado.

O contrato ainda menciona "aluguel" em 6 páginas e um índice de reajuste em 1 — a
matéria-prima da fatia 3 está lá.

## 3. As três coisas que quase impediram, e o que cada uma ensinou

### 3.1 A chave que não existe

O worker baixava do Storage autenticando com `SUPABASE_SERVICE_ROLE`. **Este
backend nunca entrega essa chave.** É Lovable Cloud, e as duas documentações são
literais:

> *"You won't see this project in your Supabase Dashboard, and you won't have
> access to service role keys or direct database URLs."* — Supabase
>
> Segredos no Lovable são write-only: *"after you save a secret, its value can
> never be viewed again"*, e `SUPABASE_SERVICE_ROLE_KEY` é nome reservado que só
> existe dentro das Edge Functions.

Resultado: `HTTP 400` nos dois documentos. A variável estava lá com **14
caracteres** — não era chave truncada, era outra coisa qualquer, porque não havia
o que pôr.

**A saída, e por que ela é melhor que a original:** o app gera um **link assinado
de 7 dias** no momento do envio e grava em `legal_documentos.url_leitura`. O
worker só busca o link que recebeu. Nenhuma chave nova em lugar nenhum, e o
Lovable não ganha nenhum poder que já não tivesse — ele já podia ler aqueles
arquivos como administrador. Respeita a regra da D18 melhor do que o desenho que
substituiu: *o que guarda segredo não mora dentro do que um agente de IA reescreve*.

Ordem obrigatória no envio: **upload → link → insert já com o link**. O worker
pergunta a fila a cada 30 s; linha gravada sem link é lida nessa fresta e falha.

### 3.2 Uma conexão por página

O `leitor-ocr.js` abria e fechava uma conexão Postgres **a cada página gravada**.
Num contrato de 106 páginas isso é 106 apertos de mão TLS. Na noite de 25/08 o
caminho entre `gru` e o Postgres levou **9 segundos** para um `SELECT` trivial e
estourou o limite de 15 s três minutos depois — bastava um desses estouros no meio
do laço para a leitura inteira virar `erro`.

Agora é **uma conexão por documento**, com `keepAlive`, três tentativas por
consulta e reconexão entre elas. Limites subiram para 30 s de conexão e 60 s de
consulta.

### 3.3 `-r 200` sobre moldura de iPhone — o gargalo real

O contrato não é digitalizado: é **fotografado no iPhone**.

```
Producer:   iOS Version 26.5 Quartz PDFContext
Page size:  1736 x 2502 pts          ← quase 3x uma A4 (595 x 842)
imagem:     1735 x 2501 px @ 72 ppi  ← o original tem só isso
```

`pdftoppm -r 200` desenha 200 pontos por polegada **sobre a moldura declarada**.
Numa moldura de 24 x 35 polegadas, isso produz **4823 x 6952 pixels — 33,5
megapixels a partir de um original de 4,3**. Ampliação de 2,78x em cada lado, sem
acrescentar um único detalhe.

Medido no arquivo real:

| | `-r 200 -gray -png` | `-scale-to 2400 -gray -jpeg` |
|---|---|---|
| imagem | 4823 x 6952 | 1666 x 2400 |
| megapixels | 33,5 | 4,0 |
| tempo (MacBook) | **25,08 s** | **0,25 s** |

Cem vezes. Na Fly, que é mais lenta, os 25 s viravam mais de 120 e davam
`spawnSync pdftoppm ETIMEDOUT` — o erro que matou as duas primeiras leituras.

**A lição que fica escrita:** para PDF de foto, **DPI não é medida de qualidade —
é medida de desperdício**. O que importa é o tamanho em pixels do que já existe
dentro do arquivo. `-scale-to` ignora a moldura e fixa o lado maior; 2400 fica
logo abaixo dos 2501 nativos, então não há perda. E `-jpeg` no lugar de `-png`
porque comprimir foto em PNG é caro e o tesseract lê os dois.

Provado com o **idioma errado**: rodando `-l eng` na imagem de 2400 px, saíram
1.892 caracteres corretos de contrato em português.

## 4. Estado

| | |
|---|---|
| Cinco funções `security definer` + `ocr_heartbeat` | no ar |
| `url_leitura` / `url_expira_em`; `legal_worker_pegar()` devolve o link | no ar |
| `m4-worker-leitor` na Fly, 1 GB, `gru`, sem porta aberta | no ar |
| App gera link assinado no envio; botão **Reenviar para leitura**; `ocr_erro` visível | no ar (preview, **não publicado**) |
| Primeira leitura real | **feita** |
| Extração dos 41 campos com citação (fatia 3) | falta |

## 5. O que ficou aberto

- **Publicar.** A build do link assinado está só no preview.
- **Ver / Baixar o PDF pela tela.** Hoje não existe caminho para abrir o
  documento. Não é conforto: a citação da fatia 3 aponta para um trecho do texto
  do OCR, e sem o original ao lado a citação é uma afirmação sobre um documento
  que só a máquina viu. O link tem que ser **novo e curto (60 s)**, gerado no
  clique — **nunca** reaproveitar o `url_leitura`, que vale 7 dias e é a
  credencial do worker.
- **A rede entre `gru` e o Postgres oscila.** Caiu das 23h05 às 00h05 de 25→26/08
  sem intervenção e voltou sozinha. Não foi diagnosticada: sem acesso ao painel do
  Supabase, a tela de Network Restrictions está fora de alcance. As reconexões do
  §3.2 são o anteparo.
- **Falha de infraestrutura e contrato ilegível terminam os dois em `erro`.** O
  botão Reenviar resolve à mão; a distinção automática ainda não existe.
- **Limpar `SUPABASE_SERVICE_ROLE` do cofre da Fly** — variável morta, com nome
  perigoso.

