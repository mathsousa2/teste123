/**
 * Uber pelo Matheus IV — FASE 1 (pedido do Gustavo, 06/12/2026).
 *
 * A Uber não abre a API de pedir corrida em nome de quem usa (só parceiros
 * aprovados; a «Guest Rides» do Uber for Business exige conta empresarial e
 * aprovação). Então o Matheus IV NÃO chama o carro: ele acha o destino no
 * Google e devolve o link universal oficial da Uber com o destino preenchido.
 * A pessoa toca, o app da Uber abre, ela confere o preço e confirma lá.
 *
 * Puro: a busca vem de fora (`portas.buscarDestinos`).
 */

export type Destino = { nome: string; endereco: string; lat: number; lng: number };

export const MAX_OPCOES_DESTINO = 3;

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** «casa», «trabalho»… sem endereço guardado: o Matheus pergunta, não adivinha. */
const LUGAR_PESSOAL =
  /^(minha |a |pra |para )?(casa|ap(e|artamento)?|trabalho|escritorio|firma|academia)( dele| dela| minha)?$/;
export function ehLugarPessoal(dito: string): boolean {
  return LUGAR_PESSOAL.test(semAcento(dito.trim()));
}

const PALAVRAS_VAZIAS = new Set([
  "o",
  "a",
  "os",
  "as",
  "do",
  "da",
  "de",
  "dos",
  "das",
  "no",
  "na",
  "em",
  "e",
  "pra",
  "para",
  "pro",
  "rua",
  "av",
  "avenida",
]);
function parecido(dito: string, d: Destino): boolean {
  const chave = semAcento(dito.split(",")[0])
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !PALAVRAS_VAZIAS.has(w));
  if (!chave.length) return false;
  const alvo = semAcento(`${d.nome} ${d.endereco}`);
  return chave.every((w) => alvo.includes(w));
}

export type DecisaoDestino =
  | { tipo: "pronto"; destino: Destino }
  | { tipo: "escolher"; opcoes: Destino[] }
  | { tipo: "nao_achei" };

/**
 * Igual ao «Qual destes?» da agenda (`lugares.ts`):
 * · nada achado → pede o endereço;
 * · um só, um só parecido com o dito, ou o dito já tem número → pronto;
 * · mais de um → pergunta qual (até 3, os parecidos primeiro).
 */
export function decidirDestino(dito: string, achados: Destino[]): DecisaoDestino {
  const validos = achados.filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng));
  if (!validos.length) return { tipo: "nao_achei" };
  if (validos.length === 1 || /\d/.test(dito)) return { tipo: "pronto", destino: validos[0] };
  const parecidos = validos.filter((d) => parecido(dito, d));
  if (parecidos.length === 1) return { tipo: "pronto", destino: parecidos[0] };
  return {
    tipo: "escolher",
    opcoes: (parecidos.length >= 2 ? parecidos : validos).slice(0, MAX_OPCOES_DESTINO),
  };
}

const CORTE = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/**
 * O link universal oficial da Uber (m.uber.com/ul). Abre o app da Uber (ou o
 * site, se não tiver o app) com a partida e o destino preenchidos; nada é
 * pedido até a pessoa confirmar lá. Sem origem = «onde eu estou» (GPS do celular).
 */
export function linkUber(destino: Destino, origem?: Destino | null): string {
  const p = new URLSearchParams();
  p.set("action", "setPickup");
  if (origem) {
    p.set("pickup[latitude]", origem.lat.toFixed(6));
    p.set("pickup[longitude]", origem.lng.toFixed(6));
    p.set("pickup[nickname]", CORTE(origem.nome, 60));
    p.set("pickup[formatted_address]", CORTE(origem.endereco, 200));
  } else {
    p.set("pickup", "my_location");
  }
  p.set("dropoff[latitude]", destino.lat.toFixed(6));
  p.set("dropoff[longitude]", destino.lng.toFixed(6));
  p.set("dropoff[nickname]", CORTE(destino.nome, 60));
  p.set("dropoff[formatted_address]", CORTE(destino.endereco, 200));
  return `https://m.uber.com/ul/?${p.toString()}`;
}

/** Como o destino aparece para a pessoa. */
export function nomeDoDestino(d: Destino): string {
  const nome = d.nome.trim();
  const end = d.endereco.trim();
  if (!nome || semAcento(end).startsWith(semAcento(nome))) return end;
  return `${nome} — ${end}`;
}

/** O texto que a pessoa recebe: nunca diz que chamou o carro. */
export function textoCorridaPronta(destino: Destino, origem: Destino | null, link: string): string {
  const de = origem ? `\nSaindo de: ${nomeDoDestino(origem)}` : "\nSaindo de onde você está";
  return `*Corrida pronta para confirmar no Uber*\nDestino: ${nomeDoDestino(destino)}${de}\n\nToque para abrir no app da Uber, conferir o preço e confirmar:\n${link}`;
}
