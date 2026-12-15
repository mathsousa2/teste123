import { createContext, useContext, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronDown, Copy, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SETORES, SETOR_LABEL, type CatalogEquip } from "@/lib/tools/patioCatalog";
import { normalizeData, type PatioData, type PatioItem } from "@/lib/tools/patio";
import {
  EMPURRAR,
  PUXAR,
  GRUPOS_CARGA,
  RDP_REGUA,
  TIPOS,
  TIPO_LABEL,
  analisar,
  compor,
  detalhar,
  fmtNum,
  linhasDe,
  pct,
  type Analise,
  type MarcaResumo,
  type Tipo,
} from "@/lib/tools/patioAnalise";
import { LogoMarca } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { RDP_MONTAGEM_ID, RDP_MONTAGEM_NOME, useRdpItens } from "@/lib/tools/patioUnidades";
import { copiar, hojeTexto } from "@/lib/tools/patioExport";
import { ComparacaoPrint, PrintRoot } from "@/components/tools/patio/PatioPrint";

type Estado = "ok" | "carregando" | "erro";
type Montagem = {
  id: string;
  nome: string;
  grupo: string;
  itens: PatioItem[];
  estado: Estado;
};

export function PatioAnalise({
  itens,
  catalogo,
  gruposMusculares,
  projetoId,
  projetoNome,
  data,
}: {
  itens: PatioItem[];
  catalogo: Map<string, CatalogEquip>;
  gruposMusculares: string[];
  projetoId: string;
  projetoNome: string;
  data: PatioData;
}) {
  const [aba, setAba] = useState<"patio" | "comparar">("patio");
  return (
    <div>
      <div className="rounded-lg border border-border p-0.5 flex w-fit">
        {(["patio", "comparar"] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAba(a)}
            className={`px-3 py-1.5 rounded-md text-[12px] font-semibold ${
              aba === a ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {a === "patio" ? "Pátio" : "Comparar"}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {aba === "patio" ? (
          <AbaPatio itens={itens} catalogo={catalogo} gruposMusculares={gruposMusculares} />
        ) : (
          <AbaComparar
            catalogo={catalogo}
            gruposMusculares={gruposMusculares}
            projetoId={projetoId}
            projetoNome={projetoNome}
            data={data}
          />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- aba "Pátio" */

// Painel único, do resumo ao detalhe (23/11/2026, mockup claude.ai/artifact/TEAytAni3vmLbiKJGCGUHb):
// resumo › tipos › marcas (cartões) › musculação › repetição e espaço › cadastro.

const TONS_MARCA = ["#0F2E3D", "#3F6371", "#6F8F99", "#9DB3BA", "#C3D1D5", "#D9E2E4", "#E9EEEF"];
const COR_SETOR: Record<string, string> = {
  musculacao: "var(--primary)",
  peso_livre: "color-mix(in srgb, var(--primary) 55%, transparent)",
  cardio: "color-mix(in srgb, var(--primary) 25%, transparent)",
};
const CURTO: Record<string, string> = {
  musculacao: "Máquinas",
  peso_livre: "Bancos",
  cardio: "Cardio",
};
// composição por tipo (01/12): musculação aberta em bateria (marinho) × anilheiro (verde)
const COR_TIPO: Record<Tipo, string> = {
  bateria: "var(--primary)",
  anilheiro: "var(--cor-anilheiro, #3F8058)",
  eletronica: "#B26A00",
  musc_sem_tipo: "#6F8F99",
  peso_livre: COR_SETOR.peso_livre,
  cardio: COR_SETOR.cardio,
};
const CURTO_TIPO: Record<Tipo, string> = {
  bateria: "Bateria",
  anilheiro: "Anilheiro",
  eletronica: "Eletrônica",
  musc_sem_tipo: "Sem tipo",
  peso_livre: "Bancos",
  cardio: "Cardio",
};
/** Rio das Pedras só aparece quando o Gustavo liga «Comparar com a Rio das Pedras» (01/12). */
const ComRdpCtx = createContext(false);
const useComRdp = () => useContext(ComRdpCtx);

const ESPACO_CARTAO = { area: 2200, larguraMax: 126, alturaMax: 32 };

function AbaPatio({
  itens,
  catalogo,
  gruposMusculares,
}: {
  itens: PatioItem[];
  catalogo: Map<string, CatalogEquip>;
  gruposMusculares: string[];
}) {
  useLogosMarcas();
  const linhas = useMemo(() => linhasDe(itens, catalogo), [itens, catalogo]);
  const a = useMemo(() => analisar(linhas, gruposMusculares), [linhas, gruposMusculares]);
  const d = useMemo(() => detalhar(linhas), [linhas]);
  const c = useMemo(() => compor(linhas), [linhas]);
  const [comRdp, setComRdp] = useState(false);

  if (a.estacoes === 0) {
    return <p className="text-sm text-muted-foreground">Pátio vazio: nada para analisar ainda.</p>;
  }

  const razaoOk = a.razao != null && a.razao >= 0.7 && a.razao <= 1.4;
  const rdpRazao =
    (RDP_REGUA.grupos.Peito + RDP_REGUA.grupos.Ombros + RDP_REGUA.grupos["Tríceps"]) /
    (RDP_REGUA.grupos.Costas + RDP_REGUA.grupos["Bíceps"]);
  const semMedida = d.cadastro.find((p) => p.chave === "sem_medida")?.estacoes ?? 0;
  const cardio = d.porSetor.cardio;
  const maior = d.marcas[0];
  const bat = c.porTipo.bateria.estacoes;
  const anil = c.porTipo.anilheiro.estacoes;
  const rdpBat = RDP_REGUA.tipo.bateria;
  const rdpAnil = RDP_REGUA.tipo.anilheiro;
  const pBat = pct(bat, bat + anil);
  const pBatRdp = pct(rdpBat, rdpBat + rdpAnil);
  // o grupo que mais se afasta da Rio das Pedras na fatia de anilheiro (10 pontos ou mais)
  const desvio = GRUPOS_CARGA.map((g) => {
    const x = c.cargaPorGrupo[g.nome];
    const r = RDP_REGUA.cargaPorGrupo[g.nome];
    const t = x.bateria + x.anilheiro;
    return t && r
      ? { nome: g.nome, p: pct(x.anilheiro, t), r: pct(r.anilheiro, r.bateria + r.anilheiro), t }
      : null;
  })
    .filter((g): g is { nome: string; p: number; r: number; t: number } => !!g && g.t >= 4)
    .sort((x, y) => Math.abs(y.p - y.r) - Math.abs(x.p - x.r))[0];
  const tipoVariado = (["bateria", "anilheiro"] as const)
    .filter((t) => c.porTipo[t].modelos >= 3)
    .sort(
      (x, y) =>
        c.porTipo[x].estacoes / c.porTipo[x].modelos - c.porTipo[y].estacoes / c.porTipo[y].modelos,
    )[0];
  const chips: { texto: string; atencao: boolean }[] = [
    ...(bat + anil > 0
      ? [
          {
            texto: `Bateria × anilheiro ${fmtNum(pBat, 0)}/${fmtNum(100 - pBat, 0)}${comRdp ? ` — RDP ${fmtNum(pBatRdp, 0)}/${fmtNum(100 - pBatRdp, 0)}` : ""}`,
            atencao: comRdp && Math.abs(pBat - pBatRdp) >= 10,
          },
        ]
      : []),
    ...(comRdp && desvio && Math.abs(desvio.p - desvio.r) >= 10
      ? [
          {
            texto: `${desvio.nome}: ${fmtNum(desvio.p, 0)}% em anilheiro (RDP ${fmtNum(desvio.r, 0)}%)`,
            atencao: true,
          },
        ]
      : []),
    ...(tipoVariado && bat > 0 && anil > 0
      ? [
          {
            texto: `Variedade no ${tipoVariado === "bateria" ? "bateria" : "anilheiro"}: ${c.porTipo[tipoVariado].modelos} modelos, ${fmtNum(c.porTipo[tipoVariado].estacoes / c.porTipo[tipoVariado].modelos, 1)} un./modelo`,
            atencao: false,
          },
        ]
      : []),
    a.razao != null
      ? {
          texto: `Empurrar × puxar ${fmtNum(a.razao, 2)}${razaoOk ? " — equilibrado" : " — fora da faixa"}`,
          atencao: !razaoOk,
        }
      : { texto: "Sem máquinas de puxar", atencao: true },
    ...(a.musculacao
      ? [
          {
            texto: `Pernas ${fmtNum(pct(a.grupos.Pernas ?? 0, a.musculacao), 0)}% das máquinas de musculação${comRdp ? ` (RDP ${fmtNum(pct(RDP_REGUA.grupos.Pernas, RDP_REGUA.musculacao), 0)}%)` : ""}`,
            atencao: false,
          },
        ]
      : []),
    ...(cardio.estacoes && cardio.marcas.length === 1
      ? [{ texto: `Cardio 100% ${cardio.marcas[0].marca}`, atencao: true }]
      : []),
    ...(a.buracos.gruposZerados.length
      ? [
          {
            texto: `${a.buracos.gruposZerados.length} ${a.buracos.gruposZerados.length === 1 ? "grupo" : "grupos"} sem máquina`,
            atencao: true,
          },
        ]
      : []),
    ...(semMedida
      ? [
          {
            texto: `${semMedida} ${semMedida === 1 ? "estação" : "estações"} sem medida`,
            atencao: true,
          },
        ]
      : []),
  ];

  return (
    <ComRdpCtx.Provider value={comRdp}>
      <div className="space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            A análise roda sobre o pátio inteiro, sem o filtro.{comRdp ? ` ${RDP_REGUA.nota}` : ""}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={comRdp}
            onClick={() => setComRdp((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              comRdp
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground"
            }`}
          >
            <span
              className={`relative inline-block h-4 w-7 rounded-full ${comRdp ? "bg-primary-foreground/40" : "bg-muted"}`}
            >
              <span
                className={`absolute top-0.5 size-3 rounded-full bg-current transition-all ${comRdp ? "left-3.5" : "left-0.5"}`}
              />
            </span>
            Comparar com a Rio das Pedras
          </button>
        </div>

        <Secao titulo="Resumo">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Kpi
              valor={fmtNum(a.estacoes)}
              rotulo="estações"
              nota={
                comRdp ? (
                  <>
                    <Delta v={a.estacoes} r={RDP_REGUA.estacoes} /> vs Rio das Pedras (
                    {RDP_REGUA.estacoes})
                  </>
                ) : undefined
              }
            />
            <Kpi
              valor={fmtNum(a.modelos)}
              rotulo="modelos"
              nota={`${fmtNum(a.estacoes / a.modelos, 1)} unidades por modelo${comRdp ? ` · RDP ${fmtNum(RDP_REGUA.estacoes / RDP_REGUA.modelos, 1)}` : ""}`}
            />
            <Kpi
              valor={fmtNum(a.marcas)}
              rotulo="marcas"
              nota={
                maior
                  ? `${comRdp ? `RDP ${Object.keys(RDP_REGUA.marcas).length} · ` : ""}maior: ${maior.marca} ${fmtNum(pct(maior.estacoes, a.estacoes), 0)}%`
                  : undefined
              }
            />
            <Kpi
              valor={`≈ ${fmtNum(a.salaoM2)} m²`}
              rotulo="salão que pede"
              nota={`máquinas ocupam ${fmtNum(a.areaFisicaM2)} m² · ${fmtNum(RDP_REGUA.m2PorEstacao, 1)} m²/estação`}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <span
                key={c.texto}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-semibold"
              >
                <span
                  className={`h-2 w-2 rounded-full ${c.atencao ? "bg-[var(--warning)]" : "bg-[var(--success,#2E7D3A)]"}`}
                />
                {c.texto}
              </span>
            ))}
          </div>
        </Secao>

        <Secao titulo="Composição do pátio">
          <CartoesComposicao c={c} />
        </Secao>

        <Secao titulo="Tipos">
          {(() => {
            const tipos = TIPOS.filter(
              (t) => c.porTipo[t].estacoes > 0 || (comRdp && (RDP_REGUA.tipo[t] ?? 0) > 0),
            );
            return (
              <>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="grid grid-cols-[96px_1fr] items-center gap-x-3 gap-y-2">
                    <span className="text-[12px] font-semibold text-muted-foreground">
                      Este pátio
                    </span>
                    <Pilha
                      partes={tipos.map((t) => ({
                        v: c.porTipo[t].estacoes,
                        cor: COR_TIPO[t],
                        rotulo: TIPO_LABEL[t],
                      }))}
                    />
                    {comRdp && (
                      <>
                        <span className="text-[12px] font-semibold text-muted-foreground">
                          Rio das Pedras
                        </span>
                        <Pilha
                          fina
                          partes={tipos.map((t) => ({
                            v: RDP_REGUA.tipo[t] ?? 0,
                            cor: COR_TIPO[t],
                            rotulo: TIPO_LABEL[t],
                          }))}
                        />
                      </>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12px] sm:grid-cols-4">
                    {tipos.map((t) => (
                      <span key={t}>
                        <span
                          className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm align-[-1px]"
                          style={{ background: COR_TIPO[t] }}
                        />
                        {t === "peso_livre" ? "Bancos, Hacks…" : TIPO_LABEL[t]}{" "}
                        <b className="tabular-nums">
                          {c.porTipo[t].estacoes} ·{" "}
                          {fmtNum(pct(c.porTipo[t].estacoes, a.estacoes), 0)}%
                        </b>{" "}
                        {comRdp && (
                          <span className="text-muted-foreground">
                            (RDP {fmtNum(pct(RDP_REGUA.tipo[t] ?? 0, RDP_REGUA.estacoes), 0)}%)
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {tipos
                    .filter((t) => c.porTipo[t].estacoes > 0)
                    .map((t) => {
                      const r = c.porTipo[t];
                      const rdpMod = RDP_REGUA.modelosTipo[t];
                      return (
                        <div
                          key={t}
                          className="rounded-xl border border-border bg-card p-4"
                          style={{ borderTop: `4px solid ${COR_TIPO[t]}` }}
                        >
                          <div className="font-display text-[13px] font-bold">
                            {t === "peso_livre" ? "Bancos, Hacks…" : TIPO_LABEL[t]}
                          </div>
                          <div className="text-[12px] text-muted-foreground tabular-nums">
                            {r.estacoes} unidades · {r.modelos} modelos · {fmtNum(r.areaM2)} m²
                          </div>
                          <div className="mt-2.5 grid grid-cols-2 gap-2">
                            <div className="rounded-lg bg-muted/60 px-2.5 py-2">
                              <div className="text-[10.5px] font-semibold text-muted-foreground">
                                un. por modelo
                              </div>
                              <div className="font-display text-[15px] font-extrabold tabular-nums">
                                {fmtNum(r.estacoes / r.modelos, 1)}
                              </div>
                              {comRdp && rdpMod ? (
                                <div className="text-[10.5px] text-muted-foreground tabular-nums">
                                  RDP {fmtNum((RDP_REGUA.tipo[t] ?? 0) / rdpMod, 1)}
                                </div>
                              ) : null}
                            </div>
                            <div className="rounded-lg bg-muted/60 px-2.5 py-2">
                              <div className="text-[10.5px] font-semibold text-muted-foreground">
                                m² por unidade
                              </div>
                              <div className="font-display text-[15px] font-extrabold tabular-nums">
                                {r.comMedida ? `${fmtNum(r.areaM2 / r.comMedida, 1)} m²` : "—"}
                              </div>
                              <div className="text-[10.5px] text-muted-foreground">
                                só a máquina
                              </div>
                            </div>
                          </div>
                          <div className="mt-2.5 space-y-1">
                            {r.marcas.map((m) => (
                              <div key={m.marca} className="flex justify-between gap-2 text-[12px]">
                                <span className="truncate">{m.marca}</span>
                                <b className="tabular-nums">
                                  {m.estacoes} · {fmtNum(pct(m.estacoes, r.estacoes), 0)}%
                                </b>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            );
          })()}
        </Secao>

        <Secao titulo="Marcas">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-[10.5px] uppercase tracking-[0.14em] font-bold text-muted-foreground">
              Participação no pátio · {a.estacoes} estações
            </div>
            <div className="mt-2 flex h-3.5 overflow-hidden rounded-md">
              {d.marcas.map((m, i) => (
                <span
                  key={m.marca}
                  title={`${m.marca}: ${m.estacoes}`}
                  className="h-full border-r-2 border-card last:border-r-0"
                  style={{
                    width: `${pct(m.estacoes, a.estacoes)}%`,
                    background: TONS_MARCA[i] ?? TONS_MARCA[TONS_MARCA.length - 1],
                  }}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted-foreground">
              {d.marcas.map((m, i) => (
                <span key={m.marca}>
                  <span
                    className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm align-[-1px]"
                    style={{ background: TONS_MARCA[i] ?? TONS_MARCA[TONS_MARCA.length - 1] }}
                  />
                  {m.marca}{" "}
                  <b className="text-foreground">{fmtNum(pct(m.estacoes, a.estacoes), 0)}%</b>
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {d.marcas.map((m) => (
              <CartaoMarca
                key={m.marca}
                m={m}
                total={a.estacoes}
                maior={d.marcas[0]?.estacoes ?? 1}
              />
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {comRdp && (
              <>
                <span className="mr-1.5 inline-block h-3 w-[2px] bg-[var(--warning)] align-[-2px]" />
                Rio das Pedras: participação da marca lá, na mesma escala.{" "}
              </>
            )}
            Clique num cartão para ver as linhas.
          </p>
        </Secao>

        {a.musculacao > 0 && (
          <Secao titulo={`Máquinas de musculação · ${a.musculacao} estações`}>
            <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
              <div className="rounded-xl border border-border bg-card p-4">
                {gruposMusculares
                  .map((g) => ({ g, v: a.grupos[g] ?? 0, r: RDP_REGUA.grupos[g] ?? 0 }))
                  .sort((x, y) => y.v - x.v || y.r - x.r)
                  .map(({ g, v, r }) => (
                    <Barra
                      key={g}
                      rotulo={g}
                      valor={v}
                      pctValor={pct(v, a.musculacao)}
                      pctRegua={comRdp ? pct(r, RDP_REGUA.musculacao) : 0}
                    />
                  ))}
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {comRdp ? "Traço: Rio das Pedras. " : ""}Uma máquina conta em cada grupo que
                  trabalha.
                </p>
              </div>
              <div className="space-y-3">
                <div className="rounded-xl border border-border bg-card p-4">
                  <Rotulo>Empurrar × puxar</Rotulo>
                  <div className="font-display text-2xl font-extrabold tabular-nums">
                    {a.razao == null ? "—" : fmtNum(a.razao, 2)}
                  </div>
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    <span
                      className={
                        razaoOk
                          ? "font-semibold text-[var(--success,#2E7D3A)]"
                          : "font-semibold text-[var(--warning)]"
                      }
                    >
                      {a.razao == null
                        ? "Sem máquinas de puxar"
                        : razaoOk
                          ? "Dentro da faixa 0,7–1,4"
                          : a.razao > 1.4
                            ? "Falta puxar"
                            : "Falta empurrar"}
                    </span>{" "}
                    · empurrar {a.empurrar}, puxar {a.puxar}
                    {comRdp ? ` · RDP ${fmtNum(rdpRazao, 2)}` : ""}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Empurrar: {EMPURRAR.join(", ")} · Puxar: {PUXAR.join(", ")}
                  </p>
                </div>
                <SupInf d={d} />
                {a.buracos.gruposZerados.length > 0 && (
                  <div className="rounded-xl border border-border bg-card p-4">
                    <Rotulo>Grupos sem máquina</Rotulo>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.buracos.gruposZerados.map((g) => (
                        <span
                          key={g}
                          className="rounded-full border border-border px-2.5 py-0.5 text-[11.5px] font-semibold"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <Matriz
              d={d}
              grupos={gruposMusculares
                .filter((g) => (a.grupos[g] ?? 0) > 0)
                .sort((x, y) => (a.grupos[y] ?? 0) - (a.grupos[x] ?? 0))}
            />
          </Secao>
        )}

        <Secao titulo="Repetição e espaço">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-4">
              <Rotulo>Modelos com mais unidades</Rotulo>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px]">
                {d.repetidos.map((r) => (
                  <li key={`${r.nome}|${r.marca}`}>
                    <b className="tabular-nums">{r.qtd}×</b> {r.nome}{" "}
                    <span className="text-muted-foreground">· {r.marca}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {d.unicos} dos {a.modelos} modelos têm uma unidade só.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <Rotulo>Área das máquinas por tipo</Rotulo>
              <div className="mt-2">
                <Pilha
                  partes={TIPOS.filter((t) => c.porTipo[t].estacoes > 0).map((t) => ({
                    v: c.porTipo[t].areaM2,
                    cor: COR_TIPO[t],
                    rotulo: TIPO_LABEL[t],
                  }))}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                {TIPOS.filter((t) => c.porTipo[t].estacoes > 0).map((t) => (
                  <span key={t}>
                    <span
                      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm align-[-1px]"
                      style={{ background: COR_TIPO[t] }}
                    />
                    {CURTO_TIPO[t]} <b className="tabular-nums">{fmtNum(c.porTipo[t].areaM2)} m²</b>
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Só a projeção das máquinas ({fmtNum(a.areaFisicaM2)} m²). O salão de ≈{" "}
                {fmtNum(a.salaoM2)} m² inclui circulação, na régua de{" "}
                {fmtNum(RDP_REGUA.m2PorEstacao, 1)} m² por estação.
              </p>
            </div>
          </div>
        </Secao>

        <Secao titulo="Cadastro">
          {d.cadastro.length === 0 && a.buracos.gruposZerados.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              Nada a corrigir no cadastro destas máquinas.
            </p>
          ) : (
            <details className="rounded-xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none justify-between gap-3 px-4 py-3 text-[13px] font-bold">
                <span>
                  {d.cadastro.length} {d.cadastro.length === 1 ? "ponto" : "pontos"} a corrigir no
                  cadastro do M4 Zelo
                </span>
                <span className="font-semibold text-muted-foreground">abrir</span>
              </summary>
              {d.cadastro.map((p) => (
                <div
                  key={p.chave}
                  className="grid grid-cols-[34px_1fr] gap-2.5 border-t border-border px-4 py-2.5 text-[13px]"
                >
                  <span className="text-right font-display font-extrabold tabular-nums">
                    {p.estacoes}
                  </span>
                  <div>
                    {p.estacoes === 1 ? "estação" : "estações"} {p.texto}
                    <span className="mt-0.5 block text-[12px] text-muted-foreground">
                      {p.itens
                        .map((i) => `${i.nome}${i.extra ? ` (${i.extra})` : ""} · ${i.marca}`)
                        .join(" · ")}
                    </span>
                  </div>
                </div>
              ))}
            </details>
          )}
        </Secao>
      </div>
    </ComRdpCtx.Provider>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 flex items-center gap-2.5 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground after:h-px after:flex-1 after:bg-border">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function Rotulo({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10.5px] uppercase tracking-[0.14em] font-bold text-muted-foreground">
      {children}
    </div>
  );
}

function Delta({ v, r }: { v: number; r: number }) {
  const d = pct(v - r, r);
  return (
    <b className="text-foreground">
      {d >= 0 ? "+" : "−"}
      {fmtNum(Math.abs(d), 0)}%
    </b>
  );
}

function Kpi({ valor, rotulo, nota }: { valor: string; rotulo: string; nota?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="font-display font-extrabold text-2xl tabular-nums leading-none">{valor}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
        {rotulo}
      </div>
      {nota && <div className="mt-2 text-[11.5px] text-muted-foreground tabular-nums">{nota}</div>}
    </div>
  );
}

function Pilha({
  partes,
  fina = false,
}: {
  partes: { v: number; cor: string; rotulo: string }[];
  fina?: boolean;
}) {
  const t = partes.reduce((s, p) => s + p.v, 0);
  return (
    <div className={`flex overflow-hidden bg-muted ${fina ? "h-2 rounded" : "h-5 rounded-md"}`}>
      {partes.map((p) => (
        <span
          key={p.rotulo}
          title={`${p.rotulo}: ${fmtNum(p.v)}`}
          className="block h-full"
          style={{ width: `${pct(p.v, t)}%`, background: p.cor }}
        />
      ))}
    </div>
  );
}

function CartaoMarca({ m, total, maior }: { m: MarcaResumo; total: number; maior: number }) {
  const [aberto, setAberto] = useState(false);
  const comRdp = useComRdp();
  const rdp = comRdp ? RDP_REGUA.marcas[m.marca] : undefined;
  const pctRdpNaEscala = rdp != null ? (pct(rdp, RDP_REGUA.estacoes) / 100) * total : null;
  return (
    <button
      type="button"
      onClick={() => setAberto((x) => !x)}
      aria-expanded={aberto}
      className="grid grid-cols-[132px_1fr] items-center gap-x-3.5 gap-y-1.5 rounded-xl border border-border bg-card p-3 text-left"
    >
      <span className="row-span-2 flex h-11 items-center">
        <LogoMarca marca={m.marca} espaco={ESPACO_CARTAO} />
      </span>
      <span className="flex items-baseline gap-2">
        <b className="font-display text-[22px] font-extrabold tabular-nums">{m.estacoes}</b>
        <span className="text-[12px] font-bold text-muted-foreground">
          {m.estacoes === 1 ? "estação" : "estações"} · {fmtNum(pct(m.estacoes, total), 0)}%
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground">
          {!comRdp
            ? ""
            : rdp != null
              ? `RDP ${fmtNum(pct(rdp, RDP_REGUA.estacoes), 0)}%`
              : "não há na RDP"}
        </span>
      </span>
      <span className="relative block h-[7px] rounded bg-muted">
        <span
          className="absolute inset-y-0 left-0 rounded bg-primary"
          style={{ width: `${pct(m.estacoes, maior)}%` }}
        />
        {pctRdpNaEscala != null && (
          <span
            className="absolute -inset-y-[3px] w-[2px] bg-[var(--warning)]"
            style={{ left: `${Math.min(100, pct(pctRdpNaEscala, maior))}%` }}
          />
        )}
      </span>
      <span className="col-span-2 mt-1 flex flex-wrap gap-x-3.5 gap-y-1 border-t border-border pt-2 text-[12px] text-muted-foreground">
        <span>
          <b className="text-foreground">{m.modelos}</b> {m.modelos === 1 ? "modelo" : "modelos"}
        </span>
        <span>
          <b className="text-foreground">{m.linhas.length}</b>{" "}
          {m.linhas.length === 1 ? "linha" : "linhas"}
        </span>
        {SETORES.filter((s) => m.porSetor[s]).map((s) => (
          <span key={s}>
            {CURTO[s]} <b className="text-foreground">{m.porSetor[s]}</b>
          </span>
        ))}
        <span>
          <b className="text-foreground">
            {m.areaM2 > 0 ? `${fmtNum(m.areaM2)} m²` : "sem medida"}
          </b>
        </span>
      </span>
      {aberto && (
        <span className="col-span-2 grid gap-x-4 gap-y-1 border-t border-dashed border-border pt-2 text-[12px] sm:grid-cols-2">
          {m.linhas.map((l) => (
            <span key={l.linha} className="flex justify-between gap-2">
              <span className="truncate">{l.linha}</span>
              <b className="tabular-nums">
                {l.estacoes} un · {l.modelos} mod.
              </b>
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

function SupInf({ d }: { d: ReturnType<typeof detalhar> }) {
  const comRdp = useComRdp();
  const t = d.superiores + d.inferiores;
  if (t === 0) return null;
  const rSup =
    RDP_REGUA.grupos.Peito +
    RDP_REGUA.grupos.Costas +
    RDP_REGUA.grupos.Ombros +
    RDP_REGUA.grupos["Bíceps"] +
    RDP_REGUA.grupos["Tríceps"];
  const rInf = RDP_REGUA.grupos.Pernas + RDP_REGUA.grupos.Panturrilha;
  const ps = pct(d.superiores, t);
  const pr = pct(rSup, rSup + rInf);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <Rotulo>Superiores × inferiores</Rotulo>
      <div className="font-display text-2xl font-extrabold tabular-nums">
        {fmtNum(ps, 0)}% / {fmtNum(100 - ps, 0)}%
      </div>
      <div className="mt-1.5">
        <Pilha
          fina
          partes={[
            { v: d.superiores, cor: "var(--primary)", rotulo: "Superiores" },
            { v: d.inferiores, cor: COR_SETOR.peso_livre, rotulo: "Inferiores" },
          ]}
        />
      </div>
      <p className="mt-1.5 text-[12px] text-muted-foreground">
        {d.superiores} superiores · {d.inferiores} inferiores · {d.multiCore} multi/core
        {comRdp ? ` · RDP ${fmtNum(pr, 0)}% / ${fmtNum(100 - pr, 0)}%` : ""}
      </p>
    </div>
  );
}

function Matriz({ d, grupos }: { d: ReturnType<typeof detalhar>; grupos: string[] }) {
  const marcas = d.marcas.filter((m) => m.porSetor.musculacao).map((m) => m.marca);
  if (grupos.length === 0 || marcas.length < 2) return null;
  const max = Math.max(1, ...grupos.flatMap((g) => marcas.map((m) => d.matriz[g]?.[m] ?? 0)));
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card p-4">
      <Rotulo>Quem cobre o quê · marca × grupo</Rotulo>
      <table className="mt-2 border-separate border-spacing-[3px] text-[12px]">
        <thead>
          <tr>
            <th />
            {marcas.map((m) => (
              <th
                key={m}
                className="px-1.5 text-center text-[11px] font-bold text-muted-foreground"
              >
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grupos.map((g) => (
            <tr key={g}>
              <th className="pr-2 text-left text-[11.5px] font-bold text-muted-foreground">{g}</th>
              {marcas.map((m) => {
                const v = d.matriz[g]?.[m] ?? 0;
                const f = v ? 0.15 + (0.85 * v) / max : 0;
                return (
                  <td
                    key={m}
                    className="h-7 w-16 rounded text-center font-bold tabular-nums"
                    style={{
                      background: v
                        ? `color-mix(in srgb, var(--primary) ${Math.round(f * 100)}%, transparent)`
                        : "var(--muted)",
                      color: f > 0.55 ? "var(--primary-foreground)" : undefined,
                    }}
                  >
                    {v || ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Barra({
  rotulo,
  valor,
  pctValor,
  pctRegua,
}: {
  rotulo: string;
  valor: number;
  pctValor: number;
  pctRegua: number;
}) {
  return (
    <div
      className={`mb-2 grid grid-cols-[120px_1fr_64px] items-center gap-2.5 text-[12px] last:mb-0 ${valor ? "" : "text-muted-foreground"}`}
    >
      <span className="truncate font-semibold">{rotulo}</span>
      <div className="relative h-2 rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary"
          style={{ width: `${Math.min(100, pctValor)}%` }}
        />
        {pctRegua > 0 && (
          <div
            className="absolute -inset-y-[3px] w-[2px] bg-[var(--warning)]"
            style={{ left: `calc(${Math.min(100, pctRegua)}% - 1px)` }}
            title={`Rio das Pedras: ${fmtNum(pctRegua, 0)}%`}
          />
        )}
      </div>
      <span className="text-right font-bold tabular-nums">
        {valor ? `${valor} · ${fmtNum(pctValor, 0)}%` : "—"}
      </span>
    </div>
  );
}

/* ---------------------------------------------------------- aba "Comparar" */

function AbaComparar({
  catalogo,
  gruposMusculares,
  projetoId,
  projetoNome,
  data,
}: {
  catalogo: Map<string, CatalogEquip>;
  gruposMusculares: string[];
  projetoId: string;
  projetoNome: string;
  data: PatioData;
}) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [abertos, setAbertos] = useState<string[]>([]);
  const [imprimindo, setImprimindo] = useState(false);

  // a lista traz só id e nome; o `data` (JSON inteiro) só vem do projeto aberto
  const outros = useQuery({
    queryKey: ["proj_projetos", "lista"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("proj_projetos")
        .select("id, nome")
        .eq("ferramenta", "patio")
        .order("nome")
        .limit(200);
      if (error) throw error;
      return (rows ?? []).map((r) => ({ id: r.id as string, nome: r.nome as string }));
    },
    staleTime: 60 * 1000,
  });

  const dados = useQueries({
    queries: abertos.map((pid) => ({
      queryKey: ["proj_projetos", "data", pid],
      queryFn: async () => {
        const { data: row, error } = await supabase
          .from("proj_projetos")
          .select("id, nome, data")
          .eq("ferramenta", "patio")
          .eq("id", pid)
          .maybeSingle();
        if (error) throw error;
        if (!row) return null;
        return { id: row.id as string, nome: row.nome as string, data: normalizeData(row.data) };
      },
      staleTime: 60 * 1000,
    })),
  });

  const rdp = useRdpItens(true);
  const rdpEstado: Estado = rdp.isError ? "erro" : rdp.data ? "ok" : "carregando";

  const montagens = useMemo<Montagem[]>(() => {
    const out: Montagem[] = [];
    for (const o of data.opcoes) {
      out.push({
        id: `este:${o.id}`,
        nome: o.nome,
        grupo: "Opções deste projeto",
        itens: o.itens,
        estado: "ok",
      });
    }
    for (const q of dados) {
      const p = q.data;
      if (!p || p.id === projetoId) continue;
      for (const o of p.data.opcoes) {
        out.push({
          id: `${p.id}:${o.id}`,
          nome: `${p.nome} · ${o.nome}`,
          grupo: "Opções de outros projetos",
          itens: o.itens,
          estado: "ok",
        });
      }
    }
    out.push({
      id: RDP_MONTAGEM_ID,
      nome: RDP_MONTAGEM_NOME,
      grupo: "Referência",
      itens: rdp.data ?? [],
      estado: rdpEstado,
    });
    return out;
  }, [data.opcoes, dados, projetoId, rdp.data, rdpEstado]);

  const selecionadas = montagens.filter((m) => marcadas.includes(m.id));

  const analises = useMemo(
    () =>
      selecionadas.map((m) => ({
        montagem: m,
        a: analisar(linhasDe(m.itens, catalogo), gruposMusculares),
      })),
    [selecionadas, catalogo, gruposMusculares],
  );

  const ok = useMemo(() => analises.filter((x) => x.montagem.estado === "ok"), [analises]);

  const exclusivos = useMemo(() => {
    const conta = new Map<string, number>();
    for (const { a } of ok) for (const k of a.chaves) conta.set(k, (conta.get(k) ?? 0) + 1);
    return ok.map(({ montagem, a }) => ({
      id: montagem.id,
      nome: montagem.nome,
      modelos: [...a.chaves]
        .filter((k) => conta.get(k) === 1)
        .map((k) => catalogo.get(k)?.nome ?? `fora do catálogo (${k})`)
        .sort((x, y) => x.localeCompare(y, "pt-BR")),
    }));
  }, [ok, catalogo]);

  const exclusivosPorId = useMemo(
    () => new Map(exclusivos.map((e) => [e.id, e.modelos.length])),
    [exclusivos],
  );

  const marcasUnion = useMemo(() => {
    const s = new Set<string>();
    for (const { a } of ok) for (const m of Object.keys(a.marcasQtd)) s.add(m);
    return [...s].sort((x, y) => x.localeCompare(y, "pt-BR"));
  }, [ok]);

  const gruposUnion = useMemo(() => {
    const s = new Set<string>();
    for (const { a } of ok) for (const g of Object.keys(a.grupos)) s.add(g);
    return [...s].sort((x, y) => x.localeCompare(y, "pt-BR"));
  }, [ok]);

  type L = { rotulo: string; nums: (number | null)[]; fmt: (n: number) => string };
  const linhasTab: L[] = useMemo(() => {
    const n = (f: (a: Analise) => number) =>
      analises.map(({ a, montagem }) => (montagem.estado === "ok" ? f(a) : null));
    const inteiro = (v: number) => fmtNum(v);
    const m2 = (v: number) => `${fmtNum(v, 0)} m²`;
    const out: L[] = [
      { rotulo: "Estações", nums: n((a) => a.estacoes), fmt: inteiro },
      { rotulo: "Modelos distintos", nums: n((a) => a.modelos), fmt: inteiro },
      { rotulo: "Marcas", nums: n((a) => a.marcas), fmt: inteiro },
      { rotulo: "Salão pedido", nums: n((a) => a.salaoM2), fmt: m2 },
      { rotulo: "Área física", nums: n((a) => a.areaFisicaM2), fmt: (v) => `${fmtNum(v, 1)} m²` },
    ];
    for (const s of SETORES) {
      out.push({ rotulo: SETOR_LABEL[s], nums: n((a) => a.setor[s] ?? 0), fmt: inteiro });
    }
    for (const g of gruposUnion) {
      out.push({ rotulo: g, nums: n((a) => a.grupos[g] ?? 0), fmt: inteiro });
    }
    for (const m of marcasUnion) {
      out.push({ rotulo: m, nums: n((a) => a.marcasQtd[m] ?? 0), fmt: inteiro });
    }
    out.push({
      rotulo: "Modelos exclusivos",
      nums: analises.map(({ montagem }) =>
        montagem.estado === "ok" ? (exclusivosPorId.get(montagem.id) ?? 0) : null,
      ),
      fmt: inteiro,
    });
    return out;
  }, [analises, gruposUnion, marcasUnion, exclusivosPorId]);

  const colunas = analises.map((x) => x.montagem);

  const vazio = (m: Montagem) =>
    m.estado === "carregando" ? "carregando…" : "não foi possível carregar";

  const celula = (l: L, i: number) =>
    l.nums[i] == null ? vazio(colunas[i]) : l.fmt(l.nums[i] as number);

  const textoComparacao = () => {
    const linhas = [
      `Comparação de pátios — ${hojeTexto()}`,
      ["Indicador", ...colunas.map((c) => c.nome)].join(" | "),
      ...linhasTab.map((l) => [l.rotulo, ...l.nums.map((_, i) => celula(l, i))].join(" | ")),
      "",
      ...exclusivos.map(
        (e) => `Só em ${e.nome}: ${e.modelos.length ? e.modelos.join(", ") : "nada exclusivo"}`,
      ),
    ];
    return linhas.join("\n");
  };

  const imprimir = () => {
    setImprimindo(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setImprimindo(false), 400);
    }, 120);
  };

  const grupos = ["Opções deste projeto", "Opções de outros projetos", "Referência"];

  const alternar = (id: string) =>
    setMarcadas((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="space-y-5">
      {grupos.map((g) => {
        const lista = montagens.filter((m) => m.grupo === g);
        const eOutros = g === "Opções de outros projetos";
        if (!lista.length && !eOutros) return null;
        return (
          <section key={g}>
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
              {g === "Referência" ? "Rio das Pedras" : g}
            </div>
            {eOutros && (
              <ul className="mt-2 rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
                {(outros.data ?? [])
                  .filter((p) => p.id !== projetoId)
                  .map((p) => {
                    const aberto = abertos.includes(p.id);
                    const carregando = aberto && !dados.find((q) => q.data?.id === p.id)?.data;
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setAbertos((prev) =>
                              prev.includes(p.id)
                                ? prev.filter((x) => x !== p.id)
                                : [...prev, p.id],
                            )
                          }
                          className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
                        >
                          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                            {p.nome}
                          </span>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {aberto ? (carregando ? "carregando…" : "opções abaixo") : "abrir"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
            {lista.length > 0 && (
              <ul className="mt-2 rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
                {lista.map((m) => {
                  const on = marcadas.includes(m.id);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => alternar(m.id)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
                      >
                        <span
                          className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                            on
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border"
                          }`}
                        >
                          {on && <Check className="size-3" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                          {m.nome}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {m.estado === "ok"
                            ? `${m.itens.reduce((s, i) => s + i.qtd, 0)} est.`
                            : vazio(m)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {analises.length < 2 ? (
        <p className="text-[12px] text-muted-foreground">
          Marque duas ou mais montagens para ver a tabela.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="bg-muted/40">
                  <th className="text-left px-3 py-2 font-semibold">Indicador</th>
                  {colunas.map((c) => (
                    <th key={c.id} className="text-right px-3 py-2 font-semibold whitespace-nowrap">
                      {c.nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhasTab.map((l) => {
                  const validos = l.nums.filter((v): v is number => v != null);
                  const max = validos.length ? Math.max(...validos) : 0;
                  const min = validos.length ? Math.min(...validos) : 0;
                  return (
                    <tr key={l.rotulo} className="border-t border-border">
                      <td className="px-3 py-1.5 text-muted-foreground">{l.rotulo}</td>
                      {l.nums.map((v, i) => (
                        <td
                          key={colunas[i].id}
                          className={`px-3 py-1.5 text-right tabular-nums font-semibold ${
                            v == null
                              ? "text-[var(--warning)] font-normal"
                              : max !== min && v === max
                                ? "text-primary"
                                : max !== min && v === min
                                  ? "text-muted-foreground"
                                  : ""
                          }`}
                        >
                          {celula(l, i)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3">
            {exclusivos.map((e) => (
              <div key={e.id} className="rounded-xl border border-border bg-card p-3">
                <div className="text-[12px] font-semibold">Só em {e.nome}</div>
                <div className="mt-1 text-[12px] text-muted-foreground">
                  {e.modelos.length ? e.modelos.join(" · ") : "nada exclusivo"}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={imprimir}>
              <Printer className="size-4" /> Exportar em PDF
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={async () => {
                const copiou = await copiar(textoComparacao());
                toast[copiou ? "success" : "error"](copiou ? "Copiado." : "Não deu para copiar.");
              }}
            >
              <Copy className="size-4" /> Copiar como texto
            </Button>
          </div>

          {imprimindo && (
            <PrintRoot>
              <ComparacaoPrint
                titulo={projetoNome}
                colunas={colunas.map((c) => c.nome)}
                linhas={linhasTab.map((l) => ({
                  rotulo: l.rotulo,
                  valores: l.nums.map((_, i) => celula(l, i)),
                }))}
                exclusivos={exclusivos}
                data={hojeTexto()}
              />
            </PrintRoot>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------
 * Cartões clicáveis da composição (01/12/2026, mockup aprovado:
 * claude.ai/artifact/Nk2Zeuifmn2D2SSPTXGzNR#artboard-Cartoes).
 * «Musculação» aqui é o sentido AMPLO do Gustavo: tudo que não é cardio
 * (bateria + anilheiro + bancos, racks e equipamentos). Onde a tela fala só
 * das máquinas do setor musculação do Care, diz «máquinas de musculação».
 * ---------------------------------------------------------------------- */
function CartoesComposicao({ c }: { c: ReturnType<typeof compor> }) {
  const [aberto, setAberto] = useState<0 | 1 | 2>(0);
  const comRdp = useComRdp();
  const t = c.porTipo;
  const forca = TIPOS.filter((x) => x !== "cardio").reduce((s, x) => s + t[x].estacoes, 0);
  const cardio = t.cardio.estacoes;
  const rdpForca = RDP_REGUA.estacoes - (RDP_REGUA.tipo.cardio ?? 0);
  const rdpCardio = RDP_REGUA.tipo.cardio ?? 0;
  const bat = t.bateria.estacoes;
  const anil = t.anilheiro.estacoes;
  const rdpBat = RDP_REGUA.tipo.bateria;
  const rdpAnil = RDP_REGUA.tipo.anilheiro;
  const par = (a: number, b: number) =>
    `${fmtNum(pct(a, a + b), 0)} / ${fmtNum(100 - pct(a, a + b), 0)}`;

  const dentro = TIPOS.filter(
    (x) => x !== "cardio" && (t[x].estacoes > 0 || (comRdp && (RDP_REGUA.tipo[x] ?? 0) > 0)),
  );

  return (
    <div className="space-y-3">
      <p className="text-[12.5px] text-muted-foreground">
        Musculação = bateria + anilheiro + bancos, racks e equipamentos. Clique num cartão para
        abrir o detalhe.
      </p>
      <Cartao
        aberto={aberto === 1}
        onAlternar={() => setAberto(aberto === 1 ? 0 : 1)}
        titulo="Musculação × Cardio"
        grande={forca + cardio ? par(forca, cardio) : "—"}
        sub={`${forca} × ${cardio}${comRdp ? ` · RDP ${par(rdpForca, rdpCardio)}` : ""}`}
        a={{
          v: forca,
          rotulo: `Musculação ${forca}`,
          cor: COR_TIPO.bateria,
          texto: "text-primary-foreground",
        }}
        b={{
          v: cardio,
          rotulo: `Cardio ${cardio}`,
          cor: COR_TIPO.cardio,
          texto: "text-foreground",
        }}
        rdp={[rdpForca, rdpCardio]}
      >
        <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
          Dentro da musculação ({forca})
        </div>
        <div className="mt-3 space-y-2.5">
          {dentro.map((x) => (
            <div
              key={x}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[220px_1fr_170px]"
            >
              <span className="flex items-center gap-2 text-[14px] font-bold">
                <span
                  className="inline-block h-3 w-3 rounded-sm"
                  style={{ background: COR_TIPO[x] }}
                />
                {x === "peso_livre" ? "Bancos, racks e equip." : TIPO_LABEL[x]}
              </span>
              <span className="order-3 col-span-2 h-4 overflow-hidden rounded bg-muted sm:order-none sm:col-span-1">
                <span
                  className="block h-full"
                  style={{ width: `${pct(t[x].estacoes, forca)}%`, background: COR_TIPO[x] }}
                />
              </span>
              <span className="text-right text-[13.5px] tabular-nums sm:text-left">
                <b>
                  {t[x].estacoes} · {fmtNum(pct(t[x].estacoes, forca), 0)}%
                </b>{" "}
                {comRdp && (
                  <span className="text-muted-foreground">
                    · RDP {fmtNum(pct(RDP_REGUA.tipo[x] ?? 0, rdpForca), 0)}%
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </Cartao>

      {bat + anil > 0 && (
        <Cartao
          aberto={aberto === 2}
          onAlternar={() => setAberto(aberto === 2 ? 0 : 2)}
          titulo="Bateria de peso × Anilheiro"
          grande={par(bat, anil)}
          sub={`${bat} × ${anil}${comRdp ? ` · RDP ${par(rdpBat, rdpAnil)}` : ""}`}
          a={{
            v: bat,
            rotulo: `Bateria ${bat}`,
            cor: COR_TIPO.bateria,
            texto: "text-primary-foreground",
          }}
          b={{
            v: anil,
            rotulo: `Anilheiro ${anil}`,
            cor: COR_TIPO.anilheiro,
            texto: "text-[var(--cor-anilheiro-texto,#fff)]",
          }}
          rdp={[rdpBat, rdpAnil]}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
              Por grupo muscular
            </span>
            {comRdp && (
              <span className="text-[12px] text-muted-foreground">
                <span className="mr-1.5 inline-block h-3.5 w-[3px] bg-[var(--warning)] align-[-2px]" />
                onde está a Rio das Pedras
              </span>
            )}
          </div>
          <div className="mt-3 space-y-2.5">
            {GRUPOS_CARGA.map((g) => {
              const x = c.cargaPorGrupo[g.nome];
              const r = comRdp ? RDP_REGUA.cargaPorGrupo[g.nome] : undefined;
              const tot = x.bateria + x.anilheiro;
              const pA = pct(x.anilheiro, tot);
              const pR = r ? pct(r.anilheiro, r.bateria + r.anilheiro) : null;
              const longe = tot > 0 && pR != null && Math.abs(pA - pR) >= 10;
              return (
                <div
                  key={g.nome}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[220px_1fr_170px]"
                >
                  <span className="text-[14px] font-bold">{g.nome}</span>
                  {tot > 0 ? (
                    <span className="relative order-3 col-span-2 flex h-6 overflow-hidden rounded-md text-[12px] font-extrabold tabular-nums sm:order-none sm:col-span-1">
                      <span
                        className="flex items-center pl-2 text-primary-foreground"
                        style={{ width: `${pct(x.bateria, tot)}%`, background: COR_TIPO.bateria }}
                      >
                        {x.bateria || ""}
                      </span>
                      <span
                        className="flex flex-1 items-center justify-end pr-2 text-[var(--cor-anilheiro-texto,#fff)]"
                        style={{ background: COR_TIPO.anilheiro }}
                      >
                        {x.anilheiro || ""}
                      </span>
                      {pR != null && (
                        <span
                          className="absolute inset-y-0 w-[3px] bg-[var(--warning)]"
                          style={{ left: `${100 - pR}%` }}
                        />
                      )}
                    </span>
                  ) : (
                    <span className="order-3 col-span-2 text-[12.5px] text-muted-foreground sm:order-none sm:col-span-1">
                      nenhuma máquina
                    </span>
                  )}
                  <span
                    className={`text-right text-[13px] sm:text-left ${longe ? "font-extrabold text-[var(--warning)]" : "text-muted-foreground"}`}
                  >
                    {tot > 0 ? `${fmtNum(pA, 0)}% anilheiro` : ""}
                    {pR != null ? ` · RDP ${fmtNum(pR, 0)}%` : ""}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Máquinas que trabalham o grupo: uma máquina conta em cada grupo. Braços = bíceps +
            tríceps.
          </p>
        </Cartao>
      )}
    </div>
  );
}

function Cartao({
  aberto,
  onAlternar,
  titulo,
  grande,
  sub,
  a,
  b,
  rdp,
  children,
}: {
  aberto: boolean;
  onAlternar: () => void;
  titulo: string;
  grande: string;
  sub: string;
  a: { v: number; rotulo: string; cor: string; texto: string };
  b: { v: number; rotulo: string; cor: string; texto: string };
  rdp: [number, number];
  children: React.ReactNode;
}) {
  const pa = pct(a.v, a.v + b.v);
  const pr = pct(rdp[0], rdp[0] + rdp[1]);
  const comRdp = useComRdp();
  return (
    <div
      className={`overflow-hidden rounded-2xl border-2 bg-card ${aberto ? "border-primary" : "border-border"}`}
    >
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={aberto}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 px-5 py-4 text-left sm:grid-cols-[220px_1fr_auto]"
      >
        <span className="flex flex-col">
          <span className="text-[15px] font-extrabold">{titulo}</span>
          <span className="font-display text-[32px] font-extrabold leading-tight tabular-nums">
            {grande}
          </span>
          <span className="text-[12.5px] text-muted-foreground tabular-nums">{sub}</span>
        </span>
        <span className="order-3 col-span-2 flex flex-col gap-2 sm:order-none sm:col-span-1">
          <span className="flex h-9 overflow-hidden rounded-lg text-[13px] font-extrabold tabular-nums">
            {a.v > 0 && (
              <span
                className={`flex items-center truncate pl-3 ${a.texto}`}
                style={{ width: `${pa}%`, background: a.cor }}
              >
                {a.rotulo}
              </span>
            )}
            {b.v > 0 && (
              <span
                className={`flex flex-1 items-center truncate pl-3 ${b.texto}`}
                style={{ background: b.cor }}
              >
                {b.rotulo}
              </span>
            )}
          </span>
          {comRdp && (
            <span className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
              <span className="w-8">RDP</span>
              <span className="flex h-2 flex-1 overflow-hidden rounded">
                <span style={{ width: `${pr}%`, background: a.cor }} />
                <span className="flex-1" style={{ background: b.cor }} />
              </span>
            </span>
          )}
        </span>
        <span
          className={`flex size-11 items-center justify-center rounded-xl bg-muted transition-transform ${aberto ? "rotate-180" : ""}`}
        >
          <ChevronDown className="size-5" />
        </span>
      </button>
      {aberto && <div className="border-t border-border px-5 py-4">{children}</div>}
    </div>
  );
}
