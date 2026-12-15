import type React from "react";

/**
 * O céu do módulo (design-m4, «O céu do módulo», Gustavo 14/12/2026):
 * - cada módulo tem céu PRÓPRIO — a constelação da IA dele e uma poeira de estrelas que não se repete
 *   em outro módulo (`semente` e `jeito` diferentes);
 * - DS-22 (14/12, noite): o céu é DISCRETO e parado — a poeira não cintila e é sempre bem menor que as
 *   estrelas da IA; só a constelação respira, num efeito praticamente imperceptível; nenhuma estrela perto
 *   de letras, ícones ou botões (zona livre). Nunca acende em verde;
 * - pouca estrela onde tem texto (lateral e atrás da saudação) e nenhuma nas faixas finas em volta do
 *   painel, onde ponto solto parece mancha ou defeito — por isso há dois céus: o da faixa de cima e o da
 *   lateral, cada um preso à sua área;
 * - parado para quem pede menos movimento e no celular (o CSS decide).
 */

export type ConstelacaoIA = {
  /** Estrelas no sistema do SVG oficial da IA (public/marca/ias/*.svg): cx, cy, r. */
  estrelas: readonly (readonly [number, number, number])[];
  /** Pares de índices ligados por linha fina. */
  linhas: readonly (readonly [number, number])[];
  /** viewBox do SVG oficial. */
  viewBox: string;
};

/** Libra — IA do Acordo (kit M4 2 › Acordo › Libra). */
export const LIBRA: ConstelacaoIA = {
  viewBox: "57.42 57.42 965.16 965.16",
  estrelas: [
    [263.26, 535.17, 24.4],
    [336.77, 431.93, 31.99],
    [794.97, 596.73, 31.99],
    [193.06, 616.04, 14.46],
    [339.36, 255.5, 59.13],
    [680.75, 278.61, 46.37],
  ],
  linhas: [[3, 0], [0, 1], [1, 4], [4, 5], [5, 2]],
};

/** Auriga — IA do Equipe (kit M4 2 › Equipe › Auriga): o hexágono. */
export const AURIGA: ConstelacaoIA = {
  viewBox: "34.94 34.94 1010.12 1010.12",
  estrelas: [
    [311.98, 354.33, 24.86],
    [585.91, 863.65, 24.86],
    [835.49, 344.19, 24.86],
    [833.46, 636.38, 24.86],
    [269.36, 712.98, 49.71],
    [593.01, 241.21, 49.71],
  ],
  linhas: [[5, 2], [2, 3], [3, 1], [1, 4], [4, 0], [0, 5]],
};

/** Sequência pseudoaleatória fixa (o céu não muda a cada render). */
function gerador(semente: number) {
  let s = semente;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

function ritmo(prox: () => number, min = 4, faixa = 7) {
  return {
    "--mm-t": `${(min + prox() * faixa).toFixed(1)}s`,
    "--mm-d": `${(-prox() * (min + faixa)).toFixed(1)}s`,
  } as React.CSSProperties;
}

type Ponto = { x: number; y: number; r: number; a: number; vivo: boolean };

/** Tamanho e brilho de uma camada de poeira (raio em px de tela, opacidade 0..1). */
export type CamadaPoeira = {
  quantos: number;
  r: [number, number];
  a: [number, number];
  /** Fração (0..1) que «respira» bem devagar, quase imperceptível. 0 = parada. */
  respira?: number;
};

/**
 * Poeira de estrelas numa área `largura × altura`.
 * `jeito`: «espalhada» (Acordo) ou «aglomerados» (Equipe — grupos, como pessoas juntas).
 * `densidade(x)`: 0..1 — quanto mais perto de 1, mais estrelas (mais cheio perto da IA, vazio à esquerda).
 */
function poeira(
  semente: number,
  largura: number,
  altura: number,
  camada: CamadaPoeira,
  jeito: "espalhada" | "aglomerados",
  densidade: (x: number, y: number) => number,
): Ponto[] {
  const { quantos } = camada;
  const prox = gerador(semente);
  const pontos: Ponto[] = [];
  const centros =
    jeito === "aglomerados"
      ? Array.from({ length: 7 }, () => ({ x: prox() * largura, y: prox() * altura }))
      : [];
  let tentativas = 0;
  while (pontos.length < quantos && tentativas < quantos * 40) {
    tentativas++;
    let x: number;
    let y: number;
    if (jeito === "aglomerados" && prox() < 0.7) {
      const c = centros[Math.floor(prox() * centros.length)]!;
      x = c.x + (prox() - 0.5) * 120;
      y = c.y + (prox() - 0.5) * 70;
    } else {
      x = prox() * largura;
      y = prox() * altura;
    }
    if (x < 4 || y < 4 || x > largura - 4 || y > altura - 4) continue;
    if (prox() > densidade(x, y)) continue;
    pontos.push({
      x,
      y,
      r: camada.r[0] + prox() * (camada.r[1] - camada.r[0]),
      a: camada.a[0] + prox() * (camada.a[1] - camada.a[0]),
      vivo: prox() < (camada.respira ?? 0),
    });
  }
  return pontos;
}

export function CeuPoeira({
  semente,
  jeito,
  largura,
  altura,
  camadas,
  densidade,
  className,
}: {
  semente: number;
  jeito: "espalhada" | "aglomerados";
  largura: number;
  altura: number;
  /** Uma ou mais camadas; a poeira é PARADA (DS-22: o céu é discreto). */
  camadas: CamadaPoeira[];
  /** 0..1 por ponto; 0 = proibido (zona livre em volta de letras, ícones e da borda do painel). */
  densidade: (x: number, y: number) => number;
  className?: string;
}) {
  const pontos = camadas.flatMap((c, i) => poeira(semente + i * 7919, largura, altura, c, jeito, densidade));
  const prox = gerador(semente + 17);
  return (
    <svg
      className={className}
      viewBox={`0 0 ${largura} ${altura}`}
      preserveAspectRatio="xMaxYMin slice"
      aria-hidden="true"
      focusable="false"
    >
      {pontos.map((p, i) => (
        <circle
          key={i}
          cx={p.x.toFixed(1)}
          cy={p.y.toFixed(1)}
          r={p.r.toFixed(2)}
          fillOpacity={p.a.toFixed(2)}
          className={p.vivo ? "mm-resp" : undefined}
          style={p.vivo ? ritmo(prox, 9, 7) : undefined}
        />
      ))}
    </svg>
  );
}

/** Centro das estrelas da IA na faixa de cima (sistema de 1440 × 134), pela posição de CONSTELACAO_TOPO. Serve para a zona livre ficar em volta de CADA estrela,
 * sem abrir um buraco em volta da constelação inteira. */
/** Caixa da constelação na faixa de cima — a MESMA do moldura.css (.mm-constelacao): 136 × 96 px, a 56 px da
 * direita e 20 px do topo. A constelação é desenhada pela caixa das PRÓPRIAS estrelas (não pelo viewBox do SVG
 * oficial), encaixada sem distorcer: assim a Auriga, que ocupa o SVG inteiro, não encosta no painel (14/12). */
export const CONSTELACAO_TOPO = { largura: 136, altura: 96, direita: 56, topo: 20 } as const;

/** O viewBox justo das estrelas (com o raio de cada uma). */
export function caixaDasEstrelas(ia: ConstelacaoIA) {
  const xs = ia.estrelas.flatMap(([cx, , r]) => [cx - Math.max(r, 18), cx + Math.max(r, 18)]);
  const ys = ia.estrelas.flatMap(([, cy, r]) => [cy - Math.max(r, 18), cy + Math.max(r, 18)]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function estrelasNoTopo(ia: ConstelacaoIA) {
  const { largura, altura, direita, topo } = CONSTELACAO_TOPO;
  const c = caixaDasEstrelas(ia);
  const k = Math.min(largura / c.w, altura / c.h);
  const ox = 1440 - direita - largura + (largura - c.w * k) / 2;
  const oy = topo + (altura - c.h * k) / 2;
  return ia.estrelas.map(([cx, cy, r]) => ({ x: ox + (cx - c.x) * k, y: oy + (cy - c.y) * k, r: Math.max(r, 18) * k }));
}

/** A constelação da IA, desenhada com as estrelas e linhas finas, cintilando estrela a estrela. */
export function ConstelacaoDaIA({
  ia,
  semente,
  className,
  justa,
}: {
  ia: ConstelacaoIA;
  semente: number;
  className?: string;
  /** true = encaixa pela caixa das estrelas (céu); false = viewBox oficial (botão redondo, com a margem do símbolo). */
  justa?: boolean;
}) {
  const prox = gerador(semente);
  const c = caixaDasEstrelas(ia);
  const vb = justa ? `${c.x} ${c.y} ${c.w} ${c.h}` : ia.viewBox;
  return (
    <svg className={className} viewBox={vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <g className="mm-const-linhas">
        {ia.linhas.map(([a, b]) => {
          const p = ia.estrelas[a]!;
          const q = ia.estrelas[b]!;
          return <line key={`${a}-${b}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />;
        })}
      </g>
      {ia.estrelas.map(([cx, cy, r], i) => (
        <circle key={i} cx={cx} cy={cy} r={Math.max(r, 18)} className="mm-cint mm-estrela" style={ritmo(prox, 3, 5)} />
      ))}
    </svg>
  );
}
