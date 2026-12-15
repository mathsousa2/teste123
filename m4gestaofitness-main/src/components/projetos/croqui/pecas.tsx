// Peças do croqui (Gustavo, 16/10: o botão «Croqui» da Mercês virou padrão de /projetos): o desenho
// em metros, num SVG em que a rua fica embaixo — o y da planta (para o fundo) sobe no papel. Cada
// folha diz onde fica o topo (EixoCroqui), e as peças convertem sozinhas. Usado pelo croqui da
// Mercês com subsolo e pelo croqui genérico dos outros projetos.

import { createContext, useContext, useState, type ReactNode } from "react";
import { FileDown, Printer, Share } from "lucide-react";
import { toast } from "sonner";
import { gerarPdfCroqui, podeCompartilhar, salvarPdf } from "@/components/projetos/croqui/pdf";
import { metros, type Pt } from "@/lib/projetos/vilaprudente";

export const TINTA = "#23262b";
export const COTA = "#1f5f8b";
export const PAPEL = "#f7f3ea";
export const NOTA = "#8a5a2b";
/** Os textos saem maiores que o tamanho em metros pedido em cada chamada (legíveis no A3). */
export const ESC_TEXTO = 1.35;
export const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";

/** O y (da planta) que fica no topo do papel. */
const Eixo = createContext(54.5);
export function EixoCroqui({ yTopo, children }: { yTopo: number; children: ReactNode }) {
  return <Eixo.Provider value={yTopo}>{children}</Eixo.Provider>;
}
/** y da planta → y do papel (a rua embaixo). */
export function usePy() {
  const yTopo = useContext(Eixo);
  return (y: number) => yTopo - y;
}
export function usePts() {
  const py = usePy();
  return (p: Pt[]) => p.map(([x, y]) => `${x},${py(y)}`).join(" ");
}

/* ---------- peças de desenho (em metros) ---------- */

export function Poli({
  p,
  fill = "none",
  stroke = TINTA,
  w = 0.06,
  dash,
}: {
  p: Pt[];
  fill?: string;
  stroke?: string;
  w?: number;
  dash?: string;
}) {
  const pts = usePts();
  return (
    <polygon
      points={pts(p)}
      fill={fill}
      stroke={stroke}
      strokeWidth={w}
      strokeDasharray={dash}
      strokeLinejoin="round"
    />
  );
}
export function Ret({
  x,
  y,
  w,
  h,
  fill = "none",
  stroke = TINTA,
  sw = 0.05,
  dash,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  sw?: number;
  dash?: string;
}) {
  const py = usePy();
  return (
    <rect
      x={x}
      y={py(y + h)}
      width={w}
      height={h}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeDasharray={dash}
    />
  );
}
export function Linha({
  a,
  b,
  w = 0.05,
  stroke = TINTA,
  dash,
}: {
  a: Pt;
  b: Pt;
  w?: number;
  stroke?: string;
  dash?: string;
}) {
  const py = usePy();
  return (
    <line
      x1={a[0]}
      y1={py(a[1])}
      x2={b[0]}
      y2={py(b[1])}
      stroke={stroke}
      strokeWidth={w}
      strokeDasharray={dash}
      strokeLinecap="round"
    />
  );
}
export function Texto({
  x,
  y,
  t,
  s = 0.62,
  cor = TINTA,
  peso = 500,
  ang = 0,
  ancora = "middle",
  halo = false,
}: {
  x: number;
  y: number;
  t: string;
  s?: number;
  cor?: string;
  peso?: number;
  ang?: number;
  ancora?: "start" | "middle" | "end";
  /** contorno da cor do papel atrás das letras: lê por cima de hachura e de linha (Mercês, 18/10) */
  halo?: boolean;
}) {
  const py = usePy();
  return (
    <text
      x={x}
      y={py(y)}
      fontSize={s * ESC_TEXTO}
      fill={cor}
      fontWeight={peso}
      textAnchor={ancora}
      dominantBaseline="middle"
      transform={ang ? `rotate(${ang} ${x} ${py(y)})` : undefined}
      style={{ fontFamily: "inherit" }}
      {...(halo ? { stroke: PAPEL, strokeWidth: s * 0.35, strokeLinejoin: "round" as const, paintOrder: "stroke" } : {})}
    >
      {t}
    </text>
  );
}
/** Cota entre a e b (na planta), afastada `d` para o lado esquerdo de a→b, com o texto no meio. */
export function Cota({
  a,
  b,
  d = 1.2,
  t,
  s = 0.55,
}: {
  a: Pt;
  b: Pt;
  d?: number;
  t?: string;
  s?: number;
}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 1e-6) return null;
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n: Pt = [-u[1], u[0]];
  const A: Pt = [a[0] + n[0] * d, a[1] + n[1] * d];
  const B: Pt = [b[0] + n[0] * d, b[1] + n[1] * d];
  const tick = (p: Pt) => (
    <Linha
      a={[p[0] - (u[0] - n[0]) * 0.25, p[1] - (u[1] - n[1]) * 0.25]}
      b={[p[0] + (u[0] - n[0]) * 0.25, p[1] + (u[1] - n[1]) * 0.25]}
      w={0.06}
      stroke={COTA}
    />
  );
  // no papel o y é invertido: o ângulo do texto acompanha a linha e nunca fica de cabeça para baixo
  let ang = (Math.atan2(-(B[1] - A[1]), B[0] - A[0]) * 180) / Math.PI;
  if (ang > 90) ang -= 180;
  if (ang <= -90) ang += 180;
  const m: Pt = [(A[0] + B[0]) / 2 + n[0] * 0.45, (A[1] + B[1]) / 2 + n[1] * 0.45];
  return (
    <g>
      <Linha
        a={[a[0] + n[0] * 0.2, a[1] + n[1] * 0.2]}
        b={[A[0] + n[0] * 0.25, A[1] + n[1] * 0.25]}
        w={0.025}
        stroke={COTA}
      />
      <Linha
        a={[b[0] + n[0] * 0.2, b[1] + n[1] * 0.2]}
        b={[B[0] + n[0] * 0.25, B[1] + n[1] * 0.25]}
        w={0.025}
        stroke={COTA}
      />
      <Linha a={A} b={B} w={0.03} stroke={COTA} />
      {tick(A)}
      {tick(B)}
      <Texto x={m[0]} y={m[1]} t={t ?? metros(L)} s={s} cor={COTA} peso={600} ang={ang} halo />
    </g>
  );
}
/** Seta de fluxo (de a para b) com a ponta em b. */
export function Seta({ a, b, cor = TINTA, w = 0.08 }: { a: Pt; b: Pt; cor?: string; w?: number }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n: Pt = [-u[1], u[0]];
  const p1: Pt = [b[0] - u[0] * 0.7 + n[0] * 0.35, b[1] - u[1] * 0.7 + n[1] * 0.35];
  const p2: Pt = [b[0] - u[0] * 0.7 - n[0] * 0.35, b[1] - u[1] * 0.7 - n[1] * 0.35];
  return (
    <g>
      <Linha a={a} b={b} w={w} stroke={cor} />
      <Poli p={[b, p1, p2]} fill={cor} stroke={cor} w={0.02} />
    </g>
  );
}
/** Nível (±0,00 etc.) num ponto da planta. */
export function Nivel({ x, y, z, s = 0.5 }: { x: number; y: number; z: number; s?: number }) {
  const t = `${z > 0.004 ? "+" : z < -0.004 ? "−" : "±"}${metros(Math.abs(z))}`;
  return (
    <g>
      <Poli
        p={[
          [x, y],
          [x - 0.3, y + 0.45],
          [x + 0.3, y + 0.45],
        ]}
        fill="none"
        stroke={NOTA}
        w={0.04}
      />
      <Texto x={x + 0.45} y={y + 0.3} t={t} s={s} cor={NOTA} peso={600} ancora="start" />
    </g>
  );
}
export function Hachura({
  id,
  cor = TINTA,
  passo = 0.5,
  ang = 45,
}: {
  id: string;
  cor?: string;
  passo?: number;
  ang?: number;
}) {
  return (
    <pattern
      id={id}
      patternUnits="userSpaceOnUse"
      width={passo}
      height={passo}
      patternTransform={`rotate(${ang})`}
    >
      <line x1={0} y1={0} x2={0} y2={passo} stroke={cor} strokeWidth={0.04} />
    </pattern>
  );
}

/* ---------- a folha ---------- */

export function Folha({
  n,
  titulo,
  sub,
  notas,
  children,
  carimbo,
  escala = "1:250",
  total,
}: {
  n: number;
  /** quantas folhas o croqui tem: o número sai «FOLHA n DE total» */
  total?: number;
  titulo: string;
  sub: string;
  notas: ReactNode;
  children: ReactNode;
  /** a primeira linha do carimbo: o nome do projeto e o endereço */
  carimbo: ReactNode;
  escala?: string;
}) {
  return (
    <section className="croqui-folha">
      <div className="croqui-desenho">{children}</div>
      <aside className="croqui-lado">
        <div>
          <div className="croqui-num">
            FOLHA {n}
            {total ? ` DE ${total}` : ""}
          </div>
          <h2>{titulo}</h2>
          <p className="croqui-sub">{sub}</p>
        </div>
        <div className="croqui-notas">{notas}</div>
        <div className="croqui-carimbo">
          {carimbo}
          <div>Croqui de estudo · medidas em metros · escala aprox. {escala}</div>
        </div>
      </aside>
    </section>
  );
}

/**
 * «Baixar PDF» (A3 deitado, montado na página) e «Imprimir», no fim da barra. No celular o PDF
 * pronto vira «Compartilhar PDF»: o toque abre direto o menu do sistema (Salvar em Arquivos,
 * WhatsApp). São dois toques porque o iPhone só abre esse menu logo depois de um toque — e montar
 * o PDF leva uns segundos.
 */
export function AcoesCroqui({ arquivo }: { arquivo: string }) {
  const [gerando, setGerando] = useState(false);
  const [pronto, setPronto] = useState<File | null>(null);
  const erro = (e: unknown) =>
    toast.error(`Não deu para gerar o PDF: ${e instanceof Error ? e.message : String(e)}`);
  const baixar = async () => {
    setGerando(true);
    try {
      const blob = await gerarPdfCroqui();
      const f = new File([blob], arquivo, { type: "application/pdf" });
      if (podeCompartilhar(f)) setPronto(f);
      else salvarPdf(blob, arquivo);
    } catch (e) {
      erro(e);
    } finally {
      setGerando(false);
    }
  };
  const compartilhar = async () => {
    if (!pronto) return;
    try {
      await navigator.share({ files: [pronto], title: arquivo.replace(/\.pdf$/, "") });
    } catch (e) {
      // fechar o menu é AbortError; qualquer outra recusa cai no download de sempre
      if (!(e instanceof DOMException && e.name === "AbortError")) salvarPdf(pronto, arquivo);
    }
  };
  return (
    <div className="croqui-acoes">
      {pronto ? (
        <button className="croqui-btn croqui-btn-on" onClick={compartilhar}>
          <Share size={14} /> Compartilhar PDF
        </button>
      ) : (
        <button className="croqui-btn" onClick={baixar} disabled={gerando}>
          <FileDown size={14} /> {gerando ? "Gerando…" : "Baixar PDF"}
        </button>
      )}
      <button className="croqui-btn" onClick={() => window.print()}>
        <Printer size={14} /> Imprimir
      </button>
    </div>
  );
}

export function Tabela({
  linhas,
  notas = true,
}: {
  linhas: [string, string, string?][];
  notas?: boolean;
}) {
  return (
    <table className="croqui-tab">
      <tbody>
        {linhas.map(([a, b, c], i) => (
          <tr key={i}>
            <td>{a}</td>
            {/* sem número e sem a coluna de notas, a nota vai no lugar do número — senão a linha
                ficava em branco («Divisa esquerda e fundos», «Linha tracejada»; Gustavo, 17/10) */}
            {!notas && !b && c ? <td className="c">{c}</td> : <td className="v">{b}</td>}
            {notas && c !== undefined && <td className="c">{c}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const CSS_CROQUI = `
.croqui { min-height: 100vh; background: #d9d4c9; color: ${TINTA}; padding: 56px 16px 32px; }
.croqui-barra { position: fixed; inset: 0 0 auto 0; z-index: 10; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 8px 16px; background: #1b1d21; color: #fff; font-size: 13px; }
.croqui-btn { display: inline-flex; align-items: center; gap: 6px; border: 1px solid rgba(255,255,255,.2); border-radius: 6px;
  padding: 5px 10px; color: rgba(255,255,255,.85); background: transparent; cursor: pointer; }
.croqui-btn:hover { color: #fff; border-color: rgba(255,255,255,.4); }
.croqui-acoes { margin-left: auto; display: flex; gap: 8px; }
.croqui-btn:disabled { opacity: .6; cursor: wait; }
/* destacado (o PDF pronto para compartilhar): mais forte que o :hover, que no iPhone fica grudado
   depois do toque e pintava o texto de branco no fundo branco (17/10) */
.croqui-btn.croqui-btn-on, .croqui-btn.croqui-btn-on:hover { background: #fff; color: #111; border-color: #fff; }
.croqui-versoes { display: inline-flex; border: 1px solid rgba(255,255,255,.2); border-radius: 6px; overflow: hidden; }
.croqui-versoes button { padding: 5px 10px; background: transparent; color: rgba(255,255,255,.7); cursor: pointer; }
.croqui-versoes button.on { background: #fff; color: #111; }
.croqui-folha { background: ${PAPEL}; max-width: 1400px; margin: 0 auto 24px; display: grid; grid-template-columns: minmax(0, 1fr) 340px;
  grid-template-rows: minmax(0, 1fr); gap: 16px; padding: 20px; box-shadow: 0 2px 12px rgba(0,0,0,.18); border: 1px solid #cfc7b6;
  aspect-ratio: 1.414; }
.croqui-desenho { min-width: 0; min-height: 0; position: relative; border: 1.5px solid ${TINTA}; }
.croqui-svg { position: absolute; inset: 8px; width: calc(100% - 16px); height: calc(100% - 16px); }
.croqui-lado { display: flex; flex-direction: column; gap: 12px; border: 1.5px solid ${TINTA}; padding: 12px; min-width: 0; overflow: hidden; }
.croqui-num { font-size: 11px; letter-spacing: .14em; color: ${NOTA}; font-weight: 700; }
.croqui-lado h2 { font-size: 22px; font-weight: 800; margin: 2px 0 0; line-height: 1.15; }
.croqui-sub { font-size: 12.5px; color: #555; margin: 4px 0 0; }
.croqui-notas { flex: 1; overflow: hidden; display: flex; flex-direction: column; gap: 10px; }
.croqui-tab { width: 100%; border-collapse: collapse; font-size: 10.5px; line-height: 1.3; }
.croqui-tab td { border-bottom: 1px solid #ddd5c4; padding: 3px 4px; vertical-align: top; }
.croqui-tab td.v { font-weight: 700; white-space: nowrap; }
.croqui-tab td.c { color: #666; }
.croqui-leg { list-style: none; padding: 0; margin: 0; font-size: 11px; display: grid; gap: 4px; }
.croqui-leg i { display: inline-block; width: 22px; height: 8px; margin-right: 6px; vertical-align: middle; }
.croqui-leg .l-tracejado { border-top: 1.5px dashed ${NOTA}; height: 0; }
.croqui-leg .l-hachura { background: repeating-linear-gradient(-45deg, #8a8a8a 0 1px, transparent 1px 4px); }
.croqui-obs { font-size: 11px; color: #555; margin: 0; }
.croqui-carimbo { border-top: 1.5px solid ${TINTA}; padding-top: 8px; font-size: 10.5px; line-height: 1.45; }
@media (max-width: 900px) {
  .croqui-folha { grid-template-columns: 1fr; aspect-ratio: auto; }
  .croqui-folha { grid-template-rows: auto auto; }
  .croqui-desenho { aspect-ratio: 0.7; }
}
@media print {
  @page { size: A3 landscape; margin: 8mm; }
  .croqui { background: #fff; padding: 0; }
  .croqui-barra { display: none; }
  /* medidas fixas na folha A3 (420 × 297, menos 8 mm de margem): sem elas a grade seguia a largura e
     a planta passava da página */
  .croqui-folha { display: flex; gap: 6mm; box-shadow: none; margin: 0; max-width: none; padding: 0;
    width: 404mm; height: 280mm; aspect-ratio: auto; overflow: hidden;
    break-after: page; page-break-after: always; border: none; background: #fff; }
  .croqui-folha:last-child { break-after: auto; page-break-after: auto; }
  .croqui-desenho { flex: 1 1 auto; height: 280mm; }
  .croqui-lado { flex: 0 0 95mm; height: 280mm; box-sizing: border-box; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;
