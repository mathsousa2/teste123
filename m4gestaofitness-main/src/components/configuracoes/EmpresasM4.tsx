/**
 * Configurações › Empresas (0243, Gustavo 12/12/2026: «primeiro vamos fazer aquela centralização de dados como empresa»).
 * Cada empresa uma vez, com várias categorias e os campos de cada uma; a ficha mostra o que nos módulos aponta para ela.
 * Desenho aprovado no mockup /tela-teste-empresas (11/12). Quadro societário fica para a próxima etapa.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lerEmpresas, salvarEmpresa } from "@/lib/m4/empresas.functions";
import { empresaCasa, erroDaEmpresa, NOME_DOCUMENTO, type DocumentoEmpresa, type Empresa, type EmpresasCadastro } from "@/lib/m4/empresas";
import { formatarCnpj } from "@/lib/m4/unidades";
import { MarcasM4 } from "./UnidadesM4";
import { ClientesM4 } from "./ClientesM4";
import { EmpresaM4 } from "./EmpresaM4";
import "./unidades.css";

const CHAVE = ["m4", "empresas"] as const;
const titulo3 = { font: "700 13px 'Sora Variable', sans-serif", margin: "18px 0 4px" } as const;
const linhaCampo = { display: "grid", gridTemplateColumns: "200px minmax(0,1fr)", gap: 12, padding: "8px 0", borderBottom: "1px solid rgba(15,46,61,.12)" } as const;

function Logo({ src, tam = 28 }: { src: string | null; tam?: number }) {
  if (!src) return null;
  return (
    <span style={{ width: tam * 1.6, height: tam, flex: "none", borderRadius: 8, background: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 3, boxSizing: "border-box" }}>
      <img src={src} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
    </span>
  );
}

/** Configurações › Empresas e marcas (Gustavo 13/12/2026): as marcas saíram de Unidades e moram aqui. */
type AbaEmpresas = "m4" | "empresas" | "marcas" | "clientes";

export function EmpresasM4({ abaInicial = "empresas" }: { abaInicial?: AbaEmpresas } = {}) {
  const [aba, setAba] = useState<AbaEmpresas>(abaInicial);
  return (
    <div className="un" style={{ display: "grid", gap: 14 }}>
      <div className="un-abas" role="tablist">
        {(
          [
            ["m4", "M4"],
            ["empresas", "Empresas"],
            ["marcas", "Marcas"],
            ["clientes", "Clientes"],
          ] as const
        ).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>
            {n}
          </button>
        ))}
      </div>
      {aba === "m4" ? <EmpresaM4 /> : aba === "empresas" ? <ListaEmpresas /> : aba === "marcas" ? <MarcasM4 /> : <ClientesM4 />}
    </div>
  );
}

function ListaEmpresas() {
  const q = useQuery({ queryKey: CHAVE, queryFn: () => lerEmpresas() });
  const [filtro, setFiltro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Empresa | "nova" | null>(null);

  if (q.isLoading) return <p className="un-nota">Carregando as empresas…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler as empresas: {(q.error as Error)?.message ?? "sem resposta"}.</p>;
  const { categorias, empresas } = q.data;
  const nomeCat = (s: string) => categorias.find((c) => c.slug === s)?.nome ?? s;
  const lista = empresas.filter((e) => (!filtro || e.categorias.some((c) => c.slug === filtro)) && empresaCasa(e, busca));
  const e = empresas.find((x) => x.id === aberta) ?? lista[0] ?? null;

  return (
    <div className="un" style={{ display: "grid", gap: 14 }}>
      <nav className="un-secs" aria-label="Categoria">
        <button type="button" className={!filtro ? "on" : ""} onClick={() => setFiltro(null)}>
          Todas · {empresas.length}
        </button>
        {categorias.map((c) => {
          const n = empresas.filter((x) => x.categorias.some((k) => k.slug === c.slug)).length;
          return n ? (
            <button key={c.slug} type="button" className={filtro === c.slug ? "on" : ""} onClick={() => setFiltro(c.slug)}>
              {c.nome} · {n}
            </button>
          ) : null;
        })}
      </nav>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 360px) minmax(0, 1fr)", gap: 14, alignItems: "start" }}>
        <section className="m4c-caixa" style={{ padding: 10, maxHeight: "75vh", overflowY: "auto" }}>
          <label className="un-c" style={{ marginBottom: 6 }}>
            <input placeholder="Buscar por nome, razão social ou CNPJ" aria-label="Buscar empresa" value={busca} onChange={(ev) => setBusca(ev.target.value)} />
          </label>
          {lista.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => {
                setAberta(x.id);
                setEditando(null);
              }}
              style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", display: "block", width: "100%", padding: "10px 12px", borderRadius: 10, background: e?.id === x.id ? "#DBD6CC" : undefined }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Logo src={x.logo} tam={24} />
                <span>
                  <b style={{ font: "700 14.5px 'Manrope Variable', sans-serif" }}>{x.nome}</b>
                  <div style={{ font: "600 12px 'Manrope Variable', sans-serif", color: "var(--muted-foreground)", marginTop: 2 }}>
                    {x.categorias.map((c) => nomeCat(c.slug)).join(" · ") || "sem categoria"}
                  </div>
                </span>
              </span>
            </button>
          ))}
          {!lista.length && <p className="un-nota" style={{ padding: "8px 12px" }}>Nenhuma empresa com esse filtro.</p>}
          <div className="un-acoes" style={{ justifyContent: "flex-start", padding: "8px 12px 4px" }}>
            <button type="button" className="un-bt-cl" onClick={() => setEditando("nova")}>
              Nova empresa
            </button>
          </div>
        </section>

        {editando ? (
          <EditarEmpresa
            key={editando === "nova" ? "nova" : editando.id}
            dados={q.data}
            empresa={editando === "nova" ? null : editando}
            fechar={(id) => {
              setEditando(null);
              if (id) setAberta(id);
            }}
          />
        ) : (
          e && <Ficha e={e} dados={q.data} editar={() => setEditando(e)} />
        )}
      </div>
    </div>
  );
}

function Ficha({ e, dados, editar }: { e: Empresa; dados: EmpresasCadastro; editar: () => void }) {
  const doc = e.documento === "cnpj" ? `CNPJ ${formatarCnpj(e.cnpj)}` : NOME_DOCUMENTO[e.documento];
  return (
    <section className="m4c-caixa">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Logo src={e.logo} tam={36} />
        <h2 style={{ margin: 0, flex: 1 }}>{e.nome}</h2>
        <button type="button" className="un-bt-cl" onClick={editar}>
          Editar
        </button>
      </div>
      <p className="un-nota" style={{ marginTop: 4 }}>
        {[e.razaoSocial, doc, e.site].filter(Boolean).join(" · ")}
      </p>

      <h3 style={titulo3}>Categorias</h3>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {e.categorias.length ? (
          e.categorias.map((c) => (
            <span key={c.slug} style={{ padding: "3px 10px", borderRadius: 99, font: "700 12px 'Manrope Variable', sans-serif", background: "#D6E0D2", color: "var(--marinho)" }}>
              {dados.categorias.find((k) => k.slug === c.slug)?.nome ?? c.slug}
            </span>
          ))
        ) : (
          <span className="un-nota">Nenhuma categoria ainda.</span>
        )}
      </div>

      {e.categorias.map((c) => {
        const cat = dados.categorias.find((k) => k.slug === c.slug);
        if (!cat?.campos.length) return null;
        return (
          <div key={c.slug}>
            <h3 style={titulo3}>{cat.nome}</h3>
            {cat.campos.map((campo) => (
              <div key={campo.k} style={linhaCampo}>
                <span style={{ font: "600 12.5px 'Manrope Variable', sans-serif", color: "var(--muted-foreground)" }}>{campo.rotulo}</span>
                <span style={{ font: "600 14px 'Manrope Variable', sans-serif", color: c.valores[campo.k] ? undefined : "#5d7478" }}>{c.valores[campo.k] || "não informado"}</span>
              </div>
            ))}
          </div>
        );
      })}

      <h3 style={titulo3}>Ligado a esta empresa</h3>
      {e.ligacoes.length ? (
        e.ligacoes.map((l) => (
          <div key={l} className="un-ln">
            <span className="un-tx">
              <b>{l}</b>
            </span>
          </div>
        ))
      ) : (
        <p className="un-nota" style={{ marginTop: 0 }}>Nada nos módulos aponta para esta empresa ainda.</p>
      )}
    </section>
  );
}

function EditarEmpresa({ dados, empresa, fechar }: { dados: EmpresasCadastro; empresa: Empresa | null; fechar: (id?: string) => void }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState(empresa?.nome ?? "");
  const [razao, setRazao] = useState(empresa?.razaoSocial ?? "");
  const [documento, setDocumento] = useState<DocumentoEmpresa>(empresa?.documento ?? "cnpj");
  const [cnpj, setCnpj] = useState(formatarCnpj(empresa?.cnpj ?? null));
  const [site, setSite] = useState(empresa?.site ?? "");
  const [cats, setCats] = useState<Record<string, Record<string, string>>>(() => Object.fromEntries((empresa?.categorias ?? []).map((c) => [c.slug, { ...c.valores }])));
  const erro = useMemo(() => erroDaEmpresa({ nome, documento, cnpj: documento === "cnpj" ? cnpj : null }), [nome, documento, cnpj]);
  const m = useMutation({
    mutationFn: () =>
      salvarEmpresa({
        data: {
          id: empresa?.id ?? null,
          nome,
          razaoSocial: razao,
          documento,
          cnpj: documento === "cnpj" ? cnpj : null,
          site,
          categorias: Object.entries(cats).map(([slug, valores]) => ({ slug, valores })),
        },
      }),
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: CHAVE });
      fechar(r.id);
    },
  });
  const campo = (rot: string, el: ReactNode, largo = false) => (
    <label key={rot} className={largo ? "un-c un-c--largo" : "un-c"}>
      {rot}
      {el}
    </label>
  );

  return (
    <section className="m4c-caixa">
      <h2 style={{ marginTop: 0 }}>{empresa ? `Editar ${empresa.nome}` : "Nova empresa"}</h2>
      <div className="un-f">
      {campo("Nome de uso", <input value={nome} onChange={(ev) => setNome(ev.target.value)} />)}
      {campo("Razão social", <input value={razao} onChange={(ev) => setRazao(ev.target.value)} />)}
      {campo(
        "Documento",
        <select value={documento} onChange={(ev) => setDocumento(ev.target.value as DocumentoEmpresa)}>
          {(Object.keys(NOME_DOCUMENTO) as DocumentoEmpresa[]).map((k) => (
            <option key={k} value={k}>
              {NOME_DOCUMENTO[k]}
            </option>
          ))}
        </select>,
      )}
      {documento === "cnpj" && campo("CNPJ", <input inputMode="numeric" value={cnpj} onChange={(ev) => setCnpj(ev.target.value)} />)}
      {campo("Site", <input value={site} onChange={(ev) => setSite(ev.target.value)} />)}
      </div>

      <h3 style={titulo3}>Categorias</h3>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {dados.categorias.map((c) => {
          const on = c.slug in cats;
          return (
            <button
              key={c.slug}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setCats((v) => {
                  const n = { ...v };
                  if (on) delete n[c.slug];
                  else n[c.slug] = {};
                  return n;
                })
              }
              style={{ all: "unset", cursor: "pointer", padding: "3px 10px", borderRadius: 99, font: "700 12px 'Manrope Variable', sans-serif", background: on ? "#D6E0D2" : "transparent", border: on ? "1px solid transparent" : "1px dashed #6A7F84", color: on ? "var(--marinho)" : "#5d7478" }}
            >
              {c.nome}
              {on ? " ✓" : ""}
            </button>
          );
        })}
      </div>

      {dados.categorias
        .filter((c) => c.slug in cats && c.campos.length)
        .map((c) => (
          <div key={c.slug}>
            <h3 style={titulo3}>{c.nome}</h3>
            <div className="un-f">
              {c.campos.map((k) =>
                campo(k.rotulo, <input value={cats[c.slug]?.[k.k] ?? ""} onChange={(ev) => setCats((v) => ({ ...v, [c.slug]: { ...v[c.slug], [k.k]: ev.target.value } }))} />),
              )}
            </div>
          </div>
        ))}

      {(erro || m.error) && <p className="un-nota" style={{ color: "var(--marinho)", fontWeight: 700 }}>{erro ?? (m.error as Error).message}</p>}
      <div className="un-acoes" style={{ justifyContent: "flex-start", gap: 8, marginTop: 12 }}>
        <button type="button" className="un-bt" disabled={!!erro || m.isPending} onClick={() => m.mutate()}>
          {m.isPending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="un-bt-cl" onClick={() => fechar()}>
          Cancelar
        </button>
      </div>
    </section>
  );
}
