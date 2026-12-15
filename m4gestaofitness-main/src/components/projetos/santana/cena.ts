// Cena 3D de Santana (three.js, sem React): a casca da cena do Jabaquara
// (src/components/projetos/jabaquara/cena.ts), com o terreno de esquina e o relevo de
// src/lib/projetos/santana.ts — a Moreira de Barros subindo até a esquina, a Ramal dos Menezes
// plana, o térreo no nível dela (±0,00) em cima do subsolo (−3,20, entrada pela Moreira no nível da
// calçada) e as paredes de concreto do subsolo onde o chão cai. A academia (27/11) é uma caixa de 10 m:
// térreo com pé-direito duplo atrás do vidro da Moreira, da quina (a porta) e da Ramal, mezanino nos
// fundos e placas solares no telhado, escondidas pela platibanda.
// Os materiais do prédio são o desenho da obra (fachada preta, vidro, zinco); o que é interface
// — rótulos e linhas de cota — é da ÁREA M4: acento verde do registro (MAIL_M4.accent).
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MAIL_M4 } from "@/lib/modules/registry";
import { montarEntorno, type ControleEntorno } from "@/lib/projetos/entornoCena";
import { GEO_SANTANA } from "@/lib/projetos/georreferencia";
import { COR_AMARELA, RUA } from "@/lib/projetos/rua";
import type { Elemento, Pt } from "@/lib/projetos/vilaprudente";
import {
  ALTURA_TOTAL,
  AREA_MEZANINO,
  AREA_SUBSOLO,
  AREA_TERREO,
  AREA_TERRENO,
  CHANFRO,
  ELEMENTOS,
  ELEMENTOS_SUBSOLO,
  ENTRADA_SUBSOLO,
  FAIXA_ESQUINA,
  FRENTE,
  FUNDOS,
  KWP,
  LAJE_MEZANINO,
  LOTE,
  MEZANINO,
  PLACA,
  PLACAS,
  PROJECAO,
  LIVRE_ENTRADA,
  RECUOS,
  RECUOS_ACIMA_10M,
  SUBSOLO,
  X_RAMAL,
  Y_MEZANINO,
  Z_MEZANINO,
  Z_SUBSOLO,
  Z_TELHADO,
  areaRecepcao,
  contarVagas,
  divisaEsquerda,
  elementosDe,
  metros,
  type VersaoSantana,
  xDaCota as PERFIL_X,
  terreno as T,
  type Chave,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/santana";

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

const dentroDe = ([x, y]: Pt, p: Pt[]) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i],
      [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * `terreno`: só o lote vazio, no chão natural, com as curvas de nível — sem prédio, vagas, aterro
 * nem cotas do estudo (/projetos/santana-terreno, para a arquiteta).
 */
export function criarCena(
  host: HTMLElement,
  { terreno = false, versao = "padrao" }: { terreno?: boolean; versao?: VersaoSantana } = {},
): Cena {
  const T_ = {
    acento: MAIL_M4.accent,
    off: token("--brand-off", "#f7f4f0"),
    iron0: token("--iron-0", "#0c0d10"),
    fonte: token("--font-cena-projetos", "sans-serif"),
  };
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EL = elementosDe(versao);
  const YF = FRENTE;
  const PROJ: Pt[] = PROJECAO;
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
  sun.position.set(40, 62, 45);
  sun.target.position.set(-20, 0, -25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -65,
    right: 65,
    top: 70,
    bottom: -60,
    near: 1,
    far: 230,
  });
  sun.shadow.bias = -5e-4;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const G = {
    sub: new THREE.Group(),
    mez: new THREE.Group(),
    cob: new THREE.Group(),
    lojas: new THREE.Group(),
    vagas: new THREE.Group(),
    carros: new THREE.Group(),
    rua: new THREE.Group(),
    grama: new THREE.Group(),
    vizinhos: new THREE.Group(),
  };
  // o mundo é desenhado no sistema da lib (x da ponta baixa para a esquina) e espelhado em x aqui:
  // quem olha o lote da Moreira vê a esquina à ESQUERDA (fotos do Street View, 15/10). As luzes e a
  // câmera ficam fora do espelho; os rótulos (sprites) não espelham o texto
  const mundo = new THREE.Group();
  mundo.scale.x = -1;
  scene.add(mundo);
  Object.values(G).forEach((g) => mundo.add(g));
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
    calcada: M(0xc6c2ba, { side: THREE.DoubleSide }),
    rua: M(0x3d4146, { roughness: 0.97, side: THREE.DoubleSide }),
    concreto: M(0xa9a59d, { roughness: 0.92, side: THREE.DoubleSide }),
    viz: M(0xe6e1d7),
    vizJan: M(0x5d7385, { roughness: 0.35 }),
    rec: M(0x394148),
    guarda: new THREE.MeshPhysicalMaterial({ color: 0x9fb4c2, roughness: 0.05, transmission: 0.5, transparent: true, opacity: 0.45 }),
    placa: M(0x1b2a44, { roughness: 0.25, metalness: 0.55 }),
    drenante: M(0x8e968a, { roughness: 0.95 }),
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
  /** Faixa de largura `esp` ao longo de a→b, para dentro do contorno, de z0 a z1. */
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
    return prism(grp, mat, [q(a, -fora), q(b, -fora), q(b, esp - fora), q(a, esp - fora)], z0, z1);
  }

  /** Superfície que acompanha `z(x, y)` numa malha de `passo` m; `usa` escolhe as células. */
  function relevo(
    grp: THREE.Object3D,
    mat: THREE.Material,
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    passo: number,
    z: (x: number, y: number) => number,
    usa?: (x: number, y: number) => boolean,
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
        const cx = Math.min(x0 + (i + 0.5) * passo, x1),
          cy = Math.min(y0 + (j + 0.5) * passo, y1);
        if (usa && !usa(cx, cy)) continue;
        const a = j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1,
          d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    if (!idx.length) return;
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
      for (let k = i === 0 ? 0 : 1; k <= n; k++)
        amostras.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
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

  // ---------- entorno: o relevo em volta, as duas ruas e os vizinhos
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
  // as duas ruas no padrão de rua dos projetos (src/lib/projetos/rua.ts): calçada de 3 m de cada
  // lado e pista de 13,20 m, quatro faixas de 3,30, duas em cada mão, linha dupla amarela no meio
  // (a Moreira no Street View do Gustavo, 15/10; a Ramal no mesmo padrão, a pedido dele).
  // Moreira ao longo de x, para y < 0; Ramal ao longo de y, para x > 40 (afastamento = x − 40)
  const [PISTA1, PISTA0] = RUA.pista;
  const CALC1 = RUA.fim;
  const R0 = 40 - RUA.calcadaLote[0], // 43: começo da pista da Ramal
    R1 = 40 - RUA.pista[0], // 56,20: fim da pista da Ramal
    R2 = 40 - RUA.fim; // 59,20: fim da calçada de lá
  const naMoreira = (y: number) => y >= CALC1 && y <= 0;
  const naRamal = (x: number, y: number) => x >= 40 && x <= R2 && y >= CALC1;
  // o chão em volta acompanha o relevo; fora do lote e das ruas
  relevo(
    G.grama,
    matGrama,
    [-90, 140],
    [-50, 120],
    1.5,
    (x, y) => T(x, y) - 0.03,
    (x, y) => !naMoreira(y) && !naRamal(x, y) && !dentroDe([x, y], LOTE),
  );
  const meioFio = (pts: Pt[]) =>
    cortina(G.rua, mats.calcada, pts, (x, y) => T(x, y) - 0.15, (x, y) => T(x, y), 2);
  const amarelo = M(COR_AMARELA, { roughness: 0.8, side: THREE.DoubleSide });
  const foraDaRamal = (x: number) => x < R0 || x > R1;
  // Moreira de Barros (via estrutural), subindo para a esquina; a calçada do lado do lote abre
  // onde a pista da Ramal entra
  relevo(G.rua, mats.rua, [-90, 140], [PISTA1, PISTA0], 1, (x, y) => T(x, y) - 0.15);
  relevo(G.rua, mats.calcada, [-90, 140], RUA.calcadaOposta, 1, (x, y) => T(x, y));
  relevo(G.rua, mats.calcada, [-90, 140], RUA.calcadaLote, 1, (x, y) => T(x, y), foraDaRamal);
  meioFio([[-90, PISTA1], [140, PISTA1]]);
  meioFio([[-90, PISTA0], [R0, PISTA0]]);
  meioFio([[R1, PISTA0], [140, PISTA0]]);
  for (const faixaY of RUA.amarelas)
    relevo(G.rua, amarelo, [-90, 140], faixaY, 2, (a, b) => T(a, b) - 0.13, foraDaRamal);
  for (const yf of RUA.tracejados)
    for (let x = -88; x < 140; x += 6)
      relevo(G.rua, mats.branco, [x, x + 3], [yf - 0.06, yf + 0.06], 3, (a, b) => T(a, b) - 0.13);
  // Ramal dos Menezes (local, plana), nascendo na Moreira e seguindo pelo lado direito do lote
  relevo(G.rua, mats.rua, [R0, R1], [PISTA0, 120], 1, (x, y) => T(x, y) - 0.15);
  relevo(G.rua, mats.calcada, [40, R0], [0, 120], 1, (x, y) => T(x, y));
  relevo(G.rua, mats.calcada, [R1, R2], [0, 120], 1, (x, y) => T(x, y));
  meioFio([[R0, PISTA0], [R0, 120]]);
  meioFio([[R1, PISTA0], [R1, 120]]);
  for (const [d0, d1] of RUA.amarelas)
    relevo(G.rua, amarelo, [40 - d1, 40 - d0], [0, 120], 2, (a, b) => T(a, b) - 0.13);
  for (const d of RUA.tracejados)
    for (let y = 2; y < 120; y += 6)
      relevo(G.rua, mats.branco, [40 - d - 0.06, 40 - d + 0.06], [y, y + 3], 3, (a, b) => T(a, b) - 0.13);

  // vizinhos genéricos (sem levantamento do entorno), assentados no relevo
  function viz(x0: number, y0: number, x1: number, y1: number, h: number) {
    const zs = [T(x0, y0), T(x1, y0), T(x0, y1), T(x1, y1)];
    const zb = Math.min(...zs) - 0.5,
      zt = Math.max(...zs) + h;
    box(G.vizinhos, mats.viz, x0, y0, x1, y1, zb, zt);
    for (let z = Math.max(...zs) + 1.2; z < zt - 1; z += 3)
      for (let x = x0 + 1.2; x < x1 - 1.4; x += 3.2)
        box(G.vizinhos, mats.vizJan, x, y0 - 0.06, x + 1.6, y0 + 0.02, z, z + 1.4, false);
  }
  viz(-18, 4, -3, 22, 6.4);
  viz(-16, 28, -2, 46, 8.2);
  viz(4, 54, 22, 68, 6.0);
  viz(24, 55, 38, 66, 7.4);
  viz(-30, -44, -10, CALC1 - 0.5, 9.6);
  viz(-6, -40, 16, CALC1 - 0.5, 5.2);
  viz(20, -42, 40, CALC1 - 0.5, 7.8);
  viz(R2 + 1, 6, R2 + 17, 24, 6.6);
  viz(R2 + 1, 30, R2 + 19, 48, 18.0);

  // ---------- o lote: recuos em jardim, entrada do subsolo, praça da esquina e o térreo
  const base = new THREE.Group();
  mundo.add(base);
  const XQ = X_RAMAL - CHANFRO; // onde começa a quina cortada (e a praça da esquina)
  const ZS = Z_SUBSOLO;
  const [XE0, XE1] = ENTRADA_SUBSOLO;
  const naEntrada = (x: number) => x > XE0 && x < XE1;
  // versão «ramal»: vagas de frente na Moreira, no recuo da descida, cada uma num patamar
  const vagasMoreira = EL.filter((e) => e.type === "vaga" && e.y === 0);
  const naVagaMoreira = (x: number) => vagasMoreira.some((v) => x > v.x && x < v.x + v.w);
  // recuo da Moreira: jardim no chão natural (a área permeável), menos a entrada do subsolo
  relevo(
    base,
    matGrama,
    [0, XQ],
    [0, 5],
    0.5,
    (x, y) => T(x, y),
    (x, y) => x >= divisaEsquerda(y) && !naEntrada(x) && !naVagaMoreira(x),
  );
  // a entrada do subsolo: o piso sai da calçada e chega em −3,20 na parede (a calçada passa nessa cota
  // no eixo dela, então é quase plano), com muretas dos lados até o chão
  const entradaZ = (x: number, y: number) => T(x, 0) + (ZS - T(x, 0)) * Math.min(1, Math.max(0, y / 5));
  relevo(base, mats.corredor, [XE0, XE1], [0, 5], 0.25, entradaZ);
  for (const x of [XE0, XE1]) cortina(base, mats.concreto, [[x, 0], [x, 5]], entradaZ, (a, b) => Math.max(T(a, b), entradaZ(a, b) + 0.9), 0.5);
  // praça da esquina: um patamar no nível do térreo, com degrau de borda para as calçadas, e a
  // rampa no eixo da faixa da esquina — da calçada (40; 0) até a linha dos 5 m do recuo
  const [RA, RD] = FAIXA_ESQUINA;
  const RL = Math.hypot(RD[0] - RA[0], RD[1] - RA[1]);
  const ru: Pt = [(RD[0] - RA[0]) / RL, (RD[1] - RA[1]) / RL];
  const RAMPA = (5 - RA[1]) / ru[1]; // comprimento até y = 5
  const MEIA = 0.85; // meia largura da rampa
  const rampaT = (x: number, y: number) => (x - RA[0]) * ru[0] + (y - RA[1]) * ru[1];
  const rampaZ = (x: number, y: number) =>
    T(RA[0], RA[1]) * (1 - Math.min(1, Math.max(0, rampaT(x, y)) / RAMPA));
  const naRampa = (x: number, y: number) =>
    Math.abs((x - RA[0]) * -ru[1] + (y - RA[1]) * ru[0]) <= MEIA &&
    rampaT(x, y) >= -0.5 &&
    rampaT(x, y) <= RAMPA;
  const praca = (x: number, y: number) => (naRampa(x, y) ? rampaZ(x, y) : 0);
  relevo(base, mats.calcada, [XQ, 40], [0, 5], 0.2, praca);
  cortina(base, mats.concreto, [[XQ, 0], [XQ, 5]], (x, y) => T(x, y), praca);
  // degrau de borda do patamar para as calçadas da Moreira e da Ramal
  cortina(base, mats.concreto, [[XQ, 0], [40, 0]], (x, y) => T(x, y), (x, y) => praca(x, y + 0.01), 0.2);
  cortina(base, mats.concreto, [[40, 0], [40, 5 + CHANFRO]], (x, y) => T(x, y), (x, y) => (y < 5 ? praca(x - 0.01, y) : 0), 0.2);
  // as laterais da rampa, do piso dela até o patamar
  for (const lado of [-1, 1]) {
    const o: Pt = [-ru[1] * MEIA * lado, ru[0] * MEIA * lado];
    cortina(
      base,
      mats.concreto,
      [
        [RA[0] + o[0], RA[1] + o[1]],
        [RA[0] + o[0] + ru[0] * RAMPA, RA[1] + o[1] + ru[1] * RAMPA],
      ],
      rampaZ,
      () => 0,
      0.2,
    );
  }
  // o patamar continua no recuo da Ramal na frente da porta (até o fim da quina); depois, jardim
  const XS = SUBSOLO[1][0];
  const YP = 5 + CHANFRO;
  prism(base, mats.calcada, [[XS, 5], [40, 5], [40, YP], [XS, YP]], -0.3, 0.01);
  cortina(base, mats.concreto, [[XS, YP], [40, YP]], (x, y) => T(x, y), () => 0, 0.2);
  // (na versão «ramal», o jardim abre espaço para as vagas de frente para a rua)
  const vagasRamal = EL.filter((e) => e.type === "vaga" && e.x === X_RAMAL);
  const naVagaRamal = (y: number) => vagasRamal.some((v) => y > v.y && y < v.y + v.h);
  relevo(base, matGrama, [XS, 40], [YP, 50], 0.5, (x, y) => T(x, y), (_x, y) => !naVagaRamal(y));
  // o térreo (±0,00): a laje em cima do subsolo é do pavimento térreo (some com ele, e o subsolo aparece)
  const lb = (y: number) => divisaEsquerda(y);
  prism(G.lojas, mats.piso, SUBSOLO, -0.3, 0.01);
  // as paredes do subsolo, do mais baixo entre o chão natural e o piso dele até o térreo (ou até o
  // chão, onde ele fica acima): na ponta baixa ficam à vista, acima da rua. Na frente, a porta da
  // entrada com a viga em cima
  const zBaixo = (x: number, y: number) => Math.min(T(x, y), ZS - 0.2);
  const zAlto = (x: number, y: number) => Math.max(T(x, y), 0);
  cortina(base, mats.concreto, [[lb(5), 5], [XE0, 5]], zBaixo, zAlto);
  cortina(base, mats.concreto, [[XE1, 5], [XS, 5]], zBaixo, zAlto);
  cortina(base, mats.concreto, [[XE0, 5], [XE1, 5]], () => ZS + LIVRE_ENTRADA, () => 0, 0.5);
  cortina(base, mats.concreto, [[lb(5), 5], [14, 50]], zBaixo, zAlto);
  cortina(base, mats.concreto, [[14, 50], [XS, 50]], zBaixo, zAlto);
  cortina(base, mats.concreto, [[XS, 5], [XS, 50]], () => ZS - 0.2, zAlto);
  // o piso do subsolo
  prism(G.sub, mats.piso, SUBSOLO, ZS - 0.2, ZS);
  // só o terreno: nada do estudo no lote, o chão natural com as curvas de nível de metro em metro
  if (terreno) {
    base.visible = false;
    const natural = new THREE.Group();
    mundo.add(natural);
    // passa 1,5 m da divisa do vizinho para dentro do chão em volta: sem isso, a malha de fora (que
    // pula as células do lote) deixa frestas de céu ao longo da divisa inclinada
    relevo(natural, matGrama, [-2, 40], [0, 50], 0.4, (x, y) => T(x, y) + 0.005, (x) => x >= -2);
    // T sobe em x pelo perfil da Moreira e 0,03 por metro em y: cada curva sai do perfil invertido
    const matCurva = new THREE.LineBasicMaterial({ color: 0x3d4a2c });
    for (let c = 743; c <= 750; c++) {
      const pts: THREE.Vector3[] = [];
      for (let y = 0; y <= 50; y += 0.5) {
        const x = PERFIL_X(c - 0.03 * y);
        if (dentroDe([x, y], LOTE)) pts.push(new THREE.Vector3(x, T(x, y) + 0.05, -y));
      }
      if (pts.length > 1) natural.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), matCurva));
    }
  }
  // contorno do lote, no chão: no talude e na praça da frente, no térreo do resto
  {
    const zc = (x: number, y: number) =>
      terreno
        ? T(x, y) + 0.06
        : (y < 5 ? (x >= XQ ? praca(x, y) : T(x, y)) : x >= XS - 0.01 ? (y < YP ? 0 : T(x, y)) : Math.max(T(x, y), 0)) + 0.04;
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
    mundo.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x2b3137 }),
      ),
    );
  }

  // ---------- estacionamento (só no subsolo)
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cores = [0xf2f2f2, 0xb9bdc1, 0x2b2e33, 0x8f969c, 0xb3261e, 0x1f4e8c, 0x5b6770];
  const matRoda = M(0x141414),
    matCabine = M(0x1d2831, { roughness: 0.12, metalness: 0.5 });
  const geoRoda = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12);
  function carro(grp: THREE.Group, cx: number, cy: number, deitado = false, z = 0) {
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
    g.position.set(cx, z + 0.02, -cy);
    if (deitado) g.rotation.y = Math.PI / 2;
    grp.add(g);
  }
  const logo = (desenho: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    desenho(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, roughness: 0.8 });
  };
  // vaga da academia: halter branco num disco escuro
  const matLogoAcademia = logo((g) => {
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
  });
  /** Corredores, faixas de pedestre e vagas (com carro em ~2/3 delas) de uma lista de elementos. */
  function estacionamento(els: Elemento[], grpVagas: (e: Elemento) => THREE.Group) {
    for (const e of els)
      if (e.type === "corredor" || e.type === "acesso")
        box(grpVagas(e), mats.corredor, e.x, e.y, e.x + e.w, e.y + e.h, 0.012, 0.02, false);
    for (const s of els.filter((e) => e.type === "vaga")) {
      const gv = grpVagas(s);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), matLogoAcademia);
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.x + s.w / 2, 0.033, -(s.y + s.h / 2));
      m.receiveShadow = true;
      gv.add(m);
      // vaga deitada (mais larga que funda) entra pela lateral: faixas em cima e embaixo
      if (s.w > s.h) {
        box(gv, mats.faixa, s.x, s.y, s.x + s.w, s.y + 0.1, 0.02, 0.03, false);
        box(gv, mats.faixa, s.x, s.y + s.h - 0.1, s.x + s.w, s.y + s.h, 0.02, 0.03, false);
      } else {
        box(gv, mats.faixa, s.x, s.y, s.x + 0.1, s.y + s.h, 0.02, 0.03, false);
        box(gv, mats.faixa, s.x + s.w - 0.1, s.y, s.x + s.w, s.y + s.h, 0.02, 0.03, false);
      }
      if (rnd() < 0.68) carro(G.carros, s.x + s.w / 2, s.y + s.h / 2, s.w > s.h, gv.position.y);
    }
  }
  // o subsolo: piso, vagas e corredores em −3,20; pilares e núcleo até o fundo da laje do térreo
  {
    const g = new THREE.Group();
    g.position.y = ZS;
    G.sub.add(g);
    estacionamento(ELEMENTOS_SUBSOLO, () => g);
    for (const p of ELEMENTOS_SUBSOLO.filter((e) => e.type === "pilar"))
      box(G.sub, mats.pilar, p.x, p.y, p.x + p.w, p.y + p.h, ZS, -0.3);
    for (const n of ELEMENTOS_SUBSOLO.filter((e) => e.type === "ambiente"))
      box(G.sub, mats.preto, n.x, n.y, n.x + n.w, n.y + n.h, ZS, -0.3);
  }
  // versão «ramal»: as vagas de frente para a Ramal, cada uma num patamar de piso drenante no nível da
  // calçada em frente a ela (a Ramal é quase plana: os patamares quase não variam)
  for (const v of [...vagasRamal, ...vagasMoreira]) {
    const z = v.y === 0 ? T(v.x + v.w / 2, 0) : T(40, v.y + v.h / 2);
    const zb = Math.min(T(v.x, v.y), T(v.x + v.w, v.y), T(v.x, v.y + v.h), T(v.x + v.w, v.y + v.h)) - 0.3;
    box(base, mats.drenante, v.x, v.y, v.x + v.w, v.y + v.h, zb, z);
    const g = new THREE.Group();
    g.position.y = z;
    G.vagas.add(g);
    estacionamento([v], () => g);
  }
  // faixa zebrada da esquina até a porta na quina, em diagonal, subindo a praça
  {
    const [a, b] = FAIXA_ESQUINA;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const perp: Pt = [d[1], -d[0]];
    const ang = Math.atan2(perp[1], perp[0]);
    const zDe = (x: number, y: number) => (y < 5 ? praca(x, y) : 0);
    for (let t = 0.4; t + 0.2 <= L - 0.6; t += 0.8) {
      const x = a[0] + d[0] * t,
        y = a[1] + d[1] * t;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.012, 0.4), mats.zebra);
      m.position.set(x, zDe(x, y) + 0.04, -y);
      m.rotation.y = ang;
      m.receiveShadow = true;
      G.vagas.add(m);
    }
  }

  // ---------- térreo: pilares, recepção, núcleo e a casca do prédio (fachadas até a platibanda)
  const rec = EL.find((e) => e.kind === "recepcao")!;
  const nucleo = EL.find((e) => e.kind === "nucleo")!;
  for (const p of EL.filter((e) => e.type === "pilar"))
    box(G.lojas, mats.pilar, p.x - 0.012, p.y - 0.012, p.x + p.w + 0.012, p.y + p.h + 0.012, 0, Z_TELHADO);
  // o núcleo (escada e elevador) sobe do subsolo até a cobertura
  box(G.lojas, mats.preto, nucleo.x, nucleo.y, nucleo.x + nucleo.w, nucleo.y + nucleo.h, 0, Z_TELHADO);
  // a recepção: divisórias de vidro de 3 m para o salão, balcão escuro
  {
    const x0 = rec.x,
      y1 = rec.y + rec.h;
    box(G.lojas, mats.vidro, x0, YF + 0.2, x0 + 0.06, y1, 0.05, 3.0, false);
    box(G.lojas, mats.vidro, x0, y1 - 0.06, nucleo.x, y1, 0.05, 3.0, false);
    box(G.lojas, mats.caixilho, x0, YF + 0.2, x0 + 0.08, y1, 2.95, 3.05, false);
    box(G.lojas, mats.rec, x0 + 1.2, y1 - 3.2, x0 + 5.6, y1 - 2.4, 0, 1.1);
  }

  const PONTA = 0.4;
  /** Vidro com caixilhos de a→b (na face de fora da aresta), de z0 a z1. */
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
  const ESP = 0.2;
  /** Fachada de vidro na aresta a→b: faixas pretas embaixo e em cima, 40 cm de estrutura nas pontas. */
  function fachada(grp: THREE.Group, a: Pt, b: Pt, [za, zb]: [number, number], z0: number, zTop: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const em = (t: number): Pt => [a[0] + u[0] * t, a[1] + u[1] * t];
    faixa(grp, mats.preto, a, b, ESP, z0, za);
    faixa(grp, mats.preto, a, b, ESP, zb, zTop);
    faixa(grp, mats.preto, a, em(PONTA), ESP, za, zb);
    faixa(grp, mats.preto, em(L - PONTA), b, ESP, za, zb);
    vidroAresta(grp, em(PONTA), em(L - PONTA), za, zb);
    // travessas na altura do mezanino e no meio de cada metade
    for (const z of [Z_MEZANINO - 0.15, Z_MEZANINO / 2, (Z_MEZANINO + zb) / 2])
      faixa(grp, mats.caixilho, em(PONTA), em(L - PONTA), 0.1, z - 0.04, z + 0.04, 0.02);
  }
  // vidro do piso ao telhado na Moreira, na quina (a porta) e na Ramal; vizinho e fundos em parede
  const VIDRO: [number, number] = [0.1, Z_TELHADO - 0.3];
  for (let i = 0; i < 3; i++) fachada(G.lojas, PROJ[i], PROJ[i + 1], VIDRO, 0, ALTURA_TOTAL);
  for (let i = 3; i < PROJ.length; i++) faixa(G.lojas, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], ESP, 0, ALTURA_TOTAL);
  // a porta: marquise preta em cima da quina
  {
    const [A, B] = [PROJ[1], PROJ[2]];
    faixa(G.lojas, mats.preto, A, B, 1.6, 3.0, 3.25, 1.4);
  }
  // letreiro da academia na platibanda das duas ruas (caixa preta, sem marca)
  box(G.cob, mats.preto, XF0 + 3, YF - 0.1, XF1 - 3, YF, Z_TELHADO + 0.1, ALTURA_TOTAL - 0.1, false);
  box(G.cob, mats.preto, X_RAMAL, YF + CHANFRO + 3, X_RAMAL + 0.1, FUNDOS - 3, Z_TELHADO + 0.1, ALTURA_TOTAL - 0.1, false);

  // ---------- mezanino: laje nos fundos, guarda-corpo de vidro na borda aberta
  {
    const MZ = encolhe(MEZANINO, 0.21);
    prism(G.mez, [mats.laje, mats.preto], MZ, Z_MEZANINO - LAJE_MEZANINO, Z_MEZANINO);
    const [a, b] = [MZ[0], MZ[1]];
    box(G.mez, mats.guarda, a[0], a[1] - 0.03, b[0], a[1] + 0.03, Z_MEZANINO, Z_MEZANINO + 1.1, false);
    box(G.mez, mats.caixilho, a[0], a[1] - 0.04, b[0], a[1] + 0.04, Z_MEZANINO + 1.08, Z_MEZANINO + 1.14, false);
    // escada do salão até o mezanino, encostada no vizinho
    const xe = lb(Y_MEZANINO) + 1.2;
    for (let i = 0; i < 15; i++) {
      const y0 = Y_MEZANINO - 0.3 * (i + 1);
      box(G.mez, mats.preto, xe, y0, xe + 1.5, y0 + 0.3, 0, Z_MEZANINO - 0.3 * i);
    }
  }

  // ---------- cobertura: telhado de zinco em duas águas (4%), escondido pela platibanda, com as placas
  const TOPO = encolhe(PROJ, 0.2);
  const xsT = TOPO.map((p) => p[0]),
    xMinT = Math.min(...xsT),
    xMaxT = Math.max(...xsT);
  const Z0 = Z_TELHADO + 0.05,
    Z1 = Z_TELHADO + 0.5;
  const telhadoZ = (x: number) =>
    x <= XC ? Z0 + ((x - xMinT) / (XC - xMinT)) * (Z1 - Z0) : Z0 + ((xMaxT - x) / (xMaxT - XC)) * (Z1 - Z0);
  prism(G.cob, mats.laje, FP_IN, Z_TELHADO - 0.5, Z_TELHADO);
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
    const agua = (poly: Pt[]) => {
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
            pos.push(x, telhadoZ(x), -y);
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
      }
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      G.cob.add(m);
    };
    agua(cortaX(TOPO, XC, true));
    agua(cortaX(TOPO, XC, false));
    const ys = cortaX(cortaX(TOPO, XC + 0.01, true), XC - 0.01, false).map((p) => p[1]);
    const metal = M(0x9aa1a6, { metalness: 0.6, roughness: 0.4 });
    box(G.cob, metal, XC - 0.25, Math.min(...ys), XC + 0.25, Math.max(...ys), Z1 - 0.02, Z1 + 0.05);
  }
  // as placas solares, uma por uma, deitadas no telhado (InstancedMesh: são centenas)
  {
    const geo = new THREE.BoxGeometry(PLACA.x - 0.04, 0.04, PLACA.y - 0.04);
    const inst = new THREE.InstancedMesh(geo, mats.placa, PLACAS.length);
    const m4 = new THREE.Matrix4();
    PLACAS.forEach(([x, y], i) => {
      const cx = x + PLACA.x / 2;
      m4.makeTranslation(cx, telhadoZ(cx) + 0.18, -(y + PLACA.y / 2));
      inst.setMatrixAt(i, m4);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    G.cob.add(inst);
  }
  // a platibanda, em volta de tudo
  for (let i = 0; i < PROJ.length; i++)
    faixa(G.cob, mats.preto, PROJ[i], PROJ[(i + 1) % PROJ.length], 0.2, Z_TELHADO, ALTURA_TOTAL);

  // ---------- cotas em grupos
  const K = {
    terreno: new THREE.Group(),
    recuos: new THREE.Group(),
    alturas: new THREE.Group(),
    cs: new THREE.Group(),
    ct: new THREE.Group(),
    cm: new THREE.Group(),
    est: new THREE.Group(),
  };
  for (const g of Object.values(K)) {
    g.visible = false;
    mundo.add(g);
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
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, sizeAttenuation: false }),
    );
    const H = 0.027 * Math.max(0.85, Math.min(esc, 1.15)); // altura fixa na tela
    sp.position.set(x, z, -y);
    sp.scale.set((H * w) / h, H, 1);
    sp.renderOrder = 10;
    grp.add(sp);
  }
  const matLinha = new THREE.LineBasicMaterial({ color: T_.iron0 });
  const matRecuo = new THREE.LineDashedMaterial({ color: T_.iron0, dashSize: 0.8, gapSize: 0.5 });
  function linha(grp: THREE.Group, pts: [number, number, number][], mat: THREE.LineBasicMaterial = matLinha) {
    const l = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => new THREE.Vector3(x, z, -y))),
      mat,
    );
    if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
    grp.add(l);
  }
  function cotaH(grp: THREE.Group, x0: number, x1: number, y: number, z: number, txt: string, esc = 0.8) {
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
  function cotaV(grp: THREE.Group, y0: number, y1: number, x: number, z: number, txt: string, esc = 0.8) {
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
  const cota = (z: number) => (z + 749.3).toFixed(1).replace(".", ",");
  /** Rótulo no meio de uma aresta, empurrado `d` m para fora do contorno anti-horário. */
  function rotuloAresta(grp: THREE.Group, a: Pt, b: Pt, txt: string, d = 1.4, esc = 0.85, z = 0.6) {
    const [nx, ny] = normalDentro(a, b);
    rotulo(grp, txt, (a[0] + b[0]) / 2 - nx * d, (a[1] + b[1]) / 2 - ny * d, z, esc);
  }
  function montarCotas() {
    // Terreno: as quatro divisas, a área, os nomes das ruas e o declive da Moreira
    linha(K.terreno, [
      [0, -1.5, T(0, -1.5) + 0.25],
      [40, -1.5, T(40, -1.5) + 0.25],
    ]);
    rotulo(K.terreno, "testada 40,00 m", 20, -1.5, T(20, -1.5) + 0.9, 1);
    rotuloAresta(K.terreno, LOTE[1], LOTE[2], "Ramal · 50,00 m", 1.6, 0.85, 0.8);
    rotuloAresta(K.terreno, LOTE[2], LOTE[3], "fundos 26,00 m", 1.4, 0.85, 1.2);
    rotulo(K.terreno, `vizinho ${metros(Math.hypot(14, 50))} m`, lb(42) - 4, 42, T(lb(42) - 4, 42) + 1, 0.85);
    rotulo(K.terreno, `matrícula 128.112 · ${m2(AREA_TERRENO)}`, 68, 30, T(68, 30) + 1.2, 1.1);
    rotulo(K.terreno, "R. Cons. Moreira de Barros · sobe 15%", 14, -7.5, T(14, -7.5) + 0.6, 0.9);
    rotulo(K.terreno, "R. Ramal dos Menezes", 40 - RUA.meio, 34, T(40 - RUA.meio, 34) + 0.6, 0.9);
    rotulo(K.terreno, `${cota(T(0, 0))} · começo da testada`, 3, -0.6, T(0, 0) + 1.6, 0.8);
    rotulo(K.terreno, `${cota(T(40, 0))} · esquina`, 40.5, -0.6, T(40, 0) + 1.6, 0.8);
    // o sentido do trânsito (OpenStreetMap): a pista do lado do lote sobe para a esquina; a Ramal é mão dupla
    rotulo(K.terreno, "mão única · sobe para a esquina", -16, -3.2, T(-16, -3.2) + 0.5, 0.75);
    rotulo(K.terreno, "mão única · desce", -16, -11.5, T(-16, -11.5) + 0.5, 0.75);
    rotulo(K.terreno, "mão dupla", 40 - RUA.meio, 18, T(40 - RUA.meio, 18) + 0.5, 0.75);
    if (terreno)
      for (const c of [744, 746, 748]) {
        const y = 25,
          x = PERFIL_X(c - 0.03 * y);
        if (dentroDe([x, y], LOTE)) rotulo(K.terreno, `curva ${c}`, x, y, T(x, y) + 0.8, 0.75);
      }
    else rotulo(K.terreno, "±0,00 = 749,30 · térreo", 16.7, 45, 0.9, 0.85);
    // Recuos: o contorno permitido (5 m das duas ruas; vizinho e fundos sem recuo até 10 m). No terreno
    // vazio (a página da arquiteta), o contorno de quem passar de 10 m, com 3 m do vizinho e dos fundos
    const RC = terreno ? RECUOS_ACIMA_10M : RECUOS;
    if (terreno) {
      // no chão natural, que sobe e desce
      const pts: [number, number, number][] = [];
      for (let i = 0; i < RC.length; i++) {
        const [ax, ay] = RC[i],
          [bx, by] = RC[(i + 1) % RC.length];
        const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5);
        for (let k = 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n,
            y = ay + ((by - ay) * k) / n;
          pts.push([x, y, T(x, y) + 0.1]);
        }
      }
      linha(K.recuos, pts, matRecuo);
    } else contorno(K.recuos, RECUOS, 0.12, matRecuo);
    cotaV(K.recuos, 0, 5, 36.5, 0.15, "recuo frontal 5,00", 0.8);
    cotaH(K.recuos, 35, 40, 44, 0.15, "recuo frontal 5,00", 0.8);
    rotuloAresta(K.recuos, RC[3], RC[0], terreno ? "lateral 3,00 (acima de 10 m)" : "vizinho: sem recuo até 10 m", terreno ? 1.5 : -2.5, 0.75);
    rotuloAresta(K.recuos, RC[2], RC[3], terreno ? "fundos 3,00 (acima de 10 m)" : "fundos: sem recuo até 10 m", terreno ? 1.5 : -2.5, 0.75);
    if (!terreno) {
      if (versao !== "ramal") rotulo(K.recuos, "jardim permeável", 12, 2.5, T(12, 2.5) + 0.8, 0.75);
      if (versao !== "ramal") rotulo(K.recuos, "jardim permeável", 37.5, 30, T(37.5, 30) + 0.8, 0.75);
    }
    // Alturas: na esquina, por fora das duas fachadas
    const XA = X_RAMAL + 2.2,
      YA = 2.6;
    linha(K.alturas, [
      [XF0, YF, ALTURA_TOTAL + 0.4],
      [XF1, YF, ALTURA_TOTAL + 0.4],
    ]);
    rotulo(K.alturas, `fachada ${metros(XF1 - XF0)} m`, XC, YF, ALTURA_TOTAL + 1.1, 0.95);
    linha(K.alturas, [
      [XA, YA, 0],
      [XA, YA, ALTURA_TOTAL],
    ]);
    rotulo(K.alturas, "10,00 m total", XA, YA, ALTURA_TOTAL + 1, 0.9);
    for (const [z0, z1, t] of [
      [0, Z_MEZANINO, "térreo 4,50 · pé-direito duplo 9,00"],
      [Z_MEZANINO, Z_TELHADO, "mezanino 4,50"],
      [Z_TELHADO, ALTURA_TOTAL, "platibanda 1,00"],
    ] as const) {
      linha(K.alturas, [
        [XA + 1.1, YA, z0],
        [XA + 1.1, YA, z1],
      ]);
      linha(K.alturas, [
        [XA + 0.7, YA, z0],
        [XA + 1.5, YA, z0],
      ]);
      linha(K.alturas, [
        [XA + 0.7, YA, z1],
        [XA + 1.5, YA, z1],
      ]);
      rotulo(K.alturas, t, XA + 2.9, YA, (z0 + z1) / 2, 0.85);
    }
    // o subsolo, na boca da entrada
    {
      const xe = XE1 - 0.4;
      linha(K.alturas, [
        [xe, 4.9, ZS],
        [xe, 4.9, 0],
      ]);
      rotulo(K.alturas, "subsolo 3,20 · livre 2,90", xe - 3.2, 4.9, ZS / 2, 0.85);
    }
    // Construção — térreo: o salão, a recepção, a porta e o mezanino tracejado em cima
    cotaH(K.ct, XF0, XF1, YF + 0.8, 0.15, metros(XF1 - XF0), 0.75);
    cotaV(K.ct, YF + CHANFRO, FUNDOS, X_RAMAL - 0.8, 0.15, metros(FUNDOS - YF - CHANFRO), 0.75);
    rotulo(K.ct, `academia ${m2(AREA_TERREO)}`, 17, 17, 0.9, 1.15);
    rotulo(K.ct, `recepção ${m2(areaRecepcao())}`, rec.x + rec.w / 2, rec.y + rec.h * 0.55, 0.9, 0.9);
    rotulo(K.ct, "porta na quina", X_RAMAL - 3.5, YF + 3.6, 1.4, 0.8);
    rotulo(K.ct, "escada e elevador", nucleo.x + nucleo.w / 2, nucleo.y + nucleo.h / 2, 1.2, 0.75);
    contorno(K.ct, MEZANINO, 0.12, matRecuo);
    rotulo(K.ct, "mezanino em cima", 16, (Y_MEZANINO + FUNDOS) / 2, 0.6, 0.8);
    // Construção — mezanino (cotas na laje)
    {
      const z = Z_MEZANINO + 0.06;
      const [a, b] = [MEZANINO[0], MEZANINO[1]];
      cotaH(K.cm, a[0], b[0], Y_MEZANINO + 0.8, z, metros(b[0] - a[0]), 0.8);
      cotaV(K.cm, Y_MEZANINO, FUNDOS, X_RAMAL - 0.8, z, metros(FUNDOS - Y_MEZANINO), 0.8);
      rotulo(K.cm, `mezanino · ${m2(AREA_MEZANINO)}`, 20, (Y_MEZANINO + FUNDOS) / 2, z + 0.8, 1.15);
      rotulo(K.cm, "guarda-corpo de vidro · pé-direito duplo na frente", 12, Y_MEZANINO - 2, z + 0.4, 0.8);
      rotulo(K.cm, `${PLACAS.length} placas solares · ${Math.round(KWP)} kWp no telhado`, 22, 10, z + 5.5, 0.85);
    }
    // Construção — subsolo (no piso dele, −3,20)
    contorno(K.cs, SUBSOLO, ZS + 0.06, matRecuo);
    for (const c of ELEMENTOS_SUBSOLO.filter((e) => e.type === "corredor"))
      rotulo(K.cs, `corredor ${metros(Math.min(c.w, c.h))}`, c.x + c.w / 2, c.y + Math.min(c.h / 2, 6), ZS + 0.7, 0.85);
    const nuc = ELEMENTOS_SUBSOLO.find((e) => e.type === "ambiente");
    if (nuc) rotulo(K.cs, "escada e elevador", nuc.x + nuc.w / 2, nuc.y + nuc.h / 2, ZS + 1.2, 0.8);
    rotulo(K.cs, `subsolo ${m2(AREA_SUBSOLO)} · piso −3,20 = ${cota(ZS)}`, 22, 46, ZS + 0.9, 1.05);
    cotaV(K.cs, 0, 5, XE1 + 0.8, ZS + 0.15, "recuo 5,00", 0.75);
    cotaH(K.cs, XE0, XE1, 7.4, ZS + 0.15, `entrada ${metros(XE1 - XE0)}`, 0.75);
    // Estacionamento
    rotulo(K.est, `entrada do subsolo ${metros(XE1 - XE0)} · entra e sai à direita`, (XE0 + XE1) / 2, 2.5, ZS + 3.2, 0.85);
    rotulo(K.est, `rampa ${metros(RAMPA)} m · ${Math.round((-T(RA[0], RA[1]) / RAMPA) * 100)}%`, 37.5, 5.6, 0.9, 0.8);
    const vf = ELEMENTOS_SUBSOLO.find((e) => e.type === "vaga" && e.w > e.h);
    if (vf) {
      cotaH(K.est, vf.x, vf.x + vf.w, vf.y + vf.h + 0.5, ZS + 0.1, metros(vf.w), 0.6);
      cotaV(K.est, vf.y, vf.y + vf.h, vf.x + vf.w + 0.6, ZS + 0.1, metros(vf.h), 0.6);
    }
    const n = contarVagas();
    const n2 = contarVagas(versao);
    rotulo(
      K.est,
      versao === "ramal"
        ? `${n2.total} vagas · ${n2.subsolo} no subsolo + ${n2.ramal} na Ramal + ${n2.moreira} na Moreira`
        : `${n.total} vagas no subsolo · nenhuma travada`,
      24,
      54,
      T(24, 54) + 1,
      0.9,
    );
    if (versao === "ramal" && vagasRamal.length)
      rotulo(K.est, "vagas de frente · piso drenante", 37.5, vagasRamal[5].y, T(40, vagasRamal[5].y) + 1.2, 0.8);
  }
  // o canvas só desenha com a Montserrat depois que ela carregou; antes disso sairia na fonte do sistema
  let vivo = true;
  document.fonts
    .load(`700 60px ${T_.fonte}`)
    .catch(() => undefined)
    .then(() => {
      if (vivo) montarCotas();
    });

  // ---------- câmera
  const cam = new THREE.PerspectiveCamera(48, largura() / altura(), 0.3, 900);
  const ctr = new OrbitControls(cam, renderer.domElement);
  ctr.target.set(-20, 4, -24);
  ctr.maxPolarAngle = Math.PI / 2.06;
  ctr.enableDamping = !reduzMovimento;
  ctr.dampingFactor = 0.07;
  // a vista três quartos olha da esquina: as duas fachadas de vidro e a porta na quina
  const VIEWS: Record<Vista, [number[], number[]]> = {
    frontal: [
      [20, 2, 52],
      [20, 4, -14],
    ],
    tres: [
      [78, 12, 40],
      [22, 2, -20],
    ],
    aerea: [
      [-26, 58, 46],
      [21, -1, -24],
    ],
    planta: [
      [22, 106, -24.9],
      [22, 0, -25],
    ],
    // de cima e da frente, olhando para dentro do subsolo (o térreo some com a cota dele)
    subsolo: [
      [20, 58, 22],
      [20, -3, -26],
    ],
  };

  const GR: Record<Chave, THREE.Group> = { ...G, ...K };

  // oclusão por rótulo inteiro: some quando o prédio está na frente, nunca corta pela metade
  const OCC: THREE.Object3D[] = [];
  for (const g of [G.lojas, G.mez, G.cob])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material !== mats.caixilho && o.material !== mats.vidro) OCC.push(o);
    });
  const ray = new THREE.Raycaster(),
    dir = new THREE.Vector3();
  function oclusao() {
    const alvos = OCC.filter((m) => m.parent && m.parent.visible);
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
    geo: GEO_SANTANA,
    scene,
    renderer,
    cam,
    ctr,
    esconder: [G.rua, G.vizinhos],
    recortar: [G.grama],
    reaplicar: () => ultimaVis && api.aplicar(ultimaVis),
    far: 900,
    chao: (x, y) => T(-x, y),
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
      if (terreno)
        for (const k of ["sub", "lojas", "mez", "cob", "vagas", "carros", "alturas", "cs", "ct", "cm", "est"] as Chave[])
          GR[k].visible = false;
      ultimaVis = v;
      entorno.ajustar();
    },
    vista(v) {
      // as vistas são escritas no sistema da lib; o mundo é espelhado em x
      const [p0, t0] = VIEWS[v];
      const pos = [-p0[0], p0[1], p0[2]],
        t = [-t0[0], t0[1], t0[2]];
      // tela em pé: afasta a câmera; só o terreno (sem o prédio): chega mais perto do lote
      const k = Math.min(2.2, Math.max(1, 0.8 / (largura() / altura()))) * (terreno ? 0.7 : 1);
      cam.position.set(t[0] + (pos[0] - t[0]) * k, t[1] + (pos[1] - t[1]) * k, t[2] + (pos[2] - t[2]) * k);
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
