/**
 * Configurações › Tabelas da folha (T2, D-50). Cada tabela oficial (INSS, IRRF, salário mínimo, salário-família,
 * FGTS, vale-transporte) com a vigência, o ato legal, o link e o estado «a conferir» / «conferida por X em DD/MM».
 * Ninguém digita número aqui: eles entram por migração, com a fonte. «Marcar como conferida» é ato de pessoa.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { conferirTabelaOficial, listarTabelasOficiais, type LinhaTela } from "@/lib/folha/tabelas.functions";
import { NOMES_TABELA, type NomeTabela } from "@/lib/folha/tabelas";
import "./unidades.css";

const CHAVE = ["m4", "tabelas-oficiais"] as const;
const ORDEM: NomeTabela[] = ["inss_empregado", "irrf_mensal", "irrf_reducao_mensal", "irrf_dependente", "irrf_desconto_simplificado", "salario_minimo", "salario_familia", "fgts", "vale_transporte"];
const real = (v: unknown) => (typeof v === "number" ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—");
const pct = (v: unknown) => (typeof v === "number" ? `${v.toLocaleString("pt-BR")}%` : "—");
const data = (d: string) => d.split("-").reverse().join("/");
const quando = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export function TabelasFolhaM4() {
  const ler = useServerFn(listarTabelasOficiais);
  const q = useQuery({ queryKey: CHAVE, queryFn: () => ler(), retry: false });
  if (q.isLoading) return <p className="un-nota">Carregando as tabelas…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler as tabelas: {(q.error as Error | null)?.message ?? "sem resposta"}.</p>;
  const { linhas, podeConferir } = q.data;
  const conferidas = linhas.filter((l) => l.conferido_em).length;
  return (
    <div className="un-col">
      <p className="un-nota">
        Os números oficiais que a folha usa, cada um com a lei de onde veio e desde quando vale. Quando a lei muda, entra uma linha nova e a
        antiga fica guardada. Conferidas: <b>{conferidas}</b> de {linhas.length}. A conferência é feita por uma pessoa (você ou o contador).
      </p>
      {ORDEM.map((t) => {
        const doTipo = linhas.filter((l) => l.tabela === t);
        if (!doTipo.length) return null;
        return (
          <section key={t} style={{ background: "var(--card, #fff)", border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 17 }}>{NOMES_TABELA[t]}</h3>
            {doTipo.map((l) => (
              <Vigencia key={l.id} l={l} podeConferir={podeConferir} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Vigencia({ l, podeConferir }: { l: LinhaTela; podeConferir: boolean }) {
  const qc = useQueryClient();
  const conferir = useServerFn(conferirTabelaOficial);
  const [certeza, setCerteza] = useState(false);
  const m = useMutation({
    mutationFn: () => conferir({ data: { id: l.id } }),
    onSuccess: () => {
      toast.success("Marcada como conferida.");
      setCerteza(false);
      void qc.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div style={{ borderTop: "1px solid rgba(15, 46, 61, 0.08)", paddingTop: 10, display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
        <b>
          {l.vigente_ate ? `De ${data(l.vigente_desde)} a ${data(l.vigente_ate)}` : `Desde ${data(l.vigente_desde)}`}
        </b>
        {l.conferido_em ? (
          <span style={{ fontSize: 13 }}>✓ Conferida por {l.conferido_por_nome} em {quando(l.conferido_em)}</span>
        ) : (
          <span style={{ fontSize: 13, fontWeight: 600 }}>A conferir</span>
        )}
      </div>
      <Dados l={l} />
      <p className="un-nota" style={{ margin: 0 }}>
        Fonte:{" "}
        <a href={l.fonte_url} target="_blank" rel="noreferrer">
          {l.fonte_ato}
        </a>
        {l.observacao ? <> — {l.observacao}</> : null}
      </p>
      {podeConferir && !l.conferido_em && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {!certeza ? (
            <button type="button" className="un-bt-cl" onClick={() => setCerteza(true)}>
              Marcar como conferida
            </button>
          ) : (
            <>
              <span style={{ fontSize: 13 }}>Você conferiu estes números com o ato oficial?</span>
              <button type="button" className="un-bt-cl" disabled={m.isPending} onClick={() => m.mutate()}>
                Sim, conferi
              </button>
              <button type="button" className="un-bt-cl" onClick={() => setCerteza(false)}>
                Cancelar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Dados({ l }: { l: LinhaTela }) {
  const d = JSON.parse(l.dadosJson) as Record<string, unknown>;
  const td = { padding: "2px 16px 2px 0", fontVariantNumeric: "tabular-nums" } as const;
  if (l.tabela === "inss_empregado" || l.tabela === "irrf_mensal") {
    const faixas = (d.faixas ?? []) as { ate: number | null; aliquota: number; deduzir?: number }[];
    return (
      <table style={{ fontSize: 13, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...td, textAlign: "left" }}>Faixa</th>
            <th style={{ ...td, textAlign: "left" }}>Alíquota</th>
            {l.tabela === "irrf_mensal" && <th style={{ ...td, textAlign: "left" }}>Parcela a deduzir</th>}
          </tr>
        </thead>
        <tbody>
          {faixas.map((f, i) => (
            <tr key={i}>
              <td style={td}>{f.ate === null ? `acima de ${real(faixas[i - 1]?.ate)}` : `até ${real(f.ate)}`}</td>
              <td style={td}>{pct(f.aliquota)}</td>
              {l.tabela === "irrf_mensal" && <td style={td}>{real(f.deduzir)}</td>}
            </tr>
          ))}
          {l.tabela === "inss_empregado" && (
            <tr>
              <td style={td}>Teto</td>
              <td style={td}>{real(d.teto)}</td>
            </tr>
          )}
        </tbody>
      </table>
    );
  }
  const linhas: [string, string][] =
    l.tabela === "irrf_reducao_mensal"
      ? [
          ["Rendimento até " + real(d.isento_ate), `redução de até ${real(d.reducao_maxima)} (imposto zero)`],
          [`De ${real(typeof d.isento_ate === "number" ? d.isento_ate + 0.01 : null)} a ${real(d.faixa_ate)}`, `${real(d.constante)} − ${String(d.fator).replace(".", ",")} × rendimento`],
          [`Acima de ${real(d.faixa_ate)}`, "sem redução"],
        ]
      : l.tabela === "irrf_dependente"
        ? [["Por dependente", real(d.valor)]]
        : l.tabela === "irrf_desconto_simplificado"
          ? [["Desconto simplificado", `${pct(d.percentual_da_faixa_isenta)} do limite da faixa isenta`]]
          : l.tabela === "salario_minimo"
            ? [["Mensal", real(d.mensal)], ["Diário", real(d.diario)], ["Por hora", real(d.horario)]]
            : l.tabela === "salario_familia"
              ? [["Cota por filho", real(d.cota)], ["Para quem ganha até", real(d.limite_remuneracao)]]
              : l.tabela === "fgts"
                ? [["Depósito mensal", pct(d.percentual)]]
                : [["Desconto máximo do salário básico", pct(d.percentual_maximo_desconto)]];
  return (
    <table style={{ fontSize: 13, borderCollapse: "collapse" }}>
      <tbody>
        {linhas.map(([a, b]) => (
          <tr key={a}>
            <td style={td}>{a}</td>
            <td style={td}>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
