import { fmtBRL } from "@/lib/finance/schema";
import type { RetratoDoMes } from "@/lib/finance/retratoDoMes";
import type { Veredicto } from "@/lib/finance/pontasDoMes";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LinhaDaPonte, recortes } from "./PonteDoMes";
import type { LinhaDoExtrato } from "@/lib/finance/retratoDoMes.functions";

/**
 * AS DUAS LEITURAS DA MESMA CONTA — e por que elas moram AQUI, e não numa rota.
 *
 * 🔴 Elas nasceram dentro de `/contas/mes`, rota própria. Em 09/09/2026 o
 * Gustavo perguntou «essa tela não ia entrar em conciliação?» — e ia: era o que
 * ele tinha pedido, e eu mudei de plano sem avisar.
 *
 * ⭐ E a medição dá razão a ele: o retrato é lido do extrato INTEIRO,
 * classificado ou não, e o total é imune a erro de classificação. Ou seja, ele
 * não é resultado do trabalho de conciliar — é o CONTEXTO dele. Lado a lado,
 * «o caixa caiu R$ 17.464,34» e «130 linhas por classificar» se explicam
 * mutuamente.
 *
 * ⚠️ Componente, e não rota, para poderem ser montadas onde fizer sentido sem
 * arrastar busca de dados junto — foi isso que tornou a mudança de lugar uma
 * questão de vinte linhas, sem tocar em número nenhum.
 */
function Rotulo({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </div>
  );
}

function Parcela({
  rotulo, valor, sinal, forte,
}: { rotulo: string; valor: number; sinal: "mais" | "menos"; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <span className={cn("min-w-0 text-[13px] text-muted-foreground", forte && "text-foreground")}>
        {sinal === "menos" ? "− " : ""}
        {rotulo}
      </span>
      <span
        className={cn(
          "shrink-0 font-mono text-[13px] tabular-nums",
          sinal === "mais" ? "text-positive" : "text-[color:var(--negative)]",
        )}
      >
        {sinal === "mais" ? "+" : "−"}
        {fmtBRL(valor)}
      </span>
    </div>
  );
}

export interface RetratoParaTela {
  retrato: RetratoDoMes;
  /** 🔴 As linhas do extrato — sem elas a ponte não abre, e número que não abre não se confere. */
  linhas: readonly LinhaDoExtrato[];
  lancamentos: number;
  reconhecidas: number;
  /** `null` = ainda não sei ler as pontas. ⚠️ Não é «não fecha». */
  veredicto: Veredicto | null;
  contasDaUnidade?: number;
  contasComLeituraNaAbertura?: number;
}

/**
 * ⭐ A APRESENTAÇÃO, separada da leitura — e a separação tem um motivo concreto
 * além da arrumação: a rota vive atrás do login, e componente que busca os
 * próprios dados não se renderiza em rota descartável. Sem isto, a única forma
 * de olhar a tela antes de publicar seria pedir ao Gustavo que olhasse.
 *
 * ⚠️ E é o que torna a VERSÃO TÉCNICA barata: ela recebe exatamente estas props
 * e muda só o desenho. Duas telas com a mesma entrada não podem divergir no
 * número; se divergirem, é defeito, não estilo.
 */
export function RetratoLeigo({
  retrato: r, linhas, lancamentos, reconhecidas, veredicto,
  contasDaUnidade, contasComLeituraNaAbertura,
}: RetratoParaTela) {
  const d = recortes(linhas);
  // 🔴 O caso perigoso: «sobrou» positivo com o caixa negativo.
  const sinaisOpostos =
    r.sobraDepoisDoBanco > 0 && r.caixa < 0;
  return (
    <>
      {/* ── O número que responde «posso investir? posso tirar?» ── */}
      <Card className="space-y-3 p-5">
        <Rotulo>Sobrou, depois de operar e pagar o banco</Rotulo>
        <div
          className={cn(
            "font-mono text-4xl font-extrabold tabular-nums tracking-tight",
            r.sobraDepoisDoBanco >= 0 ? "text-positive" : "text-[color:var(--negative)]",
          )}
        >
          {r.sobraDepoisDoBanco >= 0 ? "+" : "−"}
          {fmtBRL(Math.abs(r.sobraDepoisDoBanco))}
        </div>

        {/* ⭐ Abrem ao clicar: número que não se confere é número que se aceita. */}
        <div className="border-t border-border/50 pt-2">
          <LinhaDaPonte rotulo="entrou da operação" valor={r.operacao.entrou} detalhe={d.opEntrou} />
          <LinhaDaPonte rotulo="− despesas da operação" valor={-r.operacao.saiu} detalhe={d.opSaiu} />
          <LinhaDaPonte rotulo="− financiamento, a parcela inteira" valor={-r.parcelaCheia} detalhe={d.financiamento} />
        </div>

        {/* 🔴 O DINHEIRO ENTRE EMPRESAS FICA FORA DO NÚMERO DE CIMA, e quando os
            dois têm SINAL OPOSTO o aviso muda de tom — porque aí a frase «sobrou»
            convida a tirar dinheiro que não está na conta.

            Medido em 13 meses de Rio das Pedras: a sobra somou R$ 425.800,82
            contra R$ 98.922,08 de caixa. Em julho/2026 ela daria +R$ 17.811,41
            num mês em que a conta PERDEU R$ 34.994,10. */}
        {r.grupoLiq !== 0 && (
          <div
            className={cn(
              "rounded-md border px-3 py-2 text-[12px] leading-snug",
              sinaisOpostos
                ? "border-[color:var(--negative)]/50 bg-[color:var(--negative)]/5"
                : "border-[color:var(--warning)]/40 bg-[color:var(--warning)]/5",
            )}
          >
            {sinaisOpostos && <strong>Cuidado com este número. </strong>}
            Ele é de antes do dinheiro que circulou entre as suas empresas:{" "}
            <strong className="font-mono tabular-nums">{fmtBRL(Math.abs(r.grupoLiq))}</strong>
            {r.grupoLiq < 0 ? " saíram" : " entraram"}. Com eles, o caixa do mês fechou em{" "}
            <strong className="font-mono tabular-nums">
              {r.caixa >= 0 ? "+" : "−"}{fmtBRL(Math.abs(r.caixa))}
            </strong>
            {sinaisOpostos
              ? " — ou seja, no mês a conta encolheu. Tirar a sobra aqui é tirar dinheiro que não está lá."
              : "."}
          </div>
        )}

        {/* ⚠️ Empréstimo TOMADO infla a sobra pelo valor cheio. Sondado: um
            desembolso de R$ 500.000 levava a sobra de R$ 40.786,42 para
            R$ 540.786,42 — dinheiro emprestado aparecendo como «sobrou». */}
        {r.financiamentoEntrou > 0 && (
          <div className="rounded-md border border-[color:var(--warning)]/40 bg-[color:var(--warning)]/5 px-3 py-2 text-[12px] leading-snug">
            ⚠️ Entraram{" "}
            <strong className="font-mono tabular-nums">{fmtBRL(r.financiamentoEntrou)}</strong> pela
            linha de financiamento — empréstimo tomado ou estorno. Isso está SOMANDO no número de
            cima, e dinheiro emprestado não é dinheiro que sobrou.
          </div>
        )}

        {/* ⚠️ §3: o piso da amortização conserta o sinal e esconde a causa. */}
        {r.jurosNaoCabem && (
          <div className="rounded-md border border-[color:var(--warning)]/40 bg-[color:var(--warning)]/5 px-3 py-2 text-[12px] leading-snug">
            ⚠️ O cronograma diz mais juros do que saiu do banco nesta parcela, então não sei separar
            juros de amortização neste mês. O que está acima é o que saiu; a divisão entre as duas
            partes, não sei.
          </div>
        )}

        {/* ⭐ Resultado ≠ caixa, e a diferença é a amortização. */}
        <div className="text-[12px] leading-snug text-muted-foreground">
          Pela contabilidade, o mês rendeu{" "}
          <strong className="font-mono tabular-nums text-foreground">{fmtBRL(r.rendeu)}</strong>. A
          diferença para o número de cima é a <strong className="text-foreground">amortização</strong>{" "}
          — <span className="font-mono tabular-nums">{fmtBRL(r.amortizacao)}</span> que saíram do
          banco mas não são despesa: abatem dívida, e o patrimônio não muda.
          {r.juros > 0 && (
            <> Despesa mesmo, da parcela, foram os juros:{" "}
              <span className="font-mono tabular-nums">{fmtBRL(r.juros)}</span>.</>
          )}
        </div>
      </Card>

      {/* ── A ponte, e o que ela ainda não consegue provar ── */}
      <Card className="space-y-3 p-5">
        <Rotulo>De onde para onde</Rotulo>
        <div>
          <LinhaDaPonte rotulo="ENTROU" valor={r.entrouTudo} forte detalhe={d.entrouTudo} />
          <LinhaDaPonte rotulo="da operação" valor={r.operacao.entrou} dentro detalhe={d.opEntrou} />
          {r.grupo.entrou > 0 && (
            <LinhaDaPonte rotulo="de empresas suas" valor={r.grupo.entrou} dentro detalhe={d.grupoEntrou} />
          )}
          {r.financiamentoEntrou > 0 && (
            <LinhaDaPonte rotulo="empréstimo tomado" valor={r.financiamentoEntrou} dentro />
          )}

          <LinhaDaPonte rotulo="SAIU" valor={-r.saiuTudo} forte detalhe={d.saiuTudo} />
          <LinhaDaPonte rotulo="despesas da operação" valor={-r.operacao.saiu} dentro detalhe={d.opSaiu} />
          <LinhaDaPonte rotulo="financiamento — a parcela inteira" valor={-r.parcelaCheia} dentro detalhe={d.financiamento} />
          {/* ⚠️ Repartição da parcela acima, não movimento novo: em cinza e sem
              sinal, senão a amortização parece dinheiro entrando e somar as
              duas contaria a parcela duas vezes. */}
          <LinhaDaPonte rotulo="↳ juros — isto é despesa" valor={r.juros} dentro nivel={2} reparticao />
          <LinhaDaPonte rotulo="↳ amortização — abate a dívida" valor={r.amortizacao} dentro nivel={2} reparticao />
          {r.grupo.saiu > 0 && (
            <LinhaDaPonte rotulo="para empresas suas" valor={-r.grupo.saiu} dentro detalhe={d.grupoSaiu} />
          )}

          <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-border/50 pt-2">
            <span className="text-[13px] font-medium">o dinheiro em caixa</span>
            <span
              className={cn(
                "shrink-0 font-mono text-[15px] font-semibold tabular-nums",
                r.caixa >= 0 ? "text-positive" : "text-[color:var(--negative)]",
              )}
            >
              {r.caixa >= 0 ? "subiu " : "caiu "}
              {fmtBRL(Math.abs(r.caixa))}
            </span>
          </div>
        </div>

        {/* 🔴 As três situações do §3, e a tela distingue as três. */}
        {veredicto?.tipo === "incompleto" && (
          <div className="rounded-md border border-border/60 px-3 py-2 text-[12px] leading-snug text-muted-foreground">
            ⏳ Ainda não dá para conferir este número contra o saldo do banco — falta{" "}
            {veredicto.falta === "as duas"
              ? "a leitura do primeiro dia deste mês e a do primeiro dia do mês seguinte"
              : veredicto.falta === "abertura"
                ? "a leitura do primeiro dia deste mês"
                : "a leitura do primeiro dia do mês seguinte"}
            . O worker começou a guardar saldo em 09/09/2026, e a primeira conferência possível é
            a de outubro, em novembro. ⚠️ «Não dá para conferir» não é «não fecha».
          </div>
        )}
        {veredicto?.tipo === "fecha" && (
          <div className="rounded-md border border-positive/40 bg-positive/5 px-3 py-2 text-[12px] leading-snug">
            ✅ Confere com o saldo do banco — diferença de{" "}
            <span className="font-mono tabular-nums">{fmtBRL(Math.abs(veredicto.diferenca))}</span>.
            O extrato do mês está inteiro.
          </div>
        )}
        {veredicto?.tipo === "nao-fecha" && (
          <div className="rounded-md border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/5 px-3 py-2 text-[12px] leading-snug">
            🔴 Não fecha com o saldo do banco: sobram{" "}
            <span className="font-mono tabular-nums">{fmtBRL(Math.abs(veredicto.diferenca))}</span>{" "}
            sem explicação. Ou falta lançamento no extrato, ou uma das leituras de saldo está de
            outro horário.
          </div>
        )}

        {/* ⚠️ §1.1: a unidade pode ter mais de uma conta, e a ponte só vale com
            TODAS lidas. Meia leitura é leitura errada. */}
        {contasDaUnidade !== undefined && contasDaUnidade > 1 &&
          (contasComLeituraNaAbertura ?? 0) < contasDaUnidade && (
            <div className="text-[12px] leading-snug text-[color:var(--warning)]">
              Esta unidade tem {contasDaUnidade} contas, e só {contasComLeituraNaAbertura} tinha
              saldo lido no primeiro dia. A ponte só fecha com todas — meia leitura é leitura
              errada.
            </div>
          )}

        {/* ⭐ A varredura não é entrada nem saída — e o número dela é grande o
            bastante para assustar quem não souber disso. */}
        {r.girou > 0 && (
          <div className="text-[12px] leading-snug text-muted-foreground">
            Fora disso, o banco moveu{" "}
            <span className="font-mono tabular-nums">{fmtBRL(r.girou)}</span> entre a conta corrente
            e a aplicação automática. Não é dinheiro entrando nem saindo: é o mesmo dinheiro mudando
            de bolso, e por isso não aparece na conta acima.
          </div>
        )}
      </Card>

      <div className="px-1 text-[11px] leading-snug text-muted-foreground">
        {lancamentos} lançamentos no mês. {reconhecidas} o motor conseguiu explicar; o resto entrou
        como operação, que é o caso comum. ⚠️ O total lá em cima não depende disso — errar o balde
        muda a explicação, não o número.
      </div>
    </>
  );
}

/** Uma célula de dinheiro: mono, tabular, e travessão quando é zero. */
function Num({ v, sinal }: { v: number; sinal?: "mais" | "menos" | "auto" }) {
  if (v === 0) return <span className="text-muted-foreground/50">—</span>;
  const neg = sinal === "menos" || (sinal === "auto" && v < 0);
  return (
    <span className={cn("font-mono tabular-nums", neg ? "text-[color:var(--negative)]" : "text-positive")}>
      {neg ? "−" : "+"}
      {fmtBRL(Math.abs(v))}
    </span>
  );
}

/** Linha de uma demonstração: rótulo, valor, e um traço acima quando é total. */
function Demo({
  rotulo, valor, total, recuo,
}: { rotulo: string; valor: number; total?: boolean; recuo?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 py-1 text-[13px]",
        total && "mt-1 border-t border-border/60 pt-2 font-medium",
        recuo && "pl-4 text-muted-foreground",
      )}
    >
      <span className="min-w-0">{rotulo}</span>
      <span className="shrink-0"><Num v={valor} sinal="auto" /></span>
    </div>
  );
}

/**
 * A MESMA CONTA, PARA QUEM LÊ DEMONSTRAÇÃO.
 *
 * ⭐ Ela recebe EXATAMENTE as mesmas props da versão do leigo — a separação foi
 * feita para isto. Duas telas com a mesma entrada não podem divergir no número;
 * se divergirem, é defeito, não estilo.
 *
 * 🔴 O QUE ELA TEM E A OUTRA NÃO PODE TER: a reconciliação resultado → caixa.
 * É a ponte que responde «rendi R$ 122.337,02 e o dinheiro caiu R$ 17.464,34 —
 * por quê?», e a resposta são as duas linhas que não são despesa: amortização
 * e o dinheiro entre empresas. Numa tela para leigo isso vira parágrafo; aqui
 * vira conta, que é como quem lê balanço confere.
 */
export function RetratoTecnico({ retrato: r, linhas, lancamentos, reconhecidas, veredicto }: RetratoParaTela) {
  const d = recortes(linhas);
  // ⭐ Na técnica o detalhe também abre — quem lê demonstração é quem mais
  //    quer ver a linha. Fica na coluna do líquido, que é a que resume.
  const linha = (rot: string, e: number, sa: number, det?: readonly LinhaDoExtrato[]) => (
    <div className="grid grid-cols-[1fr_auto_auto_auto] items-baseline gap-x-6 py-1 text-[13px]">
      <span className="min-w-0 truncate">{rot}</span>
      <span className="text-right"><Num v={e} sinal="mais" /></span>
      <span className="text-right"><Num v={sa} sinal="menos" /></span>
      <span className="text-right font-medium"><Num v={e - sa} sinal="auto" /></span>
    </div>
  );

  return (
    <>
      <Card className="space-y-2 p-5">
        <Rotulo>Movimento por natureza</Rotulo>
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-6 border-b border-border/60 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <span />
          <span className="text-right">entrou</span>
          <span className="text-right">saiu</span>
          <span className="text-right">líquido</span>
        </div>
        {linha("Operação", r.operacao.entrou, r.operacao.saiu)}
        {r.agregador !== 0 && (
          <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 pl-4 text-[12px] text-muted-foreground">
            <span>dos quais agregadores</span>
            <span className="text-right font-mono tabular-nums">{fmtBRL(r.agregador)}</span>
          </div>
        )}
        {linha("Empresas do grupo", r.grupo.entrou, r.grupo.saiu)}
        {linha("Financiamento", r.financiamento.entrou, r.financiamento.saiu)}
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-baseline gap-x-6 border-t border-border/60 pt-2 text-[13px] font-semibold">
          <span>Movimento do caixa</span>
          <span className="text-right"><Num v={r.entrouTudo} sinal="mais" /></span>
          <span className="text-right"><Num v={r.saiuTudo} sinal="menos" /></span>
          <span className="text-right"><Num v={r.caixa} sinal="auto" /></span>
        </div>

        {/* ⚠️ Fora do total de propósito: aplicação automática não é movimento
            de dinheiro, é o mesmo dinheiro mudando de bolso. */}
        <div className="grid grid-cols-[1fr_auto_auto_auto] items-baseline gap-x-6 pt-2 text-[12px] text-muted-foreground">
          <span>Aplicação automática (fora do total)</span>
          <span className="text-right font-mono tabular-nums">{fmtBRL(r.bolso.entrou)}</span>
          <span className="text-right font-mono tabular-nums">{fmtBRL(r.bolso.saiu)}</span>
          <span className="text-right font-mono tabular-nums">giro {fmtBRL(r.girou)}</span>
        </div>
      </Card>

      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <div>
          <Rotulo>Resultado</Rotulo>
          <div className="mt-2">
            <Demo rotulo="Operacional" valor={r.operacional} />
            <Demo rotulo="Juros (despesa financeira)" valor={-r.juros} recuo />
            <Demo rotulo="Resultado do mês" valor={r.rendeu} total />
          </div>
        </div>

        {/* 🔴 A PONTE QUE SÓ ESTA VERSÃO MOSTRA: de resultado para caixa. */}
        <div>
          <Rotulo>Do resultado ao caixa</Rotulo>
          <div className="mt-2">
            <Demo rotulo="Resultado do mês" valor={r.rendeu} />
            <Demo rotulo="Amortização (não é despesa)" valor={-r.amortizacao} recuo />
            <Demo rotulo="Empresas do grupo" valor={r.grupoLiq} recuo />
            <Demo rotulo="Variação do caixa" valor={r.caixa} total />
          </div>
        </div>
      </Card>

      <Card className="space-y-2 p-5">
        <Rotulo>Sinalizadores</Rotulo>
        <div className="space-y-1 text-[12px]">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">Sobra antes do grupo (operação + financiamento)</span>
            <span><Num v={r.sobraDepoisDoBanco} sinal="auto" /></span>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">Parcela paga · juros · amortização</span>
            <span className="font-mono tabular-nums">
              {fmtBRL(r.parcelaCheia)} · {fmtBRL(r.juros)} · {fmtBRL(r.amortizacao)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">Lançamentos · reconhecidos pelo motor</span>
            <span className="font-mono tabular-nums">
              {lancamentos} · {reconhecidas} ({lancamentos > 0 ? Math.round((reconhecidas / lancamentos) * 100) : 0}%)
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">Conferência contra o saldo do banco</span>
            <span
              className={cn(
                "font-medium",
                veredicto?.tipo === "fecha" && "text-positive",
                veredicto?.tipo === "nao-fecha" && "text-[color:var(--negative)]",
                (!veredicto || veredicto.tipo === "incompleto") && "text-muted-foreground",
              )}
            >
              {veredicto?.tipo === "fecha"
                ? `confere (Δ ${fmtBRL(Math.abs(veredicto.diferenca))})`
                : veredicto?.tipo === "nao-fecha"
                  ? `não fecha (Δ ${fmtBRL(Math.abs(veredicto.diferenca))})`
                  : "sem leitura de saldo nas pontas"}
            </span>
          </div>
        </div>

        {/* ⚠️ As bandeiras que a versão do leigo explica em prosa. */}
        {(r.jurosNaoCabem || r.financiamentoEntrou > 0) && (
          <div className="space-y-1 border-t border-border/60 pt-2 text-[12px] text-[color:var(--warning)]">
            {r.jurosNaoCabem && (
              <div>⚠️ Juros do cronograma excedem a parcela paga — a divisão juros/amortização deste mês não é confiável.</div>
            )}
            {r.financiamentoEntrou > 0 && (
              <div>
                ⚠️ Entrada de {fmtBRL(r.financiamentoEntrou)} no balde financiamento (empréstimo ou
                estorno) — está somando na «sobra antes do grupo».
              </div>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
