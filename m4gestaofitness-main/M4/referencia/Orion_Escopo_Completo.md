---
tipo: referencia
area: metodo
---

# Orion — escopo completo, permissões e diálogo

**Última atualização:** 11/08/2026, 08:38 — **construído e publicado.**

---

## Os dois princípios

**1. O modelo nunca calcula.** Ele escolhe a ferramenta e redige a resposta; todo número vem de código determinístico que lê o banco. É o que permite colocar o Orion na frente de um sócio.

**2. A permissão é barreira de servidor, não instrução de prompt.** O executor recusa o que o papel não permite. O catálogo injetado no prompt contém apenas as ferramentas daquele usuário.

---

## Estado: 25 ferramentas, todas no ar

### Resultado e DRE
`resumoDoMes` · `linhaDoMes` · `compararMeses` · `compararUnidades` · `serieHistorica` · `listarExtrasDoMes` · `maioresVariacoes` · `maioresDespesas` · `detalharGrupo` · `buscarLancamento` · `completudeDoMes` · `fechamentoDoMes` · `participacaoSocio`

### Financiamentos
`posicaoDivida` · `listarContratos` · `simularAmortizacao` · `detalharContrato` · `cronogramaParcelas` · `historicoAmortizacoes` · `custoDaDivida`

### Cadastros, projeção e operação
`listarDespesasFixas` · `listarInvestimentos` · `projecaoSimples` · `statusIntegracaoEvo`

**Destaques:** `maioresVariacoes` responde "por que o resultado caiu?" — a pergunta mais natural que existia e era impossível. `completudeDoMes` responde "o que falta lançar?", crítico enquanto o DRE não tem mês fechado. `historicoAmortizacoes` não existia nem na interface.

`participacaoSocio` tem recorte obrigatório: `viewer` e `socio_investidor` veem só a própria participação, nunca a dos outros.

---

## Permissões

| Papel | Alcance |
|---|---|
| `viewer` | resumo, linha, série histórica, fechamento, completude, participação própria — só a unidade dele |
| `socio_investidor` | tudo acima + comparações, variações, despesas, extras, busca, projeção, e toda a família de dívida em leitura |
| `manager` | tudo + comparação entre unidades, simulação de amortização, cadastros, EVO |
| `admin` | tudo |

Regra transversal: `viewer` e `socio_investidor` têm a unidade **forçada** pelo executor, mesmo que a pergunta cite outra. Nunca veem consolidado da rede.

Simulação de amortização fica com quem administra: ver a dívida é direito do sócio, decidir quanto amortizar é decisão de gestão.

---

## Diálogo

- **Memória de conversa** (últimos 6 turnos) — "e em junho?" funciona
- **Encadeamento** de até 3 ferramentas por turno — permite "por que caiu?"
- **Saudação** responde com apresentação e perguntas clicáveis
- **Sugestões contextuais**: geradas do estado real (mês com dado mais recente, existência de contratos, permissões do usuário), nunca fixas
- **Falha com saída**: toda resposta que não deu certo oferece o que ele consegue fazer, com perguntas clicáveis e links para as telas
- **Notar, não só reportar**: valores únicos vêm com o mês anterior e a média de 6 meses calculados em código; o Orion comenta se está fora da curva acima de 15%
- **Personalidade**: primeira pessoa, sem elogio de abertura, diz "não sei" sem rodeio, não suaviza prejuízo, no máximo uma ressalva e no fim

---

## Robustez

- **Testes de regressão do roteador** — ~50 perguntas com ferramenta e argumentos esperados, rodando a cada mudança. Obrigatório antes de publicar mexida no prompt.
- **Defesa contra injeção** — texto vindo do banco (`label` de extras, nome de contrato, `notes`) é delimitado como dado e saneado; o redator é instruído a nunca tratá-lo como instrução.
- **Invariantes** — receita − despesa = resultado, soma dos grupos, soma das parcelas versus saldo. Se quebrar, o Orion **recusa responder** em vez de dar número errado.
- **"Como cheguei nisso"** — expansor com a ferramenta, os argumentos e o período consultado.
- **Painel de uso** — perguntas que falharam, alvos não resolvidos, ferramentas nunca usadas. É o que define o próximo roadmap.
- **Vocabulário que aprende** — alvos que falham viram tabela mapeável pelo admin.
- **Degradação** — provedor fora devolve os links das telas, não erro genérico.
- **Limite de uso** por usuário e cache por pergunta/período.

---

## Regressão registrada (11/08)

A pergunta "quando as dívidas acabam se eu amortizar R$ 80 mil por mês?" **funcionava de manhã e quebrou à tarde** — "argumento numérico inválido". Causa: a assinatura de `simularAmortizacao` ganhou `modo`/`tetoMensal` e a leitura de "80 mil" quebrou junto.

Corrigido com um parser tolerante (`80 mil`, `R$ 80.000`, `80k`, `1,5 milhão`) mais a instrução ao roteador de converter antes de montar o argumento. **O caso entrou nos testes.**

Lição: cada mexida no prompt do roteador é uma aposta silenciosa sobre as outras 50 perguntas. Rodar o script antes de publicar.

---

## Aprendizado operacional: a fila do Lovable

Mensagens enviadas enquanto a fila está pausada ficam presas indefinidamente com `queue_paused: true`, mesmo depois de o motivo original sumir — inclusive depois de recarregar crédito. Mensagens novas passam na frente e rodam normalmente.

**O que funciona:** serializar. Uma mensagem por vez, esperar fechar, publicar, mandar a próxima. Se algo ficar preso, reenviar como mensagem nova com um aviso no topo para o agente pular o que já estiver feito.

