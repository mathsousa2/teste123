---
data: 2026-09-01T18:35:00Z
titulo: O acesso do M4 Legal virou conjunto de unidades e a árvore consolidado → unidade → categoria → contratos foi ao ar
estado: NO AR, 621e38a4 (o L56, commit 0642ec90, está aplicado e não publicado)
---

Sessão longa, sete prompts aplicados e conferidos um a um. O M4 Legal fecha o Degrau 3.

#### ⭐ A decisão do Gustavo: o acesso vira lista de unidades, como no Care
A S338 tinha parado num "não dá para construir": o consolidado promete listar *as unidades do seu
crachá* e esse conjunto não saía de lugar nenhum. Ele destravou com um fato:

> **"No care vamos clicando para selecionar onde a pessoa vai ter acesso ao convidar o usuario e
> isso tudo ja entra até no template do email."**

**Medido, e ele está certo:** `care_invites.unit_ids` é **array**; `care_user_roles` guarda uma linha
por (usuário, papel, unidade, área); e o construtor de e-mail compartilhado já recebe `scopeLabel`
pronto com um `scopeAll` que omite o trecho. **O Legal copiou a estrutura do Care e não copiou este
modelo:** `legal_invites.unit_id` era **um** `text`, e a regra estava na mensagem de erro do próprio
app — *"Só o gerente de unidade é preso a uma unidade — os demais papéis enxergam todas."*

⚠️ **Medição que mudou o peso da conversa:** nos **20** convites do Care **ninguém nunca marcou duas
unidades** — 12 aceitos com exatamente uma, 2 com nenhuma, 5 cancelados com uma, 1 com nenhuma. O
array existe, o clique existe, e o hábito é "uma ou todas".

**Ele escolheu a A**: o convite marca as unidades para **qualquer** papel, com a exceção que eu
recomendei junto — **o `admin` do Legal continua global por papel**. A razão não é nova: é a mesma
pela qual `care_is_admin_or_gg` mantém o admin do aplicativo no topo, impedir que alguém fique
trancado do lado de fora quando a tabela de papéis está vazia.

> **Para contrato, explícito é melhor que herdado.** Custo aceito e dito antes de aplicar: quando
> abrir a quarta unidade, cada crachá precisa ser editado à mão.

---

#### Os sete prompts, com commit e o que eu medi em cada um

| | commit | o quê |
|---|---|---|
| **50** | `17618eaf` | tira o `beforeLoad` do Finance de `/legal/contratos` — 5 linhas apagadas, 0 escritas |
| **51** | `66230cd8` | migration `0008`: `unit_ids`, os dois `check`, `legal_convite_aceitar`, `legal_pode_unidade`, `legal_pode_escrever`, `legal_minhas_unidades` |
| **51b** | `56790a2e` | migration `0009`: `legal_pode_conferir` passa a olhar a unidade |
| **52** | `6bc8551c` | convite marca unidades, crachás agrupados, e-mail em lista, `scopeWording: "lista"` |
| **53** | `1121f172` | migration `0010`: `check` no `perfil`; `PERFIS`/`PERFIL_LABEL`/`ehPerfil`; `listContratos` ganha `perfil` e `pendencias` |
| **54 + L55** | `621e38a4` | os três níveis, e as três correções deles |
| **L56** | `0642ec90` | carregando ≠ vazio no nível 1 — **aplicado, não publicado** |

**Conferido no banco, não no relatório:** `legal_invites_unidades_ck` = `admin` com 0 unidades,
outros ≥ 1; `legal_user_roles_unit_ck` **sem nenhuma menção a `gerente`**; o convite do Leandro
atravessou a retrocarga como `diretor · unit_ids = {ari,rdp,tai}`; as **21** policies seguem
`23f0579add3738e6183b05c91d60b871` e as **13** `legal_worker_*` seguem
`ce6be47052259f7064adb715cb5edbd7`; 2 contratos, 16 campos, 7 faixas, 3 documentos, 1 crachá.

⭐ **`legal_minhas_unidades()` reusa o predicado em vez de repetir a regra** — ela pergunta
`legal_pode_unidade(auth.uid(), u.id)` unidade por unidade. Não existe segunda cópia para divergir.

⚠️ **Alarme falso que eu quase levantei:** o `0008_snapshot.json` vem quase vazio (`"tables": {}`).
Li o `0007_snapshot.json` **antes** de reclamar: é igualmente vazio e o `prevId` encadeia. **É o
padrão do projeto** — as migrations aqui são SQL à mão.

⚠️ **O Lovable recusa `drop column`.** O agente tentou a migration inteira do 53, foi recusado, e
reaplicou só o `check`, dizendo: *"Since the migration tool can't run a column drop, I'll apply just
the check constraint (…) and let the user know they'll need to run the drop statement themselves."*
**`legal_invites.unit_id` continua existindo, nula e sem leitor.** Recomendei **deixar** — apagar
coluna é apagar dado permanentemente, e ela guarda a unidade dos convites antigos. ⚠️ E o arquivo
`0010_legal_perfil_e_limpeza.sql` **não tem limpeza nenhuma dentro**: nome mentindo é dívida.

---

#### 🔴 O buraco que EU abri no 51, e o 51b fechou

```sql
-- como ficou depois do 51
create or replace function public.legal_pode_conferir(_uid uuid, _unit text) ...
  select _unit is not null and public.legal_actor_ativo(_uid) and (
       public.legal_admin_global(_uid)
    or public.legal_tem_papel(_uid, array['admin','diretor','gerente_geral','advogado']...))
```

⭐ **Ela recebe `_unit` e a única coisa que faz com ele é testar se não é nulo.** Antes do 51 isso era
inofensivo, porque diretor, gerente geral e advogado enxergavam mesmo todas as unidades. **O 51 mudou
isso e não mudou esta função.** Um advogado com crachá só da Taipas poderia **conferir um campo** e
**devolver um documento** do Rio das Pedras.

**Não é função esquecida num canto — é o portão de cinco coisas**, medido: a policy
`legal_devolucoes_devolver` e as RPCs `legal_conferir_campo`, `legal_desfazer_campo`,
`legal_conferir_faixa`, `legal_desfazer_faixa`.

**Como apareceu, e a técnica vale mais que o achado:** contei quantas vezes cada função cita `_unit`.

```
legal_pode_unidade    3   (assinatura · teste de nulo · comparação)
legal_pode_escrever   3
legal_pode_conferir   2   ← falta justamente a comparação
```

> ⭐ **Função que recebe um parâmetro e não o usa é uma pergunta que ninguém faz.** A contagem
> transforma isso num número — e o mesmo número serve de aceite depois. Refeita no 51b: **3 · 3 · 3**.

---

#### 🔴 Duas conversas dirigindo o mesmo projeto do Lovable, e uma mensagem morreu no meio

O prompt da navegação foi colado às **16:40**; às **16:44** entrou uma mensagem da conversa paralela
(o coletor de check-ins do EVO); às **16:47** o agente entregou **a dela**. O meu usou 16 ferramentas,
não escreveu resposta e não gerou commit. **Execução cortada.**

⚠️ **E as duas conversas chegaram no "prompt 54" no mesmo dia** — o dela é o coletor de check-ins, o
meu é a navegação. Mesma numeração, projeto compartilhado. **A partir daqui os meus levam `L`.**

**Recolado sozinho com um item 0 avisando da execução interrompida, funcionou.** ⚠️ E o commit
`621e38a4` saiu com **quatro** arquivos: os dois meus e os dois da outra conversa, que o agente
juntou na mesma corrida.

##### ⚠️ Erro meu no meio disso, e é de método
Eu disse ao Gustavo que a mensagem *"nunca foi respondida"* — inferindo de não ver linha de
assistente numa janela de seis mensagens que puxei. **A tela dele mostrava "Used 16 tools".** Então
me corrigi para o lugar errado ("não cole de novo, ele parou numa armadilha"), e tive de me corrigir
de volta. **O sinal direto que eu tinha na mão — não existe commit — estava certo o tempo todo; a
conclusão que tirei dele, não.**

> ⭐ **Inferir de um sinal indireto tendo o direto disponível.** É a terceira vez em duas sessões
> (S328, S337, aqui). O direto aqui era `latest_commit_sha`; o indireto foi "não vi mensagem no
> recorte que puxei".

---

#### 🔴 O consolidado disse «você não tem unidade» antes de saber

**Na primeiríssima carga de `https://m4gestaofitness.com.br/legal/contratos` depois de publicar**,
com a conta do administrador, que enxerga as três unidades:

```
CONTRATOS 0 · em 0 de 0 unidades · DOCUMENTOS 0 · PARA CONFERIR 0 · de 0 campos e degraus
Seu crachá do M4 Legal ainda não tem nenhuma unidade.
```

**Esperei 8 segundos e continuava assim.** ⚠️ **Não reproduzi** — nas cargas seguintes (2 s, 7 s,
15 s) veio tudo certo. Pode ter sido a função de servidor fria depois do deploy, ou a sessão ainda
não semeada. **Não sei qual, e não fingi que sabia.**

> ⭐ **A causa não muda o conserto, porque o defeito não é a lentidão: a tela afirmou um fato falso.**
> E os três zeros da faixa foram desenhados como se fossem medição.

É a mesma regra que já governa o módulo — `temDevolucaoAberta` devolve `null` para dizer "não sei",
`listContratos` zera a contagem inteira quando metade falha, `minhasUnidadesLegal` **lança** em vez
de devolver lista vazia. **Só a tela não obedecia.** O L56 separou três estados: **carregando** (sem
faixa nenhuma), **falhou** (com Recarregar) e **vazio de verdade**. O comentário que ficou no código:

```ts
// ⚠️ Nada de `?? []` aqui: transformar «ainda não sei» em «lista vazia» é
// exatamente o defeito — a tela afirmava «zero unidades» antes de saber.
```

⚠️ **E quem ia bater nisso é o Leandro:** o convite dele está pendente, e **a primeira carga dele vai
ser fria**. Ler "seu crachá não tem nenhuma unidade" no primeiro segundo faria ele achar que o
convite falhou.

⏳ **Residual que eu escopei para fora, de propósito:** nos níveis **2 e 3** a faixa ainda pode
desenhar `0 · 0 · 0` durante o carregamento. É alcançável por link direto com `?unidade=rdp`.

---

#### A árvore, medida na tela (não no relatório do agente)

Percorri a pré-visualização e a produção no Chrome dele. Nível 1: **«Consolidado»**,
`Aricanduva · Rio das Pedras · Taipas`, `CONTRATOS 2 · em 1 de 3 unidades`,
`DOCUMENTOS 3 · 31 páginas lidas`, `PARA CONFERIR 13 · de 23 campos e degraus`, Aricanduva e Taipas
como linhas mortas sem seta. Nível 2: `‹ Todas as unidades` → Locação (13 por conferir · 2 contratos)
e Franquia (nenhum contrato guardado). Nível 3: `‹ Rio das Pedras` → a tabela **sem a coluna Unidade
e com a coluna PENDÊNCIAS**, ACADEMIA **11** e ESTACIONAMENTO **2**. A linha expandida da ACADEMIA
traz os dois documentos (`Aditivo - RDP.pdf`, 5 pág.; `Contrato Locacao - RDP.pdf`, 18 pág.) com os
**cinco** botões: Ver, Baixar, Reenviar para leitura, Devolver, Remover. A ficha abre inteira.

⭐ **A etiqueta é CINZA** — vista no pixel, não no código.

⭐ **A armadilha que separava dois casos parecidos passou:**
```
?unidade=rdp&categoria=xpto      →  NÍVEL 2   (categoria inventada volta um nível)
?unidade=rdp&categoria=franquia  →  NÍVEL 3   (categoria real vazia mostra a tabela vazia)
?unidade=zzz                     →  «Unidade fora do seu acesso»
```

⚠️ O agente **não cravou** qual das duas pontas deixava o `xpto` passar: mudou o `validateSearch`
para **omitir a chave** em vez de escrever `undefined` **e** pôs uma segunda tranca no componente.
Cinto e suspensório; funciona, mas a causa exata ficou sem nome.

**E `/legal/usuarios` fechou itens do 52 que eu nunca tinha conseguido ver:** o crachá do admin em
**uma** linha (não três), o convite do Leandro mostrando **`Aricanduva · Rio das Pedras · Taipas`**
escritas, o seletor em caixinhas, e a trava **«Escolha pelo menos uma unidade»**. E
`usuarios.tsx:232` → `style={{ accentColor: LEGAL_AZUL }}`, sem `#468ADD` literal.

---

#### ⚠️ Dois erros meus de especificação
1. **O «de 23» era impossível.** O prompt 54 mandou a faixa dizer *"de 23 campos e degraus"* e ao
   mesmo tempo proibiu tocar em `.functions.ts` — mas o total não existia em `listContratos`. O
   agente degradou para "campos e degraus" em silêncio, e estava certo em não poder. O L55 liberou o
   arquivo e resolveu **sem consulta nova**: as mesmas duas consultas passaram a trazer
   `conferido_em` e contam pendentes e total na mesma passada (`conferiveis: number | null`).
2. **Pedi âmbar onde o protótipo proíbe âmbar** (registrado na S338), e o L55/54 devolveram a
   etiqueta ao neutro.

#### ⏳ Fica aberto
- **Publicar o L56** — é o único da noite ainda não em produção.
- ⭐ **Reenviar o convite do Leandro.** O dele é de 04:20, o link provavelmente morreu, e **Reenviar
  gera link novo e manda o e-mail já no formato de lista**. ⚠️ **Ninguém nunca entrou no M4 Legal por
  uma conta que não a do dono** — todos os guardas desta madrugada seguem conferidos por leitura.
- **A barra do topo** (`M4 Legal │ Todas as unidades` + troca de unidade no menu). Ficou de fora de
  todo prompt de propósito: mora no `AppShell`, chrome compartilhado com Finance e Care. ⭐ **E o
  consolidado mudou a premissa dela** — o desenho de 31/08 assumia unidade escolhida; agora o nível 1
  não tem nenhuma. O mockup aprovado hoje (`08235dd6`) já resolve isso.
- As **13 reconferências** (só o Gustavo aperta Confirmar); **a porta de entrada da franquia** —
  nenhuma tela cria contrato com `perfil = 'franquia'`, e o que destrava é o gabarito da S312.
- Dívidas: `legal_invites.unit_id` morta; nome do `0010`; a faixa nos níveis 2 e 3 durante o
  carregamento; o `scopeWording: "unidade"` do Care, que escreveria *"da unidade A, B"* se algum dia
  houver duas.
