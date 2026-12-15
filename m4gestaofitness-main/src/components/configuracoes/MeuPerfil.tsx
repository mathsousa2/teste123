import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/components/app/useMyProfile";
import { cadastrarMeuCpf, lerMeuPerfil, lerMeusDados, salvarMeuPerfil, salvarMeusDados, type MinhaFicha } from "@/lib/m4/meuPerfil.functions";
import { CAMPOS_PESSOA, ESCOLARIDADES, validarDadosPessoais, type CampoPessoa, type DadosPessoais } from "@/lib/m4/pessoa";
import { sendPasswordReset } from "@/lib/shared/passwordReset";
import { formatPhoneBR } from "@/lib/care/phone";
import { meusAcessos } from "@/lib/m4/pessoas.functions";
import { minhaAtuacao } from "@/lib/m4/cadastro.functions";
import { FRENTES, NOME_NIVEL, nomeDoTipo } from "@/lib/m4/cadastro";
import { MODULES } from "@/lib/modules/registry";
import type { ModuloComPapel, Unidade } from "@/lib/m4/pessoas";
import { rotuloPapelFinance } from "@/lib/finance/roles";
import { LEGAL_ROLE_LABEL } from "@/lib/legal/acesso.functions";
import { MODULE_LIST } from "@/lib/modules/registry";
import { ModuleIcon } from "@/components/app/ModuleMark";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";

/**
 * MEU PERFIL — veio de `/conta` para dentro de Configurações (09/12/2026,
 * decisão do Gustavo: «perfil vai para configurações»). Nome, e-mail, senha e
 * os módulos numa tela só.
 *
 * O que continua valendo de `/conta` (ver o histórico lá):
 * · salva só o nome (`updateMyDisplayName`) — o gênero saiu deste caminho;
 * · não há login por Google: o e-mail e a senha são os do próprio M4;
 * · o texto da senha é neutro («defina»), porque não dá para medir se a conta
 *   já tem senha.
 *
 * 10/12/2026: completo como no mockup — foto (bucket perfis-fotos, 0194), telefone,
 * ficha cadastral só leitura e «Trocar senha» por link (a senha não se digita mais aqui).
 */
export function MeuPerfil() {
  const qc = useQueryClient();
  const ler = useServerFn(lerMeuPerfil);
  const salvarFn = useServerFn(salvarMeuPerfil);
  const reenviar = useServerFn(sendPasswordReset);
  const { data: ficha, isLoading, isError, error } = useQuery({ queryKey: ["m4", "meuPerfil"], queryFn: () => ler(), retry: false, staleTime: 30_000 });

  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  // foto: undefined = não mexeu; null = tirar; {path,url} = nova, já no storage, falta salvar
  const [foto, setFoto] = useState<{ path: string; url: string } | null | undefined>(undefined);
  const [subindo, setSubindo] = useState(false);
  const [emailAtual, setEmailAtual] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [novoEmail, setNovoEmail] = useState("");
  const [linkSenha, setLinkSenha] = useState<"enviando" | "enviado" | null>(null);

  useEffect(() => {
    if (!ficha) return;
    setNome(ficha.nome ?? "");
    setFone(formatPhoneBR(ficha.telefone) || "");
  }, [ficha]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmailAtual(data.user?.email ?? ""));
  }, []);

  const salvarM = useMutation({
    mutationFn: () => salvarFn({ data: { nome: nome.trim(), telefone: fone.trim(), fotoPath: foto === undefined ? undefined : (foto?.path ?? null) } }),
    onSuccess: () => {
      toast.success("Perfil salvo.");
      setFoto(undefined);
      qc.invalidateQueries({ queryKey: ["m4", "meuPerfil"] });
      invalidarIdentidade(qc);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar"),
  });

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    if (!/^image\/(jpeg|png)$/.test(arquivo.type)) return toast.error("Use uma foto JPG ou PNG.");
    setSubindo(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sessão expirada. Entre de novo.");
      const blob = await recortarCentro(arquivo, 512);
      const path = `${u.user.id}/${Date.now()}.jpg`;
      const { error: e1 } = await supabase.storage.from("perfis-fotos").upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (e1) throw new Error(e1.message);
      setFoto({ path, url: URL.createObjectURL(blob) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui enviar a foto.");
    } finally {
      setSubindo(false);
    }
  }

  async function trocarEmail() {
    const v = novoEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return toast.error("E-mail inválido.");
    if (v === emailAtual) return toast.info("É o mesmo e-mail de hoje.");
    const { error } = await supabase.auth.updateUser({ email: v });
    if (error) return toast.error(error.message);
    setTrocando(false);
    setNovoEmail("");
    toast.success("Enviamos um link de confirmação para o novo endereço.");
  }

  async function trocarSenha() {
    if (!emailAtual) return toast.error("Sua conta não tem e-mail para receber o link.");
    setLinkSenha("enviando");
    try {
      // A senha é uma só para todos os módulos; o link volta para a redefinição de sempre.
      await reenviar({ data: { email: emailAtual, moduleKey: "care" } });
      setLinkSenha("enviado");
    } catch (e) {
      setLinkSenha(null);
      toast.error(e instanceof Error ? e.message : "Não consegui enviar o link.");
    }
  }

  const fotoMostrada = foto === undefined ? ficha?.fotoUrl ?? null : foto?.url ?? null;
  const temFoto = !!fotoMostrada;
  const iniciais = (nome || ficha?.nome || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
  const mudou = !!ficha && (nome.trim() !== (ficha.nome ?? "") || fone.trim() !== (formatPhoneBR(ficha.telefone) || "") || foto !== undefined);

  return (
    <>
      <section className="m4c-caixa" aria-labelledby="m4c-perfil">
        <h2 id="m4c-perfil">Meu perfil</h2>
        <p className="m4c-ex">Vale em todos os módulos.</p>
        {isLoading ? (
          <p className="m4c-ex" style={{ margin: 0 }}>Lendo o seu perfil…</p>
        ) : isError || !ficha ? (
          <p className="m4c-ex" role="alert" style={{ margin: 0 }}>
            Não consegui ler o seu perfil{error instanceof Error ? `: ${error.message}` : ""}. Nada foi alterado.
          </p>
        ) : (
          <>
            <div className="m4c-foto">
              <span className="m4c-av" aria-hidden={!temFoto}>
                {temFoto ? <img src={fotoMostrada!} alt="Sua foto" /> : iniciais}
              </span>
              <div>
                <b>Foto do perfil</b>
                <small>Quadrada, no formato do M4. JPG ou PNG; a gente recorta o centro.</small>
                <div className="m4c-foto-bt">
                  <label className="m4c-bt m4c-bt--claro" aria-disabled={subindo}>
                    {subindo ? "Enviando…" : temFoto ? "Trocar foto" : "Escolher foto"}
                    <input type="file" accept="image/jpeg,image/png" hidden disabled={subindo} onChange={(e) => { escolherFoto(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  {temFoto && (
                    <button type="button" className="m4c-bt m4c-bt--claro" onClick={() => setFoto(null)}>
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="m4c-campos">
              <label className="m4c-campo">
                Como aparece
                <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="nickname" />
                <small>É este nome que as outras pessoas do M4 veem.</small>
              </label>
              <label className="m4c-campo">
                Telefone (WhatsApp)
                <input value={fone} onChange={(e) => setFone(e.target.value)} inputMode="tel" autoComplete="tel-national" placeholder="(11) 90000-0000" />
                <small>
                  {!ficha.telefone ? "Por ele chegam os avisos do Matheus IV." : ficha.telefoneVerificado ? "Confirmado." : "Ainda não confirmado."}
                </small>
              </label>
            </div>
            <div className="m4c-acoes">
              {mudou && <span className="m4c-pendente">Alterações não salvas</span>}
              <button type="button" className="m4c-bt" onClick={() => salvarM.mutate()} disabled={salvarM.isPending || subindo || !mudou}>
                {salvarM.isPending ? "Salvando…" : "Salvar"}
              </button>
            </div>
          </>
        )}
      </section>

      {ficha && <FichaCadastral ficha={ficha} />}
      <MeusDadosPessoais />
      <MinhaFuncao />
      <MeusModulos />

      <section className="m4c-caixa" aria-labelledby="m4c-acesso">
        <h2 id="m4c-acesso">Acesso</h2>
        <p className="m4c-ex">O e-mail e a senha com que você entra no M4.</p>

        <div className="m4c-ln">
          <div style={{ flex: 1, minWidth: 0 }}>
            <b className="block text-[14.5px]">E-mail</b>
            <span className="m4c-email-atual">{emailAtual === null ? "…" : emailAtual || "sem e-mail"}</span>
          </div>
          {!trocando && (
            <button type="button" className="m4c-bt m4c-bt--claro" onClick={() => setTrocando(true)}>
              Trocar e-mail
            </button>
          )}
        </div>
        {trocando && (
          <div className="m4c-trocar">
            <label className="m4c-campo">
              Novo e-mail
              <input type="email" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} autoComplete="email" placeholder="novo@email.com.br" />
              <small>Enviamos um link de confirmação para o novo endereço. O atual continua valendo até você confirmar.</small>
            </label>
            <div className="m4c-acoes" style={{ marginTop: 0 }}>
              <button type="button" className="m4c-bt m4c-bt--claro" onClick={() => setTrocando(false)}>
                Cancelar
              </button>
              <button type="button" className="m4c-bt" onClick={trocarEmail}>
                Enviar confirmação
              </button>
            </div>
          </div>
        )}

        <div className="m4c-ln">
          <div style={{ flex: 1, minWidth: 0 }}>
            <b className="block text-[14.5px]">Senha</b>
            <span className="block text-[13px] text-[#5b6e75]" role="status">
              {linkSenha === "enviado"
                ? `Link enviado para ${emailAtual}. Ele vale por uma hora.`
                : "Enviamos um link para o seu e-mail para criar outra."}
            </span>
          </div>
          <button type="button" className="m4c-bt m4c-bt--claro" onClick={trocarSenha} disabled={linkSenha === "enviando"}>
            {linkSenha === "enviando" ? "Enviando…" : linkSenha === "enviado" ? "Enviar de novo" : "Trocar senha"}
          </button>
        </div>
      </section>
    </>
  );
}

/** Recorta o quadrado do centro e reduz para `lado` px, em JPG — o arquivo chega pronto ao storage. */
async function recortarCentro(arquivo: File, lado: number): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo);
  const q = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(lado, q);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("O navegador não deixou recortar a foto.");
  ctx.drawImage(bmp, (bmp.width - q) / 2, (bmp.height - q) / 2, q, q, 0, 0, c.width, c.height);
  bmp.close();
  return await new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui preparar a foto."))), "image/jpeg", 0.88));
}

/** Ficha cadastral: só leitura, vem do RH. 🔴 §3: sem cadastro ≠ campos vazios — diz que não foi feito. */
function FichaCadastral({ ficha }: { ficha: MinhaFicha }) {
  const c = ficha.cadastro;
  const linhas: [string, string][] = [];
  if (c) {
    linhas.push(["Nome completo", c.nomeCompleto]);
    if (c.cpf) linhas.push(["CPF", c.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")]);
    if (c.admissao) linhas.push(["Admissão", c.admissao.split("-").reverse().join("/")]);
    if (c.vinculo) linhas.push(["Vínculo", nomeDoTipo(c.vinculo)]);
  }
  for (const f of ficha.funcoes) {
    linhas.push(["Cargo", f.cargo]);
    linhas.push([f.empresa === "M4 Gestão Fitness" ? "Empresa" : "Unidade", f.empresa === "M4 Gestão Fitness" ? f.empresa : `${f.empresa} · ${f.unidades}`]);
  }
  return (
    <section className="m4c-caixa" aria-labelledby="m4c-ficha-cad">
      <h2 id="m4c-ficha-cad">Ficha cadastral</h2>
      <p className="m4c-ex">
        {c ? "Vem do cadastro do RH. Para corrigir, fale com o RH." : "O RH ainda não fez o seu cadastro no M4 Equipe. Por enquanto aparece só o seu cargo."}
      </p>
      {linhas.length > 0 ? (
        <dl className="m4c-dl">
          {linhas.map(([t, v], i) => (
            <div key={i}>
              <dt>{t}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-[13px] text-[#5b6e75]">Nenhum cargo registrado ainda.</p>
      )}
      <p className="m4c-nota">Matrícula e jornada ainda não fazem parte do cadastro. Nascimento, documentos e endereço ficam em «Meus dados pessoais», abaixo.</p>
    </section>
  );
}

type Formulario = Record<CampoPessoa, string>;
const paraFormulario = (d: DadosPessoais): Formulario =>
  Object.fromEntries(CAMPOS_PESSOA.map((c) => [c, d[c] ?? ""])) as Formulario;

/** Os grupos da tela, na ordem; `tipo` muda só o controle. Nome civil e CPF entram à parte (só leitura). */
const GRUPOS: { titulo: string; campos: { c: CampoPessoa; rotulo: string; tipo?: "date" | "email" | "tel" | "uf" | "escolaridade"; ajuda?: string; auto?: string }[] }[] = [
  {
    titulo: "Identidade",
    campos: [
      { c: "nome_social", rotulo: "Nome social", ajuda: "Se você usa um nome diferente do civil." },
      { c: "nascimento", rotulo: "Nascimento", tipo: "date", auto: "bday" },
      { c: "passaporte", rotulo: "Passaporte" },
      { c: "pais", rotulo: "País", ajuda: "De nascimento ou do passaporte.", auto: "country-name" },
    ],
  },
  {
    titulo: "Documentos",
    campos: [
      { c: "rg_numero", rotulo: "RG · número" },
      { c: "rg_orgao", rotulo: "RG · órgão emissor", ajuda: "Ex.: SSP" },
      { c: "rg_uf", rotulo: "RG · UF", tipo: "uf" },
      { c: "rg_emissao", rotulo: "RG · emissão", tipo: "date" },
      { c: "pis", rotulo: "PIS / PASEP / NIT", ajuda: "11 dígitos." },
      { c: "ctps_numero", rotulo: "CTPS · número" },
      { c: "ctps_serie", rotulo: "CTPS · série" },
    ],
  },
  { titulo: "Escolaridade", campos: [{ c: "escolaridade", rotulo: "Escolaridade", tipo: "escolaridade" }] },
  {
    titulo: "Contato",
    campos: [
      { c: "celular", rotulo: "Celular", tipo: "tel", auto: "tel-national" },
      { c: "email", rotulo: "E-mail pessoal", tipo: "email", auto: "email", ajuda: "Não muda o e-mail com que você entra no M4." },
    ],
  },
  {
    titulo: "Endereço",
    campos: [
      { c: "cep", rotulo: "CEP", auto: "postal-code" },
      { c: "logradouro", rotulo: "Logradouro", auto: "address-line1" },
      { c: "numero", rotulo: "Número" },
      { c: "complemento", rotulo: "Complemento", auto: "address-line2" },
      { c: "bairro", rotulo: "Bairro" },
      { c: "cidade", rotulo: "Cidade", auto: "address-level2" },
      { c: "uf", rotulo: "UF", tipo: "uf", auto: "address-level1" },
    ],
  },
  {
    titulo: "Contato de emergência",
    campos: [
      { c: "emergencia_nome", rotulo: "Nome" },
      { c: "emergencia_parentesco", rotulo: "Parentesco", ajuda: "Ex.: mãe, cônjuge." },
      { c: "emergencia_telefone", rotulo: "Telefone", tipo: "tel" },
    ],
  },
];

/**
 * Meus dados pessoais (`m4_pessoas`, 0264): a própria pessoa preenche. Sem CPF ligado ao login, pede o CPF
 * primeiro. Nome civil e CPF só leitura (o CPF chega mascarado do servidor); troca é com o RH.
 * 🔴 §3: falha de leitura ≠ ficha vazia — diz que não leu e não mostra formulário.
 */
function MeusDadosPessoais() {
  const qc = useQueryClient();
  const ler = useServerFn(lerMeusDados);
  const salvarFn = useServerFn(salvarMeusDados);
  const cadastrarFn = useServerFn(cadastrarMeuCpf);
  const { data, isLoading, isError, error } = useQuery({ queryKey: ["m4", "meusDados"], queryFn: () => ler(), retry: false, staleTime: 30_000 });

  const [form, setForm] = useState<Formulario | null>(null);
  const [cpf, setCpf] = useState("");
  const [nomeCivil, setNomeCivil] = useState("");
  const base = data?.pessoa ? paraFormulario(data.pessoa.dados) : null;

  useEffect(() => {
    if (data?.pessoa) setForm(paraFormulario(data.pessoa.dados));
  }, [data]);

  const salvarM = useMutation({
    mutationFn: async () => {
      const r = validarDadosPessoais(form);
      if (!r.ok) throw new Error(r.mensagem);
      return salvarFn({ data: r.dados });
    },
    onSuccess: () => {
      toast.success("Dados pessoais salvos.");
      qc.invalidateQueries({ queryKey: ["m4", "meusDados"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar"),
  });

  const cpfM = useMutation({
    mutationFn: () => cadastrarFn({ data: { cpf: cpf.trim(), nome: nomeCivil.trim() } }),
    onSuccess: () => {
      toast.success("CPF cadastrado.");
      setCpf("");
      setNomeCivil("");
      qc.invalidateQueries({ queryKey: ["m4", "meusDados"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao cadastrar o CPF"),
  });

  const mudou = !!form && !!base && CAMPOS_PESSOA.some((c) => form[c] !== base[c]);
  const mudar = (c: CampoPessoa, v: string) => setForm((f) => (f ? { ...f, [c]: v } : f));

  return (
    <section className="m4c-caixa" aria-labelledby="m4c-dados-pessoais">
      <h2 id="m4c-dados-pessoais">Meus dados pessoais</h2>
      {isLoading ? (
        <p className="m4c-ex" style={{ margin: 0 }}>Lendo os seus dados…</p>
      ) : isError || !data ? (
        <p className="m4c-ex" role="alert" style={{ margin: 0 }}>
          Não consegui ler os seus dados pessoais{error instanceof Error ? `: ${error.message}` : ""}. Nada foi alterado.
        </p>
      ) : !data.pessoa ? (
        <>
          <p className="m4c-ex">Cadastre seu CPF. Ele liga o seu login à sua ficha de pessoa; depois disso, só o RH troca.</p>
          <div className="m4c-campos">
            <label className="m4c-campo">
              CPF
              <input value={cpf} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
            </label>
            <label className="m4c-campo">
              Nome civil completo
              <input value={nomeCivil} onChange={(e) => setNomeCivil(e.target.value)} autoComplete="name" />
              <small>Como está no documento.</small>
            </label>
          </div>
          <div className="m4c-acoes">
            <button type="button" className="m4c-bt" onClick={() => cpfM.mutate()} disabled={cpfM.isPending || !cpf.trim() || !nomeCivil.trim()}>
              {cpfM.isPending ? "Cadastrando…" : "Cadastrar CPF"}
            </button>
          </div>
        </>
      ) : form ? (
        <>
          <p className="m4c-ex">Você mesmo preenche e corrige. Nome civil e CPF só o RH troca.</p>
          <h3 className="m4c-grupo">Identidade</h3>
          <dl className="m4c-dl" style={{ marginBottom: 12 }}>
            <div>
              <dt>Nome civil</dt>
              <dd>{data.pessoa.nomeCivil || "—"}</dd>
            </div>
            <div>
              <dt>CPF</dt>
              <dd>{data.pessoa.cpfMascarado || "—"}</dd>
            </div>
          </dl>
          {GRUPOS.map((g, gi) => (
            <div key={g.titulo}>
              {gi > 0 && <h3 className="m4c-grupo">{g.titulo}</h3>}
              <div className="m4c-campos">
                {g.campos.map((f) => (
                  <label key={f.c} className="m4c-campo">
                    {f.rotulo}
                    {f.tipo === "escolaridade" ? (
                      <select value={form[f.c]} onChange={(e) => mudar(f.c, e.target.value)}>
                        <option value="">Não informada</option>
                        {ESCOLARIDADES.map((e) => (
                          <option key={e.valor} value={e.valor}>
                            {e.rotulo}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.tipo === "date" || f.tipo === "email" || f.tipo === "tel" ? f.tipo : "text"}
                        value={form[f.c]}
                        onChange={(e) => mudar(f.c, f.tipo === "uf" ? e.target.value.toUpperCase() : e.target.value)}
                        maxLength={f.tipo === "uf" ? 2 : undefined}
                        inputMode={f.tipo === "tel" ? "tel" : f.c === "cep" || f.c === "pis" ? "numeric" : undefined}
                        autoComplete={f.auto ?? "off"}
                      />
                    )}
                    {f.ajuda && <small>{f.ajuda}</small>}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="m4c-acoes">
            {mudou && <span className="m4c-pendente">Alterações não salvas</span>}
            <button type="button" className="m4c-bt" onClick={() => salvarM.mutate()} disabled={salvarM.isPending || !mudou}>
              {salvarM.isPending ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}

const CARE_ROLE_LABEL: Record<string, string> = {
  gerente_geral: "Gerente geral", gerente_unidade: "Gerente da unidade", lider: "Líder",
  tecnico: "Técnico", professor: "Professor", estagiario: "Estagiário",
};
const LEGAL_LABEL = LEGAL_ROLE_LABEL as Record<string, string>;

function rotuloPapel(mod: ModuloComPapel, papel: string): string {
  if (mod === "finance") return rotuloPapelFinance(papel);
  if (mod === "care") return CARE_ROLE_LABEL[papel] ?? papel;
  return LEGAL_LABEL[papel] ?? papel;
}

function textoUnidades(unidades: Unidade[]): string | null {
  if (unidades.length === 0) return null;
  const nomes = unidades.map((u) => u.nome).filter((n): n is string => !!n);
  const semNome = unidades.length - nomes.length;
  if (semNome === 0) return nomes.join(", ");
  const anonimas = semNome === 1 ? "1 unidade não identificada" : `${semNome} unidades não identificadas`;
  return [...nomes, anonimas].join(", ");
}

/**
 * Em que eu entro, com que papel e em quais unidades.
 * 🔴 Três estados (§3): falha de consulta NÃO vira «você não entra em nenhum
 * módulo» — na tela da própria pessoa, essa frase faz ela parar de tentar.
 */
function MeusModulos() {
  const buscar = useServerFn(meusAcessos);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["m4", "meusAcessos"],
    queryFn: () => buscar(),
    retry: false,
    staleTime: 30_000,
  });

  return (
    <section className="m4c-caixa" aria-labelledby="m4c-modulos">
      <h2 id="m4c-modulos">Meus módulos</h2>
      {isLoading ? (
        <p className="m4c-ex" style={{ margin: 0 }}>Consultando os seus acessos…</p>
      ) : isError || !data ? (
        <>
          <p className="m4c-ex" style={{ margin: 0 }}>
            Não consegui ler os seus acessos. Uma das consultas falhou, e uma lista pela metade pareceria
            «você não entra neste módulo».
          </p>
          {error instanceof Error && <p className="mt-2 font-mono text-[11.5px] text-[#5b6e75]">{error.message}</p>}
        </>
      ) : (
        <>
          <p className="m4c-ex">
            {data.adminM4
              ? "Você administra o M4: entra em todos os módulos e pode dar acesso a outras pessoas."
              : "Onde você entra hoje. Quem muda isto é quem administra as unidades."}
          </p>
          {(() => {
            // Quem administra entra em todos os módulos em uso — a lista sai do registro, não dos papéis.
            const entradas: { m: (typeof MODULE_LIST)[number]; papel: string; un: string | null }[] = data.adminM4
              ? MODULE_LIST.filter((m) => m.status === "active").map((m) => {
                  const v = (data.modulos as Record<string, { papel: string; unidades: Unidade[] } | undefined>)[m.key];
                  return { m, papel: v ? rotuloPapel(m.key as ModuloComPapel, v.papel) : "Administrador", un: v ? textoUnidades(v.unidades) : null };
                })
              : (["finance", "care", "legal"] as const)
                  .filter((k) => !!data.modulos[k])
                  .map((k) => ({ m: MODULES[k], papel: rotuloPapel(k, data.modulos[k]!.papel), un: textoUnidades(data.modulos[k]!.unidades) }));
            if (entradas.length === 0) {
              return <p className="text-[13px] text-[#5b6e75]">Você ainda não entra em nenhum módulo. Fale com quem administra as unidades.</p>;
            }
            return entradas.map(({ m, papel, un }) => (
              // `<a>`: entrar num módulo é travessia de verdade (o servidor
              // reescreve head e theme-color por módulo).
              <a key={m.key} href={m.home ?? "/hub"} className="m4c-ln" style={{ textDecoration: "none", color: "inherit" }}>
                <ModuleIcon module={m} size={32} />
                <span className="flex-1 min-w-0 font-semibold text-[14px]">{m.submarca.nome}</span>
                <span className="text-right min-w-0">
                  <span className="block text-[13.5px] font-semibold">{papel}</span>
                  {un && <span className="block text-[12px] text-[#5b6e75]">{un}</span>}
                </span>
              </a>
            ));
          })()}
        </>
      )}
    </section>
  );
}

/**
 * Minha função — o modelo novo (cargo por empresa + nível por frente, camada 2).
 * Só o M4 Equipe já obedece a esses níveis; os outros módulos ainda usam o acesso
 * de «Meus módulos», logo abaixo, até cada um migrar. Por isso as duas caixas.
 * 🔴 §3: falha ≠ «sem função».
 */
function MinhaFuncao() {
  const buscar = useServerFn(minhaAtuacao);
  const { data, isLoading, isError } = useQuery({ queryKey: ["m4", "minhaAtuacao"], queryFn: () => buscar(), retry: false, staleTime: 30_000 });
  if (isLoading) return null;
  return (
    <section className="m4c-caixa" aria-labelledby="m4c-funcao">
      <h2 id="m4c-funcao">Minha função</h2>
      {isError || data === null ? (
        <p className="m4c-ex" style={{ margin: 0 }}>Não consegui ler a sua função agora. Tente de novo em instantes.</p>
      ) : !data || data.length === 0 ? (
        <p className="m4c-ex" style={{ margin: 0 }}>
          Você ainda não tem cargo no cadastro novo. Quem cadastra é o M4 Equipe.
        </p>
      ) : (
        <>
          <p className="m4c-ex">O seu cargo e o que ele alcança em cada módulo. Hoje só o M4 Equipe segue estes níveis; os outros módulos ainda seguem «Meus módulos», abaixo.</p>
          {data.map((a, i) => (
            <div key={i} style={{ marginTop: i ? 14 : 0 }}>
              <div className="m4c-ln" style={{ borderTop: 0 }}>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-[14px]">{a.cargo}</span>
                  <span className="block text-[12px] text-muted-foreground">{a.empresa} · {a.unidades}</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {FRENTES.filter((f) => a.niveis[f.k]).map((f) => {
                  const cor = f.modulo ? MODULES[f.modulo as keyof typeof MODULES]?.color : undefined;
                  return (
                    <span
                      key={f.k}
                      className="text-foreground rounded-md px-2 py-0.5 text-[12px] font-semibold"
                      style={{ background: cor ? `color-mix(in srgb, ${cor} 16%, var(--card))` : "var(--muted)" }}
                    >
                      {f.nome} · {NOME_NIVEL[a.niveis[f.k]] ?? a.niveis[f.k]}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

