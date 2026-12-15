// Croqui da Mercês com subsolo (Gustavo, 16/10: «preciso de uma planta baixa de todos os
// andares/pavimentos como se fosse um CROQUI explicando toda academia/terreno/construção com
// medidas»). Folhas em SVG, desenhadas a partir da mesma planta do 3D (montar(versao) em
// src/lib/projetos/mercesSubsolo.ts) — nenhum número é digitado aqui, só os de desenho (espessuras,
// afastamentos das cotas). Uma folha por pavimento, mais a implantação, o corte pela rampa e o
// quadro de áreas; na impressão, uma folha A3 deitada por página.
// Medidas em metros: x cresce para a direita de quem olha da rua, y para o fundo; no papel a rua
// fica embaixo.

import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import {
  AREA_TERRENO,
  COTA_ZERO,
  LOTE,
  VERSOES,
  VERSAO_PADRAO,
  Z_MEZANINO,
  metros,
  montar,
  terreno,
  type Planta,
  type EscadaMezanino,
} from "@/lib/projetos/mercesSubsolo";
import type { Pt } from "@/lib/projetos/vilaprudente";
import {
  COTA,
  CSS_CROQUI,
  Cota,
  EixoCroqui,
  AcoesCroqui,
  Folha,
  Hachura,
  Linha,
  NOTA,
  Nivel,
  PAPEL,
  Poli,
  Ret,
  Seta,
  TINTA,
  Tabela,
  Texto,
  ESC_TEXTO,
  m2,
  usePts,
  usePy,
} from "@/components/projetos/croqui/pecas";

/** Até onde o desenho vai para o fundo (o canto mais fundo do lote, 53,00) e para a rua. */
const Y_TOPO = 54.5;
const Y_RUA = -7;

/** A rua e o lote, em comum a todas as plantas. */
function Rua() {
  const py = usePy();
  return (
    <g>
      <rect x={-6} y={py(0)} width={42} height={-Y_RUA} fill="#e4e0d7" />
      <Linha a={[-6, 0]} b={[36, 0]} w={0.05} />
      <Texto
        x={15}
        y={Y_RUA / 2 - 1}
        t="RUA NOSSA SENHORA DAS MERCÊS"
        s={0.7}
        peso={700}
        cor="#6b6b6b"
      />
    </g>
  );
}
function Lote() {
  return <Poli p={LOTE} stroke={TINTA} w={0.05} dash="0.9 0.25 0.15 0.25" />;
}

const VB = `-6 ${-1} 42 ${Y_TOPO - Y_RUA + 1}`;

/** Escala gráfica de 10 m, na faixa da rua (à direita do nome). O norte não foi medido: fica de fora. */
function EscalaGrafica() {
  const x0 = 25.5,
    y = Y_RUA + 1.4;
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => (
        <Ret key={i} x={x0 + 2 * i} y={y} w={2} h={0.35} fill={i % 2 ? PAPEL : TINTA} sw={0.03} />
      ))}
      {[0, 5, 10].map((m) => (
        <Texto key={m} x={x0 + m} y={y + 0.95} t={String(m)} s={0.4} cor="#6b6b6b" peso={600} />
      ))}
      <Texto x={x0 + 10.6} y={y + 0.2} t="m" s={0.4} cor="#6b6b6b" peso={600} ancora="start" />
    </g>
  );
}

/** A frente no nível do térreo: calçada, vagas, faixa de pedestre, acesso e, na simulação, totem e portal. */
function Frente({ P, leve = false }: { P: Planta; leve?: boolean }) {
  const XD = P.RAMPA.x0;
  const patio = P.TERREO.find((e) => e.kind === "patio");
  const calcada = P.TERREO.find((e) => e.kind === "calcada");
  const faixa = P.TERREO.find((e) => e.type === "pedestre" && e.kind === "");
  const vagas = P.TERREO.filter((e) => e.type === "vaga");
  const sw = leve ? 0.025 : 0.04;
  return (
    <g>
      {patio && <Ret x={patio.x} y={patio.y} w={patio.w} h={patio.h} fill="#ebe7de" sw={0.02} />}
      {calcada && <Ret x={calcada.x} y={calcada.y} w={calcada.w} h={calcada.h} fill="#ddd8cd" sw={0.02} />}
      {vagas.map((v, i) => (
        <g key={i}>
          <Ret x={v.x} y={v.y} w={v.w} h={v.h} fill="#fffdf8" sw={sw} />
          {!leve && v.kind === "idoso" && (
            <Texto x={v.x + v.w / 2} y={v.y + v.h / 2} t="I" s={0.7} peso={800} cor={NOTA} />
          )}
        </g>
      ))}
      {faixa &&
        Array.from({ length: Math.floor(faixa.h / 0.8) }, (_, i) => (
          <Ret key={i} x={faixa.x} y={faixa.y + i * 0.8 + 0.2} w={faixa.w} h={0.4} fill="#cfc9bd" stroke="none" />
        ))}
      <Ret x={XD} y={0} w={30 - XD} h={P.RAMPA.y0} fill="#ebe7de" sw={0.02} />
      {P.TOTEM && (
        <Ret x={P.TOTEM.x0} y={P.TOTEM.y0} w={P.TOTEM.x1 - P.TOTEM.x0} h={P.TOTEM.y1 - P.TOTEM.y0} fill={TINTA} sw={0.02} />
      )}
      {P.PORTAL && (
        <g>
          <Ret x={P.PORTAL.x1 - 0.4} y={P.PORTAL.y0} w={0.4} h={P.PORTAL.y1 - P.PORTAL.y0} fill={TINTA} sw={0.02} />
          <Linha a={[P.PORTAL.x0 + 0.4, (P.PORTAL.y0 + P.PORTAL.y1) / 2]} b={[P.PORTAL.x1, (P.PORTAL.y0 + P.PORTAL.y1) / 2]} w={0.08} dash="0.3 0.15" />
        </g>
      )}
    </g>
  );
}

/**
 * O meio do prédio na altura y: 15 (divisa a divisa) atrás do dente da rampa, 12,50 (o meio da
 * fachada) na frente dele. Os títulos ficavam todos em 12,50 ou 15 fixos e saíam fora do centro
 * (Gustavo, 18/10: «não deveriam estar centralizados?»).
 */
const meio = (P: Planta, y: number) => (y >= P.Y_DENTE ? 15 : P.RAMPA.x0 / 2);

/* ---------- 1. implantação ---------- */

function Implantacao({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const cantos: Pt[] = [
    [0, 0],
    [30, 0],
    [30, 50],
    [0, 53],
  ];
  return (
    <svg viewBox={VB} className="croqui-svg">
      <defs>
        <Hachura id="h-proj" passo={0.7} />
        <Hachura id="h-rampa-i" passo={0.6} ang={-45} cor="#8a8a8a" />
      </defs>
      <Rua />
      <EscalaGrafica />
      <Lote />
      <Frente P={P} leve />
      <Ret x={XD} y={P.RAMPA.y0} w={30 - XD} h={P.Y_DENTE - P.RAMPA.y0} fill="url(#h-rampa-i)" sw={0.03} />
      <Poli p={P.PROJECAO} fill="url(#h-proj)" w={0.16} />
      <Texto x={meio(P, (P.FRENTE + P.FUNDOS) / 2)} y={(P.FRENTE + P.FUNDOS) / 2 + 1} t="ACADEMIA" s={1.1} peso={800} halo />
      <Texto
        x={meio(P, (P.FRENTE + P.FUNDOS) / 2)}
        y={(P.FRENTE + P.FUNDOS) / 2 - 0.6}
        t={`${m2(P.AREA_ACADEMIA)} · 10 m de pé-direito`}
        s={0.65}
        halo
      />
      <Texto
        x={meio(P, (P.FRENTE + P.FUNDOS) / 2)}
        y={(P.FRENTE + P.FUNDOS) / 2 - 1.6}
        t="subsolo de garagem por baixo"
        s={0.55}
        cor={NOTA}
        halo
      />
      <Texto
        x={6.1}
        y={P.Y_VAGAS_RUA + 2.5}
        t={P.Y_VAGAS_RUA > 0.01 ? `${P.N_RUA} vagas · pátio` : `${P.N_RUA} vagas`}
        s={0.5}
        cor={NOTA}
        halo
      />
      <Texto x={(XD + 30) / 2} y={(P.RAMPA.y0 + P.Y_DENTE) / 2} t="rampa" s={0.5} cor={NOTA} ang={-90} halo />
      {/* terreno */}
      <Cota a={[0, 0]} b={[30, 0]} d={-2.6} t="testada 30,00" />
      <Cota a={[0, 53]} b={[0, 0]} d={-1.4} t="divisa esquerda 53,00" />
      <Cota a={[30, 0]} b={[30, 50]} d={-1.4} t="divisa direita 50,00" />
      <Cota a={[20, 51.8]} b={[0, 53]} d={-1.7} t="20,00" />
      <Cota a={[30, 50]} b={[20, 51.2]} d={-1.7} t="10,00" />
      {/* prédio no lote */}
      <Cota a={[XD + 0.6, 0]} b={[XD + 0.6, P.FRENTE]} d={0} t={`recuo ${metros(P.FRENTE)}`} />
      <Cota
        a={[0, P.FUNDOS]}
        b={[0, P.FRENTE]}
        d={-4.3}
        t={`academia ${metros(P.FUNDOS - P.FRENTE)}`}
      />
      {P.A_FRENTE && (
        <Cota a={[XD + 0.6, P.FUNDOS]} b={[XD + 0.6, 50]} d={0} t={`fundos ${metros(50 - P.FUNDOS)}`} s={0.45} />
      )}
      {/* níveis do chão natural nos cantos (GeoSampa) */}
      {cantos.map(([x, y]) => (
        <Nivel
          key={`${x}-${y}`}
          x={x + (x > 15 ? -2.6 : 0.6)}
          y={y + (y > 1 ? -1.4 : 0.6)}
          z={terreno(x, y)}
          s={0.45}
        />
      ))}
      <Texto
        x={meio(P, (P.FRENTE + P.FUNDOS) / 2)}
        y={(P.FRENTE + P.FUNDOS) / 2 - 3.2}
        t="o chão natural cai ~5 m da rua para o fundo"
        s={0.5}
        cor={NOTA}
        halo
      />
      <Texto x={meio(P, (P.FRENTE + P.FUNDOS) / 2)} y={(P.FRENTE + P.FUNDOS) / 2 - 4.2} t="(níveis ▽ nos cantos)" s={0.45} cor={NOTA} halo />
      {/* norte não medido: fica de fora */}
    </svg>
  );
}

/* ---------- 2. térreo ---------- */

function pilaresMezanino(P: Planta): Pt[] {
  // os mesmos da cena (PILARES_MEZ): duas linhas de 4 debaixo do mezanino do fundo
  return P.PILARES_MEZ;
}

function EscadaMezanino({ P, mostrarSobe = true }: { P: Planta; mostrarSobe?: boolean }) {
  const E = P.ESCADA_MEZ;
  const n = E.espelhos / 2 - 1;
  const yb = E.yBorda;
  if (E.tipo === "reta") {
    // reta, na parede esquerda: sobe de frente para o fundo, patamar no meio
    const yA = E.y0 + E.lance,
      yB = yA + E.patamar;
    return (
      <g>
        <Ret x={E.x0} y={E.y0} w={E.larg} h={yb - E.y0} fill="#fffdf8" sw={0.06} />
        <Ret x={E.x0} y={yA} w={E.larg} h={E.patamar} fill="#ebe7de" sw={0.04} />
        {Array.from({ length: n }, (_, i) => (
          <g key={i}>
            <Linha a={[E.x0, E.y0 + (i + 1) * E.piso]} b={[E.x0 + E.larg, E.y0 + (i + 1) * E.piso]} w={0.025} />
            <Linha a={[E.x0, yB + (i + 1) * E.piso]} b={[E.x0 + E.larg, yB + (i + 1) * E.piso]} w={0.025} />
          </g>
        ))}
        {mostrarSobe && <Seta a={[E.x0 + E.larg / 2, E.y0 + 0.3]} b={[E.x0 + E.larg / 2, yb - 0.4]} w={0.05} />}
        <Texto
          x={E.x0 + E.larg + 0.5}
          y={(E.y0 + yb) / 2}
          t={`escada reta · ${metros(E.larg)} · sobe 5,00`}
          s={0.42}
          ang={-90}
        />
      </g>
    );
  }
  // em U: lance da esquerda sai debaixo da borda para a frente, patamar, lance da direita volta
  const xA = E.x0,
    xB = E.xTopo,
    yP = E.y0 + E.patamar;
  const w = 2 * E.larg + E.vao;
  return (
    <g>
      <Ret x={xA} y={E.y0} w={w} h={yb - E.y0} fill="#fffdf8" sw={0.06} />
      <Ret x={xA} y={E.y0} w={w} h={E.patamar} fill="#ebe7de" sw={0.04} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <Linha a={[xA, yP + i * E.piso]} b={[xA + E.larg, yP + i * E.piso]} w={0.025} />
          <Linha a={[xB, yP + i * E.piso]} b={[xB + E.larg, yP + i * E.piso]} w={0.025} />
        </g>
      ))}
      <Linha a={[xA + E.larg + E.vao / 2, yP]} b={[xA + E.larg + E.vao / 2, yb]} w={0.05} />
      {mostrarSobe && (
        <>
          <Linha a={[xA + E.larg / 2, yb - 0.3]} b={[xA + E.larg / 2, E.y0 + E.patamar / 2]} w={0.05} />
          <Linha a={[xA + E.larg / 2, E.y0 + E.patamar / 2]} b={[xB + E.larg / 2, E.y0 + E.patamar / 2]} w={0.05} />
          <Seta a={[xB + E.larg / 2, E.y0 + E.patamar / 2]} b={[xB + E.larg / 2, yb - 0.4]} w={0.05} />
        </>
      )}
      <Texto x={xA + w / 2} y={E.y0 - 0.7} t={`escada em U · ${metros(E.larg)} · sobe 5,00`} s={0.45} />
    </g>
  );
}

/**
 * Núcleo do modelo v6 (18/10): o elevador e a escada em U, com os degraus dos dois lances e o
 * patamar; no térreo, a recepção em volta (vidros, balcão, catracas); no subsolo, o hall.
 */
function Nucleo({ P, piso }: { P: Planta; piso: "terreo" | "subsolo" }) {
  const E = P.ELEVADOR,
    S = P.ESCADA,
    R = P.RECEPCAO,
    F = P.FRENTE;
  const larg = 1.02,
    xa = S.x + 0.15,
    xb = S.x + S.w - 0.15 - larg,
    yPat = S.y + S.h - S.patamar,
    yA0 = yPat - (S.lanceA - 1) * S.piso;
  const nB = S.espelhos - S.lanceA;
  const VIDRO = "#5d8fb0";
  const hall = P.SUBSOLO.filter((x) => x.kind === "hall");
  return (
    <g>
      {piso === "subsolo" &&
        hall.map((h, i) => <Ret key={i} x={h.x} y={h.y} w={h.w} h={h.h} fill="#ddd8cd" sw={0.02} />)}
      {/* escada: caixa, patamar e os degraus */}
      <Ret x={S.x} y={S.y} w={S.w} h={S.h} fill={PAPEL} sw={0.06} />
      <Ret x={S.x} y={yPat} w={S.w} h={S.patamar} fill="#ebe7de" sw={0.03} />
      <Ret x={xa} y={yA0} w={larg} h={yPat - yA0} sw={0.03} />
      <Ret x={xb} y={S.y} w={larg} h={yPat - S.y} sw={0.03} />
      {Array.from({ length: S.lanceA - 2 }, (_, i) => (
        <Linha key={`a${i}`} a={[xa, yA0 + (i + 1) * S.piso]} b={[xa + larg, yA0 + (i + 1) * S.piso]} w={0.02} />
      ))}
      {Array.from({ length: nB - 2 }, (_, i) => (
        <Linha key={`b${i}`} a={[xb, yPat - (i + 1) * S.piso]} b={[xb + larg, yPat - (i + 1) * S.piso]} w={0.02} />
      ))}
      {/* setas no sentido de quem anda: do subsolo sobe pelo lance A; do térreo desce pelo B */}
      {piso === "subsolo" ? (
        <Seta a={[xa + larg / 2, yA0 + 0.2]} b={[xa + larg / 2, yPat + 0.6]} w={0.035} />
      ) : (
        <Seta a={[xb + larg / 2, S.y + 0.4]} b={[xb + larg / 2, yPat + 0.6]} w={0.035} />
      )}
      <Texto x={S.x + S.w / 2} y={S.y + S.h + 0.6} t={piso === "terreo" ? "escada · desce" : "escada · sobe"} s={0.42} halo />
      {/* elevador: a caixa e a porta na frente */}
      <Ret x={E.x} y={E.y} w={E.w} h={E.caixa} fill={TINTA} sw={0.05} />
      <Linha a={[E.x + E.w / 2 - 0.52, E.y - 0.06]} b={[E.x + E.w / 2 + 0.52, E.y - 0.06]} w={0.08} stroke={NOTA} />
      <Texto x={E.x + E.w / 2} y={E.y + E.caixa / 2} t="elev." s={0.42} peso={700} cor={PAPEL} />
      {piso === "terreo" && (
        <g>
          {/* vidros de 1,10 em volta da recepção e do vão da escada */}
          <Linha a={[R.x0, F + 0.12]} b={[R.x0, F + R.balcao.y]} w={0.06} stroke={VIDRO} />
          <Linha a={[R.x1, F + 0.12]} b={[R.x1, S.y + S.h]} w={0.06} stroke={VIDRO} />
          <Linha a={[S.x, S.y + S.h]} b={[R.x1, S.y + S.h]} w={0.06} stroke={VIDRO} />
          <Linha a={[S.x, S.y]} b={[xb - 0.05, S.y]} w={0.06} stroke={VIDRO} />
          <Linha a={[R.catracas[2] + 0.2, F + R.yFechamento]} b={[E.x, F + R.yFechamento]} w={0.06} stroke={VIDRO} />
          {/* balcão, armário de apoio e o retorno entre os dois */}
          <Ret x={R.balcao.x0} y={F + R.balcao.y} w={R.balcao.x1 - R.balcao.x0} h={R.balcao.prof} fill="#c9c3b6" sw={0.04} />
          <Ret x={R.x0} y={F + R.balcao.y} w={R.balcao.x0 - R.x0} h={R.balcao.prof} fill="#c9c3b6" sw={0.03} />
          <Ret x={R.apoio.x0} y={F + R.apoio.y} w={R.apoio.x1 - R.apoio.x0} h={R.apoio.prof} fill="#c9c3b6" sw={0.04} />
          <Ret x={R.apoio.x1} y={F + R.balcao.y} w={R.balcao.x1 - R.apoio.x1} h={R.apoio.y + R.apoio.prof - R.balcao.y} fill="#b3261e" sw={0.02} />
          {R.catracas.map((x, i) => (
            <Ret key={i} x={x} y={F + R.yCatracas} w={0.2} h={R.profCatraca} fill={TINTA} sw={0.02} />
          ))}
          {/* balcão e catracas: o nome fora da peça, do lado de dentro da academia */}
          <Texto x={(R.balcao.x0 + R.balcao.x1) / 2} y={F + R.apoio.y + R.apoio.prof + 0.55} t="balcão" s={0.42} halo />
          <Texto x={(R.catracas[0] + R.catracas[2] + 0.2) / 2} y={F + R.yCatracas + R.profCatraca + 0.55} t="catracas" s={0.42} halo />
          {/* entre o vidro da esquerda e o elevador, na faixa livre da frente (antes ficava em cima do núcleo) */}
          <Texto x={(R.x0 + E.x) / 2} y={F + 1.35} t="RECEPÇÃO" s={0.5} peso={800} halo />
        </g>
      )}
      {piso === "subsolo" &&
        (() => {
          // o nome no maior pedaço do hall, deitado se couber
          const h = [...hall].sort((p, q) => q.w * q.h - p.w * p.h)[0];
          return h ? (
            <Texto x={h.x + h.w / 2} y={h.y + h.h / 2} t="hall" s={0.4} cor={NOTA} ang={h.w < 2 ? -90 : 0} halo />
          ) : null;
        })()}
    </g>
  );
}

function Terreo({ P }: { P: Planta }) {
  const pts = usePts();
  const XD = P.RAMPA.x0;
  const patio = P.TERREO.find((e) => e.kind === "patio");
  const calcada = P.TERREO.find((e) => e.kind === "calcada");
  const vagas = P.TERREO.filter((e) => e.type === "vaga");
  const L = P.FUNDOS - P.FRENTE;
  return (
    <svg viewBox={VB} className="croqui-svg">
      <defs>
        <Hachura id="h-rampa" passo={0.6} ang={-45} cor="#8a8a8a" />
      </defs>
      <Rua />
      <Lote />
      <EscalaGrafica />
      <Frente P={P} />
      {/* rampa: a céu aberto até o dente, coberta dali para trás */}
      <Ret
        x={XD}
        y={P.RAMPA.y0}
        w={30 - XD}
        h={P.Y_DENTE - P.RAMPA.y0}
        fill="url(#h-rampa)"
        sw={0.04}
      />
      <Ret x={XD} y={P.Y_DENTE} w={30 - XD} h={P.RAMPA.y1 - P.Y_DENTE} sw={0.04} dash="0.4 0.25" />
      <Seta a={[XD + 1.5, P.RAMPA.y0 + 1]} b={[XD + 1.5, P.RAMPA.y1 - 0.8]} w={0.06} />
      <Seta a={[30 - 1.5, P.RAMPA.y1 - 0.8]} b={[30 - 1.5, P.RAMPA.y0 + 1]} w={0.06} />
      <Texto
        x={(XD + 30) / 2}
        y={(P.RAMPA.y0 + P.Y_DENTE) / 2}
        t={`rampa 20% · desce ${metros(-P.Z_SUBSOLO)}`}
        s={0.5}
        ang={-90}
      />
      {/* projeção do mezanino e seus pilares */}
      <Poli p={P.MEZANINO} stroke={NOTA} w={0.04} dash="0.5 0.3" />
      {pilaresMezanino(P).map(([x, y], i) => (
        <Ret key={i} x={x - 0.15} y={y - 0.15} w={0.3} h={0.3} fill={TINTA} stroke="none" />
      ))}
      {/* núcleo (escada e elevador do subsolo) e a recepção, do modelo v6 */}
      <Nucleo P={P} piso="terreo" />
      <EscadaMezanino P={P} />
      {/* casca: paredes cegas e fachada de vidro */}
      <polyline
        points={pts([
          [0, P.FRENTE],
          [0, P.FUNDOS],
          [30, P.FUNDOS],
          [30, P.Y_DENTE],
          [XD, P.Y_DENTE],
          [XD, P.FRENTE],
        ])}
        fill="none"
        stroke={TINTA}
        strokeWidth={0.22}
        strokeLinejoin="miter"
      />
      <Linha a={[0, P.FRENTE]} b={[XD, P.FRENTE]} w={0.05} />
      <Linha a={[0, P.FRENTE + 0.12]} b={[XD, P.FRENTE + 0.12]} w={0.05} />
      <Ret
        x={P.PORTA.x}
        y={P.FRENTE - 0.05}
        w={P.PORTA.w}
        h={0.22}
        fill={PAPEL}
        stroke={TINTA}
        sw={0.04}
      />
      {/* «entrada» na calçada, na frente da porta (dentro ela caía em cima do sofá, que saiu em 18/10) */}
      <Texto x={P.PORTA.x + P.PORTA.w / 2} y={P.FRENTE - P.CALCADA_FACHADA / 2} t="entrada ▲" s={0.42} peso={700} halo />
      <Texto x={5} y={P.FRENTE - P.CALCADA_FACHADA / 2} t={`calçada ${metros(P.CALCADA_FACHADA)}`} s={0.4} cor={NOTA} />
      {/* o nome do totem na faixa da rua, embaixo dele (na vaga ficava em cima do «I» de idoso) */}
      {P.TOTEM && <Texto x={P.TOTEM.x0} y={-0.8} t="totem" s={0.4} cor="#6b6b6b" peso={700} ancora="start" />}
      {P.PORTAL && (
        <Texto x={(P.PORTAL.x0 + P.PORTAL.x1) / 2} y={P.PORTAL.y1 + 0.75} t="portal" s={0.4} cor={NOTA} halo />
      )}
      {/* rótulos */}
      <Texto x={meio(P, P.FRENTE + L * 0.28)} y={P.FRENTE + L * 0.28} t="ACADEMIA" s={1.1} peso={800} halo />
      <Texto
        x={meio(P, P.FRENTE + L * 0.28)}
        y={P.FRENTE + L * 0.28 - 1.4}
        t={`${m2(P.AREA_ACADEMIA)} · pé-direito 10,00`}
        s={0.62}
      />
      <Texto
        x={meio(P, P.FRENTE + L * 0.28)}
        y={P.FRENTE + L * 0.28 - 2.4}
        t="vão livre, sem pilar no meio"
        s={0.5}
        cor={NOTA}
      />
      <Texto x={meio(P, P.FUNDOS - 4)} y={P.FUNDOS - 4} t="sob o mezanino (pé-direito 4,70)" s={0.45} cor={NOTA} halo />
      <Nivel x={4} y={P.FRENTE + 3} z={0} />
      {/* cotas */}
      <Cota a={[0, P.FUNDOS]} b={[30, P.FUNDOS]} d={1.3} t="30,00" />
      <Cota a={[0, 0]} b={[XD, 0]} d={-1.5} t={`${metros(XD)} de fachada`} />
      <Cota a={[XD, 0]} b={[30, 0]} d={-1.5} t={`acesso ${metros(30 - XD)}`} s={0.45} />
      <Cota a={[0, P.FUNDOS]} b={[0, P.FRENTE]} d={-1.4} t={`academia ${metros(L)}`} />
      <Cota a={[30, P.Y_DENTE]} b={[30, P.FUNDOS]} d={-1.4} t={metros(P.FUNDOS - P.Y_DENTE)} />
      <Cota
        a={[30, P.RAMPA.y0]}
        b={[30, P.Y_DENTE]}
        d={-1.4}
        t={`${metros(P.Y_DENTE - P.RAMPA.y0)} a céu aberto`}
        s={0.45}
      />
      {patio && (
        <Cota a={[0, 0]} b={[0, patio.h]} d={1.4} t={`pátio ${metros(patio.h)}`} s={0.45} />
      )}
      {vagas[0] && (
        <Cota
          a={[0, vagas[0].y]}
          b={[0, vagas[0].y + vagas[0].h]}
          d={1.4}
          t={metros(vagas[0].h)}
          s={0.45}
        />
      )}
      {vagas[0] && (
        <Cota
          a={[vagas[0].x, vagas[0].y]}
          b={[vagas[0].x + vagas[0].w, vagas[0].y]}
          d={-0.15}
          t={metros(vagas[0].w)}
          s={0.4}
        />
      )}
      {calcada && (
        <Cota
          a={[0, calcada.y]}
          b={[0, calcada.y + calcada.h]}
          d={1.4}
          t={metros(calcada.h)}
          s={0.4}
        />
      )}
    </svg>
  );
}

/* ---------- 3. subsolo ---------- */

function Subsolo({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const vagas = P.SUBSOLO.filter((e) => e.type === "vaga");
  const corredores = P.SUBSOLO.filter((e) => e.type === "corredor");
  const pista = P.SUBSOLO.find((e) => e.type === "acesso");
  const pilares = P.SUBSOLO.filter((e) => e.type === "pilar");
  // as divisas entre faixas (a 7 só com as travadas; sem elas, o fim da fileira 6 no Ampliado)
  const fileiras: [string, number][] = [
    ...Object.entries(P.FILEIRAS).filter(
      ([k, y]) => y < P.FUNDOS - 0.01 && (k !== "f7" || P.TEM_F7) && (k !== "f1" || P.TEM_F1),
    ),
    ...(P.AMPLIADO && !P.TEM_F7 ? ([["fim", P.FILEIRAS.f6 + P.PROF_VAGA]] as [string, number][]) : []),
  ];
  return (
    <svg viewBox={VB} className="croqui-svg">
      <defs>
        <Hachura id="h-rampa2" passo={0.6} ang={-45} cor="#8a8a8a" />
      </defs>
      <Rua />
      <EscalaGrafica />
      <Lote />
      <Poli p={P.PROJECAO} stroke={NOTA} w={0.04} dash="0.5 0.3" />
      {corredores.map((c, i) => (
        <Ret key={i} x={c.x} y={c.y} w={c.w} h={c.h} fill="#ebe7de" sw={0.02} />
      ))}
      {pista && <Ret x={pista.x} y={pista.y} w={pista.w} h={pista.h} fill="#ebe7de" sw={0.02} />}
      <Ret
        x={XD}
        y={P.RAMPA.y0}
        w={30 - XD}
        h={P.RAMPA.y1 - P.RAMPA.y0}
        fill="url(#h-rampa2)"
        sw={0.04}
      />
      {vagas.map((v, i) => (
        <g key={i}>
          <Ret x={v.x} y={v.y} w={v.w} h={v.h} fill="#fffdf8" sw={0.035} />
          {v.kind === "idoso" && (
            <Texto x={v.x + v.w / 2} y={v.y + v.h / 2} t="I" s={0.7} peso={800} cor={NOTA} />
          )}
        </g>
      ))}
      {pilares.map((p, i) => (
        <Ret key={i} x={p.x} y={p.y} w={p.w} h={p.h} fill={TINTA} stroke="none" />
      ))}
      <Nucleo P={P} piso="subsolo" />
      {/* paredes do subsolo */}
      {P.FUNDO_ABERTO ? (
        <>
          {/* fundo aberto (20/10): sem a parede do fundo; na beira da laje, o guarda-corpo tracejado */}
          <Poli p={[[0, P.FUNDOS], [0, P.Y_SUBSOLO], [30, P.Y_SUBSOLO], [30, P.FUNDOS]]} w={0.22} />
          <Poli p={[[0, P.FUNDOS], [30, P.FUNDOS]]} stroke={NOTA} w={0.06} dash="0.5 0.3" />
          <Texto x={15} y={P.FUNDOS + 1.2} t="fundo aberto · guarda-corpo" s={0.48} cor={NOTA} />
        </>
      ) : (
        <Ret x={0} y={P.Y_SUBSOLO} w={30} h={P.FUNDOS - P.Y_SUBSOLO} sw={0.22} />
      )}
      {/* rampa e fluxo */}
      <Seta a={[XD + 1.5, P.RAMPA.y0 + 1]} b={[XD + 1.5, P.RAMPA.y1 - 0.8]} w={0.06} />
      <Seta a={[30 - 1.5, P.RAMPA.y1 - 0.8]} b={[30 - 1.5, P.RAMPA.y0 + 1]} w={0.06} />
      <Texto
        x={(XD + 30) / 2}
        y={(P.RAMPA.y0 + P.RAMPA.y1) / 2}
        t={`rampa ${metros(P.RAMPA.y1 - P.RAMPA.y0)} · 20% · mão dupla${P.RECUO_SUBSOLO ? ` · ${metros(30 - XD - 0.2)} livres` : ""}`}
        s={0.5}
        ang={-90}
      />
      {pista && (
        <Texto x={(XD + 30) / 2} y={pista.y + pista.h / 2} t="pista 5,00" s={0.5} ang={-90} />
      )}
      {corredores
        .filter((c) => c.w > 10)
        .map((c, i) => (
          <Texto
            key={i}
            x={12.5}
            y={c.y + c.h / 2}
            t={`corredor ${metros(c.h)}`}
            s={0.48}
            cor={NOTA}
          />
        ))}
      {/* a passagem da esquerda, entre os corredores 1 e 2 (era uma faixa cinza sem nome) */}
      <Texto
        x={P.PASSAGEM_X / 2}
        y={(P.FILEIRAS.f2 + P.FILEIRAS.c2) / 2}
        t={`passagem ${metros(P.PASSAGEM_X)}`}
        s={0.45}
        cor={NOTA}
        ang={-90}
      />
      <Nivel x={6.6} y={(P.FILEIRAS.c1 + P.FILEIRAS.f2) / 2 - 1.2} z={P.Z_SUBSOLO} s={0.42} />
      {/* cotas: as fileiras da frente para o fundo, junto da divisa esquerda */}
      {fileiras.map(([k, y], i) => {
        const prox = i + 1 < fileiras.length ? fileiras[i + 1][1] : P.FUNDOS;
        if (prox <= y + 1e-6) return null;
        // a sobra do fundo (0,90 no Atual) fica sem número: o texto não cabe e colava no 30,00
        return (
          <Cota key={k} a={[0, prox]} b={[0, y]} d={-1.2} t={prox - y < 1.5 ? "" : metros(prox - y)} s={0.42} />
        );
      })}
      <Cota a={[0, P.FUNDOS]} b={[30, P.FUNDOS]} d={2.2} t="30,00" />
      {pista && <Cota a={[pista.x, P.FUNDOS]} b={[30, P.FUNDOS]} d={0.8} t={metros(30 - pista.x)} s={0.42} />}
      {vagas[0] && (
        <Cota
          a={[vagas[0].x, vagas[0].y + vagas[0].h]}
          b={[vagas[0].x + vagas[0].w, vagas[0].y + vagas[0].h]}
          d={-0.1}
          t={metros(vagas[0].w)}
          s={0.38}
        />
      )}
      <Cota
        a={[30, P.FUNDOS]}
        b={[30, P.Y_SUBSOLO]}
        d={1.4}
        t={`subsolo ${metros(P.FUNDOS - P.Y_SUBSOLO)}`}
      />
    </svg>
  );
}

/* ---------- 4. mezanino ---------- */

function Mezanino({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const yb = P.Y_BORDA_FUNDO;
  const E = P.ESCADA_MEZ;
  return (
    <svg viewBox={VB} className="croqui-svg">
      <defs>
        <Hachura id="h-mez" passo={0.6} />
      </defs>
      <Rua />
      <EscalaGrafica />
      <Lote />
      <Poli p={P.PROJECAO} w={0.22} />
      <Poli p={P.MEZANINO} fill="url(#h-mez)" w={0.08} />
      {/* guarda-corpo na borda da frente, aberto onde chega a escada */}
      <Linha a={[0, yb]} b={[E.xTopo, yb]} w={0.1} stroke={COTA} dash="0.2 0.15" />
      <Linha a={[E.xTopo + E.larg, yb]} b={[XD, yb]} w={0.1} stroke={COTA} dash="0.2 0.15" />
      <Linha a={[XD, yb]} b={[XD, P.Y_DENTE]} w={0.1} stroke={COTA} dash="0.2 0.15" />
      <Ret
        x={P.PASSAGEM_MEZ.x}
        y={P.PASSAGEM_MEZ.y}
        w={P.PASSAGEM_MEZ.w}
        h={P.PASSAGEM_MEZ.h}
        fill="#ebe7de"
        sw={0.02}
      />
      <Texto
        x={P.PASSAGEM_MEZ.x + 1}
        y={P.PASSAGEM_MEZ.y + P.PASSAGEM_MEZ.h / 2}
        t="passagem 2,00"
        s={0.4}
        cor={NOTA}
        ang={-90}
        halo
      />
      {P.PILARES_MEZ.map(([x, y], i) => (
        <Ret key={i} x={x - 0.15} y={y - 0.15} w={0.3} h={0.3} fill={TINTA} stroke="none" />
      ))}
      {/* corredor e salas (Gustavo, 18/10) */}
      <Ret
        x={P.CORREDOR_MEZ.x}
        y={P.CORREDOR_MEZ.y}
        w={P.CORREDOR_MEZ.w}
        h={P.CORREDOR_MEZ.h}
        fill="#ebe7de"
        sw={0.02}
      />
      <Texto
        x={15}
        y={P.CORREDOR_MEZ.y + 1}
        t="corredor 2,00"
        s={0.42}
        cor={NOTA}
      />
      {P.SALAS_MEZ.map((sl) => (
        <g key={sl.k}>
          <Ret x={sl.x} y={sl.y} w={sl.w} h={sl.h} fill={PAPEL} sw={0.08} />
          <Texto
            x={sl.x + sl.w / 2}
            y={sl.y + sl.h / 2 + (sl.w < 3 || sl.h <= 2.5 ? 0 : 0.35)}
            t={sl.w < 3 ? sl.nome : sl.nome.replace("Vestiário feminino", "Vest. fem.").replace("Vestiário masculino", "Vest. masc.").replace("Escritório", "Escrit.").toUpperCase()}
            s={sl.w < 3 ? 0.3 : 0.45}
            peso={700}
            ang={sl.w < 3 ? -90 : 0}
          />
          {/* a área das salas baixas do braço (2,00 de fundo) fica só no quadro: não cabia */}
          {sl.w >= 3 && sl.h > 2.5 && (
            <Texto
              x={sl.x + sl.w / 2}
              y={sl.y + sl.h / 2 - 0.45}
              t={sl.w < 7 ? m2(sl.w * sl.h) : `${m2(sl.w * sl.h)} · ${metros(sl.w)} × ${metros(sl.h)}`}
              s={0.34}
              cor={NOTA}
            />
          )}
        </g>
      ))}
      <Texto x={(P.SALAS_MEZ.find((s) => s.k === "recovery")!.w + 30) / 2} y={(yb + P.CORREDOR_MEZ.y) / 2 + 0.3} t="CARDIO" s={0.6} peso={800} halo />
      <Texto
        x={(P.SALAS_MEZ.find((s) => s.k === "recovery")!.w + 30) / 2}
        y={(yb + P.CORREDOR_MEZ.y) / 2 - 0.6}
        t={`${m2(P.AREA_CARDIO)} · aberto, olhando o vão`}
        s={0.42}
        cor={NOTA}
        halo
      />
      <EscadaMezanino P={P} mostrarSobe={false} />
      <Texto x={P.RAMPA.x0 / 2} y={(P.FRENTE + yb) / 2 + 0.6} t="VÃO LIVRE" s={0.95} peso={800} />
      <Texto
        x={P.RAMPA.x0 / 2}
        y={(P.FRENTE + yb) / 2 - 0.7}
        t={`10 m de altura · ${metros(yb - P.FRENTE)} m da fachada ao mezanino`}
        s={0.5}
        cor={NOTA}
      />
      {/* o nível no corredor, fora da hachura do cardio */}
      <Nivel x={3} y={P.CORREDOR_MEZ.y + 0.7} z={Z_MEZANINO} s={0.42} />
      <Texto
        x={(XD + 30) / 2}
        y={(P.RAMPA.y0 + P.Y_DENTE) / 2}
        t="rampa (abaixo)"
        s={0.42}
        cor={NOTA}
        ang={-90}
      />
      {/* cotas */}
      <Cota a={[0, P.FUNDOS]} b={[30, P.FUNDOS]} d={1.3} t="30,00" />
      <Cota a={[30, yb]} b={[30, P.FUNDOS]} d={-1.4} t={metros(P.FUNDOS - yb)} />
      <Cota a={[30, P.Y_DENTE]} b={[30, yb]} d={-1.4} t={`braço ${metros(yb - P.Y_DENTE)}`} s={0.42} />
      <Cota a={[XD, P.Y_DENTE]} b={[30, P.Y_DENTE]} d={-0.9} t="5,00" s={0.42} />
      <Cota
        a={[0, yb]}
        b={[0, P.FRENTE]}
        d={-1.4}
        t={`${metros(yb - P.FRENTE)} da fachada`}
        s={0.45}
      />
    </svg>
  );
}

/* ---------- 5. cobertura ---------- */

function Cobertura({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const telhas: number[] = [];
  for (let x = 1.5; x < 30; x += 1.5) telhas.push(x);
  return (
    <svg viewBox={VB} className="croqui-svg">
      <Rua />
      <EscalaGrafica />
      <Lote />
      <Poli p={P.PROJECAO} fill="#efebe2" w={0.3} />
      {telhas.map((x) => (
        <Linha
          key={x}
          a={[x, x < XD ? P.FRENTE + 0.4 : P.Y_DENTE + 0.4]}
          b={[x, P.FUNDOS - 0.4]}
          w={0.025}
          stroke="#8a8a8a"
        />
      ))}
      <Texto x={meio(P, (P.FRENTE + P.FUNDOS) / 2)} y={(P.FRENTE + P.FUNDOS) / 2 + 0.6} t="COBERTURA" s={1.0} peso={800} />
      <Texto
        x={meio(P, (P.FRENTE + P.FUNDOS) / 2)}
        y={(P.FRENTE + P.FUNDOS) / 2 - 0.8}
        t="telhado metálico escondido pela platibanda"
        s={0.5}
        cor={NOTA}
      />
      <Nivel x={6} y={P.FRENTE + 4} z={10} s={0.42} />
      <Texto
        x={meio(P, (P.FRENTE + P.FUNDOS) / 2)}
        y={(P.FRENTE + P.FUNDOS) / 2 - 2}
        t="estrutura em +10,00 · platibanda até +11,80 (1,80 m)"
        s={0.5}
        cor={NOTA}
      />
      <Cota a={[0, P.FUNDOS]} b={[30, P.FUNDOS]} d={1.4} t="30,00" />
      <Cota a={[0, P.FUNDOS]} b={[0, P.FRENTE]} d={-1.4} t={metros(P.FUNDOS - P.FRENTE)} />
      <Cota a={[30, P.Y_DENTE]} b={[30, P.FUNDOS]} d={-1.4} t={metros(P.FUNDOS - P.Y_DENTE)} />
      <Cota a={[XD, P.FRENTE]} b={[30, P.FRENTE]} d={0.6} t={metros(30 - XD)} s={0.45} />
    </svg>
  );
}

/* ---------- 6. corte pela rampa (x no meio dela) ---------- */

function Corte({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const xc = (XD + 30) / 2;
  const LAJE = P.LAJE_TERREO;
  /** Onde o piso do subsolo acaba no corte: nos fundos do prédio. */
  const YP = P.FUNDOS;
  // eixo horizontal = y (rua à esquerda, fundo à direita); vertical = z (para cima)
  const Y0 = -6,
    Y1 = 56,
    Z0 = -6.5,
    Z1 = 13.5;
  const X = (y: number) => y;
  const Z = (z: number) => Z1 - z;
  const L = (a: [number, number], b: [number, number], w = 0.06, cor = TINTA, dash?: string) => (
    <line
      x1={X(a[0])}
      y1={Z(a[1])}
      x2={X(b[0])}
      y2={Z(b[1])}
      stroke={cor}
      strokeWidth={w}
      strokeDasharray={dash}
      strokeLinecap="round"
    />
  );
  const poli = (p: [number, number][], fill: string, w = 0.05) => (
    <polygon
      points={p.map(([y, z]) => `${X(y)},${Z(z)}`).join(" ")}
      fill={fill}
      stroke={TINTA}
      strokeWidth={w}
    />
  );
  const T = (
    y: number,
    z: number,
    t: string,
    s = 0.55,
    cor = TINTA,
    peso = 500,
    ancora: "start" | "middle" | "end" = "middle",
  ) => (
    <text
      x={X(y)}
      y={Z(z)}
      fontSize={s * ESC_TEXTO}
      fill={cor}
      fontWeight={peso}
      textAnchor={ancora}
      dominantBaseline="middle"
    >
      {t}
    </text>
  );
  const cotaV = (y: number, za: number, zb: number, t: string, lado = 1) => (
    <g>
      {L([y, za], [y, zb], 0.03, COTA)}
      {L([y - 0.25, za], [y + 0.25, za], 0.05, COTA)}
      {L([y - 0.25, zb], [y + 0.25, zb], 0.05, COTA)}
      {T(y + 0.35 * lado, (za + zb) / 2, t, 0.5, COTA, 700, lado > 0 ? "start" : "end")}
    </g>
  );
  const cotaH = (z: number, ya: number, yb: number, t: string) => (
    <g>
      {L([ya, z], [yb, z], 0.03, COTA)}
      {L([ya, z - 0.25], [ya, z + 0.25], 0.05, COTA)}
      {L([yb, z - 0.25], [yb, z + 0.25], 0.05, COTA)}
      {T((ya + yb) / 2, z + 0.45, t, 0.5, COTA, 700)}
    </g>
  );
  const zr = (y: number) =>
    y <= P.RAMPA.y0
      ? 0
      : y >= P.RAMPA.y1
        ? P.Z_SUBSOLO
        : ((y - P.RAMPA.y0) * P.Z_SUBSOLO) / (P.RAMPA.y1 - P.RAMPA.y0);
  const chao: [number, number][] = [];
  for (let y = 0; y <= Y1; y += 1) chao.push([y, terreno(xc, y)]);
  const livre = -LAJE - zr(P.Y_DENTE);
  // o corte B (transversal, pelo cardio) vai embaixo do A, na mesma escala: um SVG só por folha,
  // que é o que o «Baixar PDF» pega
  const H_A = Z1 - Z0,
    VAO_B = 2,
    H_B = 21;
  return (
    <svg viewBox={`${Y0} -1.6 ${Y1 - Y0} ${H_A + VAO_B + H_B + 1.6}`} className="croqui-svg croqui-svg-corte">
      {T(Y0 + 0.5, Z1 + 1.0, "A · CORTE LONGITUDINAL, PELO MEIO DA RAMPA", 0.55, TINTA, 800, "start")}
      <svg x={Y0 + (Y1 - Y0 - 40) / 2} y={H_A + VAO_B} width={40} height={H_B} viewBox={`-4 0 40 ${H_B}`} overflow="visible">
        <CorteB P={P} />
      </svg>
      <defs>
        <Hachura id="h-terra" passo={0.5} cor="#a39a8a" />
        <Hachura id="h-conc" passo={0.25} />
      </defs>
      {/* terra: o chão natural (GeoSampa) e, abaixo, o corte do terreno */}
      {poli([...chao, [Y1, Z0], [0, Z0]], "url(#h-terra)", 0.02)}
      <polyline
        points={chao.map(([y, z]) => `${X(y)},${Z(z)}`).join(" ")}
        fill="none"
        stroke={NOTA}
        strokeWidth={0.06}
        strokeDasharray="0.5 0.3"
      />
      {T(P.FUNDOS + 2.5, terreno(xc, P.FUNDOS + 2) + 0.7, "chão natural", 0.45, NOTA, 600)}
      {/* a escavação: tudo o que é subsolo e rampa fica em branco */}
      {poli(
        [
          [P.RAMPA.y0, 0],
          [P.RAMPA.y1, P.Z_SUBSOLO],
          [P.FUNDOS, P.Z_SUBSOLO],
          [P.FUNDOS, -LAJE],
          [P.Y_DENTE, -LAJE],
          [P.Y_DENTE, 1.5],
          [P.RAMPA.y0, 1.5],
        ],
        PAPEL,
        0,
      )}
      {poli(
        [
          [P.Y_SUBSOLO, P.Z_SUBSOLO],
          [P.FUNDOS, P.Z_SUBSOLO],
          [P.FUNDOS, -LAJE],
          [P.Y_SUBSOLO, -LAJE],
        ],
        PAPEL,
        0,
      )}
      {/* rua e frente */}
      {L([Y0, 0], [P.RAMPA.y0, 0], 0.1)}
      {T(-1.2, 0.6, "rua", 0.5, TINTA, 500, "end")}
      {/* rampa e piso do subsolo */}
      {L([P.RAMPA.y0, 0], [P.RAMPA.y1, P.Z_SUBSOLO], 0.12)}
      {L([P.RAMPA.y1, P.Z_SUBSOLO], [YP, P.Z_SUBSOLO], 0.12)}
      {poli(
        [
          [P.RAMPA.y0, -0.25],
          [P.RAMPA.y1, P.Z_SUBSOLO - 0.25],
          [P.FUNDOS + 0.2, P.Z_SUBSOLO - 0.25],
          [P.FUNDOS + 0.2, P.Z_SUBSOLO],
          [P.RAMPA.y1, P.Z_SUBSOLO],
          [P.RAMPA.y0, 0],
        ],
        "url(#h-conc)",
        0.03,
      )}
      {/* laje do térreo (só atrás do dente, nesta faixa), paredes, mezanino, cobertura e platibanda */}
      {poli(
        [
          [P.Y_DENTE, -LAJE],
          [P.FUNDOS, -LAJE],
          [P.FUNDOS, 0],
          [P.Y_DENTE, 0],
        ],
        "url(#h-conc)",
        0.05,
      )}
      {poli(
        [
          [P.Y_DENTE - 0.2, 0],
          [P.Y_DENTE, 0],
          [P.Y_DENTE, 11.8],
          [P.Y_DENTE - 0.2, 11.8],
        ],
        TINTA,
        0.02,
      )}
      {poli(
        [
          [P.FUNDOS, P.FUNDO_ABERTO ? -LAJE : P.Z_SUBSOLO],
          [P.FUNDOS + 0.2, P.FUNDO_ABERTO ? -LAJE : P.Z_SUBSOLO],
          [P.FUNDOS + 0.2, 11.8],
          [P.FUNDOS, 11.8],
        ],
        TINTA,
        0.02,
      )}
      {/* fundo aberto (20/10): sem parede entre o piso e a laje; guarda-corpo de 1,10 na beira */}
      {P.FUNDO_ABERTO && (
        <>
          {L([P.FUNDOS + 0.1, P.Z_SUBSOLO], [P.FUNDOS + 0.1, P.Z_SUBSOLO + 1.1], 0.05, NOTA)}
          {T(P.FUNDOS - 2.5, P.Z_SUBSOLO + 0.5, "aberto", 0.45, NOTA, 600)}
        </>
      )}
      {poli(
        [
          [P.Y_DENTE, Z_MEZANINO - 0.3],
          [P.FUNDOS, Z_MEZANINO - 0.3],
          [P.FUNDOS, Z_MEZANINO],
          [P.Y_DENTE, Z_MEZANINO],
        ],
        "url(#h-conc)",
        0.05,
      )}
      {poli(
        [
          [P.Y_DENTE, 10],
          [P.FUNDOS, 10],
          [P.FUNDOS, 10.4],
          [P.Y_DENTE, 10.4],
        ],
        "url(#h-conc)",
        0.05,
      )}
      {/* a academia da frente, vista além do corte (fachada de vidro em FRENTE) */}
      {L([P.FRENTE, 0], [P.FRENTE, 11.8], 0.05, "#7a7a7a", "0.4 0.25")}
      {L([P.FRENTE, 11.8], [P.Y_DENTE, 11.8], 0.05, "#7a7a7a", "0.4 0.25")}
      {T(P.FRENTE + 0.3, 11.2, "academia, além do corte", 0.4, "#7a7a7a", 500, "start")}
      {/* rótulos e cotas */}
      {T((P.Y_DENTE + P.FUNDOS) / 2 + 3, 2.5, "ACADEMIA · pé-direito 10,00", 0.7, TINTA, 800)}
      {T((P.Y_DENTE + P.FUNDOS) / 2, 6, "mezanino", 0.55)}
      {T(
        (P.RAMPA.y1 + 6 + P.FUNDOS) / 2 + 1.5,
        P.Z_SUBSOLO + 1.4,
        "SUBSOLO · pista e vagas",
        0.6,
        TINTA,
        700,
      )}
      {T((P.RAMPA.y0 + P.Y_DENTE) / 2 - 1, -0.3, "rampa 20%", 0.5, TINTA, 600)}
      {cotaV(P.Y_DENTE + 0.6, zr(P.Y_DENTE), -LAJE, `${metros(livre)} livres`)}
      {cotaV(P.RAMPA.y1 + 6, P.Z_SUBSOLO, -LAJE, `${metros(-LAJE - P.Z_SUBSOLO)} livres`)}
      {cotaV(P.FUNDOS + 1.2, 0, 10, "10,00")}
      {cotaV(P.FUNDOS + 1.2, 10, 11.8, "1,80")}
      {cotaV(P.Y_DENTE + 3, 0, Z_MEZANINO - 0.3, "4,70")}
      {cotaV(P.Y_DENTE + 3, Z_MEZANINO, 10, "5,00")}
      {cotaH(-4.6, P.RAMPA.y0, P.Y_DENTE, `${metros(P.Y_DENTE - P.RAMPA.y0)} a céu aberto`)}
      {cotaH(-6.1, P.RAMPA.y0, P.RAMPA.y1, `rampa ${metros(P.RAMPA.y1 - P.RAMPA.y0)}`)}
      {[0, P.Z_SUBSOLO, Z_MEZANINO, 10, 11.8].map((z) => (
        <g key={z}>
          {L([Y0 + 0.5, z], [Y0 + 2.6, z], 0.03, NOTA)}
          {/* linha de chamada até o prédio: o nível lê na altura certa (antes parecia solto) */}
          {z > 0 && L([Y0 + 2.6, z], [P.FRENTE, z], 0.02, NOTA, "0.15 0.3")}
          {T(
            Y0 + 0.5,
            z + 0.4,
            `${z > 0 ? "+" : z < 0 ? "−" : "±"}${metros(Math.abs(z))}`,
            0.48,
            NOTA,
            700,
            "start",
          )}
        </g>
      ))}
      {T(P.FUNDOS, 12.8, "fundo ►", 0.45, NOTA, 600, "end")}
    </svg>
  );
}


/** Corte B: transversal (de divisa a divisa), no meio da faixa do cardio, olhando para o fundo. */
function CorteB({ P }: { P: Planta }) {
  const LAJE = P.LAJE_TERREO;
  const yc = (P.Y_BORDA_FUNDO + P.CORREDOR_MEZ.y) / 2;
  const Z1 = 13.5,
    Z0 = -6.5;
  const Z = (z: number) => Z1 - z;
  const L = (a: [number, number], b: [number, number], w = 0.06, cor = TINTA, dash?: string) => (
    <line x1={a[0]} y1={Z(a[1])} x2={b[0]} y2={Z(b[1])} stroke={cor} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />
  );
  const poli = (p: [number, number][], fill: string, w = 0.05) => (
    <polygon points={p.map(([x, z]) => `${x},${Z(z)}`).join(" ")} fill={fill} stroke={TINTA} strokeWidth={w} />
  );
  const T = (x: number, z: number, t: string, s = 0.55, cor = TINTA, peso = 500, ancora: "start" | "middle" | "end" = "middle") => (
    <text x={x} y={Z(z)} fontSize={s * ESC_TEXTO} fill={cor} fontWeight={peso} textAnchor={ancora} dominantBaseline="middle"
      stroke={PAPEL} strokeWidth={s * 0.35} strokeLinejoin="round" paintOrder="stroke">
      {t}
    </text>
  );
  const cotaV = (x: number, za: number, zb: number, t: string) => (
    <g>
      {L([x, za], [x, zb], 0.03, COTA)}
      {L([x - 0.25, za], [x + 0.25, za], 0.05, COTA)}
      {L([x - 0.25, zb], [x + 0.25, zb], 0.05, COTA)}
      {T(x + 0.4, (za + zb) / 2, t, 0.5, COTA, 700, "start")}
    </g>
  );
  const chao: [number, number][] = [];
  for (let x = -4; x <= 36; x += 2) chao.push([x, terreno(x, yc)]);
  const pilaresSub = P.COLUNAS_PILAR;
  return (
    <g>
      <defs>
        <Hachura id="h-terra-b" passo={0.5} cor="#a39a8a" />
        <Hachura id="h-conc-b" passo={0.25} />
      </defs>
      {T(-3.5, Z1 - 0.2 + 0, "B · CORTE TRANSVERSAL, PELO CARDIO (OLHANDO O FUNDO)", 0.55, TINTA, 800, "start")}
      {poli([...chao, [36, Z0], [-4, Z0]], "url(#h-terra-b)", 0.02)}
      <polyline points={chao.map(([x, z]) => `${x},${Z(z)}`).join(" ")} fill="none" stroke={NOTA} strokeWidth={0.06} strokeDasharray="0.5 0.3" />
      {T(-3.5, terreno(-3.5, yc) + 0.6, "chão natural", 0.42, NOTA, 600, "start")}
      {/* o subsolo escavado e o prédio */}
      {poli([[0, P.Z_SUBSOLO], [30, P.Z_SUBSOLO], [30, 11.8], [0, 11.8]], PAPEL, 0)}
      {poli([[-0.2, P.Z_SUBSOLO - 0.25], [30.2, P.Z_SUBSOLO - 0.25], [30.2, P.Z_SUBSOLO], [-0.2, P.Z_SUBSOLO]], "url(#h-conc-b)", 0.03)}
      {poli([[0, -LAJE], [30, -LAJE], [30, 0], [0, 0]], "url(#h-conc-b)", 0.05)}
      {poli([[0, Z_MEZANINO - 0.3], [30, Z_MEZANINO - 0.3], [30, Z_MEZANINO], [0, Z_MEZANINO]], "url(#h-conc-b)", 0.05)}
      {poli([[0, 10], [30, 10], [30, 10.4], [0, 10.4]], "url(#h-conc-b)", 0.05)}
      {poli([[-0.2, P.Z_SUBSOLO], [0, P.Z_SUBSOLO], [0, 11.8], [-0.2, 11.8]], TINTA, 0.02)}
      {poli([[30, P.Z_SUBSOLO], [30.2, P.Z_SUBSOLO], [30.2, 11.8], [30, 11.8]], TINTA, 0.02)}
      {/* pilares do subsolo, além do corte */}
      {pilaresSub.map((x) => (
        <rect key={x} x={x} y={Z(-LAJE)} width={0.3} height={-LAJE - P.Z_SUBSOLO} fill="#cfc9bd" stroke={TINTA} strokeWidth={0.02} />
      ))}
      {/* pilares do mezanino (linha da borda), além do corte */}
      {P.PILARES_MEZ.filter(([x, y]) => x < P.RAMPA.x0 && Math.abs(y - P.Y_BORDA_FUNDO - 0.2) < 0.01).map(([x]) => (
        <rect key={x} x={x - 0.15} y={Z(Z_MEZANINO - 0.3)} width={0.3} height={Z_MEZANINO - 0.3} fill="#cfc9bd" stroke={TINTA} strokeWidth={0.02} />
      ))}
      {/* guarda-corpo do braço (x 25) */}
      {L([P.RAMPA.x0, Z_MEZANINO], [P.RAMPA.x0, Z_MEZANINO + 1.1], 0.05, "#5d8fb0")}
      {T(12.5, -1.75, "SUBSOLO · vagas", 0.55, TINTA, 700)}
      {T(27.5, -1.75, "pista", 0.45, NOTA, 600)}
      {T(12.5, 2.35, "ACADEMIA · sob o mezanino", 0.55, TINTA, 700)}
      {T(12.5, 7.5, "CARDIO · mezanino +5,00", 0.55, TINTA, 700)}
      {T(15, 11.1, "cobertura · platibanda", 0.42, NOTA, 600)}
      {cotaV(31, P.Z_SUBSOLO, 0, metros(-P.Z_SUBSOLO))}
      {cotaV(31, 0, Z_MEZANINO - 0.3, metros(Z_MEZANINO - 0.3))}
      {cotaV(31, Z_MEZANINO, 10, metros(10 - Z_MEZANINO))}
      {cotaV(31, 10, 11.8, "1,80")}
      {L([0, -5.4], [30, -5.4], 0.03, COTA)}
      {L([0, -5.65], [0, -5.15], 0.05, COTA)}
      {L([30, -5.65], [30, -5.15], 0.05, COTA)}
      {T(15, -4.95, "30,00 · divisa a divisa", 0.5, COTA, 700)}
    </g>
  );
}


/* ---------- 7. fachada (vista da rua) ---------- */

function Fachada({ P }: { P: Planta }) {
  const XD = P.RAMPA.x0;
  const Z1 = 13.5;
  const Z = (z: number) => Z1 - z;
  const R = (x0: number, x1: number, z0: number, z1: number, fill: string, w = 0.03, stroke = TINTA) => (
    <rect x={x0} y={Z(z1)} width={x1 - x0} height={z1 - z0} fill={fill} stroke={stroke} strokeWidth={w} />
  );
  const L = (a: [number, number], b: [number, number], w = 0.04, cor = TINTA, dash?: string) => (
    <line x1={a[0]} y1={Z(a[1])} x2={b[0]} y2={Z(b[1])} stroke={cor} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />
  );
  const T = (x: number, z: number, t: string, s = 0.5, cor = TINTA, peso = 600, ancora: "start" | "middle" | "end" = "middle", halo = true) => (
    <text x={x} y={Z(z)} fontSize={s * ESC_TEXTO} fill={cor} fontWeight={peso} textAnchor={ancora} dominantBaseline="middle"
      {...(halo ? { stroke: PAPEL, strokeWidth: s * 0.35, strokeLinejoin: "round" as const, paintOrder: "stroke" } : {})}>
      {t}
    </text>
  );
  const cotaV = (x: number, za: number, zb: number, t: string, lado = 1) => (
    <g>
      {L([x, za], [x, zb], 0.03, COTA)}
      {L([x - 0.25, za], [x + 0.25, za], 0.05, COTA)}
      {L([x - 0.25, zb], [x + 0.25, zb], 0.05, COTA)}
      {T(x + 0.35 * lado, (za + zb) / 2, t, 0.45, COTA, 700, lado > 0 ? "start" : "end")}
    </g>
  );
  const cotaH = (z: number, xa: number, xb: number, t: string) => (
    <g>
      {L([xa, z], [xb, z], 0.03, COTA)}
      {L([xa, z - 0.25], [xa, z + 0.25], 0.05, COTA)}
      {L([xb, z - 0.25], [xb, z + 0.25], 0.05, COTA)}
      {T((xa + xb) / 2, z - 0.5, t, 0.45, COTA, 700)}
    </g>
  );
  const PONTA = 0.4;
  const nMont = Math.max(1, Math.round((XD - 2 * PONTA) / 1.6));
  const VIDRO = "#c9dbe6";
  return (
    // a mesma escala do corte (1:200): 62 m de largura, o desenho no meio da altura
    <svg viewBox="-17 -12 62 42" className="croqui-svg">
      {T(-16, Z1 + 1.2, "FACHADA · VISTA DA RUA", 0.55, TINTA, 800, "start", false)}
      {/* calçada e meio-fio */}
      {R(-17, 45, -0.6, 0, "#e4e0d7", 0.02)}
      {L([-17, 0], [45, 0], 0.08)}
      {/* o dente da rampa, recuado (atrás do vão da entrada) */}
      {R(XD, 30, 0, 11.8, "#5a6067", 0.03)}
      {T((XD + 30) / 2, 8.6, "dente da rampa", 0.32, "#f4f4f1", 600, "middle", false)}
      {T((XD + 30) / 2, 8.0, `${metros(P.Y_DENTE - P.FRENTE)} m atrás`, 0.28, "#d9dcdf", 500, "middle", false)}
      {/* fachada de vidro: montantes a cada ~1,60 e travessas em 2,50 · 5,00 · 7,50 */}
      {R(PONTA, XD - PONTA, 0.05, 9.8, VIDRO, 0.03)}
      {Array.from({ length: nMont + 1 }, (_, i) => {
        const x = PONTA + ((XD - 2 * PONTA) * i) / nMont;
        return <g key={i}>{L([x, 0.05], [x, 9.8], 0.08, "#14171a")}</g>;
      })}
      {[2.5, Z_MEZANINO, 7.5].map((z) => (
        <g key={z}>{L([PONTA, z], [XD - PONTA, z], 0.08, "#14171a")}</g>
      ))}
      {R(0, PONTA, 0, 11.8, TINTA, 0.02)}
      {R(XD - PONTA, XD, 0, 11.8, TINTA, 0.02)}
      {R(0, XD, 9.8, 11.8, TINTA, 0.02)}
      {/* a porta (1,50) */}
      {R(P.PORTA.x, P.PORTA.x + P.PORTA.w, 0.02, 2.6, "#e9eef1", 0.06)}
      {T(P.PORTA.x + P.PORTA.w / 2, 3.1, "entrada", 0.42, TINTA, 700)}
      {T(XD / 2, 10.8, "ACADEMIA", 0.7, "#f4f4f1", 800, "middle", false)}
      {/* totem e portal (simulação 5 m à frente) */}
      {/* o totem fica perpendicular à rua, na quina esquerda: de frente só se vê a espessura dele;
          a face vai rebatida ao lado, à esquerda */}
      {P.TOTEM &&
        (() => {
          const TT = P.TOTEM;
          const larg = TT.y1 - TT.y0,
            x0 = -10.5,
            x1 = x0 + larg,
            hA = 0.27 * (TT.alt - 0.6);
          return (
            <g>
              {R(TT.x0, TT.x1, 0, TT.alt, "#3a3f45", 0.03, "#f4f4f1")}
              {R(x0, x1, 0, TT.alt, TINTA, 0.02)}
              {R(x0 + 0.05, x1 - 0.05, TT.alt - 0.1 - hA, TT.alt - 0.1, "#15181b", 0.01)}
              {R(x0 + 0.05, x1 - 0.05, TT.alt - 0.1 - hA - 0.06, TT.alt - 0.1 - hA, "#1f8a4c", 0)}
              {T((x0 + x1) / 2, TT.alt - 0.1 - hA * 0.55, "ACADEMIA", 0.22, "#f4f4f1", 800, "middle", false)}
              {R(x0 + 0.05, x1 - 0.05, 0.5, TT.alt - 0.16 - hA, "#fbfbf8", 0.01)}
              {R((x0 + x1) / 2 - 0.45, (x0 + x1) / 2 + 0.45, 3.9, 4.8, "#1f4e8c", 0)}
              {T((x0 + x1) / 2, 4.35, "P", 0.55, "#ffffff", 800, "middle", false)}
              <text
                x={(x0 + x1) / 2}
                y={Z(2.2)}
                fontSize={0.24 * ESC_TEXTO}
                fontWeight={800}
                fill={TINTA}
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(-90 ${(x0 + x1) / 2} ${Z(2.2)})`}
              >
                ESTACIONAMENTO
              </text>
              {T((x0 + x1) / 2, 0.75, "subsolo", 0.2, "#4a5157", 700, "middle", false)}
              {cotaV(x0 - 0.5, 0, TT.alt, metros(TT.alt), -1)}
              {T((x0 + x1) / 2, -1.6, "totem · face lateral", 0.38, NOTA, 700)}
              {T((x0 + x1) / 2, -2.3, "(rebatida; na quina esquerda)", 0.32, NOTA, 500)}
              {T(TT.x1 + 0.2, TT.alt + 0.5, "totem", 0.34, NOTA, 700, "start")}
            </g>
          );
        })()}
      {P.PORTAL && (() => {
        const PT = P.PORTAL;
        return (
        <g>
          {R(PT.x1 - 0.4, PT.x1, 0, PT.alt, TINTA, 0.02)}
          {R(PT.x0 + 0.4, PT.x1, PT.alt - 0.3, PT.alt - 0.1, TINTA, 0.02)}
          {[PT.x0 + 0.8, PT.x1 - 0.8].map((x) => (
            <g key={x}>{L([x, PT.livre], [x, PT.alt - 0.3], 0.04)}</g>
          ))}
          {R(PT.x0 + 0.6, PT.x1 - 0.5, 4.15, 4.95, "#15181b", 0.02)}
          {T((PT.x0 + PT.x1) / 2 + 0.05, 4.66, "↑ ACADEMIA", 0.28, "#f4f4f1", 800, "middle", false)}
          {T((PT.x0 + PT.x1) / 2 + 0.05, 4.35, "estacionamento", 0.18, "#c9ccd0", 600, "middle", false)}
          {R(PT.x0 + 0.6, PT.x1 - 0.5, PT.livre, 4.05, "#e4c948", 0.02)}
          {T((PT.x0 + PT.x1) / 2 + 0.05, (PT.livre + 4.05) / 2, "ALTURA MÁX. 2,50 m", 0.22, TINTA, 800, "middle", false)}
          {cotaV(PT.x1 + 0.6, 0, PT.alt, `portal ${metros(PT.alt)}`)}
          {cotaV(PT.x0 - 0.4, 0, PT.livre, `livre ${metros(PT.livre)}`, -1)}
        </g>
        );
      })()}
      {/* cotas do prédio */}
      {cotaV(-1.2, 0, 10, "10,00", -1)}
      {cotaV(-1.2, 10, 11.8, "1,80", -1)}
      {cotaV(-4.2, 0, 11.8, "11,80", -1)}
      {cotaH(-1.3, 0, XD, `${metros(XD)} de fachada`)}
      {cotaH(-1.3, XD, 30, `acesso ${metros(30 - XD)}`)}
      {T(15, 12.6, P.TOTEM ? "" : "totem e portal: pendentes", 0.4, NOTA, 600)}
    </svg>
  );
}

/* ---------- a página ---------- */

/** O carimbo: o projeto, o ±0,00 e a versão do estacionamento (antes o selo não dizia qual era). */
const carimbo = (versao: string) => (
  <>
    <div>
      <b>MERCÊS</b> · Rua N. Sra. das Mercês, 839/847 · Saúde, SP
    </div>
    <div>±0,00 = piso da academia (≈ {metros(COTA_ZERO)} m no GeoSampa)</div>
    <div>Versão: {versao}</div>
  </>
);
/** Notas curtas para o quadro do mezanino (a da escada cortava o fim do quadro). */
const NOTAS_MEZANINO: Record<string, string> = {
  Cardio: "aberto, olhando o vão · a escada chega nele",
  DML: "no braço · drywall resistente à umidade",
  Escritório: "no braço · drywall",
  Copa: "no braço · drywall resistente à umidade",
  Corredor: "de divisa a divisa, na frente das salas do fundo",
  Passagem: "no braço, junto do guarda-corpo",
  "Vão livre": "10 m de altura, atrás da fachada",
  Escada: "em U, no meio da fachada, encostada na borda · 28 espelhos · ⚠️ largura mínima com os Bombeiros (IT 11)",
};
/** Quantas folhas o croqui tem. */
const N_FOLHAS = 7;
/*
 * Notas curtas para o quadro do subsolo: as do 3D (medidas()) não cabiam na coluna da folha e o fim
 * do quadro era cortado (Gustavo, 18/10: «palavras colando uma nas outras», «algumas não estão
 * centralizadas»). O número vem da planta; só o texto encurta.
 */
function notasSubsolo(P: Planta): Record<string, string> {
  return {
    Vagas: `${P.contarVagas().rua} na frente + ${P.contarVagas().subsolo} no subsolo${P.contarVagas().travadas ? ` + ${P.contarVagas().travadas} travadas` : ""}`,
    Subsolo: "não computável e fora da TO (ZM, arts. 62 e 63)",
    Contenção: "cortina de estacas ao longo da testada · ⚠️ sondagem",
    Vaga: "a medida da Vila Prudente; as da frente têm 5,00",
    Corredores: "três, mão dupla, paralelos à rua · pista de 5,00 na divisa direita",
    Rampa: `${P.RECUO_SUBSOLO ? `${metros(30 - P.RAMPA.x0 - 0.2)} livres` : "5,00"}, mão dupla · a céu aberto até y ${metros(P.Y_DENTE)}`,
    Sinalização: "setas no piso · placa no hall",
    Afloramento: "parede do fundo acima do chão · art. 68: recuo só acima de 6 m",
    Escada: `em U, aberta, ao lado do elevador · ${P.ESCADA.espelhos} espelhos · ⚠️ rota de fuga com os Bombeiros`,
    Elevador: "do subsolo ao térreo, abre na recepção",
    "Hall do subsolo": `na frente do elevador e da escada · sai no corredor ${P.CORREDOR_HALL}`,
  };
}

export function MercesCroqui() {
  // só a versão «Padrão» ficou (25/10): sem seletor, e um link antigo com ?v= abre ela
  const versao = VERSAO_PADRAO;
  // a escada do mezanino fechou na U (Gustavo, 18/10)
  const escada: EscadaMezanino = "u";
  const P = montar(versao, escada);
  const n = P.contarVagas();
  const M = P.medidas() as Record<string, [string, [string, string, string][]]>;
  const nome = VERSOES.find((v) => v.k === versao)?.nome ?? versao;
  const tab = (k: string) =>
    M[k]?.[1].map(([a, b, c]) => [a, b, c] as [string, string, string]) ?? [];
  return (
    <EixoCroqui yTopo={Y_TOPO}>
      <div className="croqui">
        <style>{CSS_CROQUI}</style>
        <header className="croqui-barra">
          <Link to="/projetos/merces" className="croqui-btn">
            <ArrowLeft size={14} /> 3D
          </Link>
          <b>Mercês · croqui</b>
          <AcoesCroqui arquivo="Mercês - croqui.pdf" />
        </header>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={1}
          titulo="Implantação"
          sub={`o terreno, os recuos e o prédio · estacionamento ${nome.toLowerCase()}`}
          notas={
            <>
              {/* um quadro só: os números e os recuos com as mesmas colunas (eram dois, desalinhados) */}
              <Tabela
                linhas={[
                  ...P.numeros().map(([a, b]) => [a, b] as [string, string]),
                  ...tab("recuos"),
                ]}
                notas={false}
              />
            </>
          }
        >
          <Implantacao P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={2}
          titulo="Térreo · ±0,00"
          sub={
            P.A_FRENTE
              ? `a academia, a frente (vagas direto da rua, calçada${P.TOTEM ? ", totem e portal" : ""}) e a rampa`
              : "a academia, a frente (pátio, vagas, calçada) e a rampa"
          }
          notas={
            <>
              <Tabela linhas={tab("ct")} />
              <ul className="croqui-leg">
                <li>
                  <i className="l-tracejado" /> projeção do mezanino (em +5,00) · ■ pilares dele
                </li>
                <li>
                  <i className="l-hachura" /> rampa a céu aberto · tracejado: segue debaixo do
                  prédio
                </li>
                <li>I · vaga de idoso · faixa zebrada: travessia de pedestre até a porta</li>
                {P.TOTEM && <li>■ totem (quina esquerda) · portal no acesso (poste na divisa direita)</li>}
              </ul>
            </>
          }
        >
          <Terreo P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={3}
          titulo={`Subsolo · −${metros(-P.Z_SUBSOLO)}`}
          sub={`${n.subsolo} vagas${n.travadas ? ` + ${n.travadas} travadas` : ""} · ${m2(P.AREA_SUBSOLO)}`}
          notas={
            <>
              {/* o fluxo de carros fica no 3D: aqui não cabe com o núcleo e o hall */}
              <Tabela
                linhas={tab("est")
                  .filter(([a]) => !["Entrada e saída", "Fluxo no pico", "Capacidade", "Percursos"].includes(a))
                  .map(([a, b, c]) => [a, b, notasSubsolo(P)[a] ?? c] as [string, string, string])}
              />
              <ul className="croqui-leg">
                <li>■ pilares · I · vaga de idoso</li>
                <li>
                  <i className="l-tracejado" /> contorno da academia, em cima
                </li>
              </ul>
            </>
          }
        >
          <Subsolo P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={4}
          titulo={`Mezanino · +${metros(Z_MEZANINO)}`}
          sub={`em L, ${m2(P.AREA_MEZANINO)} · braço sobre o dente com copa, escritório e DML`}
          notas={
            <Tabela
              linhas={tab("cm")
                .filter(([a]) => !["Pilares", "Guarda-corpo", "PNE"].includes(a))
                .map(([a, b, c]) => [a, b, NOTAS_MEZANINO[a] ?? c] as [string, string, string])}
            />
          }
        >
          <Mezanino P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={5}
          titulo="Cobertura · +10,00"
          sub="telhado escondido pela platibanda (+11,80)"
          notas={<Tabela linhas={tab("alturas")} />}
        >
          <Cobertura P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          total={N_FOLHAS}
          n={6}
          titulo="Cortes"
          sub="A: pelo meio da rampa, da rua ao fundo · B: de divisa a divisa, pelo cardio"
          escala="1:200"
          notas={
            <>
              {/* os números do corte (antes repetia o quadro da cobertura) */}
              <Tabela
                linhas={[
                  ["Níveis", "−3,20 · ±0,00", "subsolo · térreo (piso da academia)"],
                  ["", "+5,00 · +10,00", "mezanino · cobertura"],
                  ["", "+11,80", "topo da platibanda"],
                  ["Rampa", `${metros(P.RAMPA.y1 - P.RAMPA.y0)} m · 20%`, `${metros(P.Y_DENTE - P.RAMPA.y0)} a céu aberto, o resto debaixo da academia`],
                  ["Entrada", `${metros(-P.LAJE_TERREO - (P.Y_DENTE - P.RAMPA.y0) * (P.Z_SUBSOLO / (P.RAMPA.y1 - P.RAMPA.y0)))} livres`, "debaixo da borda do dente (laje de 0,30)"],
                  ["Subsolo", `${metros(-P.LAJE_TERREO - P.Z_SUBSOLO)} livres`, "até o fundo da laje do térreo"],
                  ["Térreo", "4,70 · 5,00", "livre embaixo do mezanino · do mezanino à cobertura"],
                  ["Lajes", "0,30", "protendidas, sem vigas · ⚠️ a confirmar com o estrutural"],
                  ["Afloramento", `${metros(P.AFLORAMENTO)} m`, "a parede do fundo, acima do chão natural"],
                  ["Altura no fundo", `${metros(11.8 + P.AFLORAMENTO)} m`, "do chão natural ao topo da platibanda · gabarito 28 m"],
                ]}
              />
              <p className="croqui-obs">
                Terreno de {m2(AREA_TERRENO)}. O chão natural vem do relevo do GeoSampa — a conferir
                no levantamento planialtimétrico.
              </p>
            </>
          }
        >
          <Corte P={P} />
        </Folha>

        <Folha
          carimbo={carimbo(nome)}
          n={7}
          total={N_FOLHAS}
          titulo="Fachada"
          sub={P.TOTEM ? "vista da rua · fachada de vidro, totem e portal" : "vista da rua · fachada de vidro"}
          notas={
            <Tabela
              linhas={[
                ["Fachada", "vidro", `de divisa a divisa até o dente (${metros(P.RAMPA.x0)} m), montantes a cada ~1,60, 10 m de altura`],
                ["Altura", "11,80 m", "10,00 de pé-direito + 1,80 de platibanda"],
                ["Porta", metros(P.PORTA.w), "na faixa de pedestre que vem da rua"],
                ...tab("ct").filter(([a]) => a === "Totem" || a === "Portal"),
                ...(P.TOTEM ? [] : ([["Totem e portal", "", "pendentes"]] as [string, string, string][])),
              ]}
            />
          }
        >
          <Fachada P={P} />
        </Folha>
      </div>
    </EixoCroqui>
  );
}
