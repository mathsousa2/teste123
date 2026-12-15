import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { lerCatalogo, lerItemDoCatalogo, salvarItemDoCatalogo, salvarMarcaDoCatalogo, type CatalogoLido, type MarcaDoCatalogo } from "@/lib/m4/inventario.functions";
import { controleDa, trilhaDa, type Categoria } from "@/lib/m4/inventario";
import { FichaDoCatalogo } from "./FichaDoCatalogo";
import "./unidades.css";

/**
 * Configurações › M4 Gestão Fitness › Catálogo (Gustavo 10–11/12/2026): o catálogo ÚNICO de tudo que uma unidade
 * pode ter — equipamentos, predial, móveis, utensílios — e o cadastro único de marcas (fabricante, fornecedor,
 * franqueadora, agregador, sistema, banco). Ficha no formato «crachá», SEM QR: QR é da peça física, no inventário.
 * Tela mínima: a aparência se ajeita depois (ele, 11/12).
 */

const BT = (ativo: boolean) => (ativo ? "un-bt" : "un-bt-cl");
const CHAVE = ["m4", "catalogo"] as const;

function useAcao<T>(fn: (a: { data: T }) => Promise<unknown>, ok: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: T) => fn({ data: d }),
    onSuccess: () => {
      toast.success(ok);
      void qc.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });
}

/** Só as categorias finais (que dizem peça ou quantidade), com a trilha inteira no nome. */
const finais = (cats: Categoria[]) =>
  cats
    .filter((c) => controleDa(c.slug, cats) && !cats.some((x) => x.pai === c.slug))
    .map((c) => ({ slug: c.slug, nome: trilhaDa(c.slug, cats) }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

export function CatalogoM4() {
  const [aba, setAba] = useState<"itens" | "marcas">("itens");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState({ busca: "", categoria: null as string | null, marcaId: null as string | null, pagina: 0 });
  const [aberto, setAberto] = useState<number | "novo" | null>(null);
  const fn = useServerFn(lerCatalogo);
  const q = useQuery({ queryKey: [...CHAVE, filtro] as const, queryFn: () => fn({ data: filtro }), placeholderData: (v) => v });
  const d = q.data;
  return (
    <div className="un">
      <nav className="un-secs" aria-label="Catálogo">
        <button type="button" aria-current={aba === "itens"} className={aba === "itens" ? "on" : ""} onClick={() => setAba("itens")}>
          Itens
        </button>
        <button type="button" aria-current={aba === "marcas"} className={aba === "marcas" ? "on" : ""} onClick={() => setAba("marcas")}>
          Marcas
        </button>
      </nav>
      {q.error && <p className="un-nota">{(q.error as Error).message}</p>}
      {!d && !q.error && <p className="un-nota">Lendo o catálogo…</p>}
      {d && aba === "marcas" && <Marcas d={d} />}
      {d && aba === "itens" && (
        <>
          <section className="m4c-caixa">
            <form
              style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}
              onSubmit={(e) => {
                e.preventDefault();
                setFiltro({ ...filtro, busca: busca.trim(), pagina: 0 });
              }}
            >
              <label className="un-c" style={{ flex: "2 1 220px" }}>
                Buscar
                <input value={busca} placeholder="Nome ou código" onChange={(e) => setBusca(e.target.value)} />
              </label>
              <label className="un-c" style={{ flex: "2 1 220px" }}>
                Categoria
                <select value={filtro.categoria ?? ""} onChange={(e) => setFiltro({ ...filtro, categoria: e.target.value || null, pagina: 0 })}>
                  <option value="">Todas</option>
                  {d.categorias
                    .slice()
                    .sort((a, b) => trilhaDa(a.slug, d.categorias).localeCompare(trilhaDa(b.slug, d.categorias)))
                    .map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {trilhaDa(c.slug, d.categorias)}
                      </option>
                    ))}
                </select>
              </label>
              <label className="un-c" style={{ flex: "1 1 160px" }}>
                Marca
                <select value={filtro.marcaId ?? ""} onChange={(e) => setFiltro({ ...filtro, marcaId: e.target.value || null, pagina: 0 })}>
                  <option value="">Todas</option>
                  {d.marcas.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="un-bt-cl">
                Buscar
              </button>
              <button type="button" className="un-bt" onClick={() => setAberto("novo")}>
                Novo item
              </button>
            </form>
            <p className="un-nota" style={{ marginBottom: 0, fontVariantNumeric: "tabular-nums" }}>
              {d.total.toLocaleString("pt-BR")} itens{q.isFetching ? " · atualizando…" : ""}
            </p>
          </section>
          {aberto === "novo" && <EditarItem d={d} numero={null} aoSair={() => setAberto(null)} />}
          <section className="m4c-caixa">
            {d.itens.map((i) => (
              <div key={i.id}>
                <button type="button" className="un-ln" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }} onClick={() => setAberto(aberto === i.numero ? null : i.numero)}>
                  <span className="un-num" style={{ fontVariantNumeric: "tabular-nums", minWidth: 48 }}>
                    {i.numero}
                  </span>
                  <span className="un-tx">
                    <b style={{ fontWeight: 600 }}>{i.nome}</b>
                    <small>{[i.marca, i.codigo, i.principal ? trilhaDa(i.principal, d.categorias) : "sem categoria", i.tem3d ? "3D" : null].filter(Boolean).join(" · ")}</small>
                  </span>
                </button>
                {aberto === i.numero && <Cracha d={d} numero={i.numero} />}
              </div>
            ))}
            {!d.itens.length && <p className="un-nota">Nenhum item com esses filtros.</p>}
            <div className="un-acoes">
              <button type="button" className="un-bt-cl" disabled={filtro.pagina === 0} onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina - 1 })}>
                Anteriores
              </button>
              <span className="un-nota" style={{ fontVariantNumeric: "tabular-nums" }}>
                página {filtro.pagina + 1} de {Math.max(1, Math.ceil(d.total / d.porPagina))}
              </span>
              <button type="button" className="un-bt-cl" disabled={(filtro.pagina + 1) * d.porPagina >= d.total} onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina + 1 })}>
                Próximos
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** Ficha do item: A · Ficha técnica e B · Crachá (sem QR), em FichaDoCatalogo. */
function Cracha({ d, numero }: { d: CatalogoLido; numero: number }) {
  const fn = useServerFn(lerItemDoCatalogo);
  const q = useQuery({ queryKey: [...CHAVE, "item", numero] as const, queryFn: () => fn({ data: { numero } }) });
  const [editar, setEditar] = useState(false);
  if (q.isLoading) return <p className="un-nota">Abrindo…</p>;
  if (q.error) return <p className="un-nota">{(q.error as Error).message}</p>;
  const f = q.data!;
  if (editar) return <EditarItem d={d} numero={numero} ficha={f} aoSair={() => setEditar(false)} />;
  return <FichaDoCatalogo f={f} categorias={d.categorias} editar={() => setEditar(true)} />;
}

function EditarItem({
  d,
  numero,
  ficha,
  aoSair,
}: {
  d: CatalogoLido;
  numero: number | null;
  ficha?: Awaited<ReturnType<typeof lerItemDoCatalogo>>;
  aoSair: () => void;
}) {
  const salvar = useAcao(useServerFn(salvarItemDoCatalogo), numero ? "Item salvo." : "Item criado.");
  const cats = finais(d.categorias);
  const [f, setF0] = useState({
    nome: ficha?.nome ?? "",
    marcaId: ficha?.marcaId ?? "",
    codigo: ficha?.codigo ?? "",
    principal: ficha?.principal ?? "",
    outras: ficha?.outras ?? [],
    variacoes: (ficha?.variacoes ?? []).join(", "),
  });
  const setF = (x: Partial<typeof f>) => setF0({ ...f, ...x });
  return (
    <section className="m4c-caixa" style={{ background: "var(--fundo, #E5E1DA)" }}>
      <h2 style={{ marginBottom: 4 }}>{numero ? `Editar item nº ${numero}` : "Novo item do catálogo"}</h2>
      <div className="un-f">
        <label className="un-c un-c--largo">
          Nome (em português)
          <input value={f.nome} onChange={(e) => setF({ nome: e.target.value })} />
        </label>
        <label className="un-c">
          Marca
          <select value={f.marcaId} onChange={(e) => setF({ marcaId: e.target.value })}>
            <option value="">Sem marca</option>
            {d.marcas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c">
          Código do fabricante
          <input value={f.codigo} onChange={(e) => setF({ codigo: e.target.value })} />
        </label>
        <label className="un-c un-c--largo">
          Categoria principal (dá o endereço e o QR da peça)
          <select value={f.principal} onChange={(e) => setF({ principal: e.target.value })}>
            <option value="">Escolha…</option>
            {cats.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c un-c--largo">
          Também aparece em (opcional, até 5)
          <select
            multiple
            size={5}
            value={f.outras}
            onChange={(e) => setF({ outras: [...e.target.selectedOptions].map((o) => o.value).slice(0, 5) })}
          >
            {cats
              .filter((c) => c.slug !== f.principal)
              .map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nome}
                </option>
              ))}
          </select>
        </label>
        <label className="un-c un-c--largo">
          Variações, separadas por vírgula (ex.: pesos do halter: 1 kg, 2 kg, 3 kg)
          <input value={f.variacoes} onChange={(e) => setF({ variacoes: e.target.value })} />
        </label>
      </div>
      <div className="un-acoes">
        <button type="button" className="un-bt-cl" onClick={aoSair}>
          Cancelar
        </button>
        <button
          type="button"
          className="un-bt"
          disabled={salvar.isPending || !f.nome.trim() || !f.principal}
          onClick={() =>
            salvar.mutate(
              {
                id: ficha?.id ?? null,
                nome: f.nome,
                marcaId: f.marcaId || null,
                codigo: f.codigo || null,
                principal: f.principal,
                outras: f.outras,
                variacoes: f.variacoes
                  .split(",")
                  .map((v) => v.trim())
                  .filter(Boolean),
                atributos: ficha?.atributos ?? {},
              },
              { onSuccess: aoSair },
            )
          }
        >
          {numero ? "Salvar item" : "Criar item"}
        </button>
      </div>
    </section>
  );
}

function Marcas({ d }: { d: CatalogoLido }) {
  const [cat, setCat] = useState<string | null>(null);
  const [aberta, setAberta] = useState<string | "nova" | null>(null);
  const lista = d.marcas.filter((m) => !cat || m.categorias.includes(cat));
  const nomeCat = (s: string) => d.marcaCategorias.find((c) => c.slug === s)?.nome ?? s;
  return (
    <>
      <section className="m4c-caixa">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button type="button" className={BT(cat === null)} onClick={() => setCat(null)}>
            Todas
          </button>
          {d.marcaCategorias.map((c) => (
            <button key={c.slug} type="button" className={BT(cat === c.slug)} onClick={() => setCat(c.slug)}>
              {c.nome}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button type="button" className="un-bt" onClick={() => setAberta("nova")}>
            Nova marca
          </button>
        </div>
        <p className="un-nota" style={{ marginBottom: 0 }}>Uma marca pode ter várias categorias (ex.: fabricante e fornecedor).</p>
      </section>
      {aberta === "nova" && <EditarMarca d={d} m={null} aoSair={() => setAberta(null)} />}
      <section className="m4c-caixa">
        {lista.map((m) => (
          <div key={m.id}>
            <button type="button" className="un-ln" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }} onClick={() => setAberta(aberta === m.id ? null : m.id)}>
              <span className="un-tx">
                <b style={{ fontWeight: 600 }}>{m.nome}</b>
                <small>{m.categorias.map(nomeCat).join(" · ")}</small>
              </span>
            </button>
            {aberta === m.id && <EditarMarca d={d} m={m} aoSair={() => setAberta(null)} />}
          </div>
        ))}
        {!lista.length && <p className="un-nota">Nenhuma marca nesta categoria.</p>}
      </section>
    </>
  );
}

function EditarMarca({ d, m, aoSair }: { d: CatalogoLido; m: MarcaDoCatalogo | null; aoSair: () => void }) {
  const salvar = useAcao(useServerFn(salvarMarcaDoCatalogo), m ? "Marca salva." : "Marca criada.");
  const [f, setF0] = useState({ nome: m?.nome ?? "", categorias: m?.categorias ?? [], site: m?.site ?? "" });
  const setF = (x: Partial<typeof f>) => setF0({ ...f, ...x });
  return (
    <div className="m4c-caixa" style={{ margin: "6px 0 12px", background: "var(--fundo, #E5E1DA)" }}>
      <div className="un-f">
        <label className="un-c">
          Nome
          <input value={f.nome} onChange={(e) => setF({ nome: e.target.value })} />
        </label>
        <label className="un-c">
          Site
          <input value={f.site} onChange={(e) => setF({ site: e.target.value })} />
        </label>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "8px 0" }}>
        {d.marcaCategorias.map((c) => (
          <label key={c.slug} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={f.categorias.includes(c.slug)}
              onChange={(e) => setF({ categorias: e.target.checked ? [...f.categorias, c.slug] : f.categorias.filter((x) => x !== c.slug) })}
            />
            {c.nome}
          </label>
        ))}
      </div>
      <div className="un-acoes">
        <button type="button" className="un-bt-cl" onClick={aoSair}>
          Cancelar
        </button>
        <button
          type="button"
          className="un-bt"
          disabled={salvar.isPending || !f.nome.trim() || !f.categorias.length}
          onClick={() => salvar.mutate({ id: m?.id ?? null, nome: f.nome, categorias: f.categorias, site: f.site || null }, { onSuccess: aoSair })}
        >
          {m ? "Salvar marca" : "Criar marca"}
        </button>
      </div>
    </div>
  );
}
