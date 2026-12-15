import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EquipFoto } from "@/components/tools/patio/EquipFoto";
import { PontosM4, SimboloM4 } from "@/components/marca/MarcaM4";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { logoDaMarca, type ModoLogo } from "@/lib/marcas/logos";
import { useModoLogo } from "@/lib/marcas/modoLogo";
import { prefExportCodigo } from "@/lib/preferencias";
import { SETOR_LABEL } from "@/lib/tools/patioCatalog";
import { agrupar, tituloGrupo, type Linha } from "@/lib/tools/patioAnalise";
import { resumoDeLinhas, type CabecalhoExport } from "@/lib/tools/patioExport";

const CSS_IMPRESSAO = `
/* Na tela a área de impressão fica RENDERIZADA, porém fora do campo de visão.
   Não pode ser display:none: o navegador não baixa imagem de elemento que não
   é renderizado, e as fotos sairiam em branco no PDF. position:fixed tira do
   fluxo, então nada na tela se mexe. */
.patio-print {
  position: fixed;
  left: -20000px;
  top: 0;
  width: 210mm;
  pointer-events: none;
  z-index: -1;
}
@media print {
  /* margem 0: sem margem livre o Chrome não imprime o título da aba no topo
     («Projeto — Pátio de Equipamentos · M4 Ferramentas», 12/11). O respiro de
     14 mm vem da .patio-folha: uma tabela cujo thead/tfoot vazios se repetem em
     CADA página (padding + box-decoration-break não repete no Chrome — medido). */
  @page { size: A4 portrait; margin: 0; }
  body > *:not(.patio-print) { display: none !important; }

  .patio-print {
    position: static;
    left: auto;
    width: 100%;
    display: block !important;
    background: #fff; color: #111;
    padding: 0;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }

  .patio-print table { break-inside: auto; page-break-inside: auto; }
  .patio-print tr { break-inside: avoid; page-break-inside: avoid; }
  .patio-print thead { display: table-header-group; }
  .patio-print tfoot { display: table-footer-group; }
  .patio-print .titulo-grupo { break-after: avoid; page-break-after: avoid; }
  .patio-print .quebra { break-inside: avoid; page-break-inside: avoid; }
  .patio-print th, .patio-print td { padding: 3px 6px; vertical-align: middle; }
  .patio-print .patio-folha { width: 100%; border-collapse: collapse; }
  .patio-print .patio-folha > thead > tr > td,
  .patio-print .patio-folha > tfoot > tr > td { height: 14mm; padding: 0; }
  .patio-print .patio-folha > tbody > tr > td { padding: 0 14mm; }
}
`;

const ESPERA_MINIMA_MS = 400;
const TETO_ESPERA_MS = 6000;
const INTERVALO_MS = 150;

/**
 * Espera as fotos da área de impressão ficarem prontas.
 * As URLs vêm assinadas do bucket privado care-photos de forma assíncrona e vão
 * criando <img> novos ao longo do tempo — por isso não basta olhar uma vez:
 * esperamos a contagem de <img> parar de crescer E todas estarem completas,
 * com teto de tempo para o botão nunca travar.
 */
async function esperarFotos(raiz: HTMLElement): Promise<void> {
  const inicio = Date.now();
  let anterior = -1;
  let estaveis = 0;

  const restante = () => Math.max(0, TETO_ESPERA_MS - (Date.now() - inicio));

  /** Resolve quando a imagem termina (carregada, decodificada ou com erro). */
  const pronta = (img: HTMLImageElement) =>
    new Promise<void>((resolve) => {
      if (img.complete) {
        void img
          .decode()
          .catch(() => {})
          .then(() => resolve());
        return;
      }
      const fim = () => {
        img.removeEventListener("load", fim);
        img.removeEventListener("error", fim);
        resolve();
      };
      img.addEventListener("load", fim);
      img.addEventListener("error", fim);
    });

  await new Promise((r) => setTimeout(r, ESPERA_MINIMA_MS));

  while (restante() > 0) {
    // as URLs assinadas chegam em lote e re-renderizam a lista: relemos a
    // coleção de <img> a cada volta, nunca uma lista capturada cedo demais
    const imgs = Array.from(raiz.querySelectorAll("img"));

    if (imgs.length > 0) {
      await Promise.race([
        Promise.all(imgs.map(pronta)),
        new Promise((r) => setTimeout(r, restante())),
      ]);
    }

    const pendentes = imgs.filter((i) => !i.complete).length;
    // fotos do bucket privado ainda sem URL assinada nem viraram <img>
    const aguardandoUrl = raiz.querySelectorAll('[data-foto="pendente"]').length;
    if (imgs.length === anterior && pendentes === 0 && aguardandoUrl === 0) {
      estaveis += 1;
      if (estaveis >= 2) return;
    } else {
      estaveis = 0;
    }
    anterior = imgs.length;

    await new Promise((r) => setTimeout(r, Math.min(INTERVALO_MS, restante())));
  }
}

/** A folha: o thead e o tfoot vazios repetem a margem de 14 mm em toda página. */
export function FolhaImpressa({ children }: { children: React.ReactNode }) {
  return (
    <table className="patio-folha">
      <thead>
        <tr>
          <td />
        </tr>
      </thead>
      <tfoot>
        <tr>
          <td />
        </tr>
      </tfoot>
      <tbody>
        <tr>
          <td>{children}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** CSS da impressão do Pátio (exportado para o simulador de documentos). */
export const CSS_IMPRESSAO_PATIO = CSS_IMPRESSAO;

/** Área impressa (PDF pelo próprio navegador). Fica fora da tela.
 *  Vai por portal direto no body para não herdar a altura da aplicação. */
export function PrintRoot({
  children,
  aoTerminar,
}: {
  children: React.ReactNode;
  aoTerminar?: () => void;
}) {
  const [montado, setMontado] = useState(false);
  const raiz = useRef<HTMLDivElement | null>(null);
  const jaImprimiu = useRef(false);

  useEffect(() => setMontado(true), []);

  useEffect(() => {
    if (!montado || jaImprimiu.current) return;
    let cancelado = false;

    const rodar = async () => {
      const el = raiz.current;
      if (el) await esperarFotos(el);
      if (cancelado || jaImprimiu.current) return;
      jaImprimiu.current = true;
      window.print();
      setTimeout(() => {
        if (!cancelado) aoTerminar?.();
      }, 400);
    };

    void rodar();
    return () => {
      cancelado = true;
    };
  }, [montado, aoTerminar]);

  if (!montado) return null;

  return createPortal(
    <div className="patio-print" ref={raiz} aria-hidden="true">
      <style>{CSS_IMPRESSAO}</style>
      <FolhaImpressa>{children}</FolhaImpressa>
    </div>,
    document.body,
  );
}

// Identidade M4 (12/11/2026) — a mesma da proposta BTS: marinho, verde M4,
// Sora nos títulos, Manrope no texto, filete marinho → verde sob a capa.
const MARINHO = "#0F2E3D";
const VERDE = "#90D67C";
const SORA = '"Sora Variable", "Sora", system-ui, sans-serif';
const MANROPE = '"Manrope Variable", "Manrope", system-ui, sans-serif';

/** Cabeçalho das folhas do Pátio: marca, título do documento e linha de apoio. */
/**
 * Capa das folhas do Pátio — igual ao PNG (12/11): faixa marinho só com a
 * MARCA em destaque (símbolo + «M4 Gestão Fitness» creme), pedaço verde no
 * canto; abaixo, no branco, o TIPO do documento e o título em marinho.
 * `tipo` = o que o documento é, para quem recebe (sem nomes internos do M4).
 */
function Capa({ tipo, titulo, apoio }: { tipo: string; titulo: string; apoio: string }) {
  return (
    <div className="quebra" style={{ marginBottom: 16 }}>
      <div
        style={{
          position: "relative",
          background: MARINHO,
          borderRadius: "10px 0 4px 4px",
          padding: "11px 14px",
          display: "flex",
          alignItems: "center",
          gap: 9,
          overflow: "hidden",
        }}
      >
        <span style={{ display: "block", width: 27 }}>
          <SimboloM4 m="#F4F1EA" quatro={VERDE} titulo="" />
        </span>
        <span style={{ fontFamily: SORA, fontSize: 15, fontWeight: 700, color: "#F4F1EA" }}>
          M4 Gestão Fitness
        </span>
        {/* escada de pontos do kit oficial (12/11), no canto da faixa */}
        <span style={{ position: "absolute", right: 14, top: 7, width: 33, display: "block" }}>
          <PontosM4 cor={VERDE} />
        </span>
        <span
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: "16%",
            height: 3,
            background: VERDE,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 14,
          fontSize: 8.5,
          letterSpacing: 1.6,
          textTransform: "uppercase",
          fontWeight: 700,
          color: "#5f7378",
        }}
      >
        {tipo}
      </div>
      <div
        style={{
          fontFamily: SORA,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: -0.3,
          marginTop: 2,
          color: MARINHO,
        }}
      >
        {titulo}
      </div>
      <div style={{ marginTop: 3, color: "#4a5b60" }}>{apoio}</div>
    </div>
  );
}




/** «40 unidades» — total do grupo, para conferir a proposta linha por linha. */
function unidades(itens: Linha[]): string {
  const n = itens.reduce((t, l) => t + (l.item.qtd || 0), 0);
  return `${n} ${n === 1 ? "unidade" : "unidades"}`;
}

/** Texto seguro dentro de string CSS (`content: "…"`). */
function strCss(t: string): string {
  return `"${t.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ")}"`;
}

/**
 * Rodapé com número de página (23/11). Usa as caixas de margem do @page, que o
 * Chrome suporta: precisa de margem embaixo (10 mm) — o tfoot da folha encolhe
 * para 4 mm e o respiro total fica parecido. Testado com impressão do Chrome
 * em PDF: o rodapé sai igual com e sem «cabeçalhos e rodapés» ligado. A margem
 * de cima continua 0 (sem o título da aba no topo, 12/11).
 */
function cssPaginas(esquerda: string): string {
  const fonte = '9px "Manrope Variable", Manrope, system-ui, sans-serif';
  return `@media print {
  @page {
    size: A4 portrait;
    margin: 0 0 10mm 0;
    @bottom-left { content: ${strCss(esquerda)}; font: ${fonte}; color: #6B7B80; padding-left: 14mm; }
    @bottom-right { content: "página " counter(page) " de " counter(pages); font: ${fonte}; color: #6B7B80; padding-right: 14mm; }
  }
  .patio-print .patio-folha > tfoot > tr > td { height: 4mm; }
}`;
}

/**
 * Abertura de cada tipo (Musculação, Bancos…, Cardio) — aba marinho do tamanho
 * do nome, encaixada num filete até a margem (escolha do Gustavo, 23/11: forma
 * própria, que não repete a faixa do topo, o título nem as linhas das máquinas).
 */
function DivisoriaTipo({ nome, totais, primeira }: { nome: string; totais: string; primeira: boolean }) {
  return (
    <div
      className="quebra"
      style={{ breakAfter: "avoid", marginTop: primeira ? 16 : 30, marginBottom: 16, display: "flex", alignItems: "flex-end", borderBottom: `2px solid ${MARINHO}` }}
    >
      <span style={{ fontFamily: SORA, fontWeight: 700, textTransform: "uppercase", fontSize: 10.5, letterSpacing: 1.8, color: "#F4F1EA", background: MARINHO, padding: "6px 14px 5px", borderRadius: "6px 6px 0 0" }}>
        {nome}
      </span>
      <span style={{ marginLeft: "auto", paddingBottom: 4, fontSize: 9.5, fontWeight: 700, color: "#4a5b60", whiteSpace: "nowrap" }}>{totais}</span>
    </div>
  );
}

/** «61 unidades · 30 modelos» */
function resumoTotais(ls: Linha[]): string {
  const un = ls.reduce((t, l) => t + (l.item.qtd || 0), 0);
  return `${un} ${un === 1 ? "unidade" : "unidades"} · ${ls.length} ${ls.length === 1 ? "modelo" : "modelos"}`;
}

/** Logo da marca (maior que antes, aparece uma vez); sem logo ou «só texto», o nome. */
function CabecaMarca({ marca, modo }: { marca: string; modo: ModoLogo }) {
  if (modo === "texto" || !temLogo(marca))
    return <span style={{ fontFamily: SORA, fontWeight: 700, fontSize: 13, color: MARINHO }}>{marca}</span>;
  const logo = logoDaMarca(marca)!;
  return (
    <span style={{ display: "flex", alignItems: "center", height: 32 }}>
      <LogoMarca marca={marca} meio="papel" modo={modo} espaco={{ area: 2400, larguraMax: 150, alturaMax: 34 }} />
      {modo === "marinho" && (
        <img src={logo.claro.src} alt="" width={1} height={1} style={{ position: "absolute", opacity: 0 }} />
      )}
    </span>
  );
}

/**
 * Nome da linha — o nível MAIS BAIXO dos títulos (tipo › marca › linha): pequeno
 * e cinza, para não roubar a marca. Fica no thead: repete no alto da página
 * quando o grupo quebra.
 */
function TituloLinha({ linha, unidadesTxt }: { linha: string; unidadesTxt: string }) {
  return (
    <div className="titulo-grupo" style={{ display: "flex", alignItems: "center", minHeight: 22, marginBottom: 2, borderBottom: "1px solid #dfe5e6", paddingBottom: 2 }}>
      <span style={{ fontFamily: SORA, fontWeight: 700, fontSize: 9.5, letterSpacing: 1.4, textTransform: "uppercase", color: "#4a5b60" }}>{linha}</span>
      <span style={{ marginLeft: "auto", fontSize: 9, fontWeight: 600, color: "#6B7B80" }}>{unidadesTxt}</span>
    </div>
  );
}

/* mesmo padrão de BtsPropostaPrint: objetos de estilo com padding nas células,
   para as colunas Qtd e Equipamento não saírem grudadas no PDF */
const th: React.CSSProperties = { padding: "3px 6px", verticalAlign: "middle" };
const td: React.CSSProperties = { padding: "3px 6px", verticalAlign: "middle" };

export function PatioPrintLista({
  linhas,
  orfas,
  cab,
  modoLogo,
}: {
  linhas: Linha[];
  orfas: Linha[];
  cab: CabecalhoExport;
  /** como as marcas saem; sem valor, vale a escolha feita no Exportar */
  modoLogo?: ModoLogo;
}) {
  const [modoSalvo] = useModoLogo();
  const [codigoModo] = prefExportCodigo.use();
  const discreto = codigoModo === "discreto";
  useLogosMarcas();
  const modo = modoLogo ?? modoSalvo;
  const grupos = agrupar(linhas);
  const r = resumoDeLinhas(linhas.concat(orfas));
  const rodapeEsq = [cab.projeto, cab.marcas?.length ? cab.marcas.join(", ") : "Lista de equipamentos"].join(" · ");
  return (
    <div style={{ fontFamily: MANROPE, fontSize: 11, color: "#111" }}>
      <Capa
        tipo="Lista de equipamentos"
        titulo={cab.projeto}
        apoio={[
          // recorte por marca (o jeito de mandar a lista ao fabricante) aparece no cabeçalho
          cab.marcas?.length ? cab.marcas.join(", ") : null,
          cab.opcao,
          cab.filtro ? `Filtro: ${cab.filtro}` : null,
          cab.data,
        ]
          .filter(Boolean)
          .join("  ·  ")}
      />
      <style>{cssPaginas(rodapeEsq)}</style>

      {grupos.map((g, gi) => (
        <div key={`${g.setor}|${g.marca}|${g.linha}`} style={{ marginBottom: 8 }}>
          {(gi === 0 || grupos[gi - 1].setor !== g.setor) && (
            // divisória do tipo, uma vez por tipo
            <DivisoriaTipo
              nome={SETOR_LABEL[g.setor] ?? g.setor}
              totais={resumoTotais(linhas.filter((l) => l.equip?.setor === g.setor))}
              primeira={gi === 0}
            />
          )}
          {(gi === 0 || grupos[gi - 1].setor !== g.setor || grupos[gi - 1].marca !== g.marca) && (
            // a marca aparece uma vez em cada tipo, com o total dela; as linhas vêm embaixo
            <div style={{ breakAfter: "avoid", display: "flex", alignItems: "center", minHeight: 36, marginTop: gi === 0 || grupos[gi - 1].setor !== g.setor ? 2 : 22, marginBottom: 2 }}>
              <CabecaMarca marca={g.marca} modo={modo} />
              <span style={{ marginLeft: "auto", fontSize: 9.5, fontWeight: 700, color: "#4a5b60" }}>
                {/* tipo com uma marca só: o total já está na aba, não repete */}
                {new Set(grupos.filter((x) => x.setor === g.setor).map((x) => x.marca)).size > 1 &&
                  resumoTotais(linhas.filter((l) => l.equip?.setor === g.setor && l.equip?.marca === g.marca))}
              </span>
            </div>
          )}
          {/* linhas e máquinas recuadas sob a marca, com filete à esquerda (F3, 23/11) */}
          <div style={{ marginLeft: 8, borderLeft: "2px solid #E1E6E7", paddingLeft: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              {/* o título mora no thead: o Chrome o repete no alto de cada página
                  quando o grupo quebra (antes a página nova começava em «CÓDIGO») */}
              <tr>
                <td colSpan={discreto ? 3 : 4} style={{ padding: 0 }}>
          <TituloLinha
            linha={g.linha}
            // marca com uma linha só: o total já está na marca, não repete
            unidadesTxt={grupos.filter((x) => x.setor === g.setor && x.marca === g.marca).length > 1 ? unidades(g.itens) : ""}
          />
                </td>
              </tr>
              <tr style={{ color: "#777", fontSize: 8, textTransform: "uppercase" }}>
                {!discreto && <th style={{ ...th, textAlign: "left", width: "22%" }}>Código</th>}
                <th style={{ ...th, textAlign: "left", width: 56 }}>Foto</th>
                <th style={{ ...th, textAlign: "right", width: 40 }}>Qtd</th>
                <th style={{ ...th, textAlign: "left" }}>Equipamento</th>
              </tr>
            </thead>
            <tbody>
              {g.itens.map((l) => (
                <tr key={l.item.equip_id} style={{ borderTop: "1px solid #eee" }}>
                  {!discreto && (
                  <td
                    style={{
                      ...td,
                      fontFamily: "ui-monospace, monospace",
                      // código em destaque: é o que o fabricante procura (23/11)
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: MARINHO,
                    }}
                  >
                    {l.equip?.codigo ?? "—"}
                  </td>
                  )}
                  <td style={td}>
                    {l.equip && (
                      <EquipFoto
                        equip={l.equip}
                        className="size-10 rounded"
                        plateTextClass="text-[7px]"
                      />
                    )}
                  </td>
                  <td style={{ ...td, textAlign: "right", fontWeight: 800 }}>{l.item.qtd}</td>
                  <td style={{ ...td, fontWeight: 600 }}>
                    {l.equip?.nome ?? "—"}
                    {discreto && l.equip?.codigo && (
                      // código discreto (apresentação): pequeno e cinza, embaixo do nome
                      <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 8.5, fontWeight: 500, color: "#7A8A8F", marginTop: 1 }}>
                        {l.equip.codigo}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      ))}

      {orfas.length > 0 && (
        <div className="quebra" style={{ marginBottom: 14 }}>
          <div
            style={{ fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: MARINHO }}
          >
            Fora do catálogo
          </div>
          {orfas.map((l) => (
            <div key={l.item.equip_id} style={{ borderTop: "1px solid #eee", padding: "2px 0" }}>
              {l.item.qtd}× {l.item.equip_id}
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          borderTop: `2px solid ${MARINHO}`,
          marginTop: 10,
          paddingTop: 6,
          display: "flex",
          justifyContent: "space-between",
          fontWeight: 700,
          color: MARINHO,
        }}
      >
        <span>
          {cab.marcas?.length
            ? // lista recortada por marca vai ao fabricante: metragem é dado do projeto
              `${r.modelos} ${r.modelos === 1 ? "modelo" : "modelos"}`
            : `${r.modelos} modelos distintos · pede ≈ ${r.salaoM2} m² de salão`}
        </span>
        <span style={{ fontFamily: SORA, fontSize: 13 }}>{r.estacoes} estações</span>
      </div>
    </div>
  );
}

export function ComparacaoPrint({
  titulo,
  colunas,
  linhas,
  exclusivos,
  data,
}: {
  titulo: string;
  colunas: string[];
  linhas: { rotulo: string; valores: string[] }[];
  exclusivos: { nome: string; modelos: string[] }[];
  data: string;
}) {
  return (
    <div style={{ fontFamily: MANROPE, fontSize: 10, color: "#111" }}>
      <Capa tipo="Comparação de opções" titulo={titulo} apoio={data} />
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ fontSize: 9, textTransform: "uppercase", color: "#666" }}>
            <th style={{ ...th, textAlign: "left" }}>Indicador</th>
            {colunas.map((c) => (
              <th key={c} style={{ ...th, textAlign: "right" }}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.rotulo} style={{ borderTop: "1px solid #eee" }}>
              <td style={td}>{l.rotulo}</td>
              {l.valores.map((v, i) => (
                <td key={i} style={{ ...td, textAlign: "right", fontWeight: 700 }}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 14 }}>
        {exclusivos.map((e) => (
          <div key={e.nome} className="quebra" style={{ marginBottom: 8 }}>
            <div style={{ fontWeight: 700, color: MARINHO }}>Só em {e.nome}</div>
            <div style={{ color: "#444" }}>
              {e.modelos.length ? e.modelos.join(" · ") : "nada exclusivo"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
