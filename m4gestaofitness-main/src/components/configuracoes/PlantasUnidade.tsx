import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MousePointer2, Spline, Square, Trash2 } from "lucide-react";
import { listarAreas } from "@/lib/m4/areasUnidade.functions";
import { escadaNoLugar, lugaresDoImovel, nomeDaArea, nomeDaEscada, nomeDoElevador, type AreasDaUnidade } from "@/lib/m4/areasUnidade";
import { lerPlantas, localizarPelaPlanta, salvarForma, tirarForma } from "@/lib/m4/plantas.functions";
import { caminhoDosPontos, centroDaForma, chaveZeloDoLugar, grudar, m2DaForma, pontasDasParedes, formaLigada, m2Liquido, pontoNaForma, sugerirArea, sugerirCirculacao, type Pt } from "@/lib/m4/plantas";

/**
 * Configurações › Unidades › <academia> › Plantas (Gustavo 11/12/2026): na planta 2D de cada andar, desenhar
 * formas (retângulo ou ligando pontos, que grudam nas pontas das paredes) e ligar cada uma a uma área já
 * cadastrada do imóvel. A planta-base é dado da unidade (0240: um andar ou mezanino de um imóvel); o Zelo lê
 * dela. Com as formas, a área de cada equipamento sai da posição dele no mapa («Localizar pela planta»). Tela mínima: a aparência se ajeita depois (ele, 11/12).
 */

type Ferramenta = "selecionar" | "retangulo" | "poligono";
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const BT = (ativo: boolean) => (ativo ? "un-bt" : "un-bt-cl");

export function PlantasUnidade({ unidadeId }: { unidadeId: string }) {
  const fAreas = useServerFn(listarAreas);
  const fPlantas = useServerFn(lerPlantas);
  const qa = useQuery({ queryKey: ["m4", "areas", unidadeId] as const, queryFn: () => fAreas({ data: { unidadeId } }) });
  const qp = useQuery({ queryKey: ["m4", "plantas", unidadeId] as const, queryFn: () => fPlantas({ data: { unidadeId } }) });
  if (qa.isLoading || qp.isLoading) return <section className="m4c-caixa"><p className="un-nota">Carregando a planta…</p></section>;
  if (qa.error || qp.error) return <section className="m4c-caixa"><p className="un-nota">{String((qa.error ?? qp.error) as Error)}</p></section>;
  return <Plantas unidadeId={unidadeId} a={qa.data!} p={qp.data!} />;
}

function Plantas({ unidadeId, a, p }: { unidadeId: string; a: AreasDaUnidade; p: Awaited<ReturnType<typeof lerPlantas>> }) {
  // a planta é de cada andar/mezanino de cada imóvel da unidade (0240)
  const grupos: { imovel: string | null; nomeImovel: string; lugares: ReturnType<typeof lugaresDoImovel> }[] = [...a.imoveis.map((i) => ({ id: i.id, nome: i.nome })), ...(a.andares.some((x) => !x.imovelId) ? [{ id: null, nome: "Sem imóvel" }] : [])].map((i) => {
    const ands = a.andares.filter((x) => x.imovelId === i.id);
    const ids = new Set(ands.map((x) => x.id));
    return { imovel: i.id, nomeImovel: i.nome, lugares: lugaresDoImovel({ andares: ands, mezaninos: a.mezaninos.filter((m) => ids.has(m.andarId)) }) };
  });
  const lugares = grupos.flatMap((g) => g.lugares.map((l) => ({ ...l, nome: grupos.length > 1 ? `${g.nomeImovel} · ${l.nome}` : l.nome })));
  const nivel = (andarId: string) => a.andares.find((x) => x.id === andarId)?.nivel ?? 0;
  const [chave, setChave] = useState(() => lugares.find((l) => p.bases[l.chave])?.chave ?? lugares[0]?.chave ?? "");
  const lugar = lugares.find((l) => l.chave === chave) ?? null;

  if (!lugares.length) return <section className="m4c-caixa"><p className="un-nota">Cadastre os andares em Áreas para ter onde pôr a planta.</p></section>;

  const chaveZelo = lugar ? chaveZeloDoLugar(nivel(lugar.andarId), !!lugar.mezaninoId) : null;
  const base = lugar ? p.bases[lugar.chave] : undefined;
  return (
    <>
      <section className="m4c-caixa">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {lugares.map((l) => (
            <button key={l.chave} type="button" className={BT(l.chave === chave)} onClick={() => setChave(l.chave)}>
              {l.nome}
            </button>
          ))}
        </div>
        <p className="un-nota" style={{ marginBottom: 0 }}>
          A planta é da unidade: cada andar de cada imóvel tem a sua. {lugares.filter((l) => !p.bases[l.chave]).length ? `Sem planta ainda: ${lugares.filter((l) => !p.bases[l.chave]).map((l) => l.nome).join(", ")}.` : ""}
        </p>
      </section>
      {!lugar || !base ? (
        <section className="m4c-caixa">
          <p className="un-nota">Este andar ainda não tem planta cadastrada. (O envio de planta nova ainda não está construído.)</p>
        </section>
      ) : (
        <Desenho key={lugar.chave} unidadeId={unidadeId} a={a} p={p} lugar={lugar} chaveLugar={lugar.chave} chaveZelo={chaveZelo ?? ""} />
      )}
      <section className="m4c-caixa">
        <h2 style={{ marginBottom: 2 }}>3D</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>O envio do modelo 3D (.glb) por andar ainda não está construído. As formas desenhadas aqui já ficam no mesmo quadro do mapa, prontas para o chão do 3D.</p>
      </section>
    </>
  );
}

function Desenho({
  unidadeId,
  a,
  p,
  lugar,
  chaveLugar,
  chaveZelo,
}: {
  unidadeId: string;
  a: AreasDaUnidade;
  p: Awaited<ReturnType<typeof lerPlantas>>;
  lugar: { andarId: string; mezaninoId: string | null; nome: string };
  chaveLugar: string;
  /** chave do andar na posição dos equipamentos (care_machines.map_floor). */
  chaveZelo: string;
}) {
  const base = p.bases[chaveLugar];
  const qc = useQueryClient();
  const chave = ["m4", "plantas", unidadeId] as const;
  const fSalvar = useServerFn(salvarForma);
  const fTirar = useServerFn(tirarForma);
  const fLocalizar = useServerFn(localizarPelaPlanta);
  const erro = (e: unknown) => toast.error(e instanceof Error ? e.message : String(e));
  const salvar = useMutation({
    mutationFn: (d: { id: string | null; areaId: string | null; escadaId?: string | null; elevadorId?: string | null; pontos: Pt[] }) =>
      fSalvar({ data: { unidadeId, andarId: lugar.andarId, mezaninoId: lugar.mezaninoId, ...d } }),
    onSuccess: (r) => {
      setSel(r.id);
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: erro,
  });
  const tirar = useMutation({
    mutationFn: (id: string) => fTirar({ data: { unidadeId, id } }),
    onSuccess: () => {
      setSel(null);
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: erro,
  });
  const localizar = useMutation({
    mutationFn: () => fLocalizar({ data: { unidadeId } }),
    onSuccess: (r) => {
      toast.success(`${r.localizados} equipamentos ganharam área · ${r.fora} fora das formas · ${r.semPosicao} sem posição no mapa`);
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: erro,
  });

  const [ferr, setFerr] = useState<Ferramenta>("selecionar");
  const [sel, setSel] = useState<string | null>(null);
  const [zonaSel, setZonaSel] = useState<number | null>(null);
  const [rasc, setRasc] = useState<Pt[]>([]);
  const [ret, setRet] = useState<{ a: Pt; b: Pt } | null>(null);
  const [mouse, setMouse] = useState<Pt | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const pontas = useMemo(() => pontasDasParedes(base.paredes), [base.paredes]);

  const areas = a.areas
    .filter((x) => x.andarId === lugar.andarId && (x.mezaninoId ?? null) === lugar.mezaninoId)
    .map((x) => ({ id: x.id, nome: nomeDaArea(x, a.tipos) }));
  const nomeArea = (id: string | null) => areas.find((x) => x.id === id)?.nome ?? null;
  const formas = p.formas.filter((f) => f.andarId === lugar.andarId && (f.mezaninoId ?? null) === lugar.mezaninoId);
  const equip = p.equipamentos.filter((e) => e.andarZelo === chaveZelo && e.x != null && e.y != null);
  const forma = formas.find((f) => f.id === sel) ?? null;
  const zona = zonaSel != null ? base.zonas[zonaSel] : null;
  // Escadas e elevadores DO PRÉDIO que chegam/passam/param neste lugar (cadastrados em Áreas, 0228/0230): a forma liga a eles.
  const andarAqui = a.andares.find((x) => x.id === lugar.andarId);
  const lugaresImovel = lugaresDoImovel({
    andares: a.andares.filter((x) => x.imovelId === andarAqui?.imovelId),
    mezaninos: a.mezaninos.filter((m) => a.andares.some((x) => x.id === m.andarId && x.imovelId === andarAqui?.imovelId)),
  });
  const escadas = a.escadas.filter((e) => escadaNoLugar(e, lugaresImovel, chaveLugar)).map((e) => ({ id: e.id, tipo: "escada" as const, nome: e.nome, rotulo: nomeDaEscada(e) }));
  const elevadores = lugar.mezaninoId || !andarAqui
    ? []
    : a.elevadores
        .filter((e) => e.imovelId === andarAqui.imovelId && e.nivelDe <= andarAqui.nivel && andarAqui.nivel <= e.nivelAte && !e.semParada.includes(andarAqui.nivel))
        .map((e) => ({ id: e.id, tipo: e.tipo, nome: e.nome, rotulo: nomeDoElevador(e) }));
  const circ = [...escadas, ...elevadores];
  const nomeDaForma = (f: { areaId: string | null; escadaId?: string | null; elevadorId?: string | null }) =>
    nomeArea(f.areaId) ?? circ.find((c) => c.id === (f.escadaId ?? f.elevadorId))?.rotulo ?? (f.escadaId ? "Escada" : f.elevadorId ? "Elevador" : null);
  const valorDa = (f: { areaId: string | null; escadaId?: string | null; elevadorId?: string | null }) =>
    f.areaId ? `a:${f.areaId}` : f.escadaId ? `e:${f.escadaId}` : f.elevadorId ? `v:${f.elevadorId}` : "";
  const ligar = (v: string) => ({ areaId: v.startsWith("a:") ? v.slice(2) : null, escadaId: v.startsWith("e:") ? v.slice(2) : null, elevadorId: v.startsWith("v:") ? v.slice(2) : null });
  const porArea = areas.map((x) => {
    const fs = formas.filter((f) => f.areaId === x.id);
    return { ...x, n: fs.length, m2: fs.reduce((s, f) => s + m2Liquido(f, formas), 0), equip: p.equipamentos.filter((e) => e.areaId === x.id).length };
  });

  const ponto = (e: React.MouseEvent): Pt => {
    const s = svg.current!;
    const pt = s.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(s.getScreenCTM()!.inverse());
    return grudar([q.x, q.y], pontas);
  };
  const nova = (pts: Pt[]) => {
    salvar.mutate({ id: null, areaId: null, pontos: pts });
    setFerr("selecionar");
  };
  const fechar = () => {
    if (rasc.length >= 3) nova(rasc);
    setRasc([]);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 300px", gap: 14, alignItems: "start" }}>
      <section className="m4c-caixa" style={{ padding: 12 }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
          {(
            [
              ["selecionar", "Selecionar", MousePointer2],
              ["retangulo", "Retângulo", Square],
              ["poligono", "Ligar pontos", Spline],
            ] as const
          ).map(([k, n, I]) => (
            <button
              key={k}
              type="button"
              className={BT(ferr === k)}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
              onClick={() => {
                setFerr(k);
                setRasc([]);
                setRet(null);
              }}
            >
              <I size={15} aria-hidden="true" /> {n}
            </button>
          ))}
          <span className="un-nota" style={{ margin: 0 }}>
            {ferr === "retangulo"
              ? "Arraste na planta."
              : ferr === "poligono"
                ? rasc.length
                  ? `${rasc.length} pontos · clique no primeiro ponto para fechar`
                  : "Clique nos cantos; a forma gruda nas pontas das paredes."
                : "Clique numa forma para ligar a uma área."}
          </span>
          {ferr === "poligono" && rasc.length >= 3 && (
            <button type="button" className="un-bt-cl" onClick={fechar}>
              Fechar forma
            </button>
          )}
        </div>
        <svg
          ref={svg}
          viewBox={`0 0 ${base.W} ${base.H}`}
          style={{ width: "100%", maxHeight: "70vh", display: "block", background: "#F4F1EA", borderRadius: 10, cursor: ferr === "selecionar" ? "default" : "crosshair", userSelect: "none" }}
          onMouseDown={(e) => {
            if (ferr === "retangulo") {
              const q = ponto(e);
              setRet({ a: q, b: q });
            }
          }}
          onMouseMove={(e) => {
            const q = ponto(e);
            setMouse(q);
            if (ret) setRet({ ...ret, b: q });
          }}
          onMouseUp={() => {
            if (!ret) return;
            const { a: x, b: y } = ret;
            setRet(null);
            if (Math.abs(x[0] - y[0]) > 2 && Math.abs(x[1] - y[1]) > 2) nova([x, [y[0], x[1]], y, [x[0], y[1]]]);
          }}
          onClick={(e) => {
            if (ferr !== "poligono") return;
            const q = ponto(e);
            if (rasc.length >= 3 && Math.hypot(q[0] - rasc[0][0], q[1] - rasc[0][1]) < 4) return fechar();
            setRasc((r) => [...r, q]);
          }}
          onMouseLeave={() => setMouse(null)}
        >
          {base.zonas.map((z, i) => (
            <path
              key={`z${i}`}
              d={caminhoDosPontos(z.pontos)}
              fill={zonaSel === i ? "rgba(144,214,124,.30)" : "rgba(127,163,168,.14)"}
              stroke="#4f6a70"
              strokeWidth={1}
              strokeDasharray="4 2"
              style={{ cursor: ferr === "selecionar" ? "pointer" : undefined }}
              onClick={(e) => {
                if (ferr !== "selecionar") return;
                e.stopPropagation();
                setSel(null);
                setZonaSel(i);
              }}
            />
          ))}
          {formas.map((f) => {
            const s = f.id === sel;
            const ligada = formaLigada(f);
            return (
              <path
                key={f.id}
                d={caminhoDosPontos(f.pontos)}
                fill={s ? "rgba(144,214,124,.45)" : ligada ? "rgba(15,46,61,.14)" : "rgba(127,163,168,.18)"}
                stroke={s || ligada ? "#0F2E3D" : "#7FA3A8"}
                strokeWidth={s ? 1.4 : 0.8}
                strokeDasharray={ligada || s ? undefined : "3 2"}
                style={{ cursor: ferr === "selecionar" ? "pointer" : undefined }}
                onClick={(e) => {
                  if (ferr !== "selecionar") return;
                  e.stopPropagation();
                  setZonaSel(null);
                  setSel(f.id);
                }}
              />
            );
          })}
          <g pointerEvents="none">
            {base.loucas && <path d={base.loucas} stroke="#7FA3A8" strokeWidth={0.35} fill="none" opacity={0.75} />}
            {base.escadas && <path d={base.escadas} stroke="#7FA3A8" strokeWidth={0.45} fill="none" />}
            {base.portas && <path d={base.portas} stroke="#262626" strokeWidth={0.45} fill="none" />}
            {base.vidros && <path d={base.vidros} stroke="#262626" strokeWidth={0.7} fill="none" opacity={0.6} />}
            {base.paredesCheias && <path d={base.paredesCheias} fill="#262626" fillRule="evenodd" />}
            {base.paredes && <path d={base.paredes} stroke="#262626" strokeWidth={0.9} fill="none" />}
            {equip.map((e) => (
              <circle key={e.id} cx={e.x!} cy={e.y!} r={1.6} fill={e.areaId ? "#0F2E3D" : "#fff"} stroke="#0F2E3D" strokeWidth={0.5}>
                <title>{`${e.numero ?? ""} ${e.nome}`}</title>
              </circle>
            ))}
            {/* nome de cada contorno já marcado na planta (ex.: RECEPÇÃO), com «?» até virar forma ligada a uma área */}
            {base.zonas.map((z, i) => {
              const [cx, cy] = centroDaForma(z.pontos);
              if (!z.nome || m2DaForma(z.pontos) <= 4 || formas.some((f) => pontoNaForma(cx, cy, f.pontos))) return null;
              return (
                <text key={`zn${i}`} x={cx} y={cy} textAnchor="middle" fontSize={5} fontWeight={700} fill="#5d7478" style={{ fontFamily: "Manrope Variable, sans-serif" }}>
                  {z.nome.toLowerCase()} ?
                </text>
              );
            })}
            {formas.map((f) => {
              const [cx, cy] = centroDaForma(f.pontos);
              const n = nomeDaForma(f);
              return m2DaForma(f.pontos) > 4 ? (
                <text key={f.id} x={cx} y={cy} textAnchor="middle" fontSize={5.5} fontWeight={700} fill={n ? "#0F2E3D" : "#5d7478"} style={{ fontFamily: "Manrope Variable, sans-serif" }}>
                  {n ?? "sem área"}
                </text>
              ) : null;
            })}
            {ret && <path d={caminhoDosPontos([ret.a, [ret.b[0], ret.a[1]], ret.b, [ret.a[0], ret.b[1]]])} fill="rgba(144,214,124,.35)" stroke="#0F2E3D" strokeWidth={1} />}
            {rasc.length > 0 && (
              <>
                <polyline points={[...rasc, ...(mouse ? [mouse] : [])].map((q) => q.join(",")).join(" ")} fill="rgba(144,214,124,.25)" stroke="#0F2E3D" strokeWidth={1} />
                {rasc.map((q, i) => (
                  <circle key={i} cx={q[0]} cy={q[1]} r={i === 0 ? 2.6 : 1.8} fill={i === 0 ? "#90D67C" : "#0F2E3D"} stroke="#0F2E3D" strokeWidth={0.5} />
                ))}
              </>
            )}
            {ferr !== "selecionar" && mouse && <circle cx={mouse[0]} cy={mouse[1]} r={1.6} fill="none" stroke="#0F2E3D" strokeWidth={0.6} />}
          </g>
        </svg>
        <p className="un-nota" style={{ marginBottom: 0 }}>
          Tracejado claro = contorno já marcado na planta (clique para usar). Tracejado azul = forma sem área. Pontos = equipamentos do mapa (cheio = já tem área).
        </p>
      </section>

      <div style={{ display: "grid", gap: 14 }}>
        <section className="m4c-caixa">
          {forma ? (
            <>
              <h2 style={{ marginBottom: 2 }}>Forma selecionada</h2>
              <p className="un-nota" style={{ marginTop: 0 }}>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(m2DaForma(forma.pontos))} m²</span> · {forma.pontos.length} pontos
              </p>
              <label className="un-c" style={{ marginTop: 8 }}>
                Área do imóvel
                <select value={valorDa(forma)} disabled={salvar.isPending} onChange={(e) => salvar.mutate({ id: forma.id, ...ligar(e.target.value), pontos: forma.pontos })}>
                  <option value="">Não ligada</option>
                  <optgroup label="Áreas">
                    {areas.map((x) => (
                      <option key={x.id} value={`a:${x.id}`}>
                        {x.nome}
                      </option>
                    ))}
                  </optgroup>
                  {circ.length > 0 && (
                    <optgroup label="Escadas e elevadores do prédio">
                      {circ.map((c) => (
                        <option key={c.id} value={`${c.tipo === "escada" ? "e" : "v"}:${c.id}`}>
                          {c.rotulo}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
              {forma.areaId && m2Liquido(forma, formas) < m2DaForma(forma.pontos) && (
                <p className="un-nota">
                  Conta <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(m2Liquido(forma, formas))} m²</span>: desconta as formas de outras áreas desenhadas dentro dela.
                </p>
              )}
              <div className="un-acoes" style={{ justifyContent: "flex-start", marginTop: 10 }}>
                <button type="button" className="un-bt-cl" disabled={tirar.isPending} style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={() => tirar.mutate(forma.id)}>
                  <Trash2 size={14} aria-hidden="true" /> Excluir forma
                </button>
              </div>
            </>
          ) : zona ? (
            <>
              <h2 style={{ marginBottom: 2 }}>Contorno da planta</h2>
              <p className="un-nota" style={{ marginTop: 0 }}>
                «{zona.nome || "sem nome"}» · <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(m2DaForma(zona.pontos))} m²</span>
              </p>
              {(() => {
                const sug = sugerirArea(zona.nome, areas);
                const cSug = sug ? null : sugerirCirculacao(zona.nome, circ);
                const cItem = circ.find((c) => c.id === cSug);
                return (
                  <div className="un-acoes" style={{ justifyContent: "flex-start", marginTop: 10, flexWrap: "wrap" }}>
                    {cItem && (
                      <button
                        type="button"
                        className="un-bt"
                        disabled={salvar.isPending}
                        onClick={() => salvar.mutate({ id: null, ...ligar(`${cItem.tipo === "escada" ? "e" : "v"}:${cItem.id}`), pontos: zona.pontos })}
                      >
                        Usar como «{cItem.rotulo}»
                      </button>
                    )}
                    {sug && (
                      <button type="button" className="un-bt" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: null, areaId: sug, pontos: zona.pontos })}>
                        Usar como «{nomeArea(sug)}»
                      </button>
                    )}
                    <button type="button" className="un-bt-cl" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: null, areaId: null, pontos: zona.pontos })}>
                      Usar este contorno
                    </button>
                  </div>
                );
              })()}
            </>
          ) : (
            <>
              <h2 style={{ marginBottom: 2 }}>Nenhuma forma selecionada</h2>
              <p className="un-nota" style={{ marginTop: 0 }}>Clique numa forma ou num contorno da planta, ou desenhe com Retângulo ou Ligar pontos.</p>
            </>
          )}
        </section>
        <section className="m4c-caixa">
          <h2 style={{ marginBottom: 2 }}>Áreas · {lugar.nome}</h2>
          {porArea.map((x) => (
            <div key={x.id} className="un-ln" style={{ alignItems: "center" }}>
              <span className="un-tx">
                <b style={{ fontWeight: 600 }}>{x.nome}</b>
                <small>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{x.n ? `${fmt(x.m2)} m²` : "falta desenhar"}</span>
                  {x.equip ? ` · ${x.equip} equipamentos` : ""}
                </small>
              </span>
            </div>
          ))}
          {!porArea.length && <p className="un-nota">Nenhuma área cadastrada neste andar.</p>}
          <div className="un-acoes" style={{ justifyContent: "flex-start", marginTop: 10 }}>
            <button type="button" className="un-bt-cl" disabled={localizar.isPending || !formas.some((f) => f.areaId)} onClick={() => localizar.mutate()}>
              Localizar equipamentos pela planta
            </button>
          </div>
          <p className="un-nota">Dá área a cada equipamento sem área que esteja dentro de uma forma ligada. O que já tem área não muda.</p>
        </section>
      </div>
    </div>
  );
}
