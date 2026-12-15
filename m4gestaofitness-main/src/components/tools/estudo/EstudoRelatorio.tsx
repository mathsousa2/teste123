// Relatório do estudo de ponto para imprimir/salvar em PDF — padrão M4 (marinho, verde, creme; Sora + Manrope).
// Mesmo esquema do Pátio (PatioPrint): a folha fica RENDERIZADA fora da tela e o @media print mostra só ela.
// A foto do mapa vem do canvas do MapLibre (preserveDrawingBuffer), tirada na hora de imprimir (ou ao fixar).
// Estrutura (26/11/2026, pedido do Gustavo «o completo parece o resumo»): organizada por PERGUNTAS de quem vai abrir
// uma academia, e cada número comparado com a régua da cidade de SP (regiao_referencia) — ver analisar().
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import {
  ROTULO_TIPO,
  academiasUnicas,
  analisar,
  enderecoPorExtenso,
  frasesResumo,
  indicadores,
  distritoXArea,
  mercadoPotencial,
  polosDeFluxo,
  raioxTexto,
  metros,
  regua,
  reaisCurto,
  temDadoCapital,
  foraDaGrandeSp,
  termometro as calcTermometro,
  rotuloStart,
  rotuloAgregadores,
  textoAgregador,
  type Concorrencia,
  textosTicket,
  type LinhaTermometro,
  type Termometro,
  n,
  reais,
  rotuloArea,
  type ClasseRenda,
  type Comparativo,
  type EnderecoAchado,
  type Estudo,
  diferenca,
  textoIndependentes,
} from "@/lib/tools/estudoPonto";

/** `mapa` = foto do mapa tirada na hora de fixar (para o relatório de comparação). */
export type EstudoFixado = { ponto: EnderecoAchado; r: Estudo; mapa?: string | null };
/** Interno = com método e fontes por base. Cliente = «Relatório M4 de Inteligência de Mercado», sem a receita
 *  (método, nomes das bases, termos técnicos); mantém fontes oficiais genéricas, aviso de estimativa e o crédito
 *  obrigatório do mapa (licença do OpenStreetMap). Resumo = 1–2 páginas. Comparação = todos os endereços lado a lado. */
export type ModoRelatorio = {
  publico: "interno" | "cliente";
  tamanho: "completo" | "resumo" | "comparacao";
  /** Anexo complementar «área × distrito» no fim do completo — opcional, desligado por padrão. */
  anexoDistrito?: boolean;
  /** Termômetro Gaviões — opcional e SÓ no interno (dado interno da rede; nunca no relatório para cliente). */
  termometro?: boolean;
};

const MARINHO = "#0F2E3D";
const VERDE = "#90D67C";
const VERDE_ESCURO = "#3f9b52";
const CREME = "#F4F1EA";
const AMBAR = "#e8954a";
const LINHA = "#e4e0d6";
const CINZA = "#5d6b72";
/** Cor de cada endereço na comparação (1º, 2º, 3º, 4º). */
const CORES_PONTO = [MARINHO, VERDE_ESCURO, AMBAR, "#7c5cbf"];

const CSS = `
.estudo-print { position: fixed; left: -20000px; top: 0; width: 210mm; pointer-events: none; z-index: -1; }
@media print {
  @page { size: A4 portrait; margin: 0; }
  body > *:not(.estudo-print) { display: none !important; }
  .estudo-print { position: static; left: auto; width: 100%; display: block !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .estudo-print .folha { width: 100%; border-collapse: collapse; }
  .estudo-print .folha > thead > tr > td, .estudo-print .folha > tfoot > tr > td { height: 12mm; padding: 0; }
  .estudo-print .folha > tbody > tr > td { padding: 0 14mm; }
  .estudo-print .bloco, .estudo-print .duas, .estudo-print .kpis, .estudo-print ul, .estudo-print .cartao { break-inside: avoid; page-break-inside: avoid; }
  .estudo-print .quebra { break-before: page; page-break-before: always; }
  .estudo-print h2, .estudo-print h3, .estudo-print .pergunta { break-after: avoid; page-break-after: avoid; }
  .estudo-print tr { break-inside: avoid; page-break-inside: avoid; }
}
.estudo-print { font-family: Manrope, system-ui, sans-serif; font-size: 9.5pt; line-height: 1.45; color: #16222a; background: #fff; }
.estudo-print li, .estudo-print td, .estudo-print p { color: inherit; }
.estudo-print h1, .estudo-print h2, .estudo-print h3 { font-family: Sora, system-ui, sans-serif; margin: 0; color: ${MARINHO}; }
.estudo-print h2 { font-size: 13pt; margin: 8mm 0 1mm; padding-bottom: 1.5mm; border-bottom: 2px solid ${VERDE}; }
.estudo-print h3 { font-size: 10pt; margin: 4mm 0 1.5mm; }
.estudo-print .pergunta { color: ${CINZA}; font-size: 9pt; margin: 0 0 3mm; }
.estudo-print .nota { color: ${CINZA}; font-size: 7.5pt; }
.estudo-print table.dados { width: 100%; border-collapse: collapse; }
.estudo-print table.dados td, .estudo-print table.dados th { padding: 1.1mm 1.5mm; border-bottom: 0.3mm solid ${LINHA}; text-align: left; vertical-align: middle; }
.estudo-print table.dados th { font-size: 7.5pt; color: ${CINZA}; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.estudo-print .v { text-align: right !important; white-space: nowrap; }
.estudo-print .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5mm; margin-top: 4mm; }
.estudo-print .kpi { background: ${CREME}; border-radius: 2.5mm; padding: 3mm; }
.estudo-print .kpi .r { font-size: 6.8pt; text-transform: uppercase; letter-spacing: .07em; color: ${CINZA}; font-weight: 600; }
.estudo-print .kpi .val { font-family: Sora, system-ui, sans-serif; font-weight: 700; font-size: 14pt; color: ${MARINHO}; margin-top: 1mm; }
.estudo-print .kpi .a { font-size: 7pt; color: ${CINZA}; margin-top: .5mm; }
.estudo-print .duas { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.estudo-print .cartao { border-radius: 2.5mm; padding: 3.5mm 4mm; }
.estudo-print .cartao ul { margin: 0; padding-left: 4mm; }
.estudo-print .cartao li { margin-bottom: 1.2mm; }
.estudo-print .barra { height: 3.2mm; border-radius: .8mm; }
.estudo-print .chip { display: inline-block; width: 3mm; height: 3mm; border-radius: .7mm; margin-right: 1.5mm; vertical-align: -0.4mm; }
`;

// ── peças ────────────────────────────────────────────────────────────────────────────────────

function Folha({ children }: { children: ReactNode }) {
  return (
    <div className="estudo-print" aria-hidden>
      <style>{CSS}</style>
      <table className="folha">
        <thead><tr><td /></tr></thead>
        <tfoot><tr><td /></tr></tfoot>
        <tbody><tr><td>{children}</td></tr></tbody>
      </table>
    </div>
  );
}

function Capa({ rotulo, titulo, linhas }: { rotulo: string; titulo: string; linhas: string[] }) {
  return (
    <div style={{ background: MARINHO, color: CREME, borderRadius: "3mm", padding: "7mm 8mm", display: "flex", gap: "6mm", alignItems: "center" }}>
      <SimboloM4 className="h-[16mm] w-auto shrink-0" m={CREME} quatro={VERDE} titulo="M4" />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: "7.5pt", letterSpacing: ".2em", textTransform: "uppercase", color: VERDE, fontWeight: 700 }}>{rotulo}</div>
        <h1 style={{ fontSize: "19pt", marginTop: "1.5mm", color: CREME }}>{titulo}</h1>
        {linhas.map((l, i) => (
          <div key={i} style={{ fontSize: i === 0 ? "9pt" : "8pt", marginTop: i === 0 ? "1mm" : "1.5mm", opacity: i === 0 ? 0.88 : 0.7 }}>{l}</div>
        ))}
      </div>
    </div>
  );
}

/** Título da seção + a pergunta que ela responde + o primeiro bloco, presos juntos (nunca título sozinho no pé). */
function Secao({ titulo, pergunta, children }: { titulo: string; pergunta?: string; children: ReactNode }) {
  return (
    <div>
      <h2>{titulo}</h2>
      {pergunta ? <p className="pergunta" style={{ breakAfter: "avoid" }}>{pergunta}</p> : null}
      {children}
    </div>
  );
}

function Tabela({ linhas, cab }: { linhas: [ReactNode, ReactNode][]; cab?: [string, string] }) {
  return (
    <table className="dados">
      {cab ? (
        <thead><tr><th>{cab[0]}</th><th className="v">{cab[1]}</th></tr></thead>
      ) : null}
      <tbody>
        {linhas.map(([k, v], i) => (
          <tr key={i}><td>{k}</td><td className="v">{v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/** Barra horizontal proporcional (0–max). */
function Barra({ valor, max, cor = VERDE_ESCURO }: { valor: number | null; max: number; cor?: string }) {
  const w = valor == null || !max ? 0 : Math.max(1.5, (100 * valor) / max);
  return (
    <div style={{ background: "#efece4", borderRadius: ".8mm", width: "100%" }}>
      <div className="barra" style={{ width: `${Math.min(w, 100)}%`, background: cor }} />
    </div>
  );
}

const COR_CLASSE: Record<string, string> = {
  "D/E": "#c9c2b4", E: "#c9c2b4", C2: "#f2c792", D: "#f2c792", C1: AMBAR, C: AMBAR,
  B2: VERDE, B1: VERDE_ESCURO, B: VERDE_ESCURO, "A+": "#1f5a3a", A: MARINHO, "A++": MARINHO,
};
function BarraClasses({ classes, altura = "5mm" }: { classes: ClasseRenda[] | null | undefined; altura?: string }) {
  if (!classes?.length) return <div className="nota">—</div>;
  return (
    <div style={{ display: "flex", height: altura, borderRadius: "1mm", overflow: "hidden" }}>
      {classes.map((c) => (
        <div key={c.classe} style={{ width: `${c.pct}%`, background: COR_CLASSE[c.classe] ?? "#999" }} />
      ))}
    </div>
  );
}
function LegendaClasses({ classes }: { classes: ClasseRenda[] | null | undefined }) {
  if (!classes?.length) return null;
  return (
    <table className="dados" style={{ marginTop: "1.5mm" }}>
      <tbody>
        {classes.map((c) => (
          <tr key={c.classe}>
            <td style={{ width: "16mm", fontWeight: 700, whiteSpace: "nowrap" }}>
              <span className="chip" style={{ background: COR_CLASSE[c.classe] ?? "#999" }} />{c.classe}
            </td>
            <td>{c.faixa}</td>
            <td className="v">{c.pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** «18% acima da cidade» / «32% abaixo» — sem juízo quando o indicador não tem lado bom (maiorMelhor null). */
function Diferenca({ c }: { c: Comparativo }) {
  if (c.razao == null) return <span className="nota">—</span>;
  const d = Math.round((c.razao - 1) * 100);
  if (Math.abs(d) < 5) return <span className="nota">na média</span>;
  const bom = c.maiorMelhor == null ? null : (d > 0) === c.maiorMelhor;
  const cor = bom == null ? CINZA : bom ? VERDE_ESCURO : "#b4532a";
  return <span style={{ color: cor, fontWeight: 600 }}>{d > 0 ? "▲" : "▼"} {Math.abs(d)}% {d > 0 ? "acima" : "abaixo"}</span>;
}

function Destaques({ fortes, atencao }: { fortes: string[]; atencao: string[] }) {
  return (
    <div className="duas">
      <div className="cartao" style={{ background: "#eef7ea", borderLeft: `1.2mm solid ${VERDE_ESCURO}` }}>
        <h3 style={{ marginTop: 0 }}>Pontos fortes</h3>
        {fortes.length ? <ul>{fortes.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="nota">Nenhum indicador acima da régua da cidade.</p>}
      </div>
      <div className="cartao" style={{ background: "#fbf1e6", borderLeft: `1.2mm solid ${AMBAR}` }}>
        <h3 style={{ marginTop: 0 }}>Pontos de atenção</h3>
        {atencao.length ? <ul>{atencao.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="nota">Nenhum indicador abaixo da régua da cidade.</p>}
      </div>
    </div>
  );
}

function deOnde(p: EnderecoAchado): string {
  return [p.bairro, p.distrito ? `distrito ${p.distrito}` : null, `${p.municipio ?? "São Paulo"} – SP`, p.cep ? `CEP ${p.cep.slice(0, 5)}-${p.cep.slice(5)}` : null]
    .filter(Boolean)
    .join(" · ");
}
function mesAno(p: string | undefined): string {
  if (!p) return "hoje";
  const [a, m] = p.split("-");
  return `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(m) - 1]}/${a}`;
}
function hojeExtenso(): string {
  return new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}
function somaIdade(r: Estudo, faixas: string[]): number {
  return (r.censo.idade ?? []).filter((f) => faixas.includes(f.faixa)).reduce((s, f) => s + f.total, 0);
}
const GRUPOS_IDADE: [string, string[]][] = [
  ["0 a 14 anos", ["0-4", "5-9", "10-14"]],
  ["15 a 29 anos", ["15-19", "20-24", "25-29"]],
  ["30 a 59 anos", ["30-39", "40-49", "50-59"]],
  ["60 anos ou mais", ["60-69", "70+"]],
];

function Fontes({ cliente, hoje }: { cliente: boolean; hoje: string }) {
  return (
    <p className="nota bloco" style={{ marginTop: "7mm", borderTop: `0.3mm solid ${LINHA}`, paddingTop: "2mm" }}>
      {cliente
        ? `Fontes: dados públicos oficiais (IBGE, Prefeitura de São Paulo, SPTrans, Metrô, Ministério do Trabalho, Ministério da Saúde e Receita Federal), processados pela M4. Classes de renda, moradores em prédios novos e mercado potencial são estimativas. Mapa © OpenStreetMap. Relatório gerado em ${hoje}.`
        : `Fontes: IBGE (Censo 2022, CNEFE, POF 2017-18, IPCA), Prefeitura de SP (IPTU 2026, ITBI 2024–26, GeoSampa, Aprova Digital 2024–26), SPTrans (GTFS), Metrô (entradas por estação, via pacote metrosp), Ministério da Saúde (Vigitel 2023), Ministério do Trabalho (RAIS 2025), Receita Federal (CNPJ 11/2026), © OpenStreetMap. Gerado pelo M4 em ${hoje}.`}
    </p>
  );
}

/** O que existe neste lugar — aparece só quando falta algo (fora da capital ou área que atravessa a divisa). */
function Cobertura({ r }: { r: Estudo }) {
  const cb = r.cobertura;
  if (!cb || (cb.capital && (cb.pct_pop_capital ?? 100) >= 95)) return null;
  const fora = !cb.capital;
  const item = (ok: boolean, t: string) => (
    <span style={{ color: ok ? "#2d6b3a" : "#8a5a2b" }}><strong>{ok ? "✓" : "—"}</strong> {t}</span>
  );
  return (
    <div className="bloco" style={{ border: `0.4mm solid ${VERDE_ESCURO}`, borderRadius: "2.5mm", padding: "3mm 4mm", margin: "3mm 0" }}>
      <div style={{ fontFamily: "Sora, sans-serif", fontWeight: 700, color: MARINHO, marginBottom: "1mm" }}>Dados disponíveis neste endereço</div>
      <p className="nota" style={{ marginTop: 0 }}>
        {fora
          ? `O endereço fica em ${cb.municipio ?? "outro município"}. Parte das bases é da Prefeitura de São Paulo e não existe aqui: o relatório diz «sem dado» em vez de mostrar zero.`
          : `${100 - (cb.pct_pop_capital ?? 100)}% dos moradores da área ficam fora da capital: imóveis, prédios novos e ônibus contam só a parte da capital.`}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1mm 6mm", fontSize: "8pt" }}>
        {item(true, "Moradores, idade e renda (Censo 2022)")}
        {item(true, "Empresas e academias (CNPJ)")}
        {item(true, "Empregos formais (RAIS)")}
        {item(true, "Mercado potencial (POF, Vigitel)")}
        {item(!fora, "Prédios novos, projetos e vendas de imóveis")}
        {item(!fora, "Ônibus por hora e zoneamento")}
      </div>
    </div>
  );
}

function SemDado({ oque }: { oque: string }) {
  return <p className="nota" style={{ color: "#8a5a2b" }}>Sem dado neste endereço: {oque} vêm da Prefeitura de São Paulo e só existem para a capital.</p>;
}

function MercadoSecao({ mp, cliente }: { mp: ReturnType<typeof mercadoPotencial>; cliente: boolean }) {
  if (mp.gastoMes == null && mp.ativos == null) return null;
  const max = Math.max(1, ...mp.porClasse.map((x) => x.gasto));
  return (
    <Secao titulo="Mercado potencial" pergunta="Quanto as famílias da área gastam com recreação e esporte, e quantos adultos já praticam atividade física.">
      <div className="duas">
        <div>
          <Tabela
            linhas={[
              ["Gasto total por mês (famílias da área)", reaisCurto(mp.gastoMes)],
              ["Por domicílio, por mês", reais(mp.porDomicilio)],
              ["Por academia da área, por mês", reaisCurto(mp.porAcademia)],
              ["Adultos que já praticam no tempo livre", mp.ativos != null ? `≈ ${n(mp.ativos)}` : "—"],
              ["% dos adultos da área", mp.pctAtivos != null ? `${Math.round(mp.pctAtivos)}%` : "—"],
            ]}
          />
          <p className="nota">
            {cliente
              ? "Estimativas a partir de pesquisas oficiais de orçamento familiar e de hábitos de saúde, aplicadas à renda e à idade dos moradores da área."
              : "POF 2017-18 (estado de SP, «recreações e esportes»: academia, clube, esportes e ingressos) × classes de renda da área, corrigida pelo IPCA; ativos: Vigitel 2023 por idade, ajustado à capital de SP. Estimativas."}
          </p>
        </div>
        <div>
          <h3 style={{ marginTop: 0 }}>Gasto mensal por família, por classe</h3>
          <table className="dados">
            <tbody>
              {mp.porClasse.map((x) => (
                <tr key={x.classe}><td style={{ width: "28mm" }}>{x.classe} <span className="nota">{x.faixa}</span></td><td><Barra valor={x.gasto} max={max} cor={VERDE_ESCURO} /></td><td className="v">{reais(x.gasto)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="nota">Classes em salários mínimos de 2022 (IBGE).</p>
        </div>
      </div>
    </Secao>
  );
}

function Projetos({ p, cliente, dom }: { p: NonNullable<Estudo["entorno"]["projetos"]>; cliente: boolean; dom: number | null }) {
  const tot = p.mercado.unidades + p.his.unidades;
  const mor = (u: number) => (dom ? n(u * dom) : "—");
  return (
    <div className="bloco" style={{ marginTop: "3mm" }}>
      <h3 style={{ marginTop: 0 }}>Prédios em projeto (pedido de alvará desde 2024)</h3>
      <table className="dados">
        <thead><tr><th>Segmento</th><th className="v">Projetos</th><th className="v">Unidades</th><th className="v">Moradores previstos</th></tr></thead>
        <tbody>
          <tr><td>Mercado (prédios comuns)</td><td className="v">{n(p.mercado.projetos)}</td><td className="v">{n(p.mercado.unidades)}</td><td className="v">{mor(p.mercado.unidades)}</td></tr>
          <tr><td>Habitação social (HIS/HMP)</td><td className="v">{n(p.his.projetos)}</td><td className="v">{n(p.his.unidades)}</td><td className="v">{mor(p.his.unidades)}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Total</td><td className="v" style={{ fontWeight: 700 }}>{n(p.mercado.projetos + p.his.projetos)}</td><td className="v" style={{ fontWeight: 700 }}>{n(tot)}</td><td className="v" style={{ fontWeight: 700 }}>{mor(tot)}</td></tr>
        </tbody>
      </table>
      <p className="nota">
        {cliente
          ? "Projetos residenciais com pedido de licença na Prefeitura e ainda sem obra concluída. Pedido não é obra garantida."
          : "Aprova Digital (Prefeitura de SP): pedidos de alvará de edificação nova residencial desde 2024, sem certificado de conclusão no lote. Pedido não é obra garantida. Moradores previstos = unidades × moradores por domicílio da área."}
      </p>
    </div>
  );
}

function Onibus({ o, media }: { o: Estudo["onibus"]; media: number | null }) {
  if (!o) return null;
  const ph = o.por_hora ?? [];
  const max = Math.max(1, ...ph);
  return (
    <Secao titulo="Ônibus que passam perto" pergunta="Quantos ônibus passam a até 300 m do endereço, ao longo de um dia útil.">
      <div className="duas">
        <Tabela
          linhas={[
            ["Ônibus por hora, pico da manhã (6h–9h)", <span key="p">{n(o.pico_manha)}{media ? <span className="nota"> (média da cidade: {n(media)})</span> : null}</span>],
            ["Ônibus por hora, 18h–20h", n(o.noite)],
            ["Linhas diferentes", n(o.linhas)],
            ["Paradas a até 300 m", n(o.paradas)],
          ]}
        />
        <div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "0.6mm", height: "22mm", borderBottom: `0.3mm solid ${LINHA}` }}>
            {ph.map((x, h) => (
              <div key={h} title={`${h}h: ${x}`} style={{ flex: 1, height: `${Math.max(2, (100 * x) / max)}%`, background: (h >= 6 && h <= 8) || (h >= 18 && h <= 19) ? VERDE_ESCURO : "#b9c2bd" }} />
            ))}
          </div>
          <div className="nota" style={{ display: "flex", justifyContent: "space-between" }}><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
          <p className="nota">Cada linha conta uma vez por hora, mesmo passando em duas paradas próximas. Em verde, os horários de pico.</p>
        </div>
      </div>
    </Secao>
  );
}

function ConcorrenciaSecao({ c }: { c: Concorrencia }) {
  return (
    <Secao titulo="Concorrência: redes e agregadores (interno)" pergunta={`As academias mapeadas a até ${metros(c.raio)}: preço de tabela e se cada unidade aceita Wellhub e TotalPass.`}>
      <Tabela
        linhas={[
          ["Unidades mapeadas no raio", `${n(c.n)} · ${Object.entries(c.redes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}`],
          ["Wellhub", textoAgregador(c.wellhub)],
          ["TotalPass", textoAgregador(c.totalpass)],
          ["Não aceitam nenhum dos dois", n(c.nenhum_agregador)],
          ...(c.preco ? [
            ["Menor plano mensal no raio", `R$ ${n(c.preco.min)} a R$ ${n(c.preco.max)} · mediana R$ ${n(c.preco.mediana)} (${c.preco.n} unidades com preço)`] as [string, string],
            ["Mais barata", `${c.preco.mais_barata.rede} ${c.preco.mais_barata.unidade} · R$ ${n(c.preco.mais_barata.preco)} · ${metros(c.preco.mais_barata.d)}`] as [string, string],
          ] : []),
        ]}
      />
      <table className="dados">
        <thead><tr><th>Unidade</th><th className="v">Menor plano</th><th>Agregadores</th><th className="v">Distância</th></tr></thead>
        <tbody>{c.lista.slice(0, 15).map((x, i) => (
          <tr key={i}><td>{x.rede} · {x.unidade}{x.endereco ? <><br /><span className="nota">{x.endereco}</span></> : null}</td>
            <td className="v">{x.preco_min != null ? `R$ ${n(x.preco_min)}` : "—"}</td><td>{rotuloAgregadores(x)}</td><td className="v">{metros(x.d)}</td></tr>
        ))}</tbody>
      </table>
      {c.independentes?.n ? (
        <>
          <h3>Outras academias com TotalPass no raio (diretório oficial)</h3>
          <p>{textoIndependentes(c.independentes)}</p>
          <table className="dados">
            <tbody>{c.independentes.lista.filter((x) => x.musculacao).slice(0, 8).map((x, i) => (
              <tr key={i}><td>{x.nome}</td><td>TotalPass {x.plano ?? "sem plano informado"}</td><td className="v">{metros(x.d)}</td></tr>
            ))}</tbody>
          </table>
        </>
      ) : null}
      <p className="nota">Preço de tabela do site de cada rede (preço cheio, sem promoção de 1º mês). Aceite de agregador POR UNIDADE: «?» = sem informação,
        que não é o mesmo que «não aceita». Fora das redes, só as academias do diretório TotalPass de SP (lista inteira, lida em 27/11; «musculação» pelas modalidades da página). Documento interno.</p>
    </Secao>
  );
}

function TermometroSecao({ r, linhas }: { r: Estudo; linhas: LinhaTermometro[] }) {
  const t = calcTermometro(r, linhas);
  if (!t) return null;
  const plano = (a: LinhaTermometro) => (a.perfil.wellhub || a.perfil.totalpass ? ` · Wellhub ${a.perfil.wellhub ?? "—"} · TotalPass ${a.perfil.totalpass ?? "—"}` : "");
  const tk = textosTicket(t);
  const dataPreco = tk.data;
  const linha = (a: Termometro["proximas"][number], extra?: ReactNode) => (
    <tr key={a.unidade}>
      <td>{a.unidade}<br /><span className="nota">{a.endereco}{a.municipio && a.municipio !== "São Paulo" ? ` · ${a.municipio}` : ""}{plano(a)}</span></td>
      {extra}
      <td className="v" style={{ fontWeight: 700 }}>{n(a.checkins)}</td><td className="v">{n(a.ativos)}</td><td className="v">{rotuloStart(a)}</td><td className="v">{metros(a.distanciaKm * 1000)}</td>
    </tr>
  );
  return (
    <Secao titulo="Termômetro Gaviões (interno)" pergunta={`Onde este ponto ficaria na rede: as Gaviões vizinhas e a faixa das ${t.n} unidades da Grande SP (${t.periodo}).`}>
      <Tabela
        linhas={[
          [`Check-ins de agregadores/mês — ${t.n} unidades`, `${n(t.faixa.checkins[0])} a ${n(t.faixa.checkins[2])} · metade abaixo de ${n(t.faixa.checkins[1])}`],
          ...(t.faixa.ativos ? [[`Alunos ativos — ${t.nAtivos} unidades com o dado`, `${n(t.faixa.ativos[0])} a ${n(t.faixa.ativos[2])} · metade abaixo de ${n(t.faixa.ativos[1])}`] as [string, string]] : []),
          ...(tk.faixa ? [tk.faixa] : []),
          ...(tk.ref ? [tk.ref] : []),
        ]}
      />
      <h3>Gaviões a até 5 km do ponto</h3>
      {t.proximas.length ? (
        <table className="dados">
          <thead><tr><th>Unidade</th><th className="v">Check-ins/mês</th><th className="v">Ativos</th><th className="v">Start/mês</th><th className="v">Distância</th></tr></thead>
          <tbody>{t.proximas.map((a) => linha(a))}</tbody>
        </table>
      ) : <p className="nota">Nenhuma Gaviões a até 5 km.</p>}
      <h3>Região mais parecida (renda, B2+, moradores, empregos 50+, concorrência)</h3>
      <table className="dados">
        <thead><tr><th>Unidade</th><th className="v">Semelhança</th><th className="v">Check-ins/mês</th><th className="v">Ativos</th><th className="v">Start/mês</th><th className="v">Distância</th></tr></thead>
        <tbody>{t.analogos.map((a) => linha(a, <td className="v">{a.semelhanca}%</td>))}</tbody>
      </table>
      <p className="nota">
        {t.comparavel ? "" : "As unidades foram medidas com raio de 1,5 km; esta área é outra, então a semelhança é aproximada. "}
        Check-ins: ranking de agregadores da rede (Gympass + TotalPass somados), {t.periodo}; ativos só das unidades da regional Rodrigo Alaminos.
        Nas {t.n} unidades, o perfil da região NÃO acompanhou os check-ins (correlação ≈ 0): região parecida não garante resultado parecido —
        ponto exato, tamanho, tempo de casa, gestão e plano nos agregadores pesam mais. O ticket (preço do Start Recorrente Mensal na página de
        matrícula{dataPreco ? `, lido em ${dataPreco}` : ""}) é o que a rede já testou que a região aceita: acompanha a renda per capita (r = 0,43),
        a fatia B2+ (r = 0,45) e os check-ins (r = 0,36). O Plus vale em todas as unidades e fica fora; «premium» é o Start Premium, fora da régua;
        «não vende» = a página da unidade não mostra o Start. Documento interno — não vai no relatório para cliente.
      </p>
    </Secao>
  );
}

function PolosSecao({ r, cliente }: { r: Estudo; cliente: boolean }) {
  const pf = polosDeFluxo(r);
  if (!pf) return null;
  return (
    <Secao titulo="Polos de fluxo" pergunta="O que traz gente até a porta, a pé: na porta (até 300 m) e caminhável (até 800 m).">
      <div className="duas">
        <Tabela
          linhas={[
            ["Polos na porta (até 300 m)", n(pf.porta)],
            ["Polos caminháveis (300 a 800 m)", n(pf.caminhavel)],
            ["Transporte de massa colado (destaque)", pf.fortes ? `${n(pf.fortes)} ★` : "nenhum"],
            ["Entradas/dia nas estações de metrô a até 800 m", pf.entradas800 ? n(pf.entradas800) : "—"],
            ["Empregos formais a até 800 m", n(pf.empregos800)],
          ]}
        />
        <div>
          {pf.polos.length ? (
            <table className="dados">
              <thead><tr><th>Polo</th><th className="v">Distância</th></tr></thead>
              <tbody>
                {pf.polos.slice(0, 12).map((x, i) => (
                  <tr key={i}>
                    <td>{x.forte ? "★ " : ""}{x.rotulo}{x.nome !== x.rotulo ? `: ${x.nome}` : ""}{x.entradas_du ? <span className="nota"><br />{n(x.entradas_du)} entradas por dia útil</span> : null}
                      {raioxTexto(x) ? <span className="nota" style={x.academiasDentro ? { color: "#b4532a" } : undefined}><br />{raioxTexto(x)}</span> : null}</td>
                    <td className="v">{metros(x.d)} <span className="nota">{x.faixa === "porta" ? "na porta" : "caminhável"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="nota">Nenhum polo a até 800 m.</p>}
        </div>
      </div>
      <p className="nota">
        {cliente
          ? "★ Transporte de massa colado ao ponto (estação a até 300 m ou terminal de ônibus): o tipo de polo que mais acompanha o movimento de academias."
          : "★ = estação de metrô/trem a até 300 m ou terminal de ônibus a até 800 m — calibrado com os check-ins de set/2026 de 71 unidades Gaviões (terminal r = 0,41; estação na porta r = 0,31; entradas r = 0,28). Shopping, faculdade, hospital, hipermercado e empregos em volta ≈ 0: contexto, sem destaque. Raio-x: empresas com o mesmo endereço no CNPJ (shopping até 120 m, demais até 60 m); lojas/vagas/ABL do GeoSampa (só shoppings da capital). Recalibrar quando chegarem os ativos das unidades."}
      </p>
    </Secao>
  );
}

// ── relatório de um endereço ─────────────────────────────────────────────────────────────────

type PropsRelatorio = { ponto: EnderecoAchado; r: Estudo; mapa: string | null; fixados: EstudoFixado[]; modo: ModoRelatorio; termometro?: LinhaTermometro[] | null; concorrencia?: Concorrencia | null };

/** A tela imprime por um portal no <body>; o conteúdo é separado para poder ser montado sozinho (prévia/teste de PDF). */
export function EstudoRelatorio(props: PropsRelatorio) {
  return createPortal(<RelatorioConteudo {...props} />, document.body);
}

export function RelatorioConteudo({ ponto, r, mapa, fixados, modo, termometro: linhasTermo, concorrencia }: PropsRelatorio) {
  const cliente = modo.publico === "cliente";
  if (modo.tamanho === "comparacao") return <RelatorioComparacao ponto={ponto} r={r} mapa={mapa} fixados={fixados} cliente={cliente} />;
  const resumo = modo.tamanho === "resumo";
  const c = r.censo;
  const v = r.vendas_12m;
  const an = analisar(r);
  const comp = Object.fromEntries(an.comparativos.map((x) => [x.chave, x]));
  const ind = Object.fromEntries(indicadores(r).map((i) => [i.chave, i]));
  const hoje = hojeExtenso();
  const area = rotuloArea(r.parametros.tipo, r.parametros.valor);
  const rg = regua(r);
  const L = rg.curto;
  const capital = temDadoCapital(r);
  const mp = mercadoPotencial(r);

  const kpis: { r: string; v: string; a: string; c?: Comparativo }[] = [
    { r: "Moradores hoje", v: ind.moradores.texto, a: cliente ? "estimativa atualizada" : capital ? "Censo 2022 + prédios novos" : "Censo 2022" },
    { r: "Densidade (hab/km²)", v: ind.densidade.texto, a: `${L}: ${comp.densidade.textoCidade}`, c: comp.densidade },
    { r: "Renda per capita", v: ind.renda_pc.texto, a: `${L}: ${comp.renda_pc.textoCidade}`, c: comp.renda_pc },
    { r: "Gasto com recreação e esporte", v: reaisCurto(mp.gastoMes), a: "por mês, famílias da área (estimativa)" },
    { r: "Moradores de 15 a 59 anos", v: ind.publico.texto, a: "público principal de academia" },
    { r: "Domicílios B2 ou acima", v: ind.classe_b.texto, a: `${L}: ${comp.classe_b.textoCidade}`, c: comp.classe_b },
    { r: "Empregos em empresas 50+", v: ind.empregos50.texto, a: cliente ? "público de benefícios corporativos" : "público de Wellhub/TotalPass" },
    { r: "Moradores por academia", v: ind.hab_acad.texto, a: `${ind.academias.texto} academias · ${L}: ${comp.hab_acad.textoCidade}`, c: comp.hab_acad },
  ];

  const prox = (r.entorno.mais_proximos ?? []).filter((p) => p.rk === 1 && p.tipo !== "his_hmp_alvara");
  const anos = Object.entries(r.novos_pos_censo.por_ano ?? {}).filter(([a]) => Number(a) >= 2016).sort(([a], [b]) => a.localeCompare(b));
  const maxAno = Math.max(1, ...anos.map(([, x]) => x));
  const academias = academiasUnicas(r).filter((a) => !cliente || a.fantasia);
  const setores = (r.empregos.rais.por_setor ?? []).slice(0, 6);
  const maxSetor = Math.max(1, ...setores.map((s) => s.empregos));
  const idadeMax = Math.max(1, ...(c.idade ?? []).map((f) => f.total));

  return (
    <Folha>
      <Capa
        rotulo={`${cliente ? "Relatório M4 de Inteligência de Mercado" : "Estudo de ponto"}${resumo ? " · resumo" : ""}`}
        titulo={enderecoPorExtenso(ponto)}
        linhas={[deOnde(ponto), `Área estudada: ${area} · ${r.area_km2.toLocaleString("pt-BR")} km² · ${hoje}${ponto.aproximado ? " · posição aproximada" : ""}`]}
      />

      <Secao titulo="Em resumo">
        <ul style={{ margin: 0, paddingLeft: "4.5mm" }}>
          {frasesResumo(r).map((f, i) => <li key={i} style={{ marginBottom: "1mm" }}>{f}</li>)}
        </ul>
      </Secao>

      <Cobertura r={r} />

      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.r} className="kpi">
            <div className="r">{k.r}</div>
            <div className="val">{k.v}</div>
            <div className="a">{k.a}</div>
            {k.c ? <div style={{ fontSize: "7pt", marginTop: ".7mm" }}><Diferenca c={k.c} /></div> : null}
          </div>
        ))}
      </div>

      {mapa ? (
        <div className="bloco" style={{ marginTop: "4mm" }}>
          <img src={mapa} alt="Mapa da área estudada" style={{ width: "100%", borderRadius: "2.5mm", border: `0.3mm solid ${LINHA}` }} />
          <div className="nota" style={{ marginTop: "1mm" }}>
            {cliente ? "Área estudada (contorno), densidade de moradores e pontos de interesse. Mapa © OpenStreetMap." : "Área estudada (contorno), setores do Censo coloridos pela densidade/renda e pontos de interesse. Mapa © OpenStreetMap · OpenFreeMap."}
          </div>
        </div>
      ) : null}

      <Secao titulo="Destaques" pergunta={`O que pesa a favor e contra este ponto, comparado com a média ${rg.da === "da cidade" ? "da cidade de São Paulo" : rg.da}.`}>
        <Destaques fortes={an.fortes} atencao={an.atencao} />
      </Secao>

      {resumo ? null : (
        <>
          <Secao titulo={`Este ponto × ${L === "cidade" ? "a cidade" : L === "Grande SP" ? "a Grande SP" : "o interior de SP"}`} pergunta={`Cada indicador da área estudada ao lado da média ${L === "cidade" ? "da cidade de São Paulo" : L === "Grande SP" ? "da Grande São Paulo (39 municípios)" : "do estado de SP fora da Grande SP (606 municípios)"}.`}>
            <table className="dados">
              <thead><tr><th>Indicador</th><th className="v">Este ponto</th><th className="v">{L === "cidade" ? "Cidade" : L === "Grande SP" ? "Grande SP" : "Interior SP"}</th><th className="v">Diferença</th></tr></thead>
              <tbody>
                {an.comparativos.filter((x) => x.valor != null).map((x) => (
                  <tr key={x.chave}><td>{x.rotulo}</td><td className="v" style={{ fontWeight: 700 }}>{x.texto}</td><td className="v">{x.textoCidade}</td><td className="v"><Diferenca c={x} /></td></tr>
                ))}
              </tbody>
            </table>
          </Secao>

          <Secao titulo="Público" pergunta="Quantas pessoas moram aqui e em que fase da vida estão.">
            <div className="duas">
              <table className="dados">
                <thead><tr><th>Idade</th><th style={{ width: "45%" }} /><th className="v">Moradores</th></tr></thead>
                <tbody>
                  {(c.idade ?? []).map((f) => (
                    <tr key={f.faixa}>
                      <td style={{ whiteSpace: "nowrap" }}>{f.faixa === "70+" ? "70 ou mais" : `${f.faixa} anos`}</td>
                      <td><Barra valor={f.total} max={idadeMax} cor={["15-19", "20-24", "25-29", "30-39", "40-49", "50-59"].includes(f.faixa) ? VERDE_ESCURO : "#b9c2bd"} /></td>
                      <td className="v">{n(f.total)} · {Math.round((100 * f.total) / (c.pessoas || 1))}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div>
                <Tabela
                  linhas={[
                    ...GRUPOS_IDADE.map(([k, fx]) => [k, `${n(somaIdade(r, fx))} · ${Math.round((100 * somaIdade(r, fx)) / (c.pessoas || 1))}%`] as [string, string]),
                    ["Homens / mulheres", `${n(c.homens)} / ${n(c.mulheres)}`],
                    ["Domicílios ocupados", n(c.dom_ocupados)],
                    ["Moradores por domicílio", c.dom_ocupados ? (c.pessoas! / c.dom_ocupados).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"],
                    ["Apartamentos / casas", `${n(c.dom_apto)} / ${n((c.dom_casa ?? 0) + (c.dom_casa_vila ?? 0))}`],
                  ]}
                />
                <p className="nota">Em verde, as faixas de 15 a 59 anos — o público principal de academia.</p>
              </div>
            </div>
          </Secao>

          <Secao titulo="Poder de compra" pergunta="Quanto as famílias ganham e como se distribuem nas classes de renda.">
            <div className="duas">
              <div>
                <table className="dados">
                  <thead><tr><th>Renda mensal</th><th className="v">{cliente ? "2022" : "jul/2022"}</th><th className="v">{cliente ? "hoje" : mesAno(r.renda_corrigida?.ate)}</th></tr></thead>
                  <tbody>
                    {([
                      ["Por morador (média)", c.renda_pc_media, r.renda_corrigida?.renda_pc_media],
                      ["Por morador (mediana)", c.renda_pc_mediana, r.renda_corrigida?.renda_pc_mediana],
                      ["Por domicílio (média)", c.renda_dom_media, r.renda_corrigida?.renda_dom_media],
                      ["Do responsável (média)", c.renda_media_resp, r.renda_corrigida?.renda_media_resp],
                    ] as [string, number | null, number | null | undefined][]).map(([k, a, b]) => (
                      <tr key={k}><td>{k}</td><td className="v">{reais(a)}</td><td className="v" style={{ fontWeight: 700 }}>{reais(b)}</td></tr>
                    ))}
                  </tbody>
                </table>
                <p className="nota">
                  {cliente ? "Valores de hoje corrigidos só pela inflação, sem supor ganho real." : `Corrigida só pela inflação (IPCA ×${r.renda_corrigida?.fator.toLocaleString("pt-BR") ?? "—"}), sem supor ganho real.`}
                  {" "}{L === "cidade" ? "Cidade de São Paulo" : L === "Grande SP" ? "Grande SP" : "Estado de SP fora da Grande SP"}: {comp.renda_pc.textoCidade} por morador.
                </p>
              </div>
              <div>
                <div className="nota" style={{ marginBottom: "1mm" }}>{cliente ? "Classes de renda (A–E) — estimativa" : "Classes (faixas DS/Geofusion, renda de hoje) — estimativa"}</div>
                <BarraClasses classes={r.classes?.ds} />
                <LegendaClasses classes={r.classes?.ds} />
                <p className="nota">B2 ou acima: {ind.classe_b.texto} dos domicílios ({L}: {comp.classe_b.textoCidade}).</p>
              </div>
            </div>
          </Secao>

          <MercadoSecao mp={mp} cliente={cliente} />

          <Secao titulo="Crescimento" pergunta="A região está ganhando moradores? Quantos prédios foram entregues e quantos vêm aí.">
            {capital ? null : <SemDado oque="prédios entregues, vendas na planta e projetos" />}
            {capital ? <div className="duas">
              <div>
                <h3 style={{ marginTop: 0 }}>Unidades residenciais por ano de construção</h3>
                <table className="dados">
                  <tbody>
                    {anos.map(([a, x]) => (
                      <tr key={a}><td style={{ width: "12mm" }}>{a}</td><td><Barra valor={x} max={maxAno} cor={Number(a) >= 2022 ? VERDE_ESCURO : "#b9c2bd"} /></td><td className="v">{n(x)}</td></tr>
                    ))}
                  </tbody>
                </table>
                <p className="nota">Em verde, o que foi construído depois do Censo 2022.</p>
              </div>
              <Tabela
                linhas={[
                  ["Moradores em prédios novos (desde 2022)", n(r.novos_pos_censo.moradores)],
                  ["Unidades novas", n(r.novos_pos_censo.unid)],
                  ["Vendas na planta em 12 meses", `${n(v.vendas_em_terreno)} em ${n(v.lotes_vendidos_em_terreno)} ${cliente ? "empreendimentos" : "lotes"}`],
                  ["Habitação social com alvará 2024–26", `${n(r.entorno.his_hmp?.unidades ?? 0)} unid.`],
                ]}
              />
            </div> : null}
            {capital && r.entorno.projetos ? <Projetos p={r.entorno.projetos} cliente={cliente} dom={c.dom_ocupados && c.pessoas ? c.pessoas / c.dom_ocupados : null} /> : null}
          </Secao>

          <Secao titulo="Concorrência" pergunta="Quantas academias e estúdios já atendem esta área, e a que distância.">
            <div className="duas">
              <div>
                <Tabela
                  cab={["Distância do endereço", "Academias"]}
                  linhas={an.faixasAcademias.map((f) => [f.faixa, n(f.n)] as [string, string])}
                />
                <Tabela
                  linhas={[
                    ["Total na área", ind.academias.texto],
                    ["Moradores por academia", <span key="h">{ind.hab_acad.texto} <span className="nota">({L}: {comp.hab_acad.textoCidade})</span></span>],
                    ["A mais próxima", ind.acad_perto.texto],
                  ]}
                />
                <p className="nota">Inclui academias, estúdios, pilates, crossfit e personal com empresa aberta.</p>
              </div>
              <div>
                <h3 style={{ marginTop: 0 }}>As mais próximas</h3>
                <Tabela linhas={academias.slice(0, 14).map((a) => [a.nome ?? "(sem nome fantasia)", `${!cliente && a.localizado_por === "cep" ? "~" : ""}${metros(a.d)}`] as [string, string])} />
              </div>
            </div>
          </Secao>

          <Secao titulo="Empresas e empregos" pergunta="Quanta gente trabalha na região — o público de horário de almoço, fim de expediente e benefícios corporativos.">
            <div className="duas">
              <div>
                <Tabela
                  linhas={[
                    [cliente ? "Empregos formais" : "Empregos formais (RAIS 2025)", n(r.empregos.rais.empregos)],
                    ["Em empresas com 50+ funcionários", n(r.empregos.rais.em_50mais)],
                    ["Em empresas com 250+", n(r.empregos.rais.em_250mais)],
                    [cliente ? "Empresas ativas" : "Empresas ativas (CNPJ, sem MEI)", n(r.empregos.cnpj?.ativos)],
                    ["Empregos por morador", <span key="e">{comp.empregos.texto} <span className="nota">({L}: {comp.empregos.textoCidade})</span></span>],
                  ]}
                />
                <h3>Setores que mais empregam</h3>
                <table className="dados">
                  <tbody>
                    {setores.map((s) => (
                      <tr key={s.setor}><td>{s.setor}</td><td style={{ width: "30%" }}><Barra valor={s.empregos} max={maxSetor} /></td><td className="v">{n(s.empregos)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 style={{ marginTop: 0 }}>Empresas grandes</h3>
                <Tabela
                  linhas={[...(r.empregos.cnpj?.maiores ?? []).slice(0, 6), ...(r.empregos.cnpj?.filiais_de_grandes ?? [])]
                    // a mesma empresa com várias agências/lojas aparece uma vez só, na mais próxima
                    .filter((m, i, todas) => todas.findIndex((o) => (o.nome ?? "").toUpperCase() === (m.nome ?? "").toUpperCase()) === i || !m.nome)
                    .map((m, _i, todas) => ({ ...m, d: Math.min(...todas.filter((o) => (o.nome ?? "").toUpperCase() === (m.nome ?? "").toUpperCase()).map((o) => o.d)) }))
                    .slice(0, 12)
                    .map((m) => [<span key="n">{m.nome ?? "—"}<br /><span className="nota">{m.cnae_descricao ?? ""}</span></span>, metros(m.d)] as [ReactNode, string])}
                />
              </div>
            </div>
          </Secao>

          <PolosSecao r={r} cliente={cliente} />

          <Secao titulo="Acesso e entorno" pergunta="Como se chega ao ponto e o que há em volta.">
            <div className="duas">
              <Tabela
                cab={["Mais próximo", "Distância"]}
                linhas={prox
                  .filter((p) => ["metro", "trem", "terminal_onibus", "shopping", "parque", "hospital", "escola_publica", "escola_privada", "feira_livre"].includes(p.tipo))
                  .map((p) => [
                    <span key="p">{`${ROTULO_TIPO[p.tipo] ?? p.tipo}${p.categoria === "transporte_projetado" ? " (projetado)" : ""}: ${p.nome ?? "—"}`}
                      {p.detalhe?.entradas_du ? <span className="nota"><br />{n(Number(p.detalhe.entradas_du))} entradas por dia útil</span> : null}</span>,
                    metros(p.d)] as [ReactNode, string])}
              />
              <Tabela
                cab={["Na área estudada", ""]}
                linhas={[
                  ["Zoneamento do endereço", capital ? r.entorno.zona_do_endereco ?? "—" : "sem dado (só capital)"],
                  // GeoSampa: só a capital — fora dela «sem dado», nunca zero
                  ...((capital ? [
                    ["Pontos de ônibus", n(r.entorno.contagem?.["transporte.ponto_onibus"] ?? 0)],
                    ["Escolas públicas / particulares", `${n(r.entorno.contagem?.["educacao.escola_publica"] ?? 0)} / ${n(r.entorno.contagem?.["educacao.escola_privada"] ?? 0)}`],
                    ["Parques", n(r.entorno.contagem?.["lazer.parque"] ?? 0)],
                    ["Feiras livres", n(r.entorno.contagem?.["comercio.feira_livre"] ?? 0)],
                    ["Favelas / comunidades", `${n(r.entorno.favelas?.quantidade ?? 0)} (${n(r.entorno.favelas?.domicilios ?? 0)} domicílios)`],
                  ] : [
                    ["Pontos de ônibus, escolas, parques, feiras", "sem dado (só capital)"],
                  ]) as [string, string][]),
                ]}
              />
            </div>
          </Secao>

          {capital ? <Onibus o={r.onibus} media={r.referencia?.onibus_pico ?? null} /> : null}

          <Secao titulo="Imóveis" pergunta="Quanto valem os imóveis da região — um termômetro do padrão de quem mora e compra aqui.">
            {capital ? null : <SemDado oque="vendas de imóveis e padrão construtivo" />}
            {capital ? <><Tabela
              linhas={[
                [cliente ? "Vendas em 12 meses" : "Vendas em 12 meses (ITBI)", n(v.vendas)],
                ["Preço típico de apartamento", <span key="a">{reais(v.apto_valor_mediano)} <span className="nota">(cidade: {comp.apto_preco.textoCidade})</span></span>],
                ["Preço típico de casa", reais(v.casa_valor_mediano)],
                ["Padrão construtivo das moradias (A = mais simples … F = mais alto)", Object.entries(r.imoveis.unid_res_por_padrao ?? {}).filter(([k]) => k !== "?").sort().map(([k, x]) => `${k} ${Math.round((100 * x) / Math.max(1, Object.values(r.imoveis.unid_res_por_padrao ?? {}).reduce((s, y) => s + y, 0)))}%`).join(" · ") || "—"],
              ]}
            />
            <p className="nota">«Típico» = metade das vendas saiu por menos que isso, metade por mais.</p></> : null}
          </Secao>

          {modo.anexoDistrito ? (() => {
            const dx = distritoXArea(r);
            const d = r.distrito;
            if (!dx || !d) return null;
            return (
              <Secao titulo={`Anexo · Área estudada e distrito ${d.distrito}`} pergunta="Complementar, para quem conhece os números do distrito: o mesmo levantamento para o distrito inteiro do endereço.">
                <table className="dados">
                  <thead><tr><th>Indicador</th><th className="v">Área estudada</th><th className="v">Distrito {d.distrito}</th></tr></thead>
                  <tbody>
                    {dx.map((x) => (
                      <tr key={x.rotulo}><td>{x.rotulo}</td><td className="v">{x.area}</td><td className="v">{x.distrito}</td></tr>
                    ))}
                  </tbody>
                </table>
                <p className="nota">
                  Censo 2022 dos dois lados (sem os {n(r.novos_pos_censo.moradores ?? 0)} moradores de prédios entregues depois). A área estudada pode
                  atravessar distritos e municípios vizinhos; o distrito é só o do endereço.
                </p>
              </Secao>
            );
          })() : null}

          {!cliente && modo.termometro && linhasTermo?.length ? <TermometroSecao r={r} linhas={linhasTermo} /> : null}
          {!cliente && modo.termometro && concorrencia?.n ? <ConcorrenciaSecao c={concorrencia} /> : null}

          {cliente ? null : (
            <Secao titulo="Como foi calculado">
              <p className="nota">
                Moradores: Censo 2022 por setor; setores cortados pela borda entram pela fração das unidades residenciais do IPTU dentro da área
                (sem IPTU, pela fração de área); prédios novos = unidades do IPTU 2026 construídas a partir de 2023 (e metade de 2022) × moradores por
                domicílio. Renda per capita: amostra do Censo por área de ponderação; classes: estimativa por setor a partir da média e mediana da renda,
                conferida com o IBGE para a cidade (diferença de 0 a 2,5 pontos acima de ½ salário mínimo; subestima os sem renda). Régua da cidade:
                as mesmas bases somadas para o município (fora da capital, para os 39 municípios da Grande SP; fora da Grande SP, para os outros 606
                municípios do estado). Na Grande SP fora da capital, moradores pela fração dos domicílios do CNEFE (IBGE) dentro da área; no resto do
                estado, pela fração de área do setor; empregos e empresas localizados pelo endereço ou pelo CEP. Ônibus: GTFS SPTrans (dia útil), linhas a até 300 m, cada linha contada uma
                vez por hora. Projetos: pedidos de alvará de edificação nova residencial no Aprova Digital desde 2024, sem habite-se no lote (não é
                obra garantida). Mercado potencial: POF 2017-18 (estado de SP, «recreações e esportes» por classe de salário mínimo, corrigida pelo
                IPCA) × classes de renda da área; ativos = taxas do Vigitel 2023 por idade (capitais) ajustadas ao nível da capital de SP × moradores
                adultos da área. Isócronas pela malha do OpenStreetMap.
              </p>
            </Secao>
          )}
        </>
      )}

      <Fontes cliente={cliente} hoje={hoje} />
    </Folha>
  );
}

// ── comparação ───────────────────────────────────────────────────────────────────────────────

// diferença «em relação ao endereço 1» no PDF de comparação: percentuais em pontos percentuais, distâncias sem diferença
const EM_PONTOS = new Set(["% de 15 a 59 anos", "Domicílios B2 ou acima"]);
const SEM_DIFERENCA = new Set(["Academia mais próxima", "Estação de metrô/trem mais próxima"]);
type LinhaComp = { rotulo: string; valores: (number | null)[]; textos: string[]; cidade?: string; maiorMelhor: boolean | null };

/** Quem vence cada tema: o melhor na maioria dos indicadores do tema (empate fica sem vencedor). */
function placar(linhas: LinhaComp[], nPontos: number): number | null {
  const pontos = Array(nPontos).fill(0);
  for (const l of linhas) {
    if (l.maiorMelhor == null) continue;
    const vals = l.valores.map((x) => (x == null ? null : l.maiorMelhor ? x : -x));
    const melhor = Math.max(...vals.map((x) => x ?? -Infinity));
    if (!isFinite(melhor)) continue;
    vals.forEach((x, i) => { if (x === melhor) pontos[i] += 1; });
  }
  const max = Math.max(...pontos);
  return max > 0 && pontos.filter((p) => p === max).length === 1 ? pontos.indexOf(max) : null;
}

function RelatorioComparacao({ ponto, r, mapa, fixados, cliente }: { ponto: EnderecoAchado; r: Estudo; mapa: string | null; fixados: EstudoFixado[]; cliente: boolean }) {
  const mesmo = (f: EstudoFixado) => f.ponto.lat === ponto.lat && f.ponto.lon === ponto.lon && f.r.parametros.tipo === r.parametros.tipo && f.r.parametros.valor === r.parametros.valor;
  const col: EstudoFixado[] = fixados.some(mesmo) ? fixados.map((f) => (mesmo(f) ? { ...f, mapa: f.mapa ?? mapa } : f)) : [...fixados, { ponto, r, mapa }];
  const hoje = hojeExtenso();
  const areas = new Set(col.map((f) => rotuloArea(f.r.parametros.tipo, f.r.parametros.valor)));
  const an = col.map((f) => analisar(f.r));
  const ind = col.map((f) => Object.fromEntries(indicadores(f.r).map((i) => [i.chave, i])));
  const cmp = an.map((a) => Object.fromEntries(a.comparativos.map((x) => [x.chave, x])));
  const L = (rotulo: string, get: (i: number) => { v: number | null; t: string }, maiorMelhor: boolean | null, cidade?: string): LinhaComp => {
    const xs = col.map((_, i) => get(i));
    return { rotulo, valores: xs.map((x) => x.v), textos: xs.map((x) => x.t), maiorMelhor, cidade };
  };
  const I = (k: string) => (i: number) => ({ v: ind[i][k].valor, t: ind[i][k].texto });
  const C = (k: string) => (i: number) => ({ v: cmp[i][k].valor, t: cmp[i][k].texto });
  // coluna de referência: a cidade de SP se todos os pontos estão na capital; senão a régua do 1º ponto fora dela (Grande SP ou interior)
  const todosCapital = col.every((f) => temDadoCapital(f.r));
  const refIdx = todosCapital ? 0 : Math.max(0, col.findIndex((f) => !temDadoCapital(f.r)));
  const cid = (k: string) => (todosCapital || !temDadoCapital(col[refIdx].r) ? cmp[refIdx][k]?.textoCidade : undefined);

  const temas: { tema: string; pergunta: string; linhas: LinhaComp[] }[] = [
    { tema: "Público", pergunta: "Quantas pessoas, e em idade de treinar", linhas: [
      L("Moradores hoje", I("moradores"), true),
      L("Densidade (hab/km²)", C("densidade"), true, cid("densidade")),
      L("Moradores de 15 a 59 anos", I("publico"), true),
      L("% de 15 a 59 anos", C("publico"), true, cid("publico")),
    ] },
    { tema: "Poder de compra", pergunta: "Quanto as famílias ganham", linhas: [
      L("Renda per capita (hoje)", C("renda_pc"), true, cid("renda_pc")),
      L("Renda domiciliar (hoje)", C("renda_dom"), true, cid("renda_dom")),
      L("Domicílios B2 ou acima", C("classe_b"), true, cid("classe_b")),
      L("Preço típico de apartamento", C("apto_preco"), true, cid("apto_preco")),
    ] },
    { tema: "Crescimento", pergunta: "A região está ganhando moradores", linhas: [
      L("Moradores em prédios novos", I("novos"), true),
      L("Habitação social com alvará 2024–26", I("fila"), true),
    ] },
    { tema: "Concorrência", pergunta: "Quanto o mercado já está atendido", linhas: [
      L("Academias registradas", I("academias"), false),
      L("Moradores por academia", C("hab_acad"), true, cid("hab_acad")),
      L("Academia mais próxima", I("acad_perto"), true),
    ] },
    { tema: "Empresas", pergunta: "Público de quem trabalha na região", linhas: [
      L("Empregos formais", I("empregos"), true),
      L("Empregos em empresas 50+", I("empregos50"), true),
      L("Empregos por morador", C("empregos"), true, cid("empregos")),
    ] },
    { tema: "Acesso", pergunta: "Metrô ou trem por perto", linhas: [
      L("Estação de metrô/trem mais próxima", (i) => ({ v: an[i].transporte, t: an[i].transporte == null ? "—" : metros(an[i].transporte!) }), false),
    ] },
  ];
  const vencedores = temas.map((t) => placar(t.linhas, col.length));

  return (
    <Folha>
      <Capa
        rotulo={cliente ? "Relatório M4 de Inteligência de Mercado · comparação" : "Estudo de ponto · comparação"}
        titulo={`${col.length} endereços comparados`}
        linhas={[areas.size === 1 ? `Mesma área para todos: ${[...areas][0]}` : "Atenção: as áreas estudadas são diferentes entre os endereços", hoje]}
      />

      <div style={{ marginTop: "4mm" }}>
        {col.map((f, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "6mm 1fr", marginBottom: "2mm" }}>
            <span className="chip" style={{ background: CORES_PONTO[i], width: "4mm", height: "4mm", marginTop: ".6mm" }} />
            <div>
              <b>{i + 1}. {enderecoPorExtenso(f.ponto)}</b>
              <div className="nota">{deOnde(f.ponto)} · {rotuloArea(f.r.parametros.tipo, f.r.parametros.valor)}</div>
            </div>
          </div>
        ))}
      </div>

      <Secao titulo="Placar por tema" pergunta="Em cada tema, o endereço que vence a maioria dos indicadores. É um resumo — o detalhe vem nas páginas seguintes.">
        <table className="dados">
          <thead>
            <tr><th>Tema</th>{col.map((f, i) => <th key={i} className="v"><span className="chip" style={{ background: CORES_PONTO[i] }} />{i + 1}</th>)}</tr>
          </thead>
          <tbody>
            {temas.map((t, ti) => (
              <tr key={t.tema}>
                <td><b>{t.tema}</b> <span className="nota">— {t.pergunta}</span></td>
                {col.map((_, i) => (
                  <td key={i} className="v" style={{ fontSize: "12pt", color: vencedores[ti] === i ? CORES_PONTO[i] : "#d6d1c6" }}>{vencedores[ti] === i ? "●" : "○"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">Concorrência: vence quem tem MAIS moradores por academia e a academia mais longe. Empate fica sem marcação.</p>
      </Secao>

      <Secao titulo="Destaques de cada endereço">
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(col.length, 2)}, 1fr)`, gap: "4mm" }}>
          {col.map((f, i) => (
            <div key={i} className="cartao" style={{ background: CREME, borderTop: `1.2mm solid ${CORES_PONTO[i]}` }}>
              <h3 style={{ marginTop: 0 }}>{i + 1}. {enderecoPorExtenso(f.ponto)}</h3>
              <div className="nota" style={{ fontWeight: 700, color: VERDE_ESCURO }}>A favor</div>
              <ul>{(an[i].fortes.length ? an[i].fortes : ["—"]).map((t, j) => <li key={j}>{t}</li>)}</ul>
              <div className="nota" style={{ fontWeight: 700, color: "#b4532a", marginTop: "1.5mm" }}>Atenção</div>
              <ul>{(an[i].atencao.length ? an[i].atencao : ["—"]).map((t, j) => <li key={j}>{t}</li>)}</ul>
            </div>
          ))}
        </div>
      </Secao>

      {temas.map((t) => (
        <Secao key={t.tema} titulo={t.tema} pergunta={t.pergunta}>
          <table className="dados">
            <thead><tr><th style={{ width: "34%" }}>Indicador</th><th>Lado a lado <span className="nota" style={{ fontWeight: 400 }}>· % em relação ao endereço 1</span></th><th className="v">{todosCapital ? "Cidade" : foraDaGrandeSp(col[refIdx].r) ? "Interior SP" : "Grande SP"}</th></tr></thead>
            <tbody>
              {t.linhas.map((l) => {
                const max = Math.max(1e-9, ...l.valores.map((x) => Math.abs(x ?? 0)));
                return (
                  <tr key={l.rotulo}>
                    <td>{l.rotulo}</td>
                    <td>
                      {col.map((_, i) => (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 24mm 15mm", gap: "2mm", alignItems: "center", margin: ".6mm 0" }}>
                          <Barra valor={l.valores[i] == null ? null : Math.abs(l.valores[i]!)} max={max} cor={CORES_PONTO[i]} />
                          <span className="v" style={{ fontWeight: 600 }}>{l.textos[i]}</span>
                          {/* diferença em relação ao endereço 1 (distâncias ficam sem) */}
                          <span className="v nota">{(() => {
                            if (i === 0 || SEM_DIFERENCA.has(l.rotulo)) return "";
                            const d = diferenca(l.valores[0], l.valores[i], EM_PONTOS.has(l.rotulo));
                            return d ? `${d.igual ? "≈ " : ""}${d.texto}` : "";
                          })()}</span>
                        </div>
                      ))}
                    </td>
                    <td className="v nota">{l.cidade ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Secao>
      ))}

      <Secao titulo="Classes de renda" pergunta={cliente ? "Domicílios por classe de renda (A–E) — estimativa" : "Domicílios por classe (faixas DS/Geofusion, renda de hoje) — estimativa"}>
        {col.map((f, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "40mm 1fr", gap: "3mm", alignItems: "center", margin: "1.5mm 0" }}>
            <span><span className="chip" style={{ background: CORES_PONTO[i] }} />{i + 1}. {enderecoPorExtenso(f.ponto)}</span>
            <BarraClasses classes={f.r.classes?.ds} altura="6mm" />
          </div>
        ))}
        <table className="dados" style={{ marginTop: "2mm" }}>
          <thead><tr><th>Classe</th>{col.map((_, i) => <th key={i} className="v"><span className="chip" style={{ background: CORES_PONTO[i] }} />{i + 1}</th>)}</tr></thead>
          <tbody>
            {(col[0].r.classes?.ds ?? []).map((cl, ci) => (
              <tr key={cl.classe}>
                <td><span className="chip" style={{ background: COR_CLASSE[cl.classe] }} /><b>{cl.classe}</b> <span className="nota">{cl.faixa}</span></td>
                {col.map((f, i) => <td key={i} className="v">{(f.r.classes?.ds?.[ci]?.pct ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Secao>

      <Secao titulo="Idade dos moradores" pergunta="Distribuição dos moradores por faixa de idade (% do total de cada área).">
        <table className="dados">
          <thead><tr><th>Faixa</th>{col.map((_, i) => <th key={i} className="v"><span className="chip" style={{ background: CORES_PONTO[i] }} />{i + 1}</th>)}</tr></thead>
          <tbody>
            {GRUPOS_IDADE.map(([k, fx]) => (
              <tr key={k}><td>{k}</td>{col.map((f, i) => <td key={i} className="v">{Math.round((100 * somaIdade(f.r, fx)) / (f.r.censo.pessoas || 1))}%</td>)}</tr>
            ))}
          </tbody>
        </table>
      </Secao>

      <Secao titulo="Concorrência por distância" pergunta="Academias e estúdios em cada faixa de distância do endereço.">
        <table className="dados">
          <thead><tr><th>Distância</th>{col.map((_, i) => <th key={i} className="v"><span className="chip" style={{ background: CORES_PONTO[i] }} />{i + 1}</th>)}</tr></thead>
          <tbody>
            {an[0].faixasAcademias.slice(0, 3).map((fx, k) => (
              <tr key={fx.faixa}><td>{fx.faixa}</td>{an.map((a, i) => <td key={i} className="v">{n(a.faixasAcademias[k]?.n ?? 0)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </Secao>

      {col.map((f, i) => (
        <div key={i} className="bloco">
          <Secao titulo={`${i + 1}. ${enderecoPorExtenso(f.ponto)}`} pergunta={`${deOnde(f.ponto)} · ${rotuloArea(f.r.parametros.tipo, f.r.parametros.valor)}`}>
            <div style={{ display: "grid", gridTemplateColumns: f.mapa ? "88mm 1fr" : "1fr", gap: "5mm", alignItems: "start" }}>
              {f.mapa ? <img src={f.mapa} alt="" style={{ width: "100%", borderRadius: "2mm", border: `0.3mm solid ${LINHA}` }} /> : null}
              <ul style={{ margin: 0, paddingLeft: "4.5mm" }}>
                {frasesResumo(f.r).map((t, j) => <li key={j} style={{ marginBottom: "1mm", fontSize: "8.8pt" }}>{t}</li>)}
              </ul>
            </div>
          </Secao>
        </div>
      ))}

      <Fontes cliente={cliente} hoje={hoje} />
    </Folha>
  );
}
