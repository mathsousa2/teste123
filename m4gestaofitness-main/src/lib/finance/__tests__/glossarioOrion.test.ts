import { describe, it, expect } from "vitest";
import { acharVerbete, textoDeRecusa, termosDoGlossario, VERBETES } from "../glossario";
import { explicarTermo, TOOL_NAMES, TOOL_MIN_ROLE, podeUsarFerramenta, type Ctx, type PapelIA } from "../ia/tools";

/* ------------------------------ fake do banco ----------------------------- */

// Os oito contratos reais do banco (unidade Rio das Pedras). Só o FGI 2
// Milhões tem mora — é a realidade que a frase precisa descrever.
const CONTRATOS = [
  { id: "c1", unit_id: "rdp", label: "FGI 2 Milhoes", nro_contrato: "0033...61330", status: "ativo", saldo_devedor: 1_500_000 },
  { id: "c2", unit_id: "rdp", label: "FGI 600K", nro_contrato: "0033...61331", status: "ativo", saldo_devedor: 450_000 },
  { id: "c3", unit_id: "rdp", label: "CDC Aricanduva 370K", nro_contrato: "0033...37700", status: "ativo", saldo_devedor: 300_000 },
  { id: "c4", unit_id: "rdp", label: "CDC Aricanduva 815K", nro_contrato: "0033...37701", status: "ativo", saldo_devedor: 700_000 },
  { id: "c5", unit_id: "rdp", label: "CDC Life Fitness", nro_contrato: "0033...37710", status: "ativo", saldo_devedor: 200_000 },
  { id: "c6", unit_id: "rdp", label: "CDC Movement", nro_contrato: "0033...37720", status: "ativo", saldo_devedor: 180_000 },
  { id: "c7", unit_id: "rdp", label: "CDC Total Health", nro_contrato: "0033...37730", status: "ativo", saldo_devedor: 150_000 },
  { id: "c8", unit_id: "rdp", label: "CDC X4", nro_contrato: "0033...37750", status: "ativo", saldo_devedor: 120_000 },
];
const PARCELAS_COM_MORA = [{ financiamento_id: "c1", nro: 7, encargos_moratorios: 47.24 }];

/** Encadeamento mínimo do cliente: cada método devolve `this` e o await resolve. */
function fakeSb(unitId = "rdp", contratos: unknown[] = CONTRATOS, parcelas: unknown[] = PARCELAS_COM_MORA) {
  const builder = (rows: unknown[]) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "gt", "order", "limit", "neq"]) {
      b[m] = () => b;
    }
    b["then"] = (res: (v: { data: unknown[]; error: null }) => unknown) => res({ data: rows, error: null });
    return b;
  };
  return {
    rpc: async () => ({ data: true, error: null }),
    from: (t: string) => {
      if (t === "units") return builder([{ id: unitId, name: "Rio das Pedras", sort_order: 1 }]);
      if (t === "user_units") return builder([{ unit_id: unitId }]);
      if (t === "financiamentos") return builder(contratos);
      if (t === "financiamento_parcelas") return builder(parcelas);
      return builder([]);
    },
  } as unknown as Ctx["supabase"];
}

const MORA_BRL = "R$\u00a047,24";

const ctxDe = (papel: PapelIA): Ctx => ({
  supabase: fakeSb(),
  userId: "u1",
  unitId: "rdp",
  year: 2026,
  month: 6,
  papel,
});

/* --------------------------------- verbetes -------------------------------- */

describe("glossário — resolução de termo", () => {
  it("acha mora pelo termo e pelos sinônimos", () => {
    for (const t of ["mora", "MORA", "encargos moratórios", "juros de mora", "multa por atraso"]) {
      expect(acharVerbete(t)?.id).toBe("mora");
    }
  });

  it("acha o verbete dentro de uma frase", () => {
    expect(acharVerbete("o que é CET mesmo?")?.id).toBe("cet");
    expect(acharVerbete("me explica o que é resultado congelado")?.id).toBe("resultado_congelado");
  });

  it("termo fora da lista não resolve — e a recusa não define nada", () => {
    for (const t of ["ebitda", "LTV", "roi", "payback"]) {
      expect(acharVerbete(t)).toBeNull();
    }
    const r = textoDeRecusa("EBITDA");
    expect(r.split("\n")[0]).toBe(
      "“EBITDA” não faz parte do vocabulário do M4 Contas, então eu não defino esse termo — definição de finanças eu só entrego quando está escrita no glossário do produto.",
    );
    expect(r).toContain("Mora");
    // nenhuma definição inventada: a recusa não descreve o termo pedido
    expect(r.toLowerCase()).not.toMatch(/ebitda (é|significa|quer dizer)/);
    expect(r).toContain("O que eu sei explicar:");
  });

  it("todo verbete tem definição escrita à mão", () => {
    expect(VERBETES.length).toBeGreaterThan(15);
    for (const v of VERBETES) {
      expect(v.definicao.length).toBeGreaterThan(40);
      expect(v.sinonimos.length).toBeGreaterThan(0);
    }
    expect(termosDoGlossario()).toContain("CET");
  });
});

/* -------------------------------- ferramenta ------------------------------- */

describe("explicarTermo", () => {
  it("está no catálogo e é liberada desde viewer", () => {
    expect(TOOL_NAMES).toContain("explicarTermo");
    expect(TOOL_MIN_ROLE["explicarTermo"]).toBe("viewer");
    expect(podeUsarFerramenta("viewer", "explicarTermo")).toBe(true);
  });

  it("'mora' traz a definição e o número do escopo, com o nome do contrato", async () => {
    const out = await explicarTermo(ctxDe("admin"), { termo: "mora" });
    expect(out.destaque?.valor).toBe(MORA_BRL);
    expect(out.textoFixo?.split("\n")[0]).toBe(`Mora — ${MORA_BRL}`);
    expect(out.textoFixo).toContain(
      "Encargo cobrado pelo banco quando a parcela é paga depois do vencimento.",
    );
    // string exata: se a redação mudar, este teste cai — é a função dele.
    expect(out.textoFixo?.split("\n").at(-1)).toBe(
      "Você tem mora em uma parcela, no FGI 2 Milhoes. Nos outros sete contratos, zero.",
    );
    expect(out.linhas.some((l) => l.rotulo === "FGI 2 Milhoes")).toBe(true);
  });

  it("sócio-investidor recebe o verbete com o número do escopo dele", async () => {
    const out = await explicarTermo(ctxDe("socio_investidor"), { termo: "o que é mora" });
    expect(out.destaque?.valor).toBe(MORA_BRL);
    expect(out.destaque?.periodo).toBe("Rio das Pedras · 1 parcela(s) em 1 contrato(s)");
  });

  it("viewer não vê dívida: recebe só a definição, sem número", async () => {
    const out = await explicarTermo(ctxDe("viewer"), { termo: "mora" });
    expect(out.destaque).toBeUndefined();
    expect(out.textoFixo).toBe(
      ["Mora", "", VERBETES.find((v) => v.id === "mora")!.definicao].join("\n"),
    );
    expect(out.textoFixo).not.toContain("R$");
  });

  it("termo conceitual devolve só a definição", async () => {
    const out = await explicarTermo(ctxDe("admin"), { termo: "CET" });
    expect(out.destaque).toBeUndefined();
    expect(out.textoFixo).toBe(
      ["CET", "", VERBETES.find((v) => v.id === "cet")!.definicao].join("\n"),
    );
  });

  it("termo fora do glossário recusa e NÃO inventa definição", async () => {
    const out = await explicarTermo(ctxDe("admin"), { termo: "EBITDA" });
    expect(out.textoFixo).toBe(textoDeRecusa("EBITDA"));
    expect(out.textoFixo).toContain("O que eu sei explicar:");
    expect(out.destaque).toBeUndefined();
    expect((out.dados as { encontrado: boolean }).encontrado).toBe(false);
  });

  it("a resposta é sempre texto fixo — o modelo nunca redige o verbete", async () => {
    for (const t of ["mora", "CET", "EBITDA"]) {
      const out = await explicarTermo(ctxDe("admin"), { termo: t });
      expect(out.textoFixo).toBeTruthy();
      expect(out.textoFixo).not.toContain("**");
    }
  });
});

/* --------------------- concordância da frase de mora ---------------------- */

const ctxCom = (contratos: unknown[], parcelas: unknown[]): Ctx => ({
  supabase: fakeSb("rdp", contratos, parcelas),
  userId: "u1",
  unitId: "rdp",
  year: 2026,
  month: 6,
  papel: "admin",
});

const ultimaLinha = (t?: string) => t?.split("\n").at(-1);

describe("frase de mora — concordância em todos os extremos", () => {
  it("um único contrato, com mora: nenhum 'outro' é citado", async () => {
    const out = await explicarTermo(ctxCom([CONTRATOS[0]], PARCELAS_COM_MORA), { termo: "mora" });
    expect(ultimaLinha(out.textoFixo)).toBe("Você tem mora em uma parcela, no FGI 2 Milhoes.");
  });

  it("exatamente um outro contrato: singular", async () => {
    const out = await explicarTermo(ctxCom(CONTRATOS.slice(0, 2), PARCELAS_COM_MORA), { termo: "mora" });
    expect(ultimaLinha(out.textoFixo)).toBe(
      "Você tem mora em uma parcela, no FGI 2 Milhoes. No outro contrato, zero.",
    );
  });

  it("dois outros contratos: masculino 'dois', nunca 'duas'", async () => {
    const out = await explicarTermo(ctxCom(CONTRATOS.slice(0, 3), PARCELAS_COM_MORA), { termo: "mora" });
    expect(ultimaLinha(out.textoFixo)).toBe(
      "Você tem mora em uma parcela, no FGI 2 Milhoes. Nos outros dois contratos, zero.",
    );
    expect(out.textoFixo).not.toContain("duas contratos");
  });

  it("duas parcelas com mora: feminino 'duas' na parcela", async () => {
    const out = await explicarTermo(
      ctxCom(CONTRATOS, [
        { financiamento_id: "c1", nro: 7, encargos_moratorios: 47.24 },
        { financiamento_id: "c1", nro: 8, encargos_moratorios: 10 },
      ]),
      { termo: "mora" },
    );
    expect(ultimaLinha(out.textoFixo)).toBe(
      "Você tem mora em duas parcelas, no FGI 2 Milhoes. Nos outros sete contratos, zero.",
    );
  });

  it("nenhuma mora nos oito contratos", async () => {
    const out = await explicarTermo(ctxCom(CONTRATOS, []), { termo: "mora" });
    expect(ultimaLinha(out.textoFixo)).toBe("Nos seus oito contratos não há mora nenhuma.");
  });

  it("nenhuma mora e um único contrato", async () => {
    const out = await explicarTermo(ctxCom([CONTRATOS[0]], []), { termo: "mora" });
    expect(ultimaLinha(out.textoFixo)).toBe("No seu único contrato não há mora nenhuma.");
  });
});
