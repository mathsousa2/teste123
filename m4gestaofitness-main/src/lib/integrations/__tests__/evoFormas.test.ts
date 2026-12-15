// Os dois arames de tropeço da classificação de forma de pagamento do EVO.
//
// ⭐ São NECESSÁRIOS OS DOIS e pegam coisas diferentes — a mesma dupla que o
// §2.2 do CLAUDE.md descreve para `comparacao.ts` no M4 Legal:
//
//   · o arame da FORMA NOVA  pega forma que o EVO passou a mandar e ninguém
//                            ensinou (hoje ela viraria receita em silêncio);
//   · o arame CONGELADO      pega decisão tomada sem segunda leitura — nos
//                            dois sentidos, porque tirar um nome da lista é
//                            afirmação tão grande quanto acrescentar.
//
// 🔴 Quando um deles quebrar num prompt seu, NÃO afrouxe o teste: ensine a
// forma. E se quebrar um que você não previu, pare e diga.
import { describe, it, expect } from "vitest";
import {
  destinoDaForma,
  rotuloDestino,
  rotuloForma,
  normalizarForma,
  FORMAS_CONGELADAS,
} from "../evoFormas";

describe("destinoDaForma — as cinco formas medidas em 09/09/2026", () => {
  it("as quatro que são venda entram na linha vendas", () => {
    for (const forma of ["Credit card", "Debit card", "Deposit", "Cash"]) {
      expect(destinoDaForma(forma)).toEqual({ tipo: "linha", linha: "vendas" });
    }
  });

  it("🔴 Sales credit fica FORA do faturamento, e diz por quê", () => {
    const d = destinoDaForma("Sales credit");
    expect(d.tipo).toBe("fora");
    // O motivo vai para a tela: exclusão silenciosa é o mesmo defeito de roupa
    // nova. Quem lê o DRE tem de ver o que saiu da conta e por quê.
    if (d.tipo === "fora") expect(d.porque.length).toBeGreaterThan(20);
  });

  it("🔴 Balance due é VENDA do mês (competência): a dívida que sobrou de um cancelamento", () => {
    // Até 15/09/2026 ficava fora — o DRE era por caixa. No regime de
    // competência ele é a venda que ficou devendo (todos os 73 não recebidos
    // de ago/26 em RDP eram Balance due, medido); entra em `vendas` e, enquanto
    // não recebido, vira «Inadimplência do mês» na agregação.
    expect(destinoDaForma("Balance due")).toEqual({ tipo: "linha", linha: "vendas" });
  });

  it("não é sensível a caixa nem a espaço", () => {
    for (const v of ["  CREDIT CARD ", "credit card", "Credit  Card"]) {
      expect(destinoDaForma(v)).toEqual({ tipo: "linha", linha: "vendas" });
    }
    expect(normalizarForma("  Sales   Credit ")).toBe("sales credit");
  });
});

describe("🔴 o arame da forma nova", () => {
  it("forma que ninguém ensinou devolve `desconhecida` — NUNCA vendas", () => {
    // Este é o teste que a versão antiga não podia passar: o `return "vendas"`
    // de fim transformava qualquer nome novo em receita.
    for (const inventada of ["Voucher", "Pix parcelado", "Boleto", "Crypto", ""]) {
      expect(destinoDaForma(inventada)).toEqual({ tipo: "desconhecida" });
    }
  });

  it("o rótulo da desconhecida diz que ela NÃO foi lançada", () => {
    // Se a tela mostrar só «desconhecida», quem lê supõe que entrou em algum
    // lugar. Tem de dizer que não entrou.
    expect(rotuloDestino({ tipo: "desconhecida" })).toMatch(/não lançada/);
  });

  it("nulo e indefinido não viram receita", () => {
    expect(destinoDaForma(undefined as unknown as string)).toEqual({ tipo: "desconhecida" });
    expect(destinoDaForma(null as unknown as string)).toEqual({ tipo: "desconhecida" });
  });
});

describe("🔴 o arame congelado", () => {
  it("a lista de formas declaradas é exatamente a medida no banco", () => {
    // Medido em 09/09/2026, em DUAS tabelas:
    //   `evo_deposit_dump` (38.848 linhas) — Credit card 27.085 · Deposit 9.539
    //      · Debit card 1.742 · Cash 449 · Sales credit 33
    //   `evo_sales_dump`   ( 3.182 linhas) — Credit card 2.696 · Debit card 168
    //      · Balance due 162 · Cash 91 · Deposit 63 · Sales credit 2
    //
    // ⭐ `Balance due` só existe na SEGUNDA, e foi achado porque este teste
    // obrigou a conferir as duas. A primeira versão desta lista tinha cinco
    // nomes e teria deixado R$ 24.270,30 caírem em «desconhecida».
    //
    // ⚠️ Se este teste quebrar, alguém mexeu na lista. Acrescentar é afirmar
    // «esta forma existe e eu sei o que ela é»; tirar é afirmar «esta forma não
    // existe mais». As duas merecem uma segunda leitura antes do commit.
    expect([...FORMAS_CONGELADAS]).toEqual([
      "balance due",
      "cash",
      "credit card",
      "debit card",
      "deposit",
      "sales credit",
    ]);
  });

  it("toda forma congelada tem destino declarado, e nenhuma é desconhecida", () => {
    for (const forma of FORMAS_CONGELADAS) {
      expect(destinoDaForma(forma).tipo).not.toBe("desconhecida");
    }
  });
});

describe("agregadores — casamento por substring", () => {
  // ⚠️ Estes dois ramos são ESPECULATIVOS. Medido em 09/09/2026: nenhuma linha
  // de `evo_deposit_dump` jamais teve payment_type com «gympass», «wellhub» ou
  // «totalpass». O teste fixa o comportamento, não afirma que ele acontece.
  it("gympass e wellhub (Gympass, nome novo) caem juntos; totalpass na própria", () => {
    expect(destinoDaForma("Gympass")).toEqual({ tipo: "linha", linha: "gympass" });
    expect(destinoDaForma("Wellhub repasse")).toEqual({ tipo: "linha", linha: "gympass" });
    expect(destinoDaForma("TotalPass")).toEqual({ tipo: "linha", linha: "totalpass" });
  });

  it("substring de agregador vence a lista declarada", () => {
    // Se um dia vier «Credit card Gympass», é repasse de agregador cobrado no
    // cartão — a linha do agregador é a informativa.
    expect(destinoDaForma("Credit card Gympass")).toEqual({ tipo: "linha", linha: "gympass" });
  });
});

describe("rotuloForma — o nome que o diretor financeiro lê", () => {
  it("🔴 Deposit é PIX", () => {
    // Confirmado pelo Gustavo em 09/09/2026. A tela mostrava «Deposit», que é
    // o rótulo do EVO em inglês e não é o nome de nada aqui dentro.
    expect(rotuloForma("Deposit")).toBe("PIX");
  });

  it("as outras cinco também têm nome em português", () => {
    expect(rotuloForma("Credit card")).toBe("Cartão de crédito");
    expect(rotuloForma("Debit card")).toBe("Cartão de débito");
    expect(rotuloForma("Cash")).toBe("Dinheiro");
    expect(rotuloForma("Sales credit")).toBe("Crédito de venda");
    expect(rotuloForma("Balance due")).toBe("Saldo em aberto");
  });

  it("toda forma congelada tem rótulo — nenhuma sobra em inglês", () => {
    // Arame: forma nova entra na lista congelada e alguém esquece o rótulo.
    for (const forma of FORMAS_CONGELADAS) {
      expect(rotuloForma(forma)).not.toBe(forma);
    }
  });

  it("⭐ sem tradução, devolve o nome CRU — não inventa rótulo", () => {
    // §2.1 do CLAUDE.md: mostrar o nome do campo é feio e é honesto.
    expect(rotuloForma("Voucher")).toBe("Voucher");
    expect(rotuloForma("")).toBe("—");
  });
});
