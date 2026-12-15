// Logos das marcas de equipamento (23/11/2026).
//
// Arquivos em `public/marcas/`, baixados dos sites oficiais de cada fabricante
// (conferência: claude.ai/artifact/HJUN4AUzN4KD2D7LSUgY3r). Cybex veio do site
// antigo, cybexintl.com, pelo arquivo da web — a Life Fitness comprou a marca e
// o site atual não tem o arquivo. Onde o fabricante só publica UMA versão, a
// outra foi GERADA trocando só a cor das partes neutras (branco/preto/bege);
// as cores da marca (vermelho da Matrix e da Total Health) ficam como estão.
// Versão oficial que chegar do fornecedor substitui a gerada.
//
// `claro` = para fundo claro (papel, tema claro); `escuro` = para fundo escuro.
// `aspecto` = largura ÷ altura do arquivo (medido; os arquivos foram recortados
// sem margem transparente). `otico` = ajuste fino de tamanho para logo com pouco
// «peso» no desenho (selo, subtítulo), que parece menor na mesma área.
//
// O cadastro de verdade é a tabela `marcas_logos` (0096), editada pelo Care; este
// registro é a reserva para a primeira pintura e para quando a leitura falhar.

export type ArquivoLogo = { src: string; aspecto: number; gerado?: boolean };

export type LogoMarca = {
  nome: string;
  claro: ArquivoLogo;
  escuro: ArquivoLogo;
  /** ajuste óptico (1 = nenhum) */
  otico?: number;
  /**
   * No modo «tudo em marinho» o logo vira silhueta. Selo com fundo próprio
   * (Technogym) viraria um bloco — esses ficam no original.
   */
  semSilhueta?: boolean;
};

const m = (arquivo: string) => `/marcas/${arquivo}`;

export const LOGOS_MARCAS: LogoMarca[] = [
  {
    nome: "Buckler",
    // bege oficial #CDC2B1 no escuro; no claro o mesmo bege escurecido (bronze #907C5C, 23/11)
    claro: { src: m("buckler-claro.svg"), aspecto: 6.303, gerado: true },
    escuro: { src: m("buckler-escuro.svg"), aspecto: 6.303 },
  },
  {
    nome: "Cimerian",
    claro: { src: m("cimerian-claro.png"), aspecto: 10.568, gerado: true },
    escuro: { src: m("cimerian-escuro.png"), aspecto: 10.568 },
  },
  {
    nome: "Cybex",
    claro: { src: m("cybex-claro.png"), aspecto: 6.517 },
    escuro: { src: m("cybex-escuro.png"), aspecto: 6.604 },
  },
  {
    nome: "EvoGear",
    claro: { src: m("evogear-claro.svg"), aspecto: 7.385, gerado: true },
    escuro: { src: m("evogear-escuro.svg"), aspecto: 7.385 },
  },
  {
    nome: "Hammer Strength",
    otico: 1.12, // letra fina e condensada: parece menor na mesma área (23/11)
    claro: { src: m("hammer-strength-claro.svg"), aspecto: 8.212 },
    escuro: { src: m("hammer-strength-escuro.svg"), aspecto: 8.211 },
  },
  {
    nome: "Le Forzz",
    claro: { src: m("le-forzz-claro.svg"), aspecto: 6.609, gerado: true },
    escuro: { src: m("le-forzz-escuro.svg"), aspecto: 6.609 },
  },
  {
    nome: "Life Fitness",
    // vermelho oficial #D11F2E (footer-lf.svg do lifefitness.com, 23/11) nos dois fundos
    claro: { src: m("life-fitness-claro.svg"), aspecto: 6.0 },
    escuro: { src: m("life-fitness-escuro.svg"), aspecto: 6.0 },
  },
  {
    nome: "Matrix",
    claro: { src: m("matrix-claro.png"), aspecto: 12.4, gerado: true },
    escuro: { src: m("matrix-escuro.png"), aspecto: 12.4 },
  },
  {
    nome: "Movement",
    // verde oficial #A7F860 (cabeçalho do movement.com.br, 23/11) no escuro; no claro o
    // mesmo verde escurecido até contraste 3 sobre o creme (#458D06), escolha do Gustavo
    claro: { src: m("movement-claro.png"), aspecto: 7.91, gerado: true },
    escuro: { src: m("movement-escuro.png"), aspecto: 7.91 },
  },
  {
    nome: "Nautilus",
    claro: { src: m("nautilus-claro.png"), aspecto: 6.897 },
    escuro: { src: m("nautilus-escuro.png"), aspecto: 6.78 },
    otico: 0.93,
  },
  {
    nome: "Technogym",
    claro: { src: m("technogym.svg"), aspecto: 3.571 },
    escuro: { src: m("technogym.svg"), aspecto: 3.571 },
    otico: 1.12,
    semSilhueta: true,
  },
  {
    nome: "Total Health",
    claro: { src: m("total-health-claro.png"), aspecto: 4.686, gerado: true },
    escuro: { src: m("total-health-escuro.png"), aspecto: 4.686 },
    otico: 1.22,
  },
];

/** «Hammer Strength», «hammer  strength», «HÁMMER-STRENGTH» → «hammerstrength». */
export function chaveMarca(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const POR_CHAVE = new Map(LOGOS_MARCAS.map((l) => [chaveMarca(l.nome), l]));

/** Linha da tabela `marcas_logos` (0096) — o cadastro feito pelo Care. */
export type LinhaLogoBanco = {
  chave: string;
  nome: string;
  claro_url: string;
  claro_aspecto: number | string;
  claro_gerado: boolean;
  escuro_url: string;
  escuro_aspecto: number | string;
  escuro_gerado: boolean;
  otico: number | string;
  sem_silhueta: boolean;
  fonte: string | null;
};

export function logoDaLinha(r: LinhaLogoBanco): LogoMarca {
  return {
    nome: r.nome,
    claro: { src: r.claro_url, aspecto: Number(r.claro_aspecto), gerado: r.claro_gerado },
    escuro: { src: r.escuro_url, aspecto: Number(r.escuro_aspecto), gerado: r.escuro_gerado },
    otico: Number(r.otico),
    semSilhueta: r.sem_silhueta,
  };
}

/* O que veio do banco vale por cima do registro em código (que fica de reserva
   para a primeira pintura e para quando a leitura falhar). */
let DO_BANCO = new Map<string, LogoMarca>();
let versao = 0;
const ouvintes = new Set<() => void>();

export function definirLogosDoBanco(linhas: LinhaLogoBanco[]) {
  DO_BANCO = new Map(linhas.map((r) => [r.chave, logoDaLinha(r)]));
  versao += 1;
  ouvintes.forEach((f) => f());
}
export function versaoLogos() {
  return versao;
}
export function assinarLogos(f: () => void) {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

/** Logo da marca, pelo nome como está no catálogo (ou digitado num equipamento próprio). */
export function logoDaMarca(nome: string | null | undefined): LogoMarca | null {
  if (!nome) return null;
  const k = chaveMarca(nome);
  return DO_BANCO.get(k) ?? POR_CHAVE.get(k) ?? null;
}

/** Todos os logos conhecidos (banco por cima do registro), por nome. */
export function todosOsLogos(): LogoMarca[] {
  const m = new Map(POR_CHAVE);
  for (const [k, v] of DO_BANCO) m.set(k, v);
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Tamanho padronizado: todo logo ocupa a MESMA ÁREA visual dentro de um espaço
 * fixo — o largo fica mais baixo, o compacto mais alto — e respeita os tetos.
 * Pedido do Gustavo (23/11): «padronizar o tamanho e corrigir as proporções».
 */
export function tamanhoLogo(
  aspecto: number,
  otico: number | undefined,
  espaco: { area: number; larguraMax: number; alturaMax: number },
): { largura: number; altura: number } {
  let altura = Math.sqrt(espaco.area / aspecto) * (otico ?? 1);
  let largura = altura * aspecto;
  if (largura > espaco.larguraMax) {
    largura = espaco.larguraMax;
    altura = largura / aspecto;
  }
  if (altura > espaco.alturaMax) {
    altura = espaco.alturaMax;
    largura = altura * aspecto;
  }
  return { largura: Math.round(largura * 10) / 10, altura: Math.round(altura * 10) / 10 };
}

/** Espaços padrão (px CSS). O título do grupo usa sempre o mesmo, para o texto alinhar. */
export const ESPACO_TITULO = { area: 1500, larguraMax: 104, alturaMax: 24, caixa: [120, 28] as const };
export const ESPACO_CHIP = { area: 900, larguraMax: 84, alturaMax: 18 };

/** Como as marcas saem na exportação (PDF e PNG). A tela usa sempre o original. */
export type ModoLogo = "original" | "marinho" | "texto";

export const MODOS_LOGO: { valor: ModoLogo; rotulo: string; texto: string }[] = [
  { valor: "original", rotulo: "Logo original", texto: "Cada marca com as cores dela." },
  { valor: "marinho", rotulo: "Tudo em marinho", texto: "Mesmo desenho, na cor M4." },
  { valor: "texto", rotulo: "Só texto", texto: "Sem logo, como era antes." },
];
