import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  COLUNA_DO_CAMPO,
  documentosEsperados,
  REGIMES_IMOVEL,
  STATUS_IMOVEL,
  USOS_IMOVEL,
  enderecoEmLinha,
  faltandoImovel,
  nomeDoImovel,
  nomeDoRegime,
  nomeDoStatus,
  nomeDoUso,
  type ImovelFicha,
  type OrigemCampo,
  type RegimeImovel,
  type StatusImovel,
  type UsoImovel,
} from "@/lib/m4/imoveis";
import { listarImoveis, salvarImovel } from "@/lib/m4/imoveis.functions";
import { solicitarAoAcordo } from "@/lib/m4/solicitacoes.functions";

/**
 * Configurações › Unidades › <academia> › Imóveis (0207, ficha 0211). Gustavo 10/12/2026: «o imóvel é cadastrado
 * da página da unidade e já reflete no contas». Categoria + complemento do nome; o imóvel principal tem o
 * endereço da unidade; cada campo mostra de onde veio (digitado · lido do documento · conferido no Acordo).
 * O Contas escolhe o imóvel daqui; renomear aqui renomeia lá. Nada se apaga: imóvel que sai fica «Encerrado».
 */

type Form = Omit<ImovelFicha, "contas" | "acordo" | "pedidos" | "id" | "unidadeId" | "nome" | "uso" | "origens"> & { id: string | null; uso: UsoImovel | "" };

const vazio = (principal: boolean): Form => ({
  id: null,
  uso: "",
  complementoNome: null,
  principal,
  regime: null,
  status: null,
  proprietario: null,
  matricula: null,
  cartorio: null,
  iptuSql: null,
  areaTerrenoM2: null,
  areaConstruidaM2: null,
  areaUtilM2: null,
  vagas: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  uf: null,
  situacao: "ativo",
});

const ROTULO_ACORDO: Record<string, string> = {
  imovel_locacao: "Contrato de locação",
  imovel_iptu: "IPTU",
  imovel_condominio: "Condomínio",
  imovel_bts: "Built to suit",
  imovel_comodato: "Comodato",
  imovel_seguro: "Seguro do imóvel",
};

const m2 = (n: number | null) => (n == null ? null : `${n.toLocaleString("pt-BR")} m²`);
const paraCampo = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
const numOuNulo = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\./g, "").replace(",", ".")));
const cepFmt = (c: string | null) => (c && c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);

function textoResumo(i: ImovelFicha): string {
  return [nomeDoRegime(i.regime), nomeDoStatus(i.status), enderecoEmLinha(i) ?? "sem endereço"].filter(Boolean).join(" · ");
}

function Origem({ o, temValor }: { o: OrigemCampo | undefined; temValor: boolean }) {
  if (o && (o.fonte === "lido" || o.fonte === "conferido")) {
    const de = o.documento ? `do ${o.documento} · ` : "";
    return o.fonte === "conferido" ? <span className="un-org un-org--conf">{de}conferido</span> : <span className="un-org un-org--lido">{de}lido, a conferir</span>;
  }
  return <span className="un-org">{temValor ? "digitado" : "vazio — digitar"}</span>;
}

function Valor({ rot, valor, campo, origens }: { rot: string; valor: string | null; campo?: string; origens: ImovelFicha["origens"] }) {
  return (
    <div className="un-c" style={{ gap: 3 }}>
      {rot}
      <span className={valor ? "un-imv-val" : "un-imv-val un-imv-val--vazio"}>{valor ?? "—"}</span>
      {campo && <Origem o={origens[COLUNA_DO_CAMPO[campo] ?? campo]} temValor={!!valor} />}
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="m4c-caixa">
      <h2 style={{ marginTop: 0, fontSize: "1rem" }}>{titulo}</h2>
      <div className="un-f">{children}</div>
    </section>
  );
}

function LinhaAcordo({ i, sub, unidade }: { i: ImovelFicha; sub: string; unidade: string }) {
  const qc = useQueryClient();
  const pedir = useServerFn(solicitarAoAcordo);
  const n = i.acordo.filter((x) => x === sub).length;
  const pedido = i.pedidos.find((p) => p.subcategoria === sub);
  const mut = useMutation({
    mutationFn: () =>
      pedir({
        data: {
          unidadeId: i.unidadeId,
          subcategoria: sub,
          assunto: `${ROTULO_ACORDO[sub] ?? sub} · ${i.nome} de ${unidade}`,
          origem: "configuracoes",
          imovelId: i.id,
        },
      }),
    onSuccess: () => {
      toast.success("Pedido enviado ao M4 Acordo.");
      void qc.invalidateQueries({ queryKey: ["m4", "imoveis", i.unidadeId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui enviar o pedido"),
  });
  return (
    <div className="un-ln">
      <span className="un-tx">
        <b>{ROTULO_ACORDO[sub] ?? sub}</b>
        <small>
          {n > 0
            ? `M4 Acordo · ${n === 1 ? "1 documento" : `${n} documentos`}`
            : pedido
              ? `Solicitado em ${new Date(pedido.pedidoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, aguardando o Acordo`
              : "Ainda não está no M4 Acordo"}
        </small>
      </span>
      {n === 0 && !pedido && (
        <button type="button" className="un-bt-cl" disabled={mut.isPending} onClick={() => mut.mutate()}>
          {mut.isPending ? "Enviando…" : "Solicitar ao M4 Acordo"}
        </button>
      )}
    </div>
  );
}

function Ficha({ i, unidade, voltar, editar }: { i: ImovelFicha; unidade: string; voltar: () => void; editar: () => void }) {
  const o = i.origens;
  const esperados = documentosEsperados(i.regime);
  const outros = [...new Set(i.acordo)].filter((s) => !esperados.includes(s));
  return (
    <>
      <button type="button" className="un-volta" onClick={voltar}>
        <ChevronLeft aria-hidden="true" /> Imóveis de {unidade}
      </button>
      <section className="m4c-caixa un-imv-cab">
        <div>
          <h2 style={{ margin: 0 }}>
            {i.nome} {i.principal && <span className="un-imv-uso">Endereço principal</span>}
            {i.situacao === "encerrado" && <span className="un-imv-uso">Encerrado</span>}
          </h2>
          <p className="un-nota" style={{ marginTop: 4, marginBottom: 0 }}>{textoResumo(i)}</p>
        </div>
        <button type="button" className="un-bt-cl" onClick={editar}>
          Editar
        </button>
      </section>
      <Secao titulo="Identificação">
        <Valor rot="Categoria" valor={nomeDoUso(i.uso)} origens={o} />
        <Valor rot="Complemento do nome" valor={i.complementoNome} origens={o} />
      </Secao>
      <Secao titulo="Posse">
        <Valor rot="Regime" valor={nomeDoRegime(i.regime)} campo="regime" origens={o} />
        <Valor rot="Status" valor={nomeDoStatus(i.status)} origens={o} />
        <Valor rot="Proprietário" valor={i.proprietario} campo="proprietario" origens={o} />
      </Secao>
      <Secao titulo={i.principal ? "Endereço (é o endereço da unidade)" : "Endereço"}>
        <Valor rot="Logradouro e número" valor={[i.logradouro, i.numero].filter(Boolean).join(", ") || null} campo="logradouro" origens={o} />
        <Valor rot="Complemento" valor={i.complemento} campo="complemento" origens={o} />
        <Valor rot="Bairro" valor={i.bairro} campo="bairro" origens={o} />
        <Valor rot="CEP" valor={cepFmt(i.cep)} campo="cep" origens={o} />
        <Valor rot="Cidade / UF" valor={[i.cidade, i.uf].filter(Boolean).join(" / ") || null} campo="cidade" origens={o} />
      </Secao>
      <Secao titulo="Registro">
        <Valor rot="Matrícula" valor={i.matricula} campo="matricula" origens={o} />
        <Valor rot="Cartório" valor={i.cartorio} campo="cartorio" origens={o} />
        <Valor rot="Inscrição do IPTU" valor={i.iptuSql} campo="iptuSql" origens={o} />
      </Secao>
      <Secao titulo="Áreas">
        <Valor rot="Terreno" valor={m2(i.areaTerrenoM2)} campo="areaTerrenoM2" origens={o} />
        <Valor rot="Construída" valor={m2(i.areaConstruidaM2)} campo="areaConstruidaM2" origens={o} />
        <Valor rot="Útil" valor={m2(i.areaUtilM2)} campo="areaUtilM2" origens={o} />
        <Valor rot="Vagas" valor={i.vagas == null ? null : String(i.vagas)} campo="vagas" origens={o} />
      </Secao>
      <section className="m4c-caixa">
        <h2 style={{ marginTop: 0, fontSize: "1rem" }}>Documentos</h2>
        {!i.regime && (
          <p className="un-nota" style={{ marginTop: 0 }}>Escolha o regime em «Editar» para saber qual contrato de posse este imóvel precisa ter no Acordo.</p>
        )}
        {[...esperados, ...outros].map((s) => (
          <LinhaAcordo key={s} i={i} sub={s} unidade={unidade} />
        ))}
        {i.contas.some((c) => c.kind === "locacao") && (
          <div className="un-ln">
            <span className="un-tx">
              <b>Aluguel</b>
              <small>M4 Contas · cadastrado</small>
            </span>
          </div>
        )}
        {[...new Set(i.contas.filter((c) => c.kind === "iptu").map((c) => c.ano))].map((ano) => (
          <div key={ano} className="un-ln">
            <span className="un-tx">
              <b>IPTU {ano}</b>
              <small>M4 Contas · cadastrado</small>
            </span>
          </div>
        ))}
      </section>
    </>
  );
}

function Titulo({ children }: { children: React.ReactNode }) {
  return <h3 style={{ margin: "14px 0 6px", fontSize: "0.9rem", fontWeight: 700 }}>{children}</h3>;
}

function Formulario({ f, setF, temOutroPrincipal }: { f: Form; setF: (f: Form) => void; temOutroPrincipal: boolean }) {
  const t = (k: "complementoNome" | "cep" | "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "uf" | "iptuSql" | "proprietario" | "matricula" | "cartorio") => ({
    value: f[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value === "" ? null : e.target.value }),
  });
  const n = (k: "areaTerrenoM2" | "areaConstruidaM2" | "areaUtilM2") => ({
    inputMode: "decimal" as const,
    value: paraCampo(f[k]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: numOuNulo(e.target.value) }),
  });
  return (
    <>
      <Titulo>Identificação</Titulo>
      <div className="un-f">
        <label className="un-c">
          Categoria
          <select value={f.uso} onChange={(e) => setF({ ...f, uso: e.target.value as UsoImovel })}>
            <option value="" disabled>
              Escolha
            </option>
            {USOS_IMOVEL.map((u) => (
              <option key={u.k} value={u.k}>
                {u.n}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c">
          Complemento do nome (opcional)
          <input {...t("complementoNome")} placeholder="só se houver dois da mesma categoria" maxLength={60} />
        </label>
        <label className="un-chave un-c--largo">
          <input type="checkbox" checked={f.principal} onChange={(e) => setF({ ...f, principal: e.target.checked })} />
          Endereço principal da unidade{temOutroPrincipal && f.principal ? " — o principal de hoje passa a ser secundário" : ""}
        </label>
      </div>
      <Titulo>Posse</Titulo>
      <div className="un-f">
        <label className="un-c">
          Regime
          <select value={f.regime ?? ""} onChange={(e) => setF({ ...f, regime: (e.target.value || null) as RegimeImovel | null })}>
            <option value="">—</option>
            {REGIMES_IMOVEL.map((r) => (
              <option key={r.k} value={r.k}>
                {r.n}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c">
          Status
          <select value={f.status ?? ""} onChange={(e) => setF({ ...f, status: (e.target.value || null) as StatusImovel | null })}>
            <option value="">—</option>
            {STATUS_IMOVEL.map((r) => (
              <option key={r.k} value={r.k}>
                {r.n}
              </option>
            ))}
          </select>
        </label>
        <label className="un-c un-c--largo">
          Proprietário
          <input {...t("proprietario")} />
        </label>
      </div>
      <Titulo>{f.principal ? "Endereço — é o endereço da unidade (site e apontamentos leem daqui)" : "Endereço"}</Titulo>
      <div className="un-f">
        <label className="un-c">
          CEP
          <input {...t("cep")} inputMode="numeric" placeholder="00000-000" />
        </label>
        <label className="un-c">
          Logradouro
          <input {...t("logradouro")} />
        </label>
        <label className="un-c">
          Número
          <input {...t("numero")} />
        </label>
        <label className="un-c">
          Complemento
          <input {...t("complemento")} />
        </label>
        <label className="un-c">
          Bairro
          <input {...t("bairro")} />
        </label>
        <label className="un-c">
          Cidade
          <input {...t("cidade")} />
        </label>
        <label className="un-c">
          UF
          <input {...t("uf")} maxLength={2} />
        </label>
      </div>
      <Titulo>Registro</Titulo>
      <div className="un-f">
        <label className="un-c">
          Matrícula
          <input {...t("matricula")} placeholder="ou transcrição" />
        </label>
        <label className="un-c">
          Cartório
          <input {...t("cartorio")} placeholder="ex.: 9º Registro de Imóveis" />
        </label>
        <label className="un-c">
          Inscrição do IPTU (SQL)
          <input {...t("iptuSql")} placeholder="000.000.0000-0" />
        </label>
      </div>
      <Titulo>Áreas</Titulo>
      <div className="un-f">
        <label className="un-c">
          Terreno (m²)
          <input {...n("areaTerrenoM2")} />
        </label>
        <label className="un-c">
          Construída (m²)
          <input {...n("areaConstruidaM2")} />
        </label>
        <label className="un-c">
          Útil (m²)
          <input {...n("areaUtilM2")} />
        </label>
        <label className="un-c">
          Vagas
          <input inputMode="numeric" value={f.vagas ?? ""} onChange={(e) => setF({ ...f, vagas: e.target.value.replace(/\D/g, "") === "" ? null : Number(e.target.value.replace(/\D/g, "")) })} />
        </label>
      </div>
    </>
  );
}

export function ImoveisUnidade({ unidadeId, unidadeNome }: { unidadeId: string; unidadeNome: string }) {
  const chave = ["m4", "imoveis", unidadeId] as const;
  const ler = useServerFn(listarImoveis);
  const gravar = useServerFn(salvarImovel);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: chave, queryFn: () => ler({ data: { unidadeId } }), retry: false, staleTime: 0 });
  const [aberto, setAberto] = useState<string | null>(null);
  const [f, setF] = useState<Form | null>(null);
  const salvar = useMutation({
    mutationFn: (d: Form) => gravar({ data: { ...d, uso: d.uso as UsoImovel, unidadeId } }),
    onSuccess: (r, d) => {
      toast.success(d.id ? "Imóvel salvo. O M4 Contas já usa o nome novo." : "Imóvel cadastrado.");
      void qc.invalidateQueries({ queryKey: chave });
      void qc.invalidateQueries({ queryKey: ["m4", "unidades"] });
      void qc.invalidateQueries({ queryKey: ["imoveisParaContas"] });
      void qc.invalidateQueries({ queryKey: ["extras"] });
      setF(null);
      setAberto(r.id);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  if (q.isLoading) return <p className="un-nota">Lendo os imóveis…</p>;
  if (q.isError || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler os imóveis</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>{q.error instanceof Error ? q.error.message : "Recarregue."}</p>
      </section>
    );

  const lista = q.data;
  const principalAtual = lista.find((i) => i.principal && i.situacao === "ativo");
  const nomeForm = f && f.uso ? nomeDoImovel(f.uso, f.complementoNome) : "imóvel";

  const form = f && (
    <section className="m4c-caixa">
      <h2 style={{ margin: 0 }}>{f.id ? `Editar ${nomeForm}` : "Adicionar imóvel"}</h2>
      <Formulario f={f} setF={setF} temOutroPrincipal={!!principalAtual && principalAtual.id !== f.id} />
      <div className="un-acoes">
        <button type="button" className="un-bt-cl" onClick={() => setF(null)}>
          Cancelar
        </button>
        <button type="button" className="un-bt" disabled={f.uso === "" || salvar.isPending} onClick={() => salvar.mutate(f)}>
          {salvar.isPending ? "Salvando…" : f.id ? "Salvar imóvel" : "Adicionar imóvel"}
        </button>
      </div>
    </section>
  );

  const im = lista.find((x) => x.id === aberto);
  if (im) {
    if (f) return form;
    return (
      <Ficha
        i={im}
        unidade={unidadeNome}
        voltar={() => setAberto(null)}
        editar={() => {
          const { contas: _c, acordo: _a, pedidos: _p, unidadeId: _u, nome: _n, origens: _o, ...resto } = im;
          setF(resto);
        }}
      />
    );
  }

  const ativos = lista.filter((i) => i.situacao === "ativo");
  const encerrados = lista.filter((i) => i.situacao === "encerrado");
  const linha = (i: ImovelFicha) => {
    const falta = faltandoImovel(i);
    return (
      <button key={i.id} type="button" className="un-imv-ln" onClick={() => setAberto(i.id)}>
        <span className="un-tx">
          <b>
            {i.nome} {i.principal && <span className="un-imv-uso">Endereço principal</span>}
          </b>
          <small>{textoResumo(i)}</small>
          {i.situacao === "ativo" && falta.length > 0 && <span className="un-selo">{`Faltam ${falta.length}: ${falta.join(", ")}`}</span>}
        </span>
        <ChevronRight aria-hidden="true" />
      </button>
    );
  };

  return (
    <>
      <section className="m4c-caixa">
        <h2>Imóveis</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>
          Cada imóvel que a academia usa — o prédio, o estacionamento. O endereço principal é o da unidade. O aluguel e o IPTU do{" "}
          <Link to="/contas/cadastros" className="un-link">
            M4 Contas
          </Link>{" "}
          escolhem o imóvel daqui.
        </p>
        {ativos.length === 0 && <p className="un-nota">Nenhum imóvel cadastrado.</p>}
        {ativos.map(linha)}
        {encerrados.length > 0 && (
          <details className="un-hist">
            <summary>Encerrados ({encerrados.length})</summary>
            {encerrados.map(linha)}
          </details>
        )}
      </section>
      {f ? (
        form
      ) : (
        <section className="m4c-caixa">
          <button type="button" className="un-man-abre" aria-expanded={false} onClick={() => setF(vazio(!principalAtual))}>
            <h2 style={{ margin: 0 }}>Adicionar imóvel</h2>
            <ChevronDown aria-hidden="true" />
          </button>
        </section>
      )}
    </>
  );
}

/**
 * Aba «Endereço» de uma academia (0211): só leitura. O endereço mora no imóvel — principal = o da unidade,
 * os outros (ex.: estacionamento noutro imóvel) logo abaixo, para o site e o Instagram mostrarem a diferença.
 */
export function EnderecosDaUnidade({ unidadeId, irParaImoveis }: { unidadeId: string; irParaImoveis: () => void }) {
  const ler = useServerFn(listarImoveis);
  const q = useQuery({ queryKey: ["m4", "imoveis", unidadeId], queryFn: () => ler({ data: { unidadeId } }), retry: false, staleTime: 0 });
  if (q.isLoading) return <p className="un-nota">Lendo os endereços…</p>;
  if (q.isError || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler os endereços</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>{q.error instanceof Error ? q.error.message : "Recarregue."}</p>
      </section>
    );
  const ativos = q.data.filter((i) => i.situacao === "ativo");
  const principal = ativos.find((i) => i.principal);
  const outros = ativos.filter((i) => !i.principal);
  const bloco = (i: ImovelFicha, rot: string) => (
    <div key={i.id} className="un-ln">
      <span className="un-tx">
        <b>
          {rot} <span className="un-imv-uso">{i.nome}</span>
        </b>
        <small>{enderecoEmLinha(i) ?? "Endereço não informado"}</small>
        {(i.cep || i.cidade) && <small>{[cepFmt(i.cep), [i.cidade, i.uf].filter(Boolean).join("/")].filter(Boolean).join(" · ")}</small>}
      </span>
    </div>
  );
  return (
    <section className="m4c-caixa">
      <h2>Endereço</h2>
      <p className="un-nota" style={{ marginTop: 0 }}>
        O endereço vem dos imóveis: o principal é o da unidade; os outros são endereços secundários (o estacionamento noutro imóvel, por exemplo). Para mudar, edite o imóvel.
      </p>
      {principal ? bloco(principal, "Principal") : <p className="un-nota">Nenhum imóvel marcado como endereço principal.</p>}
      {outros.map((i) => bloco(i, "Secundário"))}
      <div className="un-acoes">
        <button type="button" className="un-bt-cl" onClick={irParaImoveis}>
          Editar nos imóveis
        </button>
      </div>
    </section>
  );
}
