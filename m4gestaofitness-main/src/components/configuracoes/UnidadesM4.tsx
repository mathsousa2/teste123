import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { ModuleIcon } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";
import {
  MODELOS,
  MODULOS_UNIDADE,
  PIX_TIPOS,
  SITUACOES,
  contratoAtual,
  faltando,
  gruposPorMarca,
  idDaMarca,
  marcaDaUnidade,
  formatarCnpj,
  iniciaisBanco,
  sistemaAtual,
  textoValor,
  type AgregadorCatalogo,
  type AgregadorUnidade,
  type CamposUnidade,
  type ContaUnidade,
  type MarcaFicha,
  type TipoValor,
  type UnidadeFicha,
  REDES_SOCIAIS,
  linkDaRede,
  normalizarRede,
  type RedeSocial,
} from "@/lib/m4/unidades";
import { DIAS, ORDEM_DIAS, erroFaixas, horarioVigente, horariosPendentes, textoHorario, type Faixa } from "@/lib/m4/horario";
import { situacaoNoAcordo, solicitarAoAcordo } from "@/lib/m4/solicitacoes.functions";
import { abrirManualPdf, prepararManualPdf, registrarManualPdf, criarMarca, decidirHorario, listarUnidades, novoContrato, novoSistema, salvarAgregador, salvarConta, salvarHorario, salvarMarca, salvarRedes, salvarUnidade } from "@/lib/m4/unidades.functions";
import { supabase } from "@/integrations/supabase/client";
import { adminCreateUnit, listClientesUnidade } from "@/lib/finance/units.functions";
import { EnderecosDaUnidade, ImoveisUnidade } from "./ImoveisUnidade";
import { AreasUnidade } from "./AreasUnidade";
import { PlantasUnidade } from "./PlantasUnidade";
import { InventarioM4 } from "./InventarioM4";
import { useFichasComuns } from "@/lib/m4/useFichasComuns";
import { bancoPeloNome, logoDoSistema, nomeDoBanco } from "@/lib/m4/fichasComuns";
import "./unidades.css";

/**
 * Configurações › Unidades (com a aba Marcas) — decisão de 09/12/2026: a unidade é a
 * filial cadastrada aqui (identificação, empresa, endereço, franquia, sistema com data,
 * banco, agregadores, módulos); a marca guarda o padrão da franqueadora. Banco: 0188.
 * Só quem administra o M4 abre (o servidor confere).
 */

const CHAVE = ["m4", "unidades"] as const;

const SECOES = [
  ["ident", "Identificação"],
  ["empresa", "Empresa"],
  ["endereco", "Endereço"],
  ["imoveis", "Imóveis"],
  ["areas", "Áreas"],
  ["plantas", "Plantas"],
  ["inventario", "Inventário"],
  ["franquia", "Franquia"],
  ["sistema", "Sistema de gestão"],
  ["banco", "Banco"],
  ["agreg", "Agregadores"],
  ["mods", "Módulos"],
] as const;
type Secao = (typeof SECOES)[number][0];

const fmtData = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const numOuNulo = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\./g, "").replace(",", ".")));
const paraCampo = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));

function SeloBanco({ cod, nome, t = 36 }: { cod: string | null; nome?: string; t?: number }) {
  const { bancos } = useFichasComuns();
  const b = bancos.find((x) => x.cod === cod);
  const n = b?.n ?? nome ?? "?";
  if (b?.logo)
    return (
      <span className="un-banco un-banco--logo" style={{ width: Math.round(t * 1.9), height: t }}>
        <img src={b.logo} alt="" />
      </span>
    );
  return (
    <span className="un-banco" aria-hidden="true" style={{ width: t, height: t, fontSize: Math.round(t * 0.36), background: b?.bg ?? "var(--marinho, #0f2e3d)", color: b?.fg ?? "var(--creme, #f4f1ea)" }}>
      {iniciaisBanco(n)}
    </span>
  );
}

function EscolhaBanco({ valor, set }: { valor: string | null; set: (cod: string) => void }) {
  const [aberto, setAberto] = useState(!valor);
  const [q, setQ] = useState("");
  const { bancos } = useFichasComuns();
  const b = bancos.find((x) => x.cod === valor);
  const lista = bancos.filter((x) => !q || x.n.toLowerCase().includes(q.toLowerCase()) || x.cod.includes(q));
  return (
    <div className="un-c un-c--largo">
      Banco
      <button type="button" className="un-escolha" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {b ? (
          <>
            <SeloBanco cod={b.cod} />
            <span className="un-tx">
              <b>{b.n}</b>
              <small>código {b.cod}</small>
            </span>
          </>
        ) : (
          <span className="un-tx">
            <small>Escolha o banco</small>
          </span>
        )}
        <ChevronRight aria-hidden="true" style={{ transform: aberto ? "rotate(90deg)" : undefined }} />
      </button>
      {aberto && (
        <div className="un-bancos">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou código" aria-label="Buscar banco" />
          <div className="un-bancos-grade">
            {lista.map((x) => (
              <button
                key={x.cod}
                type="button"
                className={x.cod === valor ? "on" : ""}
                aria-pressed={x.cod === valor}
                onClick={() => {
                  set(x.cod);
                  setAberto(false);
                }}
              >
                <SeloBanco cod={x.cod} t={44} />
                <b>{x.n}</b>
                <small>{x.cod}</small>
              </button>
            ))}
            {!lista.length && <small>Nenhum banco encontrado.</small>}
          </div>
        </div>
      )}
    </div>
  );
}

function useSalvar<T>(fn: (a: { data: T }) => Promise<unknown>, ok: string) {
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

/**
 * «Nova academia» (13/12/2026: abrir unidade é aqui, em Configurações › Unidades — não no Contas). Cria UMA linha
 * no cadastro oficial (m4_criar_unidade): ela já aparece no Contas, no Acordo, no Zelo e no painel. O resto da
 * ficha (empresa, endereço, sistema, banco…) se preenche abrindo o cartão dela.
 */
function NovaAcademia({ marcaId, clientesDaMarca, nomeMarca }: { marcaId: string; clientesDaMarca: string[]; nomeMarca: string }) {
  const qc = useQueryClient();
  const criar = useServerFn(adminCreateUnit);
  const lerClientes = useServerFn(listClientesUnidade);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [sigla, setSigla] = useState("");
  // Marca com franquia de um só cliente meu: é dele. Sem franquia (marca recém-criada): pergunta o cliente e a
  // relação (a franquia nasce junto). Mais de um cliente na mesma marca: pergunta qual.
  const semFranquia = clientesDaMarca.length === 0;
  const [cliente, setCliente] = useState(clientesDaMarca.length === 1 ? clientesDaMarca[0] : "");
  const [relacao, setRelacao] = useState<"franqueadora" | "propria">("franqueadora");
  const clientes = useQuery({
    queryKey: ["m4", "unidades", "clientes"] as const,
    queryFn: () => lerClientes(),
    enabled: aberto && clientesDaMarca.length !== 1,
  });
  const opcoes = (clientes.data ?? []).filter((c) => c.id !== "m4" && (semFranquia || clientesDaMarca.includes(c.id)));
  const m = useMutation({
    mutationFn: () =>
      criar({ data: { clienteId: cliente, marcaId, ...(semFranquia ? { relacao } : {}), name: nome.trim(), sigla: sigla.trim().toUpperCase() } }),
    onSuccess: () => {
      toast.success(`${nomeMarca} ${nome.trim()} criada. Abra o cartão para completar a ficha.`);
      qc.invalidateQueries({ queryKey: CHAVE });
      setAberto(false); setNome(""); setSigla("");
    },
    onError: (e: Error) => toast.error(e.message || "Não consegui criar a academia"),
  });
  if (!aberto)
    return (
      <button type="button" className="un-bt-cl" onClick={() => setAberto(true)} style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6 }}>
        <Plus aria-hidden="true" size={15} /> Nova academia
      </button>
    );
  const siglaOk = /^[A-Za-z]{3}$/.test(sigla.trim());
  return (
    <form
      style={{ flexBasis: "100%", background: "var(--card, #fff)", border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", alignItems: "end" }}
      onSubmit={(e) => { e.preventDefault(); if (nome.trim().length >= 2 && siglaOk && cliente) m.mutate(); }}
    >
      {clientesDaMarca.length !== 1 && (
        <label className="un-c">
          Cliente
          <select value={cliente} onChange={(e) => setCliente(e.target.value)}>
            <option value="">{clientes.isLoading ? "Carregando…" : "Escolha o cliente"}</option>
            {opcoes.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </label>
      )}
      {semFranquia && (
        <label className="un-c">
          A academia é
          <select value={relacao} onChange={(e) => setRelacao(e.target.value as "franqueadora" | "propria")}>
            <option value="franqueadora">Franquia</option>
            <option value="propria">Marca própria</option>
          </select>
        </label>
      )}
      <label className="un-c">
        Nome da academia ({nomeMarca} + nome)
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Penha" autoFocus />
        <small style={{ fontWeight: 500 }}>Vai se chamar: <b>{nomeMarca} {nome.trim() || "…"}</b></small>
      </label>
      <label className="un-c">
        Sigla (3 letras, não muda depois)
        <input value={sigla} onChange={(e) => setSigla(e.target.value.toUpperCase().slice(0, 3))} placeholder="ex.: PNH" />
      </label>
      <span style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="un-bt" disabled={m.isPending || nome.trim().length < 2 || !siglaOk || !cliente}>
          {m.isPending ? "Criando…" : "Criar academia"}
        </button>
        <button type="button" className="un-bt-cl" onClick={() => setAberto(false)}>Cancelar</button>
      </span>
    </form>
  );
}

function SimboloMarca({ marca, nome }: { marca?: MarcaFicha; nome: string }) {
  if (marca?.simbolo) return <img src={marca.simbolo} alt="" className="un-sb" />;
  return (
    <span className="un-sb un-sb--letra" style={{ background: marca?.cor ?? "var(--marinho, #0f2e3d)" }} aria-hidden="true">
      {nome.slice(0, 1)}
    </span>
  );
}

export function UnidadesM4() {
  const buscar = useServerFn(listarUnidades);
  const q = useQuery({ queryKey: CHAVE, queryFn: () => buscar(), retry: false });
  const [aberta, setAberta] = useState<string | null>(null);

  if (q.isLoading) return <p className="un-nota">Consultando as unidades…</p>;
  if (q.error || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler as unidades</h2>
        <p className="un-nota">{(q.error as Error | null)?.message ?? "Sem resposta do servidor."}</p>
      </section>
    );

  const u = aberta ? q.data.unidades.find((x) => x.id === aberta) : undefined;
  if (u) return <FichaUnidade u={u} marca={q.data.marcas.find((m) => m.marcaId === marcaDaUnidade(u) && m.empresaId === u.empresaId)} catalogo={q.data.agregadores} voltar={() => setAberta(null)} />;

  return (
    <div className="un">
      {(
        <>
          {/* A M4 saiu daqui (Gustavo 10/12/2026: «a m4 é empresa e não unidade»): ficha própria em
              Configurações › Empresa. A linha «Sede» de m4_unidades fica guardada, sem aparecer. */}
          {gruposPorMarca(q.data).map(({ id, marca, nome, unidades, clientes }) => (
            <section key={nome} className="un-grupo">
              <div className="un-grupo-tp">
                <SimboloMarca marca={marca} nome={nome} />
                <span className="un-tx">
                  <b>{nome}</b>
                  <small>
                    {marca?.relacao === "propria" ? "Marca própria" : "Franqueado"} · {unidades.length} {unidades.length === 1 ? "academia" : "academias"}
                  </small>
                </span>
                {marca && <NovaAcademia marcaId={id} clientesDaMarca={clientes} nomeMarca={nome} />}
              </div>
              <div className="un-grade">
                {unidades.map((x) => {
                  const f = faltando(x);
                  const sis = sistemaAtual(x.sistemas);
                  return (
                    <button key={x.id} type="button" className="un-cartao" onClick={() => setAberta(x.id)}>
                      <span className="un-cartao-tp">
                        <b>{x.nome}</b>
                        <ChevronRight aria-hidden="true" />
                      </span>
                      <small>
                        {MODELOS.find((m) => m.k === x.modelo)?.n ?? "Modelo não informado"} · {SITUACOES.find((s) => s.k === x.situacao)?.n}
                        {sis ? ` · ${sis.sistema}` : " · sem sistema"}
                      </small>
                      {x.entidade && <small>{x.entidade.razaoSocial}</small>}
                      <span className={f.length ? "un-selo" : "un-selo un-selo--ok"}>{f.length ? `Faltam ${f.length}: ${f.join(", ")}` : "Ficha completa"}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

/* ── Ficha da unidade ──────────────────────────────────────────────────────── */

function FichaUnidade({ u, marca, catalogo, voltar }: { u: UnidadeFicha; marca?: MarcaFicha; catalogo: AgregadorCatalogo[]; voltar: () => void }) {
  const [sec, setSec] = useState<Secao>("ident");
  const f = faltando(u);
  return (
    <div className="un">
      <button type="button" className="un-volta" onClick={voltar}>
        <ChevronLeft aria-hidden="true" /> {u.empresaId === "m4" ? "Voltar" : "Todas as academias"}
      </button>
      <section className="un-ficha">
        <div>
          <span className="un-ficha-de">{u.empresaNome}</span>
          <h3>{u.nome}</h3>
          <p>
            {MODELOS.find((m) => m.k === u.modelo)?.n ?? "Modelo não informado"} · {SITUACOES.find((s) => s.k === u.situacao)?.n}
            {u.slug && (
              <>
                {" · "}
                <code>
                  /{marcaDaUnidade(u)}/{u.slug}
                </code>
              </>
            )}
          </p>
        </div>
        <span className={f.length ? "un-est" : "un-est un-est--ok"}>{f.length ? `Faltam ${f.length}` : "Ficha completa"}</span>
      </section>
      <nav className="un-secs" aria-label="Partes da ficha">
        {SECOES.filter(([k]) => (k !== "franquia" || u.modelo === "franquia") && (u.empresaId !== "m4" || ["ident", "empresa", "endereco", "banco"].includes(k))).map(([k, n]) => (
          <button key={k} type="button" aria-current={sec === k} className={sec === k ? "on" : ""} onClick={() => setSec(k)}>
            {n}
          </button>
        ))}
      </nav>
      {(sec === "ident" || sec === "empresa" || (sec === "endereco" && u.empresaId === "m4") || sec === "mods") && <FormCampos key={u.id + sec} u={u} sec={sec} />}
      {sec === "endereco" && u.empresaId !== "m4" && <EnderecosDaUnidade key={u.id} unidadeId={u.id} irParaImoveis={() => setSec("imoveis")} />}
      {sec === "ident" && <HorarioUnidade key={u.id} u={u} />}
      {sec === "ident" && <RedesUnidade key={u.id} u={u} />}
      {sec === "franquia" && <SecFranquia u={u} marca={marca} />}
      {sec === "sistema" && <SecSistema u={u} />}
      {sec === "imoveis" && <ImoveisUnidade key={u.id} unidadeId={u.id} unidadeNome={u.nome} />}
      {sec === "areas" && <AreasUnidade key={u.id} unidadeId={u.id} />}
      {sec === "plantas" && <PlantasUnidade key={u.id} unidadeId={u.id} />}
      {sec === "inventario" && <InventarioM4 key={u.id} empresaId={u.empresaId} unidadeId={u.id} />}
      {sec === "banco" && <SecBanco u={u} />}
      {sec === "agreg" && <SecAgregadores u={u} catalogo={catalogo} />}
    </div>
  );
}

function Campo({ rot, children, largo }: { rot: string; children: React.ReactNode; largo?: boolean }) {
  return (
    <label className={largo ? "un-c un-c--largo" : "un-c"}>
      {rot}
      {children}
    </label>
  );
}

function FormCampos({ u, sec }: { u: UnidadeFicha; sec: "ident" | "empresa" | "endereco" | "mods" }) {
  const salvarFn = useServerFn(salvarUnidade);
  const salvar = useSalvar(salvarFn, "Unidade salva.");
  const [c, setC] = useState<CamposUnidade>(() => ({ ...u, cnpj: u.cnpj ? formatarCnpj(u.cnpj) : null }));
  useEffect(() => setC({ ...u, cnpj: u.cnpj ? formatarCnpj(u.cnpj) : null }), [u]);
  const t = (k: keyof CamposUnidade) => ({
    value: (c[k] as string | null) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setC({ ...c, [k]: e.target.value === "" ? null : e.target.value }),
  });
  return (
    <section className="m4c-caixa">
      {sec === "ident" && (
        <div className="un-f">
          <Campo rot="Nome">
            <input {...t("nome")} />
          </Campo>
          <Campo rot={`Endereço no M4 (m4gestaofitness.com.br/${marcaDaUnidade(u)}/…)`}>
            <input {...t("slug")} placeholder="ex.: aricanduva" />
          </Campo>
          <Campo rot="Modelo">
            <select {...t("modelo")}>
              <option value="">Não informado</option>
              {MODELOS.map((m) => (
                <option key={m.k} value={m.k}>
                  {m.n}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rot="Situação">
            <select {...t("situacao")}>
              {SITUACOES.map((s) => (
                <option key={s.k} value={s.k}>
                  {s.n}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rot="Inauguração">
            <input type="date" {...t("inauguradaEm")} />
          </Campo>
        </div>
      )}
      {sec === "empresa" && u.entidade && (
        <div className="un-contas">
          <span className="un-tx">
            <b>{u.entidade.razaoSocial}</b>
            <small>
              CNPJ <span className="un-num">{formatarCnpj(u.entidade.cnpj)}</span> · vem do M4 Contas
            </small>
          </span>
        </div>
      )}
      {sec === "empresa" && (
        <div className="un-f">
          {!u.entidade && (
            <>
              <Campo rot="CNPJ">
                <input {...t("cnpj")} inputMode="numeric" placeholder="00.000.000/0000-00" />
              </Campo>
              <Campo rot="Razão social">
                <input {...t("razaoSocial")} />
              </Campo>
            </>
          )}
          <Campo rot="Nome fantasia">
            <input {...t("nomeFantasia")} />
          </Campo>
          <Campo rot="Regime tributário">
            <select {...t("regimeTributario")}>
              <option value="">Não informado</option>
              {["Simples Nacional", "Lucro Presumido", "Lucro Real"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Campo>
          <Campo rot="Inscrição estadual">
            <input {...t("inscricaoEstadual")} />
          </Campo>
          <Campo rot="Inscrição municipal">
            <input {...t("inscricaoMunicipal")} />
          </Campo>
          {u.entidade?.conexoes.some((c) => c.certificadoValidoAte) ? (
            <Campo rot="Certificado A1 (do M4 Contas)">
              <input readOnly value={u.entidade.conexoes.map((c) => `${c.banco}: vence ${fmtData(c.certificadoValidoAte)}`).join(" · ")} />
            </Campo>
          ) : (
            <Campo rot="Validade do certificado A1">
              <input type="date" {...t("certificadoValidade")} />
            </Campo>
          )}
        </div>
      )}
      {sec === "endereco" && (
        <div className="un-f">
          <Campo rot="CEP">
            <input {...t("cep")} inputMode="numeric" placeholder="00000-000" />
          </Campo>
          <Campo rot="Logradouro" largo>
            <input {...t("logradouro")} />
          </Campo>
          <Campo rot="Número">
            <input {...t("numero")} />
          </Campo>
          <Campo rot="Complemento">
            <input {...t("complemento")} />
          </Campo>
          <Campo rot="Bairro">
            <input {...t("bairro")} />
          </Campo>
          <Campo rot="Cidade">
            <input {...t("cidade")} />
          </Campo>
          <Campo rot="UF">
            <input {...t("uf")} maxLength={2} />
          </Campo>
        </div>
      )}
      {sec === "mods" && (
        <>
          <p className="un-nota" style={{ marginTop: 0 }}>
            Os módulos que esta unidade usa. Hoje é só cadastro: o acesso de cada pessoa continua vindo do cargo.
          </p>
          <div className="un-mods">
            {MODULOS_UNIDADE.map((k) => {
              const m = MODULES[k];
              const on = c.modulos.includes(k);
              return (
                <button
                  type="button"
                  key={k}
                  className={`un-mod${on ? " on" : ""}`}
                  aria-pressed={on}
                  onClick={() => setC({ ...c, modulos: on ? c.modulos.filter((x) => x !== k) : [...c.modulos, k] })}
                  style={on ? { background: `color-mix(in srgb, ${m.color} 14%, var(--card))` } : undefined}
                >
                  <ModuleIcon module={m} size={44} />
                  <span className="un-tx">
                    <b>{m.name}</b>
                    <small>{on ? "Usa" : "Não usa"}</small>
                  </span>
                  <span className="un-mod-ck" aria-hidden="true">{on && <Check />}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className="un-acoes">
        <button type="button" className="un-bt" disabled={salvar.isPending} onClick={() => salvar.mutate({ ...c, id: u.id } as never)}>
          {salvar.isPending ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </section>
  );
}

function ValorTipo({ tipo, valor, set }: { tipo: TipoValor | null; valor: string; set: (t: TipoValor | null, v: string) => void }) {
  return (
    <span className="un-vt">
      <select value={tipo ?? ""} onChange={(e) => set((e.target.value || null) as TipoValor | null, valor)}>
        <option value="">—</option>
        <option value="percentual">% do faturamento</option>
        <option value="fixo">Valor fixo (R$/mês)</option>
      </select>
      <input value={valor} inputMode="decimal" onChange={(e) => set(tipo, e.target.value)} placeholder={tipo === "percentual" ? "5" : "2.000,00"} />
    </span>
  );
}

/**
 * O contrato de franquia mora no M4 Acordo (Gustavo 10/12/2026: «Solicitar ao M4 Acordo»). Aqui só
 * se vê se ele já está lá, ou se pede. Os valores abaixo («Contrato que vale») são o ACORDADO, uma
 * das fontes que os Apontamentos cruzam com o contrato.
 */
function ContratoNoAcordo({ u }: { u: UnidadeFicha }) {
  const qc = useQueryClient();
  const ver = useServerFn(situacaoNoAcordo);
  const pedir = useServerFn(solicitarAoAcordo);
  const chave = ["m4", "situacaoNoAcordo", u.id, "rede_franquia"];
  const q = useQuery({
    queryKey: chave,
    queryFn: () => ver({ data: { unidadeId: u.id, subcategoria: "rede_franquia" } }),
    retry: false,
    staleTime: 0,
  });
  const mut = useMutation({
    mutationFn: () =>
      pedir({
        data: {
          unidadeId: u.id,
          subcategoria: "rede_franquia",
          assunto: "Contrato de franquia (COF e contrato assinado) desta unidade",
          origem: "configuracoes",
        },
      }),
    onSuccess: () => {
      toast.success("Pedido enviado ao M4 Acordo.");
      void qc.invalidateQueries({ queryKey: chave });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui enviar o pedido"),
  });
  return (
    <section className="m4c-caixa">
      <h2>Contrato no M4 Acordo</h2>
      {q.isLoading ? (
        <p className="un-nota" style={{ marginTop: 0 }}>Consultando o Acordo…</p>
      ) : q.isError || !q.data ? (
        <p className="un-nota" style={{ marginTop: 0 }}>Não consegui consultar o Acordo. Não é «não tem contrato» — é «não sei». Recarregue.</p>
      ) : q.data.contratos.length > 0 ? (
        <p className="un-nota" style={{ marginTop: 0 }}>
          Guardado no Acordo: {q.data.contratos.map((c) => c.titulo).join(" · ")}. Quando não bater com o acordado abaixo, vira apontamento.
        </p>
      ) : q.data.aberta ? (
        <p className="un-nota" style={{ marginTop: 0 }}>
          Solicitado em {new Date(q.data.aberta.pedidoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, aguardando o Acordo.
        </p>
      ) : (
        <>
          <p className="un-nota" style={{ marginTop: 0 }}>O contrato de franquia desta unidade ainda não está no Acordo.</p>
          <div className="un-acoes">
            <button type="button" className="un-bt" disabled={mut.isPending} onClick={() => mut.mutate()}>
              {mut.isPending ? "Enviando…" : "Solicitar ao M4 Acordo"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function SecFranquia({ u }: { u: UnidadeFicha; marca?: MarcaFicha }) {
  const fn = useServerFn(novoContrato);
  const salvar = useSalvar(fn, "Contrato guardado. O anterior fica no histórico.");
  const atual = contratoAtual(u.contratos);
  // Royalties e fundo são de cada unidade (Gustavo 09/12): sem «padrão da marca»; renovar parte do contrato atual.
  const base = atual ?? { royaltiesTipo: null, royaltiesValor: null, fundoTipo: null, fundoValor: null };
  const [f, setF] = useState({
    inicio: "",
    ate: "",
    rt: base.royaltiesTipo,
    rv: paraCampo(base.royaltiesValor),
    rd: "",
    ft: base.fundoTipo,
    fv: paraCampo(base.fundoValor),
    fd: "",
    ri: "IGP-M",
    rm: "",
  });
  const antigos = [...u.contratos].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(1);
  return (
    <>
      <ContratoNoAcordo u={u} />
      <section className="m4c-caixa">
        <h2>Contrato que vale</h2>
        {atual ? (
          <dl className="un-dl">
            <dt>Vigência</dt>
            <dd>
              {fmtData(atual.inicio)} a {fmtData(atual.ate)}
            </dd>
            <dt>Royalties</dt>
            <dd>
              {textoValor(atual.royaltiesTipo, atual.royaltiesValor)}
              {atual.royaltiesDia ? ` · vence dia ${atual.royaltiesDia}` : ""}
            </dd>
            <dt>Fundo de propaganda</dt>
            <dd>
              {textoValor(atual.fundoTipo, atual.fundoValor)}
              {atual.fundoDia ? ` · vence dia ${atual.fundoDia}` : ""}
            </dd>
            <dt>Reajuste</dt>
            <dd>{atual.reajusteIndice ? `${atual.reajusteIndice}${atual.reajusteMes ? ` · mês ${atual.reajusteMes}` : ""}` : "—"}</dd>
          </dl>
        ) : (
          <p className="un-nota" style={{ marginTop: 0 }}>
            Nenhum contrato guardado ainda.

          </p>
        )}
        {antigos.length > 0 && (
          <details className="un-hist">
            <summary>Contratos anteriores ({antigos.length})</summary>
            {antigos.map((c) => (
              <p key={c.id}>
                {fmtData(c.inicio)} a {fmtData(c.ate)} · royalties {textoValor(c.royaltiesTipo, c.royaltiesValor)} · fundo {textoValor(c.fundoTipo, c.fundoValor)}
              </p>
            ))}
          </details>
        )}
      </section>
      <section className="m4c-caixa">
        <h2>{atual ? "Renovar ou registrar contrato novo" : "Registrar o contrato"}</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>
          {atual ? "Já vem com os valores do contrato atual; ajuste para o que foi assinado." : "Os valores que estão no contrato assinado desta unidade."}
        </p>
        <div className="un-f">
          <Campo rot="Início">
            <input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
          </Campo>
          <Campo rot="Até">
            <input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />
          </Campo>
          <Campo rot="Royalties">
            <ValorTipo tipo={f.rt} valor={f.rv} set={(t, v) => setF({ ...f, rt: t, rv: v })} />
          </Campo>
          <Campo rot="Dia de vencimento dos royalties">
            <input inputMode="numeric" value={f.rd} onChange={(e) => setF({ ...f, rd: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
          </Campo>
          <Campo rot="Fundo de publicidade e propaganda">
            <ValorTipo tipo={f.ft} valor={f.fv} set={(t, v) => setF({ ...f, ft: t, fv: v })} />
          </Campo>
          <Campo rot="Dia de vencimento do fundo">
            <input inputMode="numeric" value={f.fd} onChange={(e) => setF({ ...f, fd: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
          </Campo>
          <Campo rot="Índice de reajuste">
            <select value={f.ri} onChange={(e) => setF({ ...f, ri: e.target.value })}>
              {["IGP-M", "IPCA", "INPC", "Sem reajuste"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Campo>
          <Campo rot="Mês do reajuste (1 a 12)">
            <input inputMode="numeric" value={f.rm} onChange={(e) => setF({ ...f, rm: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
          </Campo>
        </div>
        <div className="un-acoes">
          <button
            type="button"
            className="un-bt"
            disabled={salvar.isPending}
            onClick={() =>
              salvar.mutate({
                unidadeId: u.id,
                inicio: f.inicio || null,
                ate: f.ate || null,
                royaltiesTipo: f.rt,
                royaltiesValor: numOuNulo(f.rv),
                royaltiesDia: f.rd ? Number(f.rd) : null,
                fundoTipo: f.ft,
                fundoValor: numOuNulo(f.fv),
                fundoDia: f.fd ? Number(f.fd) : null,
                reajusteIndice: f.ri,
                reajusteMes: f.rm ? Number(f.rm) : null,
              } as never)
            }
          >
            {salvar.isPending ? "Guardando…" : "Guardar contrato"}
          </button>
        </div>
      </section>
    </>
  );
}

function SeloSistema({ nome, t = 40 }: { nome: string | null; t?: number }) {
  const { sistemas } = useFichasComuns();
  const logo = logoDoSistema(nome, sistemas);
  if (logo)
    return (
      <span className="un-banco un-banco--logo" style={{ width: t, height: t, padding: 3 }}>
        <img src={logo} alt="" />
      </span>
    );
  return (
    <span className="un-banco" aria-hidden="true" style={{ width: t, height: t, fontSize: Math.round(t * 0.36), background: "var(--marinho, #0f2e3d)", color: "var(--creme, #f4f1ea)" }}>
      {(nome ?? "?").slice(0, 2).toUpperCase()}
    </span>
  );
}

function SecSistema({ u }: { u: UnidadeFicha }) {
  const fn = useServerFn(novoSistema);
  const salvar = useSalvar(fn, "Troca de sistema registrada.");
  const atual = sistemaAtual(u.sistemas);
  /** Discreto (Gustavo 10/12, proposta A): «Trocar sistema» ao lado do sistema atual, abre no mesmo cartão. */
  const [aberto, setAberto] = useState(false);
  const { sistemas } = useFichasComuns();
  const outros = [...sistemas.map((x) => x.n).filter((x) => x !== atual?.sistema), "Outro"];
  const [f, setF] = useState({ sistema: outros[0] as string, outro: "", desde: "", filial: "" });
  const fechar = () => {
    setAberto(false);
    setF({ sistema: outros[0], outro: "", desde: "", filial: "" });
  };
  const lista = [...u.sistemas].sort((a, b) => (b.desde ?? "").localeCompare(a.desde ?? "") || b.criadoEm.localeCompare(a.criadoEm));
  return (
    <>
      <section className="m4c-caixa">
        <h2>Sistema que vale hoje</h2>
        <div className="un-ln" style={{ borderTop: 0 }}>
          <SeloSistema nome={atual?.sistema ?? null} t={48} />
          <span className="un-tx">
            <b>{atual?.sistema ?? "Nenhum"}</b>
            {atual && (
              <small>
                desde {atual.desde ? fmtData(atual.desde) : "data não informada"}
                {atual.filial ? ` · filial ${atual.filial}` : ""}
              </small>
            )}
          </span>
          {!aberto && (
            <button type="button" className="un-bt-cl" onClick={() => { setF({ sistema: outros[0], outro: "", desde: "", filial: "" }); setAberto(true); }}>
              {atual ? "Trocar sistema" : "Informar sistema"}
            </button>
          )}
        </div>
        {aberto && (
          <>
            <div className="un-f" style={{ marginTop: 12 }}>
              <div className="un-c un-c--largo">
                {atual ? "Trocar para" : "Sistema"}
                <div className="un-bancos-grade" style={{ marginTop: 6 }}>
                  {outros.map((x) => (
                    <button key={x} type="button" className={f.sistema === x ? "on" : ""} aria-pressed={f.sistema === x} onClick={() => setF({ ...f, sistema: x })}>
                      <SeloSistema nome={x === "Outro" ? "+" : x} t={40} />
                      <b>{x}</b>
                    </button>
                  ))}
                </div>
              </div>
              {f.sistema === "Outro" && (
                <Campo rot="Nome do sistema">
                  <input value={f.outro} onChange={(e) => setF({ ...f, outro: e.target.value })} />
                </Campo>
              )}
              <Campo rot="Vale a partir de">
                <input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} />
              </Campo>
              <Campo rot="Código da filial no sistema">
                <input value={f.filial} onChange={(e) => setF({ ...f, filial: e.target.value })} />
              </Campo>
            </div>
            <p className="un-nota">
              A troca vale a partir da data e muda as integrações só desta unidade.{atual ? ` O ${atual.sistema} fica no histórico.` : ""}
            </p>
            <div className="un-acoes">
              <button type="button" className="un-bt-cl" onClick={fechar}>
                Cancelar
              </button>
              <button
                type="button"
                className="un-bt"
                disabled={salvar.isPending || !f.desde || (f.sistema === "Outro" && !f.outro.trim())}
                onClick={() =>
                  salvar.mutate({ unidadeId: u.id, sistema: f.sistema === "Outro" ? f.outro.trim() : f.sistema, desde: f.desde, filial: f.filial || null } as never, { onSuccess: fechar })
                }
              >
                Registrar troca
              </button>
            </div>
          </>
        )}
        {lista.length > 1 && (
          <details className="un-hist">
            <summary>Histórico ({lista.length})</summary>
            {lista.map((s) => (
              <p key={s.id}>
                {s.sistema} · desde {s.desde ? fmtData(s.desde) : "—"}
              </p>
            ))}
          </details>
        )}
      </section>

    </>
  );
}

function SecBanco({ u }: { u: UnidadeFicha }) {
  const fn = useServerFn(salvarConta);
  const salvar = useSalvar(fn, "Conta salva.");
  const vazio: Omit<ContaUnidade, "id"> & { id: string | null } = { id: null, bancoCodigo: null, agencia: null, conta: null, pixTipo: null, pix: null, uso: "Recebe e paga", ativa: true };
  const [f, setF] = useState(vazio);
  /** Recolhido (Gustavo 10/12): só o título; abre ao clicar, ou sozinho ao Editar uma conta. */
  const [aberto, setAberto] = useState(false);
  const fechar = () => { setF(vazio); setAberto(false); };
  /** Regra (Gustavo 10/12): trocar ou tirar uma conta só depois de adicionar outra — a unidade nunca fica sem conta. */
  const total = u.contas.length + (u.entidade?.conexoes.length ?? 0);
  const unica = total <= 1;
  const { bancos } = useFichasComuns();
  const enviar = (c: typeof f) => salvar.mutate({ ...c, unidadeId: u.id } as never, { onSuccess: fechar });
  return (
    <>
      <section className="m4c-caixa">
        <h2>Contas</h2>
        {u.entidade?.conexoes.map((c) => (
          <div key={c.banco} className="un-ln">
            <SeloBanco cod={bancoPeloNome(c.banco, bancos)?.cod ?? null} nome={c.banco} />
            <span className="un-tx">
              <b>{c.banco}</b>
              {c.contas.map((k) => (
                <small key={`${k.agencia}-${k.numero}`} className="un-num">
                  Ag. {k.agencia ?? "—"} · Conta {k.numero ?? "—"}
                </small>
              ))}
              <small>
                Vem do M4 Contas{c.ultimaSync ? ` · extrato lido em ${fmtData(c.ultimaSync.slice(0, 10))}` : ""}
              </small>
            </span>
          </div>
        ))}
        {u.contas.length === 0 && !u.entidade?.conexoes.length && <p className="un-nota" style={{ marginTop: 0 }}>Nenhuma conta cadastrada.</p>}
        {unica && u.contas.length === 1 && <p className="un-nota">Para trocar ou tirar esta conta, adicione outra antes.</p>}
        {u.contas.map((c) => (
          <div key={c.id} className="un-ln">
            <SeloBanco cod={c.bancoCodigo} />
            <span className="un-tx">
              <b>{nomeDoBanco(c.bancoCodigo, bancos)}</b>
              <small>
                Ag. {c.agencia ?? "—"} · Conta {c.conta ?? "—"}
                {c.pix ? ` · Pix (${PIX_TIPOS.find((p) => p.k === c.pixTipo)?.n ?? "chave"}) ${c.pix}` : ""}
                {c.uso ? ` · ${c.uso}` : ""}
              </small>
            </span>
            {!unica && (
              <>
                <button type="button" className="un-bt-cl" onClick={() => { setF(c); setAberto(true); }}>
                  Editar
                </button>
                <button type="button" className="un-bt-cl" onClick={() => enviar({ ...c, ativa: false })}>
                  Tirar
                </button>
              </>
            )}
          </div>
        ))}
      </section>
      <section className="m4c-caixa">
        <button type="button" className="un-man-abre" aria-expanded={aberto} onClick={() => (aberto ? fechar() : setAberto(true))}>
          <h2 style={{ margin: 0 }}>{f.id ? "Editar conta" : "Adicionar conta"}</h2>
          <ChevronDown aria-hidden="true" className={aberto ? "on" : ""} />
        </button>
        {aberto && (
        <>
        <div className="un-f" style={{ marginTop: 10 }}>
          <EscolhaBanco key={f.id ?? "novo"} valor={f.bancoCodigo} set={(cod) => setF({ ...f, bancoCodigo: cod })} />
          <Campo rot="Agência">
            <input value={f.agencia ?? ""} onChange={(e) => setF({ ...f, agencia: e.target.value || null })} />
          </Campo>
          <Campo rot="Conta">
            <input value={f.conta ?? ""} onChange={(e) => setF({ ...f, conta: e.target.value || null })} />
          </Campo>
          <Campo rot="Tipo da chave Pix">
            <select value={f.pixTipo ?? ""} onChange={(e) => setF({ ...f, pixTipo: e.target.value || null })}>
              <option value="">Sem Pix</option>
              {PIX_TIPOS.map((p) => (
                <option key={p.k} value={p.k}>
                  {p.n}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rot="Chave Pix">
            <input value={f.pix ?? ""} onChange={(e) => setF({ ...f, pix: e.target.value || null })} disabled={!f.pixTipo} />
          </Campo>
          <Campo rot="Uso">
            <select value={f.uso ?? ""} onChange={(e) => setF({ ...f, uso: e.target.value || null })}>
              {["Recebe e paga", "Só recebe", "Só paga"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Campo>
        </div>
        <div className="un-acoes">
          <button type="button" className="un-bt-cl" onClick={fechar}>
            Cancelar
          </button>
          <button type="button" className="un-bt" disabled={salvar.isPending || !f.bancoCodigo} onClick={() => enviar(f)}>
            {f.id ? "Salvar conta" : "Adicionar conta"}
          </button>
        </div>
        </>
        )}
      </section>
    </>
  );
}

function LogoAgregador({ a, t = 36 }: { a?: AgregadorCatalogo; t?: number }) {
  if (a?.logo)
    return (
      <span className="un-banco un-banco--logo" style={{ width: t, height: t, padding: 4 }}>
        <img src={a.logo} alt="" />
      </span>
    );
  return (
    <span className="un-banco" aria-hidden="true" style={{ width: t, height: t, fontSize: Math.round(t * 0.36), background: "var(--marinho, #0f2e3d)", color: "var(--creme, #f4f1ea)" }}>
      {(a?.nome ?? "?").slice(0, 2).toUpperCase()}
    </span>
  );
}

/**
 * Só os agregadores que a unidade aceita; os outros entram por «Adicionar agregador» (Gustavo 10/12).
 * Catálogo, logos e planos: banco (0196). «Tirar» desliga (ativo = false) e guarda os dados — nada é apagado.
 */
function SecAgregadores({ u, catalogo }: { u: UnidadeFicha; catalogo: AgregadorCatalogo[] }) {
  const [novo, setNovo] = useState<string | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const ativos = catalogo.filter((a) => u.agregadores.some((x) => x.agregador === a.key && x.ativo));
  const livres = catalogo.filter((a) => !ativos.includes(a) && a.key !== novo);
  const cat = (k: string) => catalogo.find((a) => a.key === k);
  return (
    <div className="un-col">
      {ativos.length === 0 && !novo && <p className="un-nota" style={{ margin: 0 }}>Esta unidade não aceita nenhum agregador.</p>}
      {ativos.map((a) => (
        <BlocoAgregador key={a.key} u={u} a={a} atual={u.agregadores.find((x) => x.agregador === a.key)} />
      ))}
      {novo && cat(novo) && (
        <BlocoAgregador key={"novo-" + novo} u={u} a={cat(novo)!} atual={u.agregadores.find((x) => x.agregador === novo)} novo aoSair={() => setNovo(null)} />
      )}
      {!novo && livres.length > 0 && (
        <section className="m4c-caixa">
          <button type="button" className="un-man-abre" aria-expanded={escolhendo} onClick={() => setEscolhendo((x) => !x)}>
            <h2 style={{ margin: 0 }}>Adicionar agregador</h2>
            <ChevronDown aria-hidden="true" className={escolhendo ? "on" : ""} />
          </button>
          {escolhendo && (
            <div className="un-bancos" style={{ marginTop: 12 }}>
              <div className="un-bancos-grade">
                {livres.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => {
                      setNovo(a.key);
                      setEscolhendo(false);
                    }}
                  >
                    <LogoAgregador a={a} t={44} />
                    <b>{a.nome}</b>
                    {a.site && <small>{a.site}</small>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
      <p className="un-nota">Planos do site de cada agregador (dezembro de 2026). O que vale é o contrato da academia.</p>
    </div>
  );
}

function BlocoAgregador({ u, a, atual, novo, aoSair }: { u: UnidadeFicha; a: AgregadorCatalogo; atual?: AgregadorUnidade; novo?: boolean; aoSair?: () => void }) {
  const planos = a.planos;
  const fn = useServerFn(salvarAgregador);
  const salvar = useSalvar(fn, `${a.nome} salvo.`);
  const [f, setF] = useState({
    plano: atual?.plano ?? "",
    codigo: atual?.codigo ?? "",
    valor: paraCampo(atual?.valorCheckin ?? null),
    teto: atual?.tetoCheckins == null ? "" : String(atual.tetoCheckins),
    gratis: atual?.primeiraVisitaGratis == null ? "" : atual.primeiraVisitaGratis ? "sim" : "nao",
  });
  const gravar = (ativo: boolean) =>
    salvar.mutate(
      {
        unidadeId: u.id,
        agregador: a.key,
        ativo,
        plano: f.plano || null,
        codigo: f.codigo || null,
        valorCheckin: numOuNulo(f.valor),
        tetoCheckins: f.teto ? Number(f.teto) : null,
        primeiraVisitaGratis: f.gratis === "" ? null : f.gratis === "sim",
      } as never,
      { onSuccess: () => aoSair?.() },
    );
  return (
    <section className="m4c-caixa">
      <div className="un-ln" style={{ borderTop: 0, paddingTop: 0 }}>
        <LogoAgregador a={a} />
        <span className="un-tx">
          <b>{a.nome}</b>
          <small>{novo ? "Novo nesta unidade" : "A unidade aceita"}</small>
        </span>
      </div>
      <div className="un-f">
        <Campo rot="Plano">
          <select value={f.plano} onChange={(e) => setF({ ...f, plano: e.target.value })}>
            <option value="">Escolha o plano</option>
            {planos.map((p) => (
              <option key={p}>{p}</option>
            ))}
            {f.plano && !planos.includes(f.plano) && <option value={f.plano}>{f.plano} (outro)</option>}
          </select>
        </Campo>
        <Campo rot="Código da unidade no agregador">
          <input value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} />
        </Campo>
        <Campo rot="Valor por check-in (R$)">
          <input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
        </Campo>
        <Campo rot="Teto de check-ins pagos por mês">
          <input inputMode="numeric" value={f.teto} onChange={(e) => setF({ ...f, teto: e.target.value.replace(/\D/g, "") })} />
        </Campo>
        <Campo rot="Primeira visita grátis">
          <select value={f.gratis} onChange={(e) => setF({ ...f, gratis: e.target.value })}>
            <option value="">Não informado</option>
            <option value="sim">Ligada</option>
            <option value="nao">Desligada</option>
          </select>
        </Campo>
      </div>
      <div className="un-acoes">
        {novo ? (
          <button type="button" className="un-bt-cl" onClick={aoSair}>
            Cancelar
          </button>
        ) : (
          <button type="button" className="un-bt-cl" disabled={salvar.isPending} onClick={() => gravar(false)}>
            Tirar
          </button>
        )}
        <button type="button" className={novo ? "un-bt" : "un-bt-cl"} disabled={salvar.isPending} onClick={() => gravar(true)}>
          {novo ? `Adicionar ${a.nome}` : `Salvar ${a.nome}`}
        </button>
      </div>
    </section>
  );
}

/* ── Horário de funcionamento (0197) ───────────────────────────────────────── */

type Modo = "fechada" | "24h" | "faixa";
type LinhaDia = { modo: Modo; abre: string; fecha: string };

const hojeSP = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function paraLinhas(faixas: Faixa[]): Record<number, LinhaDia> {
  const l: Record<number, LinhaDia> = {};
  for (let d = 0; d < 7; d++) {
    const f = faixas.filter((x) => x.dia === d).sort((a, b) => a.abre.localeCompare(b.abre));
    if (!f.length) l[d] = { modo: "fechada", abre: "06:00", fecha: "22:00" };
    else if (f[0].abre === "00:00" && f.at(-1)!.fecha === "24:00" && f.length === 1) l[d] = { modo: "24h", abre: "06:00", fecha: "22:00" };
    else l[d] = { modo: "faixa", abre: f[0].abre, fecha: f.at(-1)!.fecha };
  }
  return l;
}

function paraFaixas(l: Record<number, LinhaDia>): Faixa[] {
  return Object.entries(l).flatMap(([d, x]) =>
    x.modo === "fechada" ? [] : [{ dia: Number(d), abre: x.modo === "24h" ? "00:00" : x.abre, fecha: x.modo === "24h" ? "24:00" : x.fecha }],
  );
}

/**
 * Horário de funcionamento como dado (Gustavo 10/12): é dele que o M4 Equipe monta a escala. Mostra o que
 * vale hoje; «Mudar horário» abre a semana e grava uma VERSÃO nova a partir de uma data (a anterior fica).
 */
/**
 * Redes sociais da unidade (0307, 15/12/2026). Mora AQUI para que o resto herde: o site público («Nossas
 * academias») e o crachá leem o @ desta ficha — mudou aqui, muda lá. Rede vazia = a unidade não tem.
 */
function RedesUnidade({ u }: { u: UnidadeFicha }) {
  const fn = useServerFn(salvarRedes);
  const salvar = useSalvar(fn, "Redes sociais salvas.");
  const inicial = () => Object.fromEntries(REDES_SOCIAIS.map((r) => [r.k, u.redes[r.k] ?? ""])) as Record<RedeSocial, string>;
  const [v, setV] = useState(inicial);
  useEffect(() => setV(inicial()), [u]); // eslint-disable-line react-hooks/exhaustive-deps
  const mudou = REDES_SOCIAIS.some((r) => normalizarRede(r.k, v[r.k]) !== (u.redes[r.k] ?? null));
  return (
    <section className="m4c-caixa">
      <div className="un-ln" style={{ borderTop: 0, paddingTop: 0 }}>
        <span className="un-tx">
          <b>Redes sociais</b>
          <small>O site e o crachá usam estas — mudou aqui, muda lá.</small>
        </span>
      </div>
      <div className="un-f">
        {REDES_SOCIAIS.map((r) => {
          const norm = normalizarRede(r.k, v[r.k]);
          return (
            <Campo key={r.k} rot={r.n}>
              <input
                value={v[r.k]}
                placeholder={r.dica}
                inputMode={r.k === "whatsapp" ? "numeric" : undefined}
                onChange={(e) => setV({ ...v, [r.k]: e.target.value })}
              />
              {norm && (
                <small className="un-nota" style={{ margin: "4px 0 0" }}>
                  <a href={linkDaRede(r.k, norm)} target="_blank" rel="noreferrer">
                    {r.prefixo}
                    {norm}
                  </a>
                </small>
              )}
            </Campo>
          );
        })}
      </div>
      <div className="un-acoes">
        <button type="button" className="un-bt" disabled={salvar.isPending || !mudou} onClick={() => salvar.mutate({ unidadeId: u.id, redes: v } as never)}>
          {salvar.isPending ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </section>
  );
}

function HorarioUnidade({ u }: { u: UnidadeFicha }) {
  const fn = useServerFn(salvarHorario);
  const salvar = useSalvar(fn, "Horário salvo.");
  const hoje = hojeSP();
  const atual = horarioVigente(u.horarios, hoje);
  const futuras = u.horarios.filter((v) => (v.situacao ?? "aprovada") === "aprovada" && v.desde && v.desde > hoje).sort((a, b) => a.desde!.localeCompare(b.desde!));
  const pendentes = horariosPendentes(u.horarios);
  const fDecidir = useServerFn(decidirHorario);
  const decidir = useSalvar(fDecidir, "Horário decidido.");
  const [aberto, setAberto] = useState(false);
  const [l, setL] = useState(() => paraLinhas(atual?.faixas ?? []));
  const [desde, setDesde] = useState(hoje);
  const faixas = paraFaixas(l);
  const erro = erroFaixas(faixas);
  const abrir = () => {
    setL(paraLinhas(atual?.faixas ?? []));
    setDesde(hoje);
    setAberto(true);
  };
  const muda = (d: number, x: Partial<LinhaDia>) => setL({ ...l, [d]: { ...l[d], ...x } });
  return (
    <section className="m4c-caixa">
      <div className="un-ln" style={{ borderTop: 0, paddingTop: 0 }}>
        <span className="un-tx">
          <b>Horário de funcionamento</b>
          <small>
            {atual ? textoHorario(atual.faixas) : "Ainda não informado"}
            {atual?.desde ? ` · desde ${fmtData(atual.desde)}` : ""}
          </small>
          {futuras.map((v) => (
            <small key={v.id}>
              A partir de {fmtData(v.desde)}: {textoHorario(v.faixas)}
            </small>
          ))}
          {pendentes.map((v) => (
            <small key={v.id}>
              Proposto pelo gerente, aguarda o diretor: {textoHorario(v.faixas)}
              {v.desde ? ` · a partir de ${fmtData(v.desde)}` : ""}{" "}
              <button type="button" className="un-bt-cl" disabled={decidir.isPending} onClick={() => decidir.mutate({ unidadeId: u.id, versaoId: v.id, aprovar: false, motivo: null } as never)}>
                Recusar
              </button>{" "}
              <button type="button" className="un-bt-cl" disabled={decidir.isPending} onClick={() => decidir.mutate({ unidadeId: u.id, versaoId: v.id, aprovar: true, motivo: null } as never)}>
                Aprovar
              </button>
            </small>
          ))}
        </span>
        {!aberto && (
          <button type="button" className="un-bt-cl" onClick={abrir}>
            Mudar horário
          </button>
        )}
      </div>
      {aberto && (
        <>
          <div className="un-hor">
            {ORDEM_DIAS.map((d) => (
              <div key={d} className="un-hor-ln">
                <b>{DIAS[d]}</b>
                <select value={l[d].modo} onChange={(e) => muda(d, { modo: e.target.value as Modo })} aria-label={`${DIAS[d]}: como funciona`}>
                  <option value="faixa">Abre e fecha</option>
                  <option value="24h">24 horas</option>
                  <option value="fechada">Fechada</option>
                </select>
                {l[d].modo === "faixa" && (
                  <span className="un-hor-hs">
                    <input type="time" value={l[d].abre} onChange={(e) => muda(d, { abre: e.target.value })} aria-label={`${DIAS[d]}: abre`} />
                    <span>às</span>
                    <input type="time" value={l[d].fecha === "24:00" ? "23:59" : l[d].fecha} onChange={(e) => muda(d, { fecha: e.target.value })} aria-label={`${DIAS[d]}: fecha`} />
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="un-f" style={{ marginTop: 12 }}>
            <Campo rot="Vale a partir de">
              <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </Campo>
          </div>
          <p className="un-nota">{erro ?? `Fica assim: ${textoHorario(faixas)}. O horário anterior continua guardado para as escalas de antes dessa data.`}</p>
          <div className="un-acoes">
            <button type="button" className="un-bt-cl" onClick={() => setAberto(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="un-bt"
              disabled={salvar.isPending || !!erro || !desde}
              onClick={() => salvar.mutate({ unidadeId: u.id, desde, faixas } as never, { onSuccess: () => setAberto(false) })}
            >
              Salvar horário
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/* ── Marcas (Configurações › Empresas e marcas, 13/12/2026) ─────────────────── */

/** A lista de marcas e «Nova marca». Morava numa aba de Unidades; a marca é cadastro de empresa, não de unidade. */
export function MarcasM4() {
  const q = useQuery({ queryKey: CHAVE, queryFn: () => listarUnidades() });
  if (q.isLoading) return <p className="un-nota">Carregando as marcas…</p>;
  if (q.error || !q.data) return <p className="un-nota">Não consegui ler as marcas: {(q.error as Error | null)?.message ?? "sem resposta"}.</p>;
  return (
    <div className="un-col">
      <NovaMarca />
      {q.data.marcas.map((m) => (
        <FichaMarca key={`${m.marcaId}:${m.empresaId ?? ""}`} m={m} />
      ))}
      <p className="un-nota">Toda academia é marca + nome: a academia nova se abre em Configurações › Unidades, dentro da marca. A M4 não entra aqui: ela é a gestora.</p>
    </div>
  );
}

function NovaMarca() {
  const qc = useQueryClient();
  const criar = useServerFn(criarMarca);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const endereco = idDaMarca(nome);
  const m = useMutation({
    mutationFn: () => criar({ data: { nome: nome.trim() } }),
    onSuccess: () => {
      toast.success(`Marca ${nome.trim()} criada. Abra a ficha dela para completar; a primeira academia se abre em Unidades.`);
      qc.invalidateQueries({ queryKey: CHAVE });
      setAberto(false); setNome("");
    },
    onError: (e: Error) => toast.error(e.message || "Não consegui criar a marca"),
  });
  if (!aberto)
    return (
      <button type="button" className="un-bt-cl" onClick={() => setAberto(true)} style={{ justifySelf: "end", display: "inline-flex", alignItems: "center", gap: 6 }}>
        <Plus aria-hidden="true" size={15} /> Nova marca
      </button>
    );
  return (
    <form
      style={{ background: "var(--card, #fff)", border: "1px solid rgba(15, 46, 61, 0.12)", borderRadius: 14, padding: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "end" }}
      onSubmit={(e) => { e.preventDefault(); if (nome.trim().length >= 2 && endereco.length >= 2) m.mutate(); }}
    >
      <label className="un-c">
        Nome da marca
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Gaviões" autoFocus />
        <small style={{ fontWeight: 500 }}>Endereço: <b>/{endereco || "…"}/</b> (não muda depois)</small>
      </label>
      <span style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="un-bt" disabled={m.isPending || nome.trim().length < 2 || endereco.length < 2}>
          {m.isPending ? "Criando…" : "Criar marca"}
        </button>
        <button type="button" className="un-bt-cl" onClick={() => setAberto(false)}>Cancelar</button>
      </span>
    </form>
  );
}

/* ── Marca ─────────────────────────────────────────────────────────────────── */

function FichaMarca({ m }: { m: MarcaFicha }) {
  const fn = useServerFn(salvarMarca);
  const salvar = useSalvar(fn, `${m.nome} salva.`);
  const [f, setF] = useState({
    ...m,
    cnpj: m.cnpj ? formatarCnpj(m.cnpj) : "",
    matrizCnpj: m.matrizCnpj ? formatarCnpj(m.matrizCnpj) : "",
    sedeCep: m.sedeCep ? m.sedeCep.replace(/^(\d{5})(\d{3})$/, "$1-$2") : "",
  });
  /** Recolhida (Gustavo 10/12): só símbolo e nome; abre ao clicar, com o manual dentro. */
  const [aberta, setAberta] = useState(false);
  const t = (
    k:
      | "razaoSocial" | "cnpj" | "site"
      | "sedeCep" | "sedeLogradouro" | "sedeNumero" | "sedeComplemento" | "sedeBairro" | "sedeCidade" | "sedeUf"
      | "matrizRazaoSocial" | "matrizCnpj" | "contatoNome" | "contatoEmail" | "contatoTelefone",
  ) => ({
    value: f[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }),
  });
  return (
      <section className="m4c-caixa">
        <button type="button" className="un-man-abre" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
          <span className="un-marca-tp" style={{ margin: 0 }}>
            <SimboloMarca marca={m} nome={m.nome} />
            <span className="un-tx">
              <b>{m.nome}</b>
              <small>
                {m.relacao === "franqueadora" ? "Franqueadora" : m.relacao === "propria" ? "Marca própria" : "Sem academia ainda"} · {m.unidades} {m.unidades === 1 ? "academia" : "academias"}
              </small>
            </span>
          </span>
          <ChevronDown aria-hidden="true" className={aberta ? "on" : ""} />
        </button>
        {aberta && (
        <>
        <div className="un-f" style={{ marginTop: 14 }}>
          {/* A relação é da franquia (cliente × marca, 0262): marca ainda sem cliente não tem. */}
          {m.empresaId && (
            <Campo rot="Relação">
              <select value={f.relacao ?? "franqueadora"} onChange={(e) => setF({ ...f, relacao: e.target.value as "franqueadora" | "propria" })}>
                <option value="franqueadora">Franqueadora (somos franqueados)</option>
                <option value="propria">Marca própria</option>
              </select>
            </Campo>
          )}
          <Campo rot="Razão social da franqueadora">
            <input {...t("razaoSocial")} />
          </Campo>
          <Campo rot="CNPJ">
            <input {...t("cnpj")} inputMode="numeric" />
          </Campo>
          <Campo rot="Site">
            <input {...t("site")} />
          </Campo>
        </div>
        {/* O «Contato» virou três partes (Gustavo 10/12, 0202): sede, matriz e contato. */}
        <span className="un-man-rot" style={{ display: "block", marginTop: 14 }}>Sede da franqueadora</span>
        <div className="un-f">
          <Campo rot="CEP">
            <input {...t("sedeCep")} inputMode="numeric" placeholder="00000-000" />
          </Campo>
          <Campo rot="Logradouro" largo>
            <input {...t("sedeLogradouro")} />
          </Campo>
          <Campo rot="Número">
            <input {...t("sedeNumero")} />
          </Campo>
          <Campo rot="Complemento">
            <input {...t("sedeComplemento")} />
          </Campo>
          <Campo rot="Bairro">
            <input {...t("sedeBairro")} />
          </Campo>
          <Campo rot="Cidade">
            <input {...t("sedeCidade")} />
          </Campo>
          <Campo rot="UF">
            <input {...t("sedeUf")} maxLength={2} />
          </Campo>
        </div>
        <span className="un-man-rot" style={{ display: "block", marginTop: 14 }}>Empresa matriz do grupo</span>
        <div className="un-f">
          <Campo rot="Razão social" largo>
            <input {...t("matrizRazaoSocial")} />
          </Campo>
          <Campo rot="CNPJ">
            <input {...t("matrizCnpj")} inputMode="numeric" />
          </Campo>
        </div>
        <span className="un-man-rot" style={{ display: "block", marginTop: 14 }}>Contato</span>
        <div className="un-f">
          <Campo rot="Nome">
            <input {...t("contatoNome")} />
          </Campo>
          <Campo rot="E-mail">
            <input {...t("contatoEmail")} type="email" />
          </Campo>
          <Campo rot="Telefone">
            <input {...t("contatoTelefone")} inputMode="tel" />
          </Campo>
        </div>
        {m.contato && <p className="un-nota">Anotação antiga, guardada: {m.contato}</p>}
        <p className="un-nota">Royalties e fundo de propaganda ficam no contrato de cada academia, na parte Franquia.</p>
        <div className="un-acoes">
          <button
            type="button"
            className="un-bt"
            disabled={salvar.isPending}
            onClick={() =>
              salvar.mutate({
                empresaId: m.empresaId,
                marcaId: m.marcaId,
                cor: f.cor,
                relacao: m.empresaId ? (f.relacao ?? "franqueadora") : null,
                razaoSocial: f.razaoSocial || null,
                cnpj: f.cnpj || null,
                site: f.site || null,
                sedeCep: f.sedeCep || null,
                sedeLogradouro: f.sedeLogradouro || null,
                sedeNumero: f.sedeNumero || null,
                sedeComplemento: f.sedeComplemento || null,
                sedeBairro: f.sedeBairro || null,
                sedeCidade: f.sedeCidade || null,
                sedeUf: f.sedeUf || null,
                matrizRazaoSocial: f.matrizRazaoSocial || null,
                matrizCnpj: f.matrizCnpj || null,
                contatoNome: f.contatoNome || null,
                contatoEmail: f.contatoEmail || null,
                contatoTelefone: f.contatoTelefone || null,
                padraoAConferir: m.padraoAConferir,
                slogan: m.slogan,
              } as never)
            }
          >
            Salvar marca
          </button>
        </div>
        <ManualDaMarca m={m} />
        </>
        )}
      </section>
  );
}

function ManualDaMarca({ m }: { m: MarcaFicha }) {
  const qc = useQueryClient();
  const preparar = useServerFn(prepararManualPdf);
  const registrar = useServerFn(registrarManualPdf);
  const abrir = useServerFn(abrirManualPdf);
  const [enviando, setEnviando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const man = m.manual;
  const grupos = [...new Set((man?.cores ?? []).map((c) => c.grupo))];

  async function enviar(arq: File) {
    if (arq.type !== "application/pdf") return toast.error("O manual precisa ser um PDF.");
    setEnviando(true);
    try {
      const { path, token } = await preparar({ data: { marcaId: m.marcaId } });
      const { error } = await supabase.storage.from("marcas-manuais").uploadToSignedUrl(path, token, arq, { contentType: "application/pdf" });
      if (error) throw new Error(error.message);
      await registrar({ data: { marcaId: m.marcaId, path } });
      toast.success("Manual guardado.");
      void qc.invalidateQueries({ queryKey: CHAVE });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="un-man-dentro">
      <button type="button" className="un-man-abre" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        <h2 style={{ margin: 0 }}>Manual da marca</h2>
        <ChevronDown aria-hidden="true" className={aberto ? "on" : ""} />
      </button>
      {aberto && (
      <>
      <div className="un-man-tp" style={{ marginTop: 10 }}>
        <span className="un-tx">
          <small>{man?.versao ?? "Nenhum resumo guardado"}</small>
        </span>
        <span className="un-acoes" style={{ marginTop: 0 }}>
          {m.temManualPdf && (
            <button
              type="button"
              className="un-bt"
              onClick={async () => {
                try {
                  const { url } = await abrir({ data: { marcaId: m.marcaId } });
                  window.open(url, "_blank", "noopener");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                }
              }}
            >
              Abrir o PDF
            </button>
          )}
          <label className="un-bt-cl" aria-disabled={enviando}>
            {enviando ? "Enviando…" : m.temManualPdf ? "Trocar o PDF" : "Enviar o PDF"}
            <input type="file" accept="application/pdf" hidden disabled={enviando} onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
          </label>
        </span>
      </div>
      {!m.temManualPdf && <p className="un-nota">O PDF fica guardado só para quem administra o M4; não vai para o site.</p>}
      {man && (
        <div className="un-man">
          {grupos.map((g) => (
            <div key={g}>
              <span className="un-man-rot">Cores {g === "primária" ? "primárias" : g === "secundária" ? "secundárias" : "de sombreamento"}</span>
              <div className="un-cores">
                {man.cores!.filter((c) => c.grupo === g).map((c) => (
                  <span key={c.hex} className="un-cor">
                    <i style={{ background: c.hex }} aria-hidden="true" />
                    <b>{c.nome}</b>
                    <small className="un-num">{c.hex}</small>
                  </span>
                ))}
              </div>
            </div>
          ))}
          {!!man.fontes?.length && (
            <div>
              <span className="un-man-rot">Fontes</span>
              {man.fontes.map((x) => (
                <p key={x.nome} className="un-man-ln">
                  <b>{x.nome}</b> · {x.uso}
                </p>
              ))}
            </div>
          )}
          {!!man.slogans?.length && (
            <div>
              <span className="un-man-rot">Slogans</span>
              {man.slogans.map((x) => (
                <p key={x} className="un-man-ln">
                  «{x}»
                </p>
              ))}
            </div>
          )}
          {!!man.regras?.length && (
            <div>
              <span className="un-man-rot">Regras do logo</span>
              {man.regras.map((x) => (
                <p key={x} className="un-man-ln">
                  {x}
                </p>
              ))}
              {man.contato && <p className="un-man-ln">Marketing da franqueadora: {man.contato}</p>}
            </div>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
}
