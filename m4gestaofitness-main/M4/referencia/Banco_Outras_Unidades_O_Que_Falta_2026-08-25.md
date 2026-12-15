---
tipo: referencia
area: banco
---

# Sincronizar o extrato de Aricanduva e Taipas — o que falta

**25/08/2026.** Levantado no banco de dados, no código do worker e nos documentos
de 21/08. Três camadas; só uma é código, e é a menor.

## O mapa unidade ↔ pessoa jurídica

**Confirmado pelo Gustavo em 25/08: X4 é a Taipas.**

| Unidade | `unit_id` | Entidade | CNPJ | Conexão | Conta |
|---|---|---|---|---|---|
| Rio das Pedras | `rdp` | ACADEMIA RIO DAS PEDRAS LTDA | 58158083000121 | 1 | 1 (ag 0001 · cc 130349218) |
| Aricanduva | `ari` | ACADEMIA ARICANDUVA LTDA | 44669367000178 | 0 | 0 |
| **Taipas** | `tai` | **ACADEMIA X 4 LTDA** | 38287837000136 | 0 | 0 |

`entidades_juridicas` **não tem coluna ligando à unidade** — o vínculo existe só
aqui, neste documento. Vale considerar renomear o `apelido` de `X4` para
`Taipas (X4)`, ou criar a coluna, para que ninguém precise lembrar.

Uma conexão (Santander produção, certificado até 21/11/2026) e **uma conta**. O
worker roda em `gru` na Fly, às 06:10, janela de 7 dias.

## Camada 1 — burocracia, por CNPJ (o caminho longo)

Cada unidade é uma pessoa jurídica diferente, e a API do Santander só enxerga
*"todas as contas ... vinculadas ao CNPJ da consulta"*. O certificado é **A1
e-CNPJ** — certificado de CPF é recusado. Logo, o de Rio das Pedras **não** abre
as contas das outras.

Por CNPJ é preciso:

1. **Certificado A1 e-CNPJ** próprio (o que a contabilidade usa para nota fiscal
   serve). Extrair a chave pública do `.pfx` e enviar só ela ao portal.
2. **Aplicação própria** no portal do desenvolvedor → `client_id` e
   `client_secret` próprios.
3. **Contrato de Saldo e Extrato em produção** para aquele CNPJ.

A pergunta nº 3 que ficou para o especialista do banco em 21/08 — *"um contrato ou
três?"* — é exatamente esta, e continua sem resposta.

**Em andamento (25/08):** o certificado da **Taipas / X4** já está na mão do
Gustavo e ele está no assistente de criação de aplicação do portal.

## Camada 2 — banco de dados: já está pronto

`entidades_juridicas → banco_conexoes → banco_contas → banco_transacoes` já é
multi-entidade, e as três entidades já existem com CNPJ. Ligar uma unidade nova é
**uma linha em `banco_conexoes`** (apontando para a entidade e para os
`*_secret_id` do Vault) e **uma linha em `banco_contas`**. Nenhuma mudança de
schema, nenhuma migration.

## Camada 3 — o worker: uma mudança pequena e real

O worker **já varre todas as contas ativas** — `banco_worker_contas()` devolve a
lista e o laço percorre, e cada linha já traz `conexao_id`.

O problema está acima do laço (`worker-banco.js`, ~linha 412):

```js
const clientId     = await segredo("SANTANDER_CLIENT_ID", "client_id", false);
const clientSecret = await segredo("SANTANDER_CLIENT_SECRET", "client_secret");
agente = await montarAgente();                       // UM certificado
const token = await pegarToken(clientId, clientSecret);
const H = { Authorization: `Bearer ${token}`, "X-Application-Key": clientId, ... };

for (const c of contas) { ... lerTransacoes(contaApi, de, ate, H) ... }
```

**Um certificado, um token, um cabeçalho — para todas as contas do laço.** Se
alguém cadastrasse a conta de Aricanduva hoje, o worker tentaria lê-la com o
certificado da Rio das Pedras e o banco devolveria vazio ou negado.

**A mudança:** agrupar as contas por `conexao_id` e, para cada grupo, montar o
agente TLS e o token com os segredos **daquela conexão**. É o desenho original —
`banco_conexoes` guarda `*_secret_id` justamente para isso; com uma conexão só,
nunca precisou.

Caminho rápido versus caminho certo:

- **Rápido:** três jogos de variáveis na Fly (`SANTANDER_CERT_B64_RDP`,
  `..._ARI`, `..._TAI`) e um mapa `conexao_id → sufixo`.
- **Certo:** o worker lê os `*_secret_id` de `banco_conexoes` e busca no Vault do
  Supabase. Não precisa mexer na Fly a cada unidade nova.

## Ainda em aberto

**Onde Aricanduva e Taipas têm conta.** Se não for Santander, o caminho pode ser o
Open Finance: a documentação diz que a API alcança *"demais instituições com o
compartilhamento habilitado via Open Finance, vinculadas ao CNPJ da consulta"*.
Isso muda o pedido ao banco.

## Regra de manuseio de certificado — escrita depois de um susto

Em 25/08 o `.p12` da Taipas foi enviado pelo chat, com a senha no nome do arquivo.
A senha do nome não abria o arquivo (a real era outra), então não houve vazamento
de chave em claro — mas a chave privada não deveria ter trafegado.

**A regra, daqui para frente:**

- O portal do Santander quer **só a chave pública** (`.PEM`/`.CER`/`.CRT`, cadeia
  completa). O `.p12`/`.pfx` **nunca sai da máquina do Gustavo**.
- Para eu conferir um certificado, ele vai para uma **pasta conectada**
  (Downloads) e eu rodo o OpenSSL **na máquina dele** pelo bridge. O arquivo não
  sobe para lugar nenhum.
- A chave privada vai direto para o **cofre da Fly**, pela mão dele, em base64.
  Nunca em tabela, nunca no repositório, nunca no chat.
- **Senha nunca no nome do arquivo.**

Um A1 e-CNPJ não é credencial de leitura de extrato: ele assina **como a empresa**
— nota fiscal, eCAC/Receita Federal, contratos.

## Ordem sugerida

| # | Passo | Depende de |
|---|---|---|
| 1 | ~~Confirmar entidade de cada unidade~~ **feito: X4 = Taipas** | — |
| 2 | Confirmar em que banco ARI e TAI têm conta | Gustavo |
| 3 | Perguntar ao especialista: um contrato ou três? | nada — pode ir junto |
| 4 | Certificado A1 e-CNPJ por CNPJ — **Taipas já tem** | contabilidade |
| 5 | Aplicação no portal por CNPJ — **Taipas em andamento** | passo 4 |
| 6 | Worker: credenciais por conexão | nada — dá para fazer antes |
| 7 | Uma linha em `banco_conexoes` + uma em `banco_contas` por unidade | 4, 5, 6 |

O passo 6 é o único que é código, não depende de terceiro, e pode ser feito
enquanto a burocracia anda. O passo 3 é o mais lento e o que menos custa começar.

