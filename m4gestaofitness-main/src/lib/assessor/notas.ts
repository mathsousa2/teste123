// As anotações do Gemini no Meet («Take notes for me»): o Matheus IV lê o documento
// que o Meet gera ao fim da reunião, tira os próximos passos e pergunta ao dono
// se anota os dele e manda os recados dos outros. Puro: só texto.
//
// O formato do documento é do Google e não é contrato: os títulos das seções
// mudam com o idioma da reunião («Next steps», «Próximas etapas», «Próximos
// passos sugeridos»…). Quando a seção não aparece, a mensagem leva o link e
// pede para colar — nunca inventa passo.

import { primeiroNome } from "./voz";

/** Uma anotação pronta do Gemini (o smart note com o arquivo gerado). */
export type NotaPronta = {
  /** `conferenceRecords/…/smartNotes/…` — a chave do aviso. */
  id: string;
  /** O id do Google Doc das anotações. */
  documento: string;
  /** O link para abrir o documento. */
  link: string;
};

const sem = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[:：]\s*$/, "")
    .trim();

const MARCADOR = /^\s*(?:[*•●○◦▪\-–—]|\d+[.)]|\[\s?[x ]?\s?\])\s*/i;

/** A seção que interessa: «Next steps», «Suggested next steps», «Próximas etapas (sugeridas)», «Próximos passos (sugeridos)», «Itens de ação». */
const TITULO_PASSOS = /^(?:suggested )?next steps$|^action items$|^proxim[oa]s (?:passos|etapas)(?: sugerid[oa]s)?$|^itens de acao$/;

/** O que encerra a seção: outro título conhecido, ou o rodapé do Gemini. */
const TITULO_OUTRO =
  /^(?:summary|details|decisions|notes|transcript|attachments|resumo|detalhes|decisoes|anotacoes|notas|transcricao|anexos|participantes|invited|convidados)$/;
const RODAPE = /^(?:you should review|gemini can make mistakes|voce deve revisar|o gemini pode cometer|avalie as anotacoes|how is the quality|como esta a qualidade)/;

const MAX_PASSOS = 15;
const MAX_PASSO = 300;

/**
 * Os próximos passos do texto do documento, um por linha, sem marcador.
 * `null` = a seção não está lá (formato novo, reunião sem passos, outro idioma).
 */
export function proximosPassos(texto: string): string[] | null {
  const linhas = texto.replace(/^﻿/, "").split(/\r?\n/);
  const inicio = linhas.findIndex((l) => TITULO_PASSOS.test(sem(l.replace(MARCADOR, ""))));
  if (inicio < 0) return null;
  const passos: string[] = [];
  for (const bruta of linhas.slice(inicio + 1)) {
    const l = bruta.trim();
    if (!l) continue;
    const s = sem(l);
    if (TITULO_OUTRO.test(s) || RODAPE.test(s)) break;
    const limpa = l.replace(MARCADOR, "").replace(/\s+/g, " ").trim();
    if (!limpa) continue;
    passos.push(limpa.length > MAX_PASSO ? `${limpa.slice(0, MAX_PASSO - 1)}…` : limpa);
    if (passos.length >= MAX_PASSOS) break;
  }
  return passos;
}

/**
 * O nome da reunião a partir do nome do documento:
 * «Reunião de gestão – 2026/10/08 10:00 GMT-03:00 – Anotações do Gemini» → «Reunião de gestão».
 */
export function tituloDaNota(nomeDoDocumento: string): string {
  const t = nomeDoDocumento.split(/\s+[–—-]\s+/)[0]?.trim();
  return t || "Reunião";
}

/** «A *Reunião de gestão*» — ou «A reunião *Team sync*», quando o nome não diz que é reunião. */
function aReuniao(titulo: string): string {
  return /^reuni[aã]o\b/i.test(titulo) ? `A *${titulo}*` : `A reunião *${titulo}*`;
}

/**
 * Um passo do Gemini como o dono lê: «[Eric Souza] Mandar o orçamento» vira
 * «Eric — Mandar o orçamento», e o próprio nome do dono vira «você».
 */
export function passoParaLer(passo: string, nomeDoDono?: string | null): { texto: string; dele: boolean | null } {
  const m = /^\[([^\]]+)\]\s*(.+)$/.exec(passo);
  if (!m) return { texto: passo, dele: null };
  const nome = m[1].trim();
  const dele = !!nomeDoDono && nome.toLowerCase() === nomeDoDono.trim().toLowerCase();
  return { texto: `${dele ? "você" : primeiroNome(nome)} — ${m[2].trim()}`, dele };
}

/** A mensagem ao dono, em texto livre — na voz do meio-termo. */
export function mensagemDaNota(titulo: string, passos: string[] | null, link: string, nomeDoDono?: string | null): string {
  if (passos == null || passos.length === 0) {
    return (
      `As anotações do Gemini da ${aReuniao(titulo).slice(2)} estão prontas: ${link}\n` +
      (passos == null
        ? "Não encontrei a parte de próximos passos. Se quiser, cole aqui o que ficou combinado e eu separo por pessoa."
        : "Não há próximos passos anotados.")
    );
  }
  const lidos = passos.map((p) => passoParaLer(p, nomeDoDono));
  const meus = lidos.some((l) => l.dele === true);
  const dosOutros = lidos.some((l) => l.dele === false);
  const pergunta =
    meus && !dosOutros ? "Quer que eu anote os seus?" : dosOutros && !meus ? "Quer que eu avise os outros?" : "Quer que eu anote os seus e avise os outros?";
  return (
    `${aReuniao(titulo)} terminou. Próximos passos anotados pelo Gemini:\n` +
    lidos.map((l) => `• ${l.texto}`).join("\n") +
    `\n\n${pergunta}\nAnotações: ${link}`
  );
}

/** Os passos numa linha só, para a variável do template (sem quebra, até ~700 caracteres). */
export function passosEmLinha(passos: string[] | null): string {
  if (!passos || passos.length === 0) return "veja as anotações no Google Docs";
  const linha = passos.join("; ");
  return linha.length > 700 ? `${linha.slice(0, 699)}…` : linha;
}
