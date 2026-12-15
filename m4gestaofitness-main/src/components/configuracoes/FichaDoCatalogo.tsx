import { lazy, Suspense, useState } from "react";
import { LogoMarca } from "@/components/marca/LogoMarca";
import { SimboloM4, PontosM4 } from "@/components/marca/MarcaM4";
import { logoDaMarca } from "@/lib/marcas/logos";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { useCarePhotoUrl } from "@/lib/care/photoUrl";
import { trilhaDa, type Categoria } from "@/lib/m4/inventario";
import type { FichaDoItem, JsonV } from "@/lib/m4/inventario.functions";

const Modelo3DViewer = lazy(() => import("@/components/care/Modelo3DViewer"));

/**
 * Ficha do item do Catálogo M4 em dois formatos, a partir do mockup /tela-teste-maquinas (Gustavo 11/12/2026:
 * «faça versão crachá e ficha técnica para todas as máquinas»): A · Ficha técnica e B · Crachá — SEM QR (decisão de
 * 10/12: QR é da peça física). Tudo vem do banco (care_products + linha, carga, músculos e a ficha pesquisada em
 * care_product_specs); o que falta aparece como «não informado», nunca inventado.
 */

const CARGA: Record<string, string> = {
  bateria: "Bateria de peso",
  anilheiro: "Anilheiro",
  bateria_anilheiro: "Bateria de peso e anilheiro",
  motor_eletronico: "Motor eletrônico",
};
const CARDIO: Record<string, string> = { bike: "Bike", eliptico: "Elíptico", escada: "Escada", esteira: "Esteira" };

/** Rótulos dos campos da ficha pesquisada, na ordem em que aparecem. */
const PESQUISA: [string, string][] = [
  ["nome_sugerido_pt", "Nome sugerido (PT)"],
  ["tipo_equip", "Tipo de equipamento"],
  ["exercicio", "Exercício"],
  ["movimento", "Movimento"],
  ["trajetoria", "Trajetória"],
  ["eixo", "Eixo"],
  ["bracos", "Braços"],
  ["pernas", "Pernas"],
  ["um_braco_por_vez", "Um braço por vez"],
  ["um_lado_por_vez", "Um lado por vez"],
  ["conjugada", "Conjugada"],
  ["mecanismo", "Mecanismo"],
  ["mecanismo_especial", "Mecanismo especial"],
  ["transmissao", "Transmissão"],
  ["alinhamento", "Alinhamento"],
  ["pilhas", "Baterias de peso"],
  ["opcoes_pilha", "Opções da bateria"],
  ["opcoes_bateria", "Opções da bateria"],
  ["carga_max_kg", "Carga máxima"],
  ["incremento_kg", "Incremento"],
  ["relacao_carga", "Relação de carga"],
  ["pinos_anilha", "Pinos / anilha"],
  ["ajustes", "Ajustes"],
  ["usuario_max_kg", "Peso máximo do usuário"],
  ["peso_maquina_kg", "Peso da máquina"],
  ["medidas_cm", "Medidas (fabricante)"],
  ["area_uso", "Área de uso"],
  ["diferenciais", "Diferenciais"],
  ["destaque", "Destaque"],
  ["garantia", "Garantia"],
  ["situacao", "Situação no fabricante"],
];
const CHAVES: Record<string, string> = {
  kg: "kg",
  lb: "lb",
  A: "altura",
  C: "comprimento",
  L: "largura",
  area_uso: "área de uso",
  ordem_fonte: "ordem na fonte",
  estrutura: "estrutura",
  eletrica: "elétrica",
  mao_de_obra: "mão de obra",
  vigencia: "vigência",
  estofamento_cosmetico: "estofamento/cosmético",
  bloco_polia_placa_hastes: "polias, placas e hastes",
  hardware_mecanica_componentes: "componentes mecânicos",
  site_e_manual: "site e manual",
  parts_manual: "manual de peças",
  add_on: "peso extra",
  placas: "placas",
  peso_incremental: "peso incremental",
};
const STATUS: Record<string, string> = {
  oficial: "fonte oficial",
  imagem: "pela foto",
  oficial_divergente: "fontes divergem",
  nao_encontrado: "não encontrado",
};

const legivel = (s: string) => s.replace(/_/g, " ");
function valorDe(v: JsonV): string {
  if (v == null) return "não informado";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (typeof v === "number") return v.toLocaleString("pt-BR");
  if (typeof v === "string") return /^[a-z0-9_]+$/.test(v) ? legivel(v) : v;
  if (Array.isArray(v)) return v.map(valorDe).join(", ");
  return Object.entries(v)
    .filter(([, x]) => x != null)
    .map(([k, x]) => (k === "kg" || k === "lb" ? `${valorDe(x)} ${k}` : `${CHAVES[k] ?? legivel(k)}: ${valorDe(x)}`))
    .join(" · ");
}
const fmtCm = (n: number | null) => (n == null ? "?" : n.toLocaleString("pt-BR"));

function Linha({ r, v, num, extra }: { r: string; v: React.ReactNode; num?: boolean; extra?: string | null }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "170px minmax(0,1fr)", gap: 12, padding: "9px 0", borderBottom: "1px solid rgba(15,46,61,.12)" }}>
      <span style={{ font: "600 12.5px Manrope Variable, sans-serif", color: "var(--muted-foreground)" }}>{r}</span>
      <span style={{ font: "600 14px Manrope Variable, sans-serif", fontVariantNumeric: num ? "tabular-nums" : undefined }}>
        {v}
        {extra ? <small className="un-imv-uso" style={{ marginLeft: 8 }}>{extra}</small> : null}
      </span>
    </div>
  );
}
function Bloco({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div style={{ breakInside: "avoid" }}>
      <h4 style={{ font: "700 13px Sora Variable, sans-serif", margin: "18px 0 4px", color: "var(--marinho, #0f2e3d)" }}>{t}</h4>
      {children}
    </div>
  );
}
function SeloM4({ escuro, tam = 22, texto = "Catálogo M4", sub }: { escuro?: boolean; tam?: number; texto?: string; sub?: string }) {
  const cor = escuro ? "#F4F1EA" : "#0F2E3D";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: cor }}>
      <span style={{ width: tam * 1.2, height: tam, display: "inline-flex" }}>
        <SimboloM4 m={cor} quatro={escuro ? "#90D67C" : "#0F2E3D"} className="w-full h-full" />
      </span>
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
        <b style={{ font: `700 ${Math.round(tam * 0.62)}px Sora Variable, sans-serif` }}>{texto}</b>
        {sub ? <span style={{ font: "600 10.5px Manrope Variable, sans-serif", opacity: 0.75 }}>{sub}</span> : null}
      </span>
    </span>
  );
}
const ESP_GRANDE = { area: 4200, larguraMax: 170, alturaMax: 44 };
const ESP_MEDIO = { area: 2400, larguraMax: 130, alturaMax: 32 };
function Logo({ marca, escuro, espaco = ESP_MEDIO }: { marca: string | null; escuro?: boolean; espaco?: typeof ESP_MEDIO }) {
  useLogosMarcas();
  if (marca && logoDaMarca(marca)) return <LogoMarca marca={marca} versao={escuro ? "escuro" : "claro"} espaco={espaco} />;
  return <b style={{ font: "700 15px Sora Variable, sans-serif" }}>{marca ?? "Sem marca"}</b>;
}
function Midia({ f, altura = 320 }: { f: FichaDoItem; altura?: number }) {
  const [ver, setVer] = useState<"foto" | "3d">("foto");
  // photo_url do Care é caminho no armazenamento (products/…): a mesma conversão do Care e do Pátio
  const foto = useCarePhotoUrl(f.foto);
  return (
    <div>
      <div className="un-secs" style={{ justifyContent: "center", marginBottom: 6 }}>
        <button type="button" className={ver === "foto" ? "on" : ""} onClick={() => setVer("foto")}>
          Foto
        </button>
        <button type="button" className={ver === "3d" ? "on" : ""} onClick={() => setVer("3d")}>
          3D
        </button>
      </div>
      <div style={{ height: altura, background: "#fff", borderRadius: 12, overflow: "hidden", position: "relative" }}>
        {ver === "foto" ? (
          foto ? (
            <img src={foto} alt={f.nome} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          ) : (
            <div style={{ height: "100%", display: "grid", placeItems: "center", background: "#f2efe9" }}>
              <b>{f.foto ? "Carregando a foto…" : "Sem foto"}</b>
            </div>
          )
        ) : f.modelo3d ? (
          <Suspense fallback={<p className="un-nota" style={{ textAlign: "center", paddingTop: 40 }}>Carregando o 3D…</p>}>
            <Modelo3DViewer url={f.modelo3d} aoMedir={() => undefined} />
          </Suspense>
        ) : (
          <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, background: "#f2efe9", textAlign: "center", padding: 16 }}>
            <b>Este item ainda não tem 3D</b>
          </div>
        )}
      </div>
    </div>
  );
}

type Formato = "ficha" | "cracha";

export function FichaDoCatalogo({ f, categorias, editar }: { f: FichaDoItem; categorias: Categoria[]; editar: () => void }) {
  const [fmt, setFmt] = useState<Formato>("ficha");
  return (
    <div style={{ margin: "6px 0 14px", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <nav className="un-secs" aria-label="Formato da ficha" style={{ margin: 0 }}>
          {(
            [
              ["ficha", "A · Ficha técnica"],
              ["cracha", "B · Crachá"],
            ] as const
          ).map(([k, n]) => (
            <button key={k} type="button" className={fmt === k ? "on" : ""} onClick={() => setFmt(k)}>
              {n}
            </button>
          ))}
        </nav>
        <button type="button" className="un-bt-cl" onClick={editar}>
          Editar item
        </button>
      </div>
      {fmt === "cracha" ? <Cracha f={f} /> : <FichaTecnica f={f} categorias={categorias} />}
    </div>
  );
}

function FichaTecnica({ f, categorias }: { f: FichaDoItem; categorias: Categoria[] }) {
  const { comprimento: c, largura: l, altura: a } = f.medidas;
  const m2 = c != null && l != null ? ((c * l) / 10000).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : null;
  const pq = f.pesquisa;
  const camposPq = pq ? PESQUISA.filter(([k]) => pq.campos[k]) : [];
  const conhecidos = new Set(PESQUISA.map(([k]) => k));
  const outrosPq = pq ? Object.keys(pq.campos).filter((k) => !conhecidos.has(k)) : [];
  const rede = f.naRede.length ? f.naRede.map((r) => `${r.dono} ${r.pecas + r.conjuntos}`).join(" · ") : "nenhuma unidade tem ainda";
  return (
    <article style={{ background: "#fff", borderRadius: "1.25rem 0 .5rem .5rem", overflow: "hidden", width: "100%", boxShadow: "0 1px 0 rgba(15,46,61,.08)" }}>
      <header style={{ background: "var(--marinho, #0f2e3d)", color: "var(--creme, #f4f1ea)", padding: "18px 24px", display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div>
          <SeloM4 escuro tam={20} sub="Ficha técnica" />
          <h3 style={{ font: "700 24px Sora Variable, sans-serif", margin: "12px 0 2px", color: "var(--creme, #f4f1ea)" }}>{f.nome}</h3>
          <div style={{ font: "500 13.5px Manrope Variable, sans-serif", opacity: 0.85 }}>{f.nomeSecundario ?? "—"}</div>
        </div>
        <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          <Logo marca={f.marca} escuro />
          <div style={{ font: "600 13px Manrope Variable, sans-serif", opacity: 0.85, fontVariantNumeric: "tabular-nums" }}>
            Nº {f.numero}
            {f.codigo ? ` · Cód. ${f.codigo}` : ""}
          </div>
        </div>
      </header>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 24, padding: "20px 24px 24px" }}>
        <div>
          <Midia f={f} />
          {m2 && (
            <Bloco t="Ocupa no piso">
              <div style={{ height: 130, background: "#f2efe9", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: (l! / Math.max(c!, l!)) * 100, height: (c! / Math.max(c!, l!)) * 100, background: "#d6e0d2", border: "2px solid #0f2e3d", borderRadius: 3 }} />
              </div>
              <p className="un-nota" style={{ textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{m2} m² ocupados</p>
            </Bloco>
          )}
        </div>
        <div>
          <Bloco t="Identificação">
            <Linha r="Marca" v={f.marca ?? "não informado"} />
            <Linha r="Linha" v={f.linha ?? "não informado"} />
            <Linha r="Código do fabricante" v={f.codigo ?? "não informado"} num />
            <Linha r="Nome na etiqueta" v={f.etiqueta ?? f.nome} />
          </Bloco>
          <Bloco t="Tipo e carga">
            <Linha r="Categoria" v={f.principal ? trilhaDa(f.principal, categorias) : "sem categoria"} />
            {f.outras.length > 0 && <Linha r="Também em" v={f.outras.map((o) => trilhaDa(o, categorias)).join(", ")} />}
            {f.cardioTipo && <Linha r="Tipo de cardio" v={CARDIO[f.cardioTipo] ?? f.cardioTipo} />}
            <Linha r="Carga" v={f.carga ? (CARGA[f.carga] ?? legivel(f.carga)) + (f.selecao ? ` (${f.selecao})` : "") : "não informado"} />
            <Linha r="Estações" v={f.estacoes ?? "não informado"} num />
            <Linha r="Conjugada" v={f.conjugado ? "Sim" : "Não"} />
            {f.eletrico != null && <Linha r="Elétrico" v={f.eletrico ? `Sim${f.voltagem ? ` · ${legivel(f.voltagem)}` : ""}` : "Não"} />}
          </Bloco>
          <Bloco t="Músculos trabalhados">
            <Linha r="Agrupamento" v={f.musculos.length ? f.musculos.join(", ") : "não informado"} />
          </Bloco>
          <Bloco t="Medidas">
            <Linha r="Comprimento × largura × altura" v={c == null && l == null && a == null ? "não informado" : `${fmtCm(c)} × ${fmtCm(l)} × ${fmtCm(a)} cm`} num />
          </Bloco>
          <Bloco t="Manutenção preventiva">
            {f.temGuias ? <Linha r="Lubrificar guias" v="tem guias de bateria" /> : null}
            {f.temEngraxamento ? <Linha r="Engraxamento" v="tem pontos de graxa" /> : null}
            {!f.temGuias && !f.temEngraxamento && <Linha r="Rotina" v="nenhuma prevista" />}
          </Bloco>
          {Object.keys(f.atributos).length > 0 && (
            <Bloco t="Campos da categoria">
              {Object.entries(f.atributos).map(([k, v]) => (
                <Linha key={k} r={legivel(k)} v={v == null ? "não informado" : String(v)} />
              ))}
            </Bloco>
          )}
          {f.variacoes.length > 0 && (
            <Bloco t="Variações">
              <Linha r="Opções" v={f.variacoes.join(", ")} />
            </Bloco>
          )}
        </div>
      </div>
      {pq ? (
        <div style={{ padding: "0 24px 20px" }}>
          <Bloco t={`Ficha pesquisada${pq.pesquisadoEm ? ` · ${pq.pesquisadoEm.split("-").reverse().join("/")}` : ""}${pq.conferencia ? ` · conferência: ${legivel(pq.conferencia)}` : ""}`}>
            {pq.familia && <Linha r="Família de movimento" v={legivel(pq.familia)} />}
            {camposPq.map(([k, rot]) => (
              <Linha key={k} r={rot} v={valorDe(pq.campos[k].valor)} extra={pq.campos[k].status ? (STATUS[pq.campos[k].status!] ?? pq.campos[k].status) : null} />
            ))}
            {outrosPq.map((k) => (
              <Linha key={k} r={legivel(k)} v={valorDe(pq.campos[k].valor)} />
            ))}
            {pq.observacoes && <Linha r="Observações" v={pq.observacoes} />}
          </Bloco>
          {pq.documentos.length > 0 && (
            <Bloco t="Documentos do fabricante">
              {pq.documentos.map((d) => (
                <div key={d} style={{ padding: "4px 0", font: "600 13px Manrope Variable, sans-serif", overflowWrap: "anywhere" }}>
                  <a href={d} target="_blank" rel="noreferrer">
                    {d.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              ))}
            </Bloco>
          )}
        </div>
      ) : (
        <p className="un-nota" style={{ padding: "0 24px 16px" }}>Este item ainda não tem ficha pesquisada (carga máxima, peso, garantia, ajustes, documentos).</p>
      )}
      <footer style={{ background: "#f2efe9", padding: "12px 24px", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", font: "600 12.5px Manrope Variable, sans-serif" }}>
        <span>
          Na rede: {rede}
          {f.site && (
            <>
              {" · "}
              <a href={f.site} target="_blank" rel="noreferrer">
                página do fabricante
              </a>
            </>
          )}
        </span>
        <SeloM4 tam={16} texto="M4 Gestão Fitness" />
      </footer>
    </article>
  );
}

/** Crachá (opção B, 10/12) — sem QR: QR é só da peça física. No lugar, o número interno do catálogo. */
function Cracha({ f }: { f: FichaDoItem }) {
  const { comprimento: c, largura: l, altura: a } = f.medidas;
  return (
    <article style={{ width: 340, margin: "0 auto", background: "#fff", borderRadius: 18, overflow: "hidden", boxShadow: "0 10px 30px rgba(15,46,61,.18)" }}>
      <div style={{ background: "var(--marinho, #0f2e3d)", padding: "22px 20px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <span aria-hidden="true" style={{ width: 54, height: 9, borderRadius: 9, background: "var(--fundo, #e5e1da)" }} />
        <SeloM4 escuro tam={26} sub="Ficha do equipamento" />
      </div>
      <div style={{ display: "flex", justifyContent: "center", paddingTop: 16 }}>
        <Logo marca={f.marca} espaco={ESP_GRANDE} />
      </div>
      <div style={{ padding: "10px 16px 0" }}>
        <Midia f={f} altura={230} />
      </div>
      <div style={{ padding: "6px 22px 18px", textAlign: "center" }}>
        <h3 style={{ font: "700 21px Sora Variable, sans-serif", margin: 0, lineHeight: 1.15 }}>{f.nome}</h3>
        <div style={{ font: "600 12.5px Manrope Variable, sans-serif", color: "var(--muted-foreground)", marginTop: 3 }}>
          {[f.linha, f.codigo ? `Cód. ${f.codigo}` : null].filter(Boolean).join(" · ") || "—"}
        </div>
        {f.musculos.length > 0 && (
          <div style={{ display: "flex", gap: 5, justifyContent: "center", flexWrap: "wrap", marginTop: 10 }}>
            {f.musculos.map((g) => (
              <span key={g} className="un-imv-uso">
                {g}
              </span>
            ))}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14, textAlign: "left" }}>
          <div style={{ background: "#f2efe9", borderRadius: 10, padding: "8px 10px" }}>
            <div className="un-nota" style={{ margin: 0, fontSize: 11 }}>
              {f.cardioTipo ? "Tipo" : "Carga"}
            </div>
            <b style={{ fontSize: 13 }}>{f.cardioTipo ? (CARDIO[f.cardioTipo] ?? f.cardioTipo) : f.carga ? (CARGA[f.carga] ?? legivel(f.carga)) : "não informado"}</b>
          </div>
          <div style={{ background: "#f2efe9", borderRadius: 10, padding: "8px 10px" }}>
            <div className="un-nota" style={{ margin: 0, fontSize: 11 }}>
              Medidas
            </div>
            <b style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{c == null && l == null && a == null ? "não informado" : `${fmtCm(c)} × ${fmtCm(l)} × ${fmtCm(a)} cm`}</b>
          </div>
        </div>
      </div>
      <div style={{ borderTop: "2px dashed #d9d4ca", padding: "14px 22px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <div className="un-nota" style={{ margin: 0, fontSize: 11 }}>
            Nº no Catálogo M4
          </div>
          <b style={{ font: "700 26px Sora Variable, sans-serif", fontVariantNumeric: "tabular-nums" }}>{f.numero}</b>
        </div>
        <div style={{ font: "600 12px Manrope Variable, sans-serif", color: "var(--muted-foreground)", textAlign: "right", maxWidth: 150 }}>
          {f.naRede.length ? `Em ${f.naRede.length} ${f.naRede.length === 1 ? "lugar" : "lugares"} da rede` : "Ainda em nenhuma unidade"}
        </div>
      </div>
      <div style={{ background: "var(--marinho, #0f2e3d)", padding: "10px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <SeloM4 escuro tam={15} texto="M4 Gestão Fitness" />
        <span style={{ width: 54, height: 30, display: "inline-flex" }}>
          <PontosM4 cor="#90D67C" className="w-full h-full" />
        </span>
      </div>
    </article>
  );
}
