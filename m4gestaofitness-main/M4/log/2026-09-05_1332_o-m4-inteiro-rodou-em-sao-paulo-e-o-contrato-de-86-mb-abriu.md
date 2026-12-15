---
data: 2026-09-05 13:32 UTC
titulo: O M4 inteiro rodou em São Paulo — e o contrato de 86 MB abriu
estado: ENSAIO APROVADO · app completo contra São Paulo, produção intocada · falta só o corte
---

O ensaio que faltava. Não o do banco — o **do aplicativo**. Rodou na máquina do Gustavo,
apontado para São Paulo, com a produção seguindo normalmente no Lovable Cloud ao lado.

## 🔴 O que o ensaio existia para achar, e achou antes de rodar

Ao varrer o repositório atrás do ref antigo, apareceu o que a lista de «6 linhas + 1» não tinha:

```
src/integrations/supabase/client.server.ts:
  const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  ... 'Missing Supabase environment variable(s): ... Connect Supabase in Lovable Cloud.'
```

**18 arquivos do app usam esse cliente administrativo.** E a variável **não está no `.env`** nem na
lista de Secrets do Lovable — quem a injeta é o Cloud, sozinho. A própria mensagem de erro entrega
de quem ela é.

⚠️ **Se o corte trocasse só as 6 linhas do `.env`,** o navegador falaria com São Paulo e o **lado
servidor continuaria no banco antigo** — lendo e escrevendo lá, calado. Metade do app em cada banco.
É o pior desfecho possível de todos os que discutimos, e nenhuma medição anterior o teria pego.

⭐ **São SETE valores, não seis.** E o sétimo só aparece para quem lê o código do servidor.

⭐ E o resto está limpo: o ref antigo aparece em **exatamente 5 lugares** (1 no `config.toml`, 4 no
`.env`), e **nenhuma URL do Supabase está cravada em `src/`**.

## Como o ensaio foi montado sem risco

`.env.local` no clone, com os sete valores de São Paulo. É ignorado pelo `.gitignore` (`.env.*`),
então **não sincroniza com o Lovable**; e o `.env` de verdade não foi tocado — `git status` limpo o
tempo todo.

⭐ **Aceite de que apontava para o lugar certo, antes de clicar em nada:** o módulo que o servidor
de desenvolvimento entregou ao navegador carrega `mfksixaunpfmzbhfwqqq.supabase.co`. Medido, não
suposto — se o `.env` tivesse ganhado do `.env.local`, o teste inteiro teria acontecido **em cima da
produção**.

## O que passou

| prova | resultado |
|---|---|
| **login com senha real** | ✅ **entrou** |
| M4 Care · catálogo | ✅ 822 máquinas em Musculação |
| M4 Legal · consolidado | ✅ 4 documentos, 5 arquivos, 33 páginas, 35 a conferir |
| M4 Legal · RDP → Imóvel → ACADEMIA | ✅ cadeia aberta, 2 arquivos, «conferido» |
| **o PDF de 86 MB** | ✅ **abriu e renderizou as 18 páginas** |
| M4 Finance · lançamentos | ✅ Setembro/2026, aluguel R$ 48.000, IPTU R$ 13.415,57 |
| erros de console | ✅ **nenhum** |

⭐⭐ **O login é a prova que vale mais.** A documentação da Lovable afirma duas vezes que senhas não
são exportáveis e que é preciso «plan a password reset flow». **Ele entrou com a senha de sempre.**
O que estava medido desde 03/09 agora está demonstrado ponta a ponta: ninguém vai precisar trocar
senha no corte.

⭐ **E o PDF de 86 MB fecha o outro laço.** A URL assinada saiu de
`mfksixaunpfmzbhfwqqq.supabase.co/storage/v1/object/sign/legal-contratos/…` — o arquivo que só
entrou hoje de manhã, depois de desligar o teto de gasto, é servido pelo app como qualquer outro.

⭐ **E o sétimo valor se provou suficiente:** as telas do Legal passam por server functions, que usam
o cliente de service_role. Elas funcionaram — logo a chave de São Paulo está sendo usada de verdade,
não a antiga.

## Duas leituras que NÃO são defeito

- ⚠️ **`/human` deu 404.** Foi **URL que eu inventei**; o módulo não mora nesse caminho. Não é falha
  do ensaio, é chute meu. Registrado para não virar bug fantasma.
- ⚠️ **Faturamento de setembro em R$ 0,00.** Esperado: a cópia é de hoje 01:23 e o EVO não está
  ligado em São Paulo. Não é dado perdido.

## O que isso muda no corte

Nada mais precisa ser descoberto. **A lista está fechada e testada:**

1. `.env` — 6 linhas · `supabase/config.toml` — 1 linha
2. **`SUPABASE_SERVICE_ROLE_KEY`** — o sétimo, no armazenamento de secrets do app
3. os dois `fly secrets set`, com a senha hex
4. `care_webhook_secret` novo nos dois lados + **publish**
5. depois: as 3 chaves do EVO pela tela de admin

🔴 **E o que continua sem resposta é a sequência, não os valores:** a cópia é de 01:23 de hoje e a
produção rodou o dia inteiro. O corte precisa de um export **novo**, e o Lovable só permite **um a
cada 24 horas** — o próximo, a partir de 06/09 às 01:23 UTC. Isso é o que define a data.

## Pendências

- ⏳ Montar a sequência do corte com horários e pontos de conferência entre passos.
- ⏳ Apagar o `.env.local` quando o Gustavo terminar de mexer no ensaio.
- ⏳ Teto de gasto desligado; ensaio `nygydokpmwsiznoelbac` a $10/mês.

