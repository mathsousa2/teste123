// Cena 3D do Mercês com subsolo (three.js, sem React): a casca da cena de Santana
// (src/components/projetos/santana/cena.ts) com o programa de src/lib/projetos/mercesSubsolo.ts —
// a academia de 1.087 m² no térreo, 10 m de pé-direito, mezanino de 450 m² no fundo, o estacionamento no subsolo
// e o relevo do GeoSampa (o lote cai ~5 m da rua para o fundo).
// Os materiais do prédio são o desenho da obra (fachada preta, vidro, zinco); o que é interface
// — rótulos e linhas de cota — é da ÁREA M4: acento verde do registro (MAIL_M4.accent).
import * as THREE from "three";
import { criarNavegacao, type ModoNavegacao } from "@/lib/projetos/navegacao3d";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import {
  alinhar,
  avaliar,
  caixa,
  contorno as contornoMaquina,
  distribuir,
  fileira,
  folgas,
  modeloDe,
  encaixarNoPiso,
  medirModelo,
  novoId,
  obstaculos,
  temProblema,
  zonaDeUso,
  type Alinhamento,
  type Item,
  type Piso,
  type Pt as PtLayout,
} from "@/lib/projetos/layoutMaquinas";
import { MAIL_M4 } from "@/lib/modules/registry";
import { COR_AMARELA, RUA } from "@/lib/projetos/rua";
import type { Elemento, Pt } from "@/lib/projetos/vilaprudente";
import {
  AREA_TERRENO,
  COTA_ZERO,
  ESPESSURA_PAREDE,
  LOTE,
  Z_COBERTURA,
  Z_MEZANINO,
  Z_PLATIBANDA,
  fundoEm,
  metros,
  montar,
  terreno as T,
  type Chave,
  type EscadaMezanino,
  type VersaoEstacionamento,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/mercesSubsolo";
import { GEO_MERCES } from "@/lib/projetos/georreferencia";
import { montarEntorno, type ControleEntorno } from "@/lib/projetos/entornoCena";

export type Cena = {
  aplicar: (v: Visibilidade) => void;
  vista: (v: Vista) => void;
  destruir: () => void;
  /** a cena inteira, para exportar (GLB, USDZ, OBJ, STL) — quem exporta filtra as camadas visíveis */
  objeto: () => THREE.Scene;
  /** a vista atual renderizada em `largura × altura` px, sem os painéis da tela (PNG em data URL) */
  foto: (largura: number, altura: number) => string;
  /** M4 Layout: as máquinas no térreo e no mezanino, e o modo de edição */
  layout: {
    definir: (itens: Item[], selecionados?: string[]) => void;
    editar: (ligado: boolean) => void;
    selecionar: (ids: string[]) => void;
    acao: (a: AcaoLayout) => void;
    ajustes: (a: Partial<AjustesLayout>) => void;
    desfazer: () => void;
    refazer: () => void;
    copiar: () => number;
    colar: () => void;
    /** coloca um modelo novo: o contorno segue o cursor; clique fixa, Shift+clique fixa e segue colocando */
    posicionar: (k: string, piso: Piso) => void;
    /** criativo, barra de itens: segura um modelo (cada clique no piso coloca um) ou solta (null) */
    segurar: (k: string | null) => void;
    cancelar: () => void;
    mover: (dx: number, dy: number) => void;
    selecionarTudo: () => void;
    /** o pavimento em edição: o outro sai do clique (no térreo, o mezanino some e ficam os pilares e a borda da laje) */
    pavimento: (v: PavimentoLayout) => void;
    /** criativo: prende o mouse de novo (o menu do botão direito solta ao abrir) */
    prender: () => void;
  };
  /** vista de cima sem perspectiva perceptível (FOV estreito de longe), para posicionar com precisão */
  plantaPrecisa: (ligado: boolean) => void;
  /** jeito de mexer a câmera (órbita no ponto, mapa, voo com WASD) */
  navegacao: (m: ModoNavegacao) => void;
  /** «Entorno real (Google)»: o 3D fotográfico do Google em volta, no lugar da rua e dos vizinhos
   *  desenhados; fica fora do «Baixar» e da foto (entornoCena.ts) */
  entorno: ControleEntorno;
};

/** o pavimento em edição; «ambos» edita os dois, com a laje barrando o clique no de baixo */
export type PavimentoLayout = Piso | "ambos";

export type AjustesLayout = {
  /** passo de 25 cm (desligado: 5 cm) */
  grade: boolean;
  /** encaixa centro e bordas nas das outras máquinas, com guia */
  ima: boolean;
  /** como no Care: soltou em lugar inválido, a máquina volta */
  travar: boolean;
  /** mostra a zona de uso e conta ela na colisão */
  folga: boolean;
};

export type AcaoLayout =
  | { tipo: "girar"; graus: number }
  | { tipo: "piso"; piso: Piso }
  | { tipo: "remover" }
  | { tipo: "duplicar" }
  | { tipo: "adicionar"; k: string; piso: Piso }
  | { tipo: "substituir"; k: string }
  | { tipo: "alinhar"; como: Alinhamento }
  | { tipo: "distribuir"; eixo: "x" | "y" }
  | { tipo: "fileira"; vao: number; giro: number };

export type OpcoesCena = {
  /** a cada mudança do layout (fim do arrasto, giro, troca de piso…) e de seleção */
  aoMudarLayout?: (itens: Item[], selecionados: string[]) => void;
  /** ao vivo durante o arrasto: os vãos livres em volta da máquina pega (null ao soltar) */
  aoArrastar?: (f: { esquerda: number; direita: number; frente: number; fundo: number } | null) => void;
  /** botão direito numa máquina (no modo de edição); `preso`: o mouse estava preso (criativo) e foi solto */
  aoMenu?: (m: { id: string; x: number; y: number; preso: boolean }) => void;
  /** se dá para desfazer/refazer */
  aoHistorico?: (h: { desfazer: boolean; refazer: boolean }) => void;
  /** recado curto (máquina voltou, colou N máquinas…) */
  aoAviso?: (t: string) => void;
  /** a cena trocou o pavimento em edição sozinha (colocar no outro, mover para o outro) */
  aoPavimento?: (v: PavimentoLayout) => void;
  /** criativo com o mouse preso: a mira está ativa (editando) e o que está sob ela */
  aoMira?: (m: { ativa: boolean; id: string | null; k: string | null; dist: number }) => void;
  /** criativo com o mouse preso, rolagem sem nada na mão da mira: troca o item da barra (±1) */
  aoRoda?: (passo: number) => void;
  /** a mão esvaziou por dentro da cena (Esc, cancelar) */
  aoSegurar?: (k: string | null) => void;
};

/** Lê um token do :root (--brand-off etc.) para usar dentro do canvas. */
function token(nome: string, reserva: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  return v || reserva;
}

/** Normal para dentro de a→b num contorno anti-horário (x para a direita, y para o fundo). */
function normalDentro(a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    L = Math.hypot(dx, dy);
  return [-dy / L, dx / L];
}

export function criarCena(
  host: HTMLElement,
  versao: VersaoEstacionamento = "atual",
  escada: EscadaMezanino = "u",
  opcoes: OpcoesCena = {},
): Cena {
  // a planta da versão escolhida no seletor «Estacionamento» (atual ou ampliado)
  const {
    AFLORAMENTO,
    AMPLIADO,
    A_FRENTE,
    CALCADA_FACHADA,
    TOTEM,
    PORTAL,
    AREA_ACADEMIA,
    AREA_MEZANINO,
    AREA_SUBSOLO,
    ESCADA_MEZ,
    Y_BORDA_FUNDO,
    ELEVADOR,
    ESCADA,
    FILEIRAS,
    FLUXO,
    FRENTE,
    FUNDOS,
    LAJE_TERREO,
    PROF_MEZANINO,
    PILARES_MEZ,
    SALAS_MEZ,
    CORREDOR_MEZ,
    PASSAGEM_MEZ,
    AREA_CARDIO,
    MEZANINO,
    PASSAGEM_X,
    PORTA,
    PROJECAO,
    RAMPA,
    RECEPCAO,
    RECUO_FRONTAL,
    SUBSOLO,
    TERREO,
    Y_DENTE,
    TEM_DENTE,
    RECUO_SUBSOLO,
    FUNDO_ABERTO,
    Y_BRACO,
    MEZ_RETANGULO,
    LAJE_RAMPA,
    Y_SUBSOLO,
    Y_VAGAS_RUA,
    Z_SUBSOLO,
    contarVagas,
  } = montar(versao, escada);
  const T_ = {
    acento: MAIL_M4.accent,
    off: token("--brand-off", "#f7f4f0"),
    iron0: token("--iron-0", "#0c0d10"),
    fonte: token("--font-cena-projetos", "sans-serif"),
  };
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PROJ: Pt[] = PROJECAO;
  const XD = RAMPA.x0; // onde começa o dente da rampa

  const largura = () => Math.max(1, host.clientWidth);
  const altura = () => Math.max(1, host.clientHeight);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(largura(), altura());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.touchAction = "none";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  {
    const c = document.createElement("canvas");
    c.width = 2;
    c.height = 256;
    const g = c.getContext("2d")!,
      gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#4d7ea8");
    gr.addColorStop(0.55, "#9dbdd6");
    gr.addColorStop(1, "#dfe6ea");
    g.fillStyle = gr;
    g.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    scene.background = t;
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x8a8478, 0.8));
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
  sun.position.set(-45, 62, 40);
  sun.target.position.set(15, 0, -26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 70, bottom: -60, near: 1, far: 230 });
  sun.shadow.bias = -5e-4;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const G = {
    sub: new THREE.Group(),
    terreo: new THREE.Group(),
    casca: new THREE.Group(),
    mez: new THREE.Group(),
    cob: new THREE.Group(),
    carros: new THREE.Group(),
    rua: new THREE.Group(),
    grama: new THREE.Group(),
    vizinhos: new THREE.Group(),
    maquinas: new THREE.Group(),
  };
  Object.values(G).forEach((g) => scene.add(g));
  // o nome do grupo diz ao IFC o pavimento/camada de cada peça (exportarIfc.ts)
  for (const [k, g] of Object.entries(G)) g.name = k;
  const M = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const mats = {
    preto: M(0x22262a, { roughness: 0.72 }),
    branco: M(0xe9e9e5),
    laje: M(0xdedbd4),
    vidro: new THREE.MeshPhysicalMaterial({
      color: 0x5d7f96,
      roughness: 0.06,
      metalness: 0.35,
      transmission: 0.35,
      transparent: true,
      opacity: 0.82,
    }),
    guarda: new THREE.MeshPhysicalMaterial({
      color: 0xb9d0dc,
      roughness: 0.05,
      transparent: true,
      opacity: 0.35,
    }),
    caixilho: M(0x14171a, { metalness: 0.3, roughness: 0.5 }),
    pilar: M(0xcfccc6),
    faixa: M(0xe4c948),
    zebra: M(0xf4f4f0, { roughness: 0.8 }),
    corredor: M(0x6a6f75, { roughness: 0.95, side: THREE.DoubleSide }),
    piso: M(0x8d9196, { roughness: 0.95 }),
    pisoAcademia: M(0x3a3f45, { roughness: 0.9 }),
    calcada: M(0xc6c2ba, { side: THREE.DoubleSide }),
    rua: M(0x3d4146, { roughness: 0.97, side: THREE.DoubleSide }),
    concreto: M(0xa9a59d, { roughness: 0.92, side: THREE.DoubleSide }),
    travada: M(0xd9822b, { roughness: 0.9 }),
    viz: M(0xe6e1d7),
    vizJan: M(0x5d7385, { roughness: 0.35 }),
  };
  // e o nome do material diz o que a peça é (parede, laje, pilar, vidro…)
  for (const [k, m] of Object.entries(mats)) m.name = k;

  function box(
    grp: THREE.Object3D,
    mat: THREE.Material,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z0: number,
    z1: number,
    sombra = true,
  ) {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return null;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), mat);
    m.position.set((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
    m.castShadow = sombra;
    m.receiveShadow = true;
    grp.add(m);
    return m;
  }
  function prism(grp: THREE.Object3D, mat: THREE.Material | THREE.Material[], pts: Pt[], z0: number, z1: number, furos: Pt[][] = []) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
    for (const f of furos) s.holes.push(new THREE.Path(f.map(([x, y]) => new THREE.Vector2(x, -y))));
    const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.y = z1;
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
    return m;
  }
  /** Faixa de largura `esp` ao longo de a→b, para dentro do contorno, de z0 a z1. */
  function faixa(grp: THREE.Object3D, mat: THREE.Material, a: Pt, b: Pt, esp: number, z0: number, z1: number, fora = 0) {
    const [nx, ny] = normalDentro(a, b);
    const q = (p: Pt, d: number): Pt => [p[0] + nx * d, p[1] + ny * d];
    return prism(grp, mat, [q(a, -fora), q(b, -fora), q(b, esp - fora), q(a, esp - fora)], z0, z1);
  }
  /**
   * Guarda-corpo de escada ao longo de um lance (no plano x = const): vidro em paralelogramo com as
   * bordas verticais, de 10 cm a 1,05 acima da linha dos degraus, e o corrimão por cima. Antes era
   * uma caixa de 1 m inclinada junto com o lance — as bordas ficavam deitadas e o vidro parecia torto
   * (Gustavo, 18/10, prints).
   */
  function guardaLance(grp: THREE.Object3D, vidro: THREE.Material, corrimao: THREE.Material, x: number, ya: number, za: number, yb: number, zb: number) {
    const pos = [x, za + 0.1, -ya, x, zb + 0.1, -yb, x, zb + 1.05, -yb, x, za + 1.05, -ya];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, vidro));
    const L = Math.hypot(yb - ya, zb - za);
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, L), corrimao);
    c.position.set(x, (za + zb) / 2 + 1.08, -(ya + yb) / 2);
    c.rotation.x = Math.atan2(zb - za, yb - ya);
    grp.add(c);
  }
  /** Superfície que acompanha `z(x, y)` numa malha de `passo` m. */
  function relevo(
    grp: THREE.Object3D,
    mat: THREE.Material,
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    passo: number,
    z: (x: number, y: number) => number,
    uvEsc = 0.25,
  ) {
    const nx = Math.ceil((x1 - x0) / passo - 1e-9),
      ny = Math.ceil((y1 - y0) / passo - 1e-9);
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const x = Math.min(x0 + i * passo, x1),
          y = Math.min(y0 + j * passo, y1);
        pos.push(x, z(x, y), -y);
        uv.push(x * uvEsc, y * uvEsc);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1,
          d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    grp.add(m);
  }
  /** Parede sem espessura ao longo da polilinha, de `zb(x, y)` a `zt(x, y)` (muro, meio-fio). */
  function cortina(
    grp: THREE.Object3D,
    mat: THREE.Material,
    pts: Pt[],
    zb: (x: number, y: number) => number,
    zt: (x: number, y: number) => number,
    passo = 0.5,
  ) {
    const amostras: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / passo));
      for (let k = i === 0 ? 0 : 1; k <= n; k++) amostras.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    const pos: number[] = [],
      idx: number[] = [];
    for (const [x, y] of amostras) {
      const a = zb(x, y),
        b = zt(x, y);
      pos.push(x, Math.min(a, b), -y, x, Math.max(a, b), -y);
    }
    for (let i = 0; i < amostras.length - 1; i++) {
      const a = 2 * i;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
  }

  // ---------- entorno: o relevo em volta, a rua e os vizinhos
  const matGrama = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#5f7d45";
    g.fillRect(0, 0, 128, 128);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = ["#54713c", "#6a8a4d", "#4b6636", "#738f52"][Math.floor(r() * 4)];
      g.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 2, 2);
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: tx, roughness: 1, side: THREE.DoubleSide });
  })();
  // o chão natural em volta (T é um plano: a malha pode ser larga); dentro do lote, só o fundo
  const chao = (x: number, y: number) => T(x, y) - 0.03;
  relevo(G.grama, matGrama, [-90, 0], [0, 120], 3, chao);
  relevo(G.grama, matGrama, [30, 130], [0, 120], 3, chao);
  relevo(G.grama, matGrama, [0, 30], [FUNDOS, 120], 3, chao);
  relevo(G.grama, matGrama, [-90, 130], [-120, RUA.fim], 3, chao);
  // a Rua N. Sra. das Mercês no padrão de rua dos projetos (src/lib/projetos/rua.ts), no relevo
  const [PISTA1, PISTA0] = RUA.pista;
  relevo(G.rua, mats.rua, [-90, 130], [PISTA1, PISTA0], 2, (x, y) => T(x, y) - 0.15);
  relevo(G.rua, mats.calcada, [-90, 130], RUA.calcadaOposta, 2, (x, y) => T(x, y));
  relevo(G.rua, mats.calcada, [-90, 130], RUA.calcadaLote, 2, (x, y) => T(x, y));
  const meioFio = (pts: Pt[]) => cortina(G.rua, mats.calcada, pts, (x, y) => T(x, y) - 0.15, (x, y) => T(x, y), 2);
  meioFio([[-90, PISTA1], [130, PISTA1]]);
  meioFio([[-90, PISTA0], [130, PISTA0]]);
  {
    const amarelo = M(COR_AMARELA, { roughness: 0.8, side: THREE.DoubleSide });
    for (const fy of RUA.amarelas) relevo(G.rua, amarelo, [-90, 130], fy, 2, (a, b) => T(a, b) - 0.13);
    for (const yf of RUA.tracejados)
      for (let x = -88; x < 130; x += 6)
        relevo(G.rua, mats.branco, [x, x + 3], [yf - 0.06, yf + 0.06], 3, (a, b) => T(a, b) - 0.13);
  }

  // vizinhos assentados no relevo. Os dos lados e do fundo vêm do cadastro de edificações do
  // GeoSampa (2014): casas e galpões encostados nas divisas — é o que permite a academia ir de
  // divisa a divisa (art. 66, II); as alturas são as do cadastro
  function viz(x0: number, y0: number, x1: number, y1: number, h: number) {
    const zs = [T(x0, y0), T(x1, y0), T(x0, y1), T(x1, y1)];
    const zb = Math.min(...zs) - 0.5,
      zt = Math.max(...zs) + h;
    box(G.vizinhos, mats.viz, x0, y0, x1, y1, zb, zt);
    for (let z = Math.max(...zs) + 1.2; z < zt - 1; z += 3)
      for (let x = x0 + 1.2; x < x1 - 1.4; x += 3.2)
        box(G.vizinhos, mats.vizJan, x, y0 - 0.06, x + 1.6, y0 + 0.02, z, z + 1.4, false);
  }
  viz(-8, 0.5, -0.02, 17, 5.3);
  viz(-16, 17, -0.02, 52, 3.4);
  viz(30.02, 0.5, 42, 16, 4.9);
  viz(30.02, 16, 40, 36, 3.6);
  viz(30.02, 36, 46, 46, 4.8);
  viz(4, fundoEm(4) + 0.02, 34, 60, 3.2);
  // do outro lado da rua (o chão sobe ~2 m): fora do caminho da vista três quartos, que olha
  // da esquerda por cima da rua
  viz(-72, -44, -48, RUA.fim - 0.5, 7.2);
  viz(20, -42, 40, RUA.fim - 0.5, 7.8);
  viz(44, -46, 64, RUA.fim - 0.5, 5.6);

  // ---------- o lote: o recuo da frente no nível do térreo, a rampa e os muros do subsolo
  const base = new THREE.Group();
  base.name = "lote"; // no IFC: frente, rampa e muros do subsolo, cada peça no seu pavimento pela cota
  scene.add(base);
  // no ampliado o subsolo passa por baixo da frente: o pátio e as vagas da rua ficam na laje dele e
  // somem junto com o térreo (para ver o subsolo de cima)
  const frente = AMPLIADO ? G.terreo : base;
  // com o recuo de 5 m no subsolo (20/10), a faixa até a contenção é chão: fica no lote; só o que
  // está em cima da laje do subsolo some com o térreo
  const Y_CONTENCAO = Y_SUBSOLO - 0.4;
  const boxFrente = (mat: THREE.Material, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) => {
    if (!RECUO_SUBSOLO) return void box(frente, mat, x0, y0, x1, y1, z0, z1, false);
    if (y0 < Y_CONTENCAO) box(base, mat, x0, y0, x1, Math.min(y1, Y_CONTENCAO), z0, z1, false);
    if (y1 > Y_CONTENCAO) box(frente, mat, x0, Math.max(y0, Y_CONTENCAO), x1, y1, z0, z1, false);
  };
  // a frente, no nível do térreo: piso inteiro (pátio, vagas, calçada da fachada e a faixa até a
  // porta) e o acesso de 5,00 m; sem balizadores no alinhamento (tirados a pedido do Gustavo, 15/10)
  boxFrente(mats.piso, 0, 0, XD, FRENTE, -0.3, 0.0);
  boxFrente(mats.calcada, 0, FRENTE - CALCADA_FACHADA, XD, FRENTE, -0.3, 0.012);
  boxFrente(mats.calcada, PORTA.x, 0, PORTA.x + PORTA.w, FRENTE - CALCADA_FACHADA, -0.3, 0.012);
  // o acesso em nível só até onde a rampa começa: no Ampliado ela começa em y 5 e o piso até a
  // fachada a cobria (Gustavo, 18/10: «bugou esse na versão ampliado»)
  box(base, mats.corredor, XD, 0, 30, Math.min(FRENTE, RAMPA.y0), -0.3, 0.01, false);

  // a rampa: da linha da fachada (±0,00) até y 21 (−3,20), 20%
  const rampaZ = (y: number) => (Math.min(Math.max(y, RAMPA.y0), RAMPA.y1) - RAMPA.y0) * (Z_SUBSOLO / (RAMPA.y1 - RAMPA.y0));
  relevo(base, mats.corredor, [RAMPA.x0, RAMPA.x1], [RAMPA.y0, RAMPA.y1], 0.5, (_x, y) => rampaZ(y) + 0.01);
  // mureta da rampa a céu aberto (antes da fachada, no ampliado) e a parede dela até o térreo; ao
  // lado da academia (fachada → dente) a parede preta já fecha acima de ±0,00 — a mureta ali ficava no
  // mesmo plano dela e a base da parede piscava (Gustavo, 16/10)
  cortina(base, mats.concreto, [[XD, RAMPA.y0], [XD, RAMPA.y1]], (_x, y) => rampaZ(y), (_x, y) =>
    y < FRENTE ? 1.1 : y <= Y_DENTE ? 0 : y <= RAMPA.y1 ? -LAJE_RAMPA : -LAJE_TERREO,
  );
  // fundo do talude: a frente do lote, do chão natural da calçada até o térreo
  cortina(base, mats.concreto, [[0, 0], [30, 0]], (x, y) => T(x, y), () => 0, 1);
  // muros do subsolo por fora: do chão natural (ou do piso do subsolo, se o chão estiver acima) até
  // o térreo — nos fundos o chão cai abaixo do piso do subsolo e a parede aflora
  const zMuro = (x: number, y: number) => Math.min(T(x, y), Z_SUBSOLO - 0.2);
  // 1 cm para fora: no contorno ele ficava no mesmo plano da face de fora das paredes do subsolo e
  // piscava em listras (Gustavo, 16/10)
  const f = 0.01;
  if (!FUNDO_ABERTO) cortina(base, mats.concreto, [[-f, 0], [-f, FUNDOS + f], [30 + f, FUNDOS + f], [30 + f, 0]], zMuro, () => 0);
  else {
    // fundo aberto (20/10): as laterais até os fundos do prédio e, no fundo, só a borda da laje do
    // subsolo, do chão natural até o piso
    cortina(base, mats.concreto, [[30 + f, 0], [30 + f, FUNDOS + f], [-f, FUNDOS + f], [-f, 0]], zMuro, (x, y) => (y > FUNDOS ? Z_SUBSOLO : 0));
  }
  // contorno do lote: no térreo até os fundos da academia, no chão natural atrás
  {
    const zc = (x: number, y: number) => (y <= FUNDOS + 1e-6 ? 0.04 : T(x, y) + 0.06);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < LOTE.length; i++) {
      const [ax, ay] = LOTE[i],
        [bx, by] = LOTE[(i + 1) % LOTE.length];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5);
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n,
          y = ay + ((by - ay) * k) / n;
        pts.push(new THREE.Vector3(x, zc(x, y), -y));
      }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2b3137 })));
  }

  // ---------- subsolo: piso, pilares, vagas, corredores e o elevador
  box(G.sub, mats.piso, 0, Y_SUBSOLO, 30, FUNDOS, Z_SUBSOLO - 0.2, Z_SUBSOLO);
  // paredes por dentro (a rampa entra pela frente, no dente)
  box(G.sub, mats.concreto, 0, Y_SUBSOLO, 0.2, FUNDOS, Z_SUBSOLO, -LAJE_TERREO);
  box(G.sub, mats.concreto, 29.8, Y_SUBSOLO, 30, FUNDOS, Z_SUBSOLO, -LAJE_TERREO);
  // a parede da frente: na fachada (a rampa entra pelo dente) ou no alinhamento (ampliado: a
  // contenção da calçada), de divisa a divisa
  // no ampliado ela é a contenção da rua (cortina de estacas): 40 cm, do fundo do subsolo até a
  // calçada, um pouco acima do piso para aparecer na vista de cima (Gustavo, 15/10: «o que segura
  // a rua? não tem muro de arrimo?»)
  if (AMPLIADO) {
    const cont = M(0x8f8a82, { roughness: 0.95 });
    // com o recuo (20/10) ela fica debaixo da frente: o topo para logo abaixo do piso dela
    box(G.sub, cont, 0, Y_SUBSOLO - 0.4, RAMPA.y0 > Y_SUBSOLO ? 30 : XD, Y_SUBSOLO, Z_SUBSOLO - 0.6, RECUO_SUBSOLO ? -0.02 : 0.15);
  } else box(G.sub, mats.concreto, 0, Y_SUBSOLO, XD, Y_SUBSOLO + 0.2, Z_SUBSOLO, 0);
  if (!FUNDO_ABERTO) box(G.sub, mats.concreto, 0, FUNDOS - 0.2, 30, FUNDOS, Z_SUBSOLO, -LAJE_TERREO);
  const EL = SUBSOLO;
  // os da beira da pista encostam na parede da rampa (x XD): 2 cm para dentro, senão piscam nela
  for (const p of EL.filter((e) => e.type === "pilar"))
    box(G.sub, mats.pilar, p.x, p.y, p.x < XD ? Math.min(p.x + p.w, XD - 0.02) : p.x + p.w, p.y + p.h, Z_SUBSOLO, -LAJE_TERREO);
  // ---------- núcleo e recepção do modelo v6 (Gustavo, 18/10): elevador à esquerda, escada em U
  // aberta à direita, os dois chegando na recepção antes das catracas
  const aco = M(0xb4b8bb, { metalness: 0.6, roughness: 0.35 });
  const grafite = M(0x2c3035, { roughness: 0.6 });
  const vermelho = M(0xb3261e, { roughness: 0.55 });
  /** Guarda-corpo de vidro de 1,10 com corrimão, ao longo de a→b (em x ou em y), a partir de z. */
  function guarda(grp: THREE.Object3D, a: Pt, b: Pt, z: number) {
    const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])],
      [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    const ex = x1 - x0 < 0.01 ? 0.01 : 0,
      ey = y1 - y0 < 0.01 ? 0.01 : 0;
    box(grp, mats.guarda, x0 - ex, y0 - ey, x1 + ex, y1 + ey, z + 0.1, z + 1.05, false);
    box(grp, aco, x0 - 2 * ex, y0 - 2 * ey, x1 + 2 * ex, y1 + 2 * ey, z + 1.06, z + 1.11, false);
  }
  // fundo aberto (20/10): sem parede, guarda-corpo de vidro na beira da laje (o chão atrás está mais baixo)
  if (FUNDO_ABERTO) guarda(G.sub, [0.2, FUNDOS - 0.05], [29.8, FUNDOS - 0.05], Z_SUBSOLO);
  // o elevador: poço grafite do subsolo até +3,08, porta de aço na frente nos dois pisos
  {
    const { x, y, w, caixa } = ELEVADOR;
    box(G.sub, grafite, x, y, x + w, y + caixa, Z_SUBSOLO, -LAJE_TERREO);
    box(G.terreo, grafite, x, y, x + w, y + caixa, 0.01, 3.08);
    const xm = x + w / 2;
    for (const [grp, z] of [
      [G.sub, Z_SUBSOLO],
      [G.terreo, 0.01],
    ] as const) {
      box(grp, aco, xm - 0.52, y - 0.03, xm + 0.52, y, z, z + 2.2, false);
      box(grp, aco, x, y - 0.04, x + w, y, z + 2.25, z + 2.5, false);
    }
  }
  // a escada em U: lance A (esquerda) sobe do subsolo para o fundo, patamar, lance B (direita) volta
  // e chega no térreo de frente para a fachada; degraus claros sobre longarinas, guarda de vidro
  {
    const S = ESCADA;
    const esp = -Z_SUBSOLO / S.espelhos,
      larg = 1.02;
    const xa = S.x + 0.15,
      xb = S.x + S.w - 0.15 - larg;
    const yPat = S.y + S.h - S.patamar;
    const degrau = M(0xbfbab2);
    const zPat = Z_SUBSOLO + S.lanceA * esp;
    // lance A: S.lanceA espelhos, o último no patamar
    for (let i = 0; i < S.lanceA - 1; i++) {
      const ya = yPat - (S.lanceA - 1 - i) * S.piso;
      box(G.sub, degrau, xa, ya, xa + larg, ya + S.piso, Z_SUBSOLO + (i + 1) * esp - 0.06, Z_SUBSOLO + (i + 1) * esp, false);
    }
    box(G.sub, degrau, S.x + 0.02, yPat, S.x + S.w - 0.02, S.y + S.h - 0.02, zPat - 0.15, zPat);
    // lance B: do patamar para a frente; o último espelho chega no piso do térreo
    const nB = S.espelhos - S.lanceA;
    for (let i = 0; i < nB - 1; i++) {
      const yb = yPat - (i + 1) * S.piso;
      box(G.sub, degrau, xb, yb, xb + larg, yb + S.piso, zPat + (i + 1) * esp - 0.06, zPat + (i + 1) * esp, false);
    }
    // longarinas inclinadas, nas bordas de cada lance
    const longarina = (x: number, ya: number, za: number, yb: number, zb: number) => {
      const L = Math.hypot(yb - ya, zb - za);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, L), grafite);
      m.position.set(x, (za + zb) / 2 - 0.15, -(ya + yb) / 2);
      m.rotation.x = Math.atan2(zb - za, yb - ya);
      m.castShadow = true;
      G.sub.add(m);
    };
    for (const x of [xa + 0.03, xa + larg - 0.03]) longarina(x, yPat - (S.lanceA - 1) * S.piso, Z_SUBSOLO, yPat, zPat);
    for (const x of [xb + 0.03, xb + larg - 0.03]) longarina(x, yPat, zPat, S.y, 0);
    // guarda-corpos: dos dois lados de cada lance, em volta do patamar e, no térreo, em volta do vão
    const inclinado = (x: number, ya: number, za: number, yb: number, zb: number) =>
      guardaLance(G.sub, mats.guarda, aco, x, ya, za, yb, zb);
    for (const x of [xa - 0.05, xa + larg + 0.05]) inclinado(x, yPat - (S.lanceA - 1) * S.piso, Z_SUBSOLO, yPat, zPat);
    for (const x of [xb - 0.05, xb + larg + 0.05]) inclinado(x, yPat, zPat, S.y + 0.1, 0);
    guarda(G.sub, [S.x, S.y + S.h - 0.02], [S.x + S.w, S.y + S.h - 0.02], zPat);
    const XE = S.x + 0.02,
      XR = S.x + S.w - 0.02;
    guarda(G.terreo, [XR, S.y], [XR, S.y + S.h], 0.01);
    guarda(G.terreo, [S.x, S.y + S.h - 0.02], [S.x + S.w, S.y + S.h - 0.02], 0.01);
    guarda(G.terreo, [XE, S.y], [XE, ELEVADOR.y - 0.02], 0.01);
    guarda(G.terreo, [XE, ELEVADOR.y + ELEVADOR.caixa], [XE, S.y + S.h], 0.01);
    // na frente, só sobre o lance A (o B chega ali)
    guarda(G.terreo, [S.x, S.y + 0.02], [xb - 0.05, S.y + 0.02], 0.01);
  }
  // a recepção: vidros de 1,10 nas pontas, balcão com armário de apoio e catracas (o sofá saiu, 18/10)
  {
    const R = RECEPCAO,
      F0 = FRENTE;
    guarda(G.terreo, [R.x0, F0 + 0.12], [R.x0, F0 + R.balcao.y], 0.01);
    guarda(G.terreo, [R.x1 - 0.02, F0 + 0.12], [R.x1 - 0.02, ESCADA.y], 0.01);
    const ultimaCatraca = R.catracas[R.catracas.length - 1] + 0.2;
    guarda(G.terreo, [ultimaCatraca, F0 + R.yFechamento], [ELEVADOR.x, F0 + R.yFechamento], 0.01);
    // balcão: frente grafite com frisos vermelhos, tampo, retorno vermelho até o armário de apoio
    const b = R.balcao,
      yb = F0 + b.y;
    box(G.terreo, grafite, b.x0, yb, b.x1, yb + 0.1, 0.01, 1.12);
    box(G.terreo, vermelho, b.x0, yb - 0.01, b.x1, yb + 0.11, 1.12, 1.21);
    box(G.terreo, vermelho, b.x0, yb - 0.01, b.x1, yb + 0.11, 0.09, 0.19);
    box(G.terreo, grafite, b.x0, yb + 0.1, b.x1, yb + b.prof, 0.82, 0.88);
    box(G.terreo, vermelho, b.x0, yb, b.x0 + 0.06, yb + b.prof, 0.01, 1.21);
    box(G.terreo, grafite, R.x0 + 0.02, yb, b.x0, yb + b.prof, 0.01, 0.85);
    const a = R.apoio,
      ya = F0 + a.y;
    box(G.terreo, vermelho, a.x1, yb, b.x1, ya + a.prof, 0.01, 1.21);
    box(G.terreo, grafite, a.x0, ya, a.x1, ya + a.prof, 0.01, 0.88);
    box(G.terreo, vermelho, b.x0, ya + 0.06, a.x0, ya + a.prof, 0.01, 1.21);
    // monitores e cadeiras dos atendentes
    for (const xc of [11.53, 12.95]) {
      box(G.terreo, mats.preto, xc - 0.23, yb + 0.44, xc + 0.23, yb + 0.48, 0.95, 1.25, false);
      box(G.terreo, mats.preto, xc - 0.23, yb + 0.72 + 0.2, xc + 0.23, yb + 0.72 + 0.62, 0.45, 0.54, false);
      box(G.terreo, mats.preto, xc - 0.22, yb + 0.72 + 0.62, xc + 0.22, yb + 0.72 + 0.68, 0.54, 1.04, false);
      box(G.terreo, aco, xc - 0.03, yb + 1.1, xc + 0.03, yb + 1.16, 0.06, 0.45, false);
    }
    // catracas: três corpos de aço com tampo, folhas de vidro nas duas passagens
    const yc = F0 + R.yCatracas;
    for (const xc of R.catracas) {
      box(G.terreo, aco, xc, yc, xc + 0.2, yc + R.profCatraca, 0.01, 1.02);
      box(G.terreo, grafite, xc - 0.01, yc - 0.01, xc + 0.21, yc + R.profCatraca + 0.01, 1.02, 1.08, false);
    }
    for (let i = 0; i < R.catracas.length - 1; i++)
      box(G.terreo, mats.guarda, R.catracas[i] + 0.2, yc + 0.59, R.catracas[i + 1], yc + 0.61, 0.13, 1.11, false);
  }

  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cores = [0xf2f2f2, 0xb9bdc1, 0x2b2e33, 0x8f969c, 0xb3261e, 0x1f4e8c, 0x5b6770];
  const matRoda = M(0x141414),
    matCabine = M(0x1d2831, { roughness: 0.12, metalness: 0.5 });
  const geoRoda = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12);
  function carro(grp: THREE.Group, cx: number, cy: number, z: number) {
    const g = new THREE.Group(),
      col = cores[Math.floor(rnd() * cores.length)];
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 4.3), M(col, { roughness: 0.35, metalness: 0.4 }));
    b.position.y = 0.62;
    b.castShadow = true;
    g.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.58, 2.2), matCabine);
    c.position.set(0, 1.25, -0.15);
    c.castShadow = true;
    g.add(c);
    for (const sx of [-0.8, 0.8])
      for (const sz of [-1.35, 1.35]) {
        const w = new THREE.Mesh(geoRoda, matRoda);
        w.rotation.z = Math.PI / 2;
        w.position.set(sx, 0.33, sz);
        g.add(w);
      }
    g.position.set(cx, z + 0.02, -cy);
    grp.add(g);
  }
  // vaga da academia: halter branco num disco escuro, como nos outros projetos
  const matLogo = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#1d2226";
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#f4f4f0";
    g.fillRect(78, 120, 100, 16);
    for (const sx of [-1, 1]) {
      g.fillRect(128 + sx * 50 - (sx > 0 ? 0 : 22), 84, 22, 88);
      g.fillRect(128 + sx * 72 - (sx > 0 ? 0 : 16), 100, 16, 56);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, roughness: 0.8 });
  })();
  /** Corredores, faixas de pedestre e vagas de uma planta, no grupo `grp` (já posto na altura dela). */
  function planta(grp: THREE.Group, els: Elemento[], zCarro: number) {
    for (const e of els)
      if (e.type === "corredor" || e.type === "acesso")
        box(grp, mats.corredor, e.x, e.y, e.x + e.w, e.y + e.h, 0.012, 0.02, false);
    for (const e of els.filter((e) => e.type === "pedestre" && e.kind !== "calcada"))
      for (let y = e.y + 0.25; y + 0.4 <= e.y + e.h - 0.2; y += 0.8)
        box(grp, mats.zebra, e.x + 0.2, y, e.x + e.w - 0.2, y + 0.4, 0.02, 0.03, false);
    for (const s of els.filter((e) => e.type === "vaga")) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), matLogo);
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.x + s.w / 2, 0.033, -(s.y + s.h / 2));
      m.receiveShadow = true;
      grp.add(m);
      box(grp, mats.faixa, s.x, s.y, s.x + 0.1, s.y + s.h, 0.02, 0.03, false);
      box(grp, mats.faixa, s.x + s.w - 0.1, s.y, s.x + s.w, s.y + s.h, 0.02, 0.03, false);
      // travada (atrás de outra vaga): piso laranja, como nos outros projetos
      if (s.kind === "presa") box(grp, mats.travada, s.x + 0.1, s.y + 0.05, s.x + s.w - 0.1, s.y + s.h - 0.05, 0.02, 0.025, false);
      if (rnd() < 0.68) carro(G.carros, s.x + s.w / 2, s.y + s.h / 2, zCarro);
    }
  }
  {
    const g = new THREE.Group();
    g.position.y = Z_SUBSOLO;
    G.sub.add(g);
    planta(g, EL, Z_SUBSOLO);
    // o hall do elevador e da escada, em piso claro
    for (const h of EL.filter((e) => e.kind === "hall")) box(g, mats.calcada, h.x, h.y, h.x + h.w, h.y + h.h, 0.012, 0.02, false);
  }
  {
    const g = new THREE.Group();
    base.add(g);
    // as vagas da rua e a faixa da porta (o patamar da rampa já é piso de concreto)
    planta(g, TERREO.filter((e) => e.type !== "acesso"), 0);
    if (AMPLIADO) {
      base.remove(g);
      frente.add(g);
    }
  }

  // ---------- fluxo: setas brancas no piso, uma por faixa (mão dupla em tudo; à direita de quem anda)
  const zRampa = (_x: number, y: number) =>
    y < RAMPA.y0 ? 0 : y > RAMPA.y1 ? Z_SUBSOLO : ((y - RAMPA.y0) * Z_SUBSOLO) / (RAMPA.y1 - RAMPA.y0);
  function seta(grp: THREE.Object3D, x: number, y: number, dx: number, dy: number, zf: (x: number, y: number) => number) {
    const L = Math.hypot(dx, dy),
      u: Pt = [dx / L, dy / L],
      v: Pt = [-u[1], u[0]];
    // haste de 1,60 × 0,24 e ponta de 0,80 × 0,80, centradas em (x, y)
    const local: Pt[] = [
      [-1.2, -0.12],
      [0.4, -0.12],
      [0.4, -0.4],
      [1.2, 0],
      [0.4, 0.4],
      [0.4, 0.12],
      [-1.2, 0.12],
    ];
    const pts: Pt[] = local.map(([a, b]) => [x + u[0] * a + v[0] * b, y + u[1] * a + v[1] * b]);
    const tris = THREE.ShapeUtils.triangulateShape(pts.map(([px, py]) => new THREE.Vector2(px, py)), []);
    const pos: number[] = [];
    for (const t of tris)
      for (const k of [t[0], t[2], t[1]]) {
        const [px, py] = pts[k];
        pos.push(px, zf(px, py) + 0.03, -py);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mats.zebra);
    m.material.side = THREE.DoubleSide;
    grp.add(m);
  }
  {
    const xEnt = (RAMPA.x0 + RAMPA.x1) / 2 + 1.25, // faixa da direita de quem entra
      xSai = (RAMPA.x0 + RAMPA.x1) / 2 - 1.25;
    // acesso e rampa (no térreo e descendo)
    // na simulação 5 m à frente o acesso em nível é curto: uma seta por faixa no meio dele
    for (const y of [...(A_FRENTE ? [Math.min(FRENTE, RAMPA.y0) / 2] : [2.5, FRENTE - 3]), RAMPA.y0 + 5, RAMPA.y0 + 11].filter((y) => y > 1)) {
      seta(base, xEnt, y, 0, 1, zRampa);
      seta(base, xSai, y, 0, -1, zRampa);
    }
    // pátio da frente: entra pela direita, anda para a esquerda; sai para a direita (sem pátio na
    // simulação 5 m à frente: as vagas entram direto da rua)
    if (Y_VAGAS_RUA > 2.5)
      for (const x of [6, 19]) {
        seta(frente, x, Y_VAGAS_RUA - 1.25, -1, 0, () => 0.005);
        seta(frente, x, 1.25, 1, 0, () => 0.005);
      }
    // subsolo: pista, corredores e a passagem da esquerda
    const zs = () => Z_SUBSOLO + 0.005;
    const vagasNaPista = EL.some((e) => e.type === "vaga" && e.x >= XD - 1e-6);
    for (const y of [RAMPA.y1 + 4, vagasNaPista ? FILEIRAS.c3 + 2.5 : FUNDOS - 6]) {
      seta(G.sub, xEnt, y, 0, 1, zs);
      seta(G.sub, xSai, y, 0, -1, zs);
    }
    for (const c of [FILEIRAS.c1, FILEIRAS.c2, FILEIRAS.c3])
      for (const x of [8, 18]) {
        seta(G.sub, x, c + 3.75, -1, 0, zs);
        seta(G.sub, x, c + 1.25, 1, 0, zs);
      }
    const yp = (FILEIRAS.f2 + FILEIRAS.c2) / 2;
    seta(G.sub, PASSAGEM_X / 4, yp, 0, -1, zs);
    seta(G.sub, (3 * PASSAGEM_X) / 4, yp, 0, 1, zs);
  }

  // ---------- térreo: a laje sobre o subsolo, com o piso da academia
  // lajes recolhidas 2 cm das faces de fora (divisas, fundo e frente do dente): no mesmo plano das
  // paredes e dos muros, a borda delas aparecia como faixa cinza piscando (Gustavo, 16/10)
  const recolhido = ([x, y]: Pt): Pt => {
    const d = 0.02;
    return [
      x <= 1e-6 ? d : x >= 30 - 1e-6 ? 30 - d : Math.abs(x - XD) < 1e-6 ? XD - d : x,
      y >= FUNDOS - 1e-6 ? FUNDOS - d : TEM_DENTE && Math.abs(y - Y_DENTE) < 1e-6 && x > 15 ? Y_DENTE + d : y,
    ];
  };
  // o vão da escada do subsolo atravessa a laje
  const vao: Pt[] = [
    [ESCADA.x, ESCADA.y],
    [ESCADA.x, ESCADA.y + ESCADA.h],
    [ESCADA.x + ESCADA.w, ESCADA.y + ESCADA.h],
    [ESCADA.x + ESCADA.w, ESCADA.y],
  ];
  if (LAJE_RAMPA < LAJE_TERREO && TEM_DENTE) {
    // laje fina (0,20) só sobre a rampa, do dente até o pé dela; o resto com 0,30
    const ate = RAMPA.y1;
    const resto: Pt[] = [
      [0, FRENTE],
      [XD, FRENTE],
      [XD, ate],
      [30, ate],
      [30, FUNDOS],
      [0, FUNDOS],
    ];
    prism(G.terreo, mats.laje, resto.map(recolhido), -LAJE_TERREO, -0.01, [vao]);
    prism(G.terreo, mats.laje, ([[XD, Y_DENTE], [30, Y_DENTE], [30, ate], [XD, ate]] as Pt[]).map(recolhido), -LAJE_RAMPA, -0.01);
  } else prism(G.terreo, mats.laje, PROJ.map(recolhido), -LAJE_TERREO, -0.01, [vao]);
  prism(G.terreo, mats.pisoAcademia, PROJ.map(recolhido), -0.01, 0.01, [vao]);

  // ---------- a academia: vidro na frente, paredes pretas nas divisas e no fundo
  const ESP = 0.2,
    PONTA = 0.4;
  function vidroAresta(grp: THREE.Object3D, a: Pt, b: Pt, z0: number, z1: number, passo = 1.6) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const em = (t: number): Pt => [a[0] + u[0] * t, a[1] + u[1] * t];
    faixa(grp, mats.vidro, a, b, 0.06, z0, z1);
    const n = Math.max(1, Math.round(L / passo));
    for (let i = 0; i <= n; i++) {
      const t = Math.min(L - 0.04, Math.max(0.04, (L * i) / n));
      faixa(grp, mats.caixilho, em(t - 0.04), em(t + 0.04), 0.1, z0, z1, 0.02);
    }
  }
  // fachada: vidro de 0,05 a 9,80, com travessas a cada ~2,5 m e 40 cm de estrutura nas pontas
  {
    const [a, b] = [PROJ[0], PROJ[1]];
    const L = b[0] - a[0];
    faixa(G.casca, mats.preto, a, [a[0] + PONTA, a[1]], ESP, 0, Z_COBERTURA + 0.5);
    faixa(G.casca, mats.preto, [b[0] - PONTA, b[1]], b, ESP, 0, Z_COBERTURA + 0.5);
    vidroAresta(G.casca, [a[0] + PONTA, a[1]], [b[0] - PONTA, b[1]], 0.05, Z_COBERTURA - 0.2);
    for (const z of [2.5, Z_MEZANINO, 7.5])
      faixa(G.casca, mats.caixilho, [a[0] + PONTA, a[1]], [a[0] + L - PONTA, a[1]], 0.1, z - 0.04, z + 0.04, 0.02);
    faixa(G.casca, mats.preto, a, b, ESP, Z_COBERTURA - 0.2, Z_COBERTURA + 0.5);
  }
  // o dente da rampa (lado e frente, viradas para a rampa): parede preta; divisas e fundo: cegas
  for (let i = 1; i < PROJ.length; i++)
    faixa(G.casca, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], ESP, 0, Z_COBERTURA + 0.5);

  // ---------- mezanino em L (525 m², Gustavo 18/10): laje de divisa a divisa no fundo e o braço sobre
  // o dente; guarda-corpo de vidro na borda da frente (aberto onde chega a escada) e na beira do braço
  prism(G.mez, [mats.laje, mats.preto], MEZANINO.map(recolhido), Z_MEZANINO - 0.3, Z_MEZANINO);
  {
    // 20 cm longe das divisas: lá a parede preta já fecha, e o vidro no plano dela piscava
    const bordas: [Pt, Pt][] = (
      [
        [[ESP, Y_BORDA_FUNDO], [ESCADA_MEZ.xTopo, Y_BORDA_FUNDO]],
      [[ESCADA_MEZ.xTopo + ESCADA_MEZ.larg, Y_BORDA_FUNDO], [MEZ_RETANGULO ? 30 - ESP : XD, Y_BORDA_FUNDO]],
        // a beira do braço, até 20 cm da parede do dente
        ...(MEZ_RETANGULO ? [] : ([[[XD, Y_BORDA_FUNDO], [XD, Y_BRACO + (TEM_DENTE ? ESP : 0)]]] as [Pt, Pt][])),
        // sem dente, a ponta do braço fica solta: guarda-corpo na frente da passagem
        ...(TEM_DENTE ? [] : ([[[XD, Y_BRACO], [PASSAGEM_MEZ.x + PASSAGEM_MEZ.w, Y_BRACO]]] as [Pt, Pt][])),
      ] as [Pt, Pt][]
    ).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.1);
    for (const [a, b] of bordas) {
      faixa(G.mez, mats.guarda, a, b, 0.03, Z_MEZANINO, Z_MEZANINO + 1.1, 0.03);
      faixa(G.mez, mats.caixilho, a, b, 0.06, Z_MEZANINO + 1.06, Z_MEZANINO + 1.12, 0.04);
    }
    // os pilares ficam à vista quando o M4 Layout edita só o térreo (o resto do mezanino some)
    for (const [x, y] of PILARES_MEZ) {
      const m = box(G.mez, mats.pilar, x - 0.15, y - 0.15, x + 0.15, y + 0.15, 0, Z_MEZANINO - 0.3);
      if (m) m.userData.pilar = true;
    }
  }
  // as salas do mezanino (Gustavo, 18/10): piso de cada uma, paredes de 3,00 por dentro dela (nas
  // divisas e no fundo, a parede preta já fecha) e a porta de 1,00 virada para o corredor
  {
    const z = Z_MEZANINO;
    const parede = M(0xeeeeea);
    const pisos: Record<string, number> = { fitness: 0xc9a46a, vest_f: 0xd9d6cf, vest_m: 0xd9d6cf, recovery: 0x9fb8b5 };
    box(G.mez, M(0x8d9196), CORREDOR_MEZ.x + 0.2, CORREDOR_MEZ.y, CORREDOR_MEZ.x + CORREDOR_MEZ.w - 0.2, CORREDOR_MEZ.y + CORREDOR_MEZ.h, z, z + 0.012, false);
    const P_ = PASSAGEM_MEZ;
    box(G.mez, M(0x8d9196), P_.x + 0.05, P_.y + ESP, P_.x + P_.w, P_.y + P_.h, z, z + 0.012, false);
    const porta = 1.0;
    // parede compartilhada por duas salas: desenhada uma vez, centrada na divisa, com a espessura da
    // mais grossa (antes cada sala punha a sua por dentro e a divisa ficava dobrada)
    const compartilha = (s: (typeof SALAS_MEZ)[number], ax: number, ay: number, bx: number, by: number) =>
      SALAS_MEZ.find(
        (o) =>
          o !== s &&
          (ax === bx
            ? (Math.abs(o.x - ax) < 1e-6 || Math.abs(o.x + o.w - ax) < 1e-6) && o.y < by - 1e-6 && o.y + o.h > ay + 1e-6
            : (Math.abs(o.y - ay) < 1e-6 || Math.abs(o.y + o.h - ay) < 1e-6) && o.x < bx - 1e-6 && o.x + o.w > ax + 1e-6),
      );
    for (const s of SALAS_MEZ) {
      const e = ESPESSURA_PAREDE[s.parede];
      const x0 = s.x,
        x1 = s.x + s.w,
        y0 = s.y,
        y1 = s.y + s.h;
      box(G.mez, M(pisos[s.k] ?? 0xd9d6cf), Math.max(x0, 0.2), y0 + 0.05, Math.min(x1, 29.8), Math.min(y1, FUNDOS - 0.2), z, z + 0.012, false);
      // a porta: no lado do corredor (de cima nas salas da frente, de baixo nas do fundo) ou, nas
      // salas do braço, no lado da passagem (o esquerdo)
      const naPassagem = s.porta === "passagem";
      const yCor = naPassagem ? NaN : y0 >= CORREDOR_MEZ.y ? y0 : y1;
      const lados: [number, number, number, number, boolean][] = [
        [x0, y0, x1, y0, yCor === y0],
        [x0, y1, x1, y1, yCor === y1],
        [x0, y0, x0, y1, naPassagem],
        [x1, y0, x1, y1, false],
      ];
      for (const [ax, ay, bx, by, temPorta] of lados) {
        if (ax === bx && (ax < 0.01 || ax > 29.99)) continue;
        if (ay === by && ay > FUNDOS - 0.01) continue;
        // na parede do dente (a preta) não precisa de outra
        if (ay === by && (TEM_DENTE && Math.abs(ay - Y_DENTE) < 0.01)) continue;
        const outra = compartilha(s, ax, ay, bx, by);
        if (outra) {
          if (SALAS_MEZ.indexOf(outra) < SALAS_MEZ.indexOf(s)) continue;
          const t = Math.max(e, ESPESSURA_PAREDE[outra.parede]);
          if (ay === by) box(G.mez, parede, Math.max(ax, 0.2), ay - t / 2, Math.min(bx, 29.8), ay + t / 2, z, z + 3);
          else box(G.mez, parede, ax - t / 2, (TEM_DENTE && Math.abs(ay - Y_DENTE) < 0.01) ? ay + ESP : ay, ax + t / 2, Math.min(by, FUNDOS - 0.2), z, z + 3);
          continue;
        }
        if (ay === by) {
          // parede horizontal, por dentro da sala; na borda da frente, 5 cm para dentro do guarda-corpo
          const ya = ay === y0 ? ay + (ay === Y_BORDA_FUNDO ? 0.05 : 0) : ay - e,
            xa = Math.max(ax, 0.2),
            xb = Math.min(bx, 29.8);
          const xm = (xa + xb) / 2;
          if (temPorta) {
            box(G.mez, parede, xa, ya, xm - porta / 2, ya + e, z, z + 3);
            box(G.mez, parede, xm + porta / 2, ya, xb, ya + e, z, z + 3);
          } else box(G.mez, parede, xa, ya, xb, ya + e, z, z + 3);
        } else {
          const xa = ax === x0 ? ax : ax - e;
          const ya = (TEM_DENTE && Math.abs(ay - Y_DENTE) < 0.01) ? ay + ESP : ay,
            yb = Math.min(by, FUNDOS - 0.2);
          if (temPorta) {
            const ym = (ya + yb) / 2;
            box(G.mez, parede, xa, ya, xa + e, ym - porta / 2, z, z + 3);
            box(G.mez, parede, xa, ym + porta / 2, xa + e, yb, z, z + 3);
          } else box(G.mez, parede, xa, ya, xa + e, yb, z, z + 3);
        }
      }
    }
    // o cardio ilustrativo (esteiras e bikes em caixas) saiu: as máquinas agora vêm do M4 Layout,
    // com os modelos reais (Gustavo, 18/10: «tire as máquinas do mezanino da versão antiga»)
  }

  // ---------- escada do térreo ao mezanino (Gustavo, 18/10): em U no meio da fachada ou reta na
  // parede esquerda; degraus de madeira soltos sobre vigas pretas, guarda-corpo de vidro
  {
    const E = ESCADA_MEZ;
    const madeira = M(0xb98a56, { roughness: 0.65 });
    const preto = M(0x1a1c1f, { metalness: 0.4, roughness: 0.5 });
    const n = E.espelhos / 2 - 1; // pisos por lance
    const zP = (n + 1) * E.espelho; // +2,50
    const yb = E.yBorda;
    // vigas inclinadas e guarda de vidro ao longo de y
    const viga = (x: number, ya: number, za: number, yb2: number, zb: number) => {
      const L = Math.hypot(yb2 - ya, zb - za);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, L), preto);
      m.position.set(x, (za + zb) / 2 - 0.2, -(ya + yb2) / 2);
      m.rotation.x = Math.atan2(zb - za, yb2 - ya);
      m.castShadow = true;
      G.terreo.add(m);
    };
    const gc = (x: number, ya: number, za: number, yb2: number, zb: number) =>
      guardaLance(G.terreo, mats.guarda, preto, x, ya, za, yb2, zb);
    if (E.tipo === "u") {
      const xA = E.x0,
        xB = E.xTopo,
        yP = E.y0 + E.patamar; // fundo do patamar = começo dos lances
      // lance A: sai debaixo da borda e sobe em direção à fachada
      for (let i = 0; i < n; i++) {
        const y = yb - (i + 1) * E.piso;
        box(G.terreo, madeira, xA, y - 0.02, xA + E.larg, y + E.piso, (i + 1) * E.espelho - 0.05, (i + 1) * E.espelho, false);
      }
      box(G.terreo, madeira, xA, E.y0, xB + E.larg, yP, zP - 0.12, zP);
      // lance B: do patamar de volta para a borda
      for (let i = 0; i < n; i++) {
        const y = yP + i * E.piso;
        box(G.terreo, madeira, xB, y, xB + E.larg, y + E.piso + 0.02, zP + (i + 1) * E.espelho - 0.05, zP + (i + 1) * E.espelho, false);
      }
      for (const x of [xA + 0.04, xA + E.larg - 0.04]) viga(x, yb, 0, yP, zP);
      for (const x of [xB + 0.04, xB + E.larg - 0.04]) viga(x, yP, zP, yb, Z_MEZANINO);
      for (const x of [xA + 0.3, xB + E.larg - 0.3]) box(G.terreo, preto, x - 0.1, E.y0 + 0.3, x + 0.1, E.y0 + 0.5, 0, zP - 0.12);
      gc(xA + 0.02, yb, 0, yP, zP);
      // no meio, um guarda-corpo por lance, cada um acompanhando o seu (antes era um painel só, de
      // +1,25 a +2,50, que não seguia nenhum dos dois e cruzava os degraus — Gustavo, 18/10, prints)
      gc(xA + E.larg - 0.02, yb, 0, yP, zP);
      gc(xB + 0.02, yP, zP, yb, Z_MEZANINO);
      gc(xB + E.larg - 0.02, yP, zP, yb, Z_MEZANINO);
      box(G.terreo, mats.guarda, xA, E.y0, xB + E.larg, E.y0 + 0.02, zP, zP + 1.1, false);
      for (const x of [xA, xB + E.larg - 0.02]) box(G.terreo, mats.guarda, x, E.y0, x + 0.02, yP, zP, zP + 1.1, false);
    } else {
      // reta, encostada na parede esquerda: sobe de frente para o fundo, patamar no meio
      const x0 = E.x0,
        x1 = E.x0 + E.larg,
        yA = E.y0 + E.lance, // fim do primeiro lance
        yB = yA + E.patamar; // começo do segundo
      for (let i = 0; i < n; i++) {
        const y = E.y0 + i * E.piso;
        box(G.terreo, madeira, x0, y, x1, y + E.piso + 0.02, (i + 1) * E.espelho - 0.05, (i + 1) * E.espelho, false);
      }
      box(G.terreo, madeira, x0, yA, x1, yB, zP - 0.12, zP);
      for (let i = 0; i < n; i++) {
        const y = yB + i * E.piso;
        box(G.terreo, madeira, x0, y, x1, y + E.piso + 0.02, zP + (i + 1) * E.espelho - 0.05, zP + (i + 1) * E.espelho, false);
      }
      for (const x of [x0 + 0.04, x1 - 0.04]) {
        viga(x, E.y0, 0, yA, zP);
        viga(x, yB, zP, yb, Z_MEZANINO);
      }
      box(G.terreo, preto, x1 - 0.3, yA + 0.5, x1 - 0.1, yA + 0.7, 0, zP - 0.12);
      // guarda de vidro só do lado do vão (o outro é a parede)
      gc(x1 - 0.02, E.y0, 0, yA, zP);
      box(G.terreo, mats.guarda, x1 - 0.02, yA, x1, yB, zP, zP + 1.1, false);
      gc(x1 - 0.02, yB, zP, yb, Z_MEZANINO);
    }
  }

  // ---------- cobertura: laje em +10,00, platibanda até +11,80, telhado de zinco escondido
  // a laje recuada 21 cm, por trás da parede e da platibanda (rente à fachada, a borda dela aparecia
  // como uma linha branca entre a faixa preta do vidro e a platibanda — Gustavo, 15/10)
  {
    const d = ESP + 0.01;
    const n = PROJ.length;
    const dentro: Pt[] = PROJ.map((v, i) => {
      const [ax, ay] = normalDentro(PROJ[(i - 1 + n) % n], v),
        [bx, by] = normalDentro(v, PROJ[(i + 1) % n]);
      // cantos em ângulo reto: soma das duas normais (cada uma já unitária)
      return [v[0] + d * (ax + bx), v[1] + d * (ay + by)] as Pt;
    });
    prism(G.cob, mats.laje, dentro, Z_COBERTURA + 0.5, Z_COBERTURA + 0.7);
  }
  for (let i = 0; i < PROJ.length; i++)
    faixa(G.cob, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], ESP, Z_COBERTURA + 0.5, Z_PLATIBANDA);
  // letreiro da academia na platibanda da frente (caixa preta, sem marca)
  box(G.cob, mats.preto, 4, FRENTE - 0.12, XD - 4, FRENTE, Z_COBERTURA + 0.7, Z_PLATIBANDA - 0.2, false);
  {
    const cv = document.createElement("canvas");
    cv.width = 16;
    cv.height = 64;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#cfd4d8";
    g.fillRect(0, 0, 16, 64);
    g.fillStyle = "#eef1f3";
    g.fillRect(0, 0, 16, 12);
    g.fillStyle = "#8f969c";
    g.fillRect(0, 12, 16, 5);
    const tx = new THREE.CanvasTexture(cv);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, metalness: 0.25 });
    // duas águas, cumeeira no meio da largura (x 15), caimento para as divisas
    const z0 = Z_COBERTURA + 0.75,
      z1 = Z_PLATIBANDA - 0.25;
    for (const [xa, xb] of [
      [0.2, 15],
      [29.8, 15],
    ]) {
      const y0 = Y_DENTE + 0.2,
        y1 = FUNDOS - 0.2;
      relevo(G.cob, mat, [Math.min(xa, xb), Math.max(xa, xb)], [y0, y1], 2, (x) => z0 + ((z1 - z0) * (Math.abs(x - xa) / Math.abs(xb - xa))));
    }
    relevo(G.cob, mat, [0.2, XD - 0.2], [FRENTE + 0.2, Y_DENTE + 0.2], 2, (x) =>
      x <= 15 ? z0 + ((z1 - z0) * (x - 0.2)) / 14.8 : z0 + ((z1 - z0) * (29.8 - x)) / 14.8,
    );
  }

  // ---------- totem, portal e placa do subsolo (simulação 5 m à frente; pendência de 18/10: «totem
  // ao lado esquerdo / portal de entrada / sinalização do subsolo inspirado em Vila Prudente»). O
  // desenho é o da Vila Prudente (src/components/projetos/vilaprudente/cena.ts): totem preto com a
  // academia em cima e portal B; aqui não há farmácia — embaixo do totem vai o estacionamento e, no
  // portal, a altura máxima da entrada do subsolo. Desenhados depois que a fonte carrega.
  const SINAL = new THREE.Group();
  base.add(SINAL);
  const ESCURO = "#15181b",
    CLARO = "#fbfbf8",
    AZUL = "#1f4e8c",
    TXT = "#1d2226";
  function textoCabe(g: CanvasRenderingContext2D, txt: string, x: number, y: number, peso: number, max: number, larguraMax: number, cor: string, alinhar: CanvasTextAlign = "left") {
    let fs = max;
    g.font = `${peso} ${fs}px ${T_.fonte}`;
    const w = g.measureText(txt).width;
    if (w > larguraMax) fs *= larguraMax / w;
    g.font = `${peso} ${fs}px ${T_.fonte}`;
    g.fillStyle = cor;
    g.textAlign = alinhar;
    g.textBaseline = "middle";
    g.fillText(txt, x, y);
  }
  function halter(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, cor: string) {
    g.fillStyle = cor;
    g.fillRect(cx - s, cy - s * 0.1, 2 * s, s * 0.2);
    for (const sx of [-1, 1]) {
      g.fillRect(cx + sx * s - (sx > 0 ? 0 : s * 0.3), cy - s * 0.6, s * 0.3, s * 1.2);
      g.fillRect(cx + sx * s * 1.3 - (sx > 0 ? 0 : s * 0.22), cy - s * 0.38, s * 0.22, s * 0.76);
    }
  }
  /** O «P» de estacionamento: quadrado azul de cantos redondos com a letra branca. */
  function placaP(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    g.fillStyle = AZUL;
    g.beginPath();
    g.roundRect(cx - s / 2, cy - s / 2, s, s, s * 0.14);
    g.fill();
    textoCabe(g, "P", cx, cy + s * 0.04, 800, s * 0.78, s * 0.8, "#ffffff", "center");
  }
  // seta de traço (haste fina e ponta aberta), como a do portal B; ângulo 0 para a direita, -π/2 para cima
  function setaTraco(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, ang: number, cor: string, espessura = 0.16) {
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.strokeStyle = cor;
    g.lineWidth = s * espessura;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(-s, 0);
    g.lineTo(s, 0);
    g.moveTo(s * 0.45, -s * 0.55);
    g.lineTo(s, 0);
    g.lineTo(s * 0.45, s * 0.55);
    g.stroke();
    g.restore();
  }
  function textura(W: number, H: number, desenhar: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    desenhar(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 });
  }
  /** Placa virada para a rua (normal −y), de x0 a x1 e de z0 a z1, na face y. */
  function painel(grp: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, y: number, desenhar: (g: CanvasRenderingContext2D, W: number, H: number) => void, deCostas = false) {
    const W = 1024,
      H = Math.round((W * (z1 - z0)) / (x1 - x0));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), textura(W, H, (g) => desenhar(g, W, H)));
    m.position.set((x0 + x1) / 2, (z0 + z1) / 2, -y);
    if (deCostas) m.rotation.y = Math.PI;
    grp.add(m);
  }
  function totem() {
    if (!TOTEM) return;
    const { x0, x1, y0, y1, alt } = TOTEM;
    const zf0 = 0.5,
      zf1 = alt - 0.1,
      larg = y1 - y0 - 0.1;
    box(SINAL, mats.preto, x0, y0, x1, y1, 0, alt);
    const W = 320,
      H = Math.round((W * (zf1 - zf0)) / larg);
    const mat = textura(W, H, (g) => {
      // academia, no topo: painel escuro, halter e nome em branco, faixa no acento
      const hA = Math.round(H * 0.27);
      g.fillStyle = ESCURO;
      g.fillRect(0, 0, W, hA);
      g.fillStyle = T_.acento;
      g.fillRect(0, hA - 10, W, 10);
      halter(g, W / 2, hA * 0.36, W * 0.25, "#f4f4f1");
      textoCabe(g, "ACADEMIA", W / 2, hA * 0.76, 800, 70, W * 0.86, "#f4f4f1", "center");
      // estacionamento: painel claro, o «P» no alto, o nome na vertical e «subsolo» no pé
      g.fillStyle = CLARO;
      g.fillRect(0, hA, W, H - hA);
      const p = W * 0.62,
        cyP = hA + W * 0.14 + p / 2;
      placaP(g, W / 2, cyP, p);
      const yPe = H - W * 0.3;
      textoCabe(g, "SUBSOLO", W / 2, yPe, 700, W * 0.2, W * 0.84, "#4a5157", "center");
      const yt0 = cyP + p / 2 + W * 0.12,
        yt1 = yPe - W * 0.2;
      g.save();
      g.translate(W / 2, (yt0 + yt1) / 2);
      g.rotate(-Math.PI / 2);
      textoCabe(g, "ESTACIONAMENTO", 0, 4, 800, W * 0.5, (yt1 - yt0) * 0.95, TXT, "center");
      g.restore();
    });
    // as duas faces (para a esquerda e para a direita), lidas nos dois sentidos da rua
    for (const [x, r] of [
      [x1 + 0.01, Math.PI / 2],
      [x0 - 0.01, -Math.PI / 2],
    ] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, zf1 - zf0), mat);
      m.position.set(x, (zf0 + zf1) / 2, -(y0 + y1) / 2);
      m.rotation.y = r;
      SINAL.add(m);
    }
  }
  function portal() {
    if (!PORTAL) return;
    const { x0, x1, y0: Y0, y1: Y1, alt } = PORTAL,
      yf = Y0 - 0.01;
    // bandeira: poste só do lado da divisa, braço sobre a pista, duas placas (o portal B)
    box(SINAL, mats.preto, x1 - 0.4, Y0, x1, Y1, 0, alt);
    box(SINAL, mats.preto, x0 + 0.4, Y0 + 0.05, x1, Y1 - 0.05, alt - 0.3, alt - 0.1);
    for (const x of [x0 + 0.8, x1 - 0.8]) box(SINAL, mats.preto, x, Y0 + 0.1, x + 0.05, Y0 + 0.14, 3.4, alt - 0.3);
    // ↑ halter ACADEMIA / estacionamento: o portal fica em cima do acesso, então é só seguir em
    // frente (Gustavo, 18/10: a «→» da Vila Prudente, onde a entrada era ao lado, estava errada aqui)
    painel(SINAL, x0 + 0.6, x1 - 0.5, 4.15, 4.95, yf, (g, W, H) => {
      g.fillStyle = ESCURO;
      g.fillRect(0, 0, W, H);
      g.fillStyle = T_.acento;
      g.fillRect(0, H * 0.92, W, H * 0.08);
      const s = W * 0.055,
        cy = (H * 0.92) / 2;
      setaTraco(g, W * 0.15, cy, s, -Math.PI / 2, "#f4f4f1");
      halter(g, W * 0.32, cy, H * 0.24, "#f4f4f1");
      textoCabe(g, "ACADEMIA", W * 0.44, cy - H * 0.14, 800, H * 0.34, W * 0.46, "#f4f4f1");
      textoCabe(g, "estacionamento", W * 0.44, cy + H * 0.2, 600, H * 0.19, W * 0.46, "#c9ccd0");
    });
    // altura máxima da entrada do subsolo (os 2,50 livres debaixo do dente)
    painel(SINAL, x0 + 0.6, x1 - 0.5, 3.4, 4.05, yf, (g, W, H) => {
      g.fillStyle = "#e4c948";
      g.fillRect(0, 0, W, H);
      g.fillStyle = TXT;
      for (let x = -H; x < W + H; x += H * 0.5) {
        g.beginPath();
        g.moveTo(x, H);
        g.lineTo(x + H * 0.25, H);
        g.lineTo(x + H * 0.55, 0);
        g.lineTo(x + H * 0.3, 0);
        g.fill();
      }
      g.fillStyle = CLARO;
      g.fillRect(W * 0.06, H * 0.14, W * 0.88, H * 0.72);
      // a seta dupla vertical do gabarito de altura
      const xs = W * 0.17,
        s = H * 0.24;
      setaTraco(g, xs, H * 0.5 - s * 0.55, s * 0.55, -Math.PI / 2, TXT, 0.3);
      setaTraco(g, xs, H * 0.5 + s * 0.55, s * 0.55, Math.PI / 2, TXT, 0.3);
      textoCabe(g, "ALTURA MÁX. 2,50 m", W * 0.27, H * 0.5, 800, H * 0.34, W * 0.62, TXT);
    });
  }
  /** Placa suspensa no hall do subsolo, virada para o corredor de onde se chega nele. */
  function placaHall() {
    if (!A_FRENTE) return;
    // a placa fica na beira do hall, de frente para quem vem do corredor: por trás (a passagem ao
    // lado da escada) ou pela frente do elevador
    const atras = SUBSOLO.some((e) => e.kind === "hall" && e.y > ESCADA.y + 0.01),
      xm = atras ? ESCADA.x + ESCADA.w + 0.4 : ELEVADOR.x + ELEVADOR.w / 2 + 0.6,
      y = atras ? ESCADA.y + ESCADA.h + 0.3 : ESCADA.y - 0.3,
      z1 = -LAJE_TERREO - 0.25,
      z0 = z1 - 0.45;
    for (const x of [xm - 1.1, xm + 1.05]) box(G.sub, aco, x, y - 0.02, x + 0.05, y + 0.02, z1, -LAJE_TERREO);
    painel(G.sub, xm - 1.3, xm + 1.3, z0, z1, y, (gc, W, H) => {
      gc.fillStyle = ESCURO;
      gc.fillRect(0, 0, W, H);
      gc.fillStyle = T_.acento;
      gc.fillRect(0, H * 0.9, W, H * 0.1);
      setaTraco(gc, W * 0.08, H * 0.45, H * 0.26, -Math.PI / 2, "#f4f4f1");
      textoCabe(gc, "elevador · escada · ACADEMIA", W * 0.16, H * 0.45, 700, H * 0.42, W * 0.8, "#f4f4f1");
    }, atras);
  }

  // ---------- M4 Layout (18/10): as máquinas da Life Fitness / Hammer Strength, no térreo e no
  // mezanino, com as ferramentas do editor de mapa do M4 Care (src/routes/care.equipamentos.tsx):
  // seleção (clique, Shift+clique, laço com Shift+arrastar no vazio), arrasto em grupo com grade e
  // ímã (guias tracejadas), trocar de lugar soltando uma em cima da outra, travar (inválido volta),
  // carimbo para colar, menu do botão direito, desfazer/refazer, folga de uso e obstáculos.
  // Cada GLB é baixado uma vez e clonado; o modelo é centrado na caixa dele e pousado no piso.
  const PLANTA = montar(versao, escada);
  const LAYOUT = (() => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    // alguns modelos da Life Fitness trazem textura KTX2/Basis (a Insignia Leg Extension, 18/10):
    // sem o transcodificador o GLB inteiro falha e a máquina não aparece
    const ktx2 = new KTX2Loader().setTranscoderPath("/projetos/maquinas/basis/").detectSupport(renderer);
    loader.setKTX2Loader(ktx2);
    const carregados = new Map<string, Promise<THREE.Object3D>>();
    const carregar = (url: string) => {
      let p = carregados.get(url);
      if (!p) {
        p = loader.loadAsync(url).then((g) => {
          const raiz = g.scene;
          raiz.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          // caixa PRECISA (vértice a vértice): a solta, nos GLB comprimidos, desce até 1,17 m abaixo
          // dos pés e a máquina flutuava (62 de 126 modelos, medido em 19/10) — e inflava a pegada
          const cx = new THREE.Box3().setFromObject(raiz, true);
          const centro = cx.getCenter(new THREE.Vector3());
          const pivo = new THREE.Group();
          raiz.position.set(-centro.x, -cx.min.y, -centro.z);
          pivo.add(raiz);
          pivo.userData.tamanho = cx.getSize(new THREE.Vector3());
          return pivo;
        });
        carregados.set(url, p);
      }
      return p;
    };
    // modelo sem 3D (catálogo do Care com medida, ou equipamento próprio): caixa na medida do
    // cadastro, cinza claro com as arestas marcadas, para ler como volume e não como máquina
    const matCaixa = new THREE.MeshStandardMaterial({ color: 0x9a9ca3, roughness: 0.85, transparent: true, opacity: 0.92 });
    const matAresta = new THREE.LineBasicMaterial({ color: 0x2b2d33 });
    const caixaDoModelo = (m: { largura: number; comprimento: number; altura: number }) => {
      const geo = new THREE.BoxGeometry(m.largura, m.altura, m.comprimento);
      const corpo = new THREE.Mesh(geo, matCaixa);
      corpo.castShadow = true;
      corpo.receiveShadow = true;
      corpo.position.y = m.altura / 2;
      const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(geo), matAresta);
      arestas.position.y = m.altura / 2;
      const pivo = new THREE.Group();
      pivo.add(corpo, arestas);
      return pivo;
    };
    const zPiso = (p: Piso) => (p === "mezanino" ? Z_MEZANINO : 0) + 0.012;
    const COR = { ok: 0x4cc38a, erro: 0xf26d4f, sel: 0xf7f4f0, uso: 0x4cc38a, usoErro: 0xf26d4f, guia: 0xf5a623, obst: 0xffc24a };
    const ajustes: AjustesLayout = { grade: false, ima: true, travar: false, folga: false };
    let itens: Item[] = [];
    let sel = new Set<string>();
    let editando = false;
    const passado: string[] = [],
      futuro: string[] = [];
    let prancheta: Item[] = [];
    let carimbo: { itens: Item[]; piso: Piso; colocar?: boolean } | null = null;
    // colocar uma máquina nova: o ponto do cursor encaixa no lugar válido mais perto do piso (no
    // mezanino, o clique fora da laje deixava a máquina no ar — Gustavo, 19/10)
    const pontoDoCarimbo = (c: NonNullable<typeof carimbo>, p: PtLayout): PtLayout | null => {
      if (!c.colocar) return p;
      const e = encaixarNoPiso({ ...c.itens[0], x: p[0], y: p[1], piso: c.piso }, PLANTA, itens);
      return e ? [e.x, e.y] : null;
    };
    type Visual = { obj: THREE.Object3D | null; linha: THREE.LineLoop; uso: THREE.Mesh; k: string };
    const visuais = new Map<string, Visual>();
    const extras = new THREE.Group(); // guias, laço, obstáculos e carimbo
    G.maquinas.add(extras);
    // o pavimento em edição (Gustavo, 19/10: o clique no mezanino pegava a máquina de baixo). Só o
    // térreo: o mezanino some, ficam os pilares e o fantasma da laje — vulto claro na altura dela e a
    // borda tracejada no chão, para ver onde o pé-direito cai para 5,00
    let vista: PavimentoLayout = "terreo";
    const fantasma = new THREE.Group();
    fantasma.visible = false;
    G.maquinas.add(fantasma);
    {
      const vulto = prism(
        fantasma,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false }),
        MEZANINO.map(recolhido),
        Z_MEZANINO - 0.3,
        Z_MEZANINO,
      );
      vulto.castShadow = false;
      vulto.receiveShadow = false;
    }
    const mostra = (it: Item) => !(editando && vista === "terreo" && it.piso === "mezanino");
    const mexe = (it: Item) => vista === "ambos" || it.piso === vista;

    const lista = () => itens.map((i) => ({ ...i }));
    const avisar = () => opcoes.aoMudarLayout?.(lista(), [...sel]);
    const historico = () => opcoes.aoHistorico?.({ desfazer: passado.length > 0, refazer: futuro.length > 0 });
    const guardarEstado = () => {
      passado.push(JSON.stringify(itens));
      if (passado.length > 200) passado.shift();
      futuro.length = 0;
      historico();
    };
    const mudar = (fn: () => void) => {
      guardarEstado();
      fn();
      sincronizar();
      avisar();
    };

    // um material por cor e traço, reaproveitado: criar um novo a cada movimento do arrasto fazia o
    // three.js remontar o programa do shader a cada quadro (1,4 s de CPU em 2,4 s de arrasto, medido em
    // 24/10) e os velhos nunca eram descartados
    const matLinhas = new Map<string, THREE.LineBasicMaterial>();
    const matLinha = (cor: number, tracejada: boolean) => {
      const k = `${cor}|${tracejada}`;
      let m = matLinhas.get(k);
      if (!m) {
        m = tracejada
          ? new THREE.LineDashedMaterial({ color: cor, dashSize: 0.25, gapSize: 0.18, depthTest: false })
          : new THREE.LineBasicMaterial({ color: cor, depthTest: false });
        matLinhas.set(k, m);
      }
      return m;
    };
    const matGuia = new THREE.LineDashedMaterial({ color: COR.guia, dashSize: 0.3, gapSize: 0.2, depthTest: false });
    const linhaEm = (pts: PtLayout[], z: number, cor: number, tracejada = false) => {
      const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, z, -y)));
      const m = matLinha(cor, tracejada);
      const l = new THREE.LineLoop(g, m);
      if (tracejada) l.computeLineDistances();
      l.renderOrder = 6;
      return l;
    };
    const limparExtras = (tipo: string) => {
      for (const c of [...extras.children])
        if (c.userData.tipo === tipo) {
          extras.remove(c);
          (c as THREE.Line).geometry?.dispose();
        }
    };

    function posicionar(it: Item) {
      const v = visuais.get(it.id);
      if (!v) return;
      const z = zPiso(it.piso);
      if (v.obj) {
        v.obj.rotation.y = (it.giro * Math.PI) / 180;
        v.obj.position.set(it.x, z, -it.y);
        v.obj.visible = mostra(it);
      }
      v.linha.geometry.dispose();
      v.linha.geometry = new THREE.BufferGeometry().setFromPoints(
        contornoMaquina(it).map(([x, y]) => new THREE.Vector3(x, z + 0.01, -y)),
      );
      // máquina do catálogo do Care antes de ele carregar: ainda sem medida, sem zona — Shape([]) quebra
      // a cena inteira (Gustavo, 19/10: «o modelo 3D não abriu»); ela é redesenhada quando o catálogo chega
      const zu = zonaDeUso(it);
      v.uso.geometry.dispose();
      v.uso.geometry = zu.length
        ? new THREE.ShapeGeometry(new THREE.Shape(zu.map(([x, y]) => new THREE.Vector2(x, y))))
        : new THREE.BufferGeometry();
      v.uso.rotation.x = Math.PI / 2;
      v.uso.position.y = z + 0.006;
    }
    function colorir() {
      const av = avaliar(itens, PLANTA, ajustes.folga);
      for (const it of itens) {
        const v = visuais.get(it.id);
        if (!v) continue;
        const ruim = temProblema(av.get(it.id));
        (v.linha.material as THREE.LineBasicMaterial).color.setHex(
          sel.has(it.id) ? COR.sel : it.id === mirada ? COR.guia : ruim ? COR.erro : COR.ok,
        );
        v.linha.visible = editando && mexe(it);
        (v.uso.material as THREE.MeshBasicMaterial).color.setHex(ruim ? COR.usoErro : COR.uso);
        v.uso.visible = editando && ajustes.folga && mexe(it);
      }
      // obstáculos: só no modo de edição, do pavimento em edição. Não dependem das máquinas: só
      // refaz quando muda o modo ou o pavimento (refazia a cada movimento do arrasto)
      const chaveObst = `${editando}|${vista}`;
      if (chaveObst !== obstDesenhados) {
        obstDesenhados = chaveObst;
        desenharObstaculos();
      }
      ANEL.atualizar();
    }
    let obstDesenhados = "";
    function desenharObstaculos() {
      limparExtras("obst");
      if (editando)
        for (const p of (vista === "ambos" ? ["terreo", "mezanino"] : [vista]) as Piso[])
          for (const o of obstaculos(PLANTA, p)) {
            const l = linhaEm(o.poli, zPiso(p) + 0.008, COR.obst, true);
            l.userData.tipo = "obst";
            extras.add(l);
          }
      if (editando && vista === "terreo") {
        const l = linhaEm(MEZANINO.map(recolhido), zPiso("terreo") + 0.01, COR.sel, true);
        l.userData.tipo = "obst";
        extras.add(l);
      }
    }
    /** mostra/esconde o mezanino e as máquinas dele conforme o pavimento em edição */
    function aplicarVista() {
      const soTerreo = editando && vista === "terreo";
      for (const c of G.mez.children) c.visible = !soTerreo || !!c.userData.pilar;
      fantasma.visible = soTerreo;
      for (const it of itens) {
        const v = visuais.get(it.id);
        if (v?.obj) v.obj.visible = mostra(it);
      }
      colorir();
    }
    function trocarVista(v: PavimentoLayout, avisarTela = true) {
      if (v === vista) return;
      vista = v;
      if (v !== "ambos") {
        const fica = itens.filter((i) => sel.has(i.id) && i.piso === v).map((i) => i.id);
        if (fica.length !== sel.size) {
          sel = new Set(fica);
          avisar();
        }
      }
      aplicarVista();
      if (avisarTela) opcoes.aoPavimento?.(v);
    }
    function sincronizar() {
      const vivos = new Set(itens.map((i) => i.id));
      for (const [id, v] of visuais)
        if (!vivos.has(id)) {
          if (v.obj) G.maquinas.remove(v.obj);
          G.maquinas.remove(v.linha, v.uso);
          v.linha.geometry.dispose();
          v.uso.geometry.dispose();
          visuais.delete(id);
        }
      for (const id of [...sel]) if (!vivos.has(id)) sel.delete(id);
      for (const it of itens) {
        let v = visuais.get(it.id);
        if (!v || v.k !== it.k) {
          if (v?.obj) G.maquinas.remove(v.obj);
          const linha = v?.linha ?? new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COR.ok, depthTest: false }));
          linha.renderOrder = 5;
          const uso =
            v?.uso ??
            new THREE.Mesh(
              new THREE.BufferGeometry(),
              new THREE.MeshBasicMaterial({ color: COR.uso, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
            );
          if (!v) G.maquinas.add(linha, uso);
          v = { obj: null, linha, uso, k: it.k };
          visuais.set(it.id, v);
          const m = modeloDe(it.k);
          const id = it.id;
          if (m)
            void (m.arquivo ? carregar(m.arquivo) : Promise.resolve(caixaDoModelo(m)))
              .then((base) => {
                // modelo do catálogo do Care: o footprint passa a ser o do arquivo (ver medirModelo)
                const t = base.userData.tamanho as THREE.Vector3 | undefined;
                if (vivo && t && medirModelo(m.k, t.x, t.z, t.y)) {
                  for (const i2 of itens) posicionar(i2);
                  colorir();
                }
                const atual = visuais.get(id);
                if (!vivo || !atual || atual.obj || atual.k !== m.k) return;
                const c = base.clone(true);
                c.userData.ifcNome = m.nome; // o IFC leva o aparelho como caixa com este nome
                c.traverse((x) => (x.userData.itemId = id));
                atual.obj = c;
                G.maquinas.add(c);
                const it2 = itens.find((x) => x.id === id);
                if (it2) posicionar(it2);
              })
              .catch(() => undefined);
        }
        posicionar(it);
      }
      aplicarVista();
    }

    /* ---------- ponteiro ---------- */
    const ray = new THREE.Raycaster(),
      ponteiro = new THREE.Vector2(),
      plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      ponto = new THREE.Vector3();
    // criativo (24/10): com o mouse preso não há cursor — o ponteiro é a mira, no centro da tela, e
    // tudo do editor (clicar, arrastar, anel, colocar) passa a valer nela
    const travado = () => document.pointerLockElement === renderer.domElement;
    const mirar = (e: PointerEvent) => {
      if (travado()) ponteiro.set(0, 0);
      else {
        const r = renderer.domElement.getBoundingClientRect();
        ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      }
      ray.setFromCamera(ponteiro, cam);
    };
    const noPiso = (p: Piso): PtLayout | null => {
      plano.constant = -zPiso(p);
      return ray.ray.intersectPlane(plano, ponto) ? [ponto.x, -ponto.z] : null;
    };
    // vidro (guarda-corpo) não barra o clique; laje, parede e pilar barram
    const barra = (o: THREE.Object3D) => {
      const m = (o as THREE.Mesh).material;
      return !!m && !(Array.isArray(m) ? m[0] : m).transparent;
    };
    const mezVisivel = () => (G.mez.visible ? G.mez.children.filter((c) => c.visible) : []);
    /** a máquina sob o cursor — do pavimento em edição, e só se nada opaco do mezanino vier antes */
    const maquinaSob = (): string | null => {
      const alvos: THREE.Object3D[] = mezVisivel();
      for (const it of itens) {
        const v = visuais.get(it.id);
        if (v?.obj?.visible && mexe(it)) alvos.push(v.obj);
      }
      for (const h of ray.intersectObjects(alvos, true)) {
        const id = h.object.userData.itemId as string | undefined;
        if (id) return id;
        if (barra(h.object)) return null;
      }
      return null;
    };
    /** o pavimento do clique no vazio: o em edição, ou (nos dois) o mezanino se o raio bate nele */
    const pisoSob = (): Piso => {
      if (vista !== "ambos") return vista;
      const h = ray.intersectObjects(mezVisivel(), true).find((x) => barra(x.object));
      return h && h.point.y > Z_MEZANINO - 0.5 ? "mezanino" : "terreo";
    };
    const passo = () => (ajustes.grade ? 0.25 : 0.05);
    const arred = (v: number, p: number) => Math.round(v / p) * p;
    const pisoAtivo = (): Piso => (vista !== "ambos" ? vista : itens.find((i) => sel.has(i.id))?.piso ?? "terreo");

    let arrasto: { lider: string; inicio: PtLayout; orig: Map<string, { x: number; y: number }>; antes: string; moveu: boolean } | null = null;
    let laco: { piso: Piso; a: PtLayout; b: PtLayout; somar: boolean } | null = null;
    // criativo: a máquina sob a mira (acende em âmbar) e o modelo na mão (barra de itens)
    let mirada: string | null = null;
    let segurando: string | null = null;
    let miraAvisada = "";
    let ultimaCam = "";
    let rodaAcum = 0;
    let folgasEm = 0;
    let quadroMira = 0;

    /** Ímã (como o computeMagnetic do Care): centro e bordas da líder nos das outras, até 15 cm. */
    function ima(lider: Item, x: number, y: number) {
      const LIM = 0.15;
      const c = caixa(contornoMaquina({ ...lider, x, y }));
      const hw = (c.x1 - c.x0) / 2,
        hh = (c.y1 - c.y0) / 2;
      let bx = Infinity,
        by = Infinity,
        nx = x,
        ny = y,
        gx: number | null = null,
        gy: number | null = null;
      for (const o of itens) {
        if (sel.has(o.id) || o.piso !== lider.piso) continue;
        const oc = caixa(contornoMaquina(o));
        const ocx = (oc.x0 + oc.x1) / 2,
          ocy = (oc.y0 + oc.y1) / 2;
        for (const [d, alvo] of [
          [0, ocx],
          [-hw, oc.x0],
          [hw, oc.x1],
          [-hw, oc.x1],
          [hw, oc.x0],
        ] as [number, number][]) {
          const quer = alvo - d,
            dif = Math.abs(quer - x);
          if (dif < LIM && dif < bx) {
            bx = dif;
            nx = quer;
            gx = alvo;
          }
        }
        for (const [d, alvo] of [
          [0, ocy],
          [-hh, oc.y0],
          [hh, oc.y1],
          [-hh, oc.y1],
          [hh, oc.y0],
        ] as [number, number][]) {
          const quer = alvo - d,
            dif = Math.abs(quer - y);
          if (dif < LIM && dif < by) {
            by = dif;
            ny = quer;
            gy = alvo;
          }
        }
      }
      return { x: nx, y: ny, gx, gy };
    }
    function desenharGuias(piso: Piso, gx: number | null, gy: number | null) {
      limparExtras("guia");
      const z = zPiso(piso) + 0.015;
      const add = (a: PtLayout, b: PtLayout) => {
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0], z, -a[1]), new THREE.Vector3(b[0], z, -b[1])]);
        const l = new THREE.Line(g, matGuia);
        l.computeLineDistances();
        l.renderOrder = 7;
        l.userData.tipo = "guia";
        extras.add(l);
      };
      if (gx != null) add([gx, -5], [gx, 60]);
      if (gy != null) add([-5, gy], [35, gy]);
    }

    // ---------- anel de rotação (Gustavo, 20/10: «ao clicar numa máquina no chão poderia aparecer um
    // anel de rotação em volta da máquina e ao clicar no anel e segurar poderíamos girar»). Com UMA
    // máquina selecionada, um mostrador no piso (marcas de 5/15/90°); segurar o trilho ou a alça e
    // arrastar gira a máquina no lugar, de 15 em 15° (Shift: de 1 em 1°). Cores do /projetos.
    const ANEL = (() => {
      const VERDE = "#1f8a4c",
        VERDE_CLARO = "#4cc38a",
        OFF = "#f7f4f0",
        TRILHO = "rgba(20,27,23,",
        MONO = `600 30px "Azeret Mono Variable", ui-monospace, monospace`;
      // raio 1 = o trilho; o desenho vai até ±EXT para caber os rótulos
      const EXT = 1.32,
        PX = 1024;
      const tex = (cv: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      };
      const mostrador = (ativo: boolean) => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = PX;
        const c = cv.getContext("2d")!,
          k = PX / 2 / EXT;
        c.translate(PX / 2, PX / 2);
        const brilho = c.createRadialGradient(0, 0, 0.55 * k, 0, 0, 0.97 * k);
        brilho.addColorStop(0, "rgba(76,195,138,0)");
        brilho.addColorStop(1, `rgba(76,195,138,${ativo ? 0.16 : 0.08})`);
        c.fillStyle = brilho;
        c.beginPath();
        c.arc(0, 0, 0.97 * k, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(0, 0, 1.07 * k, 0, Math.PI * 2);
        c.arc(0, 0, 0.93 * k, 0, Math.PI * 2, true);
        c.fillStyle = TRILHO + (ativo ? "0.86)" : "0.7)");
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = VERDE_CLARO;
        c.beginPath();
        c.arc(0, 0, 1.07 * k, 0, Math.PI * 2);
        c.stroke();
        c.lineWidth = 1.5;
        c.strokeStyle = "rgba(247,244,240,0.35)";
        c.beginPath();
        c.arc(0, 0, 0.93 * k, 0, Math.PI * 2);
        c.stroke();
        // o grau D fica no ângulo D − 90° do desenho (0° = a frente da máquina sem giro, +Z do modelo)
        for (let d = 0; d < 360; d += 5) {
          const f = ((d - 90) * Math.PI) / 180,
            q = d % 90 === 0,
            m = d % 15 === 0;
          const r1 = q ? 0.945 : m ? 0.965 : 0.985,
            r2 = q ? 1.055 : m ? 1.035 : 1.015;
          c.strokeStyle = q || m ? VERDE_CLARO : "rgba(247,244,240,0.45)";
          c.lineWidth = q ? 4 : m ? 2.5 : 1.5;
          c.beginPath();
          c.moveTo(Math.cos(f) * r1 * k, -Math.sin(f) * r1 * k);
          c.lineTo(Math.cos(f) * r2 * k, -Math.sin(f) * r2 * k);
          c.stroke();
        }
        c.font = MONO;
        c.textAlign = "center";
        c.textBaseline = "middle";
        for (const d of [0, 90, 180, 270]) {
          const f = ((d - 90) * Math.PI) / 180,
            r = 1.19 * k;
          c.save();
          c.translate(Math.cos(f) * r, -Math.sin(f) * r);
          c.fillStyle = TRILHO + "0.85)";
          c.beginPath();
          c.roundRect(-38, -19, 76, 38, 19);
          c.fill();
          c.fillStyle = OFF;
          c.fillText(`${d}°`, 0, 1);
          c.restore();
        }
        return tex(cv);
      };
      const alcaTex = () => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        const c = cv.getContext("2d")!;
        c.shadowColor = "rgba(0,0,0,0.55)";
        c.shadowBlur = 18;
        c.shadowOffsetY = 6;
        c.fillStyle = VERDE;
        c.beginPath();
        c.arc(128, 122, 84, 0, Math.PI * 2);
        c.fill();
        c.shadowColor = "transparent";
        c.lineWidth = 7;
        c.strokeStyle = OFF;
        c.stroke();
        c.strokeStyle = OFF;
        c.fillStyle = OFF;
        c.lineWidth = 13;
        c.lineCap = "round";
        // duas setas curvas: o ícone de girar
        for (const [a0, a1] of [
          [-2.6, -0.7],
          [0.55, 2.4],
        ]) {
          c.beginPath();
          c.arc(128, 122, 44, a0, a1);
          c.stroke();
          const x = 128 + Math.cos(a1) * 44,
            y = 122 + Math.sin(a1) * 44,
            t = a1 + Math.PI / 2;
          c.beginPath();
          c.moveTo(x + Math.cos(t) * 20, y + Math.sin(t) * 20);
          c.lineTo(x + Math.cos(t + 2.4) * 20, y + Math.sin(t + 2.4) * 20);
          c.lineTo(x + Math.cos(t - 2.4) * 20, y + Math.sin(t - 2.4) * 20);
          c.fill();
        }
        return tex(cv);
      };

      const g = new THREE.Group();
      g.visible = false;
      G.maquinas.add(g);
      const texNormal = mostrador(false),
        texAtivo = mostrador(true);
      const mat = new THREE.MeshBasicMaterial({ map: texNormal, transparent: true, depthWrite: false, toneMapped: false });
      const disco = new THREE.Mesh(new THREE.PlaneGeometry(2 * EXT, 2 * EXT), mat);
      disco.rotation.x = -Math.PI / 2;
      disco.renderOrder = 4;
      g.add(disco);
      // onde se pega: um pouco mais largo que o trilho desenhado
      const toque = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.14, 64), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
      toque.rotation.x = -Math.PI / 2;
      g.add(toque);
      // o quanto girou desde que pegou, e o raio do centro até a alça (só enquanto arrasta)
      const setor = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({ color: VERDE_CLARO, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      );
      setor.rotation.x = -Math.PI / 2;
      setor.position.y = 0.004;
      setor.renderOrder = 5;
      g.add(setor);
      const raio = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]),
        new THREE.LineBasicMaterial({ color: VERDE_CLARO, toneMapped: false }),
      );
      raio.position.y = 0.006;
      raio.visible = false;
      g.add(raio);
      // a alça fica de frente para a câmera e por cima de tudo, para dar para pegar através da máquina
      const TAM_ALCA = 0.42;
      const alca = new THREE.Sprite(new THREE.SpriteMaterial({ map: alcaTex(), depthTest: false, toneMapped: false }));
      alca.renderOrder = 10;
      g.add(alca);
      // o ângulo, ao lado da alça, enquanto arrasta
      const rotCv = document.createElement("canvas");
      rotCv.width = 320;
      rotCv.height = 112;
      const rotTex = tex(rotCv);
      const rotulo = new THREE.Sprite(new THREE.SpriteMaterial({ map: rotTex, depthTest: false, toneMapped: false }));
      rotulo.scale.set(1.1, 0.385, 1);
      rotulo.renderOrder = 11;
      rotulo.visible = false;
      g.add(rotulo);

      let r = 1,
        sobre = false,
        ativo = false;
      const alvo = (): Item | null => {
        if (!editando || sel.size !== 1) return null;
        const it = itens.find((i) => sel.has(i.id));
        return it && mexe(it) && mostra(it) ? it : null;
      };
      const destacar = () => {
        // trocar uma textura por outra não pede shader novo; o needsUpdate a cada movimento do arrasto
        // remontava o programa (medido em 24/10)
        mat.map = ativo || sobre ? texAtivo : texNormal;
        const s = TAM_ALCA * (ativo ? 1.12 : sobre ? 1.18 : 1);
        alca.scale.set(s, s, 1);
      };
      destacar();
      return {
        alvo,
        atualizar() {
          const it = alvo();
          g.visible = !!it;
          if (!it) return;
          // em volta da pegada sem giro, com folga para o trilho não cair em cima da máquina
          const c = caixa(contornoMaquina({ ...it, giro: 0 }));
          r = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) / 2 + 0.3;
          // máquina do catálogo do Care antes de ele carregar: ainda sem medida, contorno vazio
          if (!Number.isFinite(r)) r = 1.2;
          g.position.set(it.x, zPiso(it.piso) + 0.008, -it.y);
          disco.scale.setScalar(r);
          toque.scale.setScalar(r);
          // a frente da máquina é o +Z do modelo
          const a = (it.giro * Math.PI) / 180;
          alca.position.set(Math.sin(a) * r, 0.3, Math.cos(a) * r);
          rotulo.position.set(Math.sin(a) * r, 0.85, Math.cos(a) * r);
          raio.scale.set(1, 1, r);
          raio.rotation.y = a;
        },
        /** o raio do ponteiro (já mirado) pega o trilho ou a alça? */
        pega: () => g.visible && ray.intersectObjects([alca, toque], false).length > 0,
        pairar(s: boolean) {
          if (s === sobre) return;
          sobre = s;
          destacar();
        },
        /** começo/fim do giro; durante, o setor de g0 até g0+varr (graus) e o rótulo */
        girando(g0: number | null, varr = 0, texto = "") {
          ativo = g0 != null;
          raio.visible = rotulo.visible = ativo;
          setor.geometry.dispose();
          setor.geometry =
            ativo && Math.abs(varr) > 1e-3
              ? (() => {
                  const ini = ((g0! - 90) * Math.PI) / 180,
                    v = (varr * Math.PI) / 180;
                  return new THREE.RingGeometry(0.2 * r, 0.93 * r, 96, 1, v > 0 ? ini : ini + v, Math.abs(v));
                })()
              : new THREE.BufferGeometry();
          if (ativo) {
            const c = rotCv.getContext("2d")!;
            c.clearRect(0, 0, 320, 112);
            c.fillStyle = TRILHO + "0.94)";
            c.strokeStyle = VERDE_CLARO;
            c.lineWidth = 4;
            c.beginPath();
            c.roundRect(4, 4, 312, 104, 22);
            c.fill();
            c.stroke();
            c.fillStyle = OFF;
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.font = `600 52px "Azeret Mono Variable", ui-monospace, monospace`;
            c.fillText(texto, 160, 58);
            rotTex.needsUpdate = true;
          }
          destacar();
        },
      };
    })();
    let giroAnel: { id: string; g0: number; ultimo: number; acum: number; antes: string } | null = null;
    /** ângulo do ponteiro em volta da máquina, no plano do piso dela (anti-horário visto de cima) */
    const anguloEm = (it: Item) => {
      const p = noPiso(it.piso);
      return p ? Math.atan2(p[1] - it.y, p[0] - it.x) : null;
    };

    const el = renderer.domElement;
    el.addEventListener("contextmenu", (e) => {
      if (editando) e.preventDefault();
    });
    // criativo com o mouse preso: a roda gira a máquina pega (15°) ou troca o item da barra. Entra
    // antes da navegação, que usaria a roda para a velocidade do voo
    el.addEventListener(
      "wheel",
      (e) => {
        if (!editando || !travado()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        // o trackpad manda dezenas de eventos pequenos: um passo a cada ~um dente da roda
        rodaAcum += e.deltaY;
        if (Math.abs(rodaAcum) < 40) return;
        const passo = Math.sign(rodaAcum);
        rodaAcum = 0;
        if (arrasto) {
          for (const it of itens.filter((i) => sel.has(i.id))) {
            it.giro = (((it.giro + passo * 15) % 360) + 360) % 360;
            posicionar(it);
          }
          colorir();
          return;
        }
        opcoes.aoRoda?.(passo);
      },
      { passive: false },
    );
    el.addEventListener("pointerdown", (e) => {
      if (!editando) return;
      mirar(e);
      if (e.button === 2) {
        const id = maquinaSob();
        if (!id) return;
        e.stopImmediatePropagation();
        if (!sel.has(id)) sel = new Set([id]);
        colorir();
        avisar();
        // criativo com o mouse preso (26/10): solta para clicar no menu, que abre na mira (o
        // clientX/Y de um mouse preso é onde o cursor estava antes de prender)
        const preso = travado();
        let { clientX: x, clientY: y } = e;
        if (preso) {
          const r = renderer.domElement.getBoundingClientRect();
          x = r.left + r.width / 2;
          y = r.top + r.height / 2;
          document.exitPointerLock();
        }
        opcoes.aoMenu?.({ id, x, y, preso });
        return;
      }
      if (e.button !== 0) return;
      if (carimbo) {
        // colar: o pavimento é o do ponto clicado (colava no térreo clicando no mezanino — 19/10)
        if (!carimbo.colocar) carimbo.piso = pisoSob();
        const p0 = noPiso(carimbo.piso);
        e.stopImmediatePropagation();
        const p = p0 && pontoDoCarimbo(carimbo, p0);
        if (!p) {
          if (p0) opcoes.aoAviso?.(`Não cabe no ${carimbo.piso === "mezanino" ? "mezanino" : "térreo"}`);
          return;
        }
        const novos = carimbo.itens.map((i) => ({ ...i, id: novoId(), x: arred(p[0] + i.x, passo()), y: arred(p[1] + i.y, passo()), piso: carimbo!.piso }));
        mudar(() => {
          itens.push(...novos);
          sel = new Set(novos.map((n) => n.id));
        });
        // Shift+clique segue com o mesmo carimbo (colocar várias iguais em sequência); com o modelo
        // na mão (barra do criativo) também
        if (e.shiftKey || segurando) return;
        const colocando = carimbo.colocar;
        carimbo = null;
        limparExtras("carimbo");
        if (!colocando) opcoes.aoAviso?.(`${novos.length} máquina${novos.length > 1 ? "s" : ""} colada${novos.length > 1 ? "s" : ""}`);
        return;
      }
      // o anel vem antes da máquina: a alça fica por cima dela
      const giravel = ANEL.alvo();
      if (giravel && !e.shiftKey && ANEL.pega()) {
        const a0 = anguloEm(giravel);
        if (a0 != null) {
          e.stopImmediatePropagation();
          giroAnel = { id: giravel.id, g0: giravel.giro, ultimo: a0, acum: 0, antes: JSON.stringify(itens) };
          el.setPointerCapture(e.pointerId);
          el.style.cursor = "grabbing";
          ANEL.girando(giravel.giro, 0, `${Math.round(giravel.giro)}°`);
          return;
        }
      }
      const id = maquinaSob();
      if (id) {
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          if (sel.has(id)) sel.delete(id);
          else sel.add(id);
          colorir();
          avisar();
          return;
        }
        if (!sel.has(id)) sel = new Set([id]);
        const lider = itens.find((i) => i.id === id)!;
        const p = noPiso(lider.piso);
        if (p) {
          arrasto = {
            lider: id,
            inicio: p,
            orig: new Map(itens.filter((i) => sel.has(i.id)).map((i) => [i.id, { x: i.x, y: i.y }])),
            antes: JSON.stringify(itens),
            moveu: false,
          };
          el.setPointerCapture(e.pointerId);
        }
        colorir();
        avisar();
        return;
      }
      if (e.shiftKey) {
        e.stopImmediatePropagation();
        const piso = pisoSob();
        const p = noPiso(piso);
        if (p) {
          laco = { piso, a: p, b: p, somar: sel.size > 0 };
          el.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (sel.size) {
        sel = new Set();
        colorir();
        avisar();
      }
    });
    el.addEventListener("pointermove", (e) => {
      if (!editando) return;
      if (giroAnel) {
        mirar(e);
        const it = itens.find((i) => i.id === giroAnel!.id);
        const a = it && anguloEm(it);
        if (!it || a == null) return;
        let d = a - giroAnel.ultimo;
        if (d > Math.PI) d -= 2 * Math.PI;
        else if (d < -Math.PI) d += 2 * Math.PI;
        giroAnel.acum += d;
        giroAnel.ultimo = a;
        const passoG = e.shiftKey ? 1 : 15;
        const alvoG = Math.round((giroAnel.g0 + (giroAnel.acum * 180) / Math.PI) / passoG) * passoG;
        it.giro = ((alvoG % 360) + 360) % 360;
        posicionar(it);
        colorir();
        const varr = alvoG - giroAnel.g0;
        ANEL.girando(giroAnel.g0, varr, `${it.giro}° ${varr > 0 ? "+" : varr < 0 ? "−" : "±"}${Math.abs(varr)}`);
        return;
      }
      if (carimbo) {
        mirar(e);
        if (!carimbo.colocar) carimbo.piso = pisoSob();
        const p0 = noPiso(carimbo.piso);
        const p = p0 && pontoDoCarimbo(carimbo, p0);
        if (!p) return;
        limparExtras("carimbo");
        for (const i of carimbo.itens) {
          const l = linhaEm(contornoMaquina({ ...i, x: p[0] + i.x, y: p[1] + i.y }), zPiso(carimbo.piso) + 0.012, COR.guia);
          l.userData.tipo = "carimbo";
          extras.add(l);
        }
        return;
      }
      if (laco) {
        mirar(e);
        const p = noPiso(laco.piso);
        if (!p) return;
        laco.b = p;
        limparExtras("laco");
        const [a, b] = [laco.a, laco.b];
        const l = linhaEm(
          [
            [a[0], a[1]],
            [b[0], a[1]],
            [b[0], b[1]],
            [a[0], b[1]],
          ],
          zPiso(laco.piso) + 0.02,
          COR.sel,
          true,
        );
        l.userData.tipo = "laco";
        extras.add(l);
        return;
      }
      if (!arrasto) {
        mirar(e);
        const s = !!ANEL.alvo() && ANEL.pega();
        ANEL.pairar(s);
        el.style.cursor = s ? "grab" : "";
        return;
      }
      mirar(e);
      const lider = itens.find((i) => i.id === arrasto!.lider);
      if (!lider) return;
      const p = noPiso(lider.piso);
      if (!p) return;
      const o = arrasto.orig.get(lider.id)!;
      let x = arred(o.x + p[0] - arrasto.inicio[0], passo()),
        y = arred(o.y + p[1] - arrasto.inicio[1], passo());
      let gx: number | null = null,
        gy: number | null = null;
      if (ajustes.ima) ({ x, y, gx, gy } = ima(lider, x, y));
      desenharGuias(lider.piso, gx, gy);
      const dx = x - o.x,
        dy = y - o.y;
      for (const it of itens) {
        const oi = arrasto.orig.get(it.id);
        if (!oi) continue;
        it.x = Math.round((oi.x + dx) * 100) / 100;
        it.y = Math.round((oi.y + dy) * 100) / 100;
        posicionar(it);
      }
      arrasto.moveu = arrasto.moveu || Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6;
      colorir();
      // as folgas ao vivo redesenham a tela inteira no React: no máximo 10 vezes por segundo
      const agora = performance.now();
      if (agora - folgasEm > 100) {
        folgasEm = agora;
        opcoes.aoArrastar?.(folgas(lider, itens, PLANTA));
      }
    });
    const soltar = () => {
      if (giroAnel) {
        const { id, antes } = giroAnel;
        giroAnel = null;
        el.style.cursor = "grab";
        ANEL.girando(null);
        if (JSON.stringify(itens) === antes) return;
        // travar (como no arrasto): se ficou inválida, volta
        if (ajustes.travar && temProblema(avaliar(itens, PLANTA, ajustes.folga).get(id))) {
          itens = JSON.parse(antes) as Item[];
          sincronizar();
          opcoes.aoAviso?.("Lugar inválido — voltou");
          return;
        }
        passado.push(antes);
        futuro.length = 0;
        historico();
        avisar();
        return;
      }
      if (laco) {
        const { a, b, piso, somar } = laco;
        const x0 = Math.min(a[0], b[0]),
          x1 = Math.max(a[0], b[0]),
          y0 = Math.min(a[1], b[1]),
          y1 = Math.max(a[1], b[1]);
        const dentro = itens.filter((i) => i.piso === piso && i.x >= x0 && i.x <= x1 && i.y >= y0 && i.y <= y1);
        sel = new Set([...(somar ? sel : []), ...dentro.map((i) => i.id)]);
        laco = null;
        limparExtras("laco");
        colorir();
        avisar();
        return;
      }
      if (!arrasto) return;
      const { moveu, antes, lider } = arrasto;
      arrasto = null;
      limparExtras("guia");
      opcoes.aoArrastar?.(null);
      if (!moveu) return;
      // trocar de lugar (como no Care): soltou UMA máquina com o centro em cima de outra
      if (sel.size === 1) {
        const a = itens.find((i) => i.id === lider)!;
        const b = itens.find(
          (o) => o.id !== a.id && o.piso === a.piso && (() => {
            const c = caixa(contornoMaquina(o));
            return a.x > c.x0 && a.x < c.x1 && a.y > c.y0 && a.y < c.y1;
          })(),
        );
        if (b) {
          const orig = JSON.parse(antes) as Item[];
          const oa = orig.find((i) => i.id === a.id)!;
          passado.push(antes);
          futuro.length = 0;
          Object.assign(a, { x: b.x, y: b.y, giro: b.giro, piso: b.piso });
          Object.assign(b, { x: oa.x, y: oa.y, giro: oa.giro, piso: oa.piso });
          sincronizar();
          avisar();
          historico();
          opcoes.aoAviso?.("Trocadas de lugar");
          return;
        }
      }
      // travar (como no Care): se alguma ficou inválida, todas voltam
      if (ajustes.travar) {
        const av = avaliar(itens, PLANTA, ajustes.folga);
        if ([...sel].some((id) => temProblema(av.get(id)))) {
          itens = JSON.parse(antes) as Item[];
          sincronizar();
          opcoes.aoAviso?.("Lugar inválido — voltou");
          return;
        }
      }
      passado.push(antes);
      futuro.length = 0;
      historico();
      avisar();
    };
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", soltar);

    const doSel = () => itens.filter((i) => sel.has(i.id));
    const centroSel = (s: Item[]): PtLayout => {
      const c = caixa(s.flatMap((i) => contornoMaquina(i)));
      return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2];
    };
    const trocar = (novos: Item[]) => {
      const m = new Map(novos.map((n) => [n.id, n]));
      itens = itens.map((i) => m.get(i.id) ?? i);
    };
    return {
      definir(novos: Item[], selecionados: string[] = []) {
        itens = novos.map((i) => ({ ...i }));
        sel = new Set(selecionados.filter((id) => itens.some((i) => i.id === id)));
        passado.length = 0;
        futuro.length = 0;
        historico();
        sincronizar();
      },
      editar(ligado: boolean) {
        editando = ligado;
        if (!ligado) {
          sel = new Set();
          carimbo = null;
          limparExtras("carimbo");
        }
        aplicarVista();
      },
      pavimento(v: PavimentoLayout) {
        trocarVista(v, false);
      },
      selecionar(ids: string[]) {
        sel = new Set(ids);
        colorir();
      },
      selecionarTudo() {
        const p = pisoAtivo();
        sel = new Set(itens.filter((i) => i.piso === p).map((i) => i.id));
        colorir();
        avisar();
      },
      ajustes(a: Partial<AjustesLayout>) {
        Object.assign(ajustes, a);
        colorir();
      },
      desfazer() {
        const s = passado.pop();
        if (!s) return;
        futuro.push(JSON.stringify(itens));
        itens = JSON.parse(s) as Item[];
        sincronizar();
        avisar();
        historico();
      },
      refazer() {
        const s = futuro.pop();
        if (!s) return;
        passado.push(JSON.stringify(itens));
        itens = JSON.parse(s) as Item[];
        sincronizar();
        avisar();
        historico();
      },
      copiar() {
        const s = doSel();
        if (!s.length) return 0;
        const [cx, cy] = centroSel(s);
        prancheta = s.map((i) => ({ ...i, x: i.x - cx, y: i.y - cy }));
        return s.length;
      },
      colar() {
        if (!prancheta.length) return;
        carimbo = { itens: prancheta.map((i) => ({ ...i })), piso: pisoAtivo() };
        opcoes.aoAviso?.("Clique no piso para colar · Esc cancela");
      },
      segurar(k: string | null) {
        segurando = k;
        limparExtras("carimbo");
        if (!k) {
          carimbo = null;
          return;
        }
        const piso = pisoAtivo();
        carimbo = { itens: [{ id: "", k, x: 0, y: 0, giro: 0, piso }], piso, colocar: true };
      },
      /** a cada quadro, pela própria cena: a mira do criativo */
      quadro() {
        const ativa = editando && travado();
        let id: string | null = null,
          dist = 0;
        if (ativa) {
          ponteiro.set(0, 0);
          ray.setFromCamera(ponteiro, cam);
          // o raio atravessa máquinas de dezenas de milhares de triângulos: 1 quadro a cada 4
          if (!arrasto && !carimbo) id = ++quadroMira % 4 === 0 ? maquinaSob() : mirada;
          const it = id ? itens.find((i) => i.id === id) : null;
          if (it) dist = Math.hypot(cam.position.x - it.x, cam.position.z + it.y);
          // andando ou virando com a máquina pega (ou o modelo na mão), ela acompanha a mira
          // mesmo sem o mouse mexer
          if (arrasto || carimbo) {
            const c = cam.position,
              q = cam.quaternion;
            const chave = `${c.x.toFixed(3)},${c.y.toFixed(3)},${c.z.toFixed(3)},${q.x.toFixed(4)},${q.y.toFixed(4)}`;
            if (chave !== ultimaCam) {
              ultimaCam = chave;
              renderer.domElement.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
            }
          }
        }
        if (id !== mirada) {
          mirada = id;
          colorir();
        }
        const aviso = `${ativa}|${id}|${dist.toFixed(1)}`;
        if (aviso !== miraAvisada) {
          miraAvisada = aviso;
          opcoes.aoMira?.({ ativa, id, k: id ? (itens.find((i) => i.id === id)?.k ?? null) : null, dist });
        }
      },
      prender() {
        if (travado()) return;
        const p = renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        p?.catch?.(() => undefined);
      },
      posicionar(k: string, piso: Piso) {
        if (vista !== "ambos") trocarVista(piso);
        carimbo = { itens: [{ id: "", k, x: 0, y: 0, giro: 0, piso }], piso, colocar: true };
        opcoes.aoAviso?.("Clique no piso para colocar · Shift+clique coloca outra · Esc cancela");
      },
      cancelar() {
        if (carimbo) {
          carimbo = null;
          if (segurando) {
            segurando = null;
            opcoes.aoSegurar?.(null);
          }
          limparExtras("carimbo");
          return;
        }
        if (laco) {
          laco = null;
          limparExtras("laco");
          return;
        }
        sel = new Set();
        colorir();
        avisar();
      },
      mover(dx: number, dy: number) {
        const s = doSel();
        if (!s.length) return;
        const antes = JSON.stringify(itens);
        for (const i of s) {
          i.x = Math.round((i.x + dx) * 100) / 100;
          i.y = Math.round((i.y + dy) * 100) / 100;
        }
        if (ajustes.travar) {
          const av = avaliar(itens, PLANTA, ajustes.folga);
          if (s.some((i) => temProblema(av.get(i.id)))) {
            itens = JSON.parse(antes) as Item[];
            sincronizar();
            return;
          }
        }
        passado.push(antes);
        futuro.length = 0;
        historico();
        sincronizar();
        avisar();
      },
      acao(a: AcaoLayout) {
        if ((a.tipo === "adicionar" || a.tipo === "piso") && vista !== "ambos" && vista !== a.piso) {
          // a vista acompanha, senão a máquina some de vista; a seleção é mantida
          vista = a.piso;
          opcoes.aoPavimento?.(a.piso);
        }
        if (a.tipo === "adicionar") {
          const y = a.piso === "mezanino" ? (PLANTA.Y_BORDA_FUNDO + PLANTA.CORREDOR_MEZ.y) / 2 : PLANTA.FRENTE + (PLANTA.Y_BORDA_FUNDO - PLANTA.FRENTE) / 2;
          const novo: Item = { id: novoId(), k: a.k, x: 15, y: Math.round(y * 10) / 10, giro: 0, piso: a.piso };
          mudar(() => {
            itens.push(novo);
            sel = new Set([novo.id]);
          });
          return;
        }
        const s = doSel();
        if (!s.length) return;
        mudar(() => {
          if (a.tipo === "girar") {
            // o grupo gira em torno do centro dele; uma sozinha gira no lugar
            const [cx, cy] = centroSel(s);
            const r = (a.graus * Math.PI) / 180,
              c = Math.cos(r),
              sn = Math.sin(r);
            for (const i of s) {
              if (s.length > 1) {
                const dx = i.x - cx,
                  dy = i.y - cy;
                i.x = Math.round((cx + dx * c - dy * sn) * 100) / 100;
                i.y = Math.round((cy + dx * sn + dy * c) * 100) / 100;
              }
              i.giro = (((i.giro + a.graus) % 360) + 360) % 360;
            }
          } else if (a.tipo === "piso")
            // mudou de pavimento: a que cair fora da laje (ou em cima de sala/escada) vai para o
            // lugar válido mais perto, em vez de ficar no ar com o x/y do outro andar
            for (const i of s) {
              i.piso = a.piso;
              const e = encaixarNoPiso(i, PLANTA, itens.filter((o) => o.id !== i.id));
              if (e) {
                i.x = e.x;
                i.y = e.y;
              }
            }
          else if (a.tipo === "substituir") for (const i of s) i.k = a.k;
          else if (a.tipo === "remover") {
            itens = itens.filter((i) => !sel.has(i.id));
            sel = new Set();
          } else if (a.tipo === "duplicar") {
            const c = caixa(s.flatMap((i) => contornoMaquina(i)));
            const desl = Math.round((c.x1 - c.x0 + 0.6) * 10) / 10;
            const novos = s.map((i) => ({ ...i, id: novoId(), x: i.x + desl }));
            itens.push(...novos);
            sel = new Set(novos.map((n) => n.id));
          } else if (a.tipo === "alinhar") trocar(alinhar(s, a.como));
          else if (a.tipo === "distribuir") trocar(distribuir(s, a.eixo));
          else if (a.tipo === "fileira") trocar(fileira(s, a.vao, a.giro));
        });
      },
    };
  })();

  // ---------- cotas em grupos
  const K = {
    terreno: new THREE.Group(),
    recuos: new THREE.Group(),
    alturas: new THREE.Group(),
    ct: new THREE.Group(),
    cm: new THREE.Group(),
    est: new THREE.Group(),
  };
  for (const g of Object.values(K)) {
    g.visible = false;
    scene.add(g);
  }

  function rotulo(grp: THREE.Group, txt: string, x: number, y: number, z: number, esc = 1) {
    const fs = 60,
      px = 26,
      py = 16,
      font = `700 ${fs}px ${T_.fonte}`;
    const m = document.createElement("canvas").getContext("2d")!;
    m.font = font;
    const w = Math.ceil(m.measureText(txt).width) + px * 2,
      h = fs + py * 2;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 18);
    g.fillStyle = T_.iron0;
    g.globalAlpha = 0.94;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 4;
    g.strokeStyle = T_.acento;
    g.stroke();
    g.font = font;
    g.fillStyle = T_.off;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(txt, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, sizeAttenuation: false }));
    const H = 0.027 * Math.max(0.85, Math.min(esc, 1.15)); // altura fixa na tela
    sp.position.set(x, z, -y);
    sp.scale.set((H * w) / h, H, 1);
    sp.renderOrder = 10;
    grp.add(sp);
  }
  const matLinha = new THREE.LineBasicMaterial({ color: T_.iron0 });
  const matRecuo = new THREE.LineDashedMaterial({ color: T_.iron0, dashSize: 0.8, gapSize: 0.5 });
  function linha(grp: THREE.Group, pts: [number, number, number][], mat: THREE.LineBasicMaterial = matLinha) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => new THREE.Vector3(x, z, -y))), mat);
    if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
    grp.add(l);
  }
  function cotaH(grp: THREE.Group, x0: number, x1: number, y: number, z: number, txt: string, esc = 0.8) {
    linha(grp, [[x0, y, z], [x1, y, z]]);
    linha(grp, [[x0, y - 0.4, z], [x0, y + 0.4, z]]);
    linha(grp, [[x1, y - 0.4, z], [x1, y + 0.4, z]]);
    rotulo(grp, txt, (x0 + x1) / 2, y, z + 0.5, esc);
  }
  function cotaV(grp: THREE.Group, y0: number, y1: number, x: number, z: number, txt: string, esc = 0.8) {
    linha(grp, [[x, y0, z], [x, y1, z]]);
    linha(grp, [[x - 0.4, y0, z], [x + 0.4, y0, z]]);
    linha(grp, [[x - 0.4, y1, z], [x + 0.4, y1, z]]);
    rotulo(grp, txt, x, (y0 + y1) / 2, z + 0.5, esc);
  }
  function contorno(grp: THREE.Group, pts: Pt[], z: number, mat?: THREE.LineBasicMaterial) {
    linha(grp, [...pts, pts[0]].map(([x, y]) => [x, y, z] as [number, number, number]), mat);
  }
  const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
  const cota = (z: number) => (z + COTA_ZERO).toFixed(1).replace(".", ",");
  function montarCotas() {
    // Terreno: testada, divisas, área, nome da rua e o desnível
    cotaH(K.terreno, 0, 30, -1.5, T(15, -1.5) + 0.25, "testada 30,00 m", 1);
    cotaV(K.terreno, 0, 53, -2, T(-2, 26) + 0.3, "53,00 m", 0.85);
    cotaV(K.terreno, 0, 50, 32, T(32, 25) + 0.3, "50,00 m", 0.85);
    rotulo(K.terreno, `839/851 + 847 · ${m2(AREA_TERRENO)}`, 15, 49, T(15, 49) + 1.6, 1.1);
    rotulo(K.terreno, "R. N. Sra. das Mercês", 15, -9.6, T(15, -9.6) + 0.6, 0.9);
    rotulo(K.terreno, `${cota(T(15, 0))} · rua`, 3, -0.6, T(3, 0) + 1.6, 0.8);
    rotulo(K.terreno, `${cota(T(15, 52))} · fundo`, 15, 52.5, T(15, 52) + 0.8, 0.8);
    rotulo(K.terreno, "±0,00 = 789,20 · térreo", 6, 2.5, 0.9, 0.8);
    // Recuos: a frente de 5 m; laterais e fundo encostados (art. 66, II)
    linha(K.recuos, [[0, RECUO_FRONTAL, 0.12], [30, RECUO_FRONTAL, 0.12]], matRecuo);
    cotaV(K.recuos, 0, RECUO_FRONTAL, 31.2, 0.15, "recuo frontal 5,00", 0.8);
    cotaV(K.recuos, 0, FRENTE, -1.2, 0.15, `fachada a ${metros(FRENTE)}`, 0.8);
    if (A_FRENTE) cotaV(K.recuos, FUNDOS, 50, 31.2, T(31.2, FUNDOS) + 0.3, `fundos ${metros(50 - FUNDOS)} · em terra`, 0.75);
    else rotulo(K.recuos, "fundos 0 · vizinho encostado (art. 66, II)", 15, (FUNDOS + fundoEm(15)) / 2, T(15, 51) + 3, 0.75);
    rotulo(K.recuos, "lateral 0 · vizinho encostado (art. 66, II)", -1, 28, 3, 0.75);
    rotulo(K.recuos, "lateral 0 · vizinho encostado (art. 66, II)", 31, 28, 3, 0.75);
    // Alturas: na frente esquerda, por fora da fachada
    // com o totem na quina esquerda, a régua sai mais para fora (de frente ela ficava atrás dele)
    const XA = TOTEM ? -5 : -2.5,
      YA = FRENTE - 1;
    linha(K.alturas, [[XA, YA, 0], [XA, YA, Z_PLATIBANDA]]);
    rotulo(K.alturas, "11,80 m total", XA, YA, Z_PLATIBANDA + 1, 0.9);
    for (const [z0, z1, t] of [
      [Z_SUBSOLO, 0, "subsolo 3,20 · livre 2,90"],
      [0, Z_MEZANINO, "até o mezanino 5,00"],
      [Z_MEZANINO, Z_COBERTURA, "mezanino → cobertura 5,00"],
      [Z_COBERTURA, Z_PLATIBANDA, "platibanda 1,80"],
    ] as const) {
      linha(K.alturas, [[XA - 1.1, YA, z0], [XA - 1.1, YA, z1]]);
      linha(K.alturas, [[XA - 1.5, YA, z0], [XA - 0.7, YA, z0]]);
      linha(K.alturas, [[XA - 1.5, YA, z1], [XA - 0.7, YA, z1]]);
      rotulo(K.alturas, t, XA - 3.6, YA, (z0 + z1) / 2, 0.85);
    }
    rotulo(K.alturas, "pé-direito 10,00", 15, FRENTE, Z_COBERTURA + 2.3, 0.95);
    rotulo(K.alturas, `fundo: ${metros(Z_PLATIBANDA + AFLORAMENTO)} m do chão natural`, 15, FUNDOS + 1, Z_PLATIBANDA + 1, 0.8);
    // Térreo: a academia
    cotaH(K.ct, 0, 30, FUNDOS - 1.2, 0.15, "30,00 · divisa a divisa", 0.8);
    cotaV(K.ct, FRENTE, FUNDOS, 2, 0.15, metros(FUNDOS - FRENTE), 0.8);
    if (TEM_DENTE) cotaH(K.ct, XD, 30, Y_DENTE - 0.6, 0.15, metros(30 - XD), 0.7);
    if (TEM_DENTE) cotaV(K.ct, FRENTE, Y_DENTE, XD - 0.6, 0.15, metros(Y_DENTE - FRENTE), 0.7);
    rotulo(K.ct, `academia ${m2(AREA_ACADEMIA)}`, 14, (FRENTE + FUNDOS) / 2, 1.2, 1.15);
    if (TEM_DENTE) rotulo(K.ct, "dente da rampa", 28.2, (FRENTE + Y_DENTE) / 2, 1.4, 0.75);
    rotulo(K.ct, "porta", PORTA.x + PORTA.w / 2, FRENTE - 1.2, 0.9, 0.75);
    rotulo(K.ct, "escada do subsolo", ESCADA.x + ESCADA.w / 2, ESCADA.y + ESCADA.h / 2, 2.2, 0.75);
    rotulo(K.ct, "elevador (do subsolo)", ELEVADOR.x + ELEVADOR.w / 2, ELEVADOR.y + ELEVADOR.caixa / 2, 3.6, 0.75);
    rotulo(K.ct, "recepção", 17, FRENTE + 2.4, 1.6, 0.85);
    rotulo(K.ct, "catracas", (RECEPCAO.catracas[0] + RECEPCAO.catracas[2]) / 2 + 0.1, FRENTE + RECEPCAO.yCatracas + 0.6, 1.6, 0.7);
    rotulo(
      K.ct,
      A_FRENTE ? `${contarVagas().rua} vagas · entram direto da rua` : `${contarVagas().rua} vagas a 1,50 m da academia`,
      12.25,
      Y_VAGAS_RUA + 2.5,
      1.0,
      0.85,
    );
    rotulo(K.ct, `calçada ${metros(CALCADA_FACHADA)}`, 20, FRENTE - CALCADA_FACHADA / 2, 0.9, 0.7);
    if (Y_VAGAS_RUA > 0.01) rotulo(K.ct, "pátio de manobra", 6, Y_VAGAS_RUA / 2, 0.9, 0.75);
    if (TOTEM) rotulo(K.ct, `totem ${metros(TOTEM.alt)}`, TOTEM.x1 + 0.6, (TOTEM.y0 + TOTEM.y1) / 2, TOTEM.alt + 0.8, 0.75);
    if (PORTAL)
      rotulo(K.alturas, `portal ${metros(PORTAL.alt)} · livre ${metros(PORTAL.livre)}`, (PORTAL.x0 + PORTAL.x1) / 2, PORTAL.y0, PORTAL.alt + 0.6, 0.8);
    // Mezanino
    const zm = Z_MEZANINO + 0.06;
    cotaH(K.cm, 0, 30, FUNDOS - 1.5, zm, "30,00", 0.75);
    cotaV(K.cm, Y_BORDA_FUNDO, FUNDOS, 3, zm, metros(PROF_MEZANINO), 0.75);
    rotulo(K.cm, `mezanino ${m2(AREA_MEZANINO)} · +5,00`, 9, Y_BORDA_FUNDO - 1.2, zm + 3.6, 1.1);
    for (const sl of SALAS_MEZ)
      rotulo(K.cm, `${sl.nome} ${m2(sl.w * sl.h)}`, sl.x + sl.w / 2, sl.y + sl.h / 2, zm + 3.4, 0.7);
    rotulo(K.cm, `cardio ${m2(AREA_CARDIO)}`, 18, (Y_BORDA_FUNDO + CORREDOR_MEZ.y) / 2, zm + 2.2, 0.8);
    rotulo(K.cm, "corredor 2,00", 15, CORREDOR_MEZ.y + 1, zm + 0.8, 0.7);
    rotulo(K.cm, "passagem 2,00", PASSAGEM_MEZ.x + 1, PASSAGEM_MEZ.y + PASSAGEM_MEZ.h / 2, zm + 0.8, 0.7);
    rotulo(K.cm, `escada ${ESCADA_MEZ.tipo === "u" ? "em U" : "reta"} · ${metros(ESCADA_MEZ.larg)}`, ESCADA_MEZ.x0 + ESCADA_MEZ.w / 2, ESCADA_MEZ.y0 + 1.2, 3.4, 0.8);
    rotulo(K.cm, `vão livre 10 m · ${metros(Y_BORDA_FUNDO - FRENTE)} m de fundo`, 15, (FRENTE + Y_BORDA_FUNDO) / 2, 1.2, 0.85);
    // Subsolo
    const zs = Z_SUBSOLO + 0.1;
    for (const [y, t] of [
      [FILEIRAS.c1, "corredor 5,00"],
      [FILEIRAS.c2, "corredor 5,00"],
      [FILEIRAS.c3, "corredor 5,00"],
    ] as const)
      rotulo(K.est, t, 12, y + 2.5, zs + 0.6, 0.8);
    rotulo(K.est, `rampa 16,00 · 20% · mão dupla`, 27.5, RAMPA.y0 + 4, 1.4, 0.8);
    rotulo(K.est, `entrada e saída ${metros(RAMPA.x1 - RAMPA.x0 - (RECUO_SUBSOLO ? 0.2 : 0))}${RECUO_SUBSOLO ? " livres" : ""} · pico ${FLUXO.entradasHora} + ${FLUXO.saidasHora}/h`, 27.5, 2, 1.2, 0.8);
    rotulo(K.est, "pista 5,00", 27.5, (RAMPA.y1 + FUNDOS) / 2, zs + 0.6, 0.8);
    rotulo(K.est, `passagem ${metros(PASSAGEM_X - 0.2)}`, PASSAGEM_X / 2, FILEIRAS.f2 + 4.5, zs + 0.6, 0.75);
    rotulo(K.est, "elevador", ELEVADOR.x + ELEVADOR.w / 2, ELEVADOR.y + ELEVADOR.caixa / 2, zs + 0.9, 0.75);
    rotulo(K.est, "escada", ESCADA.x + ESCADA.w / 2, ESCADA.y + ESCADA.h / 2, zs + 3.4, 0.75);
    rotulo(K.est, "hall", ESCADA.x + ESCADA.w + 0.8, ESCADA.y + 1, zs + 0.6, 0.7);
    const v = SUBSOLO.find((e) => e.type === "vaga" && e.y === FILEIRAS.f4 && e.x > 9)!;
    cotaH(K.est, v.x, v.x + v.w, v.y - 0.5, zs, metros(v.w), 0.6);
    cotaV(K.est, v.y, v.y + v.h, v.x + v.w + 0.5, zs, metros(v.h), 0.6);
    const n = contarVagas();
    rotulo(K.est, `subsolo ${m2(AREA_SUBSOLO)} · ${n.subsolo} vagas`, 15, FRENTE - 2, 1.2, 1.1);
    // com o recuo a contenção fica no meio dos rótulos da frente (rampa, corredor): ela fica só nas medidas
    if (AMPLIADO && !RECUO_SUBSOLO) rotulo(K.est, "contenção da rua · cortina de estacas", 12, Y_SUBSOLO, 0.9, 0.8);
    if (FUNDO_ABERTO) rotulo(K.est, "fundo aberto · guarda-corpo", 15, FUNDOS + 1.2, Z_SUBSOLO + 1.6, 0.8);
    if (n.travadas) rotulo(K.est, `${n.travadas} travadas`, 12, FILEIRAS.f7 + 2.25, Z_SUBSOLO + 0.9, 0.8);
  }
  // o canvas só desenha com a Montserrat depois que ela carregou; antes disso sairia na fonte do sistema
  let vivo = true;
  document.fonts
    .load(`700 60px ${T_.fonte}`)
    .catch(() => undefined)
    .then(() => {
      if (!vivo) return;
      montarCotas();
      totem();
      portal();
      placaHall();
    });

  // ---------- câmera
  const cam = new THREE.PerspectiveCamera(48, largura() / altura(), 0.3, 900);
  const nav = criarNavegacao(cam, renderer.domElement, scene, { reduzMovimento, maxPolar: Math.PI / 2.06 });
  const ctr = nav.ctr;
  ctr.target.set(15, 3, -24);
  const VIEWS: Record<Vista, [number[], number[]]> = {
    frontal: [
      [15, 3, 48],
      [15, 5, -12],
    ],
    // alta o bastante para passar por cima dos vizinhos do outro lado da rua (até ~13,5 m)
    tres: [
      [-36, 24, 44],
      [15, 2, -28],
    ],
    aerea: [
      [-30, 56, 40],
      [15, -1, -28],
    ],
    planta: [
      [15, 98, -26.4],
      [15, 0, -26.5],
    ],
  };

  const GR: Record<Chave, THREE.Group> = { ...G, ...K };

  // oclusão por rótulo inteiro: some quando o prédio está na frente, nunca corta pela metade
  const OCC: THREE.Object3D[] = [];
  for (const g of [G.casca, G.cob, G.mez, G.terreo])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material !== mats.caixilho && o.material !== mats.vidro && o.material !== mats.guarda)
        OCC.push(o);
    });
  const ray = new THREE.Raycaster(),
    dir = new THREE.Vector3();
  function oclusao() {
    const alvos = OCC.filter((m) => {
      for (let p: THREE.Object3D | null = m.parent; p; p = p.parent) if (!p.visible) return false;
      return true;
    });
    for (const grp of Object.values(K)) {
      if (!grp.visible) continue;
      for (const sp of grp.children) {
        if (!(sp instanceof THREE.Sprite)) continue;
        sp.getWorldPosition(dir).sub(cam.position);
        const d = dir.length();
        dir.normalize();
        ray.set(cam.position, dir);
        ray.near = 0;
        ray.far = Math.max(0, d - 0.8);
        sp.visible = ray.intersectObjects(alvos, false).length === 0;
      }
    }
  }

  const ro = new ResizeObserver(() => {
    cam.aspect = largura() / altura();
    cam.updateProjectionMatrix();
    renderer.setSize(largura(), altura());
    entorno.redimensionar();
  });
  ro.observe(host);

  // ---------- «Entorno real (Google)» (entornoCena.ts): a rua e os vizinhos desenhados saem, a grama
  // fica só dentro do lote, o lote some do 3D do Google
  let ultimaVis: Visibilidade | null = null;
  const entorno = montarEntorno({
    geo: GEO_MERCES,
    scene,
    renderer,
    cam,
    ctr,
    esconder: [G.rua, G.vizinhos],
    recortar: [G.grama],
    reaplicar: () => ultimaVis && api.aplicar(ultimaVis),
    projeto: VIEWS.tres,
    far: 900,
    chao: T,
    podeVoar: () => nav.atual() === "padrao",
    aoReposicionar: () => nav.reposicionou(),
  });

  let quadro = 0,
    raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    nav.update();
    LAYOUT.quadro();
    if (++quadro % 6 === 0) oclusao();
    entorno.desenhar();
  };
  loop();

  const api: Cena = {
    layout: LAYOUT,
    plantaPrecisa(ligado) {
      // FOV de 6° de muito longe: na prática uma planta reta, sem a perspectiva puxando as bordas
      if (ligado) {
        cam.fov = 6;
        cam.updateProjectionMatrix();
        const cy = -(PLANTA.FRENTE + PLANTA.FUNDOS) / 2;
        const k = Math.max(1, 0.9 / (largura() / altura()));
        cam.position.set(15, 560 * k, cy + 0.01);
        ctr.target.set(15, 0, cy);
        ctr.enableRotate = false;
      } else {
        cam.fov = 48;
        cam.updateProjectionMatrix();
        ctr.enableRotate = true;
        const [pos, t] = VIEWS.tres;
        cam.position.set(pos[0], pos[1], pos[2]);
        ctr.target.set(t[0], t[1], t[2]);
        nav.reposicionou();
      }
      ctr.update();
    },
    objeto: () => scene,
    foto(w, h) {
      // a foto é só do projeto: o 3D do Google não sai do navegador (entornoGoogle.ts)
      const fundo = scene.background;
      scene.background = entorno.ceu;
      const tam = renderer.getSize(new THREE.Vector2());
      const pr = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      const url = renderer.domElement.toDataURL("image/png");
      renderer.setPixelRatio(pr);
      renderer.setSize(tam.x, tam.y, false);
      cam.aspect = tam.x / tam.y;
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      scene.background = fundo;
      return url;
    },
    aplicar(v) {
      for (const k of Object.keys(GR) as Chave[]) GR[k].visible = v[k];
      // carro do subsolo some junto com ele
      G.carros.visible = v.carros && v.sub;
      ultimaVis = v;
      entorno.ajustar();
    },
    entorno,
    vista(v) {
      const [pos, t] = VIEWS[v];
      const k = Math.min(2.2, Math.max(1, 0.8 / (largura() / altura()))); // tela em pé: afasta a câmera
      cam.position.set(t[0] + (pos[0] - t[0]) * k, t[1] + (pos[1] - t[1]) * k, t[2] + (pos[2] - t[2]) * k);
      ctr.target.set(t[0], t[1], t[2]);
      nav.reposicionou();
      ctr.update();
    },
    navegacao: (m) => nav.modo(m),
    destruir() {
      vivo = false;
      cancelAnimationFrame(raf);
      entorno.destruir();
      ro.disconnect();
      nav.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        }
      });
      (scene.background as THREE.Texture | null)?.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  return api;
}
