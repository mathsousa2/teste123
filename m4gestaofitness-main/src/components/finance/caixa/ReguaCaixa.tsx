import { TriangleAlert } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { JanelaDaRegua, ReguaDiaria } from "@/lib/finance/caixa/reguaDiaria";
import type { Veredicto } from "@/lib/finance/pontasDoMes";
import { fmtBRL } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";
import { ddmm } from "./formato";
import { Moeda } from "./Moeda";

/**
 * A RÉGUA DE COMPLETUDE — o veredicto do mês (as duas pontas) e, quando há leituras diárias de
 * saldo, a régua dia a dia: saldo(d+1) − saldo(d) tem de bater com os lançamentos de d.
 *
 * 🔴 «Não dá para conferir» não é «não fecha» (§3): sem uma das pontas o veredicto é
 * `incompleto` e a tela diz qual falta; sem dois dias consecutivos lidos a régua diz «sem
 * leituras diárias — só as pontas», nunca lista dia nenhum como reprovado.
 *
 * 🔴 UMA convenção de sinal: extrato − explicado, a mesma da ponte e de `reguaDiaria`. O
 *    `veredicto.diferenca` de `conferirMes` é o simétrico (abertura + movimento − fechamento), e
 *    a tela o imprime já virado — senão agosto de Rio das Pedras dizia «−R$ 8,06» aqui e
 *    «R$ 8,06» na ponte para o mesmo fato.
 *
 * Os estados da régua diária (medidos em 15/09/2026, `reguaDiaria.ts`): janela que fecha; janela
 * que fecha a menos do rendimento (diferença positiva dentro do teto da aplicação); janela que
 * NÃO fecha — há lançamentos e eles não explicam o saldo (vermelho); dias em aberto — o saldo
 * mexeu e a linha ainda não veio, o banco data no dia útil seguinte (âmbar, sem afirmar causa); e
 * leitura fora de hora, que sai da régua com a hora impressa.
 */
export function ReguaCaixa({ veredicto, regua, diasDoMes }: {
  veredicto: Veredicto;
  regua: ReguaDiaria | null;
  /** quantos dias o mês tem — «27 de 30 dias conferidos». */
  diasDoMes: number;
}) {
  const naoExplicado = veredicto.tipo === "incompleto" ? null : -veredicto.diferenca;
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden" data-testid="regua-caixa">
      <div className="px-4 py-3 flex items-center gap-2 flex-wrap">
        <span className="font-display font-semibold text-sm">Régua de completude</span>
        <span className="text-[11px] text-muted-foreground">saldo(d+1) − saldo(d) tem de bater com os lançamentos de d; dia sem linha se junta ao próximo dia com linha</span>
      </div>

      <div className="border-t border-border px-4 py-3 text-[12px]" data-testid="veredicto-do-mes">
        {veredicto.tipo === "incompleto" ? (
          <p className="flex items-start gap-2 text-muted-foreground">
            <TriangleAlert className="size-3.5 text-warning shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold text-foreground">O mês não dá para conferir</span> — falta{" "}
              {veredicto.falta === "as duas"
                ? "a leitura de saldo do primeiro dia deste mês e a do primeiro dia do mês seguinte"
                : veredicto.falta === "abertura"
                  ? "a leitura de saldo do primeiro dia deste mês"
                  : "a leitura de saldo do primeiro dia do mês seguinte"}.
              Não é «não fecha»: é «não sei».
            </span>
          </p>
        ) : veredicto.tipo === "fecha" ? (
          <p>
            <span className="font-semibold text-positive">O mês fecha</span>: abertura <Moeda v={veredicto.abertura} /> + variação calculada = fechamento <Moeda v={veredicto.fechamento} />,
            a menos de <Moeda v={naoExplicado!} /> (extrato − explicado).
          </p>
        ) : (
          <p className="flex items-start gap-2">
            <TriangleAlert className="size-3.5 text-destructive shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold text-destructive">O mês não fecha</span>: fechamento <Moeda v={veredicto.fechamento} /> − (abertura <Moeda v={veredicto.abertura} /> + variação calculada) ={" "}
              <Moeda v={naoExplicado!} /> (extrato − explicado). Falta lançamento, ou a ponta está errada.
            </span>
          </p>
        )}
      </div>

      {regua === null ? (
        <p className="border-t border-border px-4 py-3 text-[12px] text-muted-foreground" data-testid="regua-sem-leituras">
          Sem leituras diárias — só as pontas. A régua dia a dia precisa de dois dias seguidos com leitura de saldo
          (todas as contas da unidade, na hora do worker).
        </p>
      ) : (
        <>
          <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground space-y-1" data-testid="regua-resumo">
            <div>
              <span className="font-mono tabular-nums text-foreground">{regua.fecham} de {regua.janelas.length}</span> {regua.janelas.length === 1 ? "janela fecha" : "janelas fecham"}
              {" "}· <span className="font-mono tabular-nums text-foreground">{regua.diasConferidos} de {diasDoMes}</span> dias do mês conferidos
              {" "}· leituras de {ddmm(regua.de)} a {ddmm(regua.ate)}
              {regua.comRendimento.length > 0 && (
                <> · {regua.comRendimento.length} {regua.comRendimento.length === 1 ? "fecha" : "fecham"} a menos do rendimento</>
              )}
            </div>
            {regua.foraDeHora.length > 0 && (
              <div className="text-warning" data-testid="regua-fora-de-hora">
                {regua.foraDeHora.map((f) => `leitura de ${ddmm(f.dia)} às ${horaSp(f.lidoEm)}`).join(" · ")} — fora de hora, não confere: já traz movimento do próprio dia.
              </div>
            )}
            {regua.emAberto.map((a) => (
              <div key={a.de} className="text-warning" data-testid="regua-em-aberto">
                {a.de === a.ate ? ddmm(a.de) : `${ddmm(a.de)}–${ddmm(a.ate)}`}: o saldo mexeu <Moeda v={a.delta} /> sem linha ainda — o banco data no próximo dia útil; à espera do próximo dia com lançamento.
              </div>
            ))}
          </div>
          {(regua.naoFecham.length > 0 || regua.comRendimento.length > 0) && (
            <div className="border-t border-border overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="text-[10px] uppercase tracking-wider">Janela</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wider">Variação do saldo</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wider">Lançamentos</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wider">Qtd</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wider">Diferença</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {regua.janelas.filter((j) => j.estado !== "fecha").map((j) => <LinhaDaJanela key={j.de} j={j} />)}
                </TableBody>
              </Table>
            </div>
          )}
          <div className="border-t border-border px-4 py-3 text-[12px]">
            {regua.janelas.length === 0 ? (
              <p className="text-muted-foreground">Nenhuma janela conferível ainda — os dias lidos estão à espera do próximo dia com lançamento.</p>
            ) : regua.naoFecham.length === 0 ? (
              <p><span className="font-semibold text-positive">Todas as {regua.janelas.length} janelas conferíveis fecham{regua.comRendimento.length > 0 ? " — as marcadas, a menos do rendimento da aplicação" : ""}.</span></p>
            ) : (
              <p className="flex items-start gap-2">
                <TriangleAlert className="size-3.5 text-destructive shrink-0 mt-0.5" />
                <span>
                  <span className="font-semibold">{regua.naoFecham.length} de {regua.janelas.length} {regua.janelas.length === 1 ? "janela não fecha" : "janelas não fecham"}</span> —{" "}
                  <Moeda v={regua.naoFecham.reduce((s, d) => s + d.dif, 0)} /> sem explicação (extrato − explicado). Há lançamentos nesses dias e eles não explicam o saldo: falta linha, ou a linha caiu noutro dia.
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function LinhaDaJanela({ j }: { j: JanelaDaRegua }) {
  const rendimento = j.estado === "rendimento";
  return (
    <TableRow data-testid={`regua-janela-${j.de}`}>
      <TableCell className="font-mono tabular-nums">
        {j.de === j.ate ? ddmm(j.de) : `${ddmm(j.de)}–${ddmm(j.ate)}`}
        {rendimento && <span className="ml-2 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">rendimento</span>}
      </TableCell>
      <TableCell className="text-right font-mono tabular-nums">{fmtBRL(j.delta)}</TableCell>
      <TableCell className="text-right font-mono tabular-nums">{fmtBRL(j.mov)}</TableCell>
      <TableCell className="text-right font-mono tabular-nums">{j.qtd}</TableCell>
      <TableCell className={cn("text-right font-mono tabular-nums", rendimento ? "text-muted-foreground" : "text-destructive")}>
        {fmtBRL(j.dif)}
      </TableCell>
    </TableRow>
  );
}

/** «HH:MM» de um instante, em São Paulo. */
function horaSp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
}
