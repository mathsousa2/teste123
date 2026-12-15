---
tipo: referencia
area: finance
---

# Desempenho — rodada 1 publicada e medida em produção

**25/08/2026.** Build dos quatro cortes de `prompt-lovable-desempenho.md`.
**Estado: publicado em `m4gestaofitness.com.br` e medido lá.**

Diagnóstico que originou: `Lentidao_Investigacao_Profunda_2026-08-25`.

## Primeiro, o que não podia mudar

Rio das Pedras, junho de 2026, `/finance/lancamentos`, **em produção**:

| | Antes | Depois |
|---|---|---|
| Faturamento | 470.366,17 | **470.366,17** |
| Despesa total | 492.409,62 | **492.409,62** |
| Resultado | −22.043,45 | **−22.043,45** |
| Margem | −4,7% | **−4,7%** |

Idênticos. Console limpo, sem hidratação, sem erro.

## O resultado em produção

| | Antes | Depois | |
|---|---|---|---|
| Chamadas de perfil por troca de aba | **4** | **0** | |
| Chamadas de `auth/v1/user` | 2 | **0** | |
| Conciliação — fim do carregamento | **4.504 ms** | **1.350 ms** | **−70%** |
| Resumo — fim do carregamento | **2.461 ms** | **1.226 ms** | **−50%** |
| Início das consultas da tela | +3.475 ms | **+291 ms** | **−92%** |
| `listExtras` na Conciliação | **393 KB** | **116 KB** | **−70%** |

Na Conciliação, `getBancoSaude`, `listExtras`, `bancoConciliadoPorLinha` e
`getBancoPendentes` agora **começam todas em +291 ms**, juntas. O funil sumiu.

## Função por função, com controle

Cinco chamadas cada, mediana, tudo no mesmo host. As quatro primeiras **não foram
tocadas** e servem de controle — o ruído delas fica em torno de zero, então o
ganho das duas últimas é do código, não do ambiente.

| Função | Antes | Depois | | Tocada? |
|---|---|---|---|---|
| `listCustomRows` | 254 ms | 307 ms | +21% | não |
| `getEntries` | 316 ms | 247 ms | −22% | não |
| `bancoConciliadoPorLinha` | 510 ms | 442 ms | −13% | não |
| `getBancoSaude` | 893 ms | 886 ms | −1% | não |
| **`getMyProfile`** | **649 ms** | **300 ms** | **−54%** | **sim** |
| **`listExtras`** (sem ano) | **921 ms** | **513 ms** | **−44%** | **sim** |

O `listExtras` em 513 ms bate exatamente a previsão do prompt (~500 ms): quatro
consultas em fila viraram duas ondas.

## O recorte por ano está provado, não presumido

O painel do DRE de agosto/2026 mostra `Financiamentos · CADASTRO ×8 ·
R$ 159.213,54`. Conferido direto no banco:

```sql
select count(distinct p.financiamento_id), count(*), sum(p.valor_parcela)
  from financiamento_parcelas p join financiamentos f on f.id = p.financiamento_id
 where f.unit_id='rdp' and p.vencimento between '2026-08-01' and '2026-08-31'
   and p.status is distinct from 'quitada_antecipado';
-- 8 contratos · 8 parcelas · 159213.54
```

Bate ao centavo. O recorte não perdeu linha nenhuma.

**A virada de ano também está certa**, conferida no código: a consulta viva usa
`["extras", unitId, compAno]` — o ano da **competência**, não o do seletor. Se
alguém classificar em janeiro uma despesa de dezembro do ano anterior, o React
Query busca a fatia do outro ano em vez de servir a errada. O aquecimento da rota
usa o ano do período e vira um erro de cache nesse caso — perde-se o
adiantamento, não a correção.

## O logout foi testado

O Gustavo saiu da conta antes de publicar. Medido no navegador logo depois:
**nenhuma chave de sessão no `localStorage`** — nem access token, nem refresh
token. O redirecionamento preservou o destino
(`/finance/login?redirect=/finance/lancamentos?unit=rdp&year=2026&month=5`), que é
o caminho de erro novo do `beforeLoad` funcionando como escrito. Entrou de novo e
tudo voltou normal.

Continua **sem teste**: trocar a própria senha e o fluxo de onboarding.

## O que o agente fez além do pedido, e está certo

**A identidade não vai para o IndexedDB** — excluída no `shouldDehydrateQuery`.
Não estava no prompt. Está certo por dois motivos: o dado é fresco demais para
repousar em disco, e resolve de lambuja parte da observação sobre dados sensíveis
guardados no navegador.

Também encontrou **quatro rotas admin** com `getMyProfile` no próprio
`beforeLoad`, não só a Conciliação, e trocou todas para ler `context.profile`.

## O que sobrou do diagnóstico

A causa nº 1 continua de pé: **~250 ms por consulta ao banco, contra 17 ms de
trabalho real**. Não foi tocada nesta rodada — é conversa com a Lovable sobre
conexão reaproveitada e região do servidor. É a única alavanca que melhora tudo de
uma vez.

Também seguem em aberto, do mesmo diagnóstico: `ssr: false` na primeira carga, os
83 arquivos de JS, o remonte completo depois da hidratação, e o `listExtras` sem
recorte nas outras telas (Dashboard, Lançamentos, Histórico, Projeção continuam
recebendo os 393 KB).

## Nota do painel

Durante o build o Lovable reexibiu o achado *"Failed batch classification leaves
half the work saved"*. **É reincidência do painel, não do defeito** — conferido no
banco e no código. Ver `Conciliacao_Lote_Tudo_ou_Nada_2026-08-24`.

E o painel de segurança com 5 itens e o botão **"Tentar corrigir tudo"** continua
valendo a regra de sempre: **nunca apertar** — ele reescreve RLS e permissão de
função sem supervisão.

