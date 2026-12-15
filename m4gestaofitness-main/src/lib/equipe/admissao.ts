/**
 * M4 Equipe › Nova admissão (D-56, D-57, D-60, D-61, D-63). O gerente da unidade (ou quem administra o cliente)
 * preenche e conclui. A gravação é uma chamada só ao banco (`m4_admitir`, migration 0267): pessoa pelo CPF,
 * vínculo, salário, jornada, vale-transporte e documentos entregues — ou entra tudo, ou nada.
 * Aqui só o que é puro: tipos, listas e a validação (as mesmas regras do banco).
 */
import { cpfValido } from "@/lib/m4/cadastro";
import { lerValor, type FormaPagamento } from "@/lib/equipe/cargos";

export type TipoVinculo = "clt" | "pj" | "mei" | "estagio" | "jovem_aprendiz" | "autonomo" | "terceirizado";
export const TIPOS_VINCULO: { valor: TipoVinculo; nome: string }[] = [
  { valor: "clt", nome: "CLT" },
  { valor: "estagio", nome: "Estágio" },
  { valor: "jovem_aprendiz", nome: "Jovem aprendiz" },
  { valor: "pj", nome: "PJ (nota fiscal)" },
  { valor: "mei", nome: "MEI" },
  { valor: "autonomo", nome: "Autônomo" },
  { valor: "terceirizado", nome: "Terceirizado" },
];

export type Escala = "5x2" | "6x1" | "12x36" | "outra" | "sem_jornada_fixa";
export const ESCALAS: { valor: Escala; nome: string }[] = [
  { valor: "5x2", nome: "5x2 (segunda a sexta)" },
  { valor: "6x1", nome: "6x1" },
  { valor: "12x36", nome: "12x36" },
  { valor: "outra", nome: "Outra" },
  { valor: "sem_jornada_fixa", nome: "Sem jornada fixa (hora/aula, PJ)" },
];

/** D-76: documento obrigatório = os DADOS preenchidos por quem admite; anexar o arquivo é opcional. */
export type TipoDocumento = "rg_cpf" | "pis" | "ctps" | "aso_admissional" | "cref" | "comprovante_residencia" | "conta_bancaria";
export const DOCUMENTOS: { tipo: TipoDocumento; nome: string }[] = [
  { tipo: "rg_cpf", nome: "RG e CPF" },
  { tipo: "pis", nome: "PIS" },
  { tipo: "ctps", nome: "CTPS" },
  { tipo: "aso_admissional", nome: "ASO admissional" },
  { tipo: "cref", nome: "CREF" },
  { tipo: "comprovante_residencia", nome: "Endereço" },
  { tipo: "conta_bancaria", nome: "Conta para receber (TED ou Pix)" },
];
export type ResultadoAso = "apto" | "inapto";
export type TipoConta = "corrente" | "poupanca" | "salario" | "pagamento";
export const TIPOS_CONTA: { valor: TipoConta; nome: string }[] = [
  { valor: "corrente", nome: "Corrente" },
  { valor: "poupanca", nome: "Poupança" },
  { valor: "salario", nome: "Conta-salário" },
  { valor: "pagamento", nome: "Conta de pagamento" },
];
/** Raça/cor autodeclarada (IBGE/eSocial). Dado sensível (LGPD): só o Diretor do cliente e a pessoa leem. */
export type RacaCor = "branca" | "preta" | "parda" | "amarela" | "indigena" | "nao_informado";
export const RACAS_COR: { valor: RacaCor; nome: string }[] = [
  { valor: "branca", nome: "Branca" },
  { valor: "preta", nome: "Preta" },
  { valor: "parda", nome: "Parda" },
  { valor: "amarela", nome: "Amarela" },
  { valor: "indigena", nome: "Indígena" },
  { valor: "nao_informado", nome: "Prefere não informar" },
];
export type TipoPix = "cpf" | "cnpj" | "email" | "celular" | "aleatoria";
export type ChavePix = { tipo: TipoPix | ""; chave: string };
export const MAX_CHAVES_PIX = 5;
const chavesPreenchidas = (f: { chavesPix: ChavePix[] }) => f.chavesPix.filter((k) => k.chave.trim() !== "");
export const TIPOS_PIX: { valor: TipoPix; nome: string }[] = [
  { valor: "cpf", nome: "CPF" },
  { valor: "celular", nome: "Celular" },
  { valor: "email", nome: "E-mail" },
  { valor: "aleatoria", nome: "Chave aleatória" },
  { valor: "cnpj", nome: "CNPJ" },
];

export type Exigido = { tipo: string; tiposVinculo: string[] | null; soSeCargoExigeCref: boolean };

/** Ficha da marca para o crachá (D-70 a D-75, migration 0291). Sem marca (Sede da M4) = crachá da M4. */
export type EstiloUnidade = "setas" | "tarja" | "rotulo";
export type MarcaCracha = { nome: string; cor: string | null; logoEscuro: string | null; fonte: string | null; estiloUnidade: EstiloUnidade };
export type UnidadeAdmissao = { id: string; nome: string; empresaId: string; contratante: string | null; marca: MarcaCracha | null };

/** Nome que vai no crachá: primeiro e último nome («Maria da Silva Souza» → «Maria Souza»). */
export function nomeDoCracha(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (p.length <= 1) return p[0] ?? "";
  return `${p[0]} ${p[p.length - 1]}`;
}

/** Iniciais para o lugar da foto enquanto não há foto (D-73). */
export function iniciais(nome: string): string {
  const p = nomeDoCracha(nome).split(" ").filter(Boolean);
  return p.map((x) => x[0]!.toUpperCase()).slice(0, 2).join("");
}
export type CargoAdmissao = { id: string; empresaId: string; nome: string; salarioReferencia: number | null; formaPagamento: FormaPagamento; exigeCref: boolean };
export type OpcoesAdmissao = {
  clientes: { id: string; nome: string }[];
  empresaId: string | null;
  unidades: UnidadeAdmissao[];
  cargos: CargoAdmissao[];
  exigidos: Exigido[];
};

export type FormAdmissao = {
  unidadeId: string;
  cargoId: string;
  tipoVinculo: TipoVinculo | "";
  desde: string;
  experienciaAte: string;
  /** Matrícula que a pessoa já tem na folha do contador (D-85). Vazio = o M4 dá a próxima da empresa. */
  matricula: string;
  cpf: string;
  nome: string;
  nascimento: string;
  racaCor: RacaCor | "";
  celular: string;
  email: string;
  rgNumero: string;
  rgOrgao: string;
  rgUf: string;
  rgEmissao: string;
  pis: string;
  ctpsDigital: boolean;
  ctpsNumero: string;
  ctpsSerie: string;
  asoData: string;
  asoResultado: ResultadoAso | "";
  asoMedico: string;
  asoValidade: string;
  crefNumero: string;
  crefUf: string;
  crefCategoria: string;
  crefValidade: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  bancoId: string;
  agencia: string;
  agenciaDigito: string;
  conta: string;
  contaDigito: string;
  tipoConta: TipoConta | "";
  /** Várias chaves Pix (D-83), até 5; a primeira preenchida é a principal quando não há TED. */
  chavesPix: ChavePix[];
  valor: string;
  escala: Escala | "";
  cargaSemanalHoras: string;
  intervaloMin: string;
  valeTransporte: boolean;
  vtValorMes: string;
};

export const FORM_VAZIO: FormAdmissao = {
  unidadeId: "", cargoId: "", tipoVinculo: "", desde: "", experienciaAte: "", matricula: "",
  cpf: "", nome: "", nascimento: "", racaCor: "", celular: "", email: "", rgNumero: "", rgOrgao: "", rgUf: "", rgEmissao: "", pis: "",
  ctpsDigital: false, ctpsNumero: "", ctpsSerie: "",
  asoData: "", asoResultado: "", asoMedico: "", asoValidade: "",
  crefNumero: "", crefUf: "", crefCategoria: "", crefValidade: "",
  cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "",
  bancoId: "", agencia: "", agenciaDigito: "", conta: "", contaDigito: "", tipoConta: "", chavesPix: [{ tipo: "", chave: "" }],
  valor: "", escala: "", cargaSemanalHoras: "", intervaloMin: "", valeTransporte: false, vtValorMes: "",
};

/** Os documentos obrigatórios para este vínculo e este cargo (mesma regra do banco, `m4_documentos_exigidos`). */
export function documentosObrigatorios(exigidos: Exigido[], tipo: string, exigeCref: boolean): string[] {
  const s = new Set<string>();
  for (const e of exigidos) {
    if (e.tiposVinculo && !e.tiposVinculo.includes(tipo)) continue;
    if (e.soSeCargoExigeCref && !exigeCref) continue;
    s.add(e.tipo);
  }
  return [...s];
}

/** O documento tem os DADOS preenchidos? (a mesma regra do banco, `m4_admitir`, migration 0292) */
export function documentoPreenchido(t: string, f: FormAdmissao): boolean {
  switch (t) {
    case "rg_cpf": return f.rgNumero.trim() !== "";
    case "pis": return f.pis.replace(/\D/g, "").length === 11;
    case "ctps": return f.ctpsDigital || f.ctpsNumero.trim() !== "";
    case "aso_admissional": return f.asoData !== "" && f.asoResultado !== "";
    case "cref": return f.crefNumero.trim() !== "" && f.crefValidade !== "";
    case "comprovante_residencia":
      return f.cep.replace(/\D/g, "").length === 8 && f.logradouro.trim() !== "" && f.numero.trim() !== "" && f.cidade.trim() !== "" && /^[A-Za-z]{2}$/.test(f.uf.trim());
    case "conta_bancaria": return (f.bancoId !== "" && f.agencia.trim() !== "" && f.conta.trim() !== "") || chavesPreenchidas(f).some((k) => k.tipo !== "");
    default: return false;
  }
}

/** O que falta preencher (vazio = a pessoa fica ativa ao concluir). */
export function documentosFaltando(obrigatorios: string[], f: FormAdmissao): string[] {
  return obrigatorios.filter((t) => !documentoPreenchido(t, f));
}

const dataOk = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** O que está errado, ou null. */
export function erroDaAdmissao(f: FormAdmissao, cargo: CargoAdmissao | undefined, modo: ModoCadastro = "admissao"): string | null {
  if (!f.unidadeId) return "Escolha a unidade.";
  if (modo === "existente" && !f.matricula.trim()) return "Informe a matrícula que a pessoa já tem na folha.";
  if (modo === "existente" && f.desde && f.desde > hojeSP()) return "Colaborador já registrado tem a data de admissão no passado.";
  if (!cargo) return "Escolha o cargo.";
  if (!f.tipoVinculo) return "Escolha o tipo de vínculo.";
  if (!dataOk(f.desde)) return "Informe a data de admissão.";
  if (f.experienciaAte && (!dataOk(f.experienciaAte) || f.experienciaAte < f.desde)) return "O fim da experiência tem de ser depois da admissão.";
  if (f.matricula.trim() && !/^[1-9]\d{0,8}$/.test(f.matricula.trim())) return "A matrícula é um número inteiro a partir de 1.";
  if (!cpfValido(f.cpf)) return "CPF inválido.";
  if (f.nome.trim().length < 3) return "Informe o nome civil completo.";
  if (!f.racaCor && modo === "admissao") return "Informe a raça/cor declarada pela pessoa.";
  if (f.nascimento && (!dataOk(f.nascimento) || f.nascimento > new Date().toISOString().slice(0, 10))) return "Data de nascimento inválida.";
  if (f.rgUf && !/^[A-Za-z]{2}$/.test(f.rgUf.trim())) return "UF do RG: duas letras.";
  if (f.pis && f.pis.replace(/\D/g, "").length !== 11) return "O PIS tem 11 números.";
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return "E-mail inválido.";
  const v = lerValor(f.valor);
  if (v === null || Number.isNaN(v) || v <= 0) return cargo.formaPagamento === "hora_aula" ? "Informe o valor da hora." : "Informe o salário.";
  if (f.cargaSemanalHoras) {
    const h = Number(f.cargaSemanalHoras.replace(",", "."));
    if (!(h > 0 && h <= 73)) return "Carga semanal: de 1 a 73 horas.";
  }
  if (f.intervaloMin && !(Number(f.intervaloMin) >= 0 && Number(f.intervaloMin) <= 240)) return "Intervalo: de 0 a 240 minutos.";
  if (f.valeTransporte && f.vtValorMes) {
    const vt = lerValor(f.vtValorMes);
    if (vt === null || Number.isNaN(vt)) return "Valor do vale-transporte inválido.";
  }
  if (f.rgEmissao && !dataOk(f.rgEmissao)) return "Data de emissão do RG inválida.";
  if (f.asoData && !dataOk(f.asoData)) return "Data do ASO inválida.";
  if (f.asoValidade && !dataOk(f.asoValidade)) return "Validade do ASO inválida.";
  if (f.crefValidade && !dataOk(f.crefValidade)) return "Validade do CREF inválida.";
  if (f.crefUf && !/^[A-Za-z]{2}$/.test(f.crefUf.trim())) return "UF do CREF: duas letras.";
  if (f.uf && !/^[A-Za-z]{2}$/.test(f.uf.trim())) return "UF do endereço: duas letras.";
  if (f.cep && f.cep.replace(/\D/g, "").length !== 8) return "O CEP tem 8 números.";
  if (f.bancoId && (!f.agencia.trim() || !f.conta.trim())) return "Para TED, informe agência e conta.";
  if ((f.agencia.trim() || f.conta.trim()) && !f.bancoId) return "Escolha o banco da conta.";
  if (f.chavesPix.length > MAX_CHAVES_PIX) return `Até ${MAX_CHAVES_PIX} chaves Pix.`;
  for (const k of f.chavesPix) {
    const c = k.chave.trim();
    if (c && !k.tipo) return "Escolha o tipo da chave Pix.";
    if (k.tipo && !c) return "Informe a chave Pix.";
    if (k.tipo === "email" && c && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return "Chave Pix: e-mail inválido.";
    if (k.tipo === "cpf" && c && !cpfValido(c)) return "Chave Pix: CPF inválido.";
  }
  const vistas = chavesPreenchidas(f).map((k) => k.chave.trim().toLowerCase());
  if (new Set(vistas).size !== vistas.length) return "A mesma chave Pix está repetida.";
  return null;
}

/** O pacote que vai para `m4_admitir` (nomes das colunas do banco). */
export function paraBanco(f: FormAdmissao, cargo: CargoAdmissao, modo: ModoCadastro = "admissao") {
  const v = lerValor(f.valor);
  const horas = f.cargaSemanalHoras ? Number(f.cargaSemanalHoras.replace(",", ".")) : null;
  return {
    origem: modo === "existente" ? ("cadastro_existente" as const) : ("admissao" as const),
    unidade_id: f.unidadeId,
    cargo_trabalho_id: cargo.id,
    tipo_vinculo: f.tipoVinculo,
    desde: f.desde,
    experiencia_ate: f.experienciaAte || null,
    matricula: f.matricula.trim() || null,
    cpf: f.cpf.replace(/\D/g, ""),
    nome: f.nome.trim(),
    nascimento: f.nascimento || null,
    raca_cor: f.racaCor || null,
    celular: f.celular.replace(/\D/g, "") || null,
    email: f.email.trim() || null,
    rg_numero: f.rgNumero.trim() || null,
    rg_orgao: f.rgOrgao.trim() || null,
    rg_uf: f.rgUf.trim().toUpperCase() || null,
    pis: f.pis.replace(/\D/g, "") || null,
    salario: cargo.formaPagamento === "hora_aula" ? null : v,
    valor_hora: cargo.formaPagamento === "hora_aula" ? v : null,
    escala: f.escala || null,
    carga_semanal_min: horas === null ? null : Math.round(horas * 60),
    intervalo_min: f.intervaloMin ? Number(f.intervaloMin) : null,
    vale_transporte: f.valeTransporte,
    vt_valor_mes: f.valeTransporte && f.vtValorMes ? lerValor(f.vtValorMes) : null,
    rg_emissao: f.rgEmissao || null,
    ctps_digital: f.ctpsDigital,
    ctps_numero: f.ctpsDigital ? null : f.ctpsNumero.trim() || null,
    ctps_serie: f.ctpsDigital ? null : f.ctpsSerie.trim() || null,
    cep: f.cep.replace(/\D/g, "") || null,
    logradouro: f.logradouro.trim() || null,
    numero: f.numero.trim() || null,
    complemento: f.complemento.trim() || null,
    bairro: f.bairro.trim() || null,
    cidade: f.cidade.trim() || null,
    uf: f.uf.trim().toUpperCase() || null,
    conta_bancaria: f.bancoId
      ? {
          banco_entidade_id: f.bancoId,
          agencia: f.agencia.trim() || null,
          agencia_digito: f.agenciaDigito.trim() || null,
          conta: f.conta.trim() || null,
          conta_digito: f.contaDigito.trim() || null,
          tipo_conta: f.tipoConta || null,
        }
      : null,
    chaves_pix: chavesPreenchidas(f).map((k) => ({ pix_tipo: k.tipo || null, pix_chave: k.chave.trim() })),
    documentos: [
      ...(f.asoData || f.asoResultado
        ? [{ tipo: "aso_admissional" as const, data_documento: f.asoData || null, resultado: f.asoResultado || null, medico: f.asoMedico.trim() || null, validade: f.asoValidade || null, numero: null, uf: null, categoria: null }]
        : []),
      ...(f.crefNumero.trim()
        ? [{ tipo: "cref" as const, numero: f.crefNumero.trim(), uf: f.crefUf.trim().toUpperCase() || null, categoria: f.crefCategoria.trim() || null, validade: f.crefValidade || null, data_documento: null, resultado: null, medico: null }]
        : []),
    ],
  };
}

export const nomeDoDocumento = (t: string) => (t === "raca_cor" ? "Raça/cor" : DOCUMENTOS.find((d) => d.tipo === t)?.nome ?? t);

/** D-87: «Nova admissão» (o contador envia ao eSocial) ou «Quem já trabalha» (o vínculo já está no eSocial). */
export type ModoCadastro = "admissao" | "existente";
const hojeSP = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Ao escolher o cargo: valor de referência, tipo e escala sugeridos pela forma de pagar. */
export function sugestaoDoCargo(c: CargoAdmissao): Pick<FormAdmissao, "valor" | "tipoVinculo" | "escala"> {
  return {
    valor: c.salarioReferencia === null ? "" : c.salarioReferencia.toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    tipoVinculo: c.formaPagamento === "nota" ? "pj" : "clt",
    escala: c.formaPagamento === "mensal" ? "" : "sem_jornada_fixa",
  };
}
