// Comparação entre o que o contrato diz (M4 Acordo) e o que está lançado no
// cadastro do M4 Contas. Módulo puro: sem React, sem Supabase, sem escrita.
import { MONTHS_FULL } from "@/lib/finance/schema";
import { REGIME_FRASE, deslocamentoDoRegime, type RegimePagamento } from "./regime";
import { contar } from "./plural";

/**
 * Campos lidos que o cadastro do Finance não tem onde guardar — e aqui isso é
 * uma AFIRMAÇÃO, não um esquecimento.
 *
 * ⭐ A regra que separa o que vai e o que fica: *o Legal guarda o que o papel
 * diz; o Finance guarda o que vira dinheiro.* Cadastro do imóvel, endereço,
 * contribuinte, solicitante, uso e as duas áreas são identidade e
 * característica do imóvel — o Finance existe para DRE, fluxo de caixa e
 * conciliação bancária, e não precisa saber a área construída.
 */
export const SEM_CONTRAPARTE = new Set<string>([
  // locação
  "indice_reajuste",
  "dia_vencimento",
  "locador",
  "imovel_endereco",
  "imovel_matricula",
  // IPTU — identidade e característica do imóvel, não dinheiro
  //
  // ⚠️ `notificacao_numero` SAIU desta lista em 05/09/2026: o NL é de DINHEIRO,
  // não de identidade — dentro do exercício, a Notificação de número maior
  // cancela e substitui a anterior, então é ele que diz qual valor vale. O
  // cadastro passou a guardá-lo em `meta.nl`. Não é esquecimento: é decisão.
  "cadastro_imovel",
  "endereco_imovel",
  "contribuinte",
  "solicitante",
  "uso",
  "area_construida",
  "area_terreno",
]);

/**
 * Os campos que `compararCampo` sabe confrontar com o cadastro.
 *
 * 🔴 Existe para o arame de tropeço do teste: TODO campo do gabarito tem de
 * estar OU aqui OU no `SEM_CONTRAPARTE`.
 */
export const CAMPOS_COMPARADOS = new Set<string>([
  "aluguel_mensal", "inicio_vigencia", "prazo_meses",
  "exercicio", "total_a_pagar", "vencimento_primeira", "notificacao_numero",
]);

/** `2026-02-22` → `22/02/2026`. Sem `new Date`: fuso não entra nesta fronteira. */
export function dataPT(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/**
 * O número da Notificação, normalizado para comparar: «01», «1» e « 1 » são o
 * mesmo número. `null` quando não dá para ler um número — e aí não se compara.
 *
 * ⚠️ Normaliza para COMPARAR; para MOSTRAR, use o texto como está escrito.
 */
export function numeroDaNotificacao(v: string | null | undefined): number | null {
  const m = (v ?? "").trim().match(/^0*(\d+)$/);
  return m ? Number(m[1]) : null;
}

/**
 * Aritmética de mês do M4 Contas: **mês é 0-indexed** — janeiro é 0,
 * dezembro é 11. Vale para `extras.start_month`, `end_month`, `meta.steps[]`,
 * `monthly_entries.month` e companhia.
 */
export function ym(ano: number, mes: number): number {
  return ano * 12 + mes;
}

/** Inverso de `ym`. O `mes` devolvido é 0-indexed. */
export function deYm(n: number): { ano: number; mes: number } {
  return { ano: Math.floor(n / 12), mes: ((n % 12) + 12) % 12 };
}

/**
 * De uma coluna de **data** (`YYYY-MM-DD`, mês 1-indexed no texto) para o par
 * ano/mês do Finance. `getUTCMonth()` já devolve 0-indexed. Esta conversão
 * existe uma vez só, aqui.
 */
export function mesDaData(iso: string): { ano: number; mes: number } | null {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() };
}

/** O DIA do mês de uma coluna de data. Existe porque o cadastro do IPTU
 *  guarda só o dia do vencimento, nunca a data inteira. */
export function diaDaData(iso: string): number | null {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.getUTCDate();
}

/** `Out/2024` — o rótulo sai de `MONTHS_FULL`, nunca de um array novo. */
export function rotuloMes(ano: number, mes: number): string {
  const nome = MONTHS_FULL[mes];
  return `${nome ? nome.slice(0, 3) : mes}/${ano}`;
}

export function moeda(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export interface CadastroDoExtra {
  monthlyValue: number | null;
  startYear: number | null;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  faixas: number;
  /**
   * O que o cadastro do IPTU guarda em `extras.meta`. OPCIONAIS porque um
   * cadastro de locação não tem nenhum dos três — e obrigar todo lugar a
   * escrever `ano: null` seria ruído.
   *
   * ⚠️ O preço de serem opcionais: se um dia alguém montar o cadastro e
   * esquecer de ler o `meta`, a comparação não quebra — ela devolve
   * `sem_valor`. ⭐ E isso é o modo de falhar CERTO: `sem_valor` diz «não
   * sei», que é a verdade. O que não pode voltar é `sem_contraparte`, que
   * afirma «não há».
   */
  /** `meta.ano` — o exercício do IPTU. */
  ano?: number | null;
  /** `meta.totalValue` — o total do exercício, não a parcela. */
  totalValue?: number | null;
  /** `meta.dueDay` — só o DIA do vencimento. O cadastro não guarda a data. */
  dueDay?: number | null;
  /**
   * `meta.dueDate` — a data INTEIRA do vencimento da 1ª parcela, `AAAA-MM-DD`.
   * ⭐ Quando existe, MANDA sobre o `dueDay`. Os cadastros antigos não a têm, e
   * é por isso que a comparação do dia continua existindo abaixo dela.
   */
  dueDate?: string | null;
  /**
   * `meta.nl` — o número da Notificação em que este cadastro se apoia, como
   * está escrito no papel. É de DINHEIRO: dentro do exercício, a de número
   * maior cancela e substitui a anterior.
   */
  nl?: string | null;
}

export interface CampoComparavel {
  campo: string;
  valorNum?: number | null;
  valorData?: string | null;

  naoEncontrado?: boolean;
  valorTexto?: string | null;
  valorConfirmado?: string | null;
}

export type Veredito =
  | { tipo: "confere"; noCadastro: string; corrigidoAMao?: boolean; explicacao?: string; semRegime?: boolean }
  | { tipo: "diverge"; noCadastro: string; noContrato: string; corrigidoAMao?: boolean; explicacao?: string; semRegime?: boolean }
  | { tipo: "sem_contraparte" }
  | { tipo: "sem_cadastro" }
  | { tipo: "sem_valor" }
  | { tipo: "cadastro_sem_fim" };


/** Prazo derivado do cadastro, com os dois extremos contando (igual ao DRE). */
export function prazoDoCadastro(c: CadastroDoExtra): number | null {
  if (c.startYear == null || c.startMonth == null || c.endYear == null || c.endMonth == null) return null;
  return ym(c.endYear, c.endMonth) - ym(c.startYear, c.startMonth) + 1;
}

function corrigido(campo: CampoComparavel): boolean {
  return !!campo.valorConfirmado && campo.valorConfirmado !== campo.valorTexto;
}

export function compararCampo(
  campo: CampoComparavel,
  cadastro: CadastroDoExtra | null,
  regime?: RegimePagamento | null,
  /**
   * Há degrau esperado no **próprio mês de início** da vigência? Nesse caso o
   * `monthly_value` é uma base que `effectiveMonthlyValue` nunca usa (o primeiro
   * degrau já manda), enquanto o contrato imprime o aluguel cheio: comparar os
   * dois acusaria divergência que não existe. Quem responde pelo valor então é
   * a comparação dos degraus, que é mais completa.
   */
  degrauNoInicio?: boolean,
): Veredito {
  if (SEM_CONTRAPARTE.has(campo.campo)) return { tipo: "sem_contraparte" };
  if (!cadastro) return { tipo: "sem_cadastro" };
  const marca = corrigido(campo) ? { corrigidoAMao: true } : {};

  if (campo.campo === "aluguel_mensal") {
    if (degrauNoInicio) return { tipo: "sem_contraparte" };
    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };
    if (cadastro.monthlyValue == null) return { tipo: "sem_valor" };
    const doCadastro = Number(cadastro.monthlyValue);
    const noCadastro = moeda(doCadastro);
    return doCadastro === campo.valorNum
      ? { tipo: "confere", noCadastro, ...marca }
      : { tipo: "diverge", noCadastro, noContrato: moeda(campo.valorNum), ...marca };
  }

  if (campo.campo === "inicio_vigencia") {
    if (campo.naoEncontrado || !campo.valorData) return { tipo: "sem_valor" };
    const doContrato = mesDaData(campo.valorData);
    if (!doContrato) return { tipo: "sem_valor" };
    if (cadastro.startYear == null || cadastro.startMonth == null) return { tipo: "sem_valor" };
    const noCadastro = rotuloMes(cadastro.startYear, cadastro.startMonth);
    // O cadastro marca o mês do pagamento: o esperado é o mês do contrato
    // deslocado pelo regime. Sem regime respondido não se desloca nada — e a
    // linha carrega a ressalva.
    const esperadoYm = ym(doContrato.ano, doContrato.mes) + deslocamentoDoRegime(regime);
    const esperado = deYm(esperadoYm);
    const ressalva = regime
      ? {
          explicacao:
            `o contrato começa em ${rotuloMes(doContrato.ano, doContrato.mes)} e paga ` +
            REGIME_FRASE[regime],
        }
      : { semRegime: true };
    const igual = ym(cadastro.startYear, cadastro.startMonth) === esperadoYm;
    return igual
      ? { tipo: "confere", noCadastro, ...marca, ...ressalva }
      : {
          tipo: "diverge",
          noCadastro,
          noContrato: rotuloMes(esperado.ano, esperado.mes),
          ...marca,
          ...ressalva,
        };
  }


  if (campo.campo === "prazo_meses") {
    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };
    if (cadastro.startYear == null || cadastro.startMonth == null) return { tipo: "sem_valor" };
    const derivado = prazoDoCadastro(cadastro);
    if (derivado == null) return { tipo: "cadastro_sem_fim" };
    const noCadastro = contar(derivado, "mês", "meses");
    return derivado === campo.valorNum
      ? { tipo: "confere", noCadastro, ...marca }
      : { tipo: "diverge", noCadastro, noContrato: contar(campo.valorNum, "mês", "meses"), ...marca };
  }

  if (campo.campo === "exercicio") {
    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };
    if (cadastro.ano == null) return { tipo: "sem_valor" };
    const noCadastro = String(cadastro.ano);
    return cadastro.ano === campo.valorNum
      ? { tipo: "confere", noCadastro, ...marca }
      : { tipo: "diverge", noCadastro, noContrato: String(campo.valorNum), ...marca };
  }

  if (campo.campo === "total_a_pagar") {
    if (campo.naoEncontrado || campo.valorNum == null) return { tipo: "sem_valor" };
    if (cadastro.totalValue == null) return { tipo: "sem_valor" };
    const noCadastro = moeda(cadastro.totalValue);
    // Comparado em CENTAVOS. `0.1 + 0.2 !== 0.3` em ponto flutuante, e um total
    // de IPTU vem de soma de parcelas — 118575.7 pode chegar como
    // 118575.69999999999 por caminhos diferentes e acusar divergência que não
    // existe. ⏳ `aluguel_mensal` ainda compara com `===` direto; é dívida
    // conhecida, e NÃO é para consertar neste prompt.
    const cent = (v: number) => Math.round(v * 100);
    return cent(cadastro.totalValue) === cent(campo.valorNum)
      ? { tipo: "confere", noCadastro, ...marca }
      : { tipo: "diverge", noCadastro, noContrato: moeda(campo.valorNum), ...marca };
  }

  if (campo.campo === "vencimento_primeira") {
    if (campo.naoEncontrado || !campo.valorData) return { tipo: "sem_valor" };
    const iso = campo.valorData.slice(0, 10);
    // ⭐ A data INTEIRA manda quando o cadastro a tem.
    if (cadastro.dueDate) {
      const noCadastro = dataPT(cadastro.dueDate);
      return cadastro.dueDate.slice(0, 10) === iso
        ? { tipo: "confere", noCadastro, ...marca }
        : { tipo: "diverge", noCadastro, noContrato: dataPT(iso), ...marca };
    }
    // 🔴 E a meia comparação CONTINUA existindo para o cadastro que ainda só
    // tem o dia. Trocá-la por «não sei» seria perder informação verdadeira:
    // dia 20 contra dia 22 é divergência real, e é a que está na tela hoje.
    if (cadastro.dueDay == null) return { tipo: "sem_valor" };
    const dia = diaDaData(iso);
    if (dia == null) return { tipo: "sem_valor" };
    const noCadastro = `dia ${cadastro.dueDay}`;
    const explicacao =
      "este cadastro ainda guarda só o dia do vencimento; a Notificação dá a data inteira. "
      + "A comparação é do dia.";
    return cadastro.dueDay === dia
      ? { tipo: "confere", noCadastro, explicacao, ...marca }
      : { tipo: "diverge", noCadastro, noContrato: `dia ${dia}`, explicacao, ...marca };
  }

  if (campo.campo === "notificacao_numero") {
    const texto = (campo.valorConfirmado ?? campo.valorTexto ?? "").trim();
    const lido = numeroDaNotificacao(texto);
    if (campo.naoEncontrado || lido == null) return { tipo: "sem_valor" };
    const noCad = numeroDaNotificacao(cadastro.nl);
    // 🔴 Cadastro sem NL é «não sei», NUNCA «não guarda esse dado»: a partir
    // deste prompt ele guarda, e quem não preencheu ainda não é o mesmo que
    // não ter onde pôr.
    if (noCad == null) return { tipo: "sem_valor" };
    const noCadastro = `NL ${cadastro.nl!.trim()}`;
    if (noCad === lido) return { tipo: "confere", noCadastro, ...marca };
    // ⭐ A diferença não é só «não bate»: ela diz de que lado está o papel
    // vigente, e isso é acionável.
    const explicacao = lido > noCad
      ? "a Notificação lida é mais nova que a do cadastro — o cadastro está apoiado numa "
        + "notificação que foi cancelada e substituída."
      : "a Notificação lida é mais VELHA que a do cadastro — o cadastro já foi atualizado por "
        + "uma notificação posterior, e este documento não é o vigente.";
    return { tipo: "diverge", noCadastro, noContrato: `NL ${texto}`, explicacao, ...marca };
  }

  // ⚠️ Chegar aqui é «ninguém me ensinou este campo», e a tela vai imprimir
  // «o cadastro do Finance não guarda esse dado» — uma afirmação que pode ser
  // falsa. Foi exatamente o que aconteceu com os onze campos do IPTU até
  // 04/09/2026. O teste `todo campo do gabarito tem contraparte declarada`
  // existe para que ninguém chegue aqui por esquecimento.
  return { tipo: "sem_contraparte" };
}

export function resumoComparacao(
  campos: readonly CampoComparavel[],
  cadastro: CadastroDoExtra | null,
  regime?: RegimePagamento | null,
  /** Quarta coisa contada: os degraus — e só quando o contrato tem faixas. */
  escalonamento?: { tipo: string } | null,
  /** Ver `compararCampo`: com degrau no mês de início, o aluguel cala. */
  degrauNoInicio?: boolean,
): { confere: number; diverge: number; comparaveis: number } {
  let confere = 0;
  let diverge = 0;
  let comparaveis = 0;
  for (const c of campos) {
    if (SEM_CONTRAPARTE.has(c.campo)) continue;
    const v = compararCampo(c, cadastro, regime, degrauNoInicio);
    if (v.tipo === "confere") { confere += 1; comparaveis += 1; }
    else if (v.tipo === "diverge") { diverge += 1; comparaveis += 1; }
  }
  if (escalonamento?.tipo === "confere") { confere += 1; comparaveis += 1; }
  else if (escalonamento?.tipo === "diverge" || escalonamento?.tipo === "incompleto") {
    // Leitura incompleta nunca vira verde: conta como divergência.
    diverge += 1; comparaveis += 1;
  }

  return { confere, diverge, comparaveis };
}

/** Texto do placar do cabeçalho. */
export function placarCadastro(
  r: { confere: number; diverge: number; comparaveis: number },
): { texto: string; tom: "ok" | "aviso" | "neutro" } {
  if (r.comparaveis === 0) return { texto: "nada a comparar", tom: "neutro" };
  if (r.diverge === 0) return { texto: `${r.confere} de ${r.comparaveis} conferem`, tom: "ok" };
  return { texto: `${r.diverge} de ${r.comparaveis} divergem`, tom: "aviso" };
}

/**
 * «A, B e C» — a enumeração como se escreve em português. Existe separada para
 * ter teste próprio: é ela que erra silenciosamente com um item só.
 */
export function listarPT(itens: readonly string[]): string {
  if (itens.length === 0) return "";
  if (itens.length === 1) return itens[0]!;
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * O que esta comparação olha, NA CATEGORIA DESTA CADEIA.
 *
 * 🔴 Antes era uma frase fixa que descrevia a comparação da locação — «o valor
 * mensal, o mês de início, a quantidade de meses e os degraus» — e era impressa
 * também na ficha do IPTU, onde NENHUMA das quatro é comparada. Pior que texto
 * genérico: texto que descreve errado o que a tela está mostrando. Com o placar
 * dizendo «1 de 3 divergem» logo acima, quem lia concluía que a divergência à
 * vista não estava coberta.
 *
 * ⭐ Agora sai do cruzamento de duas coisas que já existem: o gabarito da
 * categoria (rótulo e ordem, do banco) e `CAMPOS_COMPARADOS` (o que
 * `compararCampo` sabe confrontar). Categoria nova entra sem tocar aqui.
 *
 * ⚠️ Sem gabarito a função NÃO chuta uma lista: diz que não sabe. Uma frase
 * vaga é ruim; uma frase errada sobre o que a tela está afirmando é pior.
 */
export function avisoDeLimites(entrada: {
  /** O gabarito da categoria. `null` = não consegui ler. */
  gabarito: ReadonlyArray<{ campo: string; rotulo: string }> | null;
  /** A cadeia tem degraus de valor — lidos do documento ou lançados no cadastro. */
  temDegraus: boolean;
  /** Quantos documentos a cadeia tem. */
  documentos: number;
  /**
   * A cadeia tem cadastro do M4 Contas ligado?
   *
   * 🔴 Sem ele NÃO HÁ comparação acontecendo, e o presente do indicativo mente:
   * medido em 05/09, a ficha da Aricanduva dizia «Esta comparação olha…» ao
   * lado de onze campos sem uma única linha «no cadastro:». ⭐ A informação é
   * boa e fica; o que muda é o TEMPO do verbo, e uma frase que diz por quê.
   */
  temCadastro: boolean;
}): string {
  if (!entrada.gabarito) {
    return "Não consegui ler o gabarito desta categoria, então não sei dizer o que esta comparação olha.";
  }
  const olhados = entrada.gabarito.filter((g) => CAMPOS_COMPARADOS.has(g.campo));
  const fora = entrada.gabarito.length - olhados.length;
  const degraus = entrada.temDegraus ? " — e os degraus de valor" : "";

  const semCadastro = !entrada.temCadastro;
  // ⭐ Só o verbo muda. A lista e a contagem são as mesmas nos dois casos — e é
  // por isso que o texto COM cadastro tem de sair palavra por palavra igual ao
  // de hoje. Os seis testes que já existem são o arame disso.
  const sujeito = semCadastro ? "Quando tiver, a comparação" : "Esta comparação";
  const olha = semCadastro ? "vai olhar" : "olha";
  const naoOlha = semCadastro ? "não vai olhar" : "não olha";
  const NaoOlha = naoOlha.charAt(0).toUpperCase() + naoOlha.slice(1);

  const partes: string[] = [];
  if (semCadastro) {
    partes.push("Esta cadeia não tem cadastro do M4 Contas ligado, então nada está sendo comparado.");
  }
  partes.push(
    olhados.length === 0
      ? `${sujeito} ${naoOlha} nenhum campo desta categoria${degraus || ""}.`
      : `${sujeito} ${olha} ${listarPT(olhados.map((g) => g.rotulo))}${degraus}.`,
  );
  if (fora > 0) {
    partes.push(
      `${NaoOlha} ` +
      (fora === 1 ? "o outro campo lido" : `os outros ${fora} campos lidos`) +
      ", que o cadastro do M4 Contas não guarda.",
    );
  }
  // ⭐ Vocabulário neutro de propósito: «aditivo» é palavra de locação, e a
  // sobreposição existe em IPTU também — uma NL 02 cancela e substitui a NL 01
  // do mesmo exercício. Só aparece quando a cadeia tem mais de um documento,
  // porque com um só não há o que se sobrepor.
  if (entrada.documentos > 1) {
    partes.push(`E ${naoOlha} documentos com vigências que se sobrepõem.`);
  }
  return partes.join(" ");
}

export function avisoFaixas(faixas: number): string | null {
  if (!faixas || faixas <= 0) return null;
  return `este cadastro tem ${faixas} ${faixas === 1 ? "faixa" : "faixas"} de escalonamento — o valor acima é só o da primeira`;
}
