/**
 * Leitor determinístico do "Documento Descritivo do Crédito" (Santander).
 * Função PURA: recebe o texto extraído do PDF e devolve cabeçalho + cronograma.
 * Sem IA, sem OCR. PDF-imagem (sem camada de texto) é recusado antes de chegar aqui.
 *
 * Cuidados do documento real:
 *  - dinheiro é pt-BR (1.234,56) mas as taxas usam PONTO decimal (1.85% a.m.)
 *  - "Valor TAC: R$ R$ 1.990,00" (R$ duplicado)
 *  - "Prazo Total: 36 MESES"
 *  - pagamento fracionado: linhas extras sem número de parcela pertencem à parcela numerada acima
 */

export interface SantanderHeader {
  titular: string | null;
  nro_contrato: string | null;
  data_contratacao: string | null;
  data_liberacao: string | null;
  data_ultimo_vencimento: string | null;
  prazo_meses: number | null;
  valor_liberado: number | null;
  valor_iof: number | null;
  valor_tac: number | null;
  premio_seguro: number | null;
  juros_ajuste_carencia: number | null;
  valor_financiado: number | null;
  taxa_am: number | null;
  taxa_aa: number | null;
  cet_am: number | null;
  cet_aa: number | null;
  saldo_devedor: number | null;
  saldo_devedor_em: string | null; // data de Emissão do documento
  modalidade: string | null;
  forma_pagamento: string | null;
  conta_debito: string | null;
  agencia: string | null;
}

export interface SantanderParcela {
  nro: number;
  vencimento: string; // ISO
  amortizacao: number;
  encargos_remuneratorios: number;
  valor_parcela: number;
  encargos_moratorios: number;
  desconto_juros: number;
  saldo_atual: number;
  status: "paga" | "a_pagar";
  data_pagamento: string | null;
  total_pago: number | null;
  fragmentos?: number;
}

export interface SantanderParseResult {
  header: SantanderHeader;
  parcelas: SantanderParcela[];
  warnings: string[];
  totalDocumento: number | null;
}

/* ------------------------------ números ------------------------------ */

/** Dinheiro pt-BR: 108.792,77 -> 108792.77 */
export function parseMoneyBR(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.match(/-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+/);
  if (!m) return null;
  const v = Number(m[0].replace(/\./g, "").replace(",", "."));
  return isFinite(v) ? v : null;
}

/** Taxa com PONTO decimal: 1.85 -> 1.85 (nunca tratar como milhar) */
export function parseRateDot(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const v = Number(m[0].replace(",", "."));
  return isFinite(v) ? v : null;
}

const toIso = (br: string | null | undefined): string | null => {
  if (!br) return null;
  const m = br.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

const MONEY = String.raw`\d{1,3}(?:\.\d{3})*,\d{2}`;
const DATE = String.raw`\d{2}\/\d{2}\/\d{4}`;

/* ------------------------------ cabeçalho ------------------------------ */

const LABELS = [
  "Nome do Cliente",
  "Nro do Contrato",
  "Data Contratação",
  "Data da Liberação",
  "Data do último vencimento",
  "Prazo Total",
  "Valor Liberado",
  "Valor IOF",
  "Valor TAC",
  "Prêmio do Seguro",
  "Juros Ajuste Carência",
  "Taxa de Juros",
  "CET",
  "Forma de Pagamento Vigente",
  "Saldo Devedor",
  "Modalidade",
  "Valor Financiado",
  "Conta",
  "Natureza",
  "Emissão",
  "Parcelas Pagas",
  "Parcelas a Pagar",
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LOOKAHEAD = `(?:${LABELS.map(esc).join("|")})\\s*:`;

function field(flat: string, label: string): string | null {
  const re = new RegExp(`${esc(label)}\\s*:\\s*(?:R\\$\\s*)*([\\s\\S]*?)(?=\\s*${LOOKAHEAD}|$)`, "i");
  const m = flat.match(re);
  return m ? m[1].trim() : null;
}

/* ------------------------------ parser ------------------------------ */

export function parseSantanderText(raw: string): SantanderParseResult {
  const warnings: string[] = [];
  const text = raw.replace(/\r/g, "\n").replace(/\u00a0/g, " ");
  const flat = text.replace(/[ \t]+/g, " ").replace(/\n+/g, "\n");
  const oneline = flat.replace(/\n/g, " ");

  const taxaTxt = field(oneline, "Taxa de Juros") ?? "";
  const cetTxt = field(oneline, "CET") ?? "";
  const rateAm = (t: string) => parseRateDot((t.match(/(-?\d+(?:[.,]\d+)?)\s*%\s*a\.?\s*m\.?/i) ?? [])[1]);
  const rateAa = (t: string) => parseRateDot((t.match(/(-?\d+(?:[.,]\d+)?)\s*%\s*a\.?\s*a\.?/i) ?? [])[1]);

  const contaTxt = oneline.match(
    /Conta\s*:\s*N?[ºo°.]*\s*([\w.\-/]+)[\s\S]{0,40}?Ag[êe]ncia\s*:\s*([\w.\-/]+)/i,
  );

  const emissao = oneline.match(/Emiss[ãa]o\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i);

  const header: SantanderHeader = {
    titular: field(oneline, "Nome do Cliente"),
    nro_contrato: (field(oneline, "Nro do Contrato") ?? "").replace(/\s+/g, "") || null,
    data_contratacao: toIso(field(oneline, "Data Contratação")),
    data_liberacao: toIso(field(oneline, "Data da Liberação")),
    data_ultimo_vencimento: toIso(field(oneline, "Data do último vencimento")),
    prazo_meses: (() => {
      const t = field(oneline, "Prazo Total");
      const m = t?.match(/\d+/);
      return m ? Number(m[0]) : null;
    })(),
    valor_liberado: parseMoneyBR(field(oneline, "Valor Liberado")),
    valor_iof: parseMoneyBR(field(oneline, "Valor IOF")),
    valor_tac: parseMoneyBR(field(oneline, "Valor TAC")),
    premio_seguro: parseMoneyBR(field(oneline, "Prêmio do Seguro")),
    juros_ajuste_carencia: parseMoneyBR(field(oneline, "Juros Ajuste Carência")),
    valor_financiado: parseMoneyBR(field(oneline, "Valor Financiado")),
    taxa_am: rateAm(taxaTxt),
    taxa_aa: rateAa(taxaTxt),
    cet_am: rateAm(cetTxt),
    cet_aa: rateAa(cetTxt),
    saldo_devedor: parseMoneyBR(field(oneline, "Saldo Devedor")),
    saldo_devedor_em: toIso(emissao?.[1] ?? null),
    modalidade: field(oneline, "Modalidade"),
    forma_pagamento: field(oneline, "Forma de Pagamento Vigente"),
    conta_debito: contaTxt?.[1] ?? null,
    agencia: contaTxt?.[2] ?? null,
  };

  /* --------- seções das tabelas --------- */
  const iPagas = oneline.search(/Parcelas\s+Pagas/i);
  const iAPagar = oneline.search(/Parcelas\s+a\s+Pagar/i);

  const secPagas =
    iPagas >= 0 ? oneline.slice(iPagas, iAPagar > iPagas ? iAPagar : undefined) : "";
  const secAPagar = iAPagar >= 0 ? oneline.slice(iAPagar) : "";

  const parcelas: SantanderParcela[] = [];

  /* Parcelas pagas: Nro · Venc · Data Pgto · Amort · Encargos · Valor · Mora · Total pago
     Linhas extras (pagamento fracionado) vêm sem número, só com a data de pagamento. */
  if (secPagas) {
    const re = new RegExp(
      `(?:(\\d{1,4})\\s+(${DATE})\\s+)?(${DATE})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})`,
      "g",
    );
    let m: RegExpExecArray | null;
    let atual: SantanderParcela | null = null;
    while ((m = re.exec(secPagas))) {
      const amort = parseMoneyBR(m[4]) ?? 0;
      const enc = parseMoneyBR(m[5]) ?? 0;
      const val = parseMoneyBR(m[6]) ?? 0;
      const mora = parseMoneyBR(m[7]) ?? 0;
      const total = parseMoneyBR(m[8]) ?? 0;
      const pgto = toIso(m[3]);
      if (m[1]) {
        atual = {
          nro: Number(m[1]),
          vencimento: toIso(m[2]) ?? "",
          amortizacao: amort,
          encargos_remuneratorios: enc,
          valor_parcela: val,
          encargos_moratorios: mora,
          desconto_juros: 0,
          saldo_atual: 0,
          status: "paga",
          data_pagamento: pgto,
          total_pago: total,
          fragmentos: 1,
        };
        parcelas.push(atual);
      } else if (atual) {
        const r2 = (v: number) => Math.round(v * 100) / 100;
        atual.amortizacao = r2(atual.amortizacao + amort);
        atual.encargos_remuneratorios = r2(atual.encargos_remuneratorios + enc);
        atual.valor_parcela = r2(atual.valor_parcela + val);
        atual.encargos_moratorios = r2(atual.encargos_moratorios + mora);
        atual.total_pago = r2((atual.total_pago ?? 0) + total);
        atual.data_pagamento = pgto ?? atual.data_pagamento;
        atual.fragmentos = (atual.fragmentos ?? 1) + 1;
      }
    }
  }

  /* Parcelas a pagar: Nro · Venc · Amort · Encargos · Valor · Mora · Desconto · Saldo */
  let totalDocumento: number | null = null;
  if (secAPagar) {
    const re = new RegExp(
      `(\\d{1,4})\\s+(${DATE})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})\\s+(${MONEY})`,
      "g",
    );
    let m: RegExpExecArray | null;
    while ((m = re.exec(secAPagar))) {
      parcelas.push({
        nro: Number(m[1]),
        vencimento: toIso(m[2]) ?? "",
        amortizacao: parseMoneyBR(m[3]) ?? 0,
        encargos_remuneratorios: parseMoneyBR(m[4]) ?? 0,
        valor_parcela: parseMoneyBR(m[5]) ?? 0,
        encargos_moratorios: parseMoneyBR(m[6]) ?? 0,
        desconto_juros: parseMoneyBR(m[7]) ?? 0,
        saldo_atual: parseMoneyBR(m[8]) ?? 0,
        status: "a_pagar",
        data_pagamento: null,
        total_pago: null,
      });
    }
    const tot = secAPagar.match(new RegExp(`TOTAL[^\\n]*?((?:${MONEY})(?!.*${MONEY}))`, "i"));
    totalDocumento = parseMoneyBR(tot?.[1] ?? null);
  }

  parcelas.sort((a, b) => a.nro - b.nro);

  /* --------- avisos --------- */
  const fracionadas = parcelas.filter((p) => (p.fragmentos ?? 1) > 1);
  for (const p of fracionadas) {
    warnings.push(`Parcela ${p.nro} paga em ${p.fragmentos} lançamentos — valores agregados.`);
  }
  const faltando = (Object.keys(header) as (keyof SantanderHeader)[]).filter(
    (k) => header[k] === null || header[k] === "",
  );
  if (faltando.length) warnings.push(`Campos não encontrados no PDF: ${faltando.join(", ")}.`);
  if (!parcelas.length) warnings.push("Nenhuma parcela reconhecida nas tabelas do documento.");
  const nros = parcelas.map((p) => p.nro);
  const dup = nros.filter((n, i) => nros.indexOf(n) !== i);
  if (dup.length) warnings.push(`Números de parcela repetidos: ${[...new Set(dup)].join(", ")}.`);

  return { header, parcelas, warnings, totalDocumento };
}

/** Heurística de PDF-imagem: pouco texto útil extraído. */
export function looksLikeScannedPdf(text: string): boolean {
  const useful = text.replace(/\s+/g, " ").trim();
  return useful.length < 200;
}
