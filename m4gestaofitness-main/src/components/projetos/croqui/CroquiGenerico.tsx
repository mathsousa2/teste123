// Croqui genérico dos projetos (/projetos/croqui?p=<projeto>&v=<versão>&volta=<página do 3D>): a
// implantação e uma folha por pavimento, desenhadas da ficha que src/lib/projetos/croquis.ts monta
// para cada projeto. As cotas saem sozinhas dos contornos (lado a lado) e dos elementos (uma vaga
// de amostra); as tabelas são as mesmas da tela do 3D. Imprime em A3 deitado, uma folha por página.

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import {
  CSS_CROQUI,
  Cota,
  EixoCroqui,
  AcoesCroqui,
  Folha,
  Hachura,
  NOTA,
  Poli,
  Ret,
  TINTA,
  Tabela,
  Texto,
  m2,
} from "@/components/projetos/croqui/pecas";
import { croquiDe, type Croqui, type FolhaPlanta } from "@/lib/projetos/croquis";
import { area } from "@/lib/projetos/merces";
import { metros, type Elemento, type Pt } from "@/lib/projetos/vilaprudente";

const NOME_AMBIENTE: Record<string, string> = {
  recepcao: "RECEPÇÃO",
  farmacia: "FARMÁCIA",
  "farmacia-anexo": "FARMÁCIA (anexo)",
  petshop: "PET SHOP",
  nucleo: "ESCADA E ELEVADOR",
};

/** Área com sinal (positiva = anti-horário, com o y para o fundo). */
const areaComSinal = (p: Pt[]) =>
  p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) /
  2;
/** Centro de área do polígono (a média dos vértices cai na parede num contorno em L). */
const centro = (p: Pt[]): Pt => {
  const A = areaComSinal(p);
  let cx = 0,
    cy = 0;
  p.forEach(([x, y], i) => {
    const [x1, y1] = p[(i + 1) % p.length];
    const k = x * y1 - x1 * y;
    cx += (x + x1) * k;
    cy += (y + y1) * k;
  });
  return Math.abs(A) < 1e-9 ? p[0] : [cx / (6 * A), cy / (6 * A)];
};

/** Cota em cada lado do contorno (os menores que `min` ficam de fora), para fora ou para dentro. */
function CotasContorno({
  p,
  d = 1.3,
  fora = true,
  min = 1.5,
  s = 0.5,
}: {
  p: Pt[];
  d?: number;
  fora?: boolean;
  min?: number;
  s?: number;
}) {
  // a cota vai para a esquerda de a→b: num contorno anti-horário a esquerda é o lado de dentro
  const sinal = (areaComSinal(p) > 0 ? -1 : 1) * (fora ? 1 : -1);
  return (
    <g>
      {p.map((a, i) => {
        const b = p[(i + 1) % p.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < min) return null;
        return <Cota key={i} a={a} b={b} d={sinal * d} s={s} />;
      })}
    </g>
  );
}

type Limites = { x0: number; x1: number; y0: number; y1: number };

/** O que a planta mostra: limites do desenho, com a rua embaixo e a rua lateral, se houver. */
function limites(c: Croqui, comContexto: boolean) {
  const todos: Pt[] = [
    ...c.lote,
    // o contexto (vizinhos, córrego, o Carrefour) só enquadra a implantação; nas plantas, o lote
    ...(comContexto ? (c.contexto ?? []).flatMap((x) => x.pts) : []),
    ...c.implantacao.predio,
    ...c.folhas.flatMap((f) => [...(f.predio ?? []), ...(f.projecao ?? [])]),
  ];
  let x0 = Math.min(...todos.map((p) => p[0])) - 5;
  let x1 = Math.max(...todos.map((p) => p[0])) + 5;
  const y0 = (c.rua ? -7 : Math.min(...todos.map((p) => p[1])) - 4) - 1;
  const y1 = Math.max(...todos.map((p) => p[1])) + 4;
  if (c.ruaLateral?.lado === "esquerda") x0 -= 7;
  if (c.ruaLateral?.lado === "direita") x1 += 7;
  return { x0, x1, y0, y1 };
}

function Rua({ c, L }: { c: Croqui; L: Limites }) {
  const xs = c.lote.map((p) => p[0]);
  const ys = c.lote.map((p) => p[1]);
  return (
    <g>
      {c.rua && (
        <>
          <Ret x={L.x0} y={-7} w={L.x1 - L.x0} h={7} fill="#e4e0d7" stroke="none" />
          <Texto
            x={(Math.min(...xs) + Math.max(...xs)) / 2}
            y={-4.5}
            t={c.rua}
            s={0.7}
            peso={700}
            cor="#6b6b6b"
          />
        </>
      )}
      {c.ruaLateral && (
        <>
          <Ret
            x={c.ruaLateral.lado === "esquerda" ? Math.min(...xs) - 7 : Math.max(...xs)}
            y={-7}
            w={7}
            h={Math.max(...ys) + 7}
            fill="#e4e0d7"
            stroke="none"
          />
          <Texto
            x={c.ruaLateral.lado === "esquerda" ? Math.min(...xs) - 4.5 : Math.max(...xs) + 4.5}
            y={Math.max(...ys) / 2}
            t={c.ruaLateral.nome}
            s={0.7}
            peso={700}
            cor="#6b6b6b"
            ang={-90}
          />
        </>
      )}
    </g>
  );
}

function Lote({ c }: { c: Croqui }) {
  return <Poli p={c.lote} stroke={TINTA} w={0.05} dash="0.9 0.25 0.15 0.25" />;
}

function Contexto({ c }: { c: Croqui }) {
  return (
    <g>
      {(c.contexto ?? []).map((k, i) => {
        const [x, y] = centro(k.pts);
        return (
          <g key={i}>
            <Poli p={k.pts} fill="#e9e5dc" stroke="#9a9488" w={0.04} dash="0.4 0.25" />
            <Texto x={x} y={y} t={k.nome} s={0.55} cor="#7a7468" />
          </g>
        );
      })}
    </g>
  );
}

function Elementos({ els }: { els: Elemento[] }) {
  const circ = els.filter((e) => e.type === "corredor" || e.type === "acesso");
  return (
    <g>
      {circ.map((e, i) => (
        <Ret key={`c${i}`} x={e.x} y={e.y} w={e.w} h={e.h} fill="#ebe7de" stroke="none" />
      ))}
      {els
        .filter((e) => e.type === "pedestre")
        .map((e, i) => (
          <Ret key={`p${i}`} x={e.x} y={e.y} w={e.w} h={e.h} fill="#ddd5c4" stroke="none" />
        ))}
      {els
        .filter((e) => e.type === "vaga" || e.type === "moto")
        .map((e, i) => (
          <g key={`v${i}`}>
            <Ret x={e.x} y={e.y} w={e.w} h={e.h} fill="#fffdf8" sw={0.035} />
            {e.kind !== "comum" && e.kind !== "" && (
              <Texto
                x={e.x + e.w / 2}
                y={e.y + e.h / 2}
                t={
                  e.kind.startsWith("idoso")
                    ? "I"
                    : e.kind === "presa"
                      ? "P"
                      : e.kind.includes("farmacia")
                        ? "F"
                        : e.kind.includes("petshop")
                          ? "PS"
                          : ""
                }
                s={0.6}
                peso={800}
                cor={NOTA}
              />
            )}
            {e.type === "moto" && (
              <Texto x={e.x + e.w / 2} y={e.y + e.h / 2} t="m" s={0.45} cor={NOTA} />
            )}
          </g>
        ))}
      {circ
        .filter((e) => Math.max(e.w, e.h) > 8)
        .map((e, i) => (
          <Texto
            key={`t${i}`}
            x={e.x + e.w / 2}
            y={e.y + e.h / 2}
            t={`${e.type === "acesso" ? "acesso" : "corredor"} ${metros(Math.min(e.w, e.h))}`}
            s={0.45}
            cor={NOTA}
            ang={e.h > e.w ? -90 : 0}
          />
        ))}
      {els
        .filter((e) => e.type === "ambiente")
        .map((e, i) => (
          <g key={`a${i}`}>
            <Ret x={e.x} y={e.y} w={e.w} h={e.h} fill="#f1e9da" sw={0.12} />
            <Texto
              x={e.x + e.w / 2}
              y={e.y + e.h / 2 + 0.6}
              t={NOME_AMBIENTE[e.kind] ?? e.kind.toUpperCase()}
              s={0.6}
              peso={800}
            />
            <Texto
              x={e.x + e.w / 2}
              y={e.y + e.h / 2 - 0.5}
              t={`${metros(e.w)} × ${metros(e.h)} · ${m2(e.w * e.h)}`}
              s={0.42}
            />
          </g>
        ))}
      {els
        .filter((e) => e.type === "pilar")
        .map((e, i) => (
          <Ret key={`k${i}`} x={e.x} y={e.y} w={e.w} h={e.h} fill={TINTA} stroke="none" />
        ))}
    </g>
  );
}

function Implantacao({ c, L, id }: { c: Croqui; L: Limites; id: string }) {
  const P = c.implantacao.predio;
  const [cx, cy] = centro(P);
  const yMin = Math.min(...P.map((p) => p[1]));
  const xFrente = P.filter((p) => Math.abs(p[1] - yMin) < 1e-6).map((p) => p[0]);
  return (
    <g>
      <defs>
        <Hachura id={id} passo={0.7} />
      </defs>
      <Rua c={c} L={L} />
      <Contexto c={c} />
      <Lote c={c} />
      <CotasContorno p={c.lote} d={1.4} />
      {c.implantacao.recuos && (
        <Poli p={c.implantacao.recuos} stroke={NOTA} w={0.05} dash="0.5 0.3" />
      )}
      <Poli p={P} fill={`url(#${id})`} w={0.16} />
      <CotasContorno p={P} d={1.0} fora={false} s={0.45} />
      <Texto x={cx} y={cy + 0.6} t="PRÉDIO" s={1.0} peso={800} />
      <Texto x={cx} y={cy - 0.8} t={`projeção ${m2(area(P))}`} s={0.55} />
      {c.rua && yMin > 0.5 && xFrente.length > 0 && (
        <Cota
          a={[Math.min(...xFrente) + 1, 0]}
          b={[Math.min(...xFrente) + 1, yMin]}
          d={0}
          t={`recuo ${metros(yMin)}`}
          s={0.45}
        />
      )}
      {(c.implantacao.cotas ?? []).map((k, i) => (
        <Cota key={`x${i}`} a={k.a} b={k.b} d={k.d ?? 0} t={k.t} s={k.s} />
      ))}
    </g>
  );
}

function Planta({ c, f, L }: { c: Croqui; f: FolhaPlanta; L: Limites }) {
  const vagas = f.elementos.filter((e) => e.type === "vaga");
  const amostra = vagas.find((v) => v.h > v.w) ?? vagas[0];
  return (
    <g>
      <Rua c={c} L={L} />
      <Lote c={c} />
      <Elementos els={f.elementos} />
      {(f.ambientes ?? []).map((a, i) => {
        const [x, y] = centro(a.pts);
        return (
          <g key={i}>
            <Poli p={a.pts} fill="#f1e9da" w={0.12} />
            <Texto x={x} y={y + 0.6} t={a.nome} s={0.6} peso={800} />
            <Texto x={x} y={y - 0.5} t={m2(area(a.pts))} s={0.45} />
          </g>
        );
      })}
      {f.projecao && <Poli p={f.projecao} stroke={NOTA} w={0.05} dash="0.5 0.3" />}
      {f.predio && (
        <>
          <Poli p={f.predio} w={0.22} />
          <CotasContorno p={f.predio} d={1.3} />
          <Texto
            x={centro(f.predio)[0]}
            y={centro(f.predio)[1]}
            t={m2(area(f.predio))}
            s={0.9}
            peso={800}
          />
        </>
      )}
      {f.projecao && !f.predio && <CotasContorno p={f.projecao} d={0.9} fora={false} s={0.42} />}
      {(f.cotas ?? []).map((k, i) => (
        <Cota key={`x${i}`} a={k.a} b={k.b} d={k.d ?? 0} t={k.t} s={k.s} />
      ))}
      {amostra && !f.cotas && (
        <>
          <Cota
            a={[amostra.x, amostra.y]}
            b={[amostra.x + amostra.w, amostra.y]}
            d={-0.15}
            s={0.38}
          />
          <Cota
            a={[amostra.x, amostra.y + amostra.h]}
            b={[amostra.x, amostra.y]}
            d={0.15}
            s={0.38}
          />
        </>
      )}
    </g>
  );
}

const voltaSegura = (v: string | null) =>
  v && /^\/projetos\/[a-z0-9-]+$/.test(v) ? v : "/projetos";

export function CroquiGenerico() {
  const q = new URLSearchParams(window.location.search);
  const c = croquiDe(q.get("p"), q.get("v"));
  const volta = voltaSegura(q.get("volta"));
  if (!c) {
    return (
      <div className="croqui">
        <style>{CSS_CROQUI}</style>
        <p style={{ padding: 24 }}>Projeto ou versão não encontrado.</p>
      </div>
    );
  }
  const LI = limites(c, true);
  const L = limites(c, false);
  const vb = (l: Limites) => `${l.x0} 0 ${l.x1 - l.x0} ${l.y1 - l.y0}`;
  const carimbo: ReactNode = (
    <div>
      <b>{c.endereco}</b>
    </div>
  );
  const legenda = (
    <ul className="croqui-leg">
      <li>
        <i className="l-tracejado" /> projeção dos andares, em cima
      </li>
      <li>■ pilares · I idoso · P presa · F farmácia · m moto</li>
    </ul>
  );
  return (
    <EixoCroqui yTopo={L.y1}>
      <div className="croqui">
        <style>{CSS_CROQUI}</style>
        <header className="croqui-barra">
          <a href={volta} className="croqui-btn">
            <ArrowLeft size={14} /> 3D
          </a>
          <b>{c.titulo} · croqui</b>
          <AcoesCroqui arquivo={`${c.titulo} - croqui.pdf`} />
        </header>
        <Folha
          n={1}
          titulo="Implantação"
          sub={c.implantacao.sub}
          carimbo={carimbo}
          notas={c.implantacao.tabelas.map((t, i) => (
            <Tabela key={i} linhas={t} notas={i === 0} />
          ))}
        >
          <EixoCroqui yTopo={LI.y1}>
            <svg viewBox={vb(LI)} className="croqui-svg">
              <Implantacao c={c} L={LI} id="h-impl" />
            </svg>
          </EixoCroqui>
        </Folha>
        {c.folhas.map((f, i) => (
          <Folha
            key={i}
            n={i + 2}
            titulo={f.titulo}
            sub={f.sub}
            carimbo={carimbo}
            notas={
              <>
                {f.tabelas.map((t, j) => (
                  <Tabela key={j} linhas={t} />
                ))}
                {f.elementos.length > 0 && legenda}
              </>
            }
          >
            <svg viewBox={vb(L)} className="croqui-svg">
              <Planta c={c} f={f} L={L} />
            </svg>
          </Folha>
        ))}
      </div>
    </EixoCroqui>
  );
}
