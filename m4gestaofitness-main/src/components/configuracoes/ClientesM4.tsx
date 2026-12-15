/**
 * Configurações › Empresas e marcas › Clientes. O cliente é um titular (pessoa física ou empresa) mais as academias
 * dele (D-38); o apelido do grupo é opcional. «Novo cliente» só para quem administra a plataforma (D-43).
 * Lista: só os clientes que a pessoa administra (D-34).
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { criarCliente, editarCliente, listarClientes } from "@/lib/m4/clientes.functions";
import { erroDoDocumento, type ClienteLinha, type TipoTitular } from "@/lib/m4/clientes";
import { formatarCpf, soDigitos } from "@/lib/m4/cadastro";
import { formatarCnpj } from "@/lib/m4/unidades";
import "./unidades.css";

const CHAVE = ["m4", "clientes"] as const;

export function ClientesM4() {
  const ler = useServerFn(listarClientes);
  const q = useQuery({ queryKey: CHAVE, queryFn: () => ler() });
  if (q.isLoading) return <p className="un-nota">Carregando os clientes…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler os clientes: {(q.error as Error | null)?.message ?? "sem resposta"}.</p>;
  const { clientes, podeCriar } = q.data;
  return (
    <div className="un-col">
      {podeCriar && <NovoCliente />}
      {clientes.map((c) => <ItemCliente key={c.id} c={c} />)}
      {!clientes.length && <p className="un-nota">Você não administra nenhum cliente ainda.</p>}
    </div>
  );
}

function NovoCliente() {
  const qc = useQueryClient();
  const criar = useServerFn(criarCliente);
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<TipoTitular>("pj");
  const [doc, setDoc] = useState("");
  const [nome, setNome] = useState("");
  const [apelido, setApelido] = useState("");
  const [souDiretor, setSouDiretor] = useState(true);
  const digitos = soDigitos(doc);
  const erroDoc = digitos.length ? erroDoDocumento(tipo, digitos) : null;
  const pronto = nome.trim().length >= 2 && digitos.length > 0 && !erroDoc;

  function limpar() {
    setAberto(false);
    setTipo("pj");
    setDoc("");
    setNome("");
    setApelido("");
    setSouDiretor(true);
  }

  const m = useMutation({
    mutationFn: () => criar({ data: { titular: { tipo, documento: digitos, nome: nome.trim() }, apelido: apelido.trim() || null, souDiretor } }),
    onSuccess: () => {
      toast.success(`Cliente ${(apelido.trim() || nome.trim())} criado.`);
      void qc.invalidateQueries({ queryKey: CHAVE });
      // As listas de Unidades e Marcas (e a escolha de cliente da academia nova) e o cadastro de empresas.
      void qc.invalidateQueries({ queryKey: ["m4", "unidades"] });
      void qc.invalidateQueries({ queryKey: ["m4", "empresas"] });
      limpar();
    },
    onError: (e: Error) => toast.error(e.message || "Não consegui criar o cliente"),
  });

  if (!aberto)
    return (
      <button type="button" className="un-bt-cl" onClick={() => setAberto(true)} style={{ justifySelf: "end", display: "inline-flex", alignItems: "center", gap: 6 }}>
        <Plus aria-hidden="true" size={15} /> Novo cliente
      </button>
    );

  const pf = tipo === "pf";
  return (
    <form
      style={{ background: "var(--card, #fff)", border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "end" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (pronto && !m.isPending) m.mutate();
      }}
    >
      <div className="un-abas" role="radiogroup" aria-label="Titular" style={{ gridColumn: "1 / -1" }}>
        {(
          [
            ["pf", "Pessoa física"],
            ["pj", "Empresa"],
          ] as const
        ).map(([k, n]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={tipo === k}
            className={tipo === k ? "on" : ""}
            onClick={() => {
              setTipo(k);
              setDoc("");
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <label className="un-c">
        {pf ? "CPF" : "CNPJ"}
        <input
          value={doc}
          onChange={(e) => setDoc(pf ? formatarCpf(e.target.value) : formatarCnpj(soDigitos(e.target.value).slice(0, 14)))}
          inputMode="numeric"
          placeholder={pf ? "000.000.000-00" : "00.000.000/0000-00"}
          aria-invalid={!!erroDoc}
          autoFocus
        />
        {erroDoc && <small style={{ fontWeight: 500 }}>{erroDoc}</small>}
      </label>
      <label className="un-c">
        {pf ? "Nome" : "Razão social"}
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={pf ? "Nome civil" : "Razão social da empresa"} />
      </label>
      <label className="un-c">
        Apelido (opcional)
        <input value={apelido} onChange={(e) => setApelido(e.target.value)} placeholder="ex.: Meu grupo" />
        <small style={{ fontWeight: 500 }}>só para organizar; não aparece para ninguém</small>
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 8, font: "600 13.5px 'Manrope Variable', sans-serif", gridColumn: "1 / -1" }}>
        <input type="checkbox" checked={souDiretor} onChange={(e) => setSouDiretor(e.target.checked)} />
        Eu sou Diretor deste cliente
      </label>
      <span style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="un-bt" disabled={m.isPending || !pronto}>
          {m.isPending ? "Criando…" : "Criar cliente"}
        </button>
        <button type="button" className="un-bt-cl" onClick={limpar}>
          Cancelar
        </button>
      </span>
    </form>
  );
}

/** Um cliente da lista, com «Editar» (titular e apelido — D-45). */
function ItemCliente({ c }: { c: ClienteLinha }) {
  const [editando, setEditando] = useState(false);
  return (
    <section className="m4c-caixa">
      <div className="un-marca-tp" style={{ margin: 0 }}>
        <span className="un-tx">
          <b>{c.nome}</b>
          <small>
            {c.titular
              ? `${c.titular.tipo === "pf" ? "Pessoa física" : c.titular.tipo === "pj" ? "Empresa" : "Titular"} · ${c.titular.nome}${c.titular.documento ? ` · ${c.titular.tipo === "pf" ? "CPF" : "CNPJ"} ${c.titular.documento}` : ""}`
              : "Titular não cadastrado"}{" "}
            · {c.academias} {c.academias === 1 ? "academia" : "academias"}
          </small>
        </span>
        {!editando && (
          <button type="button" className="un-bt-cl" onClick={() => setEditando(true)} style={{ marginLeft: "auto" }}>
            Editar
          </button>
        )}
      </div>
      {editando && <EditarCliente c={c} fechar={() => setEditando(false)} />}
    </section>
  );
}

function EditarCliente({ c, fechar }: { c: ClienteLinha; fechar: () => void }) {
  const qc = useQueryClient();
  const editar = useServerFn(editarCliente);
  const [tipo, setTipo] = useState<TipoTitular>(c.titular?.tipo ?? "pf");
  const [doc, setDoc] = useState("");
  const [nome, setNome] = useState(c.titular?.nome ?? "");
  const [apelido, setApelido] = useState(c.titular ? c.nome : "");
  const digitos = soDigitos(doc);
  const erroDoc = digitos.length ? erroDoDocumento(tipo, digitos) : null;
  const pronto = nome.trim().length >= 2 && digitos.length > 0 && !erroDoc;
  const pf = tipo === "pf";
  const m = useMutation({
    mutationFn: () => editar({ data: { id: c.id, titular: { tipo, documento: digitos, nome: nome.trim() }, apelido: apelido.trim() || null } }),
    onSuccess: () => {
      toast.success("Cliente salvo.");
      void qc.invalidateQueries({ queryKey: CHAVE });
      void qc.invalidateQueries({ queryKey: ["m4", "unidades"] });
      void qc.invalidateQueries({ queryKey: ["m4", "empresas"] });
      fechar();
    },
    onError: (e: Error) => toast.error(e.message || "Não consegui salvar o cliente"),
  });
  return (
    <form
      style={{ marginTop: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "end" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (pronto && !m.isPending) m.mutate();
      }}
    >
      <div className="un-abas" role="radiogroup" aria-label="Titular" style={{ gridColumn: "1 / -1" }}>
        {(
          [
            ["pf", "Pessoa física"],
            ["pj", "Empresa"],
          ] as const
        ).map(([k, n]) => (
          <button key={k} type="button" role="radio" aria-checked={tipo === k} className={tipo === k ? "on" : ""} onClick={() => { setTipo(k); setDoc(""); }}>
            {n}
          </button>
        ))}
      </div>
      <label className="un-c">
        {pf ? "CPF do titular" : "CNPJ do titular"}
        <input
          value={doc}
          onChange={(e) => setDoc(pf ? formatarCpf(e.target.value) : formatarCnpj(soDigitos(e.target.value).slice(0, 14)))}
          inputMode="numeric"
          placeholder={pf ? "000.000.000-00" : "00.000.000/0000-00"}
          aria-invalid={!!erroDoc}
          autoFocus
        />
        {erroDoc && <small style={{ fontWeight: 500 }}>{erroDoc}</small>}
      </label>
      <label className="un-c">
        {pf ? "Nome" : "Razão social"}
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={pf ? "Nome civil" : "Razão social da empresa"} />
      </label>
      <label className="un-c">
        Apelido (opcional)
        <input value={apelido} onChange={(e) => setApelido(e.target.value)} placeholder="vazio = o nome do titular" />
        <small style={{ fontWeight: 500 }}>só para organizar; não aparece para ninguém</small>
      </label>
      <span style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="un-bt" disabled={m.isPending || !pronto}>
          {m.isPending ? "Salvando…" : "Salvar cliente"}
        </button>
        <button type="button" className="un-bt-cl" onClick={fechar}>
          Cancelar
        </button>
      </span>
    </form>
  );
}
