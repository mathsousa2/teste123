import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { metros, n, reais, type Estudo, type LinhaTermometro } from "@/lib/tools/estudoPonto";
import {
  compararCriterios,
  distanciaM,
  frasePorque,
  type BaseMarcas,
  type LinhaComparacao,
  type PerfilMarca,
  faixasDeTicket,
  montarBase,
  parecidasDaMarca,
  perfilMarca,
  referencia,
  termometroMarcas,
  type NotaMarca,
  type TesteMarca,
  type UnidadeMarca,
} from "@/lib/tools/termometroMarcas";

const RAIO_TICKET_M = 4000;

/**
 * Termômetro de marcas (interno) — fechado por padrão. Nota 0–100 POR MARCA (independente: um ponto pode servir a várias),
 * a lista de unidades de cada marca da mais parecida para a menos parecida, o teste de acerto e o ticket da região.
 */
export function TermometroMarcasTela({ r, aberto, abrir, dados, carregando, erro, gavioes }: {
  r: Estudo; aberto: boolean; abrir: (v: boolean) => void; dados: { unidades: UnidadeMarca[]; testes: Record<string, TesteMarca> } | null; carregando: boolean; erro: Error | null;
  /** linhas do Termômetro Gaviões (check-ins/ativos) — para mostrar o desempenho ao lado das Gaviões parecidas */
  gavioes: LinhaTermometro[] | null;
}) {
  const [marca, setMarca] = useState<string | null>(null);
  const unidades = dados?.unidades ?? null;
  const calc = useMemo(() => {
    if (!dados?.unidades.length) return null;
    const base = montarBase(dados.unidades);
    return { base, ref: referencia(base), testes: dados.testes };
  }, [dados]);

  if (!aberto) {
    return (
      <div className="-mt-2">
        <Button size="sm" variant="outline" onClick={() => abrir(true)}>Termômetro de marcas (interno)</Button>
      </div>
    );
  }

  const ponto = { lat: r.parametros.lat, lon: r.parametros.lon };
  const perfil = perfilMarca(r);
  const t = calc ? termometroMarcas(ponto, perfil, calc.base, calc.ref, calc.testes) : null;
  const precos = (unidades ?? [])
    .filter((u) => !u.corporativa && u.preco_min != null && distanciaM(ponto, u) <= RAIO_TICKET_M)
    .map((u) => ({ rede: u.rede, preco: u.preco_min as number }));
  const ticket = faixasDeTicket(precos);
  const comparavel = r.parametros.tipo === "raio" && r.parametros.valor === 1500;

  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-[15px]">Termômetro de marcas <span className="text-muted-foreground font-normal text-[12px]">· interno</span></h2>
          <p className="text-[12px] text-muted-foreground">
            O quanto este ponto se parece com os lugares onde cada rede já está. Cada marca tem a sua nota — um ponto pode servir a várias.
            Mede «parecido com», não «vai dar certo».
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => abrir(false)}>Fechar</Button>
      </div>

      {erro ? <p className="mt-2 text-sm text-destructive">{erro.message}</p> : carregando && !t ? <p className="text-sm text-muted-foreground mt-2">Carregando…</p> : t ? (
        <div className="mt-3 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            {t.notas.map((m) => (
              <LinhaMarca key={m.rede} m={m} aberta={marca === m.rede} alternar={() => setMarca(marca === m.rede ? null : m.rede)}>
                {marca === m.rede && calc ? (
                  <ListaParecidas
                    lista={parecidasDaMarca(ponto, perfil, calc.base, m.rede).slice(0, 8)}
                    gavioes={m.rede === "Gaviões" ? gavioes : null}
                    perfilPonto={perfil}
                    base={calc.base}
                  />
                ) : null}
              </LinhaMarca>
            ))}
          </div>

          <p className="text-[13px]">
            <span className="text-muted-foreground">Convivência — a até 500 m deste ponto: </span>
            {t.conviv.volume || t.conviv.premium
              ? `${n(t.conviv.volume)} academia${t.conviv.volume === 1 ? "" : "s"} de rede de volume e ${n(t.conviv.premium)} premium.`
              : "nenhuma academia de rede."}
            <span className="text-muted-foreground"> Fica fora da nota — compare com a convivência de cada marca acima (ex.: a Nation tem academia de volume a até 500 m em todas as unidades).</span>
          </p>

          <div>
            <p className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground mb-1">Ticket da região — redes a até {metros(RAIO_TICKET_M)}</p>
            {ticket.faixas.length ? (
              <>
                {ticket.faixas.map((f) => (
                  <div key={f.nome} className="flex items-baseline justify-between gap-3 text-[13px] py-0.5">
                    <span>{f.nome[0].toUpperCase() + f.nome.slice(1)} <span className="text-muted-foreground">· {f.redes.join(", ")} · {n(f.n)} unidade{f.n === 1 ? "" : "s"}</span></span>
                    <span className="font-medium whitespace-nowrap">{f.de === f.ate ? reais(f.de) : `${reais(f.de)} a ${reais(f.ate)}`} · mediana {reais(f.mediana)}</span>
                  </div>
                ))}
                {ticket.vao ? (
                  <p className="text-[13px] mt-1">Vão de preço: nenhuma rede entre <strong>{reais(ticket.vao[0])}</strong> e <strong>{reais(ticket.vao[1])}</strong>.</p>
                ) : null}
              </>
            ) : <p className="text-[13px] text-muted-foreground">Nenhuma rede com preço a até {metros(RAIO_TICKET_M)}.</p>}
          </div>

          <p className="text-[11px] text-muted-foreground">
            {comparavel ? "" : "As unidades foram medidas com raio de 1,5 km; esta área é outra, então as notas são aproximadas. "}
            Base: {n(t.nPontos)} unidades de rede da Grande SP (perfil da região num raio de 1,5 km: moradores, renda, classes, empregos,
            academias, metrô/trem e shopping). Nota 90 = mais parecido com a marca do que 90% desses pontos. Teste de acerto: cada unidade
            real é escondida e recebe a nota de cada marca. As premium (Bio Ritmo, Bodytech) ficam em lugares diferentes e o perfil as separa;
            as de volume dividem os mesmos lugares — nota alta numa não exclui a outra. A convivência fica fora da nota (com ela dentro, a
            separação caiu de 61% para 58%) e aparece ao lado. Bio Ritmo corporativas (dentro de empresas) ficam fora. Marcas com menos
            de 10 unidades (ex.: Nation) não ganham nota — só a comparação unidade a unidade; completar com marca parecida foi testado
            e não passou (ajudou a Bio Ritmo, atrapalhou a Bodytech). Nas Gaviões, o perfil da região não acompanhou os check-ins
            (medido em 26/11/2026): parecido não é garantia de resultado.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function veredito(separacao: number): string {
  if (separacao >= 75) return "separa bem";
  if (separacao >= 60) return "separa pouco";
  return "não separa (a marca está no mesmo tipo de lugar que as outras redes de volume)";
}

function LinhaMarca({ m, aberta, alternar, children }: { m: NotaMarca; aberta: boolean; alternar: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border">
      <button type="button" onClick={alternar} className="w-full text-left px-3 py-2 flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display font-bold text-[14px]">
            {m.rede} <span className="text-[11px] font-normal text-muted-foreground">· {m.premium ? "premium" : "volume"} · {n(m.n)} unidades</span>
          </span>
          <span className="font-display font-bold tabular-nums">{m.nota != null ? m.nota : "—"}</span>
        </div>
        {m.nota != null ? (
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${m.nota}%` }} />
          </div>
        ) : null}
        <span className="text-[11px] text-muted-foreground">
          {m.poucas && m.nota == null
            ? `Só ${n(m.n)} unidade${m.n === 1 ? "" : "s"} na Grande SP — sem nota; abra para comparar com cada uma.`
            : m.poucas
            ? `Base pequena: ${n(m.n)} unidade${m.n === 1 ? "" : "s"} na Grande SP — a nota usa ${Math.round(m.peso * 100)}% as unidades da marca e ${100 - Math.round(m.peso * 100)}% o segmento ${m.premium ? "premium" : "de volume"} (o peso da marca cresce sozinho conforme ela abre unidades). Abra para comparar com cada uma.`
            : m.teste
              ? `Teste de acerto: ${veredito(m.teste.separacao)} — uma unidade real da marca tira nota maior que uma de outra rede em ${m.teste.separacao}% das comparações (50% = sorteio).`
              : null}
          {` ${m.conviv.volume}% das unidades têm academia de rede de volume a até 500 m; ${m.conviv.premium}% têm premium.`}
          {aberta ? "" : " Abrir unidades ›"}
        </span>
      </button>
      {aberta ? <div className="px-3 pb-3">{children}</div> : null}
    </div>
  );
}

function ListaParecidas({ lista, gavioes, perfilPonto, base }: { lista: ReturnType<typeof parecidasDaMarca>; gavioes: LinhaTermometro[] | null; perfilPonto: PerfilMarca; base: BaseMarcas }) {
  const [aberta, setAberta] = useState<number | null>(null);
  // desempenho das Gaviões (check-ins/ativos): casa pela posição, até 150 m
  const desempenho = (u: { lat: number; lon: number }) => gavioes?.find((g) => distanciaM(u, g) <= 150) ?? null;
  return (
    <div className="flex flex-col">
      <p className="text-[11px] tracking-[0.12em] uppercase text-muted-foreground mb-1">Da mais parecida para a menos parecida</p>
      {lista.map((u) => {
        const g = desempenho(u);
        const linhas = compararCriterios(perfilPonto, u.perfil, base);
        const vendo = aberta === u.id;
        return (
          <div key={u.id} className="py-1.5 border-b border-border/50 last:border-0">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span>
                {u.unidade} <span className="text-muted-foreground">· {metros(u.distanciaKm * 1000)}{u.preco_min != null ? ` · ${reais(u.preco_min)}` : ""}</span>
              </span>
              <span className="whitespace-nowrap">
                {g?.checkins != null ? <span className="text-muted-foreground">{n(g.checkins)} check-ins{g.ativos != null ? ` · ${n(g.ativos)} ativos` : ""} · </span> : null}
                <strong>{u.semelhanca}%</strong> parecida
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-[12px] text-muted-foreground">
              <span>{frasePorque(linhas)}</span>
              <button type="button" className="font-medium underline underline-offset-2 whitespace-nowrap" onClick={() => setAberta(vendo ? null : u.id)}>
                {vendo ? "fechar ▴" : "ver comparação ▾"}
              </button>
            </div>
            {vendo ? <TabelaComparacao linhas={linhas} nBase={base.unidades.length} /> : null}
          </div>
        );
      })}
    </div>
  );
}

function valorCriterio(l: LinhaComparacao, v: number | null): string {
  if (v == null) return l.chave === "d_trilho" || l.chave === "d_shopping" ? "nenhum perto" : "—";
  if (l.chave === "renda_pc") return reais(v);
  if (l.chave === "pct_b2" || l.chave === "pct_a") return `${Math.round(v)}%`;
  if (l.chave === "d_trilho" || l.chave === "d_shopping") return v >= 3000 ? "3 km ou mais" : metros(v);
  return n(Math.round(v));
}

const SIMBOLO: Record<LinhaComparacao["grau"], { s: string; t: string }> = {
  igual: { s: "≈", t: "quase igual" },
  proximo: { s: "~", t: "próximo" },
  diferente: { s: "≠", t: "diferente" },
};

function TabelaComparacao({ linhas, nBase }: { linhas: LinhaComparacao[]; nBase: number }) {
  return (
    <table className="mt-2 w-full text-[12px] border-collapse">
      <thead>
        <tr className="text-muted-foreground text-left">
          <th className="font-medium py-1 pr-3">Critério (raio 1,5 km)</th>
          <th className="font-medium py-1 pr-3 text-right">Este ponto</th>
          <th className="font-medium py-1 pr-3 text-right">Unidade</th>
          <th className="font-medium py-1 text-center w-8" />
        </tr>
      </thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.chave} className="border-t border-border/50">
            <td className="py-1 pr-3">{l.rotulo}</td>
            <td className="py-1 pr-3 text-right tabular-nums">{valorCriterio(l, l.ponto)}</td>
            <td className="py-1 pr-3 text-right tabular-nums">{valorCriterio(l, l.unidade)}</td>
            <td className={`py-1 text-center font-bold ${l.grau === "diferente" ? "text-destructive" : l.grau === "igual" ? "text-primary" : "text-muted-foreground"}`} title={SIMBOLO[l.grau].t}>
              {SIMBOLO[l.grau].s}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={4} className="pt-1 text-[11px] text-muted-foreground">
            ≈ quase igual · ~ próximo · ≠ diferente — medido na mesma régua da nota (desvios em relação às {n(nBase)} unidades de rede).
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
