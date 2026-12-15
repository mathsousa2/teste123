/**
 * Andares e áreas da unidade (0223, Gustavo 11/12/2026). Regras puras, usadas pela tela e pelo servidor.
 * Não confundir com `areas.ts` (áreas de vaga do «Trabalhe conosco»).
 *
 * nivel: -1 = 1º subsolo, 0 = térreo, 1 = 1º andar. Quantos andares = quantos ativos.
 * Tipo com `varias` (Sala de aulas, Depósito) pode repetir e é NUMERADO por unidade (Sala 1, Sala 2…, 0224), com nome
 * opcional; o número nunca é reaproveitado. Os outros tipos: um por andar.
 */

export type AreaTipo = {
  slug: string;
  nome: string;
  padrao: boolean;
  varias: boolean;
  nomeSugerido: string | null;
  ordem: number;
  prefixoNumero: string | null;
  rotuloAcessivel: string | null;
  /** false = não entra mais em «Acrescentar área» (0228: o elevador virou do prédio). */
  ativo: boolean;
  /** Só no Térreo, fora de mezanino (estacionamento externo = nível da rua). */
  soTerreo: boolean;
  temVagas: boolean;
  temCobertura: boolean;
  /** Categorias de imóvel onde o tipo entra (0229): academia, estacionamento, deposito, outro. */
  usos: string[];
};
/** Andar de um imóvel da unidade (0229); imovelId null = unidade sem imóvel cadastrado. */
export type Andar = { id: string; nivel: number; nome: string | null; imovelId: string | null };
/** O imóvel visto pelas Áreas: categoria (uso) e nome derivado. */
export type ImovelDaArea = { id: string; uso: string; nome: string; principal: boolean };
export type Cobertura = "descoberta" | "coberta" | "parcial";
export type Vagas = { carro: number | null; pne: number | null; idoso: number | null; moto: number | null; bicicleta: number | null };
export type Area = {
  id: string;
  andarId: string;
  /** Área dentro de um mezanino (0228); andarId continua o andar do mezanino. */
  mezaninoId: string | null;
  tipo: string;
  nome: string | null;
  numero: number | null;
  acessivel: boolean;
  cobertura: Cobertura | null;
  vagas: Vagas;
};
/** Mezanino: nível dentro do andar, com áreas próprias; `sobre` = tipos de área que ficam embaixo (0228). */
export type Mezanino = { id: string; andarId: string; numero: number; nome: string | null; sobre: string[] };
/** Elevador ou plataforma elevatória do PRÉDIO: atravessa andares (0228). */
export type Elevador = {
  id: string;
  tipo: "elevador" | "plataforma";
  numero: number;
  lado: "interno" | "externo";
  nivelDe: number;
  nivelAte: number;
  semParada: number[];
  nome: string | null;
  imovelId: string | null;
};
/** Ponta de escada: um andar, ou um mezanino (com o andar dele). */
export type LugarRef = { andarId: string; mezaninoId: string | null };
/** Escada do imóvel (0230): liga dois lugares, cada um andar ou mezanino; numerada, nome opcional. */
export type Escada = {
  id: string;
  numero: number;
  nome: string | null;
  de: LugarRef;
  ate: LugarRef;
  imovelId: string | null;
  /** Escada de emergência (0231). */
  emergencia: boolean;
};
export type AreasDaUnidade = {
  tipos: AreaTipo[];
  andares: Andar[];
  areas: Area[];
  mezaninos: Mezanino[];
  elevadores: Elevador[];
  escadas: Escada[];
  imoveis: ImovelDaArea[];
};

/** Só o que é de um imóvel (null = andares sem imóvel): andares, elevadores, e as áreas e mezaninos desses andares. */
export function doImovel(d: AreasDaUnidade, imovelId: string | null): AreasDaUnidade {
  const andares = d.andares.filter((a) => a.imovelId === imovelId);
  const ids = new Set(andares.map((a) => a.id));
  return {
    ...d,
    andares,
    areas: d.areas.filter((a) => ids.has(a.andarId)),
    mezaninos: d.mezaninos.filter((m) => ids.has(m.andarId)),
    elevadores: d.elevadores.filter((e) => e.imovelId === imovelId),
    escadas: d.escadas.filter((e) => e.imovelId === imovelId),
    imoveis: d.imoveis.filter((i) => i.id === imovelId),
  };
}

export const NIVEL_MIN = -5;
export const NIVEL_MAX = 30;

/** «Térreo», «1º andar», «2º subsolo». */
export function nomeDoNivel(nivel: number): string {
  if (nivel === 0) return "Térreo";
  return nivel > 0 ? `${nivel}º andar` : `${-nivel}º subsolo`;
}

export function nomeDoAndar(a: Pick<Andar, "nivel" | "nome">): string {
  const n = nomeDoNivel(a.nivel);
  return a.nome ? `${n} · ${a.nome}` : n;
}

/** Ordem do prédio, de cima para baixo (como o painel do elevador). */
export function andaresDeCimaParaBaixo<T extends { nivel: number }>(andares: readonly T[]): T[] {
  return [...andares].sort((a, b) => b.nivel - a.nivel);
}

/** «Térreo + 1º andar + 1º subsolo»: o térreo primeiro, depois os de cima subindo, depois os subsolos descendo. */
export function resumoDosAndares(niveis: readonly number[]): string {
  if (!niveis.length) return "Andares ainda não informados";
  const ord = [...new Set(niveis)].sort((a, b) => {
    const pa = a === 0 ? 0 : a > 0 ? 1 : 2;
    const pb = b === 0 ? 0 : b > 0 ? 1 : 2;
    return pa !== pb ? pa - pb : Math.abs(a) - Math.abs(b);
  });
  const qt = ord.length === 1 ? "1 andar" : `${ord.length} andares`;
  return `${qt}: ${ord.map(nomeDoNivel).join(" + ")}`;
}

/** O próximo nível livre acima do mais alto, ou abaixo do mais baixo. Sem andar nenhum, o térreo. */
export function proximoNivel(niveis: readonly number[], lado: "acima" | "abaixo"): number | null {
  if (!niveis.length) return 0;
  const n = lado === "acima" ? Math.max(...niveis) + 1 : Math.min(...niveis) - 1;
  return n < NIVEL_MIN || n > NIVEL_MAX ? null : n;
}

/** «Sala 2 · Sala de bike», «Depósito 1», «Copa». */
export function nomeDaArea(a: Pick<Area, "tipo" | "nome" | "numero">, tipos: readonly AreaTipo[]): string {
  const t = tipos.find((x) => x.slug === a.tipo);
  const base = t?.prefixoNumero && a.numero ? `${t.prefixoNumero} ${a.numero}` : null;
  if (base) return a.nome ? `${base} · ${a.nome}` : base;
  return a.nome ?? t?.nome ?? a.tipo;
}

/**
 * Pode gravar esta área neste andar? `outras` = as áreas ATIVAS do mesmo andar, sem a que está sendo editada.
 * null = pode; texto = o motivo, já na língua da tela. Tipo que repete sempre pode: o número diferencia.
 */
export function erroDaArea(
  nova: { tipo: string; nome: string | null },
  outras: readonly Pick<Area, "tipo">[],
  tipos: readonly AreaTipo[],
  lugar?: Lugar,
): string | null {
  const t = tipos.find((x) => x.slug === nova.tipo);
  if (!t) return "Tipo de área desconhecido.";
  if ((nova.nome?.trim() ?? "").length > 60) return "Nome com mais de 60 letras.";
  if (lugar?.uso && !t.usos.includes(lugar.uso)) return `${t.nome} não entra neste tipo de imóvel.`;
  if (lugar && !cabeNoLugar(t, lugar)) return `${t.nome} só entra no Térreo (nível da rua), fora de mezanino.`;
  if (t.varias) return null;
  return outras.some((o) => o.tipo === nova.tipo) ? `Este ${lugar?.noMezanino ? "mezanino" : "andar"} já tem ${t.nome}.` : null;
}

/** Onde a área vai: o nível do andar e se é dentro de um mezanino. */
export type Lugar = { nivel: number; noMezanino: boolean; uso?: string | null };

/** O tipo pode ir neste lugar? (so_terreo: só Térreo, fora de mezanino.) */
export function cabeNoLugar(t: Pick<AreaTipo, "soTerreo" | "usos">, lugar: Lugar): boolean {
  if (lugar.uso && !t.usos.includes(lugar.uso)) return false;
  return !t.soTerreo || (lugar.nivel === 0 && !lugar.noMezanino);
}

/** Os tipos que aparecem no «Acrescentar área» deste lugar: ativos e que cabem aqui. */
export function tiposDoLugar(tipos: readonly AreaTipo[], lugar: Lugar): AreaTipo[] {
  return tipos.filter((t) => t.ativo && cabeNoLugar(t, lugar));
}

/** Vagas especiais (PNE + idoso) são «das quais»: não passam do total de carros. null = pode. */
export function erroDasVagas(v: Vagas): string | null {
  const nums = [v.carro, v.pne, v.idoso, v.moto, v.bicicleta];
  if (nums.some((n) => n !== null && (!Number.isInteger(n) || n < 0 || n > 9999))) return "Número de vagas inválido.";
  const esp = (v.pne ?? 0) + (v.idoso ?? 0);
  if (esp && v.carro !== null && esp > v.carro) return `PNE + idoso (${esp}) passa do total de carros (${v.carro}).`;
  if (esp && v.carro === null) return "Informe o total de carros antes das vagas PNE e idoso.";
  return null;
}

/** «28 vagas de carro · 1 PNE · 1 idoso · 4 motos»; vazio quando nada foi informado. */
export function resumoDasVagas(v: Vagas): string {
  const p: string[] = [];
  if (v.carro !== null) p.push(`${v.carro} ${v.carro === 1 ? "vaga" : "vagas"} de carro`);
  if (v.pne) p.push(`${v.pne} PNE`);
  if (v.idoso) p.push(`${v.idoso} idoso`);
  if (v.moto !== null) p.push(`${v.moto} ${v.moto === 1 ? "moto" : "motos"}`);
  if (v.bicicleta !== null) p.push(`${v.bicicleta} ${v.bicicleta === 1 ? "bicicleta" : "bicicletas"}`);
  return p.join(" · ");
}

export const NOME_COBERTURA: Record<Cobertura, string> = { descoberta: "Descoberta", coberta: "Coberta", parcial: "Parcialmente coberta" };

/** «Mezanino 1 · Lutas». */
export function nomeDoMezanino(m: Pick<Mezanino, "numero" | "nome">): string {
  return m.nome ? `Mezanino ${m.numero} · ${m.nome}` : `Mezanino ${m.numero}`;
}

/** «Elevador 1 · Social», «Plataforma 2». */
export function nomeDoElevador(e: Pick<Elevador, "tipo" | "numero" | "nome">): string {
  const base = `${e.tipo === "elevador" ? "Elevador" : "Plataforma"} ${e.numero}`;
  return e.nome ? `${base} · ${e.nome}` : base;
}

/** Os níveis cadastrados onde o elevador para, de cima para baixo (no trecho, menos os desmarcados). */
export function paradasDoElevador(e: Pick<Elevador, "nivelDe" | "nivelAte" | "semParada">, niveis: readonly number[]): number[] {
  return [...new Set(niveis)].filter((n) => n >= e.nivelDe && n <= e.nivelAte && !e.semParada.includes(n)).sort((a, b) => b - a);
}

/** De/até de um elevador: os dois níveis existem na unidade e o «até» fica acima do «de». null = pode. */
export function erroDoElevador(e: { nivelDe: number; nivelAte: number }, niveis: readonly number[]): string | null {
  if (!niveis.includes(e.nivelDe) || !niveis.includes(e.nivelAte)) return "Escolha andares que já existem nesta unidade.";
  if (e.nivelAte <= e.nivelDe) return "O «até» precisa ficar acima do «de».";
  return null;
}

/** Elevadores que começam ou terminam neste nível: o andar não sai enquanto eles chegam nele. */
export function elevadoresNoExtremo(nivel: number, elevadores: readonly Elevador[]): Elevador[] {
  return elevadores.filter((e) => e.nivelDe === nivel || e.nivelAte === nivel);
}

/** «com banheiro acessível/PNE» (vestiário), «acessível/PNE» (banheiro); null se a área não tem a marca ou o tipo não aceita. */
export function rotuloAcessivel(a: Pick<Area, "tipo" | "acessivel">, tipos: readonly AreaTipo[]): string | null {
  if (!a.acessivel) return null;
  return tipos.find((x) => x.slug === a.tipo)?.rotuloAcessivel ?? null;
}

/** Próximo número de um tipo que repete: maior já dado na unidade (ativo ou não) + 1 — nunca reaproveita. */
export function proximoNumero(numerosJaDados: readonly (number | null)[]): number {
  return Math.max(0, ...numerosJaDados.filter((n): n is number => typeof n === "number")) + 1;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

/** Busca do «Acrescentar área»: sem acento e sem maiúscula, por qualquer pedaço do nome (DML acha pelo «limpeza»). */
export function buscarTipos(tipos: readonly AreaTipo[], texto: string): AreaTipo[] {
  const q = semAcento(texto.trim());
  const ord = [...tipos].sort((a, b) => a.ordem - b.ordem);
  if (!q) return ord;
  return ord.filter((t) => semAcento(t.nome).includes(q) || semAcento(t.prefixoNumero ?? "").includes(q) || semAcento(t.nomeSugerido ?? "").includes(q));
}

/** Sugere o padrão só para academia de um andar só, e só enquanto esse andar está vazio (Gustavo 11/12). */
export function sugereOPadrao(andares: readonly Andar[], areas: readonly Pick<Area, "andarId">[]): boolean {
  return andares.length === 1 && !areas.some((a) => a.andarId === andares[0].id);
}

/** As áreas do padrão, na ordem do catálogo. */
export function tiposPadrao(tipos: readonly AreaTipo[]): AreaTipo[] {
  return tipos.filter((t) => t.padrao).sort((a, b) => a.ordem - b.ordem);
}

/* ---------- escadas (0230) ---------- */

/** Um lugar do imóvel onde a escada pode chegar: andar ou mezanino. `ordem` cresce para cima (mezanino fica logo acima do andar dele). */
export type LugarDoImovel = { chave: string; andarId: string; mezaninoId: string | null; nome: string; ordem: number };

export const chaveDoLugar = (l: LugarRef) => (l.mezaninoId ? `m:${l.mezaninoId}` : `a:${l.andarId}`);

/** Andares e mezaninos, de cima para baixo: «Mezanino 1 (Térreo)» logo acima do «Térreo». */
export function lugaresDoImovel(d: Pick<AreasDaUnidade, "andares" | "mezaninos">): LugarDoImovel[] {
  const r: LugarDoImovel[] = [];
  for (const a of andaresDeCimaParaBaixo(d.andares)) {
    const ms = d.mezaninos.filter((m) => m.andarId === a.id).sort((x, y) => y.numero - x.numero);
    for (const m of ms)
      r.push({ chave: `m:${m.id}`, andarId: a.id, mezaninoId: m.id, nome: `${nomeDoMezanino(m)} (${nomeDoAndar(a)})`, ordem: a.nivel * 2 + 1 });
    r.push({ chave: `a:${a.id}`, andarId: a.id, mezaninoId: null, nome: nomeDoAndar(a), ordem: a.nivel * 2 });
  }
  return r;
}

/** «Escada 1 · Central», «Escada 2». */
export function nomeDaEscada(e: Pick<Escada, "numero" | "nome">): string {
  return e.nome ? `Escada ${e.numero} · ${e.nome}` : `Escada ${e.numero}`;
}

export function erroDaEscada(e: Pick<Escada, "de" | "ate">, lugares: readonly LugarDoImovel[]): string | null {
  const de = lugares.find((l) => l.chave === chaveDoLugar(e.de));
  const ate = lugares.find((l) => l.chave === chaveDoLugar(e.ate));
  if (!de || !ate) return "Escolha lugares que já existem neste imóvel.";
  if (de.chave === ate.chave) return "A escada liga dois lugares diferentes.";
  return null;
}

/** Onde a escada aparece num lugar: «chega» nas pontas; «passa» nos ANDARES entre as pontas (mezanino só nas pontas). */
export function escadaNoLugar(e: Pick<Escada, "de" | "ate">, lugares: readonly LugarDoImovel[], chave: string): "chega" | "passa" | null {
  if (chave === chaveDoLugar(e.de) || chave === chaveDoLugar(e.ate)) return "chega";
  const l = lugares.find((x) => x.chave === chave);
  const a = lugares.find((x) => x.chave === chaveDoLugar(e.de));
  const b = lugares.find((x) => x.chave === chaveDoLugar(e.ate));
  if (!l || !a || !b || l.mezaninoId) return null;
  return l.ordem > Math.min(a.ordem, b.ordem) && l.ordem < Math.max(a.ordem, b.ordem) ? "passa" : null;
}

/** «Térreo ↔ Mezanino 1 (Térreo)». */
export function trechoDaEscada(e: Pick<Escada, "de" | "ate">, lugares: readonly LugarDoImovel[]): string {
  const n = (r: LugarRef) => lugares.find((l) => l.chave === chaveDoLugar(r))?.nome ?? "?";
  return `${n(e.de)} ↔ ${n(e.ate)}`;
}
