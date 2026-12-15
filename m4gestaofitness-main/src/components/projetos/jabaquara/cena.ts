// Cena 3D do Jabaquara (three.js, sem React): cópia da cena do Mercês só academia
// (src/components/projetos/merces/cena.ts, 07/10), que é a da Vila Prudente, com o terreno da área
// remanescente (Rua dos Marapés) e a laje de sete lados de src/lib/projetos/jabaquara.ts — as
// paredes, a platibanda e o telhado seguem o contorno em vez de caixas alinhadas aos eixos.
// Sem farmácia, sem totem e sem portal. Entorno do levantamento: o córrego Jabaquara na divisa
// esquerda e nos fundos, a área ofertada (a esquina) à direita e a Rua Guian depois dela.
// Os materiais do prédio são o desenho da obra (fachada preta, vidro, zinco); o que é interface
// — rótulos e linhas de cota — é da ÁREA M4: acento verde do registro (MAIL_M4.accent).
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MAIL_M4 } from "@/lib/modules/registry";
import { montarEntorno, type ControleEntorno } from "@/lib/projetos/entornoCena";
import { GEO_JABAQUARA } from "@/lib/projetos/georreferencia";
import { COR_AMARELA, RUA } from "@/lib/projetos/rua";
import {
  contarVagas,
  ehVagaDaFarmacia,
  entradaDe,
  metros,
  type Chave,
  type Elemento,
  type Pt,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/vilaprudente";
import {
  AREA_TERRENO,
  CORREGO_DENTRO,
  CORREGO_FORA,
  DIVISA_CORREGO,
  ELEMENTOS,
  FUNDOS as FUNDOS_PADRAO,
  LOTE,
  OFERTADA,
  PROJECAO as PROJECAO_PADRAO,
  RECUOS,
} from "@/lib/projetos/jabaquara";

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
};

/** Lê um token do :root (--brand-red-bright etc.) para usar dentro do canvas. */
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

/** Recorta o polígono no semiplano x ≤ xc (`esquerda`) ou x ≥ xc. */
function cortaX(p: Pt[], xc: number, esquerda: boolean): Pt[] {
  const f = (q: Pt) => (esquerda ? xc - q[0] : q[0] - xc);
  const out: Pt[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      fa = f(a),
      fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

/** Polígono convexo encolhido `d` metros para dentro (interseção das arestas deslocadas). */
function encolhe(p: Pt[], d: number): Pt[] {
  const n = p.length;
  const linhas = p.map((a, i) => {
    const b = p[(i + 1) % n],
      [nx, ny] = normalDentro(a, b);
    return [
      [a[0] + nx * d, a[1] + ny * d],
      [b[0] + nx * d, b[1] + ny * d],
    ] as [Pt, Pt];
  });
  return linhas.map((l1, i) => {
    const l0 = linhas[(i - 1 + n) % n];
    const [p1, p2] = l0,
      [p3, p4] = l1;
    const den = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
    if (Math.abs(den) < 1e-9) return p3;
    const t = ((p1[0] - p3[0]) * (p3[1] - p4[1]) - (p1[1] - p3[1]) * (p3[0] - p4[0])) / den;
    return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])] as Pt;
  });
}

/**
 * `elementos`: a planta do térreo; o padrão é o estudo atual.
 * `frente`: y da fachada dos andares; `fundos` e `projecao`: o fundo e o contorno da laje.
 */
export function criarCena(
  host: HTMLElement,
  EL: Elemento[] = ELEMENTOS,
  {
    frente: YF = 6.5,
    fundos: FUNDOS = FUNDOS_PADRAO,
    projecao = PROJECAO_PADRAO,
  }: {
    frente?: number;
    fundos?: number;
    projecao?: Pt[];
  } = {},
): Cena {
  const T = {
    acento: MAIL_M4.accent,
    off: token("--brand-off", "#f7f4f0"),
    iron0: token("--iron-0", "#0c0d10"),
    fonte: token("--font-cena-projetos", "sans-serif"),
  };
  const farmacia = false;
  // térreo com o mesmo pé-direito dos andares da academia (Gustavo, 08/10): 4,50 piso a piso,
  // 4,00 livres, as alturas da Vila Prudente. DZ é o que o térreo tem a mais que isso
  const DZ = 0;
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // contorno dos andares; a aresta 0 é a fachada (y = YF), de XF0 a XF1
  const PROJ: Pt[] = projecao;
  const XF0 = PROJ[0][0],
    XF1 = PROJ[1][0],
    XC = (XF0 + XF1) / 2;
  // lajes recuadas 1 cm: se a borda ficar no mesmo plano da parede, as duas faces disputam o pixel
  const FP_IN: Pt[] = PROJ.map((v, i) => {
    const a = normalDentro(PROJ[(i - 1 + PROJ.length) % PROJ.length], v);
    const b = normalDentro(v, PROJ[(i + 1) % PROJ.length]);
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
  sun.target.position.set(15, 0, -26);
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

  /** Faixa de largura `esp` ao longo de a→b, para dentro do contorno, de z0 a z1 (paredes inclinadas). */
  function faixa(
    grp: THREE.Object3D,
    mat: THREE.Material,
    a: Pt,
    b: Pt,
    esp: number,
    z0: number,
    z1: number,
    fora = 0,
  ) {
    const [nx, ny] = normalDentro(a, b);
    const q = (p: Pt, d: number): Pt => [p[0] + nx * d, p[1] + ny * d];
    // anti-horário para o Shape: a, b, b+n, a+n
    return prism(grp, mat, [q(a, -fora), q(b, -fora), q(b, esp - fora), q(a, esp - fora)], z0, z1);
  }

  // ---------- entorno: rua (e calçada), grama, córrego e vizinhos são camadas separadas
  // o canal do córrego Jabaquara: entre a divisa do lote (esquerda e fundos) e a margem de fora
  const CANAL: Pt[] = [
    ...DIVISA_CORREGO,
    ...CORREGO_DENTRO.slice(1),
    ...[...CORREGO_FORA].reverse(),
  ];
  // chão de grama em volta (sem ele os vizinhos flutuavam sobre o céu); fica abaixo do piso do
  // lote para não disputar o pixel com o estacionamento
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
    // do lado do lote, com o canal vazado (senão a grama tampa a água)
    const chao = new THREE.Shape(
      [
        [-100, -0.5],
        [160, -0.5],
        [160, 120],
        [-100, 120],
      ].map(([x, y]) => new THREE.Vector2(x, -y)),
    );
    chao.holes.push(new THREE.Path(CANAL.map(([x, y]) => new THREE.Vector2(x, -y))));
    const gChao = new THREE.ExtrudeGeometry(chao, { depth: 0.06, bevelEnabled: false });
    gChao.rotateX(Math.PI / 2);
    const mChao = new THREE.Mesh(gChao, matGrama);
    mChao.position.y = -0.02;
    mChao.receiveShadow = true;
    G.grama.add(mChao);
    box(G.grama, matGrama, -100, -120, 160, RUA.fim, -0.08, -0.02, false);
  }
  // Rua dos Marapés (via estrutural), no padrão de rua dos projetos (src/lib/projetos/rua.ts):
  // calçada de 3 m de cada lado e pista de 13,20 m, quatro faixas de 3,30, duas em cada mão
  const XA0 = -100,
    XA1 = 160;
  box(G.rua, mats.rua, XA0, RUA.pista[0], XA1, RUA.pista[1], -0.3, -0.06, false);
  box(G.rua, mats.calcada, XA0, RUA.calcadaOposta[0], XA1, RUA.calcadaOposta[1], -0.06, 0.12, false);
  // o padrão de rua (src/lib/projetos/rua.ts): linha dupla amarela no eixo e tracejado branco
  // entre as duas faixas de cada mão
  {
    const amarelo = M(COR_AMARELA, { roughness: 0.8 });
    for (const [y0, y1] of RUA.amarelas) box(G.rua, amarelo, XA0, y0, XA1, y1, -0.05, -0.04, false);
    for (const y of RUA.tracejados)
      for (let x = XA0 + 2; x < XA1; x += 6) box(G.rua, mats.branco, x, y - 0.06, x + 3, y + 0.06, -0.05, -0.04, false);
  }
  // Rua Guian: sai da Marapés depois da área ofertada, na direção da divisa dela (67,6°)
  {
    const a: Pt = [65.93, 7.0],
      b: Pt = [70.51, 18.09];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      L = Math.hypot(dx, dy);
    const u: Pt = [dx / L, dy / L];
    const [nx, ny] = normalDentro(a, b);
    // ponto da linha a + n·d (d: afastamento lateral) que está na altura y da Marapés
    const naY = (d: number, y: number): Pt => {
      const t = (y - a[1] - ny * d) / u[1];
      return [a[0] + nx * d + u[0] * t, y];
    };
    const ponta = (d: number): Pt => [a[0] + nx * d + u[0] * 90, a[1] + ny * d + u[1] * 90];
    // a ofertada fica à esquerda de quem sobe a Guian: a rua é a faixa à direita (d negativo).
    // Cada faixa nasce na Marapés (y0) e não atravessa: antes começava 30 m atrás e as calçadas
    // cruzavam a pista e o terreno do outro lado
    const trecho = (
      mat: THREE.Material,
      d0: number,
      d1: number,
      y0: number,
      z0: number,
      z1: number,
    ) => prism(G.rua, mat, [naY(d0, y0), ponta(d0), ponta(d1), naY(d1, y0)], z0, z1);
    // o mesmo padrão de rua, medido a partir da divisa da ofertada (d negativo = para fora)
    const [P0, P1] = RUA.pista;
    trecho(mats.calcada, RUA.calcadaLote[0], RUA.calcadaLote[1], 0, -0.06, 0.12);
    trecho(mats.rua, P0, P1, -3, -0.3, -0.055);
    trecho(mats.calcada, RUA.calcadaOposta[0], RUA.calcadaOposta[1], 0, -0.06, 0.12);
    const amarelo = M(COR_AMARELA, { roughness: 0.8 });
    for (const [d0, d1] of RUA.amarelas) trecho(amarelo, d0, d1, 0, -0.054, -0.045);
    // calçada da Marapés do lado do lote, aberta onde a pista da Guian entra
    prism(G.rua, mats.calcada, [[-100, -3], naY(P1, -3), naY(P1, 0), [-100, 0]], -0.06, 0.12);
    prism(G.rua, mats.calcada, [naY(P0, -3), [160, -3], [160, 0], naY(P0, 0)], -0.06, 0.12);
  }
  // córrego Jabaquara: canal entre a divisa do lote e a margem de fora, água 1,20 m abaixo
  {
    const agua = M(0x4f6f6a, { roughness: 0.15, metalness: 0.2 });
    const talude = M(0x8a8579, { roughness: 0.95 });
    prism(G.grama, agua, CANAL, -1.3, -1.2);
    // as margens em concreto, de −1,20 até o chão, por dentro do canal (`inverte`: o canal fica à
    // direita de quem percorre a linha)
    const muro = (pts: Pt[], inverte: boolean) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [a, b] = inverte ? [pts[i + 1], pts[i]] : [pts[i], pts[i + 1]];
        faixa(G.grama, talude, a, b, 0.3, -1.2, 0.02);
      }
    };
    muro([...DIVISA_CORREGO, ...CORREGO_DENTRO.slice(1)], false);
    muro(CORREGO_FORA, true);
    // a Marapés passa por cima do córrego (a ponte): a calçada e a pista continuam
  }
  // vizinhos genéricos (sem levantamento do entorno): do outro lado da rua e do córrego
  function viz(x0: number, y0: number, x1: number, y1: number, h: number) {
    box(G.vizinhos, mats.viz, x0, y0, x1, y1, 0, h);
    for (let z = 1.2; z < h - 1; z += 3)
      for (let x = x0 + 1.2; x < x1 - 1.4; x += 3.2)
        box(G.vizinhos, mats.vizJan, x, y0 - 0.06, x + 1.6, y0 + 0.02, z, z + 1.4, false);
  }
  viz(-30, 6, -12, 24, 6.4);
  viz(-4, 46, 14, 60, 5.2);
  viz(20, 52, 40, 64, 7.8);
  viz(-20, -44, -2, RUA.fim - 0.5, 6.2);
  viz(2, -40, 26, RUA.fim - 0.5, 4.6);
  viz(30, -42, 52, RUA.fim - 0.5, 8.4);
  // a área ofertada (a esquina, para a farmácia da Raia): piso e um volume de um andar no recuo
  // de 5 m da Marapés — só para dar a escala; o projeto dela não é deste estudo
  prism(G.vizinhos, mats.piso, OFERTADA, -0.04, 0.01);
  prism(G.vizinhos, mats.viz, encolhe(OFERTADA, 4), 0, 5.5);
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        [...OFERTADA, OFERTADA[0]].map(([x, y]) => new THREE.Vector3(x, 0.03, -y)),
      ),
      new THREE.LineBasicMaterial({ color: 0x8a8f95 }),
    ),
  );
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
      4.0 + DZ,
    );

  // ---------- lojas
  // estrutura preta cheia antes do vidro: nas pontas da fachada da academia e nas quinas da
  // recepção, que segue a academia (Gustavo, 08/10)
  const PONTA = 0.4;
  const rec = EL.find((e) => e.kind === "recepcao")!;
  // vitrineDireita: true envidraça a lateral inteira; um número, só até esse y (o resto é parede)
  function loja(
    e: typeof rec,
    parede: THREE.Material,
    hv: number,
    banda: THREE.Material,
    vitrineFundos = false,
    vitrineDireita: boolean | number = false,
  ) {
    const x0 = e.x,
      y0 = e.y,
      x1 = e.x + e.w,
      y1 = e.y + e.h;
    box(G.lojas, parede, x0, y0 + 0.04, x0 + 0.16, y1, 0, 3.97 + DZ);
    // lateral direita: vidro de y0 até yv, parede no resto
    const yv = vitrineDireita === true ? y1 - 0.16 : vitrineDireita === false ? y0 : vitrineDireita;
    if (yv <= y0) box(G.lojas, parede, x1 - 0.16, y0 + 0.04, x1, y1, 0, 3.97 + DZ);
    else {
      box(G.lojas, banda, x1 - 0.16, y0 + 0.04, x1, y0 + PONTA, 0, hv);
      box(G.lojas, parede, x1 - 0.16, yv, x1, y1, 0, 3.97 + DZ);
      if (yv === y1 - 0.16) box(G.lojas, banda, x1 - 0.16, y1 - PONTA, x1, y1, 0, hv);
      const yv1 = yv === y1 - 0.16 ? y1 - PONTA : yv;
      box(G.lojas, mats.vidro, x1 - 0.06, y0 + PONTA, x1, yv1, 0.05, hv, false);
      box(G.lojas, banda, x1 - 0.05, y0 + 0.04, x1 + 0.03, yv, hv, 3.97 + DZ);
      for (let y = y0 + PONTA; y <= yv1 + 0.01; y += 1.6)
        box(G.lojas, mats.caixilho, x1 - 0.08, y - 0.04, x1 + 0.02, y + 0.04, 0.05, hv, false);
    }
    // quinas: PONTA de estrutura preta antes do vidro, como nas pontas da academia
    box(G.lojas, banda, x0, y0, x0 + PONTA, y0 + 0.16, 0, hv);
    box(G.lojas, banda, x1 - PONTA, y0, x1, y0 + 0.16, 0, hv);
    box(G.lojas, mats.vidro, x0 + PONTA, y0, x1 - PONTA, y0 + 0.06, 0.05, hv, false);
    box(G.lojas, banda, x0, y0 - 0.03, x1, y0 + 0.05, hv, 3.97 + DZ);
    for (let x = x0 + PONTA; x <= x1 - PONTA + 0.01; x += 1.6)
      box(G.lojas, mats.caixilho, x - 0.04, y0 - 0.02, x + 0.04, y0 + 0.08, 0.05, hv, false);
    if (!vitrineFundos) {
      box(G.lojas, parede, x0, y1 - 0.16, x1, y1, 0, 3.97 + DZ);
      return;
    }
    // fundos espelhando a frente: vidro, banda e caixilhos virados para o estacionamento
    box(G.lojas, banda, x0, y1 - 0.16, x0 + PONTA, y1, 0, hv);
    box(G.lojas, banda, x1 - PONTA, y1 - 0.16, x1, y1, 0, hv);
    box(G.lojas, mats.vidro, x0 + PONTA, y1 - 0.06, x1 - PONTA, y1, 0.05, hv, false);
    box(G.lojas, banda, x0, y1 - 0.05, x1, y1 + 0.03, hv, 3.97 + DZ);
    for (let x = x0 + PONTA; x <= x1 - PONTA + 0.01; x += 1.6)
      box(G.lojas, mats.caixilho, x - 0.04, y1 - 0.08, x + 0.04, y1 + 0.02, 0.05, hv, false);
  }
  // a recepção da academia é espelhada: vitrine também para o estacionamento, e sem farmácia a
  // lateral direita também é vidro (pedidos do Gustavo, 23 e 24/09, para a Vila Prudente)
  loja(rec, mats.rec, 3.05 + DZ, mats.preto, true, true);

  // ---------- andares
  const ESP = 0.2;
  // [a, b]: vidro; zTop: topo da faixa preta de cima (fundo da laje seguinte)
  function andar(grp: THREE.Group, [a, b]: [number, number], lajeZ: number, zTop: number) {
    // borda da laje em preto por fora (tampas em laje, laterais em preto).
    // ExtrudeGeometry: grupo 0 = tampas, 1 = laterais.
    prism(grp, [mats.laje, mats.preto], FP_IN, lajeZ, lajeZ + 0.5);
    // fachada da rua (a aresta 0): faixa preta embaixo e em cima, montantes nas pontas, vidro;
    // nas pontas, 40 cm de estrutura antes do vidro (Gustavo, 08/10; era 20)
    box(grp, mats.preto, XF0, YF - ESP, XF1, YF, lajeZ + 0.5, a);
    box(grp, mats.preto, XF0, YF - ESP, XF1, YF, b, zTop);
    box(grp, mats.preto, XF0, YF - ESP, XF0 + PONTA, YF, a, b);
    box(grp, mats.preto, XF1 - PONTA, YF - ESP, XF1, YF, a, b);
    box(grp, mats.vidro, XF0 + PONTA, YF - 0.06, XF1 - PONTA, YF, a, b, false);
    for (let x = XF0 + PONTA; x <= XF1 - PONTA + 0.01; x += 1.6)
      box(grp, mats.caixilho, x - 0.04, YF - 0.08, x + 0.04, YF + 0.02, a, b, false);
    box(
      grp,
      mats.caixilho,
      XF0 + PONTA,
      YF - 0.08,
      XF1 - PONTA,
      YF + 0.02,
      (a + b) / 2 - 0.04,
      (a + b) / 2 + 0.04,
      false,
    );
    // laterais e fundos: parede preta inteira seguindo o contorno da laje (sete arestas)
    for (let i = 1; i < PROJ.length; i++)
      faixa(grp, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], ESP, lajeZ + 0.5, zTop);
  }
  // vidros da academia a 40 cm do piso e 20 cm do teto, como na Vila Prudente
  const VIDRO_L1: [number, number] = [4.5 + DZ + 0.4, 8.5 + DZ - 0.2],
    VIDRO_L2: [number, number] = [9.0 + DZ + 0.4, 13.5 + DZ - 0.2];
  andar(G.l1, VIDRO_L1, 4.0 + DZ, 9.0 + DZ);
  // em cima da recepção, uma chapa preta só, no mesmo plano da faixa da academia; duas metades
  // para cada uma sumir com o seu grupo
  {
    const yc = YF - ESP;
    box(G.lojas, mats.preto, rec.x, yc, rec.x + rec.w, yc + 0.04, 3.05 + DZ, 3.97 + DZ);
    box(G.l1, mats.preto, rec.x, yc, rec.x + rec.w, yc + 0.04, 3.97 + DZ, 4.5 + DZ);
  }
  andar(G.l2, VIDRO_L2, 8.5 + DZ, 13.5 + DZ);
  prism(G.cob, mats.laje, FP_IN, 13.5 + DZ, 14.0 + DZ);
  box(G.cob, mats.preto, XF0 + 3, YF - 0.1, XF1 - 3, YF, 13.6 + DZ, 14.5 + DZ, false);
  // platibanda em anel, 20 cm, de +13,50 a +14,60, seguindo o contorno
  for (let i = 0; i < PROJ.length; i++)
    faixa(G.cob, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], 0.2, 13.5 + DZ, 14.6 + DZ);
  // telhado de zinco em duas águas sobre a laje, cumeeira no meio da fachada, caimento de 4%,
  // escondido pela platibanda; cada água é o contorno cortado na cumeeira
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
    const Z0 = 14.05 + DZ,
      Z1 = 14.5 + DZ;
    const TOPO = encolhe(PROJ, 0.2);
    const xs = TOPO.map((p) => p[0]),
      xMin = Math.min(...xs),
      xMax = Math.max(...xs);
    agua(cortaX(TOPO, XC, true), (x) => Z0 + ((x - xMin) / (XC - xMin)) * (Z1 - Z0));
    agua(cortaX(TOPO, XC, false), (x) => Z0 + ((xMax - x) / (xMax - XC)) * (Z1 - Z0));
    // cumeeira: do y mínimo ao máximo do contorno em x = XC
    const ys = cortaX(cortaX(TOPO, XC + 0.01, true), XC - 0.01, false).map((p) => p[1]);
    const metal = M(0x9aa1a6, { metalness: 0.6, roughness: 0.4 });
    box(G.cob, metal, XC - 0.25, Math.min(...ys), XC + 0.25, Math.max(...ys), Z1 - 0.02, Z1 + 0.05);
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
  function contorno(grp: THREE.Group, pts: Pt[], z: number, mat?: THREE.LineBasicMaterial) {
    linha(
      grp,
      [...pts, pts[0]].map(([x, y]) => [x, y, z] as [number, number, number]),
      mat,
    );
  }
  const m2 = (a: number) => Math.round(a).toLocaleString("pt-BR") + " m²";
  /** Rótulo no meio de uma aresta, empurrado `d` m para fora do contorno anti-horário. */
  function rotuloAresta(grp: THREE.Group, a: Pt, b: Pt, txt: string, d = 1.4, esc = 0.85) {
    const [nx, ny] = normalDentro(a, b);
    rotulo(grp, txt, (a[0] + b[0]) / 2 - nx * d, (a[1] + b[1]) / 2 - ny * d, 0.6, esc);
  }
  function montarCotas() {
    // Terreno: a testada, a divisa com a ofertada, o córrego e as áreas
    const XT = LOTE[1][0];
    cotaH(K.terreno, 0, XT, -2, 0.1, `testada ${metros(XT)} m`, 1);
    rotuloAresta(K.terreno, LOTE[1], LOTE[2], "divisa 31,47 m", 1.6);
    rotulo(K.terreno, "córrego Jabaquara", 2, 34, 0.6, 0.9);
    rotulo(K.terreno, `área remanescente · ${m2(AREA_TERRENO)}`, 22, 22, 0.8, 1.1);
    rotulo(K.terreno, "área ofertada · 687 m² (esquina)", 52, 12, 0.8, 0.9);
    rotulo(K.terreno, "Rua dos Marapés", 18, -7.5, 0.4, 0.9);
    rotulo(K.terreno, "Rua Guian", 79, 30, 0.4, 0.9);
    // Recuos: o contorno permitido para os andares (o lote encolhido 5 m na rua e 3 m no resto)
    linha(
      K.recuos,
      [
        [-2.3, 5, 0.12],
        [LOTE[1][0] + 2.1, 5, 0.12],
      ],
      matRecuo,
    );
    contorno(K.recuos, RECUOS, 0.12, matRecuo);
    cotaV(K.recuos, 0, 5, 0.9, 0.12, "recuo frontal 5,00", 0.8);
    rotuloAresta(K.recuos, RECUOS[1], RECUOS[2], "lateral 3,00", 1.5, 0.75);
    rotuloAresta(K.recuos, RECUOS[9], RECUOS[10], "lateral 3,00", 1.5, 0.75);
    rotuloAresta(K.recuos, RECUOS[4], RECUOS[5], "fundos 3,00", 1.5, 0.75);
    cotaV(K.recuos, 0, YF, XF1 - 1.2, 0.12, `prédio a ${metros(YF)} da rua`, 0.75);
    // Alturas: na quina da frente à direita, por fora da fachada
    const XA = XF1 + 1.0;
    linha(K.alturas, [
      [XF0, YF, 15.0 + DZ],
      [XF1, YF, 15.0 + DZ],
    ]);
    rotulo(K.alturas, `fachada ${metros(XF1 - XF0)} m`, XC, YF, 15.7 + DZ, 0.95);
    linha(K.alturas, [
      [XA, 2.6, 0],
      [XA, 2.6, 14.6 + DZ],
    ]);
    rotulo(K.alturas, `${metros(14.6 + DZ)} m total`, XA, 2.6, 15.6 + DZ, 0.9);
    linha(K.alturas, [
      [XF1, YF, 14.6 + DZ],
      [XA, 2.6, 14.6 + DZ],
    ]);
    for (const [z0, z1, t] of [
      [0, 4.5 + DZ, `térreo ${metros(4.5 + DZ)} · livre ${metros(4.0 + DZ)}`],
      [4.5 + DZ, 9.0 + DZ, "1º andar 4,50 · livre 4,00"],
      [9.0 + DZ, 13.5 + DZ, "2º andar 4,50 · livre 4,50"],
      [13.5 + DZ, 14.6 + DZ, "platibanda 1,10"],
    ] as const) {
      linha(K.alturas, [
        [XA + 1.1, 2.6, z0],
        [XA + 1.1, 2.6, z1],
      ]);
      linha(K.alturas, [
        [XA + 0.7, 2.6, z0],
        [XA + 1.5, 2.6, z0],
      ]);
      linha(K.alturas, [
        [XA + 0.7, 2.6, z1],
        [XA + 1.5, 2.6, z1],
      ]);
      rotulo(K.alturas, t, XA + 2.9, 2.6, (z0 + z1) / 2, 0.85);
    }
    // Construção — térreo: a recepção, quadrada
    cotaH(K.ct, rec.x, rec.x + rec.w, rec.y + 0.6, 0.15, metros(rec.w), 0.7);
    cotaV(K.ct, rec.y, rec.y + rec.h, rec.x + rec.w + 0.6, 0.15, metros(rec.h), 0.7);
    rotulo(
      K.ct,
      `recepção ${Math.round(rec.w * rec.h)} m²`,
      rec.x + rec.w / 2,
      rec.y + rec.h * 0.6,
      0.9,
      1,
    );
    contorno(K.ct, PROJ, 0.12, matRecuo);
    rotulo(K.ct, "projeção dos andares", 22, FUNDOS - 1.2, 0.6, 0.75);
    // Construção — andares (cotas na própria laje)
    const andarCotas = (grp: THREE.Group, z: number, nome: string) => {
      cotaH(grp, XF0, XF1, YF + 1, z, metros(XF1 - XF0), 0.8);
      // a profundidade na vertical do canto mais fundo (no de 7 lados, a reta do fundo inteira)
      const fundo = PROJ.reduce((m, p) => (p[1] > m[1] ? p : m));
      const xFundo =
        PROJ.filter((p) => Math.abs(p[1] - fundo[1]) < 0.01).length > 1 ? 14 : fundo[0];
      cotaV(grp, YF, FUNDOS, xFundo, z, metros(FUNDOS - YF), 0.8);
      // cada aresta além da fachada leva o próprio comprimento, por dentro da laje
      for (let i = 1; i < PROJ.length; i++) {
        const p = PROJ[i],
          q = PROJ[(i + 1) % PROJ.length];
        rotuloAresta(grp, p, q, metros(Math.hypot(q[0] - p[0], q[1] - p[1])), -1.2, 0.75);
      }
      let a = 0;
      for (let i = 0; i < PROJ.length; i++) {
        const [x0, y0] = PROJ[i],
          [x1, y1] = PROJ[(i + 1) % PROJ.length];
        a += x0 * y1 - x1 * y0;
      }
      rotulo(grp, `${nome} · ${m2(Math.abs(a) / 2)}`, 24, (YF + FUNDOS) / 2 - 1.7, z + 0.8, 1.15);
    };
    andarCotas(K.c1, 4.56 + DZ, "1º andar");
    andarCotas(K.c2, 9.06 + DZ, "2º andar");
    // Estacionamento
    for (const c of EL.filter((e) => e.type === "corredor"))
      rotulo(K.est, `corredor ${metros(c.h)}`, c.x + c.w / 2, c.y + c.h / 2, 0.7, 0.85);
    rotulo(K.est, "entrada 5,00", entradaDe(EL) + 2.5, 2.5, 0.7, 0.85);
    // vaga-modelo: a penúltima da fileira da rua
    const rua = EL.filter((e) => e.type === "vaga" && e.y === 0).sort((a, b) => a.x - b.x);
    const vm = rua[rua.length - 2];
    if (vm) {
      cotaH(K.est, vm.x, vm.x + vm.w, -0.6, 0.1, metros(vm.w), 0.6);
      cotaV(K.est, 0, vm.h, vm.x + vm.w + 0.6, 0.1, metros(vm.h), 0.6);
    }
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
    rotulo(K.est, `${n.total} vagas · ${n.rua} na rua`, 26, 42, 0.7, 0.9);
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
  ctr.target.set(15, 6, -26);
  ctr.maxPolarAngle = Math.PI / 2.06;
  ctr.enableDamping = !reduzMovimento;
  ctr.dampingFactor = 0.07;
  const VIEWS: Record<Vista, [number[], number[]]> = {
    frontal: [
      [21, 6.5, 50],
      [21, 7, -14],
    ],
    tres: [
      [62, 16, 44],
      [19, 6, -18],
    ],
    aerea: [
      [-24, 56, 46],
      [21, 2, -22],
    ],
    planta: [
      [24, 104, -21.9],
      [24, 0, -22],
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
    geo: GEO_JABAQUARA,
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
  loop();

  const api: Cena = {
    entorno,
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
