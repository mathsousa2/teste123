---
tipo: referencia
area: banco
---

# Taipas no extrato — funcionando

**25/08/2026, 23h28.** Continuação de `Banco_Outras_Unidades_O_Que_Falta_2026-08-25`.

## Está no ar

```
02:28:34  rdp   ok   0 nova(s), 73 já conhecida(s)
02:28:36  tai   ok   40 nova(s)
```

**40 lançamentos da Taipas**, 18/08 a 24/08. Entradas R$ 37.841,25 · saídas
R$ 36.154,78 · líquido R$ 1.686,47.

## A conta estava certa — e agora está provado

O número `0001 / 000130348066` tinha sido **deduzido** do `conta_debito` do
contrato de financiamento, com um único ponto de comparação. O primeiro extrato
fechou a questão com duas evidências independentes:

**1. A parcela do CDC X4 aparece no extrato.**

```
24/08  −R$ 8.412,59  PREST. EMPREST/FINANC. C/ GARANTIA  ·  PARC 005/048 86000003775…
```

O cadastro do financiamento diz: contrato `00330001860000037750`, 48 meses,
parcela nº 1 de R$ 8.412,59. Bate o valor, o prazo e o número do contrato.

**2. O "paga por Rio das Pedras" é literal.**

```
24/08  +R$ 8.412,59  PIX RECEBIDO  ·  58158083000121
```

`58158083000121` é o CNPJ da Rio das Pedras. No mesmo dia, no valor exato da
parcela. A Rio das Pedras transfere, a X4 paga o banco — exatamente o que a tela
de Cadastros anota como *"ACADEMIA X 4 LTDA · paga por Rio das Pedras"*.

O resto tem a cara certa: liquidações GETNET (crédito, débito, Maestro, Visa) e o
mesmo padrão de varredura CONTAMAX que a Rio das Pedras usa.

## A causa do 403 — erro meu

A aplicação **M4 Finance - Taipas** estava amarrada à **Autoridade Certificadora
Raiz Brasileira v5**, não ao certificado da academia. A tela de Certificados da
empresa mostrava uma linha só, com validade **02/03/2029** — a da raiz, não a da
folha (23/01/2027).

**Por quê:** eu li a regra do portal — *"os arquivos devem possuir a cadeia
completa, contendo: root, intermediário e folha"* — como se fosse uma **ordem
obrigatória**, e mandei subir o arquivo com a raiz primeiro. **Era a lista do que
precisa estar dentro, não a ordem.** O portal registra **o primeiro certificado
do arquivo**.

**A regra, para a Aricanduva:** o PEM vai com a **folha primeiro**, depois cada
emissor até a raiz:

```
1. ACADEMIA <unidade>:<CNPJ>      ← a folha
2. AC INTERCERT v5
3. AC SOLUTI v5
4. Autoridade Certificadora Raiz Brasileira v5
```

Conferir depois em **Certificados → empresa**: a linha tem de mostrar o nome da
academia e a validade da folha. Se mostrar a raiz com 2029, está errado.
Correção: **Aplicação → Renovação → Renovar**.

## Os quatro erros, em ordem — cada um mais adiante

1. **HTTP 422** *"a conta informada não pertence ao documento do seu cadastro"* —
   worker antigo, certificado da Rio das Pedras. **A prova empírica** de que o
   desenho por conexão era necessário.
2. **`Unsupported PKCS12 PFX data`** — o `.p12` veio em
   `pbeWithSHA1And40BitRC2-CBC`, que o OpenSSL 3 (Node) recusa.
3. **HTTP 403 "Unauthorized hash"** — certificado errado registrado na aplicação.
4. **Funcionou.**

## Como converter um `.p12` antigo (macOS usa LibreSSL)

O Mac não tem `-legacy` e **grava em RC2-40 por padrão** — por isso os flags são
obrigatórios:

```bash
openssl pkcs12 -nodes -in "<original>.p12" -out temp.pem
openssl pkcs12 -in temp.pem -export -out <unidade>.p12 \
  -certpbe AES-256-CBC -keypbe AES-256-CBC -macalg sha256
rm temp.pem
```

Conferir sem precisar da senha:
`openssl pkcs12 -info -noout -nokeys -nomacver -passin pass:x -in <unidade>.p12`
→ tem de dizer `PBES2, PBKDF2, AES-256-CBC`.

## Descoberta que fecha uma pendência de 21/08

Produção saiu **sem contrato novo** para o CNPJ da X4. A pergunta
*"um contrato ou três?"* está respondida: **um só**.

## Feito nesta rodada

- `banco_conexoes.cert_env` (nome, não conteúdo, da variável da Fly).
- `banco_conexao_credenciais_gravar(...)` — só admin, grava no cofre do Supabase.
- `banco_worker_credenciais(...)` — **só `worker_banco` lê**; pelo console
  (`postgres`) responde `forbidden`. Admin grava e nunca lê de volta.
- 1 conexão + 1 conta da Taipas.
- Worker: uma sessão mTLS por conexão, falha isolada, **e rastro no banco quando
  a conexão nem chega a autenticar** (isso faltou na primeira versão — os três
  403 da Taipas não deixaram linha nenhuma em `banco_sync_execucoes`).
- Corrigida a validade do certificado da Taipas, que o worker antigo havia
  carimbado com a data da Rio das Pedras.

## Falta

- **Aricanduva**: certificado no portal (folha primeiro!), aplicação, os quatro
  segredos na Fly, conexão + conta. Conta: **0001 / 000130348107**.
- **Carga histórica da Taipas** — hoje só a janela de 7 dias. A Rio das Pedras já
  tem de dez/2025 em diante.
- **Escopo da tela de conexão bancária** no Finance: só credenciais, ou também
  criar conexão e conta.
- **Senhas dos `.p12`**: a da Taipas foi trocada na reexportação. Rio das Pedras e
  Aricanduva continuam `[senha do .p12 redigida — era a inicial do banco]`, como vieram por WhatsApp.
- **Renomear** `santander_publica.pem`, `folha.pem` e `cadeia.pem` na Downloads —
  são todos da Rio das Pedras com nome genérico, e foi essa confusão que quase
  causou outro erro.

