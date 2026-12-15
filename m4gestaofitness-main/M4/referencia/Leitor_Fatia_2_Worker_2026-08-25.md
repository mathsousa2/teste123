---
tipo: referencia
area: legal
---

# Leitor de contratos — Fatia 2: o OCR no worker da Fly

**25/08/2026.** Construída. Falta subir — e subir é do Gustavo, porque envolve
credencial e a máquina é dele.

---

## 1. O desenho, e por que ele é esse

O worker do banco já resolveu, em produção, o problema difícil: uma máquina
sempre ligada, sem porta aberta, sem SSH, com o agendador dentro do container e
os segredos no cofre da Fly. O leitor **não** ganha casa nova — ganha um segundo
trabalho na mesma máquina.

E copia a melhor decisão do worker do banco, que eu só descobri lendo o banco:

> **`worker_banco` não tem permissão em tabela nenhuma. Zero.** Ele só executa
> funções `security definer`. A superfície dele é exatamente o que ele pode
> fazer, e nada além.

O leitor segue igual. Cinco funções novas, `grant execute` só para
`worker_banco`, e `revoke` de `anon` e `authenticated` — que o Supabase concede
por padrão a tudo em `public`, e que eu precisei tirar à mão.

| Função | O que faz |
|---|---|
| `legal_worker_pegar()` | tira um documento da fila com `for update skip locked`, marca `rodando`, põe a cadeia em `lendo`. **Antes disso, devolve para a fila o que ficou 15 minutos sem sinal** — worker que morre no meio não trava o documento para sempre |
| `legal_worker_paginas(doc, n)` | grava quantas páginas o documento tem |
| `legal_worker_pagina(doc, n, texto)` | grava o texto de **uma** página |
| `legal_worker_concluir(doc, ok, erro)` | encerra o documento e, quando é o último da cadeia, encerra a cadeia — `lido`, ou `erro` se algum documento falhou |
| `legal_worker_fila()` | quatro números para o log |

`ocr_heartbeat` é coluna nova em `legal_documentos`, tocada a cada página. É ela
que faz o resgate de 15 minutos funcionar sem cortar um documento de 106 páginas
no meio.

**A mensagem de erro é truncada em 300 caracteres e tem o espaço em branco
normalizado.** Não é capricho: o worker do banco já teve o problema de jogar
trecho de resposta HTTP dentro de um campo que aparece na tela de admin.

## 2. O pai pergunta, o filho trabalha e morre

`agenda.js` ganhou `atenderLeitura()` no mesmo laço que já atende pedido de
extrato. Ele pergunta a fila, e para cada documento **nasce um processo filho**,
`leitor-ocr.js`, que lê aquele documento e morre.

Isso não é estilo — é memória. Tesseract numa página A4 a 200 DPI em tons de
cinza passa de 256 MB sozinho, e memória de processo que continua vivo não volta
para o sistema. Processo que morre devolve tudo. É exatamente o argumento que o
`worker-banco.js` já usava.

Por documento, o filho: baixa o arquivo **em fluxo** para `/tmp` (o maior do
acervo tem 90 MB e não pode passar pela memória) → `pdfinfo` conta as páginas →
para cada página, `pdftoppm -r 200 -gray -png -singlefile` e
`tesseract -l por --psm 6` → grava a página **na hora** → apaga o PNG antes de
renderizar o próximo.

Três detalhes que decidem se isso funciona:

- **`OMP_THREAD_LIMIT=1`.** Sem isso o tesseract abre uma thread por núcleo e
  multiplica a memória numa máquina compartilhada.
- **Uma página por vez, gravada na hora.** É o que faz a barra da tela andar de
  verdade — e é o que salva o trabalho se a máquina cair na página 80 de 106.
- **Zero página com texto não é sucesso.** O documento termina em `erro` com
  *"nenhuma página produziu texto — conferir a qualidade da digitalização"*, em
  vez de um contrato "lido" e vazio.

O filho **grava o próprio desfecho, inclusive quando falha**, e por isso sai com
código 0 mesmo em erro tratado. Código diferente de zero significa que ele morreu
antes de conseguir registrar — só aí o pai fecha por ele.

## 3. O que mudou na imagem e na máquina

`Dockerfile`: `poppler-utils`, `tesseract-ocr` e **`tesseract-ocr-por`**. O pacote
de português não vem junto — faltou nos dois ambientes onde isto foi testado, e
sem ele o OCR roda em inglês e devolve lixo em contrato brasileiro. O build agora
**prova** que as três ferramentas existem:

```dockerfile
RUN pdfinfo -v && pdftoppm -v && tesseract --list-langs | grep -qx por
```

Mesma lógica do `node --check` que já estava lá: melhor o build falhar do que a
máquina entrar em loop silencioso.

`fly.toml`: **256 MB → 1024 MB**, e `POLL_LEITURA_S = "30"`.

## 4. Um segredo novo, e eu tinha dito que não haveria

Eu escrevi, na fatia 1, que nenhum segredo novo entraria antes da fatia 3.
**Estava errado.** O worker fala com o Postgres direto, e isso não dá acesso ao
**arquivo** — o PDF mora no Storage, que é HTTP. Para baixá-lo ele precisa da
`SUPABASE_SERVICE_ROLE` no cofre da Fly.

Ela é usada em **um** lugar, o `GET` do arquivo. Tudo o mais continua passando
pelas cinco funções.

## 5. Medido no acervo real, antes de existir código

104 de 106 páginas produziram texto; média de 2.008 caracteres por página; cerca
de 18 segundos por página. As duas páginas vazias são folhas em branco, não falha
de OCR. Uma cadeia de 23 páginas leva uns 7 minutos.

## 6. O que a fatia 2 **não** faz

Não interpreta o contrato, não extrai campo, não conhece a palavra "aluguel" e
não fala com modelo nenhum. Ela transforma imagem em texto e para aí — e é de
propósito que sejam duas coisas separadas: o texto é reusado pela extração, pelos
validadores, pela busca e por toda reextração futura.

## 7. Estado

| | |
|---|---|
| SQL das cinco funções + `ocr_heartbeat` | **no ar** |
| `leitor-ocr.js` | escrito, `node --check` passa |
| `agenda.js`, `Dockerfile`, `fly.toml` | alterados, com `.bak-antes-ocr-20260825` ao lado |
| `fly secrets` + `fly scale` + `fly deploy` | **falta — é do Gustavo** |
| Primeira leitura de verdade | falta |

