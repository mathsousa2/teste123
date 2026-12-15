/**
 * Configurações › Convenções coletivas (D-57, 0284). LISTA ÚNICA da plataforma: cada convenção guardada uma vez, com o
 * ESTADO onde vale e os CARGOS que a seguem (professor → Sinpefesp; demais funcionários → Sindesporte, em SP). A folha
 * escolhe pelo cargo da pessoa e pelo estado da academia. Entra pelo PDF: a M4 lê e PROPÕE; a pessoa corrige e salva
 * («a conferir»); uma pessoa marca «conferida». Nada se apaga: desligar um cargo grava a data.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  abrirPdfConvencao,
  acrescentarClausula,
  conferirConvencao,
  desligarCargo,
  lerPdfConvencao,
  ligarCargo,
  listarConvencoes,
  prepararPdfConvencao,
  salvarConvencao,
  type ConvencaoDaLista,
} from "@/lib/folha/convencoes.functions";
import { NOMES_CLAUSULA, TIPOS_CLAUSULA, UNIDADES_VALOR, type TipoClausula } from "@/lib/folha/regimes";
import { avisoDeRenovacao, nomeDoMes, type PropostaConvencao } from "@/lib/folha/convencaoPdf";
import { anteriorDaFamilia, compararClausulas } from "@/lib/folha/convencaoRenovacao";
import { UFS, cargosSemConvencao } from "@/lib/folha/convencoes";
import "./unidades.css";

const CHAVE = ["m4", "convencoes-coletivas"] as const;
type Cargo = { key: string; nome: string };
const data = (d: string) => d.split("-").reverse().join("/");
const periodo = (desde: string, ate: string | null) => (ate ? `de ${data(desde)} a ${data(ate)}` : `desde ${data(desde)}`);
const numero = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const erroTexto = (e: unknown) => (e instanceof Error ? e.message : String(e));

const cartao = { border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 12, marginTop: 16 } as const;
const linha = { borderTop: "1px solid rgba(15, 46, 61, 0.08)", paddingTop: 8, display: "grid", gap: 4, fontSize: 13 } as const;
const grade = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 } as const;
const campo = { display: "grid", gap: 4, fontSize: 13 } as const;
const selo = (ok: boolean) =>
  ({ fontSize: 12, padding: "2px 8px", borderRadius: 999, background: ok ? "rgba(31, 138, 76, 0.12)" : "rgba(196, 120, 0, 0.14)", whiteSpace: "nowrap" }) as const;

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label style={campo}>
      {rotulo}
      {children}
    </label>
  );
}

function textoClausula(c: { valor: number | null; percentual: number | null; unidade: string | null }) {
  if (c.percentual != null) return `${String(c.percentual).replace(".", ",")}%`;
  if (c.valor != null) return `R$ ${brl(c.valor)}${c.unidade ? ` ${c.unidade.replace("R$", "")}` : ""}`;
  return "";
}

export function ConvencoesColetivas() {
  const ler = useServerFn(listarConvencoes);
  const q = useQuery({ queryKey: CHAVE, queryFn: () => ler(), retry: false });
  const [editando, setEditando] = useState<{ proposta: PropostaConvencao; path: string | null; lidaJson: string | null } | null>(null);
  if (q.isLoading) return <p className="un-nota">Carregando as convenções…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler as convenções: {erroTexto(q.error ?? "sem resposta")}.</p>;
  const d = q.data;
  const hoje = hojeSP();
  const paraEscolha = d.convencoes.map((c) => ({ ...c, cargos: c.cargos.map((x) => x.cargo) }));
  const nomeCargo = new Map(d.cargos.map((c) => [c.key, c.nome]));
  return (
    <div className="un-col">
      <p className="un-nota">
        A convenção coletiva é o acordo entre o sindicato dos funcionários e o das academias: piso por cargo, reajuste anual, vale-refeição e adicionais. Ela vale
        por ESTADO e por CATEGORIA: em São Paulo, o professor de educação física segue a do Sinpefesp; os demais funcionários, a do Sindesporte. Cada convenção é
        guardada uma vez aqui e cada cargo aponta para a sua. A folha escolhe pelo cargo da pessoa e pelo estado da academia.
      </p>
      {d.ufsComAcademia.map((uf) => {
        const sem = cargosSemConvencao(paraEscolha, d.cargos.map((c) => c.key), uf, hoje);
        return (
          <p key={uf} className="un-nota" style={{ margin: "8px 0 0" }}>
            <b>{uf}</b>: {sem.length === 0 ? "todos os cargos têm convenção." : `cargos sem convenção hoje: ${sem.map((k) => nomeCargo.get(k) ?? k).join(", ")}.`}
            {sem.length > 0 && " Estagiário, personal autônomo e PJ não seguem convenção; os demais, confira com o contador."}
          </p>
        );
      })}
      {editando ? (
        <Proposta inicial={editando} cargos={d.cargos} convencoes={d.convencoes} fechar={() => setEditando(null)} />
      ) : (
        <>
          {d.podeEditar && <Entrada temAlguma={d.convencoes.length > 0} aoLer={setEditando} />}
          {d.convencoes.length === 0 && <p className="un-nota">Nenhuma convenção cadastrada ainda.</p>}
          {d.convencoes.map((c) => (
            <Convencao key={c.id} c={c} pode={d.podeEditar} cargos={d.cargos} />
          ))}
        </>
      )}
    </div>
  );
}

function Convencao({ c, pode, cargos }: { c: ConvencaoDaLista; pode: boolean; cargos: Cargo[] }) {
  const qc = useQueryClient();
  const abrir = useServerFn(abrirPdfConvencao);
  const chave = CHAVE;
  const conferir = useMutation({
    mutationFn: useServerFn(conferirConvencao),
    onSuccess: () => {
      toast.success("Marcada como conferida.");
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const aviso = avisoDeRenovacao({ ate: c.ate, dataBaseMes: c.dataBaseMes }, hojeSP());
  return (
    <section style={cartao}>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", justifyContent: "space-between" }}>
        <b>
          {c.uf ? `${c.uf} · ` : ""}
          {c.nome}
        </b>
        <span style={selo(!!c.conferidaEm)}>{c.conferidaEm ? `Conferida por ${c.conferidaPorNome} em ${data(c.conferidaEm.slice(0, 10))}` : "A conferir"}</span>
      </div>
      <p className="un-nota" style={{ margin: 0 }}>
        Vale {periodo(c.desde, c.ate)}
        {c.dataBaseMes ? ` · data-base em ${nomeDoMes(c.dataBaseMes)}` : " · data-base não informada"}
        {c.registroMte ? ` · registro no MTE ${c.registroMte}` : ""}
        <br />
        {c.sindicatoLaboral ?? "Sindicato dos funcionários não informado"} × {c.sindicatoPatronal ?? "sindicato das academias não informado"}
        <br />
        {c.lidaPelaIa ? `Lida pela M4 a partir do PDF${c.custoLeituraUsd != null ? ` (custo da leitura US$ ${c.custoLeituraUsd.toFixed(2)})` : ""}` : "Preenchida à mão"}
      </p>
      {aviso && (
        <p className="un-nota" role="status" style={{ margin: 0, color: "#8a5a00" }}>
          {aviso}
        </p>
      )}
      <CargosDaConvencao c={c} pode={pode} cargos={cargos} />
      {c.clausulas.length === 0 ? (
        <p className="un-nota" style={{ margin: 0 }}>Nenhuma cláusula com número cadastrada.</p>
      ) : (
        c.clausulas.map((x) => (
          <div key={x.id} style={linha}>
            <span>
              <b>{NOMES_CLAUSULA[x.tipo as TipoClausula] ?? x.tipo}</b>
              {x.cargo ? ` · ${x.cargo}` : ""} {textoClausula(x) && <>· <b>{textoClausula(x)}</b></>}
            </span>
            <span className="un-nota" style={{ margin: 0 }}>
              {x.descricao}
              {x.clausula ? ` (${x.clausula})` : ""}
            </span>
          </div>
        ))
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {c.arquivoPdf && (
          <button
            type="button"
            className="un-bt-cl"
            onClick={async () => {
              try {
                const { url } = await abrir({ data: { convencaoId: c.id } });
                window.open(url, "_blank", "noopener");
              } catch (e) {
                toast.error(erroTexto(e));
              }
            }}
          >
            Abrir o PDF
          </button>
        )}
        {pode && !c.conferidaEm && (
          <button
            type="button"
            className="un-bt-cl"
            disabled={conferir.isPending}
            onClick={() => {
              if (window.confirm("Você conferiu cada número desta convenção com o PDF? Seu nome fica gravado como quem conferiu."))
                conferir.mutate({ data: { convencaoId: c.id } });
            }}
          >
            Marcar como conferida
          </button>
        )}
        {pode && <NovaClausula convencaoId={c.id} chave={chave} />}
      </div>
    </section>
  );
}

function CargosDaConvencao({ c, pode, cargos }: { c: ConvencaoDaLista; pode: boolean; cargos: Cargo[] }) {
  const qc = useQueryClient();
  const [novo, setNovo] = useState("");
  const ok = (msg: string) => () => {
    toast.success(msg);
    setNovo("");
    void qc.invalidateQueries({ queryKey: CHAVE });
  };
  const ligar = useMutation({ mutationFn: useServerFn(ligarCargo), onSuccess: ok("Cargo ligado."), onError: (e: Error) => toast.error(e.message) });
  const desligar = useMutation({ mutationFn: useServerFn(desligarCargo), onSuccess: ok("Cargo desligado (fica no histórico)."), onError: (e: Error) => toast.error(e.message) });
  const livres = cargos.filter((k) => !c.cargos.some((x) => x.cargo === k.key));
  return (
    <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
      <b>Cargos que seguem esta convenção ({c.cargos.length})</b>
      {c.cargos.length === 0 && <span className="un-nota" style={{ margin: 0 }}>Nenhum cargo ligado: a folha ainda não usa esta convenção.</span>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {c.cargos.map((x) => (
          <span key={x.id} style={{ ...selo(true), display: "inline-flex", gap: 6, alignItems: "center" }}>
            {x.nome}
            {pode && (
              <button
                type="button"
                aria-label={`Desligar ${x.nome}`}
                style={{ all: "unset", cursor: "pointer", fontWeight: 700 }}
                disabled={desligar.isPending}
                onClick={() => {
                  if (window.confirm(`Desligar «${x.nome}» desta convenção? Fica gravado quando foi desligado.`)) desligar.mutate({ data: { id: x.id } });
                }}
              >
                ×
              </button>
            )}
          </span>
        ))}
      </div>
      {pode && livres.length > 0 && (
        <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select value={novo} onChange={(e) => setNovo(e.target.value)} aria-label="Cargo para ligar">
            <option value="">Ligar um cargo…</option>
            {livres.map((k) => (
              <option key={k.key} value={k.key}>
                {k.nome}
              </option>
            ))}
          </select>
          <button type="button" className="un-bt-cl" disabled={!novo || ligar.isPending} onClick={() => ligar.mutate({ data: { convencaoId: c.id, cargo: novo } })}>
            Ligar
          </button>
        </span>
      )}
    </div>
  );
}

function Entrada({ temAlguma, aoLer }: { temAlguma: boolean; aoLer: (e: { proposta: PropostaConvencao; path: string | null; lidaJson: string | null }) => void }) {
  const preparar = useServerFn(prepararPdfConvencao);
  const lerPdf = useServerFn(lerPdfConvencao);
  const [etapa, setEtapa] = useState<"parado" | "enviando" | "lendo">("parado");

  async function enviar(arq: File) {
    if (arq.type !== "application/pdf") return toast.error("A convenção precisa ser um PDF.");
    if (arq.size > 50 * 1024 * 1024) return toast.error("O PDF passa de 50 MB.");
    setEtapa("enviando");
    try {
      const { path, token } = await preparar();
      const up = await supabase.storage.from("convencoes-coletivas").uploadToSignedUrl(path, token, arq, { contentType: "application/pdf" });
      if (up.error) throw new Error(up.error.message);
      setEtapa("lendo");
      const { json } = await lerPdf({ data: { path } });
      const leitura = JSON.parse(json) as { proposta: PropostaConvencao; lida: unknown };
      aoLer({ proposta: leitura.proposta, path, lidaJson: json });
    } catch (e) {
      toast.error(erroTexto(e));
    } finally {
      setEtapa("parado");
    }
  }

  if (etapa !== "parado")
    return (
      <p className="un-nota" role="status" style={{ margin: 0 }}>
        {etapa === "enviando" ? "Enviando o PDF…" : "A M4 está lendo a convenção. Leva de 1 a 3 minutos; não feche esta página."}
      </p>
    );
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <label className="un-bt">
        {temAlguma ? "Enviar o PDF de uma convenção" : "Enviar o PDF da primeira convenção"}
        <input type="file" accept="application/pdf" hidden onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
      </label>
      <button
        type="button"
        className="un-bt-cl"
        onClick={() =>
          aoLer({
            proposta: { nome: "", sindicatoLaboral: null, sindicatoPatronal: null, registroMte: null, dataBaseMes: null, desde: null, ate: null, clausulas: [], avisos: [] },
            path: null,
            lidaJson: null,
          })
        }
      >
        Preencher à mão
      </button>
    </div>
  );
}

interface ClausulaEditavel {
  tipo: TipoClausula;
  descricao: string;
  cargo: string;
  numero: string;
  unidade: string;
  clausula: string;
}
const paraEditavel = (c: PropostaConvencao["clausulas"][number]): ClausulaEditavel => ({
  tipo: c.tipo,
  descricao: c.descricao,
  cargo: c.cargo ?? "",
  numero: c.percentual != null ? String(c.percentual).replace(".", ",") : c.valor != null ? brl(c.valor) : "",
  unidade: c.unidade ?? (c.percentual != null ? "%" : ""),
  clausula: c.clausula ?? "",
});
const daEditavel = (c: ClausulaEditavel) => {
  const n = numero(c.numero);
  const unidade = (c.unidade || null) as (typeof UNIDADES_VALOR)[number] | null;
  return {
    tipo: c.tipo,
    descricao: c.descricao,
    cargo: c.cargo.trim() || null,
    valor: unidade === "%" ? null : n,
    percentual: unidade === "%" ? n : null,
    unidade,
    clausula: c.clausula.trim() || null,
  };
};

function LinhaClausula({ c, set, tirar }: { c: ClausulaEditavel; set: (c: ClausulaEditavel) => void; tirar?: () => void }) {
  return (
    <div style={{ ...linha, ...grade }}>
      <Campo rotulo="Tipo">
        <select value={c.tipo} onChange={(e) => set({ ...c, tipo: e.target.value as TipoClausula })}>
          {TIPOS_CLAUSULA.map((t) => (
            <option key={t} value={t}>
              {NOMES_CLAUSULA[t]}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Cargo (se houver)">
        <input value={c.cargo} onChange={(e) => set({ ...c, cargo: e.target.value })} />
      </Campo>
      <Campo rotulo="Valor ou percentual">
        <input inputMode="decimal" value={c.numero} onChange={(e) => set({ ...c, numero: e.target.value })} />
      </Campo>
      <Campo rotulo="Unidade">
        <select value={c.unidade} onChange={(e) => set({ ...c, unidade: e.target.value })}>
          <option value="">Sem número</option>
          {UNIDADES_VALOR.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Nº da cláusula">
        <input value={c.clausula} onChange={(e) => set({ ...c, clausula: e.target.value })} />
      </Campo>
      <Campo rotulo="O que diz">
        <input value={c.descricao} onChange={(e) => set({ ...c, descricao: e.target.value })} />
      </Campo>
      {tirar && (
        <div style={{ alignSelf: "end" }}>
          <button type="button" className="un-bt-cl" onClick={tirar}>
            Tirar
          </button>
        </div>
      )}
    </div>
  );
}

const VAZIA: ClausulaEditavel = { tipo: "piso", descricao: "", cargo: "", numero: "", unidade: "R$/mês", clausula: "" };

function Proposta({
  inicial,
  cargos,
  convencoes,
  fechar,
}: {
  inicial: { proposta: PropostaConvencao; path: string | null; lidaJson: string | null };
  cargos: Cargo[];
  convencoes: ConvencaoDaLista[];
  fechar: () => void;
}) {
  const chave = CHAVE;
  const qc = useQueryClient();
  const p = inicial.proposta;
  const [f, setF] = useState({
    nome: p.nome,
    sindicatoLaboral: p.sindicatoLaboral ?? "",
    sindicatoPatronal: p.sindicatoPatronal ?? "",
    registroMte: p.registroMte ?? "",
    dataBaseMes: p.dataBaseMes ? String(p.dataBaseMes) : "",
    desde: p.desde ?? "",
    ate: p.ate ?? "",
    uf: "SP",
  });
  // A convenção anterior da mesma família (mesmo estado + mesmo sindicato dos funcionários): a nova herda os cargos dela.
  const anteriorInicial = anteriorDaFamilia(convencoes, { uf: "SP", sindicatoLaboral: p.sindicatoLaboral, nome: p.nome, desde: p.desde });
  const [ligados, setLigados] = useState<string[]>(anteriorInicial ? anteriorInicial.cargos.map((x) => x.cargo) : []);
  const [cls, setCls] = useState<ClausulaEditavel[]>(p.clausulas.map(paraEditavel));
  const salvar = useMutation({
    mutationFn: useServerFn(salvarConvencao),
    onSuccess: () => {
      toast.success("Convenção salva. Falta conferir com o PDF.");
      void qc.invalidateQueries({ queryKey: chave });
      fechar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const t = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p className="un-nota" style={{ margin: 0 }}>
        {inicial.path
          ? "Esta é a leitura da M4. Confira cada campo com o PDF, corrija o que precisar e salve. Ela entra como «a conferir»."
          : "Preencha com o que está no PDF da convenção. Ela entra como «a conferir»."}
      </p>
      {p.avisos.length > 0 && (
        <ul className="un-nota" style={{ margin: 0, color: "#8a5a00" }}>
          {p.avisos.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      )}
      {(() => {
        const ant = anteriorDaFamilia(convencoes, { uf: f.uf, sindicatoLaboral: f.sindicatoLaboral || null, nome: f.nome, desde: f.desde || null });
        if (!ant) return null;
        const mud = compararClausulas(ant.clausulas, cls.map(daEditavel));
        return (
          <div className="un-nota" style={{ margin: 0, border: "1px solid #c9d0d6", borderRadius: 8, padding: "8px 10px" }}>
            <b>Renovação de «{ant.nome}»</b> (vale desde {ant.desde.split("-").reverse().join("/")}). Os cargos dela já vêm marcados abaixo; a anterior
            fica guardada e continua valendo para os meses dela.
            {mud.length === 0 ? (
              <div style={{ marginTop: 6 }}>Nenhum número mudou em relação à anterior.</div>
            ) : (
              <table style={{ marginTop: 6, borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", paddingRight: 12 }}>O que mudou</th>
                    <th style={{ textAlign: "left", paddingRight: 12 }}>Antes</th>
                    <th style={{ textAlign: "left", paddingRight: 12 }}>Agora</th>
                    <th style={{ textAlign: "left" }}>Variação</th>
                  </tr>
                </thead>
                <tbody>
                  {mud.map((m, i) => (
                    <tr key={i}>
                      <td style={{ paddingRight: 12 }}>{m.rotulo}</td>
                      <td style={{ paddingRight: 12 }}>{m.antes ?? "não tinha"}</td>
                      <td style={{ paddingRight: 12 }}>{m.depois ?? "saiu"}</td>
                      <td>{m.variacao == null ? "" : `${m.variacao > 0 ? "+" : ""}${m.variacao.toLocaleString("pt-BR")}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })()}
      <div style={grade}>
        <Campo rotulo="Estado onde vale">
          <select {...t("uf")}>
            {UFS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Nome">
          <input {...t("nome")} placeholder="Sinpefesp × SEEAATESP 2026/2027" />
        </Campo>
        <Campo rotulo="Sindicato dos funcionários">
          <input {...t("sindicatoLaboral")} />
        </Campo>
        <Campo rotulo="Sindicato das academias">
          <input {...t("sindicatoPatronal")} />
        </Campo>
        <Campo rotulo="Registro no MTE">
          <input {...t("registroMte")} placeholder="SP000000/2026" />
        </Campo>
        <Campo rotulo="Data-base">
          <select {...t("dataBaseMes")}>
            <option value="">Não informada</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {nomeDoMes(i + 1)}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Vale desde">
          <input type="date" {...t("desde")} />
        </Campo>
        <Campo rotulo="Vale até">
          <input type="date" {...t("ate")} />
        </Campo>
      </div>
      <b style={{ fontSize: 14 }}>Cargos que seguem esta convenção ({ligados.length})</b>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 13 }}>
        {cargos.map((k) => (
          <label key={k.key} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
            <input type="checkbox" checked={ligados.includes(k.key)} onChange={(e) => setLigados(e.target.checked ? [...ligados, k.key] : ligados.filter((x) => x !== k.key))} />
            {k.nome}
          </label>
        ))}
      </div>
      <b style={{ fontSize: 14 }}>Cláusulas com número ({cls.length})</b>
      {cls.map((c, i) => (
        <LinhaClausula key={i} c={c} set={(n) => setCls(cls.map((x, j) => (j === i ? n : x)))} tirar={() => setCls(cls.filter((_, j) => j !== i))} />
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="un-bt-cl" onClick={() => setCls([...cls, { ...VAZIA }])}>
          Acrescentar cláusula
        </button>
        <button
          type="button"
          className="un-bt"
          disabled={salvar.isPending || !f.nome.trim() || !f.desde}
          onClick={() =>
            salvar.mutate({
              data: {
                path: inicial.path,
                uf: f.uf as (typeof UFS)[number],
                cargos: ligados,
                lidaJson: inicial.lidaJson,
                nome: f.nome.trim(),
                sindicatoLaboral: f.sindicatoLaboral.trim() || null,
                sindicatoPatronal: f.sindicatoPatronal.trim() || null,
                registroMte: f.registroMte.trim() || null,
                dataBaseMes: f.dataBaseMes ? Number(f.dataBaseMes) : null,
                desde: f.desde,
                ate: f.ate || null,
                clausulas: cls.map(daEditavel),
              },
            })
          }
        >
          {salvar.isPending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="un-bt-cl" onClick={fechar}>
          Cancelar
        </button>
      </div>
      {!f.desde && <p className="un-nota" style={{ margin: 0 }}>Para salvar, informe desde quando a convenção vale.</p>}
    </div>
  );
}

function NovaClausula({ convencaoId, chave }: { convencaoId: string; chave: readonly unknown[] }) {
  const qc = useQueryClient();
  const [c, setC] = useState<ClausulaEditavel | null>(null);
  const m = useMutation({
    mutationFn: useServerFn(acrescentarClausula),
    onSuccess: () => {
      toast.success("Cláusula gravada. A convenção volta para «a conferir».");
      setC(null);
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!c)
    return (
      <button type="button" className="un-bt-cl" onClick={() => setC({ ...VAZIA })}>
        Acrescentar cláusula
      </button>
    );
  return (
    <div style={{ width: "100%", display: "grid", gap: 8 }}>
      <LinhaClausula c={c} set={setC} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="un-bt-cl" disabled={m.isPending} onClick={() => m.mutate({ data: { convencaoId, ...daEditavel(c) } })}>
          Gravar cláusula
        </button>
        <button type="button" className="un-bt-cl" onClick={() => setC(null)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

