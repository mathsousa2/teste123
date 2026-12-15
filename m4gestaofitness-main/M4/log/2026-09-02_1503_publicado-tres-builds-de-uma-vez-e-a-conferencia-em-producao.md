---
data: 2026-09-02 15:03 UTC
titulo: Publicado — três builds de uma vez, e a conferência em produção
estado: NO AR, deploy 414d6206 (L66 + L67 + L67b)
---

## O que foi publicado

- **Um único deploy levou as três builds acumuladas** — `L66` (as palavras da árvore), `L67` (os
  papéis por categoria e a coluna `principal`) e `L67b` (a linha que ficou para trás).
- `deployment_id` **414d6206-5951-40e7-bf2f-1afcbc52671a**, para
  `https://m4gestaofitness.lovable.app` / `https://m4gestaofitness.com.br`.
- **A publicação foi pedida por ele nesta sessão**, em cima da conferência das três em preview.

## ⚠️ O service worker de produção, de novo

- Produção serve `public/sw.js`, e a aba aberta continuaria mostrando a versão velha. **Antes de
  conferir, desregistrei o worker e apaguei os caches**, que estavam em `m4-html-v1` e
  `m4-assets-v2`. **1 registro removido, 2 caches apagados.**
- ⭐ **Sem esse passo a conferência mediria a build anterior e diria que o deploy não entrou.** Fica
  registrado como parte do procedimento de conferir produção, não como incidente.

## A conferência, feita em produção e não em preview

- **Árvore `/legal/contratos` (L66):** `DOCUMENTOS 2 · em 1 de 3 unidades`, `ARQUIVOS 3 · 31 páginas
  lidas`, `PARA CONFERIR 13 · de 23 campos e degraus`, e as três unidades com
  `ARI · nada guardado`, `RDP · 2 contratos · R$ 50.000,00/mês`, `TAI · nada guardado`.
- **IPTU (L67):** o seletor de papel oferece **Notificação · Boleto · Comprovante · Anexo**, a área
  de soltar diz **«Arraste o documento aqui ou clique para escolher»**.
- ⭐ **A trava do principal, nos dois sentidos (L67b):** com a **Notificação** marcada **nenhum aviso
  âmbar aparece**; trocando para **Boleto** ele aparece com a palavra da categoria — *«Nenhum arquivo
  marcado como **Notificação**. A cadeia vai ficar registrada como **sem documento principal** até
  ele ser enviado.»* **É a prova de que a pendência falsa não nasce mais.**
- **Locação intacta:** balão «Conciliado com o contrato · 4 de 4 conferem · 2 documentos ·
  23 páginas»; painel «Já tem documento lido», «Solte aqui outro documento desta cadeia», seletor
  **Contrato · Aditivo · Anexo** em **Aditivo**, **sem aviso âmbar** — a cadeia já tem principal, e
  agora isso é sabido pela **coluna**.
- ⚠️ **Método:** os dois arquivos soltos foram `File` falsos de 8-9 bytes via `DataTransfer` + evento
  `drop`, só para o seletor de papel existir na tela. **Nada foi enviado.**
- **Banco confirmado depois da conferência em produção:** `aditivo/false/1` (criado em
  25/08 22:40 UTC) e `contrato/true/2` (o mais recente em 27/08 19:01 UTC). **Nenhuma linha nova —
  os arquivos falsos não passaram do navegador.**

## 🔴 O que está feio no ar, de propósito

- **O balão do M4 Finance em cima de um IPTU continua dizendo «Sem contrato no M4 Legal» e «Este
  cadastro ainda não tem contrato guardado»** — confirmado em produção pelo `aria-label`
  `M4 Legal: sem contrato no m4 legal` nos dois cartões.
- ⭐ **É decisão registrada, não esquecimento:** mudar aquilo exige o `perfil` chegar ao
  `EstadoContrato` pelo `listEstadoPorExtra`, e misturar isso com a troca de papéis quebraria as
  duas coisas. **Metade feito é pior que nomeado.** É o L68.

## Pendências ao fim

- ⏳ **L68** — as palavras do balão (`LegalMarcaBotao` / `marcaLegal`), com o `perfil` chegando ao
  `EstadoContrato`.
- ⏳ **Passo 1 do leitor multi-categoria:** migration para `legal_worker_extrair_pegar()` devolver
  `perfil` e `tipo`. 🔴 **Sem isso o leitor não sabe o que está lendo e nada ramifica.**
- ⏳ **`legal_gabaritos`** + migrar o gabarito da locação para lá + inserir o do IPTU.
- ⏳ **Cadastrar o IPTU de Taipas no M4 Finance** (`R JOAO CORREA CASTRO, 11-15`, cadastro
  `190.095.0042-9`, exercício 2026, R$ 4.689,00 → 10 × R$ 468,90, Fev–Nov/2026, dia 28).
- ⚠️ **Divergência da RDP em aberto:** o cadastro diz `dueDay: 20`, a Notificação diz 22/02/2026.
- ⏳ IPTU dos estacionamentos (adiado por decisão), franquia sem contrato, trabalhista e prestador
  sem documento e sem categoria.
- ⚠️ **Dívidas antigas ainda abertas:** `legal_invites.unit_id` coluna morta; o nome mentiroso de
  `0010_legal_perfil_e_limpeza.sql`; a faixa desenhando `0 · 0 · 0` nos níveis 2 e 3 enquanto carrega;
  `/finance/convite` sem token; `scopeWording: "unidade"` do Care; o `conferiveis` contando o que o
  leitor produziu em vez do que o gabarito previa; e a soma de dinheiro do nível 1, que vai misturar
  aluguel e imposto quando o primeiro IPTU entrar.
