import { useState } from "react";
import { ehLinhaDeTotal, indiceForaDaCurva } from "@/lib/finance/ia/quebra";

type Linha = {
  rotulo: string;
  valor: string;
  bruto?: number;
  /** quebra a tabela em blocos com título próprio; "Detalhe" nasce fechado */
  grupo?: string;
  /** só aparece quando dois resultados são mostrados lado a lado */
  apenasComparativo?: boolean;
};
export type Bloco = {
  ferramenta: string;
  titulo: string;
  linhas: Linha[];
  /** mostra só as N primeiras; o resto abre num toque */
  colapsarApos?: number;
};

/** Grupo que nasce fechado — contabilidade, não decisão. */
const GRUPO_FECHADO = "Detalhe";

function Corpo({ linhas }: { linhas: Linha[] }) {
  const dados = linhas.map((l) => (ehLinhaDeTotal(l.rotulo) ? null : numeroDe(l)));
  const fora = indiceForaDaCurva(dados);
  return (
    <table className="w-full text-[12px]">
      <tbody>
        {linhas.map((l, k) => {
          const total = ehLinhaDeTotal(l.rotulo);
          return (
            <tr
              key={k}
              className={
                total
                  ? "border-t border-border/60"
                  : `border-b border-border/40 last:border-0 ${k === fora ? "bg-destructive/10" : ""}`
              }
            >
              <td
                className={
                  total
                    ? "px-3 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"
                    : `px-3 py-1.5 ${k === fora ? "text-destructive" : "text-muted-foreground"}`
                }
              >
                {l.rotulo}
              </td>
              <td
                className={`px-3 py-1.5 text-right tabular-nums ${total ? "font-medium" : k === fora ? "text-destructive" : ""}`}
              >
                {l.valor}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}


/** Um grupo com título; o "Detalhe" abre num clique. */
function Grupo({ nome, linhas }: { nome: string; linhas: Linha[] }) {
  const fechavel = nome === GRUPO_FECHADO;
  const [aberto, setAberto] = useState(!fechavel);
  return (
    <div className="border-b border-border/60 last:border-0">
      {fechavel ? (
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          className="w-full px-3 py-1.5 text-left text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          {nome} {aberto ? "−" : "+"}
        </button>
      ) : (
        <div className="px-3 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">{nome}</div>
      )}
      {aberto && <Corpo linhas={linhas} />}
    </div>
  );
}

/** Tabela simples com corte: as maiores primeiro, o resto atrás de um toque. */
function TabelaLinhas({ linhas: todas, colapsarApos }: { linhas: Linha[]; colapsarApos?: number }) {
  const [aberto, setAberto] = useState(false);
  const linhas = todas.filter((l) => !l.apenasComparativo);

  const grupos: { nome: string; linhas: Linha[] }[] = [];
  for (const l of linhas) {
    if (!l.grupo) continue;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.nome === l.grupo) ultimo.linhas.push(l);
    else grupos.push({ nome: l.grupo, linhas: [l] });
  }
  if (grupos.length && grupos.reduce((n, g) => n + g.linhas.length, 0) === linhas.length) {
    return (
      <>
        {grupos.map((g, i) => (
          <Grupo key={i} nome={g.nome} linhas={g.linhas} />
        ))}
      </>
    );
  }

  const corta = typeof colapsarApos === "number" && linhas.length > colapsarApos + 1;
  const visiveis = corta && !aberto ? linhas.slice(0, colapsarApos) : linhas;
  const ocultas = corta ? linhas.length - colapsarApos! : 0;
  return (
    <>
      <Corpo linhas={visiveis} />
      {corta && !aberto && (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="w-full px-3 py-1.5 text-[11px] text-left text-muted-foreground hover:text-foreground border-t border-border/40"
        >
          Ver as outras {ocultas} linha{ocultas === 1 ? "" : "s"}
        </button>
      )}
    </>
  );
}

/** Prefixo comum entre os títulos vira o título do quadro; o resto diferencia as colunas. */
function prefixoComum(titulos: string[]): string {
  if (titulos.length < 2) return "";
  const partes = titulos.map((t) => t.split(/\s+/));
  const min = Math.min(...partes.map((p) => p.length));
  const comum: string[] = [];
  for (let i = 0; i < min; i++) {
    const w = partes[0]![i]!;
    if (partes.every((p) => p[i] === w)) comum.push(w);
    else break;
  }
  return comum.join(" ");
}

function rotuloColuna(titulo: string, prefixo: string): string {
  let t = titulo;
  if (prefixo && t.startsWith(prefixo)) t = t.slice(prefixo.length);
  t = t.replace(/^[\s—–\-:,]+/, "").trim();
  return t || titulo;
}

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });

/** Extrai o número de um valor já formatado, quando o bruto não veio. */
function numeroDe(l: Linha): number | null {
  if (typeof l.bruto === "number" && Number.isFinite(l.bruto)) return l.bruto;
  const m = l.valor.replace(/\s/g, "").match(/-?\d{1,3}(\.\d{3})*(,\d+)?|-?\d+([.,]\d+)?/);
  if (!m) return null;
  const bruto = m[0].includes(",")
    ? Number(m[0].replace(/\./g, "").replace(",", "."))
    : Number(m[0].replace(/\.(?=\d{3}\b)/g, ""));
  return Number.isFinite(bruto) ? bruto : null;
}

function formatarDiferenca(a: Linha, b: Linha): string {
  const na = numeroDe(a);
  const nb = numeroDe(b);
  if (na === null || nb === null) return a.valor === b.valor ? "—" : "difere";
  const d = Math.abs(nb - na);
  if (d === 0) return "—";
  const texto = `${a.valor} ${b.valor}`.toLowerCase();
  if (texto.includes("r$")) return brl(d);
  if (texto.includes("mês") || texto.includes("mes")) {
    const n = Math.round(d);
    return `${n} ${n === 1 ? "mês" : "meses"}`;
  }
  if (texto.includes("%")) return `${d.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return d.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function mesmasLinhas(listas: Linha[][]): boolean {
  const base = listas[0]!.map((l) => l.rotulo);
  if (!base.length) return false;
  return listas.every((ls) => ls.length === base.length && ls.every((l, i) => l.rotulo === base[i]));
}

/**
 * No comparativo o "Detalhe" fica de fora: lado a lado só vale o que decide.
 * Quando não há grupo nenhum, a lista passa inteira (comportamento antigo).
 */
function linhasComparaveis(linhas: Linha[]): Linha[] {
  return linhas.some((l) => l.grupo) ? linhas.filter((l) => l.grupo !== GRUPO_FECHADO) : linhas;
}

function Quadro({ titulo, children }: { titulo?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/60 overflow-hidden">
      {titulo && (
        <div className="px-3 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/60">
          {titulo}
        </div>
      )}
      {children}
    </div>
  );
}

export function OrionResultados({ blocos }: { blocos: Bloco[] }) {
  const validos = blocos.filter((b) => b.linhas.length > 0);
  if (!validos.length) return null;

  // Um resultado só: tabela simples.
  if (validos.length === 1) {
    const b = validos[0]!;
    return (
      <Quadro titulo={b.titulo}>
        <TabelaLinhas linhas={b.linhas} colapsarApos={b.colapsarApos} />
      </Quadro>
    );
  }

  // Mesma ferramenta 2-3x com rótulos coincidentes: comparativo lado a lado.
  const mesmaFerramenta = validos.every((b) => b.ferramenta === validos[0]!.ferramenta);
  const colunas = validos.map((b) => linhasComparaveis(b.linhas));
  if (validos.length <= 3 && mesmaFerramenta && mesmasLinhas(colunas)) {
    const prefixo = prefixoComum(validos.map((b) => b.titulo));
    const comDiferenca = validos.length === 2;
    return (
      <Quadro titulo={prefixo || validos[0]!.titulo}>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-border/60">
                <th className="px-3 py-1.5 text-left font-medium text-muted-foreground" />
                {validos.map((b, i) => (
                  <th key={i} className="px-3 py-1.5 text-right font-medium whitespace-nowrap">
                    {rotuloColuna(b.titulo, prefixo)}
                  </th>
                ))}
                {comDiferenca && (
                  <th className="px-3 py-1.5 text-right font-medium text-muted-foreground whitespace-nowrap">
                    Diferença
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {colunas[0]!.map((l, k) => (
                <tr key={k} className="border-b border-border/40 last:border-0">
                  <td className="px-3 py-1.5 text-muted-foreground whitespace-nowrap">{l.rotulo}</td>
                  {colunas.map((ls, i) => (
                    <td key={i} className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                      {ls[k]!.valor}
                    </td>
                  ))}
                  {comDiferenca && (
                    <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap text-muted-foreground">
                      {formatarDiferenca(colunas[0]![k]!, colunas[1]![k]!)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Quadro>
    );
  }

  // Caso geral: um card por resultado.
  return (
    <div className="space-y-2">
      {validos.map((b, i) => (
        <Quadro key={i} titulo={b.titulo}>
          <TabelaLinhas linhas={b.linhas} colapsarApos={b.colapsarApos} />
        </Quadro>
      ))}
    </div>
  );
}
