// Cena 3D do estudo volumétrico de Vila Prudente (three.js, sem React).
// Porte do artifact claude.ai/artifact/UiLD4e4KV3EGNm7dwibEbp. Os materiais do
// prédio são o desenho da obra (fachada preta, vidro, zinco);
// o que é interface — rótulos e linhas de cota — é da ÁREA M4, não do Finance:
// acento verde do registro (MAIL_M4.accent), nunca --brand-red.
// Contrastes medidos (23/09): etiqueta off-white sobre --iron-0 17,72:1 e borda
// verde sobre o mesmo fundo 8,77:1 — a etiqueta carrega o próprio chão, então o
// céu atrás não conta. Linha de cota --iron-0 sobre o piso 6,13:1 (verde daria
// 1,43:1 e off-white 2,89:1). O recuo se distingue por tracejado, não por cor.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MAIL_M4 } from "@/lib/modules/registry";
import { montarEntorno, type ControleEntorno } from "@/lib/projetos/entornoCena";
import { GEO_VILAPRUDENTE, comMargem } from "@/lib/projetos/georreferencia";
import { COR_AMARELA, RUA } from "@/lib/projetos/rua";
import {
  ELEMENTOS,
  FUNDOS,
  contarVagas,
  ehVagaDaFarmacia,
  entradaDe,
  areaAndar,
  areaFarmacia,
  loteDe,
  type Anexo,
  metros,
  projecaoDe,
  type Chave,
  type Elemento,
  type Pt,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/vilaprudente";

export type Cena = {
  /** «Entorno real (Google)» em volta (entornoCena.ts): só para ver, fora do «Baixar» e da foto */
  entorno: ControleEntorno;
  aplicar: (v: Visibilidade) => void;
  vista: (v: Vista) => void;
  destruir: () => void;
  /** a cena inteira, para exportar (GLB, USDZ, OBJ, STL) — quem exporta filtra as camadas visíveis */
  objeto: () => THREE.Scene;
  /** a vista atual renderizada em `largura × altura` px, sem os painéis da tela (PNG em data URL) */
  foto: (largura: number, altura: number) => string;
  /** só no modo `manual` (página do vídeo): as peças para animar quadro a quadro */
  interno?: CenaInterna;
};

export type CenaInterna = {
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sun: THREE.DirectionalLight;
  G: Record<"l1" | "l2" | "cob" | "lojas" | "vagas" | "carros" | "rua" | "grama", THREE.Group>;
  /** um carro igual aos do estacionamento, num grupo próprio, de frente para a rua */
  carro: (cx: number, cy: number) => THREE.Group;
  render: () => void;
};

/** Lê um token do :root (--brand-red-bright etc.) para usar dentro do canvas. */
function token(nome: string, reserva: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  return v || reserva;
}

/**
 * `elementos`: a planta da versão (com ou sem farmácia); o padrão é o estudo atual.
 * `esquinaFalsa`: a farmácia avança, a loja ao lado recua, e a lateral exposta vira fachada.
 * `frente`: y da fachada dos andares da academia (5 = no recuo frontal, como no estudo).
 * `extra`: metros de terreno a mais do lado direito (simulação); os andares alargam junto,
 *   a menos que `extraAndar` diga quanto (0 = prédio igual, só o terreno cresce).
 */
export function criarCena(
  host: HTMLElement,
  EL: Elemento[] = ELEMENTOS,
  {
    esquinaFalsa = false,
    frente: YF = 5,
    fundos: FD = FUNDOS,
    extra = 0,
    extraAndar,
    anexo,
    totem: totemFixo,
    portal: tipoPortal,
    totemX,
    farmaciaSoFrente = false,
    manual = false,
  }: {
    esquinaFalsa?: boolean;
    frente?: number;
    /** y dos fundos dos andares (padrão 45,35) */
    fundos?: number;
    extra?: number;
    extraAndar?: number;
    /** o terreno a mais na medida da matrícula: fundo próprio, mais curto que o lote */
    anexo?: Anexo;
    totem?: "esquerda";
    portal?: "a" | "b" | "c";
    /** x da face esquerda do totem, quando a versão o tira do lugar padrão */
    totemX?: number;
    /** farmácia com vidro só na fachada da rua */
    farmaciaSoFrente?: boolean;
    /** sem laço de animação nem controles: quem chama posiciona a câmera e pede `render` */
    manual?: boolean;
  } = {},
): Cena {
  const T = {
    acento: MAIL_M4.accent,
    off: token("--brand-off", "#f7f4f0"),
    iron0: token("--iron-0", "#0c0d10"),
    fonte: token("--font-cena-projetos", "sans-serif"),
  };
  const farmacia = EL.some((e) => e.kind === "farmacia");
  // entrada de carros: 5,00 m no estudo, 5,50 m na versão sem farmácia (26/11)
  const larguraEntrada = EL.find((e) => e.type === "acesso")?.w ?? 5,
    fimEntrada = entradaDe(EL) + larguraEntrada;
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // terreno e projeção (alargados na simulação): XR é a lateral direita dos andares,
  // XL a divisa direita, XC o meio da fachada
  const LOTE = loteDe(extra, anexo);
  const XA = extraAndar ?? extra; // quanto os andares alargam
  const XR = 27 + XA,
    XL = 30 + extra,
    XC = (3 + XR) / 2;
  // contorno dos andares: a projeção do estudo com a fachada levada para y = YF
  const PROJ: Pt[] = projecaoDe(XA, FD).map(([x, y]) => [x, y === 5 ? YF : y]);
  const recuada = YF > 5.01;
  // lajes recuadas 1 cm: se a borda ficar no mesmo plano da parede, as duas faces disputam o pixel
  const FP_IN: Pt[] = PROJ.map((v, i) => {
    const n = (p: Pt, q: Pt): Pt => {
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        L = Math.hypot(dx, dy);
      return [-dy / L, dx / L];
    };
    const a = n(PROJ[(i - 1 + PROJ.length) % PROJ.length], v);
    const b = n(v, PROJ[(i + 1) % PROJ.length]);
    return [v[0] + 0.01 * (a[0] + b[0]), v[1] + 0.01 * (a[1] + b[1])];
  });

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
  sun.target.position.set(15, 0, -22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -60,
    right: 60,
    top: 70,
    bottom: -60,
    near: 1,
    far: 220,
  });
  sun.shadow.bias = -5e-4;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const G = {
    l2: new THREE.Group(),
    l1: new THREE.Group(),
    cob: new THREE.Group(),
    lojas: new THREE.Group(),
    vagas: new THREE.Group(),
    travadas: new THREE.Group(),
    carros: new THREE.Group(),
    rua: new THREE.Group(),
    grama: new THREE.Group(),
    vizinhos: new THREE.Group(),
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
    caixilho: M(0x14171a, { metalness: 0.3, roughness: 0.5 }),
    pilar: M(0xcfccc6),
    faixa: M(0xe4c948),
    zebra: M(0xf4f4f0, { roughness: 0.8 }),
    corredor: M(0x6a6f75, { roughness: 0.95 }),
    piso: M(0x8d9196, { roughness: 0.95 }),
    calcada: M(0xc6c2ba),
    rua: M(0x3d4146, { roughness: 0.97 }),
    viz: M(0xe6e1d7),
    vizJan: M(0x5d7385, { roughness: 0.35 }),
    travada: M(0xd9822b, { roughness: 0.9 }),
    rec: M(0x394148),
    farm: M(0xf2f1ec),
    bandaB: M(0xfdfdfb),
    moto: M(0x2a2d31),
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
  function prism(
    grp: THREE.Object3D,
    mat: THREE.Material | THREE.Material[],
    pts: Pt[],
    z0: number,
    z1: number,
  ) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.y = z1;
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
    return m;
  }

  // ---------- entorno: rua (e calçada), grama e vizinhos são camadas separadas
  // chão de grama em volta: sem ele os vizinhos flutuavam sobre o céu (pedido do
  // Gustavo, 23/09). Fica abaixo do piso do lote (topo em +0,01) para não
  // disputar o pixel com o estacionamento, e some junto com «Rua e vizinhos».
  {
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
    tx.repeat.set(60, 45);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    const matGrama = new THREE.MeshStandardMaterial({ map: tx, roughness: 1 });
    box(G.grama, matGrama, -100, 0, 140, 120, -0.08, -0.02, false);
    // o outro lado da rua, depois da calçada oposta
    box(G.grama, matGrama, -100, -120, 140, RUA.fim, -0.08, -0.02, false);
  }
  // rua do tamanho de uma rua (pedido do Gustavo, 28/09: o asfalto de 37 m «parece que
  // está bugada»), no padrão dos projetos desde 15/10: calçada de 3 m de cada lado e pista de
  // 13,20 m, quatro faixas de 3,30, duas em cada mão. Vai de ponta a ponta da grama, que também
  // cobre o outro lado da rua.
  const XA0 = -100,
    XA1 = 140;
  box(G.rua, mats.rua, XA0, RUA.pista[0], XA1, RUA.pista[1], -0.3, -0.06, false);
  box(G.rua, mats.calcada, XA0, RUA.calcadaLote[0], XA1, RUA.calcadaLote[1], -0.06, 0.12, false);
  box(
    G.rua,
    mats.calcada,
    XA0,
    RUA.calcadaOposta[0],
    XA1,
    RUA.calcadaOposta[1],
    -0.06,
    0.12,
    false,
  );
  // o padrão de rua (src/lib/projetos/rua.ts): linha dupla amarela no eixo e tracejado branco
  // entre as duas faixas de cada mão
  {
    const amarelo = M(COR_AMARELA, { roughness: 0.8 });
    for (const [y0, y1] of RUA.amarelas) box(G.rua, amarelo, XA0, y0, XA1, y1, -0.05, -0.04, false);
    for (const y of RUA.tracejados)
      for (let x = XA0 + 2; x < XA1; x += 6)
        box(G.rua, mats.branco, x, y - 0.06, x + 3, y + 0.06, -0.05, -0.04, false);
  }
  function viz(x0: number, y0: number, x1: number, y1: number, h: number) {
    box(G.vizinhos, mats.viz, x0, y0, x1, y1, 0, h);
    for (let z = 1.2; z < h - 1; z += 3)
      for (let x = x0 + 1.2; x < x1 - 1.4; x += 3.2)
        box(G.vizinhos, mats.vizJan, x, y0 - 0.06, x + 1.6, y0 + 0.02, z, z + 1.4, false);
  }
  viz(-15, 6, -2, 24, 5.2);
  viz(-12, 27, -1, 44, 3.6);
  viz(XL + 1, 4, XL + 14, 30, 8.6);
  viz(XL + 1, 33, XL + 12, 52, 6.4);
  viz(0.6, 41, 8.1, 47.8, 3.4);
  viz(-4, 50, XL + 4, 64, 6.2);
  // atrás do anexo (nº 184 e 182 da Rua das Heras), até a frente dos vizinhos do fundo
  if (anexo) viz(30.2, Math.max(anexo.fundoEsquerda, anexo.fundoDireita) + 1, XL, 49.8, 4.2);
  prism(scene, mats.piso, LOTE, -0.04, 0.01); // piso do lote: sempre visível
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        [...LOTE, LOTE[0]].map(([x, y]) => new THREE.Vector3(x, 0.03, -y)),
      ),
      new THREE.LineBasicMaterial({ color: 0x2b3137 }),
    ),
  ); // contorno do lote

  // ---------- estacionamento
  for (const e of EL)
    if (e.type === "corredor" || e.type === "acesso")
      box(G.vagas, mats.corredor, e.x, e.y, e.x + e.w, e.y + e.h, 0.012, 0.02, false);
  // passagem de pedestre: faixa zebrada branca, listras de 40 cm atravessando o caminho
  // (o caminho corre no sentido do lado maior)
  for (const e of EL.filter((e) => e.type === "pedestre")) {
    if (e.h >= e.w)
      for (let y = e.y + 0.25; y + 0.4 <= e.y + e.h - 0.2; y += 0.8)
        box(G.vagas, mats.zebra, e.x + 0.2, y, e.x + e.w - 0.2, y + 0.4, 0.02, 0.03, false);
    else
      for (let x = e.x + 0.25; x + 0.4 <= e.x + e.w - 0.2; x += 0.8)
        box(G.vagas, mats.zebra, x, e.y + 0.2, x + 0.4, e.y + e.h - 0.2, 0.02, 0.03, false);
  }
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cores = [0xf2f2f2, 0xb9bdc1, 0x2b2e33, 0x8f969c, 0xb3261e, 0x1f4e8c, 0x5b6770];
  const matRoda = M(0x141414),
    matCabine = M(0x1d2831, { roughness: 0.12, metalness: 0.5 });
  const geoRoda = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12);
  // carro em vaga travada só aparece com «Vagas travadas» e «Carros e motos» ligadas
  const carrosTravadas = new THREE.Group();
  G.carros.add(carrosTravadas);
  function carro(cx: number, cy: number, deitado = false, grp: THREE.Group = G.carros) {
    const g = new THREE.Group(),
      col = cores[Math.floor(rnd() * cores.length)];
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.72, 4.3),
      M(col, { roughness: 0.35, metalness: 0.4 }),
    );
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
    g.position.set(cx, 0.02, -cy);
    if (deitado) g.rotation.y = Math.PI / 2;
    grp.add(g);
  }
  // vaga da farmácia: cruz verde genérica num disco branco, pintada no meio da vaga
  // (pedido do Gustavo, 26/09); um material só para todas
  const matLogoFarmacia = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f4f4f0";
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#1f8a4c";
    const b = 50;
    g.fillRect(128 - b / 2, 128 - 1.5 * b, b, 3 * b);
    g.fillRect(128 - 1.5 * b, 128 - b / 2, 3 * b, b);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
      map: t,
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.8,
    });
  })();
  // vaga da academia (todas as outras, travadas inclusive): halter branco num disco
  // escuro, como no totem (pedido do Gustavo, 26/09)
  const matLogoAcademia = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#1d2226";
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#f4f4f0";
    g.fillRect(128 - 50, 128 - 8, 100, 16); // barra
    for (const sx of [-1, 1]) {
      g.fillRect(128 + sx * 50 - (sx > 0 ? 0 : 22), 128 - 44, 22, 88); // anilha
      g.fillRect(128 + sx * 72 - (sx > 0 ? 0 : 16), 128 - 28, 16, 56);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
      map: t,
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.8,
    });
  })();
  for (const s of EL.filter((e) => e.type === "vaga")) {
    const daFarmacia = ehVagaDaFarmacia(s, farmacia, entradaDe(EL));
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      daFarmacia ? matLogoFarmacia : matLogoAcademia,
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(s.x + s.w / 2, 0.033, -(s.y + s.h / 2));
    m.receiveShadow = true;
    (s.kind === "presa" ? G.travadas : G.vagas).add(m);
  }
  for (const s of EL.filter((e) => e.type === "vaga")) {
    // vaga travada fica no grupo próprio: some por padrão e, ligada, vem com piso laranja
    const presa = s.kind === "presa",
      grp = presa ? G.travadas : G.vagas;
    // vaga deitada (mais larga que funda) entra pela lateral: faixas em cima e embaixo
    const deitada = s.w > s.h;
    if (deitada) {
      box(grp, mats.faixa, s.x, s.y, s.x + s.w, s.y + 0.1, 0.02, 0.03, false);
      box(grp, mats.faixa, s.x, s.y + s.h - 0.1, s.x + s.w, s.y + s.h, 0.02, 0.03, false);
    } else {
      box(grp, mats.faixa, s.x, s.y, s.x + 0.1, s.y + s.h, 0.02, 0.03, false);
      box(grp, mats.faixa, s.x + s.w - 0.1, s.y, s.x + s.w, s.y + s.h, 0.02, 0.03, false);
    }
    if (presa)
      box(
        grp,
        mats.travada,
        s.x + 0.1,
        s.y + 0.05,
        s.x + s.w - 0.1,
        s.y + s.h - 0.05,
        0.02,
        0.025,
        false,
      );
    if (rnd() < 0.68)
      carro(s.x + s.w / 2, s.y + s.h / 2, deitada, presa ? carrosTravadas : G.carros);
  }
  for (const m of EL.filter((e) => e.type === "moto")) {
    // deitada (2,00 × 1,00): de frente para a pista à direita, aberta do lado dela
    if (m.w > m.h) {
      box(G.carros, mats.moto, m.x + 0.2, m.y + 0.3, m.x + 1.8, m.y + 0.7, 0, 0.95);
      box(G.vagas, mats.faixa, m.x, m.y, m.x + m.w, m.y + 0.06, 0.02, 0.03, false);
      box(G.vagas, mats.faixa, m.x, m.y + m.h - 0.06, m.x + m.w, m.y + m.h, 0.02, 0.03, false);
      box(G.vagas, mats.faixa, m.x, m.y, m.x + 0.06, m.y + m.h, 0.02, 0.03, false);
      continue;
    }
    box(G.carros, mats.moto, m.x + 0.3, m.y + 0.2, m.x + 0.7, m.y + 1.8, 0, 0.95);
    // a vaga pintada no chão, para a moto aparecer também sem «Carros e motos»
    box(G.vagas, mats.faixa, m.x, m.y, m.x + 0.06, m.y + m.h, 0.02, 0.03, false);
    box(G.vagas, mats.faixa, m.x + m.w - 0.06, m.y, m.x + m.w, m.y + m.h, 0.02, 0.03, false);
    box(G.vagas, mats.faixa, m.x, m.y, m.x + m.w, m.y + 0.06, 0.02, 0.03, false);
  }
  // pilares 1,2 cm mais grossos de cada lado: ficam salientes e não disputam o pixel com as paredes das lojas
  // academia recuada: pilar na frente da fachada nova só fica se estiver dentro de uma loja
  const dentroDeLoja = (p: Elemento) =>
    EL.some(
      (a) =>
        a.type === "ambiente" &&
        p.x >= a.x - 0.01 &&
        p.x + p.w <= a.x + a.w + 0.01 &&
        p.y >= a.y - 0.01 &&
        p.y + p.h <= a.y + a.h + 0.01,
    );
  // pilar encostado na recepção fica preto, como ela (pedido do Gustavo, 03/10): claro, ele
  // aparecia como duas listras na fachada escura
  const recepcao = EL.find((e) => e.kind === "recepcao");
  const naRecepcao = (p: Elemento) =>
    !!recepcao &&
    p.x + p.w >= recepcao.x - 0.02 &&
    p.x <= recepcao.x + recepcao.w + 0.02 &&
    p.y + p.h >= recepcao.y - 0.02 &&
    p.y <= recepcao.y + recepcao.h + 0.02;
  for (const p of EL.filter((e) => e.type === "pilar" && (e.y + e.h > YF || dentroDeLoja(e))))
    box(
      G.lojas,
      naRecepcao(p) ? mats.preto : mats.pilar,
      p.x - 0.012,
      p.y - 0.012,
      p.x + p.w + 0.012,
      p.y + p.h + 0.012,
      0,
      4.0,
    );

  // ---------- lojas
  const rec = EL.find((e) => e.kind === "recepcao")!,
    far = (EL.find((e) => e.kind === "farmacia") ?? ELEMENTOS.find((e) => e.kind === "farmacia"))!,
    // a faixa que a recepção cede à farmácia, colada à esquerda dela (farmácia em L)
    farAnexo = EL.find((e) => e.kind === "farmacia-anexo");
  // vitrineDireita: true envidraça a lateral inteira; um número, só até esse y (o resto é parede)
  function loja(
    e: typeof rec,
    parede: THREE.Material,
    hv: number,
    banda: THREE.Material,
    vitrineFundos = false,
    vitrineDireita: boolean | number = false,
    /** loja em L: pedaço colado à esquerda (y dentro do corpo); entre os dois não há parede */
    anexoEsq?: typeof rec,
  ) {
    const x0 = e.x,
      y0 = e.y,
      x1 = e.x + e.w,
      y1 = e.y + e.h;
    if (!anexoEsq) box(G.lojas, parede, x0, y0 + 0.04, x0 + 0.16, y1, 0, 3.97);
    else {
      const ax = anexoEsq.x,
        ay0 = anexoEsq.y,
        ay1 = anexoEsq.y + anexoEsq.h;
      // lateral esquerda do corpo só fora do trecho do anexo
      box(G.lojas, parede, x0, y0 + 0.04, x0 + 0.16, ay0 + 0.16, 0, 3.97);
      if (ay1 < y1 - 0.01) box(G.lojas, parede, x0, ay1 - 0.16, x0 + 0.16, y1, 0, 3.97);
      // o anexo: lateral esquerda e fundos de parede; a frente, virada para o pátio, é
      // parede quando a farmácia só tem vidro na fachada da rua
      box(G.lojas, parede, ax, ay0 + 0.04, ax + 0.16, ay1, 0, 3.97);
      box(G.lojas, parede, ax, ay1 - 0.16, x0 + 0.16, ay1, 0, 3.97);
      if (farmaciaSoFrente) box(G.lojas, parede, ax, ay0, x0 + 0.16, ay0 + 0.16, 0, 3.97);
      else {
        box(G.lojas, mats.vidro, ax + 0.16, ay0, x0, ay0 + 0.06, 0.05, hv, false);
        box(G.lojas, banda, ax, ay0 - 0.03, x0 + 0.16, ay0 + 0.05, hv, 3.97);
        for (let x = ax + 0.16; x < x0 - 0.1; x += 1.6)
          box(G.lojas, mats.caixilho, x - 0.04, ay0 - 0.02, x + 0.04, ay0 + 0.08, 0.05, hv, false);
      }
    }
    // lateral direita: vidro de y0 até yv, parede no resto
    const yv = vitrineDireita === true ? y1 - 0.16 : vitrineDireita === false ? y0 : vitrineDireita;
    if (yv <= y0) box(G.lojas, parede, x1 - 0.16, y0 + 0.04, x1, y1, 0, 3.97);
    else {
      box(G.lojas, parede, x1 - 0.16, y0 + 0.04, x1, y0 + 0.16, 0, 3.97);
      box(G.lojas, parede, x1 - 0.16, yv, x1, y1, 0, 3.97);
      box(G.lojas, mats.vidro, x1 - 0.06, y0 + 0.16, x1, yv, 0.05, hv, false);
      box(G.lojas, banda, x1 - 0.05, y0 + 0.04, x1 + 0.03, yv, hv, 3.97);
      for (let y = y0 + 0.16; y < yv - 0.1; y += 1.6)
        box(G.lojas, mats.caixilho, x1 - 0.08, y - 0.04, x1 + 0.02, y + 0.04, 0.05, hv, false);
    }
    box(G.lojas, mats.vidro, x0 + 0.16, y0, x1 - 0.16, y0 + 0.06, 0.05, hv, false);
    box(G.lojas, banda, x0, y0 - 0.03, x1, y0 + 0.05, hv, 3.97);
    for (let x = x0 + 0.16; x < x1 - 0.1; x += 1.6)
      box(G.lojas, mats.caixilho, x - 0.04, y0 - 0.02, x + 0.04, y0 + 0.08, 0.05, hv, false);
    if (!vitrineFundos) {
      box(G.lojas, parede, x0, y1 - 0.16, x1, y1, 0, 3.97);
      return;
    }
    // fundos espelhando a frente: vidro, banda e caixilhos virados para o estacionamento
    box(G.lojas, mats.vidro, x0 + 0.16, y1 - 0.06, x1 - 0.16, y1, 0.05, hv, false);
    box(G.lojas, banda, x0, y1 - 0.05, x1, y1 + 0.03, hv, 3.97);
    for (let x = x0 + 0.16; x < x1 - 0.1; x += 1.6)
      box(G.lojas, mats.caixilho, x - 0.04, y1 - 0.08, x + 0.04, y1 + 0.02, 0.05, hv, false);
  }
  // a recepção da academia é espelhada: vitrine também para o estacionamento (pedido do Gustavo, 23/09)
  // sem farmácia, a lateral direita da recepção dá para o estacionamento e também é vidro (pedido do Gustavo, 24/09)
  loja(rec, mats.rec, 3.05, mats.preto, true, !farmacia);
  // esquina falsa: a lateral exposta é parede cega com letreiro, sem vidro (pedido do Gustavo, 25/09)
  // meia esquina invertida: a lateral direita da farmácia, que dá para a entrada de
  // carros, é vidro da frente até a metade da lateral (7,675 m); dali para trás, parede
  // (pedidos do Gustavo, 26/09: primeiro até o recuo de 6,43 m, que parecia incompleto)
  if (farmacia)
    loja(
      far,
      mats.farm,
      2.95,
      mats.bandaB,
      false,
      esquinaFalsa && rec.x < far.x && !farmaciaSoFrente ? far.y + far.h / 2 : false,
      farAnexo,
    );

  // letreiro genérico de farmácia (sem marca): cruz verde e nome em placa branca
  function placa(
    grp: THREE.Object3D,
    cx: number,
    cy: number,
    zc: number,
    larg: number,
    alt: number,
    rotY: number,
  ) {
    const W = 1024,
      H = Math.round((W * alt) / larg);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fbfbf8";
    g.fillRect(0, 0, W, H);
    const cr = H * 0.62,
      x0 = H * 0.2,
      y0 = (H - cr) / 2,
      b = cr / 3;
    g.fillStyle = "#1f8a4c";
    g.fillRect(x0 + b, y0, b, cr);
    g.fillRect(x0, y0 + b, cr, b);
    g.fillStyle = "#1d2226";
    g.textBaseline = "middle";
    g.textAlign = "center";
    const livre = W - (x0 + cr + H * 0.25);
    let fs = H * 0.5;
    g.font = `800 ${fs}px ${T.fonte}`;
    const larguraTxt = g.measureText("FARMÁCIA").width;
    if (larguraTxt > livre * 0.92) fs *= (livre * 0.92) / larguraTxt;
    g.font = `800 ${fs}px ${T.fonte}`;
    g.fillText("FARMÁCIA", x0 + cr + H * 0.1 + livre / 2, H / 2 + fs * 0.05);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(larg, alt),
      new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.4,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.25,
      }),
    );
    m.position.set(cx, zc, -cy);
    m.rotation.y = rotY;
    grp.add(m);
  }
  if (farmacia && esquinaFalsa) {
    // letreiro da frente, à frente da chapa branca (y 4,77), senão ela esconde a placa,
    // e o da lateral exposta, na banda acima da vitrine
    placa(G.lojas, far.x + far.w / 2, far.y - 0.26, 3.46, 9, 0.9, 0);
    // a lateral exposta é a do lado da recepção
    const recAEsquerda = rec.x < far.x;
    placa(
      G.lojas,
      recAEsquerda ? far.x - 0.05 : far.x + far.w + 0.05,
      (far.y + rec.y) / 2,
      3.46,
      rec.y - far.y - 0.8,
      0.9,
      recAEsquerda ? -Math.PI / 2 : Math.PI / 2,
    );
    // meia esquina invertida: letreiro também na lateral direita, na banda acima da
    // vitrine que dá para o corredor de pedestres e a entrada de carros (pedido do Gustavo, 26/09)
    if (recAEsquerda)
      placa(
        G.lojas,
        far.x + far.w + 0.05,
        (far.y + rec.y) / 2,
        3.46,
        rec.y - far.y - 0.8,
        0.9,
        Math.PI / 2,
      );
    totem(recAEsquerda);
  } else if (totemFixo === "esquerda") totem(true);

  // ---------- portal da entrada de carros (sugestões de 26/09)
  // Na entrada lateral (x 25–30, na testada): sinaliza o estacionamento da academia e
  // avisa que as vagas da farmácia são as da frente. Três desenhos: «a» pórtico com
  // placa da farmácia pendurada, «b» bandeira num poste só com duas placas, «c» pórtico
  // com a travessa dividida e a pintura no piso. Vão livre ≥ 3,20 m para caminhão leve.
  function painel(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    desenhar: (g: CanvasRenderingContext2D, W: number, H: number) => void,
  ) {
    const W = 1024,
      H = Math.round((W * (z1 - z0)) / (x1 - x0));
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    desenhar(g, W, H);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, z1 - z0),
      new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.4,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.25,
      }),
    );
    m.position.set((x0 + x1) / 2, (z0 + z1) / 2, -y);
    G.lojas.add(m);
  }
  const ESCURO = "#15181b",
    CLARO = "#fbfbf8",
    VERDE = "#1f8a4c",
    TXT = "#1d2226";
  function texto(
    g: CanvasRenderingContext2D,
    txt: string,
    x: number,
    y: number,
    peso: number,
    max: number,
    larguraMax: number,
    cor: string,
    alinhar: CanvasTextAlign = "left",
  ) {
    let fs = max;
    g.font = `${peso} ${fs}px ${T.fonte}`;
    const w = g.measureText(txt).width;
    if (w > larguraMax) fs *= larguraMax / w;
    g.font = `${peso} ${fs}px ${T.fonte}`;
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
  function cruz(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    g.fillStyle = VERDE;
    g.fillRect(cx - s / 6, cy - s / 2, s / 3, s);
    g.fillRect(cx - s / 2, cy - s / 6, s, s / 3);
  }
  // seta: ângulo 0 aponta para a direita da placa, π para a esquerda, -π/2 para cima
  function seta(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    s: number,
    ang: number,
    cor: string,
  ) {
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.fillStyle = cor;
    g.fillRect(-s, -s * 0.16, s * 1.1, s * 0.32);
    g.beginPath();
    g.moveTo(s, 0);
    g.lineTo(s * 0.1, -s * 0.6);
    g.lineTo(s * 0.1, s * 0.6);
    g.closePath();
    g.fill();
    g.restore();
  }
  // seta de traço: haste fina e ponta aberta, de pontas arredondadas; ângulo como em seta()
  function setaTraco(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    s: number,
    ang: number,
    cor: string,
    espessura = 0.16,
  ) {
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
  // placa do portal B: seta, ícone e texto num bloco só, centrado na placa. As duas placas
  // têm a mesma largura, então o mesmo tamanho em pixels é o mesmo tamanho em metros: a
  // seta é igual nas duas (meia-haste W·0,055 ≈ 21 cm; antes 24 cm na academia e 18 na farmácia).
  function placaB(
    g: CanvasRenderingContext2D,
    W: number,
    H: number,
    o: {
      fundo: string;
      faixa?: string;
      /** setas antes do ícone e depois do texto, com o ângulo de cada uma (como em seta()) */
      antes?: number;
      depois?: number;
      espessura: number;
      vaoSeta: number; // entre a seta e o bloco ícone+texto, em fração de W
      vaoIcone: number; // entre o ícone e o texto
      corSeta: string;
      icone: (cx: number, cy: number) => void;
      iconeL: number;
      titulo: string;
      fsT: number;
      corT: string;
      sub: string;
      fsS: number;
      corS: string;
    },
  ) {
    g.fillStyle = o.fundo;
    g.fillRect(0, 0, W, H);
    const hUtil = o.faixa ? H * 0.92 : H;
    if (o.faixa) {
      g.fillStyle = o.faixa;
      g.fillRect(0, hUtil, W, H - hUtil);
    }
    const s = W * 0.055,
      vaoSeta = W * o.vaoSeta,
      vaoIcone = W * o.vaoIcone,
      cy = hUtil / 2;
    g.font = `800 ${o.fsT}px ${T.fonte}`;
    const lT = g.measureText(o.titulo).width;
    g.font = `600 ${o.fsS}px ${T.fonte}`;
    const lTxt = Math.max(lT, g.measureText(o.sub).width);
    // largura que a seta ocupa: a haste inteira se deitada, só a ponta se em pé
    const lSeta = (ang?: number) =>
      ang === undefined ? 0 : (Math.abs(Math.cos(ang)) > 0.5 ? 2 * s : 1.1 * s) + vaoSeta;
    const total = lSeta(o.antes) + o.iconeL + vaoIcone + lTxt + lSeta(o.depois);
    let x = (W - total) / 2;
    const desenhaSeta = (x0: number, ang: number) =>
      setaTraco(g, x0 + (lSeta(ang) - vaoSeta) / 2, cy, s, ang, o.corSeta, o.espessura);
    if (o.antes !== undefined) {
      desenhaSeta(x, o.antes);
      x += lSeta(o.antes);
    }
    o.icone(x + o.iconeL / 2, cy);
    x += o.iconeL + vaoIcone;
    texto(g, o.titulo, x, cy - o.fsT * 0.42, 800, o.fsT, lTxt, o.corT);
    texto(g, o.sub, x, cy + o.fsS * 1.05, 600, o.fsS, lTxt, o.corS);
    if (o.depois !== undefined) desenhaSeta(x + lTxt + vaoSeta, o.depois);
  }
  const placaAcademiaB = (g: CanvasRenderingContext2D, W: number, H: number) =>
    placaB(g, W, H, {
      fundo: ESCURO,
      faixa: T.acento,
      // ↑ halter ACADEMIA/estacionamento → (pedido do Gustavo, 29/09): em frente e à direita
      antes: -Math.PI / 2,
      // sem farmácia, só a seta em frente (pedido do Gustavo, 26/11)
      depois: farmacia ? 0 : undefined,
      espessura: 0.16,
      vaoSeta: 0.05,
      vaoIcone: 0.055,
      corSeta: "#f4f4f1",
      icone: (cx, cy) => halter(g, cx, cy, H * 0.24, "#f4f4f1"),
      iconeL: H * 0.24 * 2.9,
      titulo: "ACADEMIA",
      fsT: H * 0.34,
      corT: "#f4f4f1",
      sub: "estacionamento",
      fsS: H * 0.19,
      corS: "#c9ccd0",
    });
  const placaFarmaciaB = (g: CanvasRenderingContext2D, W: number, H: number) =>
    placaB(g, W, H, {
      fundo: CLARO,
      antes: Math.PI,
      espessura: 0.21,
      vaoSeta: 0.07,
      vaoIcone: 0.035,
      corSeta: VERDE,
      icone: (cx, cy) => cruz(g, cx, cy, H * 0.5),
      iconeL: H * 0.5,
      titulo: "FARMÁCIA",
      fsT: H * 0.34,
      corT: TXT,
      sub: "vagas na frente da loja",
      fsS: H * 0.2,
      corS: "#4a5157",
    });
  const placaAcademia =
    (sub: string, comSeta: boolean) => (g: CanvasRenderingContext2D, W: number, H: number) => {
      g.fillStyle = ESCURO;
      g.fillRect(0, 0, W, H);
      g.fillStyle = T.acento;
      g.fillRect(0, H - H * 0.08, W, H * 0.08);
      halter(g, H * 0.62, H * 0.46, H * 0.28, "#f4f4f1");
      texto(
        g,
        "ACADEMIA",
        H * 1.25,
        H * 0.34,
        800,
        H * 0.36,
        W - H * (comSeta ? 2.3 : 1.45),
        "#f4f4f1",
      );
      texto(g, sub, H * 1.25, H * 0.7, 600, H * 0.2, W - H * (comSeta ? 2.3 : 1.45), "#c9ccd0");
      if (comSeta) seta(g, W - H * 0.55, H * 0.46, H * 0.3, -Math.PI / 2, "#f4f4f1");
    };
  const placaFarmacia = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = CLARO;
    g.fillRect(0, 0, W, H);
    seta(g, H * 0.5, H / 2, H * 0.28, Math.PI, VERDE);
    cruz(g, H * 1.25, H / 2, H * 0.55);
    texto(g, "FARMÁCIA", H * 1.75, H * 0.36, 800, H * 0.34, W - H * 1.95, TXT);
    texto(g, "vagas na frente da loja", H * 1.75, H * 0.72, 600, H * 0.22, W - H * 1.95, "#4a5157");
  };
  function portal(tipo: "a" | "b" | "c") {
    const Y0 = 0.25,
      Y1 = 0.55,
      yf = Y0 - 0.01; // face da placa, virada para a rua
    if (tipo === "a" || tipo === "c") {
      box(G.lojas, mats.preto, 25.0, Y0, 25.3, Y1, 0, 4.7);
      box(G.lojas, mats.preto, 29.7, Y0, 30.0, Y1, 0, 4.7);
      box(G.lojas, mats.preto, 25.0, Y0, 30.0, Y1, 3.7, 4.7);
    }
    if (tipo === "a") {
      painel(25.3, 29.7, 3.8, 4.6, yf, placaAcademia("estacionamento", true));
      // placa da farmácia pendurada na ponta do lado das vagas da frente
      box(G.lojas, mats.preto, 25.45, Y0 + 0.1, 25.5, Y0 + 0.14, 3.2, 3.7);
      box(G.lojas, mats.preto, 27.55, Y0 + 0.1, 27.6, Y0 + 0.14, 3.2, 3.7);
      painel(25.35, 27.75, 3.25, 3.25 + 2.4 / 3.4, yf, placaFarmacia);
    }
    if (tipo === "b") {
      // bandeira: poste só do lado da divisa, braço sobre a pista, duas placas
      box(G.lojas, mats.preto, 29.6, Y0, 30.0, Y1, 0, 5.3);
      box(G.lojas, mats.preto, 25.4, Y0 + 0.05, 30.0, Y1 - 0.05, 5.0, 5.2);
      for (const x of [25.8, 29.2])
        box(G.lojas, mats.preto, x, Y0 + 0.1, x + 0.05, Y0 + 0.14, farmacia ? 3.4 : 4.15, 5.0);
      // sem farmácia, só a placa da academia (e só os pendurais dela)
      painel(25.6, 29.5, 4.15, 4.95, yf, placaAcademiaB);
      if (farmacia) painel(25.6, 29.5, 3.4, 4.05, yf, placaFarmaciaB);
    }
    if (tipo === "c") {
      // travessa dividida: farmácia à esquerda, do lado das vagas dela; academia à direita
      painel(25.3, 27.1, 3.8, 4.6, yf, (g, W, H) => {
        g.fillStyle = CLARO;
        g.fillRect(0, 0, W, H);
        seta(g, W * 0.14, H * 0.5, H * 0.26, Math.PI, VERDE);
        cruz(g, W * 0.38, H * 0.5, H * 0.5);
        texto(g, "FARMÁCIA", W * 0.55, H * 0.36, 800, H * 0.3, W * 0.42, TXT);
        texto(g, "na frente", W * 0.55, H * 0.7, 600, H * 0.22, W * 0.42, "#4a5157");
      });
      painel(27.1, 29.7, 3.8, 4.6, yf, placaAcademia("estacionamento", true));
      // pintura no piso da entrada: seta e «ACADEMIA», lida de quem entra
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 1024;
      const g = c.getContext("2d")!;
      g.save();
      g.translate(128, 700);
      g.rotate(-Math.PI / 2);
      texto(g, "ACADEMIA", 0, 0, 800, 150, 560, "#f4f4f0", "center");
      g.restore();
      seta(g, 128, 230, 110, -Math.PI / 2, "#f4f4f0");
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 5.6),
        new THREE.MeshStandardMaterial({
          map: t,
          transparent: true,
          alphaTest: 0.3,
          roughness: 0.8,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(27.5, 0.034, -(1.5 + 2.8));
      G.vagas.add(m);
    }
  }
  // o portal é desenhado na entrada do estudo (x 25–30) e anda junto quando a entrada anda
  if (tipoPortal) {
    const n0 = G.lojas.children.length;
    portal(tipoPortal);
    // anda pela borda direita da entrada: com a entrada de 5,50 m (26/11) o poste segue na divisa
    for (const o of G.lojas.children.slice(n0)) o.position.x += fimEntrada - 30;
  }

  // totem no recuo frontal, no vão de 1,8 m entre a última vaga da rua (x 23,2) e a
  // entrada (x 25): farmácia embaixo, academia em cima, marcas genéricas (pedido do
  // Gustavo, 25/09). Perpendicular à rua, com a mesma face dos dois lados, para ler
  // nos dois sentidos. Recuo frontal: a validar na prefeitura.
  // Com a farmácia junto da entrada (recepção à esquerda), o totem vai para a quina
  // esquerda, no lugar da antiga vaga de x 0,8 (x 1,7–2,1, a 1,70 m da divisa e 90 cm
  // da primeira vaga), com as duas faces livres para a rua (pedido do Gustavo, 26/09).
  function totem(naEsquerda = false) {
    const x0 = totemX ?? (naEsquerda ? 1.7 : 23.6),
      x1 = x0 + 0.4,
      y0 = 0.3,
      y1 = 1.9,
      alt = 7.0;
    const zf0 = 0.5,
      zf1 = alt - 0.1,
      larg = y1 - y0 - 0.1; // face útil
    box(G.lojas, mats.preto, x0, y0, x1, y1, 0, alt);
    const W = 320,
      H = Math.round((W * (zf1 - zf0)) / larg);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const cabe = (txt: string, peso: number, max: number, larguraMax: number) => {
      let fs = max;
      g.font = `${peso} ${fs}px ${T.fonte}`;
      const w = g.measureText(txt).width;
      if (w > larguraMax) fs *= larguraMax / w;
      g.font = `${peso} ${fs}px ${T.fonte}`;
      return fs;
    };
    // academia, no topo: painel escuro, halter e nome em branco
    const hA = Math.round(H * 0.27);
    g.fillStyle = "#15181b";
    g.fillRect(0, 0, W, hA);
    g.fillStyle = T.acento;
    g.fillRect(0, hA - 10, W, 10);
    g.fillStyle = "#f4f4f1";
    const cy = hA * 0.36,
      bw = W * 0.5;
    g.fillRect(W / 2 - bw / 2, cy - 7, bw, 14); // barra
    for (const sx of [-1, 1]) {
      g.fillRect(W / 2 + (sx * bw) / 2 - (sx > 0 ? 0 : 26), cy - 42, 26, 84); // anilha
      g.fillRect(W / 2 + sx * (bw / 2 + 26) - (sx > 0 ? 0 : 18), cy - 28, 18, 56);
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    cabe("ACADEMIA", 800, 70, W * 0.86);
    g.fillText("ACADEMIA", W / 2, hA * 0.76);
    // sem farmácia (26/11): o resto do totem segue escuro, com «ACADEMIA» na vertical
    if (!farmacia) {
      g.fillStyle = "#15181b";
      g.fillRect(0, hA, W, H - hA);
      const ya0 = hA + W * 0.12,
        ya1 = H - W * 0.12;
      g.save();
      g.translate(W / 2, (ya0 + ya1) / 2);
      g.rotate(-Math.PI / 2);
      g.fillStyle = "#f4f4f1";
      cabe("ACADEMIA", 800, W * 0.62, (ya1 - ya0) * 0.95);
      g.fillText("ACADEMIA", 0, 4);
      g.restore();
    }
    // farmácia: painel branco, cruz verde no alto e o nome na vertical
    if (farmacia) {
      g.fillStyle = "#fbfbf8";
      g.fillRect(0, hA, W, H - hA);
      const cr = W * 0.62,
        cx0 = (W - cr) / 2,
        cy0 = hA + W * 0.14,
        b3 = cr / 3;
      g.fillStyle = "#1f8a4c";
      g.fillRect(cx0 + b3, cy0, b3, cr);
      g.fillRect(cx0, cy0 + b3, cr, b3);
      const yt0 = cy0 + cr + W * 0.12,
        yt1 = H - W * 0.12;
      g.save();
      g.translate(W / 2, (yt0 + yt1) / 2);
      g.rotate(-Math.PI / 2);
      g.fillStyle = "#1d2226";
      cabe("FARMÁCIA", 800, W * 0.62, (yt1 - yt0) * 0.95);
      g.fillText("FARMÁCIA", 0, 4);
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.4,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.25,
    });
    for (const [x, r] of [
      [x1 + 0.01, Math.PI / 2],
      [x0 - 0.01, -Math.PI / 2],
    ] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, zf1 - zf0), mat);
      m.position.set(x, (zf0 + zf1) / 2, -(y0 + y1) / 2);
      m.rotation.y = r;
      G.lojas.add(m);
    }
  }

  // ---------- andares
  const ESP = 0.2;
  // [a, b]: vidro; zTop: topo da faixa preta de cima (fundo da laje seguinte)
  function andar(grp: THREE.Group, [a, b]: [number, number], lajeZ: number, zTop: number) {
    // borda da laje em preto por fora (tampas em laje, laterais em preto): a faixa
    // clara entre o térreo e a academia, e o «dente» depois da farmácia, sumiam da
    // fachada preta (pedido do Gustavo, 23/09). ExtrudeGeometry: grupo 0 = tampas, 1 = laterais.
    prism(grp, [mats.laje, mats.preto], FP_IN, lajeZ, lajeZ + 0.5);
    box(grp, mats.preto, 3, YF - ESP, XR, YF, lajeZ + 0.5, a);
    box(grp, mats.preto, 3, YF - ESP, XR, YF, b, zTop);
    box(grp, mats.preto, 3, YF - ESP, 3.2, YF, a, b);
    box(grp, mats.preto, XR - 0.2, YF - ESP, XR, YF, a, b);
    box(grp, mats.vidro, 3.2, YF - 0.06, XR - 0.2, YF, a, b, false);
    for (let x = 3.2; x <= XR - 0.19; x += 1.6)
      box(grp, mats.caixilho, x - 0.04, YF - 0.08, x + 0.04, YF + 0.02, a, b, false);
    box(
      grp,
      mats.caixilho,
      3.2,
      YF - 0.08,
      XR - 0.2,
      YF + 0.02,
      (a + b) / 2 - 0.04,
      (a + b) / 2 + 0.04,
      false,
    );
    for (const [xw, dentro, y0, y1] of [
      [XR, -1, YF, FD],
      [3, 1, YF, 36.85],
    ]) {
      const wx0 = dentro > 0 ? xw : xw - ESP,
        wx1 = dentro > 0 ? xw + ESP : xw;
      box(grp, mats.preto, wx0, y0, wx1, y1, lajeZ + 0.5, zTop);
    }
    box(grp, mats.preto, 11.7, FD - ESP, XR, FD, lajeZ + 0.5, zTop);
    box(grp, mats.preto, 3, 36.85 - ESP, 11.7, 36.85, lajeZ + 0.5, zTop);
    box(grp, mats.preto, 11.7, 36.85, 11.9, FD, lajeZ + 0.5, zTop);
  }
  // vidros da academia a 40 cm do piso e 20 cm do teto (pedidos do Gustavo, 26/09: eram
  // 20 cm dos dois lados; depois, mais 20 cm de parede do piso até o vidro):
  // 1º andar, piso +4,50 e teto +8,50; 2º andar, piso +9,00 e teto +13,50. A laje do
  // 2º andar ia de 8,75 a 9,25 e deixava o piso 25 cm acima dos +9,00 das medidas;
  // desceu para 8,50–9,00 (26/09): piso a piso 4,50 em todos os andares.
  const VIDRO_L1: [number, number] = [4.5 + 0.4, 8.5 - 0.2],
    VIDRO_L2: [number, number] = [9.0 + 0.4, 13.5 - 0.2];
  andar(G.l1, VIDRO_L1, 4.0, 9.0);
  // em cima da farmácia, uma chapa branca só, da testeira até a base do vidro do
  // 1º andar (+2,95 a +4,75), cobrindo a borda da laje e a faixa fina da academia
  // só nessa largura (pedidos do Gustavo, 23/09). Frente em y 4,77, 3 cm à frente
  // da faixa da academia para não disputar o pixel. Duas metades, uma por grupo.
  // com a academia recuada, a chapa só existe se a farmácia estiver alinhada à fachada nova
  const farAlinhada = Math.abs(far.y - YF) < 0.01;
  if (farmacia && (!recuada || farAlinhada)) {
    const yc = YF - 0.23;
    box(G.lojas, mats.bandaB, far.x, yc, far.x + far.w, yc + 0.03, 2.95, 3.97, false);
    box(G.l1, mats.bandaB, far.x, yc, far.x + far.w, yc + 0.03, 3.97, VIDRO_L1[0], false);
  }
  // em cima da recepção, uma chapa preta só, no mesmo plano da faixa da academia
  // (frente em y = 4,80): antes eram três peças em profundidades diferentes (faixa
  // da recepção, borda da laje, faixa da academia), com tons diferentes, a borda da
  // laje com serrilhado de sombra e uma fresta clara de 3 cm entre parede e laje.
  // Duas metades para cada uma sumir com o seu grupo.
  // com a academia recuada, a chapa só existe se a recepção estiver alinhada à fachada nova
  if (!recuada || Math.abs(rec.y - YF) < 0.01) {
    const yc = YF - ESP;
    box(G.lojas, mats.preto, rec.x, yc, rec.x + rec.w, yc + 0.04, 3.05, 3.97);
    box(G.l1, mats.preto, rec.x, yc, rec.x + rec.w, yc + 0.04, 3.97, 4.5);
  }
  // academia recuada: o que das lojas fica na frente da fachada vira volume de um
  // andar, com laje própria (+3,97 a +4,30) e platibanda na cor da banda (até +4,75)
  function volumeTerreo(e: typeof rec, banda: THREE.Material, zBanda: number) {
    const x0 = e.x,
      x1 = e.x + e.w,
      y0 = e.y,
      y1 = Math.min(e.y + e.h, YF);
    if (y1 <= y0 + 0.01) return;
    box(G.lojas, mats.laje, x0, y0, x1, y1, 3.97, 4.3);
    box(G.lojas, banda, x0, y0 - 0.23, x1, y0 - 0.2, zBanda, 4.75, false); // frente, à frente da banda da vitrine
    box(G.lojas, banda, x0, y0, x0 + 0.2, y1, 3.97, 4.75);
    box(G.lojas, banda, x1 - 0.2, y0, x1, y1, 3.97, 4.75);
  }
  if (recuada) {
    if (farmacia) volumeTerreo(far, mats.bandaB, 2.95);
    volumeTerreo(rec, mats.preto, 3.05);
  }
  andar(G.l2, VIDRO_L2, 8.5, 13.5);
  prism(G.cob, mats.laje, FP_IN, 13.5, 14.0);
  box(G.cob, mats.preto, 6, YF - 0.1, XR - 3, YF, 13.6, 14.5, false);
  // platibanda em anel, 20 cm, de +13,50 a +14,60 — cobre também a borda da laje de cobertura
  for (let i = 0; i < PROJ.length; i++) {
    const [x0, y0] = PROJ[i],
      [x1, y1] = PROJ[(i + 1) % PROJ.length];
    const nx = -(y1 - y0),
      ny = x1 - x0; // normal para dentro (contorno anti-horário)
    if (Math.abs(y1 - y0) < 1e-6) {
      const a = Math.min(x0, x1),
        b = Math.max(x0, x1);
      box(G.cob, mats.preto, a, ny > 0 ? y0 : y0 - 0.2, b, ny > 0 ? y0 + 0.2 : y0, 13.5, 14.6);
    } else {
      const a = Math.min(y0, y1),
        b = Math.max(y0, y1);
      box(G.cob, mats.preto, nx > 0 ? x0 : x0 - 0.2, a, nx > 0 ? x0 + 0.2 : x0, b, 13.5, 14.6);
    }
  }
  // telhado de zinco em duas águas sobre a laje, cumeeira em x = 15, caimento de 4%, escondido pela platibanda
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
    const agua = (poly: Pt[], zf: (x: number) => number) => {
      const tris = THREE.ShapeUtils.triangulateShape(
        poly.map(([x, y]) => new THREE.Vector2(x, y)),
        [],
      );
      const monta = (ordem: number[]) => {
        const pos: number[] = [],
          uv: number[] = [];
        for (const t of tris)
          for (const k of ordem) {
            const [x, y] = poly[t[k]];
            pos.push(x, zf(x), -y);
            uv.push(x / 2, y / 0.25);
          }
        const g2 = new THREE.BufferGeometry();
        g2.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g2.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g2.computeVertexNormals();
        return g2;
      };
      let geo = monta([0, 1, 2]);
      if (geo.attributes.normal.getY(0) < 0) {
        geo.dispose();
        geo = monta([0, 2, 1]);
      } // face da telha sempre para cima
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      G.cob.add(m);
    };
    const Z0 = 14.05,
      Z1 = 14.5;
    const YT = YF + 0.2;
    agua(
      [
        [3.2, YT],
        [XC, YT],
        [XC, FD - 0.2],
        [11.9, FD - 0.2],
        [11.9, 36.65],
        [3.2, 36.65],
      ],
      (x) => Z0 + ((x - 3.2) / (XC - 3.2)) * (Z1 - Z0),
    );
    agua(
      [
        [XC, YT],
        [XR - 0.2, YT],
        [XR - 0.2, FD - 0.2],
        [XC, FD - 0.2],
      ],
      (x) => Z0 + ((XR - 0.2 - x) / (XR - 0.2 - XC)) * (Z1 - Z0),
    );
    const metal = M(0x9aa1a6, { metalness: 0.6, roughness: 0.4 });
    box(G.cob, metal, XC - 0.25, YT, XC + 0.25, FD - 0.2, Z1 - 0.02, Z1 + 0.05); // cumeeira
    box(G.cob, metal, 3.2, YT, 3.6, 36.65, 14.0, 14.12); // calhas
    box(G.cob, metal, XR - 0.6, YT, XR - 0.2, FD - 0.2, 14.0, 14.12);
  }

  // ---------- cotas em grupos
  const K = {
    terreno: new THREE.Group(),
    recuos: new THREE.Group(),
    alturas: new THREE.Group(),
    ct: new THREE.Group(),
    c1: new THREE.Group(),
    c2: new THREE.Group(),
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
      font = `700 ${fs}px ${T.fonte}`;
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
    g.fillStyle = T.iron0;
    g.globalAlpha = 0.94;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 4;
    g.strokeStyle = T.acento;
    g.stroke();
    g.font = font;
    g.fillStyle = T.off;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(txt, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: t,
        depthTest: false,
        depthWrite: false,
        sizeAttenuation: false,
      }),
    );
    const H = 0.027 * Math.max(0.85, Math.min(esc, 1.15)); // altura fixa na tela
    sp.position.set(x, z, -y);
    sp.scale.set((H * w) / h, H, 1);
    sp.renderOrder = 10;
    grp.add(sp);
  }
  const matLinha = new THREE.LineBasicMaterial({ color: T.iron0 });
  const matRecuo = new THREE.LineDashedMaterial({ color: T.iron0, dashSize: 0.8, gapSize: 0.5 });
  function linha(
    grp: THREE.Group,
    pts: [number, number, number][],
    mat: THREE.LineBasicMaterial = matLinha,
  ) {
    const l = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => new THREE.Vector3(x, z, -y))),
      mat,
    );
    if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
    grp.add(l);
  }
  function cotaH(
    grp: THREE.Group,
    x0: number,
    x1: number,
    y: number,
    z: number,
    txt: string,
    esc = 0.8,
  ) {
    linha(grp, [
      [x0, y, z],
      [x1, y, z],
    ]);
    linha(grp, [
      [x0, y - 0.4, z],
      [x0, y + 0.4, z],
    ]);
    linha(grp, [
      [x1, y - 0.4, z],
      [x1, y + 0.4, z],
    ]);
    rotulo(grp, txt, (x0 + x1) / 2, y, z + 0.5, esc);
  }
  function cotaV(
    grp: THREE.Group,
    y0: number,
    y1: number,
    x: number,
    z: number,
    txt: string,
    esc = 0.8,
  ) {
    linha(grp, [
      [x, y0, z],
      [x, y1, z],
    ]);
    linha(grp, [
      [x - 0.4, y0, z],
      [x + 0.4, y0, z],
    ]);
    linha(grp, [
      [x - 0.4, y1, z],
      [x + 0.4, y1, z],
    ]);
    rotulo(grp, txt, x, (y0 + y1) / 2, z + 0.5, esc);
  }
  function montarCotas() {
    // Terreno
    cotaH(K.terreno, 0, XL, -2, 0.1, metros(XL) + " m", 1);
    if (anexo) {
      // anexo: a divisa nova é mais curta; o lote atual segue até 48,35 em x 30
      cotaV(K.terreno, 0, anexo.fundoDireita, XL + 1.6, 0.1, metros(anexo.fundoDireita) + " m", 1);
      cotaV(
        K.terreno,
        anexo.fundoEsquerda,
        48.35,
        31,
        0.1,
        metros(48.35 - anexo.fundoEsquerda),
        0.7,
      );
      cotaH(K.terreno, 30, XL, anexo.fundoDireita - 2.5, 0.1, "anexo " + metros(XL - 30), 0.7);
    } else cotaV(K.terreno, 0, 48.35, XL + 1.6, 0.1, "48,35 m", 1);
    cotaV(K.terreno, 0, 39.86, -1.6, 0.1, "39,86 m", 1);
    cotaH(K.terreno, 0, 8.7, 38.9, 0.1, "recorte 8,70", 0.7);
    cotaV(K.terreno, 39.86, 48.35, 9.6, 0.1, "8,49", 0.7);
    // Recuos: contorno permitido para os andares + cotas. A lateral direita é a DIVISA − 3 m, não a
    // lateral do prédio: as duas só coincidem quando a academia ocupa até o recuo. No VP2 (terreno
    // +8,5 m, academia +1,5 m) a linha ficava 7 m para dentro e a cota «3,00» media 10 m (03/10).
    const XRR = XL - 3;
    linha(
      K.recuos,
      [
        [0, 5, 0.12],
        [XL, 5, 0.12],
      ],
      matRecuo,
    );
    linha(
      K.recuos,
      [
        [3, 5, 0.12],
        [3, 36.86, 0.12],
        [11.7, 36.86, 0.12],
        [11.7, 45.35, 0.12],
        // anexo: o fundo dele é mais raso (45,17 → 45,00), e o lote atual segue até 48,35 em
        // x 30 — o contorno desce em x 27 (3 m da divisa do degrau) até 3 m do fundo do anexo
        ...((anexo
          ? [
              [27, 45.35, 0.12],
              [27, anexo.fundoEsquerda - 3, 0.12],
              [XRR, anexo.fundoDireita - 3, 0.12],
            ]
          : [[XRR, 45.35, 0.12]]) as [number, number, number][]),
        [XRR, 5, 0.12],
      ],
      matRecuo,
    );
    cotaV(K.recuos, 0, 5, 1.2, 0.12, "recuo frontal 5,00", 0.8);
    cotaH(K.recuos, 0, 3, 31.2, 0.12, "lateral 3,00", 0.75);
    cotaH(K.recuos, XRR, XL, 31.2, 0.12, "lateral 3,00", 0.75);
    cotaV(K.recuos, 45.35, 48.35, 24.5, 0.12, "fundos 3,00", 0.75);
    // onde o prédio está de fato, quando ele fica além do recuo obrigatório (pedido do Gustavo,
    // 03/10): a cota do recuo diz o que a lei exige; esta, o que o projeto usa
    if (XL - XR > 3.01)
      cotaH(K.recuos, XR, XL, 18, 0.12, `prédio a ${metros(XL - XR)} da divisa`, 0.75);
    if (YF > 5.01) cotaV(K.recuos, 0, YF, 2.2, 0.12, `prédio a ${metros(YF)} da rua`, 0.75);
    // Alturas
    linha(K.alturas, [
      [3, YF, 15.0],
      [XR, YF, 15.0],
    ]);
    rotulo(K.alturas, `fachada ${metros(XR - 3)} m`, XC, YF, 15.7, 0.95);
    linha(K.alturas, [
      [27.8 + XA, 2.6, 0],
      [27.8 + XA, 2.6, 14.6],
    ]);
    rotulo(K.alturas, "14,60 m total", 27.8 + XA, 2.6, 15.6, 0.9);
    linha(K.alturas, [
      [XR, YF, 14.6],
      [27.8 + XA, 2.6, 14.6],
    ]);
    for (const [z0, z1, t] of [
      // piso a piso · pé-direito livre (laje de 50 cm; a cobertura fica acima de +13,50)
      [0, 4.5, "térreo 4,50 · livre 4,00"],
      [4.5, 9.0, "1º andar 4,50 · livre 4,00"],
      [9.0, 13.5, "2º andar 4,50 · livre 4,50"],
      [13.5, 14.6, "platibanda 1,10"],
    ] as const) {
      linha(K.alturas, [
        [28.9 + XA, 2.6, z0],
        [28.9 + XA, 2.6, z1],
      ]);
      linha(K.alturas, [
        [28.5 + XA, 2.6, z0],
        [29.3 + XA, 2.6, z0],
      ]);
      linha(K.alturas, [
        [28.5 + XA, 2.6, z1],
        [29.3 + XA, 2.6, z1],
      ]);
      rotulo(K.alturas, t, 30.7 + XA, 2.6, (z0 + z1) / 2, 0.85);
    }
    // academia recuada: a farmácia é volume de um andar só, até o topo da platibanda
    // (+4,75); a cota fica na quina da frente do lado da lateral exposta
    if (farmacia && far.y < YF - 0.01) {
      const xf = rec.x < far.x ? far.x - 0.6 : far.x + far.w + 0.6,
        yf = far.y - 0.3;
      linha(K.alturas, [
        [xf, yf, 0],
        [xf, yf, 4.75],
      ]);
      for (const z of [0, 4.75])
        linha(K.alturas, [
          [xf - 0.4, yf, z],
          [xf + 0.4, yf, z],
        ]);
      rotulo(K.alturas, "farmácia 4,75", xf, yf, 5.5, 0.85);
    }
    // portal da entrada de carros: altura total e vão livre sob a placa mais baixa,
    // por fora do poste, no recuo lateral (pedido do Gustavo, 26/09)
    if (tipoPortal) {
      const [topo, livre] = { a: [4.7, 3.25], b: [5.3, 3.4], c: [4.7, 3.8] }[tipoPortal],
        xp = 30.6 + fimEntrada - 30,
        yp = 0.4;
      linha(K.alturas, [
        [xp, yp, 0],
        [xp, yp, topo],
      ]);
      for (const z of [0, livre, topo])
        linha(K.alturas, [
          [xp - 0.3, yp, z],
          [xp + 0.3, yp, z],
        ]);
      rotulo(K.alturas, `portal ${metros(topo)}`, xp + 1.3, yp, topo + 0.5, 0.8);
      rotulo(K.alturas, `livre ${metros(livre)}`, xp + 1.5, yp, livre / 2, 0.8);
    }
    // Construção — térreo
    // as cotas seguem a loja: a lateral vai por fora, do lado que dá para o lote
    const fora = (e: typeof rec) => (e.x < 5 ? e.x - 2.1 : e.x + e.w + 0.7);
    if (farmacia) {
      cotaH(K.ct, far.x, far.x + far.w, 5.6, 0.15, metros(far.w), 0.7);
      if (farAnexo)
        cotaH(
          K.ct,
          farAnexo.x,
          farAnexo.x + farAnexo.w,
          farAnexo.y + 0.6,
          0.15,
          metros(farAnexo.w),
          0.7,
        );
      cotaV(K.ct, far.y, far.y + far.h, fora(far), 0.15, metros(far.h), 0.7);
      rotulo(
        K.ct,
        `farmácia ${Math.round(areaFarmacia(EL))} m²`,
        far.x + far.w / 2 - 1,
        14.6,
        0.9,
        1,
      );
    }
    cotaH(K.ct, rec.x, rec.x + rec.w, rec.y + 0.6, 0.15, metros(rec.w), 0.7);
    cotaV(K.ct, rec.y, rec.y + rec.h, fora(rec), 0.15, metros(rec.h), 0.7);
    rotulo(
      K.ct,
      `recepção ${Math.round(rec.w * rec.h)} m²`,
      rec.x + 5.83,
      rec.y + rec.h * 0.8,
      0.9,
      1,
    );
    if (rec.y > 5.01) cotaV(K.ct, 5.0, rec.y, rec.x + 1.2, 0.15, "recuo " + metros(rec.y - 5), 0.7);
    // Construção — andares (cotas na própria laje)
    const andarCotas = (grp: THREE.Group, z: number, nome: string) => {
      cotaH(grp, 3, XR, YF + 1, z, metros(XR - 3), 0.8);
      cotaV(grp, YF, FD, XR - 0.8, z, metros(FD - YF), 0.8);
      if (recuada) cotaV(grp, 5, YF, XR - 0.8, z, "recuo " + metros(YF - 5), 0.7);
      cotaH(grp, 3, 11.7, 36.2, z, "recorte 8,70", 0.7);
      cotaV(grp, 36.85, FD, 12.4, z, metros(FD - 36.85), 0.7);
      rotulo(
        grp,
        `${nome} · ${Math.round(areaAndar(YF, XA, FD)).toLocaleString("pt-BR")} m²`,
        XC,
        (YF + FD) / 2 - 1.7,
        z + 0.8,
        1.15,
      );
    };
    andarCotas(K.c1, 4.56, "1º andar");
    andarCotas(K.c2, 9.06, "2º andar");
    // Estacionamento
    rotulo(K.est, "corredor 5,00", 12, 27.35, 0.7, 0.85);
    rotulo(K.est, "corredor 5,00", 16, 41.35, 0.7, 0.85);
    rotulo(
      K.est,
      `entrada ${metros(larguraEntrada)}`,
      entradaDe(EL) + larguraEntrada / 2,
      35.5,
      0.7,
      0.85,
    );
    // vaga-modelo: a penúltima da fileira da rua, que muda de lugar conforme a versão
    const rua = EL.filter((e) => e.type === "vaga" && e.y === 0).sort((a, b) => a.x - b.x);
    const vm = rua.length > 1 ? rua[rua.length - 2] : { x: 21.0, w: 2.2, h: 5 };
    cotaH(K.est, vm.x, vm.x + vm.w, -0.6, 0.1, metros(vm.w), 0.6);
    cotaV(K.est, 0, vm.h, vm.x + vm.w + 0.6, 0.1, metros(vm.h), 0.6);
    // faixas de pedestre: largura × comprimento no meio de cada trecho (pedido do Gustavo, 28/09)
    for (const f of EL.filter((e) => e.type === "pedestre")) {
      const [larg, comp] = f.w < f.h ? [f.w, f.h] : [f.h, f.w];
      rotulo(
        K.est,
        `pedestre ${metros(larg)} × ${metros(comp)}`,
        f.x + f.w / 2,
        f.y + f.h / 2,
        0.7,
        0.7,
      );
    }
    const n = contarVagas(EL);
    const motos = EL.filter((e) => e.type === "moto").length;
    rotulo(
      K.est,
      (n.farmacia
        ? `${n.total} vagas · ${n.farmacia} farmácia · ${n.academia} academia · ${n.travadas} travadas`
        : `${n.total} vagas · ${n.travadas} travadas`) + (motos ? ` · ${motos} motos` : ""),
      // fora do lote, atrás da divisa dos fundos: em y 46,3 a etiqueta cobria a fileira
      // dos fundos e o corredor parecia ter 9,5 m (Gustavo, 29/09)
      12.5,
      51.5,
      0.7,
      0.9,
    );
    const novo = EL.find((e) => e.type === "corredor" && e.y === 9.5);
    if (novo) rotulo(K.est, "corredor 6,35", novo.x + novo.w / 2, novo.y + novo.h / 2, 0.7, 0.85);
  }
  // o canvas só desenha com a Montserrat depois que ela carregou; antes disso sairia na fonte do sistema
  let vivo = true;
  document.fonts
    .load(`700 60px ${T.fonte}`)
    .catch(() => undefined)
    .then(() => {
      if (vivo) montarCotas();
    });

  // ---------- câmera
  const cam = new THREE.PerspectiveCamera(48, largura() / altura(), 0.3, 800);
  const ctr = new OrbitControls(cam, renderer.domElement);
  ctr.target.set(15, 6, -22);
  ctr.maxPolarAngle = Math.PI / 2.06;
  ctr.enableDamping = !reduzMovimento;
  ctr.dampingFactor = 0.07;
  const VIEWS: Record<Vista, [number[], number[]]> = {
    frontal: [
      [17 + extra / 2, 6.5, 46],
      [17 + extra / 2, 7, -12],
    ],
    tres: [
      [52 + extra / 2, 14, 44],
      [13 + extra / 2, 6, -18],
    ],
    aerea: [
      [-26 + extra / 2, 52, 46],
      [15 + extra / 2, 2, -22],
    ],
    planta: [
      [15 + extra / 2, 86, -21.9],
      [15 + extra / 2, 0, -22],
    ],
  };

  const GR: Record<Chave, THREE.Group> = { ...G, ...K };

  // oclusão por rótulo inteiro: some quando o prédio está na frente, nunca corta pela metade
  const OCC: THREE.Object3D[] = [];
  for (const g of [G.l1, G.l2, G.cob])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material !== mats.caixilho && o.material !== mats.vidro)
        OCC.push(o);
    });
  const ray = new THREE.Raycaster(),
    dir = new THREE.Vector3();
  function oclusao() {
    const alvos = OCC.filter((m) => m.parent && m.parent.visible);
    for (const grp of Object.values(K)) {
      if (!grp.visible) continue;
      for (const sp of grp.children) {
        if (!(sp instanceof THREE.Sprite)) continue;
        dir.copy(sp.position).sub(cam.position);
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
    geo: { ...GEO_VILAPRUDENTE, recorte: comMargem(LOTE, 0.6) },
    scene,
    renderer,
    cam,
    ctr,
    esconder: [G.rua, G.vizinhos],
    recortar: [G.grama],
    reaplicar: () => ultimaVis && api.aplicar(ultimaVis),
    far: 800,
  });

  let quadro = 0,
    raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    ctr.update();
    if (++quadro % 6 === 0) oclusao();
    entorno.desenhar();
  };
  if (manual) ctr.enabled = false;
  else loop();

  const interno: CenaInterna | undefined = manual
    ? {
        scene,
        cam,
        renderer,
        sun,
        G,
        carro: (cx, cy) => {
          const g = new THREE.Group();
          scene.add(g);
          carro(cx, cy, false, g);
          return g;
        },
        render: () => renderer.render(scene, cam),
      }
    : undefined;

  const api: Cena = {
    entorno,
    interno,
    objeto: () => scene,
    foto(w, h) {
      // renderiza fora do tamanho da tela e volta: o canvas visível não muda de tamanho no CSS
      const tam = renderer.getSize(new THREE.Vector2());
      const pr = renderer.getPixelRatio();
      const fundo = scene.background;
      scene.background = entorno.ceu; // a foto é só do projeto: o Google não sai do navegador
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
      carrosTravadas.visible = v.travadas;
      ultimaVis = v;
      entorno.ajustar();
    },
    vista(v) {
      const [pos, t] = VIEWS[v];
      const k = Math.min(2.2, Math.max(1, 0.8 / (largura() / altura()))); // tela em pé: afasta a câmera
      cam.position.set(
        t[0] + (pos[0] - t[0]) * k,
        t[1] + (pos[1] - t[1]) * k,
        t[2] + (pos[2] - t[2]) * k,
      );
      ctr.target.set(t[0], t[1], t[2]);
      ctr.update();
    },
    destruir() {
      vivo = false;
      cancelAnimationFrame(raf);
      entorno.destruir();
      ro.disconnect();
      ctr.dispose();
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
