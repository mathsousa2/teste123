/**
 * «Ficha para o contador» (D-86): tudo o que a contabilidade precisa para enviar a admissão ao eSocial, na ordem
 * em que ela preenche, a partir dos dados da admissão. Regras puras (formatação); a leitura está em `ficha.functions.ts`.
 */
import { DOCUMENTOS, ESCALAS, RACAS_COR, TIPOS_CONTA, TIPOS_PIX, TIPOS_VINCULO } from "@/lib/equipe/admissao";

export type DadosFicha = {
  empresa: { razaoSocial: string | null; cnpj: string | null; unidade: string | null };
  vinculo: { matricula: number | null; tipo: string | null; cargo: string | null; cbo: string | null; desde: string | null; experienciaAte: string | null; situacao: string | null };
  pessoa: {
    nome: string | null; cpf: string | null; nascimento: string | null; rgNumero: string | null; rgOrgao: string | null; rgUf: string | null;
    rgEmissao: string | null; pis: string | null; ctpsDigital: boolean | null; ctpsNumero: string | null; ctpsSerie: string | null; escolaridade: string | null;
    celular: string | null; email: string | null; cep: string | null; logradouro: string | null; numero: string | null; complemento: string | null;
    bairro: string | null; cidade: string | null; uf: string | null;
  };
  /** null = quem abriu não pode ver (dado sensível, só o Diretor do cliente). */
  racaCor: string | null | "sem_permissao";
  remuneracao: { salario: number | null; valorHora: number | null } | null;
  jornada: { escala: string | null; cargaSemanalMin: number | null; intervaloMin: number | null } | null;
  valeTransporte: boolean;
  documentos: { tipo: string; numero: string | null; uf: string | null; categoria: string | null; data: string | null; resultado: string | null; medico: string | null; validade: string | null; temArquivo: boolean }[];
  contas: { banco: string | null; agencia: string | null; agenciaDigito: string | null; conta: string | null; contaDigito: string | null; tipoConta: string | null; pixTipo: string | null; pixChave: string | null; principal: boolean }[];
};
export type Secao = { titulo: string; linhas: [string, string][] };

const v = (x: string | number | null | undefined) => (x === null || x === undefined || x === "" ? "—" : String(x));
export const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "—");
export function cpfBr(c: string | null): string {
  const d = (c ?? "").replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v(c);
}
export function cnpjBr(c: string | null): string {
  const d = (c ?? "").replace(/\D/g, "");
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : v(c);
}
export const reais = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export function horas(min: number | null): string {
  if (min === null) return "—";
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}
const nome = <T extends string>(lista: { valor: T; nome: string }[], x: string | null) => (x ? lista.find((i) => i.valor === x)?.nome ?? x : "—");
const comDigito = (a: string | null, d: string | null) => (a ? (d ? `${a}-${d}` : a) : "—");

/** As seções da ficha, na ordem em que o contador preenche a admissão no eSocial. */
export function montarFicha(f: DadosFicha): Secao[] {
  const p = f.pessoa;
  const s: Secao[] = [
    { titulo: "Empresa (empregador)", linhas: [["Razão social", v(f.empresa.razaoSocial)], ["CNPJ", cnpjBr(f.empresa.cnpj)], ["Unidade", v(f.empresa.unidade)]] },
    { titulo: "Vínculo", linhas: [
      ["Matrícula (código da folha e eSocial)", v(f.vinculo.matricula)],
      ["Tipo de vínculo", nome(TIPOS_VINCULO, f.vinculo.tipo)],
      ["Cargo", v(f.vinculo.cargo)], ["CBO", v(f.vinculo.cbo)],
      ["Data de admissão", dataBr(f.vinculo.desde)], ["Fim da experiência", dataBr(f.vinculo.experienciaAte)],
    ] },
    { titulo: "Trabalhador", linhas: [
      ["Nome civil", v(p.nome)], ["CPF", cpfBr(p.cpf)], ["Data de nascimento", dataBr(p.nascimento)],
      ["Raça/cor (autodeclarada)", f.racaCor === "sem_permissao" ? "visível só para o Diretor do cliente" : nome(RACAS_COR, f.racaCor)],
      ["Escolaridade", v(p.escolaridade)],
      ["RG", [p.rgNumero, p.rgOrgao, p.rgUf].filter(Boolean).join(" · ") || "—"], ["Emissão do RG", dataBr(p.rgEmissao)],
      ["PIS", v(p.pis)],
      ["CTPS", p.ctpsDigital ? "Digital (vale o CPF)" : [p.ctpsNumero, p.ctpsSerie && `série ${p.ctpsSerie}`].filter(Boolean).join(" · ") || "—"],
      ["Celular", v(p.celular)], ["E-mail", v(p.email)],
    ] },
    { titulo: "Endereço", linhas: [
      ["CEP", v(p.cep)], ["Logradouro e número", [p.logradouro, p.numero].filter(Boolean).join(", ") || "—"], ["Complemento", v(p.complemento)],
      ["Bairro", v(p.bairro)], ["Cidade / UF", [p.cidade, p.uf].filter(Boolean).join(" / ") || "—"],
    ] },
    { titulo: "Remuneração e jornada", linhas: [
      ["Salário", reais(f.remuneracao?.salario ?? null)], ["Valor da hora", reais(f.remuneracao?.valorHora ?? null)],
      ["Escala", nome(ESCALAS, f.jornada?.escala ?? null)], ["Carga semanal", horas(f.jornada?.cargaSemanalMin ?? null)],
      ["Intervalo", f.jornada?.intervaloMin ? `${f.jornada.intervaloMin} min` : "—"],
      ["Vale-transporte", f.valeTransporte ? "Sim (desconto de até 6%)" : "Não"],
    ] },
  ];
  const docs = f.documentos.filter((d) => d.tipo !== "rg_cpf" && d.tipo !== "comprovante_residencia");
  if (docs.length) {
    s.push({ titulo: "Documentos", linhas: docs.map((d): [string, string] => {
      const nomeDoc = DOCUMENTOS.find((x) => x.tipo === d.tipo)?.nome ?? d.tipo;
      const partes = d.tipo === "aso_admissional"
        ? [d.data && `exame ${dataBr(d.data)}`, d.resultado, d.medico, d.validade && `válido até ${dataBr(d.validade)}`]
        : [d.numero, d.uf, d.categoria, d.validade && `válido até ${dataBr(d.validade)}`];
      return [nomeDoc, [...partes, d.temArquivo ? "anexo no M4" : null].filter(Boolean).join(" · ") || "—"];
    }) });
  }
  s.push({ titulo: "Conta para receber", linhas: f.contas.length
    ? f.contas.map((c): [string, string] => c.banco
      ? [`TED${c.principal ? " (principal)" : ""}`, `${c.banco} · ag. ${comDigito(c.agencia, c.agenciaDigito)} · conta ${comDigito(c.conta, c.contaDigito)}${c.tipoConta ? ` · ${nome(TIPOS_CONTA, c.tipoConta)}` : ""}`]
      : [`Pix${c.principal ? " (principal)" : ""}`, `${nome(TIPOS_PIX, c.pixTipo)}: ${v(c.pixChave)}`])
    : [["—", "não informada"]] });
  return s;
}

/** O que falta na ficha para o eSocial (o que ainda não está no M4 aparece como «—»). */
export function faltandoNaFicha(secoes: Secao[]): string[] {
  const obrig = new Set(["Razão social", "CNPJ", "Matrícula (código da folha e eSocial)", "Cargo", "CBO", "Data de admissão", "Nome civil", "CPF", "Data de nascimento", "PIS"]);
  return secoes.flatMap((s) => s.linhas.filter(([r, x]) => obrig.has(r) && x === "—").map(([r]) => r));
}
