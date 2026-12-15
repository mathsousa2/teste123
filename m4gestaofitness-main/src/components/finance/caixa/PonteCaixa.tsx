import { Faixa } from "@/components/finance/dre/Faixa";
import { ChipOrigem, type OrigemDaLinha } from "@/components/finance/dre/ChipOrigem";
import type { Ponte } from "@/lib/finance/caixa/dfc";
import { diaAnterior, type ReguaDiaria } from "@/lib/finance/caixa/reguaDiaria";
import type { PontasDoMes, Ponta, Veredicto } from "@/lib/finance/pontasDoMes";
import { cn } from "@/lib/utils";
import { brl2, ddmm } from "./formato";
import { Moeda } from "./Moeda";

function LinhaPonte({ nome, valor, origem, mudo, comSinal, testId }: {
  nome: string;
  /** número (impresso em módulo — o sinal está no nome — salvo `comSinal`) ou o texto do estado. */
  valor: number | string;
  /**
   * De onde o número veio — só quando NÃO é o extrato (o extrato é a origem de tudo aqui, e um
   * chip «banco» em toda linha não distingue nada) e só quando há número: origem de um número
   * que não existe é chip mentindo.
   */
  origem?: OrigemDaLinha;
  mudo?: boolean;
  /** imprime o sinal do número: para linhas cujo nome não o carrega (resultado, variação medida). */
  comSinal?: boolean;
  testId?: string;
}) {
  const temNumero = typeof valor === "number";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-1.5 text-sm" data-testid={testId}>
      <span className="flex items-center gap-2 flex-wrap min-w-0">{nome} {origem && temNumero && <ChipOrigem origem={origem} />}</span>
      <span className={cn("font-mono tabular-nums whitespace-nowrap", mudo || !temNumero ? "text-muted-foreground" : "text-foreground")}>
        {temNumero ? `${comSinal && valor < 0 ? "−" : ""}${brl2(Math.abs(valor))}` : valor}
      </span>
    </div>
  );
}

/** A faixa de subtotal, ou a linha muda quando o número não existe. */
function FaixaOuTexto({ nome, valor, texto, chave, tone, testId }: {
  nome: string; valor: number | null; texto: string; chave?: boolean; tone?: "positive" | "negative"; testId?: string;
}) {
  if (valor === null) return <LinhaPonte nome={nome} valor={texto} mudo testId={testId} />;
  return <Faixa nome={nome} valor={valor} chave={chave} tone={tone} testId={testId} />;
}

/** «lido do banco em 01/10» / «anotado (fonte) em 01/10» — a origem de uma ponta que existe. */
const origemDaPonta = (p: Exclude<Ponta, { estado: "nao-sei" }>): string =>
  p.estado === "anotado" ? `anotado (${p.fonte}) em ${ddmm(p.data)}` : `lido do banco em ${ddmm(p.data)}`;

/** «DD/MM HH:MM» de um instante, em São Paulo — a hora de uma corrida do EVO. */
const quando = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

/**
 * A PONTE · método indireto. A DRE mais o que ainda não virou dinheiro tem de dar o mesmo caixa
 * operacional que o extrato dá — e como os Δ vêm de livro próprio, a ponte PODE não fechar; quando
 * não fecha, é achado (registro 2026-09-15_1551). Nesta leva o Δ a pagar não existe (os cadastros
 * não têm vencimento), então «caixa operacional pela DRE» fica em «não dá para calcular», e a
 * tela diz o que falta em vez de fingir zero (§3).
 *
 * ⚠️ O Δ a receber, como o brief o definiu (a receber do mês − a receber do mês anterior), foi
 *    escrito para uma DRE BRUTA; a DRE M4 já deduz a inadimplência do mês, e o «a receber» é o
 *    estado na data da corrida, não no fim do mês. A revisão de 15/09/2026 mediu (vendeu 100,
 *    caiu 80, do anterior caíram 25: caixa 105, a fórmula dá 65) e a escolha — trocar por
 *    «(+) recebido no mês de competências anteriores» ou somar a inadimplência de volta — é do
 *    Gustavo. Até lá a linha continua a do brief, e a data da corrida vai impressa ao lado.
 *
 * 🔴 UMA convenção de sinal e UMA tolerância: «não explicado» = extrato − explicado (a mesma de
 *    `reguaDiaria`), e a cor vem do `veredicto` de `conferirMes` (R$ 0,01 com as duas pontas do banco, R$ 50 com ponta anotada — régua de 13/12/2026, a mesma da
 *    Conciliação) — não de um segundo limiar de meio centavo. Agosto de Rio das Pedras fecha em
 *    verde com +8,06 nos dois lugares.
 */
export function PonteCaixa({ ponte, pontas, veredicto, corridas, regua, diasDoMes, mesLabel }: {
  ponte: Ponte;
  pontas: PontasDoMes;
  veredicto: Veredicto;
  /** `finished_at` das corridas do EVO — quando o «a receber» foi medido. */
  corridas: { mes: string | null; anterior: string | null };
  regua: ReguaDiaria | null;
  diasDoMes: number;
  /** «setembro» — para «Resultado líquido de setembro». */
  mesLabel: string;
}) {
  const temPontas = veredicto.tipo !== "incompleto";
  const variacaoMedida = temPontas ? Number((veredicto.fechamento - veredicto.abertura).toFixed(2)) : null;
  const naoExplicado = variacaoMedida === null ? null : Number((variacaoMedida - ponte.variacaoCalculada).toFixed(2));
  const faltaDelta = ponte.aReceber.delta === null ? "faltam Δ a receber e Δ a pagar" : "falta Δ a pagar";
  const mesInteiro = regua !== null && regua.diasConferidos === diasDoMes;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden" data-testid="ponte-caixa">
      <div className="px-4 py-3 flex items-center gap-2 flex-wrap">
        <span className="font-display font-semibold text-sm">A ponte · método indireto</span>
        <span className="text-[11px] text-muted-foreground">a DRE + o que ainda não virou dinheiro tem de dar o mesmo caixa operacional que o extrato dá</span>
      </div>
      <div className="border-t border-border divide-y divide-border/60">
        <LinhaPonte nome={`Resultado líquido de ${mesLabel}`} valor={ponte.resultado} comSinal origem="dre" testId="ponte-resultado" />
        <LinhaPonte nome="(+) Depreciação e amortização — não saiu dinheiro" valor={ponte.da} origem="dre" />
        <LinhaPonte
          nome={`(${ponte.aReceber.delta !== null && ponte.aReceber.delta < 0 ? "+" : "–"}) Δ Contas a receber — vendido e ainda não caído (a receber do mês menos o do mês anterior)`}
          valor={ponte.aReceber.delta === null
            ? `não medido — ${ponte.aReceber.mes === null ? "o mês" : "o mês anterior"} não tem corrida completa do EVO por competência`
            : ponte.aReceber.delta}
          mudo={ponte.aReceber.delta === null}
          origem="evo_competencia"
          testId="ponte-a-receber"
        />
        {ponte.aReceber.delta !== null && (
          <p className="px-4 pb-1.5 -mt-1 text-[11px] text-muted-foreground" data-testid="ponte-a-receber-corridas">
            a receber: <Moeda v={ponte.aReceber.mes ?? 0} /> neste mês{corridas.mes && <> (corrida de {quando(corridas.mes)})</>} ·{" "}
            <Moeda v={ponte.aReceber.anterior ?? 0} /> no anterior{corridas.anterior && <> (corrida de {quando(corridas.anterior)})</>} — é o que ainda não tinha caído{" "}
            <span className="text-foreground">na data da corrida</span>, não o saldo a receber no fim de cada mês.
          </p>
        )}
        <LinhaPonte
          nome="(+) Δ Contas a pagar — reconhecido e ainda não pago"
          valor="não medido — os cadastros ainda não têm vencimento"
          mudo
          testId="ponte-a-pagar"
        />
      </div>
      <div className="border-t border-border">
        <FaixaOuTexto nome="= Caixa operacional pela DRE" valor={ponte.operacionalPelaDre} texto={`não dá para calcular: ${faltaDelta}`} testId="ponte-operacional-dre" />
        <Faixa nome="= Caixa operacional pelo extrato" valor={ponte.operacionalPeloExtrato} testId="ponte-operacional-extrato" />
        <div className="px-2 pb-1">
          <FaixaOuTexto
            nome="= Diferença DRE × extrato"
            valor={ponte.diferenca}
            texto="só quando os dois lados existirem"
            chave
            tone={ponte.diferenca !== null && Math.abs(ponte.diferenca) < 0.005 ? "positive" : "negative"}
            testId="ponte-diferenca"
          />
        </div>
        <p className="px-4 pb-3 text-[11px] text-muted-foreground">
          Diferente de zero aponta para uma de três coisas: falta lançamento na DRE, falta destino numa linha do extrato, ou um Δ mal medido.
        </p>
      </div>
      <div className="border-t border-border divide-y divide-border/60">
        <LinhaPonte nome="(–) Investimentos (CAPEX)" valor={ponte.capex ?? "em branco"} mudo={ponte.capex === null} />
        <LinhaPonte nome="(–) Amortização de principal" valor={ponte.principal ?? "em branco"} mudo={ponte.principal === null} origem={ponte.principalComCronograma ? "cronograma" : undefined} />
        {ponte.amortizacaoExtra !== null && (
          <LinhaPonte nome="(–) Amortização extraordinária" valor={ponte.amortizacaoExtra} />
        )}
        <LinhaPonte
          nome={`(${ponte.aportesLiq >= 0 ? "+" : "–"}) Aportes e distribuição`}
          valor={ponte.aportesLiq === 0 ? "nenhuma linha" : ponte.aportesLiq}
          mudo={ponte.aportesLiq === 0}
        />
        {ponte.financiamentoEntradas > 0 && (
          <LinhaPonte nome="(+) Entrou em financiamento — empréstimo tomado ou estorno" valor={ponte.financiamentoEntradas} />
        )}
        <LinhaPonte
          nome={`(${ponte.grupoLiq >= 0 ? "+" : "–"}) Empresas do grupo — líquido`}
          valor={ponte.grupoLiq === 0 ? "ida = volta" : ponte.grupoLiq}
          mudo={ponte.grupoLiq === 0}
          testId="ponte-grupo"
        />
      </div>
      <div className="border-t border-border">
        <Faixa nome="= Variação do saldo (calculada)" valor={ponte.variacaoCalculada} testId="ponte-variacao-calculada" />
        <div className="divide-y divide-border/60">
          {/* A leitura do dia 1 às 06:10 descreve a conta no fim do dia anterior: o rótulo é a data
              civil que o saldo descreve, a origem é a data da leitura — a mesma convenção do cartão. */}
          <LinhaPonte
            nome={pontas.abertura.estado === "nao-sei"
              ? "Saldo na abertura"
              : `Saldo na abertura — em ${ddmm(diaAnterior(pontas.abertura.data))} · ${origemDaPonta(pontas.abertura)} · disponível + aplicado`}
            valor={pontas.abertura.estado === "nao-sei" ? "não sei — sem leitura de saldo" : pontas.abertura.valor}
            mudo={pontas.abertura.estado === "nao-sei"}
            testId="ponte-abertura"
          />
          <LinhaPonte
            nome={pontas.fechamento.estado === "nao-sei"
              ? "Saldo no fechamento"
              : `Saldo no fechamento — em ${ddmm(diaAnterior(pontas.fechamento.data))} · ${origemDaPonta(pontas.fechamento)} · disponível + aplicado`}
            valor={pontas.fechamento.estado === "nao-sei" ? "não sei — sem leitura de saldo" : pontas.fechamento.valor}
            mudo={pontas.fechamento.estado === "nao-sei"}
            testId="ponte-fechamento"
          />
          <LinhaPonte
            nome="Variação medida nas pontas"
            valor={variacaoMedida === null ? `não dá para conferir: falta a ponta de ${veredicto.tipo === "incompleto" ? (veredicto.falta === "as duas" ? "abertura e a de fechamento" : veredicto.falta) : ""}` : variacaoMedida}
            mudo={variacaoMedida === null}
            comSinal
            testId="ponte-variacao-medida"
          />
        </div>
        <div className="px-2 pb-2">
          <FaixaOuTexto
            nome="= Não explicado no mês (extrato − explicado)"
            valor={naoExplicado}
            texto="só com as duas pontas"
            chave
            tone={veredicto.tipo === "fecha" ? "positive" : "negative"}
            testId="ponte-nao-explicado"
          />
        </div>
        <p className="px-4 pb-3 text-[11px] text-muted-foreground" data-testid="ponte-e-regua">
          {regua === null
            ? "A régua ao lado só tem as pontas — sem leituras diárias, não há número dia a dia para bater com este."
            : mesInteiro
              ? "É o mesmo número da régua ao lado, somado dia a dia: saldo que se moveu sem lançamento importado."
              : `A régua ao lado confere só ${regua.diasConferidos} ${regua.diasConferidos === 1 ? "dia" : "dias"} dos ${diasDoMes} (os com leitura em d e em d+1) — não é o mês inteiro, e os dois números não têm de bater.`}
        </p>
      </div>
    </div>
  );
}
