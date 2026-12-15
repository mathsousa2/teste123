// Tela de quitação — APRESENTAÇÃO PURA.
//
// REGRA: nenhum número é calculado aqui. Tudo vem de `resumoQuitacao()`, que lê
// o resultado de `simularAmortizacao`. Amortizar, neste negócio, é comprar
// parcelas futuras pelo valor presente e eliminá-las: o cronograma é fixo e o
// saldo não é recomposto. Se a tela precisar de um número novo, quem passa a
// devolvê-lo é o motor — aqui não se improvisa conta.
import { useState } from "react";
import type { ResumoQuitacao } from "@/lib/finance/amortizacaoSim";
import { fmtBRL } from "@/lib/finance/schema";
import { COR_ETIQUETA } from "@/lib/finance/ia/etiquetas";
import { OrionEtiquetas } from "@/components/finance/OrionEtiquetas";
import {
  aporteValido,
  centavosDoTexto,
  mascararMoeda,
  reaisDeCentavos,
} from "@/lib/finance/ia/moedaMascara";
import { cn } from "@/lib/utils";

const CARTAO = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 20,
  padding: 14,
} as const;

/** Só para carimbo e rótulo curto: o centavo do aporte não informa nada ali. */
const semCentavos = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const pctPeriodo = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/* ------------------------------------------------------------------ *
 * Passo 1: o aporte mensal. Passo 2: confirmar e rodar.
 * Sem premissa preenchida, a tela não mostra resultado nenhum.
 * ------------------------------------------------------------------ */
export function CartaoPremissa({
  onRodar,
  rodando,
}: {
  onRodar: (reais: number) => void;
  rodando?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [passo, setPasso] = useState<1 | 2>(1);
  const centavos = centavosDoTexto(texto);
  const pronto = aporteValido(centavos);
  const reais = reaisDeCentavos(centavos);

  return (
    <div className="space-y-3" style={CARTAO} data-testid="quitacao-premissa">
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        {passo === 1 ? "Passo 1 de 2 — premissa" : "Passo 2 de 2 — confirmar"}
      </div>

      {passo === 1 ? (
        <>
          <div className="text-[14px] font-medium">
            Quanto você consegue aportar por mês, além das parcelas?
          </div>
          <div className="flex items-center gap-2">
            <input
              inputMode="numeric"
              aria-label="Aporte mensal"
              value={mascararMoeda(texto)}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && pronto) setPasso(2);
              }}
              placeholder="R$ 0,00"
              className="flex-1 min-w-0 min-h-[44px] bg-transparent outline-none focus-visible:border-primary"
              style={{
                fontSize: 20,
                border: "1px solid var(--input)",
                borderRadius: 14,
                padding: "0 14px",
              }}
            />
            <button
              type="button"
              disabled={!pronto}
              onClick={() => setPasso(2)}
              className="min-h-[44px] shrink-0 rounded-[14px] border border-primary/40 bg-primary/15 px-4 text-[14px] font-medium text-primary disabled:opacity-40"
            >
              Continuar
            </button>
          </div>
        </>
      ) : (
        <PremissaPasso2
          reais={reais}
          rodando={rodando}
          onVoltar={() => setPasso(1)}
          onRodar={() => onRodar(reais)}
        />
      )}
    </div>
  );
}

/** Passo 2 isolado — confirmação da premissa. Sem estado próprio, para ser testável. */
export function PremissaPasso2({
  reais,
  rodando,
  onVoltar,
  onRodar,
}: {
  reais: number;
  rodando?: boolean;
  onVoltar: () => void;
  onRodar: () => void;
}) {
  return (
    <div className="space-y-3" data-testid="quitacao-premissa-passo2">
      <div className="text-[14px] font-medium">
        Simular com aporte de {semCentavos(reais)} por mês, além das parcelas contratadas?
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onVoltar}
          className="min-h-[44px] rounded-[14px] border border-border px-4 text-[14px] text-muted-foreground"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={rodando}
          onClick={onRodar}
          className="min-h-[44px] rounded-[14px] border border-primary/40 bg-primary/15 px-4 text-[14px] font-medium text-primary disabled:opacity-40"
        >
          {rodando ? "Simulando…" : "Simular"}
        </button>
      </div>
    </div>
  );
}

function Barra({
  rotulo,
  valor,
  largura,
  acao,
  id,
}: {
  rotulo: string;
  valor: number;
  largura: number;
  acao?: boolean;
  id: string;
}) {
  return (
    <div className="space-y-1" data-testid={`barra-${id}`}>
      <div className="flex items-baseline gap-2 text-[12.5px]">
        <span
          className={acao ? "text-foreground" : "text-muted-foreground"}
          data-testid={`rotulo-${id}`}
        >
          {rotulo}
        </span>
        <span className="tabular-nums-mono ml-auto" data-testid={`valor-${id}`}>
          {fmtBRL(valor)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted/30">
        <div
          className={cn("h-full rounded-full", acao ? "bg-primary" : "bg-muted-foreground/40")}
          style={{ width: `${Math.max(0, Math.min(100, largura))}%` }}
        />
      </div>
    </div>
  );
}

function Linha({ k, v, destaque, id }: { k: string; v: string; destaque?: boolean; id: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5" data-testid={`linha-${id}`}>
      <span
        className={cn("text-[12.5px]", destaque ? "text-foreground" : "text-muted-foreground")}
        data-testid={`rotulo-${id}`}
      >
        {k}
      </span>
      <span
        className={cn("tabular-nums-mono text-[13.5px]", destaque && "font-semibold text-primary")}
        data-testid={`valor-${id}`}
      >
        {v}
      </span>
    </div>
  );
}

function Ressalva({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <p
      className="pl-3 text-[11.5px] leading-relaxed text-muted-foreground"
      style={{ borderLeft: `2px solid ${cor}` }}
    >
      {children}
    </p>
  );
}

export function ResultadoQuitacao({ resumo }: { resumo: ResumoQuitacao }) {
  const maior = Math.max(resumo.desembolsoSemAporte, resumo.desembolsoComAporte, 1);

  return (
    <div className="space-y-5" data-testid="quitacao-resultado">
      <OrionEtiquetas
        etiquetas={[
          { texto: `${resumo.contratosAbertos} CONTRATOS`, cor: "neutro" },
          { texto: "CONTRATADO", cor: "azul" },
          { texto: `APORTE ${semCentavos(resumo.aporteMensal)}/MÊS`, cor: "neutro" },
        ]}
      />

      <div>
        <div
          className="font-display text-[30px] font-semibold leading-tight"
          data-testid="quitacao-mes"
        >
          {resumo.fimLabel}
        </div>
        <p className="mt-1 text-[12.5px] text-muted-foreground" data-testid="quitacao-contexto">
          {resumo.mesesAntes} {resumo.mesesAntes === 1 ? "mês" : "meses"} antes do cronograma, com{" "}
          {resumo.contratosAbertos}{" "}
          {resumo.contratosAbertos === 1 ? "contrato aberto" : "contratos abertos"} e aporte de{" "}
          {semCentavos(resumo.aporteMensal)} por mês além das parcelas.
        </p>
      </div>

      <div className="space-y-3">
        <Barra
          rotulo="Sem aporte"
          valor={resumo.desembolsoSemAporte}
          largura={(resumo.desembolsoSemAporte / maior) * 100}
          id="sem-aporte"
        />
        <Barra
          rotulo="Com aporte"
          valor={resumo.desembolsoComAporte}
          largura={(resumo.desembolsoComAporte / maior) * 100}
          acao
          id="com-aporte"
        />
      </div>

      <div className="divide-y divide-border/60" data-testid="quitacao-numeros">
        <Linha k="Juros evitados" v={fmtBRL(resumo.jurosEvitados)} destaque id="juros-evitados" />
        {resumo.capitalizacaoNaoCorrigida !== null && (
          <Linha
            k="Capitalização não corrigida"
            v={fmtBRL(resumo.capitalizacaoNaoCorrigida)}
            id="capitalizacao"
          />
        )}
        {resumo.economiaLiquida !== null && (
          <Linha
            k="Economia líquida"
            v={fmtBRL(resumo.economiaLiquida)}
            destaque
            id="economia-liquida"
          />
        )}
        <Linha k="Aporte total no período" v={fmtBRL(resumo.aporteTotal)} id="aporte-total" />
        <Linha
          k="Retorno sobre o aporte no período"
          v={pctPeriodo(resumo.retornoSobreAporte)}
          id="retorno"
        />
        <Linha k="Quitação sem aporte" v={resumo.fimSemLabel} id="quitacao-sem-aporte" />
      </div>

      {resumo.notaCapitalizacao && (
        <p
          className="text-[11.5px] leading-relaxed text-muted-foreground"
          data-testid="quitacao-nota-capitalizacao"
        >
          {resumo.notaCapitalizacao}
        </p>
      )}

      <div className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Liberação de caixa
        </div>
        <div data-testid="quitacao-escada">
          {resumo.escada.map((d) => (
            <div
              key={d.id}
              data-testid="quitacao-degrau"
              className={cn(
                "flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-border/50 py-1.5 text-[12.5px]",
                d.ultimo && "border-b-0 font-medium text-foreground",
              )}
            >
              <span className="w-[120px] shrink-0 text-muted-foreground" data-testid="degrau-mes">
                {d.mesLabel}
              </span>
              <span className="min-w-0 flex-1" data-testid="degrau-label">
                {d.label}
                {d.ultimo && <span className="ml-2 text-[11px] text-primary">tudo quitado</span>}
              </span>
              <span className="tabular-nums-mono" data-testid="degrau-parcela">
                {fmtBRL(d.parcelaLiberada)}
              </span>
              <span
                className="tabular-nums-mono w-[110px] text-right text-muted-foreground"
                data-testid="degrau-acumulado"
              >
                {fmtBRL(d.acumuladoLiberado)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Ressalva cor={COR_ETIQUETA.ambar}>
          O aporte foi alocado pela taxa com que o banco desconta a parcela antecipada, que não é a
          taxa registrada no contrato. As parcelas liberadas pelos contratos quitados voltam para a
          amortização, e a capitalização resgatada de cada contrato quitado entra no orçamento de
          amortização do mês seguinte.
        </Ressalva>
        <Ressalva cor={COR_ETIQUETA.roxo}>
          A liquidação antecipada de FGI segue regra do BNDES e pode ter tarifa. No CDC empresarial
          a redução de juros não é automática: precisa ser pedida ao banco.
        </Ressalva>
      </div>
    </div>
  );
}

/**
 * A tela inteira. Sem `resumo` (premissa não confirmada) só o cartão aparece —
 * nenhum resultado é exibido.
 */
export function TelaQuitacao({
  resumo,
  onRodar,
  rodando,
}: {
  resumo: ResumoQuitacao | null;
  onRodar: (reais: number) => void;
  rodando?: boolean;
}) {
  return (
    <div className="space-y-5">
      <CartaoPremissa onRodar={onRodar} rodando={rodando} />
      {resumo && <ResultadoQuitacao resumo={resumo} />}
    </div>
  );
}
