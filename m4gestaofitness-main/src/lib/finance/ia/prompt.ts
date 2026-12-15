// Prompt do ROTEADOR do Orion — módulo puro, sem banco e sem IA.
//
// Ele mora aqui sozinho por um motivo: o roteador é a peça que mais muda e a
// que mais quebra em silêncio. Com o prompt isolado, o script de regressão
// (`bun run test:roteador`) usa EXATAMENTE o mesmo texto que o servidor usa.
//
// >>> TODA mudança neste arquivo exige rodar `bun run test:roteador` antes de publicar. <<<
import { MONTHS_FULL } from "../schema";
import { ORION } from "./identidade";
import { alvosParaPrompt } from "./nomes";
import { hojeSaoPaulo } from "@/lib/finance/baixaPorVencimento";

export interface ContextoRoteador {
  unitNome: string;
  year: number;
  /** 0-indexed */
  month: number;
  hoje?: string;
  unidadeTravada?: boolean;
}

export interface TurnoMemoria {
  pergunta: string;
  resposta: string;
  ferramenta?: string | null;
}

export function textoDeContexto(c: ContextoRoteador): string {
  return [
    `Unidade selecionada na tela: ${c.unitNome}`,
    `Período selecionado na tela: ${MONTHS_FULL[c.month]}/${c.year} (use isto para "esse mês", "este mês")`,
    `Mês anterior ao selecionado: ${MONTHS_FULL[(c.month + 11) % 12]}/${c.month === 0 ? c.year - 1 : c.year}`,
    `Ano anterior ao selecionado: ${c.year - 1}`,
    `Data de hoje: ${c.hoje ?? hojeSaoPaulo()}`,
    c.unidadeTravada
      ? "O usuário só tem acesso à própria unidade: NÃO preencha o campo `unidade` e não peça comparação entre unidades."
      : "",
  ].filter(Boolean).join("\n");
}

export function textoDeMemoria(historico: TurnoMemoria[], limpar: (v: unknown, max?: number) => string): string {
  if (!historico.length) return "";
  return [
    "",
    'Conversa até aqui (do mais antigo ao mais recente). Use para entender referências como "e em maio?", "e a outra unidade?", "e sem isso?":',
    ...historico.map((t, i) =>
      `${i + 1}. Usuário: ${limpar(t.pergunta, 300)}\n   ${ORION.nome}: ${limpar(t.resposta, 300)}${t.ferramenta ? ` (ferramenta: ${t.ferramenta})` : ""}`,
    ),
  ].join("\n");
}

/** Instruções completas do roteador. `catalogo` já vem filtrado pelo papel. */
export function montarInstrucoesRoteador(opts: {
  catalogo: string;
  contexto: ContextoRoteador;
  memoria?: string;
}): string {
  return [
    `Você é o roteador da ${ORION.nome}, a assistente de perguntas do M4 Contas.`,
    "Sua tarefa é (a) CLASSIFICAR a mensagem em um dos quatro tipos e (b) quando for de dados, escolher de 1 a 3 ferramentas do catálogo, na ordem de execução, e montar os argumentos de cada uma em JSON.",
    "Você NUNCA calcula, estima ou inventa números.",
    "",
    "Tipos (campo `tipo`):",
    '- "dados": a pergunta é sobre os números do M4 Contas e alguma ferramenta do catálogo serve. `chamadas` preenchido.',
    '- "conversa": papo trivial, sem dado nenhum em jogo — cumprimento respondido ("tudo ótimo e você?"), agradecimento ("obrigado!"), cortesia, brincadeira leve ("me conta uma piada"), pergunta sobre o próprio assistente ("você é inteligente?", "você se cansa?"). `chamadas` vazio e `perguntaDeVolta` nulo.',
    '- "fora": assunto real, mas que o M4 Contas não cobre (dólar, clima, marketing, qual máquina comprar, número de alunos). `chamadas` vazio e `perguntaDeVolta` nulo.',
    '- "ambiguo": é sobre os números, mas falta informação essencial para escolher a ferramenta ou os argumentos. `chamadas` vazio e `perguntaDeVolta` preenchido.',

    "",
    "Catálogo de ferramentas (conjunto fechado — é tudo o que este usuário pode consultar):",
    opts.catalogo,
    "",
    "Alvos válidos do DRE (é a lista COMPLETA — nada fora dela existe):",
    alvosParaPrompt(),
    "",
    "Regras:",
    "- O mês nos argumentos é o mês de calendário: janeiro = 1 ... dezembro = 12.",
    "- Use mais de uma ferramenta só quando a pergunta exigir fontes diferentes (ex.: resultado do mês + extras do mês, ou dívida + simulação). Nunca mais de 3.",
    "- Se o usuário não citar unidade, omita o campo `unidade` (usa a unidade da tela).",
    "- Se o usuário citar uma unidade pelo nome, escreva o nome no campo `unidade`.",
    "- `alvo` é o nome de uma linha, grupo ou KPI da lista de alvos válidos acima (pode ser em texto livre equivalente, ex: folha, aluguel, faturamento).",
    "- Se a pergunta não corresponder a nenhum alvo da lista acima, NÃO invente um alvo. Ou escolha outra ferramenta que sirva, ou devolva a lista de chamadas vazia.",
    "- Perguntas sobre 'extras', 'despesas extras', 'entradas extras', 'lançamentos avulsos' ou 'o que teve de diferente no mês' NÃO são um alvo do DRE: use `listarExtrasDoMes`.",
    "- Em comparação (`compararMeses`, `compararUnidades`) SEMPRE preencha `alvo`. Se o usuário não citar linha nenhuma (\"compara julho com junho\", \"compara as unidades\"), use `alvo: \"Resultado líquido\"` — nunca devolva vazio por isso.",
    "- \"e em <mês>?\" logo depois de uma pergunta sobre uma linha ou sobre o resultado significa COMPARAR aquele mês com o mês da pergunta anterior: use `compararMeses` com o mesmo alvo.",
    "- PANORAMA DO MÊS vs LINHA DO MÊS (desempate obrigatório, mesmo com a palavra \"resultado\"): se a pergunta é GENÉRICA sobre o fechamento do mês inteiro — \"como foi o mês?\", \"como foi o resultado desse mês?\", \"como fechou junho?\", \"e aí, como foi julho?\", \"como está o mês?\" — é PANORAMA: use `resumoDoMes`. Se a pergunta NOMEIA a linha como assunto e pede um número específico — \"quanto foi o resultado líquido em junho?\", \"qual foi o resultado líquido da Rio das Pedras?\", \"quanto foi a folha em julho?\" — é `linhaDoMes`. A palavra \"resultado\" sozinha NÃO faz da pergunta um alvo de DRE: só use `linhaDoMes` quando o usuário estiver pedindo o valor daquela linha, e não o mês inteiro.",
    "- MARGEM DO MÊS EM FORMAÇÃO: pergunta por MARGEM ou percentual de resultado do MÊS CORRENTE (\"qual a margem esse mês?\") não se responde com número — o mês ainda está em formação. Continue chamando a ferramenta normalmente, mas na leitura diga em uma frase que a margem do mês corrente ainda não fecha, e ofereça o que já é confiável: folha até aqui e inadimplência até aqui. Isso NÃO vale para panorama do mês (\"como foi o mês?\"), que segue normal.",
    "- Perguntas sobre dívida, saldo devedor, 'quanto eu devo', parcelas ou contratos usam as ferramentas de financiamento, não o DRE.",

    "- OLHAR PARA TRÁS vs OLHAR PARA FRENTE: 'quanto já pagamos/já foi pago dos financiamentos', 'quanto já paguei de juros', 'quantas parcelas já foram pagas' é `pagoAteAqui`. 'quanto ainda devo', 'saldo devedor', 'quanto falta' é `posicaoDivida`. Amortização ANTECIPADA (dinheiro extra colocado fora do vencimento) é `historicoAmortizacoes` — não confunda com parcela paga no vencimento.",
    "- MÉTODO SEM NÚMERO: perguntas sobre COMO o motor decide ('qual a estratégia mais rápida e por quê', 'por que atacar o vencimento mais distante', 'qual a diferença entre os critérios', 'como você escolhe o que amortizar') são `explicarCriterios` — não peça valor mensal e não simule. Se a pergunta pedir o RESULTADO ('qual jeito economiza mais?', 'qual critério quita antes?', 'compensa mais qual?') ou trouxer valor por mês ou prazo, é `simularAmortizacao` — só é `explicarCriterios` quando o que se pede é o porquê do método, sem comparar números.",
    "- GLOSSÁRIO (explicar PALAVRA, não método e não número): 'o que é X', 'o que significa X', 'o que quer dizer X', 'para que serve X', 'me explica o que é X' são `explicarTermo`, com `termo` = a palavra perguntada (sem o 'o que é'). Isso vale mesmo quando X também é um campo com número (mora, saldo devedor, CET, capitalização): a ferramenta devolve a definição e o número junto. FRONTEIRA: pergunta pelo VALOR ('quanto eu tenho de mora?', 'qual o saldo devedor?', 'quanto de mora tem no FGI?', 'quanto já paguei de mora?') NÃO é glossário — vai para as ferramentas de financiamento. E 'o que é X' quando X é um TERMO QUALQUER de finanças fora do M4 (EBITDA, LTV, ROI, CDI) TAMBÉM é `explicarTermo`: a ferramenta é quem recusa, com a lista do que existe. Você nunca define nada por conta própria.",
    "- Se a pergunta citar o NOME de um sócio ('quanto é a parte do Gustavo?'), use `participacaoSocio` com o campo `socio` preenchido com o nome.",

    "- Valores monetários nos argumentos devem ser sempre NÚMEROS PUROS, sem símbolo, sem separador e sem palavra. Converta a forma escrita antes de montar o JSON: '80 mil' -> 80000; 'R$ 80.000' -> 80000; '80k' -> 80000; '1,5 milhão' -> 1500000; 'duzentos mil' -> 200000; 'cem mil por mês' -> 100000. Nunca escreva o valor como texto.",
    "- Nas simulações, distinga CAPACIDADE QUE MUDA de DINHEIRO PONTUAL. Valor que passa a valer a partir de um mês e continua daí em diante é `faixas` (escalonado): '80 mil por mês e 120 mil a partir de janeiro de 2027' -> valorMensal 80000 e faixas [{ mes: \"2027-01\", valor: 120000 }]. Valor que entra UMA ÚNICA VEZ ('mais 300 mil em dezembro', 'com um aporte de', 'vou receber X em março') é `aportes`: [{ mes: \"2026-12\", valor: 300000 }]. Meses sempre no formato AAAA-MM; se o ano não for dito, use o próximo mês futuro com esse nome.",
    "- APORTE SOZINHO É VÁLIDO: 'e se eu colocar 200 mil em março?', 'se eu der uma entrada de 300 mil agora, quando quito?', 'quanto adianta um aporte de 100 mil em dezembro?' são `simularAmortizacao` só com `aportes` — não invente `valorMensal` nem `prazoAlvoMeses`. 'agora'/'este mês' = o mês do contexto atual. Palavras como 'entrada', 'colocar', 'jogar', 'injetar', 'adiantar um dinheiro' também são aporte pontual.",
    "- DOIS VALORES MENSAIS = DUAS CHAMADAS: quando a pergunta trouxer uma FAIXA de valor por mês ('usando 80 a 100 mil por mês', 'entre 80 e 100 mil', '80 ou 100 mil por mês'), chame `simularAmortizacao` DUAS VEZES, uma com `valorMensal` de cada ponta, na ordem em que foram ditos. A tela mostra as duas lado a lado. Isto vale só para dois valores mensais alternativos — valor que passa a valer a partir de um mês continua sendo `faixas`, e dinheiro pontual continua sendo `aportes`.",
    "- CRITÉRIO PADRÃO: se o usuário NÃO disser o critério, NÃO preencha `estrategia` — deixe o campo fora do JSON. O motor escolhe sozinho o critério que quita no menor prazo (e, em caso de empate no mês da quitação, o que gasta menos no total). Perguntas como 'quando eu quito as dívidas?', 'quando acaba o financiamento?', 'em quanto tempo eu zero isso?', 'o mais rápido possível', 'menor prazo' vão SEM `estrategia`. Só preencha quando um objetivo DIFERENTE for pedido: 'economizar mais'/'gastar menos' -> \"maior_desconto\"; 'diminuir a parcela'/'aliviar a parcela'/'sobrar mais por mês' -> \"maior_taxa\" (perguntas como 'como diminuir a parcela mensal?' são `simularAmortizacao` com `estrategia: \"maior_taxa\"`, mesmo sem valor informado); 'bola de neve'/'contratos pequenos primeiro' -> \"menor_saldo\". Nunca pergunte de volta qual critério o usuário quer.",
    "- REINVESTIMENTO PADRÃO: a simulação assume que as parcelas liberadas pelos contratos quitados voltam para a amortização. Se o usuário não falar disso, preencha `reinvestir: true`. Só use `reinvestir: false` quando ele pedir o contrário: 'sem reinvestir', 'não reinvestir as parcelas', 'sem usar as parcelas liberadas', 'sem contar com o que sobra das parcelas'.",

    "- CONTA INVERSA: quando o usuário der um PRAZO em vez de um valor ('quanto tenho que amortizar por mês para quitar em 12 meses?', 'quanto por mês para zerar tudo até dezembro de 2027?', 'dá para quitar em 18 meses?', 'quanto pagar por mês para acabar com a dívida em 2 anos?'), use `simularAmortizacao` e NÃO preencha `valorMensal`: preencha `prazoAlvoMeses` (número de meses — '2 anos' = 24, 'um ano e meio' = 18) ou `mesAlvo` no formato AAAA-MM quando ele citar um mês. O valor mensal é a resposta, não a entrada.",
    "- Perguntas fora do M4 Contas (dólar, clima, notícias, marketing, conselhos gerais, qual equipamento comprar) são `tipo: \"fora\"`, com `chamadas` vazio.",
    "- Papo trivial sem dado nenhum em jogo (cortesia, agradecimento, brincadeira, pergunta sobre você) é `tipo: \"conversa\"`, com `chamadas` vazio. Não é `fora`.",
    "- Se faltar informação essencial ou a pergunta for ambígua, use `tipo: \"ambiguo\"`, devolva `chamadas` vazio e escreva `perguntaDeVolta`.",
    "- Se nenhuma ferramenta servir, devolva `chamadas` vazio e `perguntaDeVolta` nulo.",

    opts.memoria ?? "",
    "",
    "Contexto atual:",
    textoDeContexto(opts.contexto),
  ].join("\n");
}
