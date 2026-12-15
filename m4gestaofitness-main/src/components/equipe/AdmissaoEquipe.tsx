/**
 * M4 Equipe › Nova admissão (D-56/D-57/D-60/D-63): o gerente preenche os 5 blocos e conclui. Faltando documento
 * obrigatório, a pessoa fica «aguardando documentos»; com tudo entregue, fica ativa. A matrícula sai sozinha
 * (por CNPJ, D-61). Grava tudo de uma vez (`m4_admitir`).
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { usePainelLembrado } from "@/components/marca/usePainelLembrado";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { admitir, opcoesAdmissao, type ResultadoAdmissao } from "@/lib/equipe/admissao.functions";
import {
  documentoPreenchido,
  documentosFaltando,
  documentosObrigatorios,
  ESCALAS,
  erroDaAdmissao,
  type ModoCadastro,
  FORM_VAZIO,
  nomeDoDocumento,
  paraBanco,
  sugestaoDoCargo,
  TIPOS_CONTA,
  TIPOS_PIX,
  RACAS_COR,
  MAX_CHAVES_PIX,
  type ChavePix,
  TIPOS_VINCULO,
  type FormAdmissao,
} from "@/lib/equipe/admissao";
import { MolduraEquipe } from "./MolduraEquipe";
import { usePreviaAlinhada } from "./usePreviaAlinhada";
import { lerFichasComuns } from "@/lib/m4/fichasComuns.functions";
import { supabase } from "@/integrations/supabase/client";
import { erroDoAnexo, type TipoAnexo } from "@/lib/equipe/anexos";
import { prepararAnexo, registrarAnexo } from "@/lib/equipe/anexos.functions";
import { CrachaDigital, type SituacaoCracha } from "./CrachaDigital";

function Bloco({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="eq-cartao eq-form eq-bloco">
      <h2><span className="eq-num">{n}</span>{titulo}</h2>
      {children}
    </section>
  );
}

/** Campo de anexo opcional: guarda o arquivo no formulário; o envio acontece depois de concluir a admissão. */
function Anexo({ tipo, rotulo, arquivo, onArquivo }: { tipo: TipoAnexo; rotulo: string; arquivo?: File; onArquivo: (t: TipoAnexo, f: File | null) => void }) {
  return (
    <div className="eq-anexo">
      {arquivo ? (
        <>
          <span className="eq-anexo-nome">📎 {arquivo.name}</span>
          <button type="button" className="eq-acao" onClick={() => onArquivo(tipo, null)}>Remover</button>
        </>
      ) : (
        <label className="eq-anexo-botao">
          {rotulo}
          <input
            type="file"
            accept={tipo === "foto" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const erro = erroDoAnexo(tipo, f);
              if (erro) return void toast.error(erro);
              onArquivo(tipo, f);
            }}
          />
        </label>
      )}
    </div>
  );
}

function Doc({ titulo, obrig, ok, children, anexo }: { t: string; titulo: string; obrig: boolean; ok: boolean; children: ReactNode; anexo?: ReactNode }) {
  return (
    <div className="eq-doc">
      <div className="eq-doc-cab">
        <b>{titulo}</b>
        {obrig ? <span className={ok ? "eq-pilula eq-pilula--ok" : "eq-pilula"}>{ok ? "preenchido" : "obrigatório"}</span> : <span className="eq-tenue">opcional</span>}
      </div>
      {children}
      {anexo}
    </div>
  );
}

export function AdmissaoEquipe({ modo = "admissao" }: { modo?: ModoCadastro }) {
  const existente = modo === "existente";
  const [empresaPedida, setEmpresaPedida] = useState<string | null>(null);
  const ler = useServerFn(opcoesAdmissao);
  const q = useQuery({ queryKey: ["equipe", "admissao", empresaPedida], queryFn: () => ler({ data: { empresaId: empresaPedida } }) });
  const lerBancos = useServerFn(lerFichasComuns);
  const bancos = useQuery({ queryKey: ["fichas-comuns"], queryFn: () => lerBancos(), staleTime: 5 * 60_000 });
  const d = q.data;
  const [f, setF] = useState<FormAdmissao>(FORM_VAZIO);
  const formRef = useRef<HTMLFormElement>(null);
  const ladoRef = useRef<HTMLElement>(null);
  const crachaRef = useRef<HTMLDivElement>(null);
  const [feito, setFeito] = useState<(ResultadoAdmissao & { anexosOk: number; anexosFalha: string[] }) | null>(null);
  const [anexos, setAnexos] = useState<Partial<Record<TipoAnexo, File>>>({});
  const onArquivo = (t: TipoAnexo, f: File | null) => setAnexos((a) => { const n = { ...a }; if (f) n[t] = f; else delete n[t]; return n; });
  const fotoUrl = useMemo(() => (anexos.foto ? URL.createObjectURL(anexos.foto) : null), [anexos.foto]);
  useEffect(() => () => { if (fotoUrl) URL.revokeObjectURL(fotoUrl); }, [fotoUrl]);
  const anexo = (t: TipoAnexo) => <Anexo tipo={t} rotulo="Anexar foto ou PDF (opcional)" arquivo={anexos[t]} onArquivo={onArquivo} />;
  const set = <K extends keyof FormAdmissao>(k: K, v: FormAdmissao[K]) => setF((x) => ({ ...x, [k]: v }));

  // A unidade vem do hub (15/12): começa na unidade do painel, se ela estiver entre as do formulário.
  const painel = usePainelLembrado();
  const doPainel = painel?.unidadeId && d?.unidades.some((u) => u.id === painel.unidadeId) ? painel.unidadeId : "";
  const unidadeId = f.unidadeId || doPainel || (d?.unidades.length === 1 ? d.unidades[0].id : "");
  const form = { ...f, unidadeId };
  const cargo = d?.cargos.find((c) => c.id === f.cargoId);
  const unidade = d?.unidades.find((u) => u.id === unidadeId);
  const obrigatorios = useMemo(
    () => (d && cargo && f.tipoVinculo ? documentosObrigatorios(d.exigidos, f.tipoVinculo, cargo.exigeCref) : []),
    [d, cargo, f.tipoVinculo],
  );
  const faltam = documentosFaltando(obrigatorios, form);
  const erro = erroDaAdmissao(form, cargo, modo) ?? (unidade && !unidade.contratante ? "Esta unidade ainda não tem a empresa contratante (CNPJ) cadastrada em Configurações › Unidades." : null);

  const situacao: SituacaoCracha = erro ? "rascunho" : faltam.length ? "aguardando" : "ativo";

  const qc = useQueryClient();
  const enviar = useServerFn(admitir);
  const preparar = useServerFn(prepararAnexo);
  const registrar = useServerFn(registrarAnexo);
  const m = useMutation({
    mutationFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const r = await enviar({ data: paraBanco(form, cargo!, modo) as any });
      // A admissão já está gravada; os anexos são opcionais: o que falhar, avisa e pode ser enviado depois.
      let anexosOk = 0;
      const anexosFalha: string[] = [];
      for (const [tipo, arq] of Object.entries(anexos) as [TipoAnexo, File][]) {
        try {
          const { path, token } = await preparar({ data: { vinculoId: r.vinculoId, tipo, mime: arq.type } });
          const up = await supabase.storage.from("equipe-pessoas").uploadToSignedUrl(path, token, arq, { contentType: arq.type });
          if (up.error) throw new Error(up.error.message);
          await registrar({ data: { vinculoId: r.vinculoId, tipo, path } });
          anexosOk++;
        } catch {
          anexosFalha.push(tipo === "foto" ? "foto" : nomeDoDocumento(tipo));
        }
      }
      return { ...r, anexosOk, anexosFalha };
    },
    onSuccess: (r) => {
      setFeito(r);
      void qc.invalidateQueries({ queryKey: ["equipe"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Crachá alinhado ao 1º quadro quando cabe inteiro; a coluna rola junto com o formulário (15/12).
  usePreviaAlinhada(formRef, ladoRef, crachaRef, !!(d?.empresaId && d.cargos.length) && !feito);
  const horaAula = cargo?.formaPagamento === "hora_aula";
  const ob = (t: string) => obrigatorios.includes(t);
  const temCabecalho = (
    <div className="eq-cab">
      <div>
        <span className="eq-olho">{d?.clientes.find((c) => c.id === d.empresaId)?.nome ?? "M4 Equipe"}</span>
        <h1>{existente ? "Cadastrar colaborador já registrado" : "Nova admissão"}</h1>
        <p>{existente
          ? "Para quem já está registrado (no eSocial, pela contabilidade): use a matrícula da folha, a data real de admissão e o salário atual. Não é uma admissão nova."
          : "Preencha e conclua. Se faltar documento obrigatório, a pessoa entra como «aguardando documentos» e a lista avisa."}</p>
      </div>
    </div>
  );

  if (feito) {
    return (
      <MolduraEquipe aba={existente ? "existente" : "admissao"} clientes={d?.clientes} empresaId={d?.empresaId}>
        {temCabecalho}
        <div className="eq-cartao eq-form">
          <h2>{existente ? "Cadastro concluído" : "Admissão concluída"}</h2>
          <p>
            <b>{form.nome}</b> entrou como <b>{feito.situacao === "ativo" ? "ativo" : "aguardando documentos"}</b>
            {feito.matricula ? <> com a matrícula <b>{feito.matricula}</b></> : null}.
            {feito.pessoaNova ? null : " Essa pessoa já tinha cadastro no M4: reaproveitei o cadastro dela pelo CPF, sem mudar os dados."}
          </p>
          {feito.faltam.length ? <p className="eq-nota">Falta preencher: {feito.faltam.map(nomeDoDocumento).join(", ")}.</p> : null}
          {feito.avisos.includes("aso_inapto") ? <p className="eq-aviso">Atenção: o ASO admissional está como inapto.</p> : null}
          {feito.anexosOk ? <p className="eq-nota">{feito.anexosOk === 1 ? "1 anexo guardado." : `${feito.anexosOk} anexos guardados.`}</p> : null}
          {feito.anexosFalha.length ? <p className="eq-aviso">Não consegui guardar: {feito.anexosFalha.join(", ")}. A admissão está feita; o anexo pode ser enviado depois.</p> : null}
          <div className="eq-acoes">
            <Link to="/equipe/ficha/$vinculoId" params={{ vinculoId: feito.vinculoId }} className="eq-acao">Ficha para o contador</Link>
            <button type="button" className="eq-botao" onClick={() => { setF(FORM_VAZIO); setAnexos({}); setFeito(null); }}>Nova admissão</button>
            <Link to="/equipe" className="eq-botao eq-botao--leve">Ver colaboradores</Link>
          </div>
        </div>
      </MolduraEquipe>
    );
  }

  return (
    <MolduraEquipe aba={existente ? "existente" : "admissao"} fixo={!!(d?.empresaId && d.cargos.length)} clientes={d?.clientes} empresaId={d?.empresaId} onCliente={(id) => { setF(FORM_VAZIO); setEmpresaPedida(id); }}>
      {/* Com o formulário, o título vai para a coluna da esquerda e o crachá sobe até a linha dele (opção A, 15/12). */}
      {d?.empresaId && d.cargos.length ? null : temCabecalho}
      {q.isLoading ? <p className="eq-nota">Carregando…</p> : null}
      {q.error ? <p className="eq-erro">{(q.error as Error).message}</p> : null}
      {d && !d.empresaId ? <div className="eq-cartao eq-vazio">Admitir é do gerente da unidade ou de quem administra o cliente.</div> : null}
      {d?.empresaId && !d.cargos.length ? (
        <div className="eq-cartao eq-vazio">Este cliente ainda não tem cargos. Cadastre em <Link to="/equipe/cargos">Cargos</Link> antes de admitir.</div>
      ) : null}

      {d?.empresaId && d.cargos.length ? (
        <div className="eq-adm">
        <div className="eq-adm-esq">
        {temCabecalho}
        <form ref={formRef} className="eq-blocos" onSubmit={(e) => { e.preventDefault(); if (!erro) m.mutate(); }}>
          <Bloco n={1} titulo="Vínculo e cargo">
            <div className="eq-grade">
              <label className="eq-campo">Unidade
                <select value={unidadeId} onChange={(e) => set("unidadeId", e.target.value)}>
                  <option value="">Escolha…</option>
                  {d.unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </label>
              <label className="eq-campo">Empresa contratante
                <input value={unidade ? (unidade.contratante ?? "Sem CNPJ cadastrado") : ""} readOnly placeholder="Vem da unidade" />
              </label>
              <label className="eq-campo">Cargo
                <select value={f.cargoId} onChange={(e) => {
                  const c = d.cargos.find((x) => x.id === e.target.value);
                  setF((x) => ({ ...x, cargoId: e.target.value, ...(c ? sugestaoDoCargo(c) : {}) }));
                }}>
                  <option value="">Escolha…</option>
                  {d.cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </label>
              <label className="eq-campo">Tipo de vínculo
                <select value={f.tipoVinculo} onChange={(e) => set("tipoVinculo", e.target.value as FormAdmissao["tipoVinculo"])}>
                  <option value="">Escolha…</option>
                  {TIPOS_VINCULO.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                </select>
              </label>
              <label className="eq-campo">{existente ? "Data de admissão (a do registro)" : "Data de admissão"}
                <input type="date" value={f.desde} onChange={(e) => set("desde", e.target.value)} />
              </label>
              <label className="eq-campo">Fim da experiência (opcional)
                <input type="date" value={f.experienciaAte} onChange={(e) => set("experienciaAte", e.target.value)} />
              </label>
              <label className="eq-campo">{existente ? "Matrícula na folha (obrigatória)" : "Matrícula que já tem na folha (opcional)"}
                <input value={f.matricula} onChange={(e) => set("matricula", e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={9} autoComplete="off" placeholder={existente ? "A do contador" : "Vazio: o M4 dá a próxima"} />
                <small className="eq-tenue">É o código da folha e a matrícula do eSocial: um número por pessoa em cada empresa.</small>
              </label>
            </div>
          </Bloco>

          <Bloco n={2} titulo="Pessoa">
            <div className="eq-grade">
              <label className="eq-campo">CPF
                <input value={f.cpf} onChange={(e) => set("cpf", e.target.value)} inputMode="numeric" maxLength={14} placeholder="000.000.000-00" autoComplete="off" />
              </label>
              <label className="eq-campo">Nome civil completo
                <input value={f.nome} onChange={(e) => set("nome", e.target.value)} maxLength={160} autoComplete="off" />
              </label>
              <label className="eq-campo">Nascimento (opcional)
                <input type="date" value={f.nascimento} onChange={(e) => set("nascimento", e.target.value)} />
              </label>
              <label className="eq-campo">Raça/cor (autodeclarada)
                <select value={f.racaCor} onChange={(e) => set("racaCor", e.target.value as FormAdmissao["racaCor"])}>
                  <option value="">{existente ? "Ainda não sei (fica pendente)" : "Pergunte à pessoa…"}</option>
                  {RACAS_COR.map((r) => <option key={r.valor} value={r.valor}>{r.nome}</option>)}
                </select>
                <small className="eq-tenue">Dado sensível: só o Diretor do cliente vê. Não aparece no crachá nem nas listas.</small>
              </label>
              <label className="eq-campo">Celular (opcional)
                <input value={f.celular} onChange={(e) => set("celular", e.target.value)} inputMode="tel" maxLength={20} autoComplete="off" />
              </label>
              <label className="eq-campo">E-mail (opcional)
                <input value={f.email} onChange={(e) => set("email", e.target.value)} inputMode="email" maxLength={160} autoComplete="off" />
              </label>
            </div>
            <div className="eq-foto-linha">
              <span>Foto da pessoa (opcional) — é a do crachá.</span>
              <Anexo tipo="foto" rotulo="Escolher foto" arquivo={anexos.foto} onArquivo={onArquivo} />
            </div>
            <p className="eq-nota">Se o CPF já existir no M4, a admissão usa o cadastro que já existe: não troca o que já está preenchido, só completa o que estava em branco.</p>
          </Bloco>

          <Bloco n={3} titulo="Salário e jornada">
            <div className="eq-grade">
              <label className="eq-campo">{horaAula ? (existente ? "Valor da hora atual" : "Valor da hora") : existente ? "Salário atual" : "Salário"}
                <input value={f.valor} onChange={(e) => set("valor", e.target.value)} inputMode="decimal" placeholder="R$ 0,00" />
              </label>
              <label className="eq-campo">Escala
                <select value={f.escala} onChange={(e) => set("escala", e.target.value as FormAdmissao["escala"])}>
                  <option value="">Escolha…</option>
                  {ESCALAS.map((x) => <option key={x.valor} value={x.valor}>{x.nome}</option>)}
                </select>
              </label>
              <label className="eq-campo">Carga semanal em horas (opcional)
                <input value={f.cargaSemanalHoras} onChange={(e) => set("cargaSemanalHoras", e.target.value)} inputMode="decimal" placeholder="44" />
              </label>
              <label className="eq-campo">Intervalo em minutos (opcional)
                <input value={f.intervaloMin} onChange={(e) => set("intervaloMin", e.target.value)} inputMode="numeric" placeholder="60" />
              </label>
            </div>
            {cargo?.salarioReferencia !== null && cargo ? <p className="eq-nota">Referência do cargo: veio preenchida; pode mudar.</p> : null}
          </Bloco>

          <Bloco n={4} titulo="Vale-transporte">
            <div className="eq-grade">
              <label className="eq-marcar">
                <input type="checkbox" checked={f.valeTransporte} onChange={(e) => set("valeTransporte", e.target.checked)} />
                Usa vale-transporte (desconto de até 6% do salário)
              </label>
              {f.valeTransporte ? (
                <label className="eq-campo">Valor por mês (opcional)
                  <input value={f.vtValorMes} onChange={(e) => set("vtValorMes", e.target.value)} inputMode="decimal" placeholder="R$ 0,00" />
                </label>
              ) : null}
            </div>
          </Bloco>

          <Bloco n={5} titulo="Documentos">
            <p className="eq-nota">Você preenche os dados de cada documento. Anexar a foto ou o PDF do documento é opcional.</p>
            {!cargo || !f.tipoVinculo ? <p className="eq-nota">Escolha o cargo e o tipo de vínculo para ver quais são obrigatórios.</p> : null}
            <div className="eq-docs">
              <Doc t="rg_cpf" titulo="RG e CPF" obrig={ob("rg_cpf")} ok={documentoPreenchido("rg_cpf", form)} anexo={anexo("rg_cpf")}>
                <div className="eq-grade">
                  <label className="eq-campo">Número do RG
                    <input value={f.rgNumero} onChange={(e) => set("rgNumero", e.target.value)} maxLength={30} autoComplete="off" />
                  </label>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">Órgão
                      <input value={f.rgOrgao} onChange={(e) => set("rgOrgao", e.target.value)} maxLength={30} placeholder="SSP" />
                    </label>
                    <label className="eq-campo">UF
                      <input value={f.rgUf} onChange={(e) => set("rgUf", e.target.value)} maxLength={2} placeholder="SP" />
                    </label>
                  </div>
                  <label className="eq-campo">Data de emissão (opcional)
                    <input type="date" value={f.rgEmissao} onChange={(e) => set("rgEmissao", e.target.value)} />
                  </label>
                </div>
              </Doc>
              <Doc t="pis" titulo="PIS" obrig={ob("pis")} ok={documentoPreenchido("pis", form)} anexo={anexo("pis")}>
                <div className="eq-grade">
                  <label className="eq-campo">Número do PIS (11 números)
                    <input value={f.pis} onChange={(e) => set("pis", e.target.value)} inputMode="numeric" maxLength={14} autoComplete="off" />
                  </label>
                </div>
              </Doc>
              <Doc t="ctps" titulo="CTPS" obrig={ob("ctps")} ok={documentoPreenchido("ctps", form)} anexo={anexo("ctps")}>
                <label className="eq-marcar">
                  <input type="checkbox" checked={f.ctpsDigital} onChange={(e) => set("ctpsDigital", e.target.checked)} />
                  Carteira de trabalho digital (vale o CPF)
                </label>
                {!f.ctpsDigital ? (
                  <div className="eq-grade">
                    <label className="eq-campo">Número (carteira de papel)
                      <input value={f.ctpsNumero} onChange={(e) => set("ctpsNumero", e.target.value)} maxLength={20} autoComplete="off" />
                    </label>
                    <label className="eq-campo">Série
                      <input value={f.ctpsSerie} onChange={(e) => set("ctpsSerie", e.target.value)} maxLength={10} autoComplete="off" />
                    </label>
                  </div>
                ) : null}
              </Doc>
              <Doc t="aso_admissional" titulo="ASO admissional" obrig={ob("aso_admissional")} ok={documentoPreenchido("aso_admissional", form)} anexo={anexo("aso_admissional")}>
                <div className="eq-grade">
                  <label className="eq-campo">Data do exame
                    <input type="date" value={f.asoData} onChange={(e) => set("asoData", e.target.value)} />
                  </label>
                  <label className="eq-campo">Resultado
                    <select value={f.asoResultado} onChange={(e) => set("asoResultado", e.target.value as FormAdmissao["asoResultado"])}>
                      <option value="">Escolha…</option>
                      <option value="apto">Apto</option>
                      <option value="inapto">Inapto</option>
                    </select>
                  </label>
                  <label className="eq-campo">Médico / CRM (opcional)
                    <input value={f.asoMedico} onChange={(e) => set("asoMedico", e.target.value)} maxLength={120} autoComplete="off" />
                  </label>
                  <label className="eq-campo">Validade (opcional)
                    <input type="date" value={f.asoValidade} onChange={(e) => set("asoValidade", e.target.value)} />
                  </label>
                </div>
                {f.asoResultado === "inapto" ? <p className="eq-aviso">ASO inapto: a admissão pode seguir, mas fica o aviso.</p> : null}
              </Doc>
              {cargo?.exigeCref || f.crefNumero ? (
                <Doc t="cref" titulo="CREF" obrig={ob("cref")} ok={documentoPreenchido("cref", form)} anexo={anexo("cref")}>
                  <div className="eq-grade">
                    <label className="eq-campo">Número
                      <input value={f.crefNumero} onChange={(e) => set("crefNumero", e.target.value)} maxLength={40} placeholder="000000-G/SP" autoComplete="off" />
                    </label>
                    <div className="eq-grade eq-grade--dupla">
                      <label className="eq-campo">UF
                        <input value={f.crefUf} onChange={(e) => set("crefUf", e.target.value)} maxLength={2} placeholder="SP" />
                      </label>
                      <label className="eq-campo">Categoria
                        <input value={f.crefCategoria} onChange={(e) => set("crefCategoria", e.target.value)} maxLength={10} placeholder="G" />
                      </label>
                    </div>
                    <label className="eq-campo">Validade
                      <input type="date" value={f.crefValidade} onChange={(e) => set("crefValidade", e.target.value)} />
                    </label>
                  </div>
                </Doc>
              ) : null}
              <Doc t="comprovante_residencia" titulo="Endereço" obrig={ob("comprovante_residencia")} ok={documentoPreenchido("comprovante_residencia", form)} anexo={anexo("comprovante_residencia")}>
                <div className="eq-grade">
                  <label className="eq-campo">CEP
                    <input value={f.cep} onChange={(e) => set("cep", e.target.value)} inputMode="numeric" maxLength={9} autoComplete="off" />
                  </label>
                  <label className="eq-campo">Rua
                    <input value={f.logradouro} onChange={(e) => set("logradouro", e.target.value)} maxLength={160} autoComplete="off" />
                  </label>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">Número
                      <input value={f.numero} onChange={(e) => set("numero", e.target.value)} maxLength={20} autoComplete="off" />
                    </label>
                    <label className="eq-campo">Complemento
                      <input value={f.complemento} onChange={(e) => set("complemento", e.target.value)} maxLength={80} autoComplete="off" />
                    </label>
                  </div>
                  <label className="eq-campo">Bairro
                    <input value={f.bairro} onChange={(e) => set("bairro", e.target.value)} maxLength={80} autoComplete="off" />
                  </label>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">Cidade
                      <input value={f.cidade} onChange={(e) => set("cidade", e.target.value)} maxLength={80} autoComplete="off" />
                    </label>
                    <label className="eq-campo">UF
                      <input value={f.uf} onChange={(e) => set("uf", e.target.value)} maxLength={2} placeholder="SP" />
                    </label>
                  </div>
                </div>
              </Doc>
            </div>
          </Bloco>

          <Bloco n={6} titulo="Conta para receber">
            <p className="eq-nota">Onde a pessoa recebe o pagamento: conta para TED, chave Pix, ou as duas — pelo menos uma.{" "}
              {ob("conta_bancaria") ? <span className={documentoPreenchido("conta_bancaria", form) ? "eq-pilula eq-pilula--ok" : "eq-pilula"}>{documentoPreenchido("conta_bancaria", form) ? "preenchido" : "obrigatório"}</span> : null}
              {" "}Os bancos vêm do cadastro do M4.</p>
            <div className="eq-docs">
              <div className="eq-doc">
                <div className="eq-doc-cab"><b>TED</b></div>
                <div className="eq-grade">
                  <label className="eq-campo">Banco
                    <select value={f.bancoId} onChange={(e) => set("bancoId", e.target.value)}>
                      <option value="">Escolha…</option>
                      {(bancos.data?.bancos ?? []).map((b) => <option key={b.id} value={b.id}>{b.cod} · {b.n}</option>)}
                    </select>
                  </label>
                  <label className="eq-campo">Tipo de conta
                    <select value={f.tipoConta} onChange={(e) => set("tipoConta", e.target.value as FormAdmissao["tipoConta"])}>
                      <option value="">Escolha…</option>
                      {TIPOS_CONTA.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                    </select>
                  </label>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">Agência
                      <input value={f.agencia} onChange={(e) => set("agencia", e.target.value)} inputMode="numeric" maxLength={10} autoComplete="off" />
                    </label>
                    <label className="eq-campo">Dígito
                      <input value={f.agenciaDigito} onChange={(e) => set("agenciaDigito", e.target.value)} maxLength={2} autoComplete="off" />
                    </label>
                  </div>
                  <div className="eq-grade eq-grade--dupla">
                    <label className="eq-campo">Conta
                      <input value={f.conta} onChange={(e) => set("conta", e.target.value)} inputMode="numeric" maxLength={20} autoComplete="off" />
                    </label>
                    <label className="eq-campo">Dígito
                      <input value={f.contaDigito} onChange={(e) => set("contaDigito", e.target.value)} maxLength={2} autoComplete="off" />
                    </label>
                  </div>
                </div>
              </div>
              <div className="eq-doc">
                <div className="eq-doc-cab"><b>Pix</b><span className="eq-tenue">até {MAX_CHAVES_PIX} chaves</span></div>
                {f.chavesPix.map((k, i) => (
                  <div className="eq-grade eq-pix-linha" key={i}>
                    <label className="eq-campo">{i === 0 ? "Tipo da chave" : `Tipo da chave ${i + 1}`}
                      <select value={k.tipo} onChange={(e) => set("chavesPix", f.chavesPix.map((x, j) => (j === i ? { ...x, tipo: e.target.value as ChavePix["tipo"] } : x)))}>
                        <option value="">Escolha…</option>
                        {TIPOS_PIX.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                      </select>
                    </label>
                    <label className="eq-campo">{i === 0 ? "Chave Pix" : `Chave Pix ${i + 1}`}
                      <input value={k.chave} onChange={(e) => set("chavesPix", f.chavesPix.map((x, j) => (j === i ? { ...x, chave: e.target.value } : x)))} maxLength={140} autoComplete="off" />
                    </label>
                    {f.chavesPix.length > 1 ? (
                      <button type="button" className="eq-acao eq-pix-tirar" onClick={() => set("chavesPix", f.chavesPix.filter((_, j) => j !== i))}>Remover</button>
                    ) : null}
                  </div>
                ))}
                {f.chavesPix.length < MAX_CHAVES_PIX ? (
                  <button type="button" className="eq-acao eq-pix-mais" onClick={() => set("chavesPix", [...f.chavesPix, { tipo: "", chave: "" }])}>+ Adicionar outra chave Pix</button>
                ) : null}
              </div>
            </div>
          </Bloco>

          <div className="eq-cartao eq-fim">
            <div>
              {/* O que falta para concluir não é erro (15/12): texto da tinta do módulo com ícone, nunca vermelho. */}
              {erro ? <span className="eq-falta"><Info aria-hidden className="eq-falta-ico" />Para concluir: {erro.charAt(0).toLowerCase() + erro.slice(1)}</span>
                : faltam.length ? <span>Ao concluir, fica <b>aguardando documentos</b>: falta preencher {faltam.map(nomeDoDocumento).join(", ")}.</span>
                : f.asoResultado === "inapto" ? <span>Ao concluir, a pessoa fica <b>ativa</b>, com o aviso de <b>ASO inapto</b>.</span>
                : <span>Tudo certo: ao concluir, a pessoa fica <b>ativa</b> e ganha a matrícula.</span>}
            </div>
            <button type="submit" className="eq-botao" disabled={!!erro || m.isPending}>{m.isPending ? "Concluindo…" : existente ? "Concluir cadastro" : "Concluir admissão"}</button>
          </div>
        </form>
        </div>
        <aside ref={ladoRef} className="eq-adm-lado">
          <span className="eq-olho">Crachá digital · prévia</span>
          <div ref={crachaRef} className="eq-adm-cracha">
          <CrachaDigital
            marca={unidade?.marca ?? null}
            unidade={unidade?.nome ?? null}
            nome={f.nome}
            cargo={cargo?.nome ?? null}
            vinculo={TIPOS_VINCULO.find((t) => t.valor === f.tipoVinculo)?.nome ?? null}
            desde={f.desde || null}
            empresa={unidade?.contratante ?? null}
            situacao={situacao}
            matricula={f.matricula.trim() || null}
            fotoUrl={fotoUrl}
          />
          </div>
          <p className="eq-nota">A marca, a fonte e as cores vêm da ficha da marca da unidade. A matrícula sai ao concluir; a foto é a do cadastro da pessoa no M4.</p>
        </aside>
        </div>
      ) : null}
    </MolduraEquipe>
  );
}
