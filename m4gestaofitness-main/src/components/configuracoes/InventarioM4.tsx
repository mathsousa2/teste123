import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { contarConjunto, lerCatalogo, lerInventario, salvarConjunto, salvarPeca, tirarConjunto, type ConjuntoDoInventario, type InventarioDoDono, type ItemDoCatalogo, type PecaDoInventario } from "@/lib/m4/inventario.functions";
import {
  GRUPOS,
  MEDIDAS,
  SITUACOES,
  camposDa,
  controleDa,
  enderecoDaPeca,
  qrDaPeca,
  grupoDa,
  totalDe,
  trilhaDa,
  valorDoCampo,
  type Grupo,
  type Medida,
  type Quantidades,
} from "@/lib/m4/inventario";

/**
 * Inventário (Gustavo 10–11/12/2026): o que a unidade — ou a empresa M4, que não é unidade — tem. Equipamentos,
 * Predial, Móveis e Utensílios são 4 grupos separados. Peça = número + QR; o resto é conjunto contado por
 * quantidade, e a quantidade só muda por CONTAGEM (o histórico fica; contagem que não bate vira apontamento).
 * Todo item aponta para o Catálogo M4. Tela mínima: a aparência se ajeita depois (ele, 11/12).
 */

type Dados = InventarioDoDono;
const fmtR = (n: number | null) => (n == null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const fmtD = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const BT = (ativo: boolean) => (ativo ? "un-bt" : "un-bt-cl");

export function InventarioM4({ empresaId, unidadeId }: { empresaId: string; unidadeId: string | null }) {
  const fn = useServerFn(lerInventario);
  const q = useQuery({ queryKey: ["m4", "inventario", empresaId, unidadeId] as const, queryFn: () => fn({ data: { empresaId, unidadeId } }) });
  if (q.isLoading) return <section className="m4c-caixa"><p className="un-nota">Carregando o inventário…</p></section>;
  if (q.error) return <section className="m4c-caixa"><p className="un-nota">{(q.error as Error).message}</p></section>;
  return <Inventario d={q.data!} empresaId={empresaId} unidadeId={unidadeId} />;
}

function useAcao<T>(fn: (a: { data: T }) => Promise<unknown>, ok: string | ((r: unknown) => string), chave: readonly unknown[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: T) => fn({ data: d }),
    onSuccess: (r) => {
      toast.success(typeof ok === "function" ? ok(r) : ok);
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });
}

function Inventario({ d, empresaId, unidadeId }: { d: Dados; empresaId: string; unidadeId: string | null }) {
  const [grupo, setGrupo] = useState<Grupo>("equipamentos");
  const [vista, setVista] = useState<"tipo" | "area">("tipo");
  const [abrir, setAbrir] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const cats = d.categorias;
  const doGrupo = <T extends { item: ItemDoCatalogo }>(xs: T[]) => xs.filter((x) => grupoDa(x.item.principal, cats) === grupo);
  const pecas = doGrupo(d.pecas);
  const conjuntos = doGrupo(d.conjuntos);
  const contaGrupo = (g: Grupo) => ({
    pecas: d.pecas.filter((x) => grupoDa(x.item.principal, cats) === g).length,
    conj: d.conjuntos.filter((x) => grupoDa(x.item.principal, cats) === g).length,
  });
  const semCategoria = d.pecas.filter((x) => !grupoDa(x.item.principal, cats)).length;

  type Linha = { k: string; titulo: string; pecas: PecaDoInventario[]; conjuntos: ConjuntoDoInventario[] };
  const linhas: Linha[] = useMemo(() => {
    const m = new Map<string, Linha>();
    const add = (k: string, titulo: string, p?: PecaDoInventario, c?: ConjuntoDoInventario) => {
      const l = m.get(k) ?? { k, titulo, pecas: [], conjuntos: [] };
      if (p) l.pecas.push(p);
      if (c) l.conjuntos.push(c);
      m.set(k, l);
    };
    const areaNome = (id: string | null) => {
      const a = d.areas.find((x) => x.id === id);
      return a ? `${a.lugar ? a.lugar + " › " : ""}${a.nome}` : "Sem área";
    };
    for (const p of pecas) vista === "tipo" ? add(p.item.principal ?? "", trilhaDa(p.item.principal ?? "", cats) || "Sem categoria", p) : add(p.areaId ?? "", areaNome(p.areaId), p);
    for (const c of conjuntos) vista === "tipo" ? add(c.item.principal ?? "", trilhaDa(c.item.principal ?? "", cats) || "Sem categoria", undefined, c) : add(c.areaId ?? "", areaNome(c.areaId), undefined, c);
    return [...m.values()].sort((a, b) => (a.k === "" ? 1 : b.k === "" ? -1 : a.titulo.localeCompare(b.titulo)));
  }, [pecas, conjuntos, vista, cats, d.areas]);

  return (
    <>
      <section className="m4c-caixa">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
          {GRUPOS.map((g) => {
            const n = contaGrupo(g.slug);
            return (
              <button key={g.slug} type="button" className={BT(grupo === g.slug)} style={{ textAlign: "left", padding: "10px 12px" }} onClick={() => setGrupo(g.slug)}>
                <b style={{ display: "block" }}>{g.nome}</b>
                <small style={{ fontVariantNumeric: "tabular-nums" }}>
                  {n.pecas || n.conj ? `${n.pecas} peças · ${n.conj} conjuntos` : "ainda não contado"}
                </small>
              </button>
            );
          })}
        </div>
        {semCategoria > 0 && <p className="un-nota">{semCategoria} peças estão em itens do catálogo sem categoria: aparecem só quando o item ganhar categoria.</p>}
        <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className={BT(vista === "tipo")} onClick={() => setVista("tipo")}>
            Por tipo
          </button>
          <button type="button" className={BT(vista === "area")} onClick={() => setVista("area")} disabled={!unidadeId}>
            Por área
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="un-bt" onClick={() => setNovo(true)}>
            Acrescentar ao inventário
          </button>
        </div>
      </section>

      {novo && <Acrescentar d={d} empresaId={empresaId} unidadeId={unidadeId} grupo={grupo} aoSair={() => setNovo(false)} />}

      {!linhas.length && !novo && (
        <section className="m4c-caixa">
          <p className="un-nota">Nada em {GRUPOS.find((g) => g.slug === grupo)?.nome} ainda. «Acrescentar ao inventário» escolhe o item do catálogo.</p>
        </section>
      )}

      {linhas.map((l) => (
        <section key={l.k || "sem"} className="m4c-caixa">
          <h2 style={{ marginBottom: 6 }}>
            {l.titulo} <small className="un-nota" style={{ fontVariantNumeric: "tabular-nums" }}>· {l.pecas.length + l.conjuntos.length}</small>
          </h2>
          {l.pecas.map((p) => (
            <div key={p.id}>
              <button type="button" className="un-ln" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }} onClick={() => setAbrir(abrir === p.id ? null : p.id)}>
                <span className="un-num" style={{ fontVariantNumeric: "tabular-nums", minWidth: 40 }}>
                  nº {p.numero ?? "—"}
                </span>
                <span className="un-tx">
                  <b style={{ fontWeight: 600 }}>{p.item.nome}</b>
                  <small>
                    {[p.item.marca, p.item.codigo, SITUACOES[p.situacao as keyof typeof SITUACOES] ?? p.situacao, vista === "tipo" ? (d.areas.find((a) => a.id === p.areaId)?.nome ?? "sem área") : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </button>
              {abrir === p.id && <FichaPeca d={d} p={p} empresaId={empresaId} unidadeId={unidadeId} />}
            </div>
          ))}
          {l.conjuntos.map((c) => (
            <div key={c.id}>
              <button type="button" className="un-ln" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }} onClick={() => setAbrir(abrir === c.id ? null : c.id)}>
                <span className="un-num" style={{ fontVariantNumeric: "tabular-nums", minWidth: 40 }}>
                  {totalDe(c.quantidades)}
                </span>
                <span className="un-tx">
                  <b style={{ fontWeight: 600 }}>{c.item.nome}</b>
                  <small>
                    {[MEDIDAS[c.medida], c.item.marca, c.ultimaContagem ? `contado em ${new Date(c.ultimaContagem.em).toLocaleDateString("pt-BR")}${c.ultimaContagem.bate ? "" : " · não bateu"}` : "nunca contado"].filter(Boolean).join(" · ")}
                  </small>
                </span>
              </button>
              {abrir === c.id && <FichaConjunto d={d} c={c} empresaId={empresaId} unidadeId={unidadeId} />}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

function CamposComuns({
  d,
  f,
  setF,
}: {
  d: Dados;
  f: { areaId: string; fornecedorId: string; compraData: string; compraNota: string; compraValor: string };
  setF: (x: Partial<typeof f>) => void;
}) {
  const fornecedores = d.marcas.filter((m) => m.categorias.includes("fornecedor") || m.categorias.includes("fabricante"));
  return (
    <>
      {d.areas.length > 0 && (
        <label className="un-c">
          Área
          <select value={f.areaId} onChange={(e) => setF({ areaId: e.target.value })}>
            <option value="">Sem área</option>
            {d.areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.lugar ? `${a.lugar} › ` : ""}
                {a.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="un-c">
        Fornecedor (de quem comprou)
        <select value={f.fornecedorId} onChange={(e) => setF({ fornecedorId: e.target.value })}>
          <option value="">Não informado</option>
          {fornecedores.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="un-c">
        Data da compra
        <input type="date" value={f.compraData} onChange={(e) => setF({ compraData: e.target.value })} />
      </label>
      <label className="un-c">
        Nota fiscal
        <input value={f.compraNota} onChange={(e) => setF({ compraNota: e.target.value })} />
      </label>
      <label className="un-c">
        Valor da compra (R$)
        <input inputMode="decimal" value={f.compraValor} onChange={(e) => setF({ compraValor: e.target.value })} />
      </label>
    </>
  );
}

const numOuNulo = (v: string) => {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

function FichaPeca({ d, p, empresaId, unidadeId }: { d: Dados; p: PecaDoInventario; empresaId: string; unidadeId: string | null }) {
  const chave = ["m4", "inventario", empresaId, unidadeId] as const;
  const salvar = useAcao(useServerFn(salvarPeca), "Peça salva.", chave);
  const campos = camposDa(p.item.principal, d.categorias, "peca");
  const [f, setF0] = useState({
    areaId: p.areaId ?? "",
    fornecedorId: p.fornecedorId ?? "",
    compraData: p.compraData ?? "",
    compraNota: p.compraNota ?? "",
    compraValor: p.compraValor == null ? "" : String(p.compraValor).replace(".", ","),
    situacao: p.situacao,
    serie: p.serie ?? "",
    atr: Object.fromEntries(campos.map((c) => [c.chave, p.atributos[c.chave] == null ? "" : c.tipo === "sim_nao" ? (p.atributos[c.chave] ? "sim" : "nao") : String(p.atributos[c.chave])])) as Record<string, string>,
  });
  const setF = (x: Partial<typeof f>) => setF0({ ...f, ...x });
  const qr = qrDaPeca({ rede: d.rede, unidade: d.unidadeSlug, categoria: p.item.principal, numero: p.numero ?? 0 });
  return (
    <div className="m4c-caixa" style={{ margin: "6px 0 12px", background: "var(--fundo, #E5E1DA)" }}>
      <p className="un-nota" style={{ marginTop: 0 }}>
        Item do catálogo nº {p.item.numero} · {trilhaDa(p.item.principal ?? "", d.categorias)}
        <br />
        QR da peça: <code>{qr}</code>
        {!p.noMapa && " · ainda sem posição no mapa do Zelo"}
      </p>
      <div className="un-f">
        <label className="un-c">
          Situação
          <select value={f.situacao} onChange={(e) => setF({ situacao: e.target.value })}>
            {Object.entries(SITUACOES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c">
          Nº de série
          <input value={f.serie} onChange={(e) => setF({ serie: e.target.value })} />
        </label>
        <CamposComuns d={d} f={f} setF={setF} />
        {campos.map((c) => (
          <label key={c.chave} className="un-c">
            {c.rotulo}
            {c.unidade ? ` (${c.unidade})` : ""}
            {c.tipo === "sim_nao" ? (
              <select value={f.atr[c.chave]} onChange={(e) => setF({ atr: { ...f.atr, [c.chave]: e.target.value } })}>
                <option value="">Não informado</option>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </select>
            ) : (
              <input type={c.tipo === "data" ? "date" : "text"} value={f.atr[c.chave]} onChange={(e) => setF({ atr: { ...f.atr, [c.chave]: e.target.value } })} />
            )}
          </label>
        ))}
      </div>
      <div className="un-acoes">
        <button
          type="button"
          className="un-bt"
          disabled={salvar.isPending}
          onClick={() =>
            salvar.mutate({
              empresaId,
              unidadeId,
              id: p.id,
              productId: null,
              areaId: f.areaId || null,
              situacao: f.situacao as never,
              serie: f.serie || null,
              fornecedorId: f.fornecedorId || null,
              compraData: f.compraData || null,
              compraNota: f.compraNota || null,
              compraValor: numOuNulo(f.compraValor),
              atributos: Object.fromEntries(campos.map((c) => [c.chave, valorDoCampo(c, f.atr[c.chave] ?? "")])),
            } as never)
          }
        >
          Salvar peça nº {p.numero}
        </button>
      </div>
      <p className="un-nota">Compra: {fmtD(p.compraData)} · {fmtR(p.compraValor)}</p>
    </div>
  );
}

function FichaConjunto({ d, c, empresaId, unidadeId }: { d: Dados; c: ConjuntoDoInventario; empresaId: string; unidadeId: string | null }) {
  const chave = ["m4", "inventario", empresaId, unidadeId] as const;
  const salvar = useAcao(useServerFn(salvarConjunto), "Salvo.", chave);
  const contar = useAcao(useServerFn(contarConjunto), (r) => ((r as { bate: boolean }).bate ? "Contagem bateu." : "Contagem gravada · não bateu: abriu um apontamento."), chave);
  const tirar = useAcao(useServerFn(tirarConjunto), "Tirado do inventário (o histórico fica).", chave);
  const [f, setF0] = useState({
    areaId: c.areaId ?? "",
    fornecedorId: c.fornecedorId ?? "",
    compraData: c.compraData ?? "",
    compraNota: c.compraNota ?? "",
    compraValor: c.compraValor == null ? "" : String(c.compraValor).replace(".", ","),
    medida: c.medida,
    observacao: c.observacao ?? "",
  });
  const setF = (x: Partial<typeof f>) => setF0({ ...f, ...x });
  const variacoes = [...new Set([...c.item.variacoes, ...Object.keys(c.quantidades)])].filter((v) => v !== "" || !c.item.variacoes.length);
  const [cont, setCont] = useState<Record<string, string>>(() => Object.fromEntries(variacoes.map((v) => [v, String(c.quantidades[v] ?? 0)])));
  return (
    <div className="m4c-caixa" style={{ margin: "6px 0 12px", background: "var(--fundo, #E5E1DA)" }}>
      <p className="un-nota" style={{ marginTop: 0 }}>
        Item do catálogo nº {c.item.numero} · {trilhaDa(c.item.principal ?? "", d.categorias)}
      </p>
      <h3 style={{ margin: "4px 0" }}>Contagem</h3>
      <div className="un-f">
        {variacoes.map((v) => (
          <label key={v} className="un-c">
            {v || "Quantidade"} ({MEDIDAS[c.medida]})
            <input inputMode="numeric" value={cont[v] ?? ""} onChange={(e) => setCont({ ...cont, [v]: e.target.value.replace(/\D/g, "") })} />
          </label>
        ))}
      </div>
      <div className="un-acoes">
        <button
          type="button"
          className="un-bt-cl"
          disabled={contar.isPending}
          onClick={() => contar.mutate({ empresaId, unidadeId, id: c.id, contado: Object.fromEntries(variacoes.map((v) => [v, Number(cont[v] || 0)])) } as never)}
        >
          Registrar contagem
        </button>
      </div>
      <h3 style={{ margin: "12px 0 4px" }}>Ficha do conjunto</h3>
      <div className="un-f">
        <label className="un-c">
          Medida
          <select value={f.medida} onChange={(e) => setF({ medida: e.target.value as Medida })}>
            {Object.entries(MEDIDAS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <CamposComuns d={d} f={f} setF={setF} />
        <label className="un-c un-c--largo">
          Observação
          <input value={f.observacao} onChange={(e) => setF({ observacao: e.target.value })} />
        </label>
      </div>
      <div className="un-acoes">
        <button type="button" className="un-bt-cl" disabled={tirar.isPending} onClick={() => tirar.mutate({ empresaId, unidadeId, id: c.id } as never)}>
          Tirar do inventário
        </button>
        <button
          type="button"
          className="un-bt"
          disabled={salvar.isPending}
          onClick={() =>
            salvar.mutate({
              empresaId,
              unidadeId,
              id: c.id,
              productId: null,
              areaId: f.areaId || null,
              fornecedorId: f.fornecedorId || null,
              medida: f.medida,
              quantidades: c.quantidades,
              compraData: f.compraData || null,
              compraNota: f.compraNota || null,
              compraValor: numOuNulo(f.compraValor),
              observacao: f.observacao || null,
            } as never)
          }
        >
          Salvar
        </button>
      </div>
    </div>
  );
}

/** Escolhe o item no Catálogo M4; o controle da categoria decide se entra como peça (número) ou conjunto. */
function Acrescentar({ d, empresaId, unidadeId, grupo, aoSair }: { d: Dados; empresaId: string; unidadeId: string | null; grupo: Grupo; aoSair: () => void }) {
  const chave = ["m4", "inventario", empresaId, unidadeId] as const;
  const fCat = useServerFn(lerCatalogo);
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const q = useQuery({ queryKey: ["m4", "catalogo", "busca", termo, grupo] as const, queryFn: () => fCat({ data: { busca: termo, categoria: grupo, marcaId: null, pagina: 0 } }), enabled: termo.length >= 2 });
  const [item, setItem] = useState<ItemDoCatalogo | null>(null);
  const peca = useAcao(useServerFn(salvarPeca), (r) => `Peça nº ${(r as { numero: number }).numero} acrescentada.`, chave);
  const conj = useAcao(useServerFn(salvarConjunto), "Conjunto acrescentado.", chave);
  const [f, setF0] = useState({ areaId: "", fornecedorId: "", compraData: "", compraNota: "", compraValor: "", medida: "pecas" as Medida, qtd: "" });
  const setF = (x: Partial<typeof f>) => setF0({ ...f, ...x });
  const [variacoesQ, setVariacoesQ] = useState<Record<string, string>>({});
  const controle = item ? controleDa(item.principal, d.categorias) : null;
  // variações = as do item no catálogo (ex.: os pesos do halter); sem variação, uma quantidade só
  const variacoes = item?.variacoes ?? [];
  const comuns = {
    empresaId,
    unidadeId,
    id: null,
    productId: item?.id ?? null,
    areaId: f.areaId || null,
    fornecedorId: f.fornecedorId || null,
    compraData: f.compraData || null,
    compraNota: f.compraNota || null,
    compraValor: numOuNulo(f.compraValor),
  };
  const quantidades: Quantidades = variacoes.length
    ? Object.fromEntries(variacoes.map((k) => [k, Number(variacoesQ[k] || 0)]))
    : { "": Number(f.qtd || 0) };
  return (
    <section className="m4c-caixa">
      <h2 style={{ marginBottom: 4 }}>Acrescentar ao inventário</h2>
      {!item ? (
        <>
          <form
            style={{ display: "flex", gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              setTermo(busca.trim());
            }}
          >
            <input className="un-c" style={{ flex: 1 }} placeholder="Nome ou código do item no catálogo" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <button type="submit" className="un-bt-cl">
              Buscar
            </button>
            <button type="button" className="un-bt-cl" onClick={aoSair}>
              Cancelar
            </button>
          </form>
          {q.isLoading && <p className="un-nota">Buscando…</p>}
          {q.data && !q.data.itens.length && <p className="un-nota">Nada no catálogo com «{termo}» neste grupo. Se o item não existe, cadastre antes em Configurações › Catálogo.</p>}
          {q.data?.itens.map((i) => (
            <button key={i.id} type="button" className="un-ln" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }} onClick={() => setItem(i)}>
              <span className="un-num" style={{ fontVariantNumeric: "tabular-nums", minWidth: 48 }}>
                {i.numero}
              </span>
              <span className="un-tx">
                <b style={{ fontWeight: 600 }}>{i.nome}</b>
                <small>{[i.marca, i.codigo, trilhaDa(i.principal ?? "", q.data!.categorias), controleDa(i.principal, q.data!.categorias) === "quantidade" ? "por quantidade" : "por peça"].filter(Boolean).join(" · ")}</small>
              </span>
            </button>
          ))}
        </>
      ) : (
        <>
          <p className="un-nota" style={{ marginTop: 0 }}>
            <b>{item.nome}</b> · {item.marca ?? "sem marca"} · {controle === "quantidade" ? "contado por quantidade" : controle === "peca" ? "uma peça, com número e QR" : "item sem categoria final"}
          </p>
          {!controle && <p className="un-nota">Dê uma categoria final a este item no Catálogo antes de acrescentar.</p>}
          <div className="un-f">
            {controle === "quantidade" && (
              <>
                <label className="un-c">
                  Medida
                  <select value={f.medida} onChange={(e) => setF({ medida: e.target.value as Medida })}>
                    {Object.entries(MEDIDAS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                {!variacoes.length && (
                  <label className="un-c">
                    Quantidade
                    <input inputMode="numeric" value={f.qtd} onChange={(e) => setF({ qtd: e.target.value.replace(/\D/g, "") })} />
                  </label>
                )}
                {variacoes.map((k) => (
                  <label key={k} className="un-c">
                    {k}
                    <input inputMode="numeric" value={variacoesQ[k] ?? ""} onChange={(e) => setVariacoesQ({ ...variacoesQ, [k]: e.target.value.replace(/\D/g, "") })} />
                  </label>
                ))}
              </>
            )}
            {controle && <CamposComuns d={d} f={f} setF={setF} />}
          </div>
          <div className="un-acoes">
            <button type="button" className="un-bt-cl" onClick={() => setItem(null)}>
              Trocar item
            </button>
            {controle === "peca" && (
              <button type="button" className="un-bt" disabled={peca.isPending} onClick={() => peca.mutate({ ...comuns, situacao: "ok", serie: null, atributos: {} } as never, { onSuccess: aoSair })}>
                Acrescentar peça
              </button>
            )}
            {controle === "quantidade" && (
              <button type="button" className="un-bt" disabled={conj.isPending} onClick={() => conj.mutate({ ...comuns, medida: f.medida, quantidades, observacao: null } as never, { onSuccess: aoSair })}>
                Acrescentar conjunto
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

