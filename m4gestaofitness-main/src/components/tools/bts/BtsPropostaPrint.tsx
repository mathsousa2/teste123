// Documento de proposta BTS para impressão / salvar em PDF (fundo claro).
// Só aparece na folha impressa — na tela fica oculto.
// Layout: uma página A4. Turn Key entra como PROPOSTA SEPARADA, lado a lado.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  anosFmt,
  brl,
  custoUniforme,
  entregaEfetiva,
  num,
  pct,
  primarioEhTk,
  rotuloEntrega,
  rotuloSistema,
  sistemaEfetivo,
  sistemaResumo,
  colunasRateio,
  documentoDe,
  mostraEntregaNoDocumento as mostraEntregaDoc,
  resumoTerrenos,
  type BtsEntrada,
  type BtsResultado,
  milFmt,
} from "@/lib/tools/bts";
import { CarePhoto } from "@/lib/care/photoUrl";
import { SimboloM4, PontosM4 } from "@/components/marca/MarcaM4";
import {
  cabecalhoPorLocatario,
  cabecalhoTk,
  celulasCondicoes,
  faixasTerreno,
  linhasInvestimento,
  modoDiscreto,
  taxaCelula,
  taxaFmt,
} from "@/lib/tools/btsExport";

const CSS_IMPRESSAO = `
/* Na tela a área de impressão fica RENDERIZADA, porém fora do campo de visão.
   Não pode ser display:none: o navegador não baixa imagem de elemento que não
   é renderizado, e as fotos do projeto sairiam em branco no PDF. */
.bts-print {
  position: fixed;
  left: -20000px;
  top: 0;
  width: 210mm;
  pointer-events: none;
  z-index: -1;
}
@media print {
  @page { size: A4; margin: 0; }
  body > *:not(.bts-print) { display: none !important; }
  .bts-print {
    display: block !important;
    position: static;
    left: auto;
    width: 100%;
    background: #fff; color: #1a1a1a;
    padding: 13mm;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .bts-print .quebra { break-inside: avoid; page-break-inside: avoid; }
  /* o padding do .bts-print só vale no primeiro fragmento da página; a página
     de fotos precisa do próprio respiro no topo para ficar simétrica. */
  .bts-print .pagina-fotos { break-before: page; page-break-before: always; padding-top: 13mm; }
}
`;

/** Espera as <img> da área de impressão ficarem prontas (URLs assinadas chegam depois). */
export async function esperarFotosBtsPrint(tetoMs = 6000): Promise<void> {
  if (typeof document === "undefined") return;
  const raiz = document.querySelector(".bts-print");
  if (!raiz) return;
  const inicio = Date.now();
  let anterior = -1;
  let estaveis = 0;
  while (Date.now() - inicio < tetoMs) {
    const imgs = Array.from(raiz.querySelectorAll("img"));
    // <img> sem src tem complete === true: enquanto a URL assinada não chega,
    // a foto ainda está PENDENTE.
    const pendentes = imgs.filter((i) => !i.getAttribute("src") || !i.complete).length;
    if (imgs.length === anterior && pendentes === 0) {
      estaveis += 1;
      if (estaveis >= 2) return;
    } else {
      estaveis = 0;
    }
    anterior = imgs.length;
    await new Promise((r) => setTimeout(r, 120));
  }
}

/** Sai por portal direto no body: assim a altura da calculadora não vira páginas fantasma. */
function PrintRoot({ children }: { children: React.ReactNode }) {
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (!montado) return null;
  return createPortal(
    <div className="bts-print" aria-hidden="true">
      <style>{CSS_IMPRESSAO}</style>
      {children}
    </div>,
    document.body,
  );
}

// Identidade M4 (12/11/2026): marinho é a proposta Shell e a estrutura do
// documento; verde M4 distingue a proposta Turn Key (antes vermelho × ouro).
const MARINHO = "#0F2E3D";
const VERDE = "#90D67C";
const CREME = "#F4F1EA";
const CREME_TK = "#EEF5EA"; // verde M4 bem claro, fundo do valor Turn Key
const SORA = '"Sora Variable", "Sora", system-ui, sans-serif';
const MANROPE = '"Manrope Variable", "Manrope", system-ui, sans-serif';
/** filete marinho → verde sob a capa (o mesmo «encontro» da home) */
const FILETE = `linear-gradient(90deg, ${MARINHO} 0 84%, ${VERDE} 84% 100%) left bottom / 100% 3px no-repeat`;

/** Marca no topo das páginas: símbolo M4 + «M4 Gestão Fitness» (sem «Ferramentas», nome interno — 12/11). */
function MarcaTopo() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        <span style={{ display: "block", width: 17 }}>
          <SimboloM4 m={MARINHO} quatro={VERDE} titulo="" />
        </span>
        <span style={{ fontFamily: SORA, fontSize: 11, fontWeight: 700, color: MARINHO }}>
          M4 Gestão Fitness
        </span>
      </div>
      <div style={{ fontSize: 8.5, letterSpacing: 2.4, color: "#7d8e92", fontWeight: 700 }}>
        BUILT TO SUIT
      </div>
    </div>
  );
}

function Titulo({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 9,
        letterSpacing: 2,
        textTransform: "uppercase",
        fontWeight: 700,
        color: MARINHO,
        marginBottom: 6,
      }}
    >
      {children}
    </div>
  );
}

const rotulo: React.CSSProperties = {
  fontSize: 7.5,
  letterSpacing: 1.2,
  textTransform: "uppercase",
  color: "#888",
  fontWeight: 700,
};

type Celula = { rotulo: string; valor: string; flex?: number; grande?: boolean };

/** Faixa horizontal de células com borda. */
function Faixa({ itens }: { itens: Celula[] }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {itens.map((c) => (
        <div
          key={c.rotulo}
          style={{
            flex: c.flex ?? 1,
            border: "1px solid #e5e5e5",
            borderRadius: 6,
            padding: "7px 9px",
          }}
        >
          <div style={rotulo}>{c.rotulo}</div>
          <div
            style={{ fontSize: c.grande ? 16 : 14, fontWeight: 700, marginTop: 2, color: MARINHO }}
          >
            {c.valor}
          </div>
        </div>
      ))}
    </div>
  );
}

const linha: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 8,
  padding: "3.5px 0",
  borderTop: "1px solid #ececec",
  fontSize: 9.5,
};

function CartaoProposta({
  e,
  r,
  tk,
  varios,
  largura,
  proprio,
  discreto,
  mostraSistema = true,
  mostraObraPorPlayer = true,
}: {
  e: BtsEntrada;
  r: BtsResultado;
  tk: boolean;
  varios: boolean;
  largura: "meia" | "cheia";
  proprio: boolean;
  discreto: boolean;
  mostraSistema?: boolean;
  mostraObraPorPlayer?: boolean;
}) {
  const cabTk = tk ? cabecalhoTk(e, largura === "cheia") : null;
  // proposta única com entregas fixas diferentes: o cartão diz quem recebe o quê
  const cabPl = !tk && largura === "cheia" ? cabecalhoPorLocatario(e) : null;

  const cor = tk ? VERDE : MARINHO;
  const corTextoCabecalho = tk ? MARINHO : CREME;
  const corValor = MARINHO;
  const custoM2 = custoUniforme(r);
  const areaConstruida = r.players.reduce((s, p) => s + p.construcao, 0);
  const obra = r.obraLojaTotal + r.obraEstacTotal;
  const soma = obra + r.terrenoTotal;
  const pctTerreno = soma > 0 ? r.terrenoTotal / soma : 0;
  const li = linhasInvestimento(e, r);

  return (
    <div
      className="quebra"
      style={{
        flex: largura === "meia" ? 1 : undefined,
        width: largura === "cheia" ? "100%" : undefined,
        border: `1.5px solid ${cor}`,
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <div style={{ background: cor, color: corTextoCabecalho, padding: "7px 10px" }}>
        <div style={{ fontFamily: SORA, fontSize: 10.5, fontWeight: 700, letterSpacing: 0.6 }}>
          {cabTk
            ? cabTk.titulo
            : cabPl
              ? cabPl.titulo
              : largura === "cheia"
                ? "PROPOSTA — ENTREGA SHELL"
                : "PROPOSTA 1 — SHELL"}
        </div>
        <div style={{ fontSize: 8, opacity: 0.92, marginTop: 1 }}>
          {cabTk
            ? cabTk.subtitulo
            : cabPl
              ? cabPl.subtitulo
              : "Entregue no cinza · acabamento por conta do locatário"}
        </div>
      </div>

      <div style={{ padding: "8px 10px 10px" }}>
        <div style={{ ...linha, borderTop: "none" }}>
          <span style={{ color: "#555" }}>
            Obra — {num(areaConstruida)} m²
            {custoM2 === null ? "" : ` × ${brl(custoM2)}/m²`}
            {r.obraEstacTotal > 0 ? " + estac." : ""}
          </span>
          <span style={{ fontWeight: 600 }}>{brl(obra)}</span>
        </div>
        {mostraSistema && sistemaResumo(e).uniforme && (
          <div style={linha}>
            <span style={{ color: "#555" }}>Sistema construtivo</span>
            <span style={{ fontWeight: 600 }}>{rotuloSistema(sistemaResumo(e).uniforme)}</span>
          </div>
        )}
        {li.terreno && (
          <div style={linha}>
            <span style={{ color: "#555" }}>{li.terreno.rotulo}</span>
            <span style={{ fontWeight: 600 }}>{brl(li.terreno.valor)}</span>
          </div>
        )}
        <div style={{ ...linha, borderTop: `1.5px solid ${MARINHO}` }}>
          <span style={{ fontWeight: 800, fontSize: 11, color: MARINHO }}>
            {li.investimento.rotulo}
          </span>
          <span style={{ fontFamily: SORA, fontWeight: 700, fontSize: 12, color: MARINHO }}>
            {brl(li.investimento.valor)}
          </span>
        </div>

        {!proprio && soma > 0 && (
          <>
            <div
              style={{
                display: "flex",
                height: 7,
                borderRadius: 4,
                overflow: "hidden",
                marginTop: 8,
                background: "#eee",
              }}
            >
              <div style={{ width: `${pctTerreno * 100}%`, background: MARINHO }} />
              <div style={{ width: `${(1 - pctTerreno) * 100}%`, background: VERDE }} />
            </div>
            <div style={{ marginTop: 4, display: "flex", gap: 12, fontSize: 8, color: "#666" }}>
              <span>Terreno {pct(pctTerreno, 1)}</span>
              <span>Obra {pct(1 - pctTerreno, 1)}</span>
            </div>
          </>
        )}

        <div
          style={{
            marginTop: 9,
            background: tk ? CREME_TK : CREME,
            borderRadius: 6,
            padding: "8px 10px",
            textAlign: "center",
          }}
        >
          <div style={rotulo}>Aluguel mensal</div>
          <div
            style={{
              fontFamily: SORA,
              fontSize: 24,
              fontWeight: 700,
              color: corValor,
              lineHeight: 1.15,
            }}
          >
            {brl(r.aluTotal)}
          </div>
          {r.players
            .filter((p) => p.pctBruto > 0 && p.faturamentoRef !== null)
            .map((p) => (
              <div
                key={p.id}
                style={{ fontSize: 10, fontWeight: 700, color: corValor, marginTop: 1 }}
              >
                {varios ? `${p.nome}: ` : ""}
                {brl(p.parteFixa)} fixos + {num(p.pctBruto, Number.isInteger(p.pctBruto) ? 0 : 1)}%
                do faturamento bruto
                <span style={{ fontWeight: 500, color: "#666" }}>
                  {" "}
                  · com faturamento de {milFmt(p.faturamentoRef!)}/mês
                </span>
              </div>
            ))}
          <div style={{ fontSize: 8.5, color: "#666", marginTop: 2 }}>
            {proprio || discreto ? (
              r.precoM2Total === null ? (
                "—"
              ) : (
                `${brl(r.precoM2Total)}/m² construído`
              )
            ) : (
              <>
                {r.precoM2Total === null ? "—" : `${brl(r.precoM2Total)}/m²`} · yield{" "}
                {pct(r.yieldMensal, 2)} a.m. · {pct(r.capComposto, 1)} a.a. (cap{" "}
                {pct(r.capSimples, 1)} simples)
              </>
            )}
          </div>
        </div>

        {r.players
          .filter((p) => p.cenariosFat.length > 1)
          .map((p) => {
            const comTaxa = !discreto && !proprio;
            const cel = { padding: "2px 4px", borderTop: "1px solid #e5e5e5" } as const;
            return (
              <div key={p.id} style={{ marginTop: 8 }}>
                <div style={rotulo}>
                  O aluguel acompanha o faturamento{varios ? ` — ${p.nome}` : ""}
                </div>
                <table
                  style={{
                    width: "100%",
                    marginTop: 3,
                    fontSize: 8.5,
                    color: "#555",
                    borderCollapse: "collapse",
                  }}
                >
                  <thead>
                    <tr style={{ color: "#888" }}>
                      <td style={{ padding: "2px 4px" }}>Faturamento bruto/mês</td>
                      <td style={{ padding: "2px 4px", textAlign: "right" }}>Aluguel</td>
                      {comTaxa && <td style={{ padding: "2px 4px", textAlign: "right" }}>Taxa</td>}
                    </tr>
                  </thead>
                  <tbody>
                    {p.cenariosFat.map((c) => (
                      <tr key={c.faturamento} style={{ fontWeight: c.referencia ? 800 : 500 }}>
                        <td style={cel}>{milFmt(c.faturamento)}</td>
                        <td style={{ ...cel, textAlign: "right" }}>{brl(c.aluguel)}</td>
                        {comTaxa && (
                          <td style={{ ...cel, textAlign: "right" }}>
                            {num(c.taxa, 2)}% a.m.
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}

        {mostraObraPorPlayer && varios && custoM2 === null && (
          <div style={{ marginTop: 7, fontSize: 8.5, color: "#555", lineHeight: 1.5 }}>
            <span style={{ ...rotulo, marginRight: 4 }}>Obra por player</span>
            {r.players.map((p, i) => (
              <span key={p.id}>
                {i > 0 ? " · " : ""}
                {p.nome} <strong>{brl(p.custoObra)}/m²</strong>
              </span>
            ))}
          </div>
        )}

        {varios && (
          <div style={{ marginTop: 7, fontSize: 8.5, color: "#555", lineHeight: 1.5 }}>
            <span style={{ ...rotulo, marginRight: 4 }}>Aluguéis</span>
            {r.players.map((p, i) => (
              <span key={p.id}>
                {i > 0 ? " · " : ""}
                {p.nome} <strong>{brl(p.aluguel)}</strong>
              </span>
            ))}
          </div>
        )}

        {e.prazoMeses > 0 && r.contrato !== null && (
          <div style={{ ...linha, marginTop: 7 }}>
            <span style={{ color: "#555" }}>Contrato {num(e.prazoMeses)} meses</span>
            <span style={{ fontWeight: 800 }}>{brl(r.contrato)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function BtsPropostaPrint({
  e,
  r,
  titulo,
  subtitulo,
  rTk,
}: {
  e: BtsEntrada;
  r: BtsResultado;
  titulo: string;
  subtitulo: string;
  rTk?: BtsResultado | null;
}) {
  const varios = r.players.length > 1;
  const p0 = r.players[0];
  // algum terreno do investidor: a remuneração não sai (o valor de referência não se expõe)
  const proprio = resumoTerrenos(e).temProprio;
  const endereco = (e.endereco ?? "").trim();
  const mostraEntrega = mostraEntregaDoc(e);
  const col = colunasRateio(e, r);
  const discreto = modoDiscreto(e);
  const doc = documentoDe(e);
  const sist = doc.sistemaConstrutivo ? sistemaResumo(e) : { uniforme: null, coluna: false };
  const fotos = doc.fotos ? (e.fotos ?? []).slice(0, 3) : [];

  const condicoes: { rotulo: string; valor: string }[] = celulasCondicoes(
    e,
    r,
    rTk ?? null,
    " ao ano (composto)",
  );

  condicoes.push({
    rotulo: "Prazo",
    valor: e.prazoMeses > 0 ? `${num(e.prazoMeses)} meses (${anosFmt(e.prazoMeses)})` : "—",
  });

  const terrenoFaixas: Celula[][] | null = faixasTerreno(e, r);

  return (
    <PrintRoot>
      <div style={{ fontFamily: MANROPE, fontSize: 10.5, color: "#1a1a1a" }}>
        <MarcaTopo />

        {/* capa — com a escada de pontos do kit oficial sobre o pedaço verde do filete */}
        <div
          style={{
            marginTop: 12,
            background: FILETE,
            paddingBottom: 11,
            paddingRight: 64,
            position: "relative",
          }}
        >
          <span style={{ position: "absolute", right: 0, bottom: 10, width: 46, display: "block" }}>
            <PontosM4 cor={VERDE} />
          </span>
          <div
            style={{
              fontFamily: SORA,
              fontSize: 26,
              fontWeight: 700,
              lineHeight: 1.15,
              color: MARINHO,
              letterSpacing: -0.4,
            }}
          >
            {titulo}
          </div>
          <div style={{ marginTop: 3, fontSize: 10.5, color: "#555" }}>{subtitulo}</div>
          {endereco && <div style={{ marginTop: 3, fontSize: 12, color: "#555" }}>{endereco}</div>}
        </div>

        {/* locatário / rateio — rateio desligado não apaga quem são os locatários nem quanto constroem */}
        {!doc.rateio && varios && (
          <div className="quebra" style={{ marginTop: 14 }}>
            <Titulo>Locatários</Titulo>
            <Faixa
              itens={r.players.map((p) => ({
                rotulo: mostraEntrega ? `${p.nome} · ${rotuloEntrega(p.entrega)}` : p.nome,
                valor: `${num(p.construcao)} m²`,
                flex: 1,
              }))}
            />
          </div>
        )}
        {!doc.rateio ? null : !varios && p0 ? (
          <div className="quebra" style={{ marginTop: 14 }}>
            <Titulo>Locatário</Titulo>
            <Faixa
              itens={[
                { rotulo: "Nome", valor: p0.nome, flex: 1.6, grande: true },
                { rotulo: "Construção", valor: `${num(p0.construcao)} m²` },
                ...(discreto
                  ? []
                  : [
                      { rotulo: "Taxa", valor: `${taxaFmt(p0.taxa)} a.m.` },
                      { rotulo: "Retorno", valor: `${pct(p0.retornoAno, 1)} ao ano` },
                    ]),
              ]}
            />
          </div>
        ) : (
          <div className="quebra" style={{ marginTop: 14 }}>
            <Titulo>Rateio entre players</Titulo>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #d5d5d5" }}>
                  <th style={{ ...rotulo, textAlign: "left", padding: "3px 0" }}>Player</th>
                  <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>Construção</th>
                  {col.terrenoLoja && (
                    <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>
                      {e.temEstac ? "Terreno ocupado (loja)" : "Ocupação"}
                    </th>
                  )}
                  {col.estac && (
                    <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>Estac.</th>
                  )}
                  <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>% do rateio</th>
                  {mostraEntrega && (
                    <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>Entrega</th>
                  )}
                  {sist.coluna && (
                    <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>Sistema</th>
                  )}
                  {!discreto && (
                    <th style={{ ...rotulo, textAlign: "right", padding: "3px 0" }}>Taxa a.m.</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {r.players.map((p, i) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ padding: "4px 0", fontSize: 10, fontWeight: 700 }}>{p.nome}</td>
                    <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                      {num(p.construcao)} m²
                    </td>
                    {col.terrenoLoja && (
                      <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                        {p.ocupacaoAssumida ? "—" : `${num(p.terrenoLoja)} m²`}
                      </td>
                    )}
                    {col.estac && (
                      <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                        {num(p.estac)} m²
                      </td>
                    )}
                    <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                      {pct(p.pctTerreno, 1)}
                    </td>
                    {mostraEntrega && (
                      <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                        {rotuloEntrega(entregaEfetiva(e, e.players[i] ?? e.players[0]))}
                      </td>
                    )}
                    {sist.coluna && (
                      <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                        {rotuloSistema(sistemaEfetivo(e, e.players[i] ?? e.players[0]!))}
                      </td>
                    )}
                    {!discreto && (
                      <td style={{ padding: "4px 0", fontSize: 10, textAlign: "right" }}>
                        {taxaCelula(p, rTk?.players[i] ?? null)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* terreno */}
        {terrenoFaixas && doc.terreno && (
          <div className="quebra" style={{ marginTop: 14 }}>
            <Titulo>{terrenoFaixas.length > 1 ? "Terrenos" : "Terreno"}</Titulo>
            {terrenoFaixas.map((f, i) => (
              <div key={i} style={{ marginTop: i ? 6 : 0 }}>
                <Faixa itens={f} />
              </div>
            ))}
          </div>
        )}

        {/* propostas */}
        <div style={{ marginTop: 14 }}>
          <Titulo>{rTk ? "As duas propostas de entrega" : "A proposta"}</Titulo>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <CartaoProposta
              e={e}
              r={r}
              tk={primarioEhTk(e)}
              varios={varios}
              proprio={proprio}
              discreto={discreto}
              largura={rTk ? "meia" : "cheia"}
              mostraSistema={doc.sistemaConstrutivo}
              mostraObraPorPlayer={doc.obraPorPlayer}
            />
            {rTk && (
              <CartaoProposta
                e={e}
                r={rTk}
                tk
                varios={varios}
                proprio={proprio}
                discreto={discreto}
                largura="meia"
                mostraSistema={doc.sistemaConstrutivo}
                mostraObraPorPlayer={doc.obraPorPlayer}
              />
            )}
          </div>
        </div>

        {proprio && resumoTerrenos(e).valorProprio > 0 && (
          <div
            style={{
              marginTop: 8,
              textAlign: "center",
              fontStyle: "italic",
              fontSize: 9,
              color: "#777",
            }}
          >
            A remuneração mensal considera, além da obra, o terreno, por valor de referência
            acordado entre as partes.
          </div>
        )}

        {/* condições */}
        <div className="quebra" style={{ marginTop: 14 }}>
          <Titulo>{rTk ? "Condições comuns às duas propostas" : "Condições"}</Titulo>
          <Faixa itens={condicoes} />
        </div>

        <div
          style={{
            marginTop: 16,
            borderTop: "1px solid #e5e5e5",
            paddingTop: 7,
            fontSize: 8.5,
            color: "#8a8a8a",
          }}
        >
          Simulação de locação na modalidade built to suit — valores indicativos, sujeitos a
          contrato. · M4 Gestão Fitness
        </div>

        {fotos.length > 0 && <PaginaFotos fotos={fotos} titulo={titulo} subtitulo={subtitulo} />}
      </div>
    </PrintRoot>
  );
}

const FOTO_ESTILO: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
  borderRadius: 6,
  border: "1px solid #e5e5e5",
};

/** Anexo: segunda página do PDF com as fotos do projeto. */
function PaginaFotos({
  fotos,
  titulo,
  subtitulo,
}: {
  fotos: { id: string; url: string }[];
  titulo: string;
  subtitulo: string;
}) {
  const grande = fotos.length === 1 ? "205mm" : fotos.length === 2 ? "100mm" : "120mm";

  return (
    <div className="pagina-fotos" style={{ paddingTop: 4 }}>
      <MarcaTopo />

      <div style={{ marginTop: 12, background: FILETE, paddingBottom: 11 }}>
        <div
          style={{
            fontFamily: SORA,
            fontSize: 20,
            fontWeight: 700,
            lineHeight: 1.15,
            color: MARINHO,
          }}
        >
          Simulação do projeto
        </div>
        <div style={{ marginTop: 3, fontSize: 10.5, color: "#555" }}>
          {titulo}
          {subtitulo ? ` · ${subtitulo}` : ""}
        </div>
      </div>

      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ height: grande }}>
          <CarePhoto src={fotos[0]!.url} alt="Foto do projeto" style={FOTO_ESTILO} />
        </div>
        {fotos.length === 2 && (
          <div style={{ height: "100mm" }}>
            <CarePhoto src={fotos[1]!.url} alt="Foto do projeto" style={FOTO_ESTILO} />
          </div>
        )}
        {fotos.length >= 3 && (
          <div style={{ display: "flex", gap: 8, height: "82mm" }}>
            <div style={{ flex: 1 }}>
              <CarePhoto src={fotos[1]!.url} alt="Foto do projeto" style={FOTO_ESTILO} />
            </div>
            <div style={{ flex: 1 }}>
              <CarePhoto src={fotos[2]!.url} alt="Foto do projeto" style={FOTO_ESTILO} />
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 8, fontSize: 8.5, color: "#8a8a8a" }}>
        Imagens ilustrativas do projeto arquitetônico — não vinculantes.
      </div>

      <div
        style={{
          marginTop: 10,
          borderTop: "1px solid #e5e5e5",
          paddingTop: 7,
          fontSize: 8.5,
          color: "#8a8a8a",
        }}
      >
        Simulação de locação na modalidade built to suit — valores indicativos, sujeitos a contrato.
        · M4 Gestão Fitness
      </div>
    </div>
  );
}
