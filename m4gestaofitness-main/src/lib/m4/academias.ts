/**
 * «Nossas academias» da home (12/11/2026) — as unidades que a M4 opera, por MARCA.
 *
 * Fonte de cada dado (não inventar — feedback do Gustavo):
 * - endereços de RDP (341) e ARI (1.793): contratos de locação (Documento_Bruto)
 *   e Wellhub; Taipas: TotalPass/Fresha, CONFIRMADO pelo Gustavo em 11/11.
 * - Instagrams: os três passados pelo Gustavo em 11/11.
 * - fotos: as três que ele mandou em 11/11 (Aricanduva é render do projeto; a
 *   etiqueta «imagem do projeto» saiu a pedido dele em 12/11).
 * - horário: Google Maps, conferido em 12/11/2026 (perfil de cada unidade):
 *   RDP e ARI «Atendimento 24 horas» todos os dias; Taipas seg–sex 06–22,
 *   sáb 09–15; domingo 09–15 (Fresha, que espelha o Google, 12/11 — o Google
 *   só mostrava o feriado de 15/11, também 09–15). O Gustavo disse que Taipas é
 *   24 h «em alguns dias» e vai confirmar; até lá, «igual ao Google» (pedido dele).
 * - cores da Gaviões: Manual de Identidade Visual de 12/11/2026 (vermelho #FF0000,
 *   preto, branco). Até 12/11 era o v1.0 (#B51F14, #F7F4F0). O Finance continua #B51F14.
 * - logo e símbolo: recoloridos de referencias/AcademiaGavioes/logo-gavioes-preto.png
 *   (o oficial, 25k px) — símbolo e «24 horas» #FF0000, texto #FFFFFF (manual de 12/11).
 * Os `id` são os de public.units — o «Trabalhe aqui» leva a unidade marcada.
 * Outra bandeira = outro item em MARCAS, com as cores dela.
 */
export type Unidade = {
  id: string;
  /**
   * O endereço da unidade no M4 (`m4_unidades.slug`). Liga este cartão à ficha da unidade (Configurações ›
   * Unidades): o que a ficha tem (hoje as redes sociais, 0307) vale por cima do que está escrito aqui.
   */
  slug: string;
  nome: string;
  foto: string;
  fotoNota?: string;
  rua: string;
  bairro: string;
  cep: string;
  /** o @ fixo, usado só se a ficha da unidade não responder — a fonte é a ficha (0307) */
  instagram: string;
  /** nome EXATO do perfil da unidade no Google Maps — o destino das rotas */
  perfilMaps: string;
  /** só quando o perfil da unidade diz atendimento 24 horas todos os dias */
  vinteQuatroHoras: boolean;
  horario: string;
  /**
   * Street View da fachada no «Como chegar» (23/11/2026): o ponto da avenida em frente ao lote e o rumo
   * para o lote. Fonte: GeoSampa — lote_cidadao pelo endereço (o centro do lote) e segmento_logradouro
   * (o ponto mais perto na avenida). Sem fonte, fica sem: o botão «Ver a fachada» não aparece.
   */
  fachada?: {
    lat: number;
    lon: number;
    rumo: number;
    /** a foto do Google ainda é de antes de a M4 locar e reformar o ponto (o aviso vai em cima dela) */
    antesDaReforma?: boolean;
  };
  /** centro do lote (GeoSampa), para o Waze; sem ele o Waze busca pelo endereço */
  lote?: { lat: number; lon: number };
};

export type Marca = {
  id: string;
  nome: string;
  logo: string;
  simbolo: string;
  cor: string;
  resumo: string;
  unidades: Unidade[];
};

export const MARCAS: Marca[] = [
  {
    id: "gavioes",
    nome: "Academia Gaviões 24h",
    logo: "/academias/gavioes-logo-oficial-escuro.png",
    simbolo: "/academias/gaviao-simbolo-oficial.png",
    cor: "#FF0000",
    resumo: "3 unidades em São Paulo",
    unidades: [
      {
        id: "rdp",
        slug: "riodaspedras",
        nome: "Rio das Pedras",
        foto: "/academias/rio-das-pedras.webp",
        rua: "Av. Rio das Pedras, 341",
        bairro: "Parque Maria Luiza · São Paulo/SP",
        cep: "03453-000",
        instagram: "gavioes24h_riodaspedras",
        perfilMaps: "Academia Gaviões 24h - Rio das Pedras",
        vinteQuatroHoras: true,
        horario: "Aberta 24 horas, todos os dias",
        // GeoSampa: SQL 116.278.0069, Av. Rio das Pedras 341, 1.607 m²
        lote: { lat: -23.5604831, lon: -46.5187284 },
        // a foto do Google ainda é a de antes da reforma (Gustavo, 23/11: «era essa a fachada e o Google
        // ainda não atualizou»)
        fachada: { lat: -23.5607909, lon: -46.5190718, rumo: 46, antesDaReforma: true },
      },
      {
        id: "ari",
        slug: "aricanduva",
        nome: "Aricanduva",
        foto: "/academias/aricanduva.webp",
        rua: "Av. Rio das Pedras, 1.793",
        bairro: "Aricanduva · São Paulo/SP",
        cep: "03453-100",
        instagram: "academiagavioes24haricanduva",
        perfilMaps: "Academia Gaviões 24h - Aricanduva",
        vinteQuatroHoras: true,
        horario: "Aberta 24 horas, todos os dias",
        // GeoSampa: SQL 148.043.0081, Av. Rio das Pedras 1793, 1.150 m²
        lote: { lat: -23.5691745, lon: -46.5082296 },
        fachada: { lat: -23.5693905, lon: -46.5084717, rumo: 46 },
      },
      {
        id: "tai",
        slug: "taipas",
        nome: "Taipas",
        foto: "/academias/taipas.jpg",
        rua: "Av. Dep. Cantídio Sampaio, 5001",
        bairro: "Jardim Brasília · São Paulo/SP",
        cep: "02858-040",
        instagram: "academiagavioestaipas24h",
        perfilMaps: "Academia Gaviões - Taipas",
        // o 5001 não está no cadastro do GeoSampa (a numeração da avenida ali não casa com a dos lotes);
        // a fachada é o ponto do Street View que o Gustavo abriu no perfil da unidade (23/11, captura de
        // nov/2025, «4976 Av. Dep. Cantídio Sampaio», olhando a 266°). Sem o lote, o Waze busca o endereço
        fachada: { lat: -23.443694, lon: -46.7053768, rumo: 266 },
        vinteQuatroHoras: false,
        horario: "Seg. a sex. 6h às 22h · sáb. e dom. 9h às 15h",
      },
    ],
  },
];

/**
 * «Como chegar» = ROTAS de onde a pessoa está até a unidade (é o que o botão
 * costuma fazer). Antes (11/11) era uma BUSCA: RDP e ARI ficam na mesma
 * avenida e a busca devolvia a lista das duas (Gustavo, 12/11). O destino é o
 * nome exato do perfil no Google + endereço, que o Maps resolve no lugar certo.
 */
export const linkMapa = (_marca: Marca, u: Unidade) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    // «1.793» com ponto não casa com o perfil (testado 12/11): número sem milhar
    `${u.perfilMaps}, ${u.rua.replace(/(\d)\.(\d{3})/g, "$1$2")}, São Paulo - SP, ${u.cep}`,
  )}&travelmode=driving`;

/** o que o Google acha no mapa: o nome do perfil + o endereço (o mesmo destino das rotas) */
const destino = (u: Unidade) =>
  `${u.perfilMaps}, ${u.rua.replace(/(\d)\.(\d{3})/g, "$1$2")}, São Paulo - SP, ${u.cep}`;

/** Mapa do Google embutido (Maps Embed API, gratuita): o pino no perfil da unidade. */
export const urlMapaEmbutido = (u: Unidade, chave: string) =>
  `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({
    key: chave,
    q: destino(u),
    zoom: "16",
    language: "pt-BR",
    region: "BR",
  })}`;

/** Street View embutido, da avenida olhando para a fachada (só ao vivo; nunca imagem salva). */
export const urlFachada = (u: Unidade, chave: string) =>
  u.fachada
    ? `https://www.google.com/maps/embed/v1/streetview?${new URLSearchParams({
        key: chave,
        location: `${u.fachada.lat},${u.fachada.lon}`,
        heading: String(u.fachada.rumo),
        pitch: "8",
        fov: "80",
        language: "pt-BR",
      })}`
    : null;

/** Waze: navegar até o lote (ou buscar o endereço, quando não há o ponto). */
export const linkWaze = (u: Unidade) =>
  u.lote
    ? `https://waze.com/ul?ll=${u.lote.lat},${u.lote.lon}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(destino(u))}&navigate=yes`;

/** A chave do navegador do Google (só Map Tiles + Maps Embed, presa aos domínios da M4). Lida aqui e não
 *  de lib/projetos/entornoGoogle.ts, que puxaria o three.js para a home. Sem ela, «Como chegar» volta a
 *  ser o link das rotas. */
export const chaveMapas = (): string | null =>
  (import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined)?.trim() || null;
