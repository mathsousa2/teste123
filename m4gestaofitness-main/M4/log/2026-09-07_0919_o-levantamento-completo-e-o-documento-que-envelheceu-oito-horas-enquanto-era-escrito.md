---
data: 2026-09-07 09:19 UTC
titulo: O levantamento completo — e o documento que envelheceu oito horas enquanto era escrito
estado: PUBLICADO, artifact 8ca00c0a
---

## O pedido

> *«Faça um documento de tudo que combinamos e tudo que já fizemos e o que ainda está pendente,
> não falhe.»*

Entregue como artifact — **`Estado do M4`**, `https://claude.ai/code/artifact/8ca00c0a-4dfe-4789-baa0-cb2ef48352cf`.
Seis seções: o estado medido agora · o que combinamos · o que está feito · o que está pendente ·
a fila herdada que estava errada · o caminho crítico.

## Método

Três varreduras independentes sobre os ~290 documentos do Projeto, em paralelo — decisões, o que
está construído, e pendências **com verificação cruzada de quais já fecharam** — mais medição
direta no banco vivo e na API da Lovable. ⭐ **Nada foi escrito de memória.**

## 🔴 O documento envelheceu enquanto era escrito

Comecei às **01:20 UTC**. Ao ir gravar, às **09:19**, medi de novo — e o projeto tinha andado
**catorze commits** entre 06/09 15:33 e 07/09 03:48, de outra conversa. **Refiz as partes voláteis
antes de entregar.**

| | às 01:20 | às 09:19 |
|---|---|---|
| produção | `34c018a9`, publicada 01:07 | **`ff24839e`, publicada 03:51** |
| suíte (relatada) | 921 | **968** |
| `claude/m4-legal` atrás | 4 commits | **~14 commits** |

⭐ **A lição, e ela é da mesma família das outras desta semana:** *documento de estado tem prazo de
validade em horas quando duas conversas constroem em paralelo.* Não basta medir antes de escrever —
tem de **remedir antes de gravar**, que é exatamente o passo 3 da convenção do registro, aplicado a
um documento que não é do log.

## As medições que contradizem o registro

- 🔴 **Migrations: 33, não 31.** O §7 do `CLAUDE.md` ainda diz 31. ⭐ **E agora sei o que entrou:**
  a **0031** é `legal_conceder_papel`, escrita e aplicada às 01:57 de hoje.
- 🔴 **As «13 reconferências» são 35.** Medido: **7 de 38** campos e **3 de 7** faixas conferidos.
  As 13 da locação continuam lá; as duas cadeias de IPTU acrescentaram **22 campos** ao
  denominador, e o registro não acompanhou.
- ⚠️ **Sete das dezessete pendências da fila herdada estavam vencidas ou mal descritas** —
  `legal_minhas_unidades()` existe; o guarda de `/legal/contratos` não existe mais; o `fly deploy`
  já tinha sido feito; as «7 decisões do §8» são 4; as «4 perguntas à Lovable» viraram 6 e foram
  enviadas.

**Os cinco eixos que batem**, revalidados: policies 23 · `c3cfb4422bf0c14078214d8d9ab68964` ·
funções `legal_worker_*` 15 · `75aeec1318acd98ceb997be9f4a19ead` · gabarito texto
`a16087b5542d5aa2e1f61f0ae13c7262` · alcançáveis por `anon` **0** · tabelas **12/12** com RLS.

## ⭐ O `diretor` × `manager` foi resolvido — por outro caminho

A pendência mais repetida do acervo (em 16 logs) **não virou migration nas 55 policies.** A
`0031` usa `legal_direcao()` como guarda — *«a MESMA que `convidarParaLegal` já exigia: nenhuma
porta nova, o mesmo porteiro»*. **Nenhum valor novo no `app_role`.**

⚠️ **O que resta é o outro lado:** o desenho da conciliação de dois lados prevê um **diretor do
Finance** que pede ao diretor do Legal. Esse ainda não existe.

## Achados novos que entraram na fila

- 🔴 **O backup leva 6 tabelas de 81.** `exportFullBackup` não leva nenhuma `care_*` nem `legal_*`.
  *«Um backup que parece completo e não é vale menos que nenhum.»* A seção foi **interditada por
  decisão**, mas o arquivo continua existindo.
- ⚠️ **Dois cadastros de unidade independentes** que ninguém reconcilia: `care_units` (uuid) e
  `units` (código).
- ⚠️ **`legal_pode_conferir` autoriza `advogado`**, mas a tabela de papéis do Gustavo diz «ainda
  não». Uma das duas se moveu. Como não há advogado cadastrado, ninguém notaria.
- ⚠️ **O registro dizia que `diretor` passa por papel (`unit_id` nulo). Não passa** — só `admin`.
  O `diretor` passa por `unit_id`, igual ao `gerente`; é por isso que o Leandro tem três linhas.

## ⚠️ Erros meus nesta sessão

1. 🔴 **Li a pergunta errada.** Quando o Gustavo perguntou *«vamos precisar criar um usuário de
   diretor, certo?»*, respondi sobre **controle de acesso** — e ele estava falando do **fluxo de
   conciliação**. Duas medições inteiras gastas no alvo errado.
2. 🔴 **Especulei que a P3–P6 poderia fechar sem migration**, a partir de uma leitura parcial (o
   guarda removido). Errado pelo motivo certo: a migration não era para o guarda, era para o
   fluxo. ⭐ **Conclusão tirada de leitura parcial é palpite com cara de medição** — terceira vez
   nesta semana.
3. ⚠️ **Escrevi uma consulta com um nome de tabela inventado** (`legal_worker_campos_view_ou_tabela_placeholder`)
   e ela falhou inteira. Custou uma rodada.
4. ⚠️ **Confiei no relógio do contêiner sem cruzar.** Cruzei depois com o `now()` do Postgres, que
   confirmou — mas a ponte estava fora, e a regra do §8 manda cruzar **antes** de datar arquivo.

## Pendências ao fim

- ⏳ **A decisão A/B/C do seletor de papel** (recomendação B) e o push da `claude/m4-legal`.
  ⚠️ Agora com **~14 commits de rebase** e dois números falsos a corrigir no `CLAUDE.md` da branch:
  a suíte (diz 884) e as migrations (o §7 diz 31).
- ⏳ **Dar acesso ao Leandro pela `/configuracoes`** — ⭐ é o único jeito de **exercer** o controle
  de acesso em vez de lê-lo. Ninguém nunca entrou no M4 Legal por conta que não a do dono.
- ⏳ **As 35 conferências**; as 4 decisões vivas do §8; o `diretor` do Finance; o gabarito da
  franquia; o backup de 6 de 81; as 12 solicitações do Care; o projeto de ensaio a apagar.

