import type { Dfc } from "@/lib/finance/caixa/dfc";
import { brl2 } from "./formato";
import { Moeda } from "./Moeda";

/**
 * «(=) Movimentos que não são entrada nem saída» — a troca de bolso (CONTAMAX) e as empresas do
 * grupo, ida e volta. Do mockup, com uma correção medida: o grupo só é neutro quando ida = volta.
 * O líquido dele SAI ou ENTRA na conta desta unidade e por isso vai para a variação do saldo —
 * a nota diz quanto, em vez de fingir que é zero (§3).
 *
 * ⚠️ E o cabeçalho acompanha a nota (revisão de 15/09/2026): com líquido do grupo diferente de
 *    zero, o «neutro» à direita vira «bolso neutro · grupo líquido R$ X» — o bloco não pode
 *    afirmar «neutro» para o todo enquanto a linha de baixo diz «saiu de verdade». As outras duas
 *    formas (o grupo sair do bloco e virar linha própria, como na ponte; ou o título mudar para
 *    «Troca de bolso e empresas do grupo») ficaram para o Gustavo escolher.
 *
 * ⭐ Linha do grupo que CHEGOU COM DESTINO (`comDestino`): a DFC não arbitra entre balde e
 *    destino — conta e diz. É a primeira tela em que esse destino muda um número (o CAPEX ficava
 *    «em branco» com dois PIX de 49.862,81 cadastrados como investimento).
 */
export function Neutros({ neutros }: { neutros: Dfc["neutros"] }) {
  const { bolso, grupo } = neutros;
  const grupoNeutro = Math.abs(grupo.liquido) < 0.005;
  const grupoNota = grupo.n === 0
    ? "nenhuma linha com contraparte do grupo neste mês"
    : grupoNeutro
      ? `transferência interna, conciliada nas duas pontas · ${grupo.n} ${grupo.n === 1 ? "linha" : "linhas"}`
      : null;
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden" data-testid="neutros">
      <div className="flex items-center gap-3 px-4 py-3 flex-wrap">
        <span className="font-display font-semibold text-sm">(=) Movimentos que não são entrada nem saída</span>
        <span className="text-[11px] text-muted-foreground">caixa = disponível + aplicado; transferência interna tem as duas pontas</span>
        {grupoNeutro ? (
          <span className="ml-auto pr-2 font-mono tabular-nums text-sm text-muted-foreground">neutro</span>
        ) : (
          <span className="ml-auto pr-2 text-[11px] text-muted-foreground" data-testid="neutros-cabecalho">
            bolso neutro · grupo líquido <Moeda v={grupo.liquido} />
          </span>
        )}
      </div>
      <div className="border-t border-border divide-y divide-border/60">
        <Linha
          nome="Troca de bolso — ContaMax"
          ida={bolso.ida}
          volta={bolso.volta}
          nota={bolso.n === 0
            ? "nenhuma linha CONTAMAX neste mês"
            : `aplicações e resgates · ${bolso.n} ${bolso.n === 1 ? "linha" : "linhas"} · o caixa não muda, muda de bolso`}
        />
        <Linha
          nome="Empresas do grupo"
          ida={grupo.ida}
          volta={grupo.volta}
          nota={grupoNota ?? (
            <>
              {grupo.n} {grupo.n === 1 ? "linha" : "linhas"} · líquido <Moeda v={grupo.liquido} /> — {grupo.liquido < 0 ? "saiu" : "entrou"} de verdade e entra na variação do saldo (na ponte, «empresas do grupo»)
            </>
          )}
        />
        {grupo.comDestino.length > 0 && (
          <p className="px-4 py-2 text-[11px] text-warning" data-testid="grupo-com-destino">
            {grupo.comDestino.reduce((s, g) => s + g.n, 0)} {grupo.comDestino.reduce((s, g) => s + g.n, 0) === 1 ? "linha do grupo veio com destino dado" : "linhas do grupo vieram com destino dado"} —{" "}
            {grupo.comDestino.map((g, i) => (
              <span key={g.rowId}>
                {i > 0 && " · "}
                {g.nome}: {g.ida > 0 && <>saiu <Moeda v={g.ida} /></>}{g.ida > 0 && g.volta > 0 && ", "}{g.volta > 0 && <>entrou <Moeda v={g.volta} /></>}
              </span>
            ))}
            . Contadas aqui como grupo, não naquela natureza: quem manda, o balde ou o destino, ainda não foi decidido.
          </p>
        )}
      </div>
    </div>
  );
}

function Linha({ nome, ida, volta, nota }: { nome: string; ida: number; volta: number; nota: React.ReactNode }) {
  return (
    <div className="px-4 py-1.5">
      <div className="grid items-center gap-2 grid-cols-[minmax(0,1fr)_auto_auto] sm:grid-cols-[minmax(0,1fr)_200px_200px]">
        <span className="text-sm">{nome}</span>
        <span className="text-right text-sm font-mono tabular-nums pr-2 text-muted-foreground">ida {brl2(ida)}</span>
        <span className="text-right text-sm font-mono tabular-nums pr-2 text-muted-foreground">volta {brl2(volta)}</span>
      </div>
      <p className="ml-4 pl-4 text-[11px] text-muted-foreground">{nota}</p>
    </div>
  );
}
