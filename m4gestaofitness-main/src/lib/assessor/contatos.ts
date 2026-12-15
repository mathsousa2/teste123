// A agenda de contatos de fora de CADA pessoa, e a conciliação com o cadastro
// do M4 (decisões de 08/10/2026). Puro, com portas.
//
// O cartão que a pessoa manda ao Matheus IV fica guardado — só nome, telefone e
// e-mail. Se o telefone já é de alguém do M4, não se guarda: vale o cadastro.
// Se um contato de fora tem o mesmo telefone ou o mesmo e-mail de alguém do
// M4, o Matheus IV pergunta e, com «sim», junta os dois (vale o do M4; nada se
// apaga). Só o nome NUNCA basta — é o caso dos homônimos. E o cartão nunca
// altera o cadastro do M4: se diverge, o Matheus IV só diz.

import { telefoneDeContato, type Externo } from "./externos";
import { variantesTelefone, type Cartao } from "./meta";
import { mesmoPrimeiroNome } from "./nomes";
import { primeiroNome } from "./voz";
import type { PessoaM4, PropostaConciliar } from "./tipos";

const EMAIL_RE = /^[^\s@<>(),;:]+@[^\s@<>(),;:]+\.[a-z]{2,}$/i;

export type DadosDoContato = { nome: string; telefone: string | null; email: string | null };

/** O e-mail como se guarda (minúsculo), ou `null` se não parece e-mail. */
export function emailDeContato(bruto: string | null | undefined): string | null {
  const e = (bruto ?? "").trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

/** O que se guarda de um cartão: o nome, o primeiro telefone que dá para usar e o primeiro e-mail. */
export function lerCartao(c: Cartao): DadosDoContato {
  return {
    nome: c.nome.trim().slice(0, 120),
    telefone: c.telefones.map(telefoneDeContato).find((t): t is string => !!t) ?? null,
    email: c.emails.map(emailDeContato).find((e): e is string => !!e) ?? null,
  };
}

export function mesmoTelefone(a: string, b: string): boolean {
  const vs = new Set(variantesTelefone(a));
  return variantesTelefone(b).some((v) => vs.has(v));
}

const final = (t: string) => t.slice(-4);

export type Candidato = { pessoa: PessoaM4; motivo: "telefone" | "email" | "telefone_e_email"; mesmoNome: boolean };

/**
 * Quem do cadastro do M4 pode ser este contato de fora: o mesmo telefone ou o
 * mesmo e-mail — nunca só o nome. Fora os que o dono já disse que não são.
 */
export function candidatosNoM4(
  c: { nome: string; telefone: string; email?: string | null; naoE?: string[] },
  pessoas: PessoaM4[],
): Candidato[] {
  const naoE = new Set(c.naoE ?? []);
  const email = c.email?.toLowerCase() ?? null;
  const achados: Candidato[] = [];
  for (const p of pessoas) {
    if (naoE.has(p.chave)) continue;
    const tel = !!p.telefone && mesmoTelefone(p.telefone, c.telefone);
    const mail = !!p.email && !!email && p.email.toLowerCase() === email;
    if (!tel && !mail) continue;
    achados.push({ pessoa: p, motivo: tel && mail ? "telefone_e_email" : tel ? "telefone" : "email", mesmoNome: mesmoPrimeiroNome(c.nome, p.nome) });
  }
  return achados;
}

const O_QUE_BATEU: Record<Candidato["motivo"], string> = {
  telefone: "o mesmo telefone",
  email: "o mesmo e-mail",
  telefone_e_email: "o mesmo telefone e o mesmo e-mail",
};

/** A proposta de juntar: pelo que bateu, ou porque a pessoa disse que são a mesma. */
export function propostaDeConciliar(e: Externo, alvo: Candidato | { pessoa: PessoaM4; motivo: "dito" }): PropostaConciliar {
  return {
    acao: "conciliar",
    externo: { id: e.id, nome: e.nome, telefone: e.telefone },
    pessoa: { chave: alvo.pessoa.chave, nome: alvo.pessoa.nome },
    motivo: alvo.motivo,
    mesmoNome: alvo.motivo === "dito" ? true : alvo.mesmoNome,
  };
}

/** O resumo literal que a pessoa confirma com «sim». */
export function resumoDaConciliacao(p: PropostaConciliar): string {
  const linhas = [
    `*${p.externo.nome}* (contato de fora, final ${final(p.externo.telefone)})`,
    p.motivo === "dito"
      ? `e *${p.pessoa.nome}*, do M4 — você disse que são a mesma pessoa.`
      : `e *${p.pessoa.nome}*, do M4, têm ${O_QUE_BATEU[p.motivo]}.`,
  ];
  if (!p.mesmoNome) linhas.push("Atenção: os nomes são diferentes. Pode ser um número que a operadora passou para outra pessoa.");
  linhas.push("Juntando, vale o cadastro do M4: o contato sai da sua lista de fora. Os convites já feitos continuam valendo.");
  return linhas.join("\n");
}

/** A pergunta que a rotina manda (só dentro da janela de 24 h — nunca por template). */
export function perguntaDaConciliacao(nomeDono: string, resumo: string): string {
  return (
    `${primeiroNome(nomeDono)}, conferindo os seus contatos de fora, achei dois cadastros que podem ser a mesma pessoa:\n\n` +
    `${resumo}\n\nPosso juntar? Responda *sim* ou *não*.`
  );
}

/** Uma linha da lista de contatos de fora (para a IA): o id vai junto, para esquecer ou juntar. */
export function linhaDoContato(e: Externo, candidatos: Candidato[]): string {
  const c = candidatos[0];
  return (
    `• ${e.nome} — final ${final(e.telefone)}${e.email ? `, ${e.email}` : ""}` +
    (e.bloqueadoEm ? " (pediu para não receber mensagens do Matheus IV)" : "") +
    (c ? ` — pode ser ${c.pessoa.nome}, do M4 (${O_QUE_BATEU[c.motivo]})` : "") +
    ` [id ${e.id}]`
  );
}

export type PortasContato = {
  pessoasDoM4(): Promise<PessoaM4[]>;
  /** TODOS os contatos de fora desta pessoa — inclusive os esquecidos e os juntados ao M4. */
  externos(): Promise<Externo[]>;
  /** Grava na agenda desta pessoa (ou atualiza nome e e-mail; um esquecido volta). */
  salvarExterno(e: { nome: string; telefone: string; email: string | null }): Promise<Externo>;
};

/**
 * Guarda um contato na agenda de fora de quem mandou. Devolve o contato (ou
 * `null`, se não guardou) e a frase que diz o que aconteceu.
 */
export async function guardarContato(d: DadosDoContato, p: PortasContato): Promise<{ externo: Externo | null; nota: string }> {
  const nome = d.nome.trim();
  if (!d.telefone) {
    return { externo: null, nota: `O cartão${nome ? ` de ${nome}` : ""} não tem um telefone que eu consiga usar; não guardei.` };
  }
  if (!nome) return { externo: null, nota: "O cartão não tem nome; me diga como chamo a pessoa que eu guardo." };
  const telefone = d.telefone;
  const [pessoas, meus] = await Promise.all([p.pessoasDoM4(), p.externos()]);

  // O telefone já é de alguém do M4: vale o cadastro, e não se guarda nada.
  const doM4 = pessoas.find((x) => x.telefone && mesmoTelefone(x.telefone, telefone));
  if (doM4) {
    const fim = final(doM4.telefone!);
    return {
      externo: null,
      nota: mesmoPrimeiroNome(nome, doM4.nome)
        ? `*${doM4.nome}* já está no M4 (final ${fim}): uso o cadastro do M4.`
        : `Esse telefone está no M4 como *${doM4.nome}* (final ${fim}): uso o cadastro do M4 e não guardei como contato de fora.`,
    };
  }

  const ja = meus.find((e) => mesmoTelefone(e.telefone, telefone));
  if (ja?.vinculadoA) {
    const junto = pessoas.find((x) => x.chave === ja.vinculadoA);
    return { externo: null, nota: `${ja.nome} já foi juntado a ${junto ? `*${junto.nome}*, do M4` : "um cadastro do M4"}: uso o cadastro do M4.` };
  }
  const e = await p.salvarExterno({ nome, telefone: ja?.telefone ?? telefone, email: d.email ?? ja?.email ?? null });
  let nota = `${ja && !ja.esquecidoEm ? "Atualizei" : "Guardei"} o contato de *${e.nome}* (final ${final(e.telefone)}${e.email ? `, ${e.email}` : ""}).`;
  // O e-mail é de alguém do M4 com OUTRO telefone: não se adivinha — pergunta-se.
  const peloEmail = candidatosNoM4(e, pessoas).find((c) => c.motivo === "email");
  if (peloEmail) {
    nota += ` O e-mail é o de *${peloEmail.pessoa.nome}*, do M4, que tem outro telefone no cadastro. Se for a mesma pessoa, me diga que eu junto os dois.`;
  }
  return { externo: e, nota };
}
