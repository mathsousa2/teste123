import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Building2, Car, Store } from "lucide-react";
import { usePeriod } from "@/components/app/PeriodContext";
import { listExtras } from "@/lib/finance/extras.functions";
import { listCustomRows } from "@/lib/finance/custom-rows.functions";
import { listUnits } from "@/lib/finance/entries.functions";
import { ocupacaoDosImoveis } from "@/lib/m4/imoveis.functions";
import { montarOcupacao, type LinhaOcupacao } from "@/lib/finance/ocupacao";
import { MONTHS } from "@/lib/finance/schema";
import { IptuAConfirmar } from "./IptuAConfirmar";

/**
 * Cadastros › Despesas de Ocupação › Por imóvel (Gustavo 10/12, passo 6 — mockup /contas/tela-teste-imoveis).
 * Só leitura: os valores vêm dos cadastros de Locações, IPTUs e Outras fixas; editar continua nas subabas.
 */

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";
const AVISO = { background: "color-mix(in srgb, var(--warning) 22%, var(--card))" };

function Linha({ l }: { l: LinhaOcupacao }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 flex-wrap">
      <div>
        <div className="text-sm font-semibold">
          {l.titulo}
          {l.noAcordo === true && <span className="ml-2 rounded-md px-1.5 py-0.5 text-[10px] bg-card text-foreground">{l.rotuloAcordo} no Acordo</span>}
          {l.noAcordo === false && (
            <span className="ml-2 rounded-md px-1.5 py-0.5 text-[10px] text-foreground" style={AVISO}>
              Sem {l.rotuloAcordo} no M4 Acordo
            </span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground">{l.detalhe}</div>
      </div>
      <div className="font-mono tabular-nums text-sm">
        {l.valor == null ? (
          <span className="text-muted-foreground text-[11px] font-sans">{l.chave === "energia" || l.chave === "agua" ? "no lançamento" : "—"}</span>
        ) : (
          <>
            {brl(l.valor)}
            <span className="text-[11px] text-muted-foreground font-sans">{l.por === "ano" ? " no ano" : "/mês"}</span>
          </>
        )}
      </div>
    </div>
  );
}

export function OcupacaoPorImovel({ irPara }: { irPara: (aba: "locacao" | "iptu") => void }) {
  const period = usePeriod();
  const unit = period.unit === "ALL" ? null : period.unit;
  const fetchExtras = useServerFn(listExtras);
  const fetchRows = useServerFn(listCustomRows);
  const fetchUnits = useServerFn(listUnits);
  const fetchImoveis = useServerFn(ocupacaoDosImoveis);
  const units = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });
  const extras = useQuery({ queryKey: ["extras", unit], queryFn: () => fetchExtras({ data: { unitId: unit } }), staleTime: 10_000, enabled: !!unit });
  const rows = useQuery({ queryKey: ["customRows", unit], queryFn: () => fetchRows({ data: { unitId: unit } }), staleTime: 30_000, enabled: !!unit });
  const imoveis = useQuery({ queryKey: ["ocupacaoDosImoveis", unit], queryFn: () => fetchImoveis({ data: { unitId: unit as string } }), staleTime: 0, retry: false, enabled: !!unit });

  if (!unit)
    return (
      <div className="space-y-4">
        <IptuAConfirmar />
        <div className="text-sm text-muted-foreground">Selecione uma unidade específica no topo para ver as despesas de ocupação por imóvel.</div>
      </div>
    );
  if (extras.isLoading || rows.isLoading || imoveis.isLoading) return <div className="text-sm text-muted-foreground">Carregando…</div>;
  if (extras.isError || rows.isError || imoveis.isError || !extras.data || !rows.data || !imoveis.data) {
    return <div className="text-sm text-muted-foreground">Não consegui ler os imóveis ou os cadastros. Não é «não tem» — é «não sei». Recarregue a página.</div>;
  }
  const nomeUnidade = units.data?.find((u) => u.id === unit)?.name ?? unit;
  const { cartoes, semImovel } = montarOcupacao(imoveis.data, extras.data, rows.data, period.year, period.month);
  const totalAluguel = cartoes.reduce((a, c) => a + c.aluguelMes, 0);
  const totalIptu = cartoes.reduce((a, c) => a + (c.iptuAno ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-base font-semibold">Despesas de Ocupação · {nomeUnidade}</h3>
          <p className="text-[11px] text-muted-foreground">
            O mesmo grupo do DRE, «(–) Ocupação e estrutura». Aluguel, IPTU, condomínio, energia, água e seguro são por imóvel. Valores de {MONTHS[period.month]}/{period.year}.
          </p>
        </div>
        <div className="flex gap-6">
          <div>
            <div className={ROTULO}>Aluguel no mês</div>
            <div className="font-mono tabular-nums text-sm font-semibold">{brl(totalAluguel)}</div>
          </div>
          <div>
            <div className={ROTULO}>IPTU do ano</div>
            <div className="font-mono tabular-nums text-sm font-semibold">{brl(totalIptu)}</div>
          </div>
        </div>
      </div>

      <IptuAConfirmar />

      {cartoes.length === 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm">Esta unidade ainda não tem imóveis cadastrados.</p>
          <p className="text-[11px] text-muted-foreground">Os imóveis se cadastram em Configurações › Unidades › Imóveis; aqui aparece um cartão para cada um.</p>
        </section>
      )}

      {cartoes.map((c) => {
        const Ic = c.imovel.nome.startsWith("Estacionamento") ? Car : c.imovel.principal ? Building2 : Store;
        return (
          <section key={c.imovel.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex gap-3 items-start">
                <span className="size-9 rounded-lg bg-muted inline-flex items-center justify-center">
                  <Ic className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-display text-base font-extrabold tracking-tight">{c.imovel.nome}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {[c.imovel.regime ?? "regime não informado", c.imovel.status ?? "status não informado", c.imovel.endereco ?? "sem endereço"].join(" · ")}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className={ROTULO}>Aluguel + IPTU por mês</div>
                <div className="font-mono tabular-nums text-base font-semibold">{brl(c.porMes)}</div>
                <div className="text-[11px] text-muted-foreground font-mono tabular-nums">
                  {c.porM2 != null && c.imovel.areaConstruidaM2 != null
                    ? `${brl(c.porM2)}/m² · ${c.imovel.areaConstruidaM2.toLocaleString("pt-BR")} m² construídos`
                    : "sem área na ficha do imóvel"}
                </div>
              </div>
            </div>
            <div className="divide-y divide-border rounded-xl bg-muted/40">
              {c.linhas.map((l) => (
                <Linha key={l.chave} l={l} />
              ))}
            </div>
            <div className="flex gap-2 flex-wrap">
              <button type="button" onClick={() => irPara("locacao")} className="px-3 py-1.5 text-xs font-semibold rounded-md border border-border hover:bg-muted">
                Gerenciar aluguel
              </button>
              <button type="button" onClick={() => irPara("iptu")} className="px-3 py-1.5 text-xs font-semibold rounded-md border border-border hover:bg-muted">
                Gerenciar IPTU
              </button>
            </div>
          </section>
        );
      })}

      {semImovel.length > 0 && (
        <section className="rounded-2xl border border-dashed border-border p-4 space-y-1">
          <div className="text-sm font-semibold">Sem imóvel</div>
          {semImovel.map((e) => (
            <div key={e.id} className="text-[11px] text-muted-foreground">
              {e.kind === "locacao" ? "Locação" : "IPTU"} · {e.label} — escolha o imóvel ao editar o cadastro.
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
