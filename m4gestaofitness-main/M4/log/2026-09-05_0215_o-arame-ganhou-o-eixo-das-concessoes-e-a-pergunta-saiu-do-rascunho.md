---
data: 2026-09-05 02:15 UTC
titulo: O arame ganhou o eixo que faltava — e a pergunta saiu do rascunho
estado: COMMITADO no clone (`5a1426a2`, `main`) — falta push · E-MAIL ENVIADO ao suporte da Lovable
---

Duas coisas fechadas: o §7 do `CLAUDE.md` ganhou os dois eixos que a madrugada provou que faltavam,
e o e-mail ao suporte da Lovable **saiu** — não é mais rascunho num documento.

## O eixo que faltava: as concessões

🔴 **O defeito que motivou tudo:** na restauração em São Paulo, as 135 funções de `public` estavam
**todas** alcançáveis por `anon` e por `authenticated`, inclusive as 15 `legal_worker_*`. Os outros
oito eixos do arame deram **certo** — contagem de tabelas, de policies, de funções, todos os md5. A
estrutura estava idêntica e a porta estava escancarada, e **nenhuma impressão digital media
privilégio**. Agora mede.

⚠️ **E o ensaio anterior tinha dado 0 por acidente.** Eu havia rodado `drop schema public cascade`
nele, e isso apaga o `pg_default_acl` junto. **Ensaio que limpa o schema não reproduz o defeito** —
ficou escrito no §7, porque é a diferença entre um ensaio que prova e um que consola.

Os dois eixos novos, medidos às 02h01 UTC nos **dois** bancos, com o mesmo resultado:

| eixo | valor |
|---|---|
| funções de `public` alcançáveis por `anon` / `authenticated` | **64 / 114**, de 135 |
| constraints de `public` | **294 · `a09a619b0048cbc5283b79c6b832eb9c`** |

⭐ **Por que o das constraints entra:** FK, check, unique e not-null são exatamente o que uma
restauração perde **calada** — o dado entra, a regra não vem junto. Nenhum outro eixo pega isso.

## E o zero obrigatório media o papel errado

🔴 A consulta do zero obrigatório das `legal_worker_*` media **só `anon`**. `anon` é o papel de quem
**não fez login**. Quem entra no M4 é `authenticated`. **Uma função aberta só a `authenticated`
daria ZERO ali** e seria alcançável por qualquer um dos 16. Passou a cobrir os dois.

## Os nove valores velhos: remedidos, idênticos

Remedidos às 02h05 UTC contra o Lovable Cloud vivo. Os nove saíram iguais ao que o arquivo já
dizia. O cabeçalho do §7 continua datado de **04/09 19h55** de propósito — é a data em que aqueles
valores foram **estabelecidos**; as remedições entram como linha, não sobrescrevendo a origem.

⭐ **Conferência que vale o hábito:** copiei a consulta **do próprio arquivo**, verbatim, e rodei.
Devolveu `294 · a09a619b…`. Impressão digital cujo número foi medido por uma consulta e publicado
ao lado de **outra** não vale nada — e a diferença costuma ser invisível: a minha primeira versão
desta mesma medida deu md5 diferente só pela ordem do `string_agg`.

## O e-mail ao suporte — enviado, não rascunhado

Saiu do Gmail do Gustavo para **support@lovable.dev** às 02h08 UTC. Cinco perguntas; as duas
primeiras são as que travam a data do corte.

**O que mudou em relação ao rascunho de 00h54:**

- ⭐ **A pergunta 1 foi reescrita.** O rascunho perguntava se *«Already have a Supabase project?»*
  só aparece **depois** do `Remove Lovable Cloud`. Isso já foi respondido pela medição: a porta
  existe com o Cloud **de pé**, em **Mais → Conectores → Todos os conectores**, e a organização já
  está ligada. A pergunta virou a do **último metro**: com o Cloud ativo, o que acontece se eu
  **escolher o projeto** ali — troca direto, ou exige o `Remove` antes?
- ⚠️ **Correção de número:** o rascunho dizia «295 constraints». São **294** em `public`, medidas
  duas vezes esta madrugada nos dois bancos. Foi corrigido no e-mail.
- **Saiu a pergunta do `LOVABLE_API_KEY`.** Risco baixo e já entendido: o leitor de contratos fala
  com a API da Anthropic direto pelo worker da Fly, não pelo gateway da Lovable. Cinco perguntas
  respondidas valem mais que seis ignoradas.

## O git

```
5a1426a2  CLAUDE.md §7: dois eixos novos, e o zero obrigatorio passa a cobrir authenticated
main ... origin/main [ahead 2]
```

- ⏳ **O push continua sendo do Gustavo** — `git push` neste shell morre em
  `Host key verification failed` (sem chave SSH).
- ⚠️ **O clone do Mac está sendo usado por mais de uma conversa ao mesmo tempo.** Entre o meu
  commit e a conferência seguinte, o `HEAD` andou sozinho para `434e6b1b`, de outra sessão. Nada se
  perdeu — mas quem for commitar ali **confira o `HEAD` antes e depois**, e nunca escreva por cima
  de um arquivo sem reler.
- ⚠️ Sobraram três `.git/objects/*/tmp_obj_*` que o `git` não conseguiu apagar (a ponte não tem
  permissão de exclusão nesta sessão). São inertes; somem com um `git gc` no Terminal dele.

## Pendências que este registro não resolveu

- ⏳ **Resposta do suporte.** Enquanto não vier, **o último metro não se testa em produção** — só em
  projeto Lovable descartável.
- ⏳ **Recadastrar os 6 segredos do Vault** — só o Gustavo tem os valores.
- ⏳ **Subir os 128 arquivos de storage** para São Paulo preservando os caminhos.
- ⏳ **Senha do `worker_banco`** e `fly secrets set` nos dois workers.
- ⏳ **Apagar o projeto de ensaio `nygydokpmwsiznoelbac`** depois do teste do último metro — ele
  guarda cópia completa de financeiro, contratos e 12 hashes de senha, e custa $10/mês.
- ⏳ **Carnê do IPTU** para preencher `total_a_pagar` e `vencimento_primeira`.
- ⏳ **Caminho de retentativa** para `extracao_status='erro'`, hoje terminal por desenho.

