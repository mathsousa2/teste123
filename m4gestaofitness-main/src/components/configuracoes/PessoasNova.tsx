import { useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Search, User } from "lucide-react";
import { toast } from "sonner";
import {
  abrirFichaParaRh, cancelarConvite, concluirCadastroRh, criarCadastro, listarPessoas, reenviarConvite, type EntradaCadastro,
} from "@/lib/m4/cadastro.functions";
import {
  PAISES, TIPOS_VINCULO, celularE164, cpfValido, formatarCpf, linkWhatsApp, nomeDoTipo, soDigitos,
  textoDasUnidades, type CadastroPendente, type CargoM4, type DadosPessoas,
} from "@/lib/m4/cadastro";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import "@/components/configuracoes/pessoas.css";

/**
 * Pessoas e acessos — modelo novo (cargo + atuação, 0186/0187).
 *
 * 🔴 Três estados (§3): carregando = não sei; erro = NÃO CONSEGUI saber; dado = sei.
 * Simplificação declarada: o aceite já deixa a pessoa «Ativo». A conferência de RH e
 * jurídico e a assinatura do contrato entram depois.
 */

const iniciais = (n: string) => {
  const p = n.trim().split(/\s+/).filter(Boolean);
  return p.length ? (p[0]![0]! + (p.length > 1 ? p[p.length - 1]![0]! : "")).toUpperCase() : "";
};

function MarcaEmpresa({ id }: { id: string }) {
  if (id === "m4")
    return (
      <span className="mi m4" aria-hidden="true">
        <SimboloM4 m="#F4F1EA" quatro="#90D67C" titulo="" />
      </span>
    );
  return (
    <span className="mi gav" aria-hidden="true">
      <img src="/academias/gaviao-simbolo-oficial.png" alt="" />
    </span>
  );
}

type Aba = "pessoas" | "rh" | "convites" | "antigos";
/** De onde se abre o cadastro (Gustavo, 09/12): Equipe convida na hora; Configurações manda ao RH; o RH conclui. */
type Modo = { k: "equipe" } | { k: "configuracoes" } | { k: "rh"; c: CadastroPendente };
type Filtro = "todos" | "m4" | "acad";

/** `unidade`: abre já filtrado por ela (painel da unidade, 10/12/2026); `soM4`: só quem a M4 contrata. */
/** `semCadastro`: Configurações › Pessoas e acessos — só ver quem acessa; cadastrar é no M4 Equipe (a ficha ao RH fica acima). */
export function PessoasNova({ antigos, unidade, soM4, semCadastro }: { antigos?: ReactNode; unidade?: string; soM4?: boolean; semCadastro?: boolean }) {
  const ler = useServerFn(listarPessoas);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["m4", "pessoas-nova"],
    queryFn: () => ler(),
    retry: false,
    staleTime: 10_000,
  });
  const [tela, setTela] = useState<Modo | null>(null);

  if (isLoading) return <p className="pa-vazio">Lendo as pessoas…</p>;
  if (isError || !data)
    return (
      <p className="pa-vazio" role="alert">
        Não consegui ler as pessoas agora{error instanceof Error ? `: ${error.message}` : ""}. Nada foi alterado.
      </p>
    );
  if (tela) return <Cadastro dados={data} modo={tela} aoSair={() => setTela(null)} />;
  return <Lista dados={data} antigos={antigos} unidade={unidade} soM4={soM4} aoAdicionar={semCadastro ? undefined : () => setTela({ k: "equipe" })} aoConcluir={(c) => setTela({ k: "rh", c })} />;
}

/**
 * Configurações › Pessoas e acessos: abre a ficha e manda ao RH (sem convite). O RH conclui e
 * convida no M4 Equipe, aba «Aguardando RH».
 */
export function FichaParaRh() {
  const ler = useServerFn(listarPessoas);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["m4", "pessoas-nova"],
    queryFn: () => ler(),
    retry: false,
    staleTime: 10_000,
  });
  const [aberta, setAberta] = useState(false);
  if (aberta && data) return <Cadastro dados={data} modo={{ k: "configuracoes" }} aoSair={() => setAberta(false)} />;
  const comRh = data?.pendentes.filter((c) => c.status === "aguardando_rh").length ?? 0;
  return (
    <div className="m4c-caixa" style={{ marginBottom: 14 }}>
      <b>Novo colaborador</b>
      <p className="pc-nota" style={{ margin: "4px 0 10px" }}>
        Abra a ficha com o básico. Ela vai para o RH, que confere, completa e manda o convite pelo M4 Equipe.
        {comRh > 0 && ` ${comRh === 1 ? "1 ficha está" : `${comRh} fichas estão`} com o RH agora.`}
      </p>
      {isError ? (
        <p className="pc-erro" role="alert">Não consegui ler os cargos e as unidades{error instanceof Error ? `: ${error.message}` : ""}.</p>
      ) : (
        <button className="m4c-bt" disabled={isLoading} onClick={() => setAberta(true)}>{isLoading ? "Lendo…" : "Abrir ficha e mandar ao RH"}</button>
      )}
    </div>
  );
}

function Lista({ dados, antigos, unidade, soM4, aoAdicionar, aoConcluir }: { dados: DadosPessoas; antigos?: ReactNode; unidade?: string; soM4?: boolean; aoAdicionar?: () => void; aoConcluir: (c: CadastroPendente) => void }) {
  const [aba, setAba] = useState<Aba>("pessoas");
  const [filtro, setFiltro] = useState<Filtro>(unidade ? "acad" : soM4 ? "m4" : "todos");
  const [unF, setUnF] = useState<string>(unidade ?? "todas");
  const [busca, setBusca] = useState("");
  const qc = useQueryClient();
  const reenviar = useServerFn(reenviarConvite);
  const cancelar = useServerFn(cancelarConvite);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);

  const emp = (id: string) => dados.empresas.find((e) => e.id === id)?.nome ?? id;
  const uni = (id: string | null) => (id ? dados.unidades.find((u) => u.id === id)?.nome ?? "—" : null);
  const cargo = (k: string) => dados.cargos.find((c) => c.key === k);
  const contratoTxt = (c: { empresaId: string; unidadeId: string | null } | null) =>
    c ? [emp(c.empresaId), uni(c.unidadeId)].filter(Boolean).join(" · ") : "—";
  const academias = dados.unidades.filter((u) => dados.empresas.find((e) => e.id === u.empresaId)?.tipo === "academia");

  const passa = (contr: { empresaId: string; unidadeId: string | null } | null, texto: string) => {
    if (filtro === "m4" && contr?.empresaId !== "m4") return false;
    if (filtro === "acad") {
      if (!contr || contr.empresaId === "m4") return false;
      if (unF !== "todas" && contr.unidadeId !== unF) return false;
    }
    return !busca.trim() || texto.toLowerCase().includes(busca.trim().toLowerCase());
  };

  const pessoas = dados.colaboradores.filter((p) =>
    passa(p.contratante, [p.nome, ...p.atuacoes.map((a) => cargo(a.cargo)?.nome ?? a.cargo), ...p.atuacoes.flatMap((a) => a.unidades.map((u) => uni(u) ?? ""))].join(" ")),
  );
  const abertos = dados.pendentes.filter((c) => passa(c.contratante, [c.nome, cargo(c.cargo)?.nome ?? ""].join(" ")));
  const convites = abertos.filter((c) => c.status === "convite_enviado");
  const comRh = abertos.filter((c) => c.status === "aguardando_rh");
  const nConv = dados.pendentes.filter((c) => c.status === "convite_enviado").length;
  const nRh = dados.pendentes.length - nConv;

  async function gerarLink(id: string) {
    setOcupado(id);
    try {
      const r = await reenviar({ data: { id } });
      setLinks((l) => ({ ...l, [id]: r.link }));
      const falhas = [r.emailFalhou && `o e-mail não saiu (${r.emailFalhou})`, r.whatsapp === "falhou" && `o WhatsApp não saiu (${r.whatsappErro})`].filter(Boolean);
      if (falhas.length) toast.error(`Link novo gerado, mas ${falhas.join(" e ")}.`);
      else toast.success(r.whatsapp === "enviado" ? "Convite novo enviado. O anterior deixou de valer." : "Link novo gerado. O anterior deixou de valer.");
      qc.invalidateQueries({ queryKey: ["m4", "pessoas-nova"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }
  async function cancelarConv(id: string) {
    setOcupado(id);
    try {
      await cancelar({ data: { id } });
      toast.success("Cancelado. O cadastro fica guardado como cancelado.");
      qc.invalidateQueries({ queryKey: ["m4", "pessoas-nova"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="pa">
      <div className="pa-bar">
        <div className="pa-abas" role="tablist">
          {([["pessoas", "Colaboradores", dados.colaboradores.length], ["rh", "Aguardando RH", nRh], ["convites", "Convites em aberto", nConv], ["antigos", "Acessos antigos", null]] as const).filter(([k]) => (k !== "antigos" || antigos) && (k !== "rh" || nRh > 0 || aba === "rh")).map(([k, n, q]) => (
            <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>
              {n}
              {q !== null && <i>{q}</i>}
            </button>
          ))}
        </div>
        {aba !== "antigos" && (
          <div className="pa-acoes">
            <label className="pa-busca">
              <Search aria-hidden="true" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, cargo ou unidade" aria-label="Buscar" />
            </label>
            {aoAdicionar && <button className="m4c-bt" onClick={aoAdicionar}>+ Adicionar colaborador</button>}
          </div>
        )}
      </div>

      {aba === "antigos" ? (
        <div>
          <p className="pc-nota" style={{ margin: "0 0 10px" }}>
            Os acessos do jeito antigo (papel por módulo). Ficam aqui até todo mundo passar para o cadastro novo.
          </p>
          {antigos}
        </div>
      ) : (
        <>
          <div className="pa-fil">
            {([["todos", "Todos"], ["m4", "Contratados pela M4"], ["acad", "Pelas academias"]] as const).map(([k, n]) => (
              <button key={k} className={filtro === k ? "on" : ""} aria-pressed={filtro === k} onClick={() => { setFiltro(k); setUnF("todas"); }}>
                {n}
              </button>
            ))}
            {filtro === "acad" && (
              <>
                <span className="pa-sep" />
                {[{ id: "todas", nome: "Todas as unidades" }, ...academias].map((u) => (
                  <button key={u.id} className={unF === u.id ? "on" : ""} aria-pressed={unF === u.id} onClick={() => setUnF(u.id)}>
                    {u.nome}
                  </button>
                ))}
              </>
            )}
          </div>

          <div className="pa-lista">
            <div className="pa-cab" aria-hidden="true">
              <span>Colaborador</span><span>Contratado por</span><span>Onde atua e cargo</span><span>Situação</span><span />
            </div>
            {aba === "pessoas" &&
              (pessoas.length ? pessoas.map((p) => (
                <div className="pa-ln" key={p.userId}>
                  <span className="pa-p"><span className="pa-av">{iniciais(p.nome)}</span><span><b>{p.nome}</b>{p.email && <small>{p.email}</small>}</span></span>
                  <span className="pa-c">{contratoTxt(p.contratante)}<small>{p.contratante ? nomeDoTipo(p.contratante.tipo) : "sem vínculo registrado"}</small></span>
                  <span className="pa-o">
                    {p.atuacoes.length ? p.atuacoes.map((a) => (
                      <span key={a.empresaId}>
                        <b>{cargo(a.cargo)?.nome ?? a.cargo}</b> · {emp(a.empresaId)} · {textoDasUnidades(a.todas, a.unidades, dados.unidades, cargo(a.cargo)?.escopo === "empresa")}
                      </span>
                    )) : <small>sem cargo no modelo novo</small>}
                  </span>
                  <span><i className="pa-st ok">Ativo</i></span>
                  <span />
                </div>
              )) : (
                <p className="pa-vazio">
                  {dados.colaboradores.length ? "Ninguém com esse filtro." : "Ninguém cadastrado no modelo novo ainda. Use «Adicionar colaborador»."}
                </p>
              ))}
            {aba === "convites" &&
              (convites.length ? convites.map((c) => (
                <div className="pa-ln" key={c.id}>
                  <span className="pa-p"><span className="pa-av">{iniciais(c.nome)}</span><span><b>{c.nome}</b><small>{c.celular ?? c.email}</small></span></span>
                  <span className="pa-c">{contratoTxt(c.contratante)}<small>{nomeDoTipo(c.contratante.tipo)}</small></span>
                  <span className="pa-o">
                    <span><b>{cargo(c.cargo)?.nome ?? c.cargo}</b> · {emp(c.empresaId)} · {textoDasUnidades(c.todas, c.unidades, dados.unidades, cargo(c.cargo)?.escopo === "empresa")}</span>
                    <small>
                      {c.expiraEm ? `vale até ${new Date(c.expiraEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}
                      {c.porEmail ? " · foi por e-mail" : ""}
                      {c.whatsapp === "enviado" ? " · foi pelo WhatsApp" : c.whatsapp === "falhou" ? " · o WhatsApp não saiu: use «Gerar link novo» ou mande o link" : ""}
                    </small>
                    {links[c.id] && <LinksDoConvite link={links[c.id]!} celular={c.celular} nome={c.nome} />}
                  </span>
                  <span><i className={c.expiraEm && new Date(c.expiraEm) < new Date() ? "pa-st ag" : "pa-st cv"}>{c.expiraEm && new Date(c.expiraEm) < new Date() ? "Convite vencido" : "Convite enviado"}</i></span>
                  <span className="pa-ln-acoes">
                    <button className="m4c-bt m4c-bt--claro" disabled={ocupado === c.id} onClick={() => gerarLink(c.id)}>Gerar link novo</button>
                    <button className="m4c-bt m4c-bt--claro" disabled={ocupado === c.id} onClick={() => cancelarConv(c.id)}>Cancelar</button>
                  </span>
                </div>
              )) : <p className="pa-vazio">Nenhum convite em aberto.</p>)}
            {aba === "rh" &&
              (comRh.length ? comRh.map((c) => (
                <div className="pa-ln" key={c.id}>
                  <span className="pa-p"><span className="pa-av">{iniciais(c.nome)}</span><span><b>{c.nome}</b><small>{c.celular ?? c.email}</small></span></span>
                  <span className="pa-c">{contratoTxt(c.contratante)}<small>{nomeDoTipo(c.contratante.tipo)}</small></span>
                  <span className="pa-o">
                    <span><b>{cargo(c.cargo)?.nome ?? c.cargo}</b> · {emp(c.empresaId)} · {textoDasUnidades(c.todas, c.unidades, dados.unidades, cargo(c.cargo)?.escopo === "empresa")}</span>
                    <small>ficha aberta nas Configurações{c.enviadoRhEm ? ` em ${new Date(c.enviadoRhEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""} · ainda sem convite</small>
                  </span>
                  <span><i className="pa-st ag">Com o RH</i></span>
                  <span className="pa-ln-acoes">
                    <button className="m4c-bt" disabled={ocupado === c.id} onClick={() => aoConcluir(c)}>Concluir e convidar</button>
                    <button className="m4c-bt m4c-bt--claro" disabled={ocupado === c.id} onClick={() => cancelarConv(c.id)}>Cancelar</button>
                  </span>
                </div>
              )) : <p className="pa-vazio">Nenhuma ficha esperando o RH.</p>)}
          </div>
        </>
      )}
    </div>
  );
}

function LinksDoConvite({ link, celular, nome }: { link: string; celular: string | null; nome: string }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não consegui copiar. Selecione o link e copie à mão.");
    }
  }
  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 6 }}>
      {celular && (
        <a className="m4c-bt" href={linkWhatsApp(celular, nome, link)} target="_blank" rel="noreferrer">
          Abrir no WhatsApp
        </a>
      )}
      <button className="m4c-bt m4c-bt--claro" onClick={copiar}>Copiar link</button>
    </span>
  );
}

/* ───────────────────────── Cadastro em 4 passos ───────────────────────── */

interface Form {
  passo: 1 | 2 | 3 | 4;
  nome: string;
  cpf: string;
  pais: string;
  cel: string;
  email: string;
  contrEmp: string;
  contrUni: string | null;
  tipo: string;
  inicio: string;
  emp: string;
  cargo: string;
  todas: boolean;
  un: string[];
}

function Cadastro({ dados, modo, aoSair }: { dados: DadosPessoas; modo: Modo; aoSair: () => void }) {
  const criar = useServerFn(criarCadastro);
  const abrirRh = useServerFn(abrirFichaParaRh);
  const concluir = useServerFn(concluirCadastroRh);
  const paraRh = modo.k === "configuracoes";
  const rc = modo.k === "rh" ? modo.c : null;
  const qc = useQueryClient();
  // Começa pela primeira unidade que quem cadastra cobre (o admin cobre todas).
  const primeira = dados.unidades.find((u) => u.empresaId !== "m4") ?? dados.unidades[0] ?? null;
  const [f, setF] = useState<Form>(() => {
    if (rc) {
      // A ficha que veio das Configurações abre preenchida; o RH confere passo a passo.
      const ddi = PAISES.find((p) => p.key === rc.pais)?.ddi ?? "";
      const dig = rc.celular ? soDigitos(rc.celular) : "";
      return {
        passo: 1, nome: rc.nome, cpf: rc.cpf, pais: rc.pais, cel: dig.startsWith(String(ddi)) ? dig.slice(String(ddi).length) : dig, email: rc.email ?? "",
        contrEmp: rc.contratante.empresaId, contrUni: rc.contratante.unidadeId, tipo: rc.contratante.tipo ?? "clt", inicio: rc.inicio ?? "",
        emp: rc.empresaId, cargo: rc.cargo, todas: rc.todas, un: rc.unidades,
      };
    }
    return {
      passo: 1, nome: "", cpf: "", pais: "BR", cel: "", email: "",
      contrEmp: primeira?.empresaId ?? "gavioes", contrUni: primeira?.id ?? null, tipo: "clt", inicio: "",
      emp: primeira?.empresaId ?? "gavioes", cargo: "", todas: false, un: primeira ? [primeira.id] : [],
    };
  });
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<
    | { rh: true }
    | { rh?: false; link: string; emailFalhou: string | null; expiraEm: string; whatsapp: "enviado" | "falhou" | null; whatsappErro: string | null }
    | null
  >(null);
  const set = (p: Partial<Form>) => { setErro(null); setF((x) => ({ ...x, ...p })); };

  const empNome = (id: string) => dados.empresas.find((e) => e.id === id)?.nome ?? id;
  const uniDe = (e: string) => dados.unidades.filter((u) => u.empresaId === e);
  const cargo: CargoM4 | undefined = dados.cargos.find((c) => c.key === f.cargo);
  const cel = f.cel ? celularE164(f.pais, f.cel) : null;
  const pais = PAISES.find((p) => p.key === f.pais)!;
  const contrTxt = [empNome(f.contrEmp), f.contrUni ? dados.unidades.find((u) => u.id === f.contrUni)?.nome : null].filter(Boolean).join(" · ");
  const ondeTxt = cargo
    ? cargo.escopo === "empresa" || f.todas
      ? `${empNome(f.emp)} · todas as unidades`
      : f.un.length ? `${empNome(f.emp)} · ${textoDasUnidades(false, f.un, dados.unidades)}` : ""
    : "";

  function erroDoPasso(n: number): string | null {
    if (n === 1) {
      if (f.nome.trim().length < 2) return "Escreva o nome completo.";
      if (!cpfValido(f.cpf)) return "O CPF não é válido — confira os números.";
      if (!f.cel && !f.email.trim()) return "Informe o celular ou o e-mail: é por onde o convite chega.";
      if (f.cel && !cel) return `O celular não tem o tamanho de um número de ${pais.nome}.`;
      if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return "O e-mail não parece completo.";
    }
    if (n === 2 && !f.contrUni) return "Escolha a unidade de quem contrata.";
    if (n === 3) {
      if (!cargo) return "Escolha o cargo.";
      if (cargo.escopo !== "empresa" && !f.todas && !f.un.length) return "Marque ao menos uma unidade onde a pessoa atua.";
    }
    return null;
  }

  function avancar() {
    const e = erroDoPasso(f.passo);
    if (e) return setErro(e);
    if (f.passo < 4) set({ passo: (f.passo + 1) as Form["passo"] });
    else void enviar();
  }

  async function enviar() {
    setEnviando(true);
    setErro(null);
    const entrada: EntradaCadastro = {
      nome: f.nome.trim(),
      cpf: soDigitos(f.cpf),
      pais: f.pais,
      celular: cel,
      email: f.email.trim() ? f.email.trim().toLowerCase() : null,
      contratanteEmpresaId: f.contrEmp,
      contratanteUnidadeId: f.contrUni,
      tipoVinculo: f.tipo,
      inicio: f.inicio || null,
      empresaId: f.emp,
      cargo: f.cargo,
      todasUnidades: cargo?.escopo === "empresa" ? true : f.todas,
      unidades: cargo?.escopo === "empresa" || f.todas ? [] : f.un,
    };
    try {
      if (paraRh) {
        await abrirRh({ data: entrada });
        setFeito({ rh: true });
      } else {
        const r = rc ? await concluir({ data: { id: rc.id, entrada } }) : await criar({ data: entrada });
        setFeito(r);
      }
      qc.invalidateQueries({ queryKey: ["m4", "pessoas-nova"] });
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(false);
    }
  }

  const passos: [string, string][] = [
    ["Quem é", f.nome ? `${f.nome} · CPF e celular` : "nome, CPF e celular"],
    ["Quem contrata", `${contrTxt} · ${nomeDoTipo(f.tipo)}`],
    ["Onde atua e cargo", cargo?.nome ?? "cargo e unidades"],
    paraRh ? ["Revisar e mandar ao RH", "o RH convida"] : [rc ? "Conferir e convidar" : "Revisar e convidar", [cel && "WhatsApp", f.email.trim() && "e-mail"].filter(Boolean).join(" e ")],
  ];

  const chip = (on: boolean, txt: string, onClick?: () => void, fixo = false) => (
    <button type="button" className={`pa-chip${on ? " on" : ""}${fixo ? " fx" : ""}`} aria-pressed={on} onClick={fixo ? undefined : onClick} key={txt}>
      {txt}
    </button>
  );

  // A unidade de quem contrata vem marcada quando a pessoa atua na mesma empresa.
  function escolherContratante(empId: string, uniId: string) {
    const mesma = empId === f.emp;
    set({ contrEmp: empId, contrUni: uniId, un: mesma && !f.todas ? [uniId] : f.un });
  }
  function escolherEmpresaOnde(empId: string) {
    set({ emp: empId, todas: false, un: empId === f.contrEmp && f.contrUni ? [f.contrUni] : [] });
  }

  let card: ReactNode = null;
  if (feito?.rh) {
    card = (
      <div className="pc-card">
        <h2>Ficha enviada ao RH</h2>
        <p className="ex">
          A ficha de {f.nome.trim()} está no M4 Equipe, na aba «Aguardando RH». Nenhum convite saiu ainda: o RH confere,
          completa e convida.
        </p>
      </div>
    );
  } else if (feito) {
    const canais = [
      feito.whatsapp === "enviado" ? `pelo WhatsApp (${cel})` : null,
      f.email && !feito.emailFalhou ? `por e-mail (${f.email.trim().toLowerCase()})` : null,
    ].filter(Boolean);
    const falhas = [
      feito.whatsapp === "falhou" ? `o WhatsApp não saiu (${feito.whatsappErro})` : null,
      feito.emailFalhou ? `o e-mail não saiu (${feito.emailFalhou})` : null,
    ].filter(Boolean);
    card = (
      <div className="pc-card">
        <h2>{canais.length ? "Convite enviado" : "Convite criado"}</h2>
        <p className="ex">
          {canais.length ? `Foi ${canais.join(" e ")}. ` : ""}
          {falhas.length ? `Atenção: ${falhas.join("; ")}. Mande o link abaixo. ` : ""}
          O link vale até {new Date(feito.expiraEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} e só é usado quando a pessoa termina o cadastro.
        </p>
        {(falhas.length > 0 || !canais.length) && <LinksDoConvite link={feito.link} celular={cel} nome={f.nome} />}
        <p className="pc-nota">
          Por enquanto, ao aceitar, a pessoa já fica ativa. A conferência de RH e do jurídico e a assinatura do contrato entram numa etapa seguinte.
        </p>
      </div>
    );
  } else if (f.passo === 1) {
    card = (
      <div className="pc-card">
        <h2>Quem é</h2>
        <p className="ex">O básico para mandar o convite. O resto a pessoa preenche pelo celular.</p>
        <label className="pc-f">Nome completo<input value={f.nome} onChange={(e) => set({ nome: e.target.value })} placeholder="Como está no documento" autoComplete="off" /></label>
        <div className="pc-2">
          <label className="pc-f">CPF<input value={formatarCpf(f.cpf)} onChange={(e) => set({ cpf: soDigitos(e.target.value).slice(0, 11) })} placeholder="000.000.000-00" inputMode="numeric" autoComplete="off" /></label>
          <label className="pc-f">
            Número de celular
            <span className="pc-tel">
              <select value={f.pais} onChange={(e) => set({ pais: e.target.value })} aria-label="País do celular">
                {PAISES.map((p) => <option key={p.key} value={p.key}>{p.key} +{p.ddi}</option>)}
              </select>
              <input value={f.cel} onChange={(e) => set({ cel: e.target.value.replace(/[^\d()\s-]/g, "") })} placeholder={f.pais === "BR" ? "(11) 90000-0000" : "número com código de área"} inputMode="tel" autoComplete="off" />
            </span>
          </label>
        </div>
        <label className="pc-f">E-mail <small>opcional: se tiver, o convite vai também por e-mail</small><input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="nome@email.com.br" autoComplete="off" /></label>
        <small className="pc-nota">O CPF não deixa abrir dois convites para a mesma pessoa.</small>
      </div>
    );
  } else if (f.passo === 2) {
    card = (
      <div className="pc-card">
        <h2>Quem contrata</h2>
        <p className="ex">Quem assina o contrato e paga. Para um colaborador da academia, escolha a unidade dele.</p>
        {dados.empresas.map((e) => (
          <div className="pa-g" key={e.id}>
            <span className="pa-gn"><MarcaEmpresa id={e.id} />{e.nome}</span>
            <div className="pa-chips">{uniDe(e.id).map((u) => chip(f.contrUni === u.id, u.nome, () => escolherContratante(e.id, u.id)))}</div>
          </div>
        ))}
        <div className="pc-2">
          <label className="pc-f">Tipo de contrato
            <select value={f.tipo} onChange={(e) => set({ tipo: e.target.value })}>
              {TIPOS_VINCULO.map((t) => <option key={t.key} value={t.key}>{t.nome}</option>)}
            </select>
          </label>
          <label className="pc-f">Início <small>opcional</small><input type="date" value={f.inicio} onChange={(e) => set({ inicio: e.target.value })} /></label>
        </div>
        <small className="pc-nota">Salário, jornada e benefícios vêm do contrato, que o jurídico anexa depois.</small>
      </div>
    );
  } else if (f.passo === 3) {
    const escopoEmpresa = cargo?.escopo === "empresa";
    card = (
      <div className="pc-card">
        <h2>Onde atua e com que cargo</h2>
        <p className="ex">Escolha a empresa, o cargo e onde a pessoa exerce esse cargo.</p>
        <div className="pa-g">
          <span className="pa-gn">Atua em</span>
          <div className="pa-chips">{dados.empresas.map((e) => chip(f.emp === e.id, e.nome, () => escolherEmpresaOnde(e.id)))}</div>
        </div>
        <label className="pc-f">Cargo
          <select value={f.cargo} onChange={(e) => set({ cargo: e.target.value, todas: false, un: f.emp === f.contrEmp && f.contrUni ? [f.contrUni] : [] })}>
            <option value="" disabled>Escolha o cargo</option>
            {dados.cargos.map((c) => <option key={c.key} value={c.key}>{c.nome}</option>)}
          </select>
        </label>
        {cargo && (
          <>
            <div className="pc-onde">
              <b>Onde é {cargo.nome}</b>
              <small>
                {escopoEmpresa
                  ? "Este cargo vale para a empresa inteira."
                  : cargo.escopo === "flexivel"
                    ? "Marque as unidades, ou «todas», que inclui as que abrirem."
                    : "Marque as unidades onde a pessoa trabalha."}
              </small>
            </div>
            <div className="pa-g">
              <span className="pa-gn"><MarcaEmpresa id={f.emp} />{empNome(f.emp)}</span>
              <div className="pa-chips">
                {escopoEmpresa
                  ? chip(true, "Todas as unidades", undefined, true)
                  : [
                      ...(cargo.escopo === "flexivel" && dados.podeTudo ? [chip(f.todas, "Todas · inclui as que abrirem", () => set({ todas: !f.todas, un: [] }))] : []),
                      ...uniDe(f.emp).map((u) =>
                        chip(f.todas || f.un.includes(u.id), u.nome, () => set({ un: f.un.includes(u.id) ? f.un.filter((x) => x !== u.id) : [...f.un, u.id] }), f.todas),
                      ),
                    ]}
              </div>
            </div>
          </>
        )}
      </div>
    );
  } else if (paraRh) {
    card = (
      <div className="pc-card">
        <h2>Revisar e mandar ao RH</h2>
        <p className="ex">Confira a ficha ao lado. Ela vai para o RH no M4 Equipe; nenhum convite sai agora.</p>
        <small className="pc-nota">O RH pode corrigir qualquer campo antes de convidar.</small>
      </div>
    );
  } else {
    const vias = [cel && `pelo WhatsApp (${cel})`, f.email.trim() && `por e-mail (${f.email.trim().toLowerCase()})`].filter(Boolean);
    card = (
      <div className="pc-card">
        <h2>{rc ? "Conferir e convidar" : "Revisar e convidar"}</h2>
        <p className="ex">Confira a ficha ao lado. Ao convidar, o convite sai {vias.join(" e ")}, com um link que vale por 7 dias.</p>
        <div className="pc-zap">
          <small>A mensagem</small>
          <p>{`${(f.nome.trim() || "[Nome]").split(/\s+/)[0]}, este é o seu convite para acessar a M4 como ${cargo?.nome ?? "[cargo]"}: [link] No link você confirma o seu CPF e cria e-mail e senha. Vale por 7 dias.`}</p>
        </div>
        {cel && <small className="pc-nota">O WhatsApp sai pelo número do Matheus IV, como recado da M4.</small>}
      </div>
    );
  }

  const sec = (n: number, titulo: string, linhas: [string, string][]) => (
    <section className={f.passo === n && !feito ? "agora" : f.passo > n || feito ? "ok" : ""}>
      <h4>{titulo}</h4>
      <dl>{linhas.map(([r, v]) => <Fragmento key={r} r={r} v={v} />)}</dl>
    </section>
  );

  return (
    <div className="pc">
      <ol className="pc-passos">
        {passos.map(([t, d], i) => {
          const n = i + 1;
          const st = feito || n < f.passo ? "feito" : n === f.passo ? "agora" : "";
          return (
            <li key={t} className={st}>
              <button type="button" disabled={!!feito || n > f.passo} onClick={() => set({ passo: n as Form["passo"] })} aria-current={n === f.passo ? "step" : undefined}>
                <span className="n">{st === "feito" ? <Check aria-hidden="true" /> : n}</span>
                <span><b>{t}</b><small>{d}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="pc-grid">
        {card}
        <div className="pc-dir">
          <aside className="pf" aria-label="Ficha em montagem">
            <header className="pf-top">
              <span className="pf-av">{iniciais(f.nome) || <User aria-hidden="true" />}</span>
              <div>
                <h3 className={f.nome ? "" : "vz"}>{f.nome || "Nome do colaborador"}</h3>
                <small>{feito ? (feito.rh ? "Com o RH" : "Convite criado") : `${rc ? "Ficha vinda das Configurações" : "Ficha em montagem"} · passo ${f.passo} de 4`}</small>
              </div>
            </header>
            {sec(1, "Colaborador", [["CPF", f.cpf ? formatarCpf(f.cpf) : ""], ["Celular", cel ?? (f.cel ? `+${pais.ddi} ${f.cel}` : "")], ["E-mail", f.email.trim() || (f.passo > 1 ? "—" : "")]])}
            {sec(2, "Contrato", [["Contratado por", f.passo >= 2 ? contrTxt : ""], ["Tipo", f.passo >= 2 ? nomeDoTipo(f.tipo) : ""], ["Início", f.passo >= 2 ? (f.inicio ? f.inicio.split("-").reverse().join("/") : "—") : ""]])}
            {sec(3, "Função", [["Cargo", f.passo >= 3 ? cargo?.nome ?? "" : ""], ["Onde atua", f.passo >= 3 ? ondeTxt : ""]])}
            <footer className="pf-pe">{paraRh ? "Vai ao RH, que convida" : f.passo === 4 || feito ? `Convite ${[cel && "pelo WhatsApp", f.email.trim() && "por e-mail"].filter(Boolean).join(" e ")}` : "O resto a pessoa completa pelo celular"}</footer>
          </aside>
          {erro && <p className="pc-erro" role="alert">{erro}</p>}
          <div className="pc-nav">
            {feito ? (
              <button className="m4c-bt" onClick={aoSair}>Voltar para a lista</button>
            ) : (
              <>
                <button className="m4c-bt m4c-bt--claro" onClick={() => (f.passo === 1 ? aoSair() : set({ passo: (f.passo - 1) as Form["passo"] }))} disabled={enviando}>
                  {f.passo === 1 ? "Cancelar" : "Voltar"}
                </button>
                <button className="m4c-bt" onClick={avancar} disabled={enviando}>
                  {f.passo === 4 ? (enviando ? "Enviando…" : paraRh ? "Mandar ao RH" : "Convidar") : "Continuar"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Fragmento({ r, v }: { r: string; v: string }) {
  return (
    <>
      <dt>{r}</dt>
      <dd className={v ? "" : "vz"}>{v || "a preencher"}</dd>
    </>
  );
}

