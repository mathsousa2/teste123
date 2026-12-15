/**
 * O lugar de um compromisso presencial, conferido no Google (decisão de 05/12).
 * Puro: a busca vem de fora (`deps.buscarLugares`); aqui só se decide se o
 * lugar está claro, se pergunta «Qual destes?», e como fica escrito.
 */
import type { ListaWhats } from "./chamadas";
import type { LugarAchado, Proposta } from "./tipos";

export const MAX_OPCOES_LUGAR = 3;
export const CORPO_LUGAR = (n: number) => `*Qual destes?*\n_Achei ${n} lugares parecidos no Google. Escolha abaixo ou mande a localização pelo 📎._`;
export const PERGUNTA_OUTRO_LUGAR =
  "*Onde vai ser?*\n_Mande a localização pelo 📎 (Localização) ou escreva o endereço._";
export const ESCOLHA_O_LUGAR = "Antes do «sim», falta o lugar: escolha na lista acima ou mande a localização pelo 📎.";

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PALAVRAS_VAZIAS = new Set(["bar", "restaurante", "o", "a", "do", "da", "de", "no", "na", "em", "e", "the", "cafe", "padaria", "lanchonete", "academia"]);

/** As palavras que identificam o lugar no que a pessoa disse (antes da vírgula: «Martin Bar, Tatuapé» → martin). */
function palavrasChave(dito: string): string[] {
  return semAcento(dito.split(",")[0])
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !PALAVRAS_VAZIAS.has(w));
}

function parecido(dito: string, l: LugarAchado): boolean {
  const chave = palavrasChave(dito);
  if (!chave.length) return false;
  const nome = semAcento(l.nome);
  return chave.every((w) => nome.includes(w));
}

/** Como o lugar fica escrito na proposta, na agenda e no lembrete. */
export function localDoLugar(l: LugarAchado): string {
  const nome = l.nome.trim();
  const end = l.endereco.trim();
  if (!nome || semAcento(end).startsWith(semAcento(nome))) return end.slice(0, 300);
  return `${nome} — ${end}`.slice(0, 300);
}

/**
 * O que fazer com o local dito, dados os achados do Google:
 * · nada achado → fica como foi dito;
 * · um só, um só parecido com o nome, ou o dito já é endereço (tem número) → fica o do Google;
 * · mais de um → pergunta «Qual destes?» (até 3, os parecidos primeiro).
 */
export function decidirLugar(dito: string, achados: LugarAchado[]): { local: string; lugares?: LugarAchado[] } {
  if (!achados.length) return { local: dito };
  const parecidos = achados.filter((l) => parecido(dito, l));
  if (achados.length === 1 || /\d/.test(dito)) return { local: localDoLugar(achados[0]) };
  if (parecidos.length === 1) return { local: localDoLugar(parecidos[0]) };
  const opcoes = (parecidos.length >= 2 ? parecidos : achados).slice(0, MAX_OPCOES_LUGAR);
  return { local: localDoLugar(opcoes[0]), lugares: opcoes };
}

export function lugarEmAberto(p: Proposta): boolean {
  return (p.acao === "criar" || p.acao === "reuniao_externa" || p.acao === "remarcar") && Boolean(p.lugares?.length || p.aguardaLocal);
}

/** A lista do WhatsApp: os lugares e «Outro lugar…». O id leva a proposta: toque antigo não vale. */
export function listaDeLugares(pendenciaId: string, lugares: LugarAchado[]): ListaWhats {
  const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  return {
    botao: "Escolher o lugar",
    secoes: [
      {
        titulo: "Encontrei no Google",
        linhas: [
          ...lugares.map((l, i) => ({ id: `lugar:${pendenciaId}:${i}`, titulo: corta(l.nome, 24), descricao: corta(l.endereco, 72) })),
          { id: `lugar:${pendenciaId}:outro`, titulo: "Outro lugar…", descricao: "mando a localização ou o endereço" },
        ],
      },
    ],
  };
}

export type BotaoLugar = { pendenciaId: string; opcao: number | "outro" };

export function lerBotaoLugar(id: string | null | undefined): BotaoLugar | null {
  const m = /^lugar:([0-9a-f-]{36}):(\d|outro)$/.exec(id ?? "");
  if (!m) return null;
  return { pendenciaId: m[1], opcao: m[2] === "outro" ? "outro" : Number(m[2]) };
}

/** A localização mandada pelo 📎, como texto de local. */
export function localDaLocalizacao(l: { latitude: number; longitude: number; nome?: string | null; endereco?: string | null }): string {
  const nome = l.nome?.trim();
  const end = l.endereco?.trim();
  if (nome && end) return localDoLugar({ nome, endereco: end });
  if (end || nome) return (end || nome)!.slice(0, 300);
  return `${l.latitude.toFixed(6)},${l.longitude.toFixed(6)}`;
}

/** Troca o local na proposta e no resumo (o resto do resumo, inclusive avisos de conflito, fica). */
export function comLocal(p: Proposta, resumo: string, local: string): { proposta: Proposta; resumo: string } {
  if (p.acao !== "criar" && p.acao !== "reuniao_externa" && p.acao !== "remarcar") return { proposta: p, resumo };
  const antes = p.local;
  const { lugares: _l, aguardaLocal: _a, ...resto } = p;
  const proposta = { ...resto, local } as Proposta;
  const linha = `local: ${local}`;
  const novo = antes && resumo.includes(`local: ${antes}`) ? resumo.replace(`local: ${antes}`, linha) : resumo.replace("presencial, sem local dito", linha);
  return { proposta, resumo: novo };
}
