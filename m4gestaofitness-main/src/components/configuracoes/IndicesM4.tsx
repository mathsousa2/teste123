/**
 * Configurações › Índices oficiais (T1, D-50). Mostra o que a rotina diária leu das fontes oficiais (IBGE e Banco
 * Central), com a data da última leitura e o erro quando a fonte estava fora do ar. Só leitura: ninguém digita
 * índice — o número vem da fonte.
 */
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listarIndices, type PainelIndice } from "@/lib/indices/indices.functions";
import "./unidades.css";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const nomeMes = (aaaamm: string) => `${MES[Number(aaaamm.slice(5, 7)) - 1]}/${aaaamm.slice(0, 4)}`;
const pct = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`;
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function IndicesM4() {
  const ler = useServerFn(listarIndices);
  const q = useQuery({ queryKey: ["m4", "indices"], queryFn: () => ler(), retry: false });
  if (q.isLoading) return <p className="un-nota">Carregando os índices…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler os índices: {(q.error as Error | null)?.message ?? "sem resposta"}.</p>;
  return (
    <div className="un-col">
      <p className="un-nota">
        Lidos todo dia, às 9h, direto do IBGE e do Banco Central. Cada valor é a variação do mês. Quando uma fonte está fora do ar,
        nada é gravado e a leitura tenta de novo no dia seguinte.
      </p>
      {q.data.map((p) => (
        <CartaoIndice key={p.indice} p={p} />
      ))}
    </div>
  );
}

function CartaoIndice({ p }: { p: PainelIndice }) {
  const ultimo = p.meses[0];
  const t = p.ultimaTentativa;
  return (
    <section style={{ background: "var(--card, #fff)", border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 10 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
        <h3 style={{ margin: 0, fontSize: 18 }}>{p.nome}</h3>
        <a href={p.fonteUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>
          {p.fonte}
        </a>
      </header>

      {!ultimo ? (
        <p className="un-nota">Ainda não há nenhum mês gravado.</p>
      ) : (
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <span>
            <small className="un-nota">Último mês</small>
            <br />
            <b>{pct(ultimo.valor)}</b> em {nomeMes(ultimo.mes)}
          </span>
          <span>
            <small className="un-nota">Acumulado em 12 meses</small>
            <br />
            {p.acumulado12 ? (
              <>
                <b>{pct(p.acumulado12.percentual)}</b> ({nomeMes(p.acumulado12.de)} a {nomeMes(p.acumulado12.ate)})
              </>
            ) : (
              <span>não sei: falta algum mês</span>
            )}
          </span>
          <span>
            <small className="un-nota">Meses gravados</small>
            <br />
            {p.totalMeses}
          </span>
        </div>
      )}

      <p className="un-nota" style={{ margin: 0 }}>
        {p.ultimaLeituraOk ? `Última leitura que deu certo: ${quando(p.ultimaLeituraOk)}.` : "Nenhuma leitura deu certo ainda."}
        {t && !t.ok && (
          <>
            {" "}
            <b>Última tentativa ({quando(t.em)}) falhou:</b> {(t.erro ?? "sem detalhe").replace(/\.+$/, "")}. A rotina tenta de novo amanhã.
          </>
        )}
      </p>

      {p.meses.length > 0 && (
        <details>
          <summary style={{ cursor: "pointer", fontSize: 13 }}>Ver os últimos 12 meses</summary>
          <table style={{ marginTop: 8, fontSize: 13, borderCollapse: "collapse" }}>
            <tbody>
              {p.meses.map((m) => (
                <tr key={m.mes}>
                  <td style={{ padding: "2px 16px 2px 0" }}>{nomeMes(m.mes)}</td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pct(m.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
