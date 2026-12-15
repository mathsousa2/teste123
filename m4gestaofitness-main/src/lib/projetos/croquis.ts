// Croqui genérico dos projetos (Gustavo, 16/10: «esse botão de croqui eu quero como padrão do
// /projetos/»). Cada projeto entrega a mesma ficha — o lote, o contorno do prédio por pavimento, os
// elementos do térreo e as tabelas que a tela já mostra — e o desenho sai igual para todos
// (src/components/projetos/croqui/CroquiGenerico.tsx). Nenhum número é digitado aqui: tudo vem das
// libs de cada projeto, as mesmas do 3D e do DXF. A Mercês com subsolo tem croqui próprio, mais rico
// (/projetos/merces-croqui), porque tem subsolo, mezanino e corte.
// Medidas em metros: x cresce para a direita de quem olha da rua, y para o fundo; a rua em y < 0.

import { metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";
import { area } from "@/lib/projetos/merces";
import * as VP from "@/lib/projetos/vilaprudente";
import * as JB from "@/lib/projetos/jabaquara";
import * as SN from "@/lib/projetos/santana";
import * as MC from "@/lib/projetos/merces";
import * as PT from "@/lib/projetos/petropolis";

export type Linhas = [string, string, string?][];
export type Tabelas = Linhas[];

/** Cota extra, além das que saem sozinhas dos contornos (a, b na planta; d desloca para a esquerda de a→b). */
export type CotaExtra = { a: Pt; b: Pt; d?: number; t?: string; s?: number };

export type FolhaPlanta = {
  titulo: string;
  sub: string;
  /** o contorno do prédio neste pavimento (traço grosso, cotado lado a lado) */
  predio?: Pt[];
  /** o que fica em cima, tracejado (no térreo: os andares) */
  projecao?: Pt[];
  elementos: Elemento[];
  /** ambientes que não são retângulo (a farmácia chanfrada da Santana), no lugar do retângulo */
  ambientes?: { nome: string; pts: Pt[] }[];
  tabelas: Tabelas;
  legenda?: string[];
  /** cotas do projeto em geral: cadeias da frente, do estacionamento, eixos dos pilares… */
  cotas?: CotaExtra[];
};

export type Croqui = {
  titulo: string;
  /** a primeira linha do carimbo */
  endereco: string;
  lote: Pt[];
  /** nome da rua da frente (em y < 0); null quando o lote não dá para rua (o Shopping) */
  rua: string | null;
  /** rua no lado do lote (a esquina da Santana) */
  ruaLateral?: { lado: "esquerda" | "direita"; nome: string };
  /** vizinhos, córrego, prédio do lado — só contorno, com nome */
  contexto?: { nome: string; pts: Pt[] }[];
  implantacao: { predio: Pt[]; recuos?: Pt[]; tabelas: Tabelas; sub: string; cotas?: CotaExtra[] };
  folhas: FolhaPlanta[];
};

const tab = (m: Record<string, [string, [string, string, string][]]>, ...ks: string[]): Tabelas =>
  ks
    .filter((k) => m[k])
    .map((k) => m[k][1].map(([a, b, c]) => [a, b, c] as [string, string, string]));
const nums = (n: [string, string][]): Linhas => n.map(([a, b]) => [a, b]);

/* ---------- Vila Prudente (uma lib, muitas versões) ---------- */

/** Cadeia de cotas pelos pontos (ordenados, sem repetir), com o rótulo de cada trecho. */
function cadeia(
  pts: number[],
  ponto: (v: number) => Pt,
  rotulo: (a: number, b: number) => string | undefined,
  d: number,
  s = 0.38,
): CotaExtra[] {
  const u = [...new Set(pts.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
  return u.slice(1).map((b, i) => {
    const a = u[i];
    const t = rotulo(a, b);
    return { a: ponto(a), b: ponto(b), d, s, t: t ? `${t} ${metros(b - a)}` : undefined };
  });
}

/** Distâncias do prédio até as divisas (frente, laterais e fundos) — implantação e andares. */
function cotasRecuosVP(proj: Pt[], lote: Pt[]): CotaExtra[] {
  const xs = proj.map((p) => p[0]),
    ys = proj.map((p) => p[1]);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const lx1 = Math.max(...lote.map((p) => p[0]));
  const ly1 = Math.max(...lote.filter((p) => p[0] > x1 - 0.01).map((p) => p[1]));
  const ym = y0 + (y1 - y0) * 0.3;
  const xf = x1 - 4;
  return [
    { a: [x1 - 3, 0], b: [x1 - 3, y0], d: 0, t: `frente ${metros(y0)}`, s: 0.4 },
    { a: [0, ym], b: [x0, ym], d: 0, t: `lateral ${metros(x0)}`, s: 0.4 },
    { a: [x1, ym], b: [lx1, ym], d: 0, t: `lateral ${metros(lx1 - x1)}`, s: 0.4 },
    { a: [xf, y1], b: [xf, ly1], d: 0, t: `fundos ${metros(ly1 - y1)}`, s: 0.4 },
  ];
}

/** As cotas do térreo da Vila Prudente, tiradas dos elementos da versão. */
function cotasTerreoVP(v: ReturnType<typeof VP.versao>, proj: Pt[], lote: Pt[]): CotaExtra[] {
  const els = v.elementos;
  const out: CotaExtra[] = [];
  const lx1 = Math.max(...lote.map((p) => p[0]));
  const ly1 = Math.max(...lote.filter((p) => p[0] > lx1 - 0.01).map((p) => p[1]));
  const acesso = els.find((e) => e.type === "acesso");
  // 1) a frente, na calçada: espaço do totem, grupos de vagas, faixa de pedestre e a entrada
  const rua = els
    .filter((e) => (e.type === "vaga" || e.type === "pedestre") && e.y < 0.01)
    .sort((a, b) => a.x - b.x);
  const trechos: { x0: number; x1: number; t: string; vaga?: boolean }[] = [];
  for (const e of rua) {
    const ult = trechos[trechos.length - 1];
    if (e.type === "vaga" && ult?.vaga && Math.abs(ult.x1 - e.x) < 0.02) {
      ult.x1 = e.x + e.w;
      ult.t = `${Math.round((ult.x1 - ult.x0) / 2.2)} vagas`;
    } else
      trechos.push({
        x0: e.x,
        x1: e.x + e.w,
        t: e.type === "vaga" ? "vaga" : "faixa",
        vaga: e.type === "vaga",
      });
  }
  if (acesso) trechos.push({ x0: acesso.x, x1: acesso.x + acesso.w, t: "entrada" });
  const pontosRua = [0, ...trechos.flatMap((t) => [t.x0, t.x1]), lx1];
  out.push(
    ...cadeia(
      pontosRua,
      (x) => [x, 0],
      (a, b) => trechos.find((t) => Math.abs(t.x0 - a) < 0.02 && Math.abs(t.x1 - b) < 0.02)?.t,
      -0.9,
    ),
  );
  // 2) da rua ao fundo, por fora da divisa direita: vagas da rua, faixa livre/pátio, prédio, fundos
  const ys = proj.map((p) => p[1]);
  const frente = Math.min(...ys),
    fundo = Math.max(...ys);
  out.push(
    ...cadeia(
      [0, 5, frente, fundo, ly1],
      (y) => [lx1, y],
      (a, b) =>
        a === 0
          ? "vagas da rua"
          : a === 5 && b === Math.round(frente * 1000) / 1000
            ? frente - 5 <= 1.6
              ? "faixa livre"
              : "pátio"
            : b === Math.round(fundo * 1000) / 1000
              ? "prédio"
              : "fundos",
      -1.6,
    ),
  );
  // 3) o estacionamento, numa linha dentro da pista: fileiras de vagas e corredores
  if (acesso) {
    const xl = acesso.x - 2; // a coluna de vagas encostada na pista
    const corta = els.filter(
      (e) =>
        (e.type === "vaga" || e.type === "corredor") && e.y > 4.99 && e.x < xl && e.x + e.w > xl,
    );
    const pts = corta.flatMap((e) => [e.y, e.y + e.h]);
    out.push(
      ...cadeia(
        pts,
        (y) => [acesso.x, y],
        (a) => {
          const e = corta.find((c) => Math.abs(c.y - a) < 0.02);
          return e ? (e.type === "vaga" ? "vaga" : "corredor") : undefined;
        },
        -1.2,
        0.34,
      ),
    );
    // a largura da entrada, lá dentro, junto do primeiro corredor
    out.push({
      a: [acesso.x, 12],
      b: [acesso.x + acesso.w, 12],
      d: 0,
      t: `entrada ${metros(acesso.w)}`,
      s: 0.4,
    });
  }
  // 4) eixos dos pilares: a linha da fachada (em x) e a coluna da esquerda (em y)
  const pil = els.filter((e) => e.type === "pilar");
  const linhaFrente = pil.filter(
    (p) =>
      Math.abs(p.y - (frente + 0.05)) < 0.06 || (Math.abs(p.y - 5.05) < 0.01 && frente <= 5.06),
  );
  if (linhaFrente.length > 1)
    out.push(
      ...cadeia(
        linhaFrente.map((p) => p.x + p.w / 2),
        (x) => [x, linhaFrente[0].y + 0.15],
        () => "eixo",
        -0.7,
        0.34,
      ),
    );
  const colX = 3;
  const coluna = pil.filter((p) => Math.abs(p.x - colX) < 0.01);
  if (coluna.length > 1)
    out.push(
      ...cadeia(
        coluna.map((p) => p.y + p.h / 2),
        (y) => [colX + 0.15, y],
        () => "eixo",
        1.3,
        0.32,
      ),
    );
  // 5) recepção (o fundo, do lado direito; a largura já está escrita nela) e as passagens de pedestre
  const rec = els.find((e) => e.kind === "recepcao");
  if (rec) {
    out.push({ a: [rec.x + rec.w, rec.y], b: [rec.x + rec.w, rec.y + rec.h], d: -0.45, s: 0.36 });
  }
  for (const p of els.filter((e) => e.type === "pedestre" && e.y > 0.01 && e.h > e.w))
    out.push({ a: [p.x, p.y + p.h / 2], b: [p.x + p.w, p.y + p.h / 2], d: 0, s: 0.32 });
  return out;
}

function vilaPrudente(k: VP.Versao): Croqui {
  const v = VP.versao(k);
  const extra = v.extra ?? 0;
  const lote = VP.loteDe(extra, v.anexo);
  // os andares: com o terreno alargado, o recuo lateral acompanha; a fachada vai para `frente`
  // e os fundos, quando recuam para segurar a área (a partir das vagas, 26/11)
  const proj = VP.projecaoDe(v.extraAndar ?? extra, v.fundos).map(
    ([x, y]): Pt => [x, y === 5 ? (v.frente ?? 5) : y],
  );
  const m = VP.medidasDe(k) as Record<string, [string, [string, string, string][]]>;
  return {
    titulo: `Vila Prudente · ${v.nome}`,
    endereco: "VILA PRUDENTE",
    lote,
    rua: "RUA",
    implantacao: {
      predio: proj,
      tabelas: [nums(VP.numerosDe(k)), ...tab(m, "terreno", "recuos")],
      sub: v.nota,
      cotas: cotasRecuosVP(proj, lote),
    },
    folhas: [
      {
        titulo: "Térreo · ±0,00",
        sub: v.elementos.some((x) => x.kind === "farmacia")
          ? "estacionamento, recepção, farmácia e acessos"
          : "estacionamento, recepção e acessos",
        projecao: proj,
        elementos: v.elementos,
        tabelas: tab(m, "ct", "est"),
        cotas: cotasTerreoVP(v, proj, lote),
      },
      {
        titulo: "1º e 2º andar",
        sub: `academia · ${Math.round(area(proj)).toLocaleString("pt-BR")} m² por andar`,
        predio: proj,
        elementos: [],
        tabelas: tab(m, "c1", "c2", "alturas"),
        cotas: cotasRecuosVP(proj, lote),
      },
    ],
  };
}

/* ---------- Jabaquara ---------- */

function jabaquara(k: JB.VersaoJabaquara): Croqui {
  const proj = JB.projecaoDe(k);
  const m = JB.medidas(k) as Record<string, [string, [string, string, string][]]>;
  return {
    titulo: k === "5lados" ? "Jabaquara 2" : "Jabaquara",
    endereco: "JABAQUARA · Rua dos Marapés, esquina com a Rua Guian · Cupecê, SP",
    lote: JB.LOTE,
    rua: "RUA DOS MARAPÉS",
    contexto: [
      { nome: "lote ofertado", pts: JB.OFERTADA },
      { nome: "córrego", pts: JB.CORREGO_FORA },
    ],
    implantacao: {
      predio: proj,
      recuos: JB.RECUOS,
      tabelas: [nums(JB.numeros(k)), ...tab(m, "terreno", "recuos")],
      sub: "o lote remanescente, os recuos e o prédio",
    },
    folhas: [
      {
        titulo: "Térreo · ±0,00",
        sub: "estacionamento, recepção e acessos",
        projecao: proj,
        elementos: JB.elementosDe(k),
        tabelas: tab(m, "ct", "est"),
      },
      {
        titulo: "1º e 2º andar",
        sub: `academia · ${Math.round(JB.areaAndarDe(k)).toLocaleString("pt-BR")} m² por andar`,
        predio: proj,
        elementos: [],
        tabelas: tab(m, "c1", "c2", "alturas"),
      },
    ],
  };
}

/* ---------- Santana (a lib é espelhada em x: a esquina fica à esquerda de quem olha da rua) ---------- */

const LARGURA_SANTANA = 40;
const espelhoPt = ([x, y]: Pt): Pt => [LARGURA_SANTANA - x, y];
const espelhoPoli = (p: Pt[]) => p.map(espelhoPt).reverse();
const espelhoEl = (e: Elemento): Elemento => ({ ...e, x: LARGURA_SANTANA - e.x - e.w });

function santana(soTerreno: boolean, versao: SN.VersaoSantana = "padrao"): Croqui {
  const lote = espelhoPoli(SN.LOTE);
  const proj = espelhoPoli(SN.PROJECAO);
  const recuos = espelhoPoli(soTerreno ? SN.RECUOS_ACIMA_10M : SN.RECUOS);
  const comuns = {
    endereco: "SANTANA · Rua Cons. Moreira de Barros, 2841, esquina da Rua Ramal dos Menezes",
    lote,
    rua: "RUA CONS. MOREIRA DE BARROS",
    ruaLateral: { lado: "esquerda" as const, nome: "RUA RAMAL DOS MENEZES" },
  };
  if (soTerreno) {
    const m = SN.medidasTerreno() as Record<string, [string, [string, string, string][]]>;
    return {
      ...comuns,
      titulo: "Santana · terreno",
      implantacao: {
        predio: recuos,
        tabelas: [nums(SN.numerosTerreno()), ...tab(m, "terreno", "recuos")],
        sub: "o terreno e a área que os recuos deixam",
      },
      folhas: [],
    };
  }
  // a recepção é um retângulo na lib, mas tem a quina chanfrada (3 × 3) da porta na esquina
  const rec = SN.ELEMENTOS.find((e) => e.type === "ambiente" && e.kind === "recepcao");
  const c = SN.CHANFRO;
  const ambientes = rec
    ? [
        {
          nome: "RECEPÇÃO",
          pts: espelhoPoli([
            [rec.x, rec.y],
            [rec.x + rec.w - c, rec.y],
            [rec.x + rec.w, rec.y + c],
            [rec.x + rec.w, rec.y + rec.h],
            [rec.x, rec.y + rec.h],
          ]),
        },
      ]
    : [];
  const m = SN.medidas(versao) as Record<string, [string, [string, string, string][]]>;
  const m2 = (a: number) => `${Math.round(a).toLocaleString("pt-BR")} m²`;
  return {
    ...comuns,
    titulo: versao === "ramal" ? "Santana · vagas de frente" : "Santana",
    implantacao: {
      predio: proj,
      recuos,
      tabelas: [nums(SN.numeros(versao)), ...tab(m, "terreno", "recuos")],
      sub: "o terreno de esquina, os recuos de 5 m nas duas ruas e o prédio",
    },
    folhas: [
      {
        titulo: "Subsolo · −3,20",
        sub: "garagem, com a entrada pela Moreira no nível da calçada",
        predio: espelhoPoli(SN.SUBSOLO),
        projecao: proj,
        elementos: SN.ELEMENTOS_SUBSOLO.map(espelhoEl),
        tabelas: tab(m, "cs", "est"),
      },
      {
        titulo: "Térreo · ±0,00",
        sub: `academia · ${m2(SN.AREA_TERREO)}, porta na quina; o mezanino tracejado`,
        predio: proj,
        projecao: espelhoPoli(SN.MEZANINO),
        elementos: SN.elementosDe(versao).filter((e) => e !== rec).map(espelhoEl),
        ambientes,
        tabelas: tab(m, "ct"),
      },
      {
        titulo: "Mezanino · +4,50",
        sub: `${m2(SN.AREA_MEZANINO)} nos fundos, aberto para o pé-direito duplo da frente`,
        predio: espelhoPoli(SN.MEZANINO),
        projecao: proj,
        elementos: [],
        tabelas: tab(m, "cm", "alturas"),
      },
    ],
  };
}

/* ---------- Mercês, versão de dois andares (/projetos/merces2 e /projetos/mercespharma) ---------- */

function mercesAndares(k: MC.VersaoMerces): Croqui {
  const g = MC.geometriaDe(k);
  const m = MC.medidas(k) as Record<string, [string, [string, string, string][]]>;
  return {
    titulo: k === "farmacia" ? "Mercês Pharma" : "Mercês",
    endereco: "MERCÊS · Rua N. Sra. das Mercês, 839/847 · Saúde, SP",
    lote: MC.LOTE,
    rua: "RUA NOSSA SENHORA DAS MERCÊS",
    implantacao: {
      predio: g.projecao,
      tabelas: [nums(MC.numeros(k)), ...tab(m, "terreno", "recuos")],
      sub: "o terreno, os recuos e o prédio",
    },
    folhas: [
      {
        titulo: "Térreo · ±0,00",
        sub: k === "farmacia" ? "farmácia, recepção e estacionamento" : "recepção e estacionamento",
        projecao: g.projecao,
        elementos: MC.elementosDe(k),
        tabelas: tab(m, "ct", "est"),
      },
      {
        titulo: "1º e 2º andar",
        sub: `academia · ${Math.round(area(g.projecao)).toLocaleString("pt-BR")} m² por andar`,
        predio: g.projecao,
        elementos: [],
        tabelas: tab(m, "c1", "c2", "alturas"),
      },
    ],
  };
}

/* ---------- Shopping (Petrópolis): o lote inteiro é o prédio, dentro do estacionamento ---------- */

function shopping(h: PT.Altura): Croqui {
  const lote = PT.LOTE as Pt[];
  const ms = PT.medidas(h, PT.MEZANINO_INICIAL);
  return {
    titulo: "Shopping",
    endereco: "PETRÓPOLIS · estacionamento do River Shopping",
    lote,
    rua: null,
    contexto: [{ nome: "Carrefour", pts: PT.CARREFOUR as Pt[] }],
    implantacao: {
      predio: lote,
      tabelas: [
        nums(PT.numeros(h, PT.MEZANINO_INICIAL)),
        ...ms.map((t) => t.linhas.map(([a, b, c]) => [a, b, c] as [string, string, string])),
      ],
      sub: "o terreno no estacionamento; a academia ocupa o lote inteiro, sem recuo",
    },
    folhas: [
      {
        titulo: "Térreo · ±0,00",
        sub: `academia em um pavimento · pé-direito ${metros(h)} m · fachada de vidro do lado esquerdo`,
        predio: lote,
        elementos: [],
        tabelas: [],
      },
    ],
  };
}

/* ---------- o registro: ?p=<projeto>&v=<versão> ---------- */

export type ProjetoCroqui = "vilaprudente" | "jabaquara" | "santana" | "merces2" | "shopping";

const VERSOES_VP = new Set<string>(VP.VERSOES.map((v) => v.k));
const ALTURAS = new Set<number>(PT.ALTURAS);

/** O croqui de um projeto na versão pedida; null se o projeto ou a versão não existem. */
export function croquiDe(p: string | null, v: string | null): Croqui | null {
  switch (p) {
    case "vilaprudente":
      return v && VERSOES_VP.has(v) ? vilaPrudente(v as VP.Versao) : null;
    case "jabaquara":
      return v === "5lados" || v === "7lados" || !v
        ? jabaquara((v ?? "7lados") as JB.VersaoJabaquara)
        : null;
    case "santana":
      return v === "ramal" ? santana(false, "ramal") : santana(v === "terreno");
    case "merces2":
      return v === "farmacia" || v === "academia" || !v
        ? mercesAndares((v ?? "academia") as MC.VersaoMerces)
        : null;
    case "shopping": {
      const h = Number(v ?? PT.ALTURA_INICIAL);
      return ALTURAS.has(h) ? shopping(h as PT.Altura) : null;
    }
    default:
      return null;
  }
}

/** Link do croqui a partir de uma tela de projeto; `volta` é a página do 3D. */
export const linkCroqui = (
  p: ProjetoCroqui,
  v: string | number | null | undefined,
  volta: string,
) =>
  `/projetos/croqui?p=${p}${v != null ? `&v=${encodeURIComponent(String(v))}` : ""}&volta=${encodeURIComponent(volta)}`;
