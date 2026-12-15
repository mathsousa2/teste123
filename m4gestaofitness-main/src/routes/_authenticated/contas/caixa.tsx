import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { CloudCheck, CloudOff, Lock } from "lucide-react";
import { usePeriod } from "@/components/app/PeriodContext";
import { KpiCard } from "@/components/app/KpiCard";
import { Button } from "@/components/ui/button";
import { Faixa } from "@/components/finance/dre/Faixa";
import { Ponto } from "@/components/finance/dre/Ponto";
import { BlocoCaixaView, type LinhaDoBloco } from "@/components/finance/caixa/BlocoCaixa";
import { Neutros } from "@/components/finance/caixa/Neutros";
import { PonteCaixa } from "@/components/finance/caixa/PonteCaixa";
import { ddmm } from "@/components/finance/caixa/formato";
import { Moeda } from "@/components/finance/caixa/Moeda";
import { ReguaCaixa } from "@/components/finance/caixa/ReguaCaixa";
import { ChipOrigem } from "@/components/finance/dre/ChipOrigem";
import { listUnits } from "@/lib/finance/entries.functions";
import { getRetratoDoMes } from "@/lib/finance/retratoDoMes.functions";
import { getCaixaDoMes, type CaixaDoMesResposta } from "@/lib/finance/caixa.functions";
import { dfcDoMes, extratoAte, type Dfc } from "@/lib/finance/caixa/dfc";
import { reguaDiaria, type ReguaDiaria } from "@/lib/finance/caixa/reguaDiaria";
import { conferirMes, type PontasDoMes, type Veredicto } from "@/lib/finance/pontasDoMes";
import { MONTHS_FULL, fmtBRL } from "@/lib/finance/schema";
import { janelaMes } from "@/lib/integrations/banco";

/**
 * A ABA «CAIXA» — a DFC do mês, pelo método direto, com a ponte pelo indireto e a régua do
 * extrato. Decisão A do Gustavo (registro 2026-09-15_1603): «Lançamentos» é a DRE (competência,
 * onde se digita); aqui NADA se digita — cada número é a soma das linhas do extrato conciliadas
 * naquela natureza, mais o cronograma e as pontas de `banco_saldos`.
 *
 * ⭐ De onde vem cada coisa (medido, não inventado):
 *   · o extrato classificado: `getRetratoDoMes` — a MESMA leitura e a MESMA chave de cache da
 *     Conciliação (`["retrato-do-mes", unit, ano, mes0]`), agora com o `rowId` vencedor por linha;
 *   · pontas, leituras diárias, entries do mês e o «a receber» do EVO: `getCaixaDoMes`;
 *   · a aritmética: `dfcDoMes` e `reguaDiaria`, puras e testadas; o veredicto: `conferirMes`.
 *
 * 🔴 §3 em cada estado: unidade sem escolher, conta sem ligar, extrato sem linha, consulta que
 *    falhou — cada um é uma frase própria; nenhum vira tela em branco nem zero.
 */
export const Route = createFileRoute("/_authenticated/contas/caixa")({
  head: () => ({
    meta: [
      { title: "Caixa — M4 Contas" },
      { name: "description", content: "A demonstração de caixa do mês: o que entrou e saiu do extrato, por natureza, e a ponte com a DRE." },
      { property: "og:title", content: "Caixa — M4 Contas" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ context }) => {
    // 🔴 SÓ ADMIN, como a Conciliação (conciliacao.tsx) — e não «quem vê o painel completo».
    //    Medido em 15/09/2026: `banco_contas`, `banco_saldos`, `banco_transacoes`, `evo_dump_runs`
    //    e `evo_deposit_dump` têm SELECT só com `has_role(admin)` (match exato). Para os dois
    //    diretores em produção a leitura voltava VAZIA — RLS não devolve erro — e a tela dizia
    //    «esta unidade não tem conta» para uma unidade que tem: «não vejo» dito como «não tem»
    //    (§3). A aba some do AppShell para quem não é admin, pelo mesmo motivo.
    if (context.profile.role !== "admin") throw redirect({ to: "/contas/dashboard" });
  },
  component: CaixaPage,
});

function CaixaPage() {
  const { unit, year: ano, month: mes0 } = usePeriod();
  const fetchUnits = useServerFn(listUnits);
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });

  if (unit === "ALL") {
    return (
      <div className="space-y-5">
        <Cabecalho nomeDaUnidade={null} ano={ano} mes0={mes0} />
        <p className="text-[13px] text-muted-foreground" data-testid="caixa-escolha-unidade">
          Escolha uma unidade no seletor de Período — o caixa é por conta bancária, e somar contas de
          unidades diferentes num número só esconde qual delas está pagando a conta.
        </p>
      </div>
    );
  }
  return <CaixaDaUnidade unitId={unit} nomeDaUnidade={units.find((u) => u.id === unit)?.name ?? unit} ano={ano} mes0={mes0} />;
}

function Cabecalho({ nomeDaUnidade, ano, mes0, direita }: {
  nomeDaUnidade: string | null; ano: number; mes0: number; direita?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline gap-3 flex-wrap">
      {/* O nome da unidade em `text-foreground`: `--primary` como texto dá 2,93:1 sobre o chão do
          Finance e reprova até o 3:1 de texto grande (design-m4, trava). Lançamentos passou a
          `text-foreground` na leva 2e (16/09/2026); o Resumo (resumo.tsx, h1) ainda pinta o nome na
          cor da unidade (`unitMeta.color`) — dívida declarada, a corrigir quando aquele arquivo for tocado. */}
      <h1 className="font-display text-2xl font-semibold">
        Caixa{nomeDaUnidade && <> — <span className="text-foreground">{nomeDaUnidade}</span></>}
      </h1>
      <span className="text-sm text-muted-foreground">{MONTHS_FULL[mes0]} de {ano} · regime de caixa · extrato Santander</span>
      {direita && <div className="ml-auto flex items-center gap-2 flex-wrap">{direita}</div>}
    </div>
  );
}

function CaixaDaUnidade({ unitId, nomeDaUnidade, ano, mes0 }: { unitId: string; nomeDaUnidade: string; ano: number; mes0: number }) {
  const retratoFn = useServerFn(getRetratoDoMes);
  const caixaFn = useServerFn(getCaixaDoMes);
  const retratoQ = useQuery({
    queryKey: ["retrato-do-mes", unitId, ano, mes0],
    queryFn: () => retratoFn({ data: { unitId, ano, mes: mes0 } }),
  });
  const caixaQ = useQuery({
    queryKey: ["caixa-do-mes", unitId, ano, mes0],
    queryFn: () => caixaFn({ data: { unitId, ano, mes: mes0 } }),
  });

  const retrato = retratoQ.data;
  const caixa = caixaQ.data;
  const dfc = useMemo<Dfc | null>(() => (retrato && caixa
    ? dfcDoMes({
        linhas: retrato.linhas,
        customRows: caixa.customRows,
        entries: caixa.entries,
        month: mes0,
        salarios: caixa.salarios,
        aReceber: caixa.aReceber,
      })
    : null), [retrato, caixa, mes0]);
  const regua = useMemo(() => (retrato && caixa
    ? reguaDiaria(caixa.leituras, retrato.linhas, caixa.contasDaUnidade)
    : null), [retrato, caixa]);
  const veredicto = useMemo(() => (dfc && caixa
    ? conferirMes(caixa.pontas as PontasDoMes, dfc.variacao)
    : null), [dfc, caixa]);

  const janela = janelaMes(ano, mes0);
  const diasDoMes = Number(janela.ate.slice(8, 10));
  const ate = retrato ? extratoAte(retrato.linhas) : null;
  const mesLabel = MONTHS_FULL[mes0].toLowerCase();
  const semDestino = dfc?.semDestino.n ?? 0;

  const motivoNaoFecha = [
    "Não há fechamento de caixa ainda",
    dfc && semDestino > 0 ? `${semDestino} ${semDestino === 1 ? "linha" : "linhas"} do extrato sem destino` : null,
    veredicto?.tipo === "incompleto" ? "o mês não dá para conferir — falta ponta" : veredicto?.tipo === "nao-fecha" ? "o mês não fecha" : null,
    regua && regua.naoFecham.length > 0 ? `${regua.naoFecham.length} ${regua.naoFecham.length === 1 ? "janela da régua não fecha" : "janelas da régua não fecham"}` : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="space-y-5">
      <Cabecalho
        nomeDaUnidade={nomeDaUnidade}
        ano={ano}
        mes0={mes0}
        direita={
          <>
            {retrato && (ate
              ? <span className="inline-flex items-center gap-1.5 text-xs text-positive" data-testid="extrato-ate"><CloudCheck className="size-3.5" /> Extrato até {ddmm(ate)}</span>
              : <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="extrato-ate"><CloudOff className="size-3.5" /> Sem extrato neste mês</span>)}
            <Button asChild variant="outline" size="sm"><Link to="/contas/integracao-banco">Importar extrato</Link></Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/contas/conciliacao" data-testid="botao-conciliar">
                Conciliar{dfc && semDestino > 0 && <span className="ml-1.5 font-mono tabular-nums text-warning">{semDestino}</span>}
              </Link>
            </Button>
            <Button type="button" variant="outline" size="sm" disabled title="A exportação do caixa vem na próxima leva">Exportar</Button>
            <Button type="button" size="sm" disabled title={motivoNaoFecha} data-testid="botao-fechar-caixa">Fechar caixa</Button>
          </>
        }
      />

      {(retratoQ.isLoading || caixaQ.isLoading) && <div className="text-[13px] text-muted-foreground">Lendo o extrato e os saldos…</div>}
      {/* 🔴 §3: consulta que falha diz que falhou; não vira mês sem movimento. */}
      {retratoQ.error && (
        <div className="text-[13px] text-destructive" data-testid="caixa-erro">Não consegui ler o extrato, então não sei o que aconteceu no mês: {retratoQ.error.message}</div>
      )}
      {caixaQ.error && (
        <div className="text-[13px] text-destructive" data-testid="caixa-erro">Não consegui ler os saldos e os lançamentos do mês: {caixaQ.error.message}</div>
      )}
      {/* Só admin chega aqui (beforeLoad), e admin enxerga `banco_contas` inteira: zero contas é
          «não tem», não «não vejo». Se a porta um dia abrir para outro papel, esta frase tem de
          voltar a distinguir os dois. */}
      {retrato && retrato.contas === 0 && (
        <div className="text-[13px] text-muted-foreground" data-testid="caixa-sem-conta">
          Esta unidade ainda não tem conta bancária ativa ligada — não há extrato de onde tirar o caixa. A conta se liga em Integração bancária.
        </div>
      )}
      {retrato && retrato.contas > 0 && retrato.lancamentos === 0 && (
        <div className="text-[13px] text-muted-foreground" data-testid="caixa-sem-lancamento">
          Nenhum lançamento em {MONTHS_FULL[mes0]}. Ou o mês não teve movimento, ou o extrato ainda não foi importado.
        </div>
      )}

      {dfc && retrato && caixa && veredicto && retrato.lancamentos > 0 && (
        <Corpo dfc={dfc} caixa={caixa} veredicto={veredicto} regua={regua} diasDoMes={diasDoMes} mesLabel={mesLabel} ultimoDia={janela.ate} />
      )}
    </div>
  );
}

function Corpo({ dfc, caixa, veredicto, regua, diasDoMes, mesLabel, ultimoDia }: {
  dfc: Dfc;
  caixa: CaixaDoMesResposta;
  veredicto: Veredicto;
  regua: ReguaDiaria | null;
  diasDoMes: number;
  mesLabel: string;
  /** ISO do último dia do mês — «Saldo em 30/09». */
  ultimoDia: string;
}) {
  const faltam = dfc.total - dfc.comDestino;
  const largura = dfc.total > 0 ? (dfc.comDestino / dfc.total) * 100 : 0;
  const completo = dfc.total > 0 && faltam === 0;
  const fechamento = caixa.pontas.fechamento;
  const abertura = caixa.pontas.abertura;
  const ultima = caixa.ultimaLeitura;

  const linhasDoBloco = (b: Dfc["recebimentos"]): LinhaDoBloco[] => b.linhas.map((l) => ({
    id: l.id,
    nome: l.nome,
    valor: l.valor,
    conciliado: l.n > 0 ? `${l.n} ${l.n === 1 ? "linha" : "linhas"} do extrato` : undefined,
    nota: l.contrarias > 0 ? `${l.contrarias} ${l.contrarias === 1 ? "linha na direção contrária" : "linhas na direção contrária"} (estorno), já subtraída${l.contrarias === 1 ? "" : "s"}` : undefined,
    semDestino: l.semDestino,
    aviso: l.aviso,
    // sem chip: tudo aqui vem do extrato, e chip «banco» em toda linha não distingue nada
  }));

  const fin = dfc.financiamento;
  const linhasFinanciamento: LinhaDoBloco[] = [
    {
      id: "principal", nome: "Amortização de principal", valor: fin.principal.valor,
      conciliado: fin.principal.n > 0 ? `${fin.principal.n} ${fin.principal.n === 1 ? "parcela" : "parcelas"} · ${fin.principal.comCronograma} com cronograma` : undefined,
      nota: fin.principal.n > 0
        ? (fin.principal.comCronograma === fin.principal.n
            ? "parcela menos os juros do cronograma — o extrato confirma o cadastro"
            : `${fin.principal.n - fin.principal.comCronograma} ${fin.principal.n - fin.principal.comCronograma === 1 ? "parcela" : "parcelas"} sem cronograma: entra inteira como principal, sem juro conhecido — que é diferente de juro zero`)
        : undefined,
      origem: fin.principal.comCronograma > 0 ? "cronograma" : undefined,
      cronograma: fin.principal.comCronograma > 0,
    },
    {
      id: "amortizacao_extra", nome: "Amortização extraordinária", valor: fin.amortizacaoExtra.valor,
      conciliado: fin.amortizacaoExtra.n > 0 ? `${fin.amortizacaoExtra.n} ${fin.amortizacaoExtra.n === 1 ? "linha" : "linhas"} do extrato` : undefined,
    },
    {
      // o MÓDULO do líquido, com «entra» só quando entrou mais do que saiu — numa coluna onde
      // positivo é saída, «−4.000,00» para uma distribuição sem aporte era o mesmo número com
      // dois sinais; a nota diz as duas partes.
      id: "aportes", nome: "Aportes de sócio / distribuição de lucros",
      valor: fin.aportes.n === 0 ? null : Math.abs(Number((fin.aportes.entradas - fin.aportes.saidas).toFixed(2))),
      entra: fin.aportes.entradas > fin.aportes.saidas,
      conciliado: fin.aportes.n > 0 ? `${fin.aportes.n} ${fin.aportes.n === 1 ? "linha" : "linhas"} do extrato` : undefined,
      nota: fin.aportes.n > 0 ? `aportes ${fmtBRL(fin.aportes.entradas)} · distribuição ${fmtBRL(fin.aportes.saidas)} — uma linha só na DRE` : undefined,
    },
    ...(fin.entradas.n > 0 ? [{
      id: "fin_entradas", nome: "Entrou em financiamento — empréstimo tomado ou estorno de parcela", valor: fin.entradas.valor,
      entra: true, conciliado: `${fin.entradas.n} ${fin.entradas.n === 1 ? "linha" : "linhas"} do extrato`,
    }] : []),
  ];
  const grupoInvestimentos = dfc.neutros.grupo.comDestino.find((g) => g.rowId === "investimentos");

  return (
    <>
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap" data-testid="regua-destinos">
        <span className="font-mono tabular-nums">{dfc.comDestino} de {dfc.total} linhas do extrato com destino</span>
        <span className="h-1 w-56 max-w-[40vw] rounded bg-muted overflow-hidden">
          <span className={completo ? "block h-full bg-positive" : "block h-full bg-warning"} style={{ width: `${largura}%` }} />
        </span>
        <span>{completo ? "completo" : `faltam ${faltam} — linha sem destino entra no saldo, em natureza nenhuma`}</span>
        {dfc.semDestino.destinoDesconhecido > 0 && (
          <span className="text-warning">{dfc.semDestino.destinoDesconhecido} com destino que a DRE não reconhece</span>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Recebimentos" value={fmtBRL(dfc.recebimentos.total)} tone="positive" hint={`o que caiu em ${mesLabel}, bruto`} testId="kpi-recebimentos" />
        <KpiCard label="Pagamentos" value={fmtBRL(dfc.pagamentos.total)} tone="negative" hint="o que saiu, por natureza — juros incluídos" testId="kpi-pagamentos" />
        <KpiCard
          label="Caixa gerado"
          value={fmtBRL(dfc.caixaGerado)}
          accent="var(--primary)"
          hint={dfc.reserva === null
            ? "reserva de 13º/férias: não medida — Salários em branco"
            : `livre ${fmtBRL(dfc.caixaGerado - dfc.reserva)} fora da reserva de 13º/férias`}
          testId="kpi-caixa-gerado"
        />
        <KpiCard
          label={`Saldo em ${ddmm(ultimoDia)}`}
          value={fechamento.estado === "nao-sei" ? "—" : fmtBRL(fechamento.valor)}
          hint={fechamento.estado === "nao-sei"
            ? (ultima
                ? `sem leitura de fechamento · última leitura ${ddmm(ultima.data)}: ${fmtBRL(ultima.caixa)}`
                : "sem leitura de saldo neste mês")
            : `${fechamento.estado === "anotado" ? "anotado" : "lido do banco"} em ${ddmm(fechamento.data)} · disponível + aplicado${abertura.estado !== "nao-sei" ? ` · na abertura ${fmtBRL(abertura.valor)}` : ""}`}
          testId="kpi-saldo"
        />
      </div>
      <p className="text-[11px] text-muted-foreground -mt-2" data-testid="apoio-do-caixa">
        Nada aqui se digita: cada linha é a soma das linhas do extrato conciliadas naquela natureza; a nota em cinza diz quantas.
        {(faltam > 0 || dfc.investimento.valor === null) && (
          <span className="text-warning">
            {" "}Com {dfc.investimento.valor === null ? "CAPEX em branco" : ""}{dfc.investimento.valor === null && faltam > 0 ? " e " : ""}{faltam > 0 ? `${faltam} ${faltam === 1 ? "linha" : "linhas"} sem destino` : ""}, «Caixa gerado» é teto, não medição.
          </span>
        )}
        {dfc.jurosNaoCabem && <span className="text-warning"> O cronograma diz mais juros do que as parcelas debitadas — o principal está no piso zero, e as faixas não somam a variação do saldo.</span>}
      </p>

      <div className="space-y-3">
        <BlocoCaixaView id="recebimentos" nome="Recebimentos" sinal={1} linhas={linhasDoBloco(dfc.recebimentos)} total={dfc.recebimentos.total} temNumero={dfc.recebimentos.temNumero} />
        <BlocoCaixaView
          id="pagamentos" nome="Pagamentos" sinal={-1}
          linhas={linhasDoBloco(dfc.pagamentos)}
          total={dfc.pagamentos.total}
          temNumero={dfc.pagamentos.temNumero}
          rodape={dfc.pagamentos.linhas.some((l) => l.id === "da") ? undefined : "Depreciação e amortização não movimenta caixa — não aparece aqui."}
        />
        <Faixa nome="= Caixa operacional" valor={dfc.operacional} base={dfc.recebimentos.total} sufixo="dos recebimentos" chave tone={dfc.operacional >= 0 ? "positive" : "negative"} testId="faixa-operacional" />
        <BlocoCaixaView
          id="investimento" nome="Investimento" sinal={-1}
          linhas={[{
            id: "investimentos", nome: "Investimentos (CAPEX)", valor: dfc.investimento.valor,
            conciliado: dfc.investimento.n > 0 ? `${dfc.investimento.n} ${dfc.investimento.n === 1 ? "linha" : "linhas"} do extrato` : undefined,
            nota: dfc.investimento.valor === null
              ? (grupoInvestimentos
                  ? `nenhuma linha do extrato com este destino — em branco, não zero. ${grupoInvestimentos.n} ${grupoInvestimentos.n === 1 ? "linha" : "linhas"} com contraparte do grupo ${grupoInvestimentos.n === 1 ? "veio" : "vieram"} com destino «Investimentos» (${fmtBRL(grupoInvestimentos.ida)}) e ${grupoInvestimentos.n === 1 ? "ficou" : "ficaram"} no bloco do grupo, não aqui`
                  : "nenhuma linha do extrato com este destino — em branco, não zero")
              : undefined,
          }]}
          total={dfc.investimento.valor ?? 0}
          temNumero={dfc.investimento.valor !== null}
        />
        <BlocoCaixaView id="financiamento" nome="Financiamento" sinal={-1} linhas={linhasFinanciamento} total={fin.total} temNumero={linhasFinanciamento.some((l) => l.valor !== null)} />
        <Faixa nome="= Variação do saldo no mês" valor={dfc.variacao} chave tone={dfc.variacao >= 0 ? "positive" : "negative"} testId="faixa-variacao" />
        {dfc.neutros.grupo.liquido !== 0 && (
          <p className="text-[11px] text-muted-foreground -mt-2 pl-[17px]">
            inclui <Moeda v={dfc.neutros.grupo.liquido} /> líquidos das empresas do grupo — ida e volta abaixo; na ponte, linha própria.
          </p>
        )}
        <Neutros neutros={dfc.neutros} />
        <div className="rounded-xl bg-card px-4 py-2 flex items-baseline gap-3 text-sm flex-wrap" data-testid="reserva">
          <span className="text-muted-foreground">Reserva de 13º e férias</span>
          <ChipOrigem origem="sugerido" />
          {dfc.reserva === null
            ? <span className="ml-auto pr-2 text-[11px] text-warning">não medida — Salários em branco em Lançamentos</span>
            : <span className="ml-auto pr-2 font-mono tabular-nums">{fmtBRL(dfc.reserva)}</span>}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><Ponto estado="em_branco" /> em branco — nenhuma linha do extrato com este destino; não é zero</span>
        <span className="flex items-center gap-1.5"><Lock className="size-3" /> cronograma — o extrato confirma, não cria</span>
        <span className="flex items-center gap-1.5"><span className="text-warning">sem destino</span> — entra no saldo, em natureza nenhuma; dê o destino na Conciliação</span>
      </div>

      <div className="pt-4 space-y-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Fechamento · a prova</div>
          <h2 className="text-xl font-display font-extrabold tracking-tight">A DRE diz o que aconteceu; o caixa diz o que entrou e saiu — e a ponte diz se os dois falam a verdade</h2>
          <p className="text-[12px] text-muted-foreground max-w-[70ch]">
            Os Δ da ponte vêm de livro próprio (EVO por competência × liquidação; vencimentos dos cadastros, que ainda não existem). Por isso a ponte pode{" "}
            <span className="text-foreground">não fechar</span> — e quando não fecha, é achado.
          </p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <PonteCaixa ponte={dfc.ponte} pontas={caixa.pontas} veredicto={veredicto} corridas={caixa.corridas} regua={regua} diasDoMes={diasDoMes} mesLabel={mesLabel} />
          <ReguaCaixa veredicto={veredicto} regua={regua} diasDoMes={diasDoMes} />
        </div>
      </div>
    </>
  );
}
