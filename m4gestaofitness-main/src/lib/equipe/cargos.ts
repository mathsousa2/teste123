/**
 * M4 Equipe › Cargos (D-55, D-68): o cargo de TRABALHO de cada cliente HERDA um perfil de acesso (`m4_cargos`):
 * nome e acesso vêm do perfil (migration 0287); o cliente preenche CBO, salário de referência, forma de pagar e CREF. Quem tem login herda o acesso; quem não tem existe igual no
 * Equipe e na folha. Tabela `m4_cargos_trabalho` (migration 0266). Aqui só o que é puro: tipos e validação.
 */

export type FormaPagamento = "mensal" | "hora_aula" | "nota";

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; nome: string }[] = [
  { valor: "mensal", nome: "Mensal" },
  { valor: "hora_aula", nome: "Hora/aula" },
  { valor: "nota", nome: "Nota fiscal (PJ)" },
];

export type CargoTrabalho = {
  id: string;
  empresaId: string;
  nome: string;
  cbo: string | null;
  salarioReferencia: number | null;
  formaPagamento: FormaPagamento;
  acesso: string | null;
  exigeCref: boolean;
  ativo: boolean;
  pessoas: number;
};

export type AcessoM4 = { key: string; nome: string };
export type ClienteEquipe = { id: string; nome: string };

export type DadosCargos = {
  clientes: ClienteEquipe[];
  empresaId: string | null;
  cargos: CargoTrabalho[];
  acessos: AcessoM4[];
};

export type CargoEntrada = {
  nome: string;
  cbo: string;
  salario: string;
  formaPagamento: FormaPagamento;
  acesso: string;
  exigeCref: boolean;
};

/** «2.500,00», «2500», «R$ 2.500,5» → 2500 / 2500.5. Vazio → null. Texto que não é número → NaN. */
export function lerValor(txt: string): number | null {
  const t = txt.replace(/R\$\s?/i, "").trim();
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return Number.NaN;
  return Number(normal);
}

/** O que está errado no formulário, ou null. Mesma regra do banco (CHECKs da 0266). */
export function erroDoCargo(e: CargoEntrada): string | null {
  const cbo = e.cbo.replace(/\D/g, "");
  if (cbo && cbo.length !== 6) return "O CBO tem 6 números.";
  const v = lerValor(e.salario);
  if (v !== null && (Number.isNaN(v) || v < 0)) return "O salário de referência precisa ser um valor em reais, como 2.500,00.";
  if (!FORMAS_PAGAMENTO.some((f) => f.valor === e.formaPagamento)) return "Escolha como o cargo é pago.";
  return null;
}

export function formatarReais(v: number | null): string {
  if (v === null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function nomeDaForma(f: FormaPagamento): string {
  return FORMAS_PAGAMENTO.find((x) => x.valor === f)?.nome ?? f;
}
