/**
 * M4 Equipe › Ficha do colaborador (D-88/D-89): ver e completar o cadastro de quem já está no Equipe — dados da
 * pessoa, raça/cor, ASO/CREF, contas e chaves Pix, anexos e foto — e convidar para o login. O que falta vem da
 * regra única do banco (D-87). Nada se apaga: conta é desativada; ASO/CREF novos viram histórico.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { abrirAnexo, lerColaborador, salvarColaborador, CAMPOS_PESSOA, type PessoaFicha } from "@/lib/equipe/colaborador.functions";
import { convidarColaborador } from "@/lib/m4/cadastro.functions";
import { nomeDoDocumento, RACAS_COR, TIPOS_CONTA, TIPOS_PIX, TIPOS_VINCULO, MAX_CHAVES_PIX, type ChavePix } from "@/lib/equipe/admissao";
import { ESCOLARIDADES } from "@/lib/m4/pessoa";
import { lerFichasComuns } from "@/lib/m4/fichasComuns.functions";
import { supabase } from "@/integrations/supabase/client";
import { erroDoAnexo, TIPOS_ANEXO, type TipoAnexo } from "@/lib/equipe/anexos";
import { prepararAnexo, registrarAnexo } from "@/lib/equipe/anexos.functions";
import { MolduraEquipe } from "./MolduraEquipe";
import { BlocoSalarioJornada, CartaoContrato } from "./TrabalhoNaFicha";

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="eq-cartao eq-form eq-bloco">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}
const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "—");
const CONTA_VAZIA = { banco_entidade_id: "", agencia: "", agencia_digito: "", conta: "", conta_digito: "", tipo_conta: "corrente" };

export function ColaboradorEquipe({ vinculoId }: { vinculoId: string }) {
  const qc = useQueryClient();
  const ler = useServerFn(lerColaborador);
  const q = useQuery({ queryKey: ["equipe", "colaborador", vinculoId], queryFn: () => ler({ data: { vinculoId } }) });
  const lerBancos = useServerFn(lerFichasComuns);
  const bancos = useQuery({ queryKey: ["fichas-comuns"], queryFn: () => lerBancos(), staleTime: 5 * 60_000 });
  const d = q.data;

  const [pessoa, setPessoa] = useState<PessoaFicha | null>(null);
  const [racaCor, setRacaCor] = useState("");
  const [conta, setConta] = useState(CONTA_VAZIA);
  const [chaves, setChaves] = useState<ChavePix[]>([]);
  const [aso, setAso] = useState({ data_documento: "", resultado: "", medico: "", validade: "" });
  const [cref, setCref] = useState({ numero: "", uf: "", categoria: "", validade: "" });
  const [conv, setConv] = useState({ email: "", celular: "" });
  useEffect(() => {
    if (!d) return;
    setPessoa(d.pessoa);
    setConv({ email: d.pessoa.email, celular: d.pessoa.celular });
  }, [d]);
  const recarregar = () => qc.invalidateQueries({ queryKey: ["equipe"] });

  const salvar = useServerFn(salvarColaborador);
  const m = useMutation({
    mutationFn: async (extra: { desativarContas?: string[] } = {}) => {
      if (!d || !pessoa) throw new Error("Ficha não carregada.");
      const mudou = Object.fromEntries(CAMPOS_PESSOA.filter((k) => pessoa[k] !== d.pessoa[k]).map((k) => [k, pessoa[k]]));
      const docs = [
        ...(aso.data_documento || aso.resultado ? [{ tipo: "aso_admissional" as const, ...aso, resultado: (aso.resultado || undefined) as "apto" | "inapto" | undefined }] : []),
        ...(cref.numero ? [{ tipo: "cref" as const, ...cref }] : []),
      ];
      return salvar({
        data: {
          vinculoId,
          pessoa: Object.keys(mudou).length ? mudou : undefined,
          racaCor: (racaCor || undefined) as never,
          novaConta: conta.banco_entidade_id ? (conta as never) : undefined,
          novasChavesPix: chaves.filter((c) => c.chave.trim()).map((c) => ({ pix_tipo: c.tipo as never, pix_chave: c.chave })),
          desativarContas: extra.desativarContas,
          documentos: docs.length ? docs : undefined,
        },
      });
    },
    onSuccess: (r) => {
      toast.success(r.faltam.length ? `Salvo. Ainda falta: ${r.faltam.map(nomeDoDocumento).join(", ")}.` : "Salvo. O cadastro está completo.");
      setRacaCor(""); setConta(CONTA_VAZIA); setChaves([]);
      setAso({ data_documento: "", resultado: "", medico: "", validade: "" }); setCref({ numero: "", uf: "", categoria: "", validade: "" });
      recarregar();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const preparar = useServerFn(prepararAnexo);
  const registrar = useServerFn(registrarAnexo);
  const [enviando, setEnviando] = useState<string | null>(null);
  const anexar = async (tipo: TipoAnexo, f: File) => {
    const erro = erroDoAnexo(tipo, f);
    if (erro) return void toast.error(erro);
    setEnviando(tipo);
    try {
      const { path, token } = await preparar({ data: { vinculoId, tipo, mime: f.type } });
      const up = await supabase.storage.from("equipe-pessoas").uploadToSignedUrl(path, token, f, { contentType: f.type });
      if (up.error) throw new Error(up.error.message);
      await registrar({ data: { vinculoId, tipo, path } });
      toast.success("Arquivo anexado.");
      recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(null);
    }
  };
  const abrir = useServerFn(abrirAnexo);
  const abrirArquivo = async (caminho: string) => {
    try {
      const { url } = await abrir({ data: { vinculoId, caminho } });
      window.open(url, "_blank", "noopener");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const convidar = useServerFn(convidarColaborador);
  const mc = useMutation({
    mutationFn: () => {
      const cel = conv.celular.replace(/\D/g, "");
      return convidar({ data: { vinculoId, email: conv.email.trim() || null, celular: cel ? `+${cel.length <= 11 ? "55" + cel : cel}` : null } });
    },
    onSuccess: (r) => {
      toast.success(r.emailFalhou || r.whatsapp === "falhou" ? "Convite criado, mas um canal falhou. Veja na ficha." : "Convite enviado.");
      recarregar();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isError) return <MolduraEquipe aba="colaboradores"><p className="eq-nota">{(q.error as Error).message}</p></MolduraEquipe>;
  if (!d || !pessoa) return <MolduraEquipe aba="colaboradores"><p className="eq-nota">Carregando a ficha…</p></MolduraEquipe>;
  const P = (k: keyof PessoaFicha, v: string | boolean) => setPessoa({ ...pessoa, [k]: v });
  const campo = (k: keyof PessoaFicha, rotulo: string, props: Record<string, unknown> = {}) => (
    <label className="eq-campo">{rotulo}
      <input value={String(pessoa[k] ?? "")} onChange={(e) => P(k, e.target.value)} disabled={!d.podeEditar} autoComplete="off" {...props} />
    </label>
  );
  const ed = d.podeEditar;
  const anexosDe = (t: string) => d.anexos.filter((a) => a.tipo === t);

  return (
    <MolduraEquipe aba="colaboradores">
      <div className="eq-cab">
        <div>
          <span className="eq-olho"><Link to="/equipe">Colaboradores</Link> › Ficha</span>
          <h1>{d.nome}</h1>
          <p>
            {d.cargo ?? "Sem cargo"} · {d.unidade ?? "—"} · {TIPOS_VINCULO.find((t) => t.valor === d.tipoVinculo)?.nome ?? d.tipoVinculo} ·
            matrícula {d.matricula ?? "—"} · desde {dataBr(d.desde)}
            {d.origem === "cadastro_existente" ? " · cadastrado como já registrado" : ""}
          </p>
        </div>
        <div className="eq-acoes-topo">
          <Link to="/equipe/ficha/$vinculoId" params={{ vinculoId }} className="eq-acao">Ficha para o contador</Link>
        </div>
      </div>

      <div className="eq-blocos">
        <section className="eq-cartao eq-form">
          <h2>{d.situacao === "ativo" ? "Cadastro completo" : d.situacao === "aguardando_documentos" ? "Aguardando documentos" : d.situacao}</h2>
          {d.faltam.length ? (
            <p>Falta: <b>{d.faltam.map(nomeDoDocumento).join(", ")}</b>. Preencha abaixo e salve.</p>
          ) : <p>Nada faltando.</p>}
          <p className="eq-nota">eSocial: {d.esocial.status === "enviado" ? `admissão enviada em ${dataBr(d.esocial.enviadoEm)} (recibo ${d.esocial.recibo})` : d.esocial.status === "ja_registrado" ? "já registrado (cadastrado por «Já registrados»)" : "admissão ainda não enviada pelo contador"}.</p>
          {!ed ? <p className="eq-nota">Você pode ver esta ficha, mas completar é de quem admite nesta unidade ou administra o cliente.</p> : null}
        </section>

        <CartaoContrato d={d} />
        <BlocoSalarioJornada d={d} />

        <Bloco titulo="Foto">
          <div className="eq-foto-ficha">
            {d.fotoUrl ? <img src={d.fotoUrl} alt={`Foto de ${d.nome}`} /> : <span className="eq-nota">Sem foto.</span>}
            {ed ? (
              <label className="eq-anexo-botao">{enviando === "foto" ? "Enviando…" : d.fotoUrl ? "Trocar foto" : "Escolher foto"}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void anexar("foto", f); }} />
              </label>
            ) : null}
          </div>
        </Bloco>

        <Bloco titulo="Pessoa">
          <div className="eq-grade">
            {campo("nascimento", "Data de nascimento", { type: "date" })}
            {campo("celular", "Celular", { inputMode: "tel" })}
            {campo("email", "E-mail", { type: "email" })}
            <label className="eq-campo">Escolaridade
              <select value={pessoa.escolaridade} onChange={(e) => P("escolaridade", e.target.value)} disabled={!ed}>
                <option value="">—</option>
                {ESCOLARIDADES.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo}</option>)}
              </select>
            </label>
            <label className="eq-campo">Raça/cor (autodeclarada)
              {d.veSensivel ? (
                <select value={racaCor || d.racaCor || ""} onChange={(e) => setRacaCor(e.target.value)} disabled={!ed}>
                  <option value="">Ainda não informada</option>
                  {RACAS_COR.map((r) => <option key={r.valor} value={r.valor}>{r.nome}</option>)}
                </select>
              ) : d.racaCorRegistrada ? (
                <input value="Registrada (só o Diretor vê)" disabled />
              ) : (
                <select value={racaCor} onChange={(e) => setRacaCor(e.target.value)} disabled={!ed}>
                  <option value="">Pergunte à pessoa…</option>
                  {RACAS_COR.map((r) => <option key={r.valor} value={r.valor}>{r.nome}</option>)}
                </select>
              )}
            </label>
          </div>
          <p className="eq-nota">Raça/cor é dado sensível: depois de registrada, só o Diretor do cliente e a própria pessoa veem.</p>
        </Bloco>

        <Bloco titulo="Documentos">
          <div className="eq-grade">
            {campo("rg_numero", "Número do RG")}
            <div className="eq-grade eq-grade--dupla">{campo("rg_orgao", "Órgão")}{campo("rg_uf", "UF", { maxLength: 2 })}</div>
            {campo("rg_emissao", "Emissão do RG", { type: "date" })}
            {campo("pis", "PIS (11 números)", { inputMode: "numeric" })}
            <label className="eq-campo eq-campo--check">
              <input type="checkbox" checked={pessoa.ctps_digital} onChange={(e) => P("ctps_digital", e.target.checked)} disabled={!ed} /> CTPS digital (vale o CPF)
            </label>
            {!pessoa.ctps_digital ? <div className="eq-grade eq-grade--dupla">{campo("ctps_numero", "CTPS número")}{campo("ctps_serie", "Série")}</div> : <span />}
          </div>
          <h3>ASO admissional</h3>
          <p className="eq-nota">{d.aso ? `Atual: ${dataBr(d.aso.dataDocumento)} · ${d.aso.resultado ?? "—"}${d.aso.validade ? ` · vale até ${dataBr(d.aso.validade)}` : ""}` : "Nenhum registrado."}</p>
          {ed ? (
            <div className="eq-grade">
              <label className="eq-campo">Data do exame<input type="date" value={aso.data_documento} onChange={(e) => setAso({ ...aso, data_documento: e.target.value })} /></label>
              <label className="eq-campo">Resultado
                <select value={aso.resultado} onChange={(e) => setAso({ ...aso, resultado: e.target.value })}><option value="">—</option><option value="apto">Apto</option><option value="inapto">Inapto</option></select>
              </label>
              <label className="eq-campo">Médico / CRM<input value={aso.medico} onChange={(e) => setAso({ ...aso, medico: e.target.value })} /></label>
              <label className="eq-campo">Validade<input type="date" value={aso.validade} onChange={(e) => setAso({ ...aso, validade: e.target.value })} /></label>
            </div>
          ) : null}
          {d.exigeCref || d.cref ? (
            <>
              <h3>CREF</h3>
              <p className="eq-nota">{d.cref ? `Atual: ${d.cref.numero ?? "—"}/${d.cref.uf ?? ""}${d.cref.validade ? ` · vale até ${dataBr(d.cref.validade)}` : ""}` : "Nenhum registrado."}</p>
              {ed ? (
                <div className="eq-grade">
                  <label className="eq-campo">Número<input value={cref.numero} onChange={(e) => setCref({ ...cref, numero: e.target.value })} /></label>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">UF<input value={cref.uf} maxLength={2} onChange={(e) => setCref({ ...cref, uf: e.target.value })} /></label>
                    <label className="eq-campo">Categoria<input value={cref.categoria} onChange={(e) => setCref({ ...cref, categoria: e.target.value })} /></label>
                  </div>
                  <label className="eq-campo">Validade<input type="date" value={cref.validade} onChange={(e) => setCref({ ...cref, validade: e.target.value })} /></label>
                </div>
              ) : null}
            </>
          ) : null}
        </Bloco>

        <Bloco titulo="Endereço">
          <div className="eq-grade">
            {campo("cep", "CEP", { inputMode: "numeric" })}
            {campo("logradouro", "Rua")}
            <div className="eq-grade eq-grade--dupla">{campo("numero", "Número")}{campo("complemento", "Complemento")}</div>
            {campo("bairro", "Bairro")}
            <div className="eq-grade eq-grade--dupla">{campo("cidade", "Cidade")}{campo("uf", "UF", { maxLength: 2 })}</div>
          </div>
        </Bloco>

        <Bloco titulo="Contato de emergência">
          <div className="eq-grade">
            {campo("emergencia_nome", "Nome")}
            {campo("emergencia_parentesco", "Parentesco")}
            {campo("emergencia_telefone", "Telefone", { inputMode: "tel" })}
          </div>
        </Bloco>

        <Bloco titulo="Conta para receber">
          {d.contas.length ? (
            <ul className="eq-lista-contas">
              {d.contas.map((c) => (
                <li key={c.id}>
                  {c.banco ? `TED · ${c.banco} · ag. ${c.agencia} · conta ${c.conta}${c.tipoConta ? ` (${TIPOS_CONTA.find((t) => t.valor === c.tipoConta)?.nome ?? c.tipoConta})` : ""}`
                    : `Pix · ${TIPOS_PIX.find((t) => t.valor === c.pixTipo)?.nome ?? c.pixTipo} · ${c.pixChave}`}
                  {c.principal ? <b> · principal</b> : null}
                  {ed ? <button type="button" className="eq-acao" disabled={m.isPending} onClick={() => m.mutate({ desativarContas: [c.id] })}>Desativar</button> : null}
                </li>
              ))}
            </ul>
          ) : <p className="eq-nota">Nenhuma conta ativa.</p>}
          {ed ? (
            <>
              <h3>Incluir TED</h3>
              <div className="eq-grade">
                <label className="eq-campo">Banco
                  <select value={conta.banco_entidade_id} onChange={(e) => setConta({ ...conta, banco_entidade_id: e.target.value })}>
                    <option value="">—</option>
                    {(bancos.data?.bancos ?? []).map((b) => <option key={b.id} value={b.id}>{b.cod} · {b.n}</option>)}
                  </select>
                </label>
                <label className="eq-campo">Tipo de conta
                  <select value={conta.tipo_conta} onChange={(e) => setConta({ ...conta, tipo_conta: e.target.value })}>
                    {TIPOS_CONTA.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                  </select>
                </label>
                <div className="eq-grade eq-grade--dupla">
                  <label className="eq-campo">Agência<input value={conta.agencia} onChange={(e) => setConta({ ...conta, agencia: e.target.value })} inputMode="numeric" /></label>
                  <label className="eq-campo">Dígito<input value={conta.agencia_digito} maxLength={2} onChange={(e) => setConta({ ...conta, agencia_digito: e.target.value })} /></label>
                </div>
                <div className="eq-grade eq-grade--dupla">
                  <label className="eq-campo">Conta<input value={conta.conta} onChange={(e) => setConta({ ...conta, conta: e.target.value })} inputMode="numeric" /></label>
                  <label className="eq-campo">Dígito<input value={conta.conta_digito} maxLength={2} onChange={(e) => setConta({ ...conta, conta_digito: e.target.value })} /></label>
                </div>
              </div>
              <h3>Incluir chave Pix</h3>
              {chaves.map((c, i) => (
                <div className="eq-pix-linha" key={i}>
                  <select value={c.tipo} onChange={(e) => setChaves(chaves.map((x, j) => (j === i ? { ...x, tipo: e.target.value as ChavePix["tipo"] } : x)))}>
                    <option value="">Tipo…</option>
                    {TIPOS_PIX.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                  </select>
                  <input value={c.chave} placeholder="Chave" onChange={(e) => setChaves(chaves.map((x, j) => (j === i ? { ...x, chave: e.target.value } : x)))} />
                  <button type="button" className="eq-acao" onClick={() => setChaves(chaves.filter((_, j) => j !== i))}>Remover</button>
                </div>
              ))}
              {chaves.length < MAX_CHAVES_PIX ? (
                <button type="button" className="eq-acao" onClick={() => setChaves([...chaves, { tipo: "" as ChavePix["tipo"], chave: "" }])}>+ Adicionar chave Pix</button>
              ) : null}
            </>
          ) : null}
        </Bloco>

        <Bloco titulo="Anexos (opcionais)">
          <ul className="eq-lista-contas">
            {TIPOS_ANEXO.filter((t) => t !== "foto").map((t) => (
              <li key={t}>
                <span>{nomeDoDocumento(t)}</span>
                {anexosDe(t).map((a, i) => <button key={a.caminho} type="button" className="eq-acao" onClick={() => void abrirArquivo(a.caminho)}>Abrir{anexosDe(t).length > 1 ? ` ${i + 1}` : ""}</button>)}
                {ed ? (
                  <label className="eq-anexo-botao">{enviando === t ? "Enviando…" : "Anexar foto ou PDF"}
                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void anexar(t, f); }} />
                  </label>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="eq-nota">O arquivo abre por um link que vale 10 minutos.</p>
        </Bloco>

        <Bloco titulo="Acesso ao M4">
          {d.login.tem ? <p>Já tem login no M4.</p>
            : !d.login.acesso ? <p className="eq-nota">O cargo «{d.cargo ?? "—"}» não dá acesso ao M4. Professores e equipe sem login ficam só no Equipe e na folha.</p>
            : d.login.convite ? <p>Convite enviado em {dataBr(d.login.convite.enviadoEm)}; vale até {dataBr(d.login.convite.expiraEm)}. Reenviar ou cancelar fica em <Link to="/configuracoes">Configurações › Pessoas e acessos</Link>.</p>
            : ed ? (
              <>
                <p>O cargo dá acesso ao M4 como <b>{d.login.acessoNome}</b>. Mande o convite: a pessoa confirma o CPF e cria e-mail e senha.</p>
                <div className="eq-grade">
                  <label className="eq-campo">E-mail<input type="email" value={conv.email} onChange={(e) => setConv({ ...conv, email: e.target.value })} /></label>
                  <label className="eq-campo">Celular (WhatsApp)<input inputMode="tel" value={conv.celular} onChange={(e) => setConv({ ...conv, celular: e.target.value })} placeholder="11 91234-5678" /></label>
                </div>
                <div className="eq-fim"><button type="button" className="eq-botao" disabled={mc.isPending || (!conv.email.trim() && !conv.celular.trim())} onClick={() => mc.mutate()}>{mc.isPending ? "Enviando…" : "Enviar convite"}</button></div>
              </>
            ) : <p className="eq-nota">Sem login. O convite é de quem admite nesta unidade.</p>}
        </Bloco>

        {ed ? (
          <div className="eq-fim eq-fim--fixo">
            <button type="button" className="eq-botao" disabled={m.isPending} onClick={() => m.mutate({})}>{m.isPending ? "Salvando…" : "Salvar"}</button>
          </div>
        ) : null}
      </div>
    </MolduraEquipe>
  );
}
