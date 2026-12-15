// Cena 3D de Petrópolis (three puro, só no navegador): por enquanto só o terreno — o lote em
// degraus, o entorno do River Shopping tirado do DXF, cotas, nomes e o norte. Planta (x, y) da
// lib vira (x, 0, −y) no three, como na cena da Vila Prudente.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MAIL_M4 } from "@/lib/modules/registry";
import {
  LOTE,
  NOMES_ENTORNO,
  NORTE_GRAUS,
  ALTURA_CARREFOUR,
  ALTURA_INICIAL,
  CARREFOUR,
  COM_MEZANINO,
  POSICAO_INICIAL,
  MEZANINO_INICIAL,
  area,
  lados,
  metros,
  mezanino,
  pisoMezanino,
  type Chave,
  type PosicaoMezanino,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/petropolis";
import { ENTORNO_SEGMENTOS } from "@/lib/projetos/petropolisEntorno";

export type Cena = {
  aplicar: (v: Visibilidade) => void;
  /** refaz a academia com o pé-direito e o mezanino escolhidos */
  programa: (altura: number, areaMezanino: number, posicao: PosicaoMezanino) => void;
  vista: (v: Vista) => void;
  destruir: () => void;
};

const token = (nome: string, padrao: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || padrao;

export function criarCena(host: HTMLElement): Cena {
  const T = {
    acento: MAIL_M4.accent,
    off: token("--brand-off", "#f7f4f0"),
    iron0: token("--iron-0", "#0c0d10"),
    fonte: token("--font-cena-projetos", "sans-serif"),
  };
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const largura = () => Math.max(1, host.clientWidth);
  const altura = () => Math.max(1, host.clientHeight);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(largura(), altura());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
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
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x8a8478, 1.2));
  const sol = new THREE.DirectionalLight(0xfff2e0, 1.6);
  sol.position.set(-40, 80, 30);
  scene.add(sol);

  const G: Record<Chave, THREE.Group> = {
    academia: new THREE.Group(),
    cobertura: new THREE.Group(),
    mezanino: new THREE.Group(),
    entorno: new THREE.Group(),
    nomes: new THREE.Group(),
    cotas: new THREE.Group(),
    norte: new THREE.Group(),
  };
  for (const g of Object.values(G)) scene.add(g);

  // ---------- chão: grama em volta e o piso do estacionamento na área do DXF
  const plano = (cor: number, x0: number, y0: number, x1: number, y1: number, z: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, y1 - y0),
      new THREE.MeshStandardMaterial({ color: cor, roughness: 1 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, z, -(y0 + y1) / 2);
    scene.add(m);
    return m;
  };
  plano(0x8fae6b, -400, -400, 400, 400, -0.02);
  G.entorno.add(plano(0xb8bcbf, -85, -57, 160, 82, 0)); // área do estacionamento no DXF

  // ---------- entorno do DXF: linhas no chão
  {
    const pos = new Float32Array((ENTORNO_SEGMENTOS.length / 4) * 6);
    for (let i = 0, j = 0; i < ENTORNO_SEGMENTOS.length; i += 4, j += 6) {
      pos[j] = ENTORNO_SEGMENTOS[i];
      pos[j + 1] = 0.03;
      pos[j + 2] = -ENTORNO_SEGMENTOS[i + 1];
      pos[j + 3] = ENTORNO_SEGMENTOS[i + 2];
      pos[j + 4] = 0.03;
      pos[j + 5] = -ENTORNO_SEGMENTOS[i + 3];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    G.entorno.add(
      new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x3a4045 })),
    );
  }

  // ---------- o Carrefour encostado na academia (volume aproximado, da planta comercial)
  {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(CARREFOUR.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: ALTURA_CARREFOUR,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    G.entorno.add(
      new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.9, transparent: true, opacity: 0.85 }),
      ),
    );
  }

  // ---------- o lote: piso claro, levemente acima do chão, com borda grossa
  {
    const forma = new THREE.Shape(LOTE.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.15, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const lote = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0xe9e2d3, roughness: 0.95 }),
    );
    scene.add(lote);
    const borda = new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.6 });
    for (const l of lados()) {
      const dx = l.x1 - l.x0,
        dy = l.y1 - l.y0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(l.comp + 0.3, 0.25, 0.3), borda);
      m.position.set((l.x0 + l.x1) / 2, 0.2, -(l.y0 + l.y1) / 2);
      m.rotation.y = Math.atan2(dy, dx);
      scene.add(m);
    }
  }

  // ---------- rótulos (sprites, mesmo desenho das cotas da Vila Prudente)
  function rotulo(grp: THREE.Group, txt: string, x: number, y: number, z: number, esc = 1, claro = false) {
    const fs = 60,
      px = 26,
      py = 16,
      font = `700 ${fs}px ${T.fonte}`;
    const med = document.createElement("canvas").getContext("2d")!;
    med.font = font;
    const w = Math.ceil(med.measureText(txt).width) + px * 2,
      h = fs + py * 2;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 18);
    g.fillStyle = claro ? T.off : T.iron0;
    g.globalAlpha = 0.94;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 4;
    g.strokeStyle = claro ? T.iron0 : T.acento;
    g.stroke();
    g.font = font;
    g.fillStyle = claro ? T.iron0 : T.off;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(txt, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    // tamanho fixo na tela (sem atenuação): legível na planta, de 150 m de altura, e de perto
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }),
    );
    sp.renderOrder = 10;
    const alt = 0.03 * esc;
    sp.scale.set((alt * w) / h, alt, 1);
    sp.position.set(x, z, -y);
    grp.add(sp);
  }

  // cotas: o comprimento de cada lado, do lado de fora, e a área no meio
  {
    const n = LOTE.length;
    // centro aproximado para saber qual lado é «fora»
    const cx = LOTE.reduce((s, p) => s + p[0], 0) / n,
      cy = LOTE.reduce((s, p) => s + p[1], 0) / n;
    for (const l of lados()) {
      const mx = (l.x0 + l.x1) / 2,
        my = (l.y0 + l.y1) / 2;
      // normal para fora (contorno anti-horário: à direita do sentido)
      let nx = (l.y1 - l.y0) / l.comp,
        ny = -(l.x1 - l.x0) / l.comp;
      if ((mx + nx - cx) ** 2 + (my + ny - cy) ** 2 < (mx - cx) ** 2 + (my - cy) ** 2) {
        nx = -nx;
        ny = -ny;
      }
      rotulo(G.cotas, metros(l.comp), mx + nx * 2.4, my + ny * 2.4, 0.9, 0.8);
    }
    rotulo(G.cotas, `terreno ${Math.round(area(LOTE)).toLocaleString("pt-BR")} m²`, 14, 48, 1.6, 1.25);
  }

  for (const t of NOMES_ENTORNO) rotulo(G.nomes, t.nome, t.x, t.y, 1.2, 1.1, true);
  rotulo(G.nomes, "Carrefour (loja âncora) · volume aproximado", 70, 4, ALTURA_CARREFOUR + 1.5, 1.1, true);

  // norte: seta no chão, ao lado do lote, apontando para onde a seta do DXF aponta
  {
    const a = (NORTE_GRAUS * Math.PI) / 180;
    const NX = -26,
      NY = 2; // longe do rótulo do mezanino da ponta sul
    // a seta desenhada apontando para +y e girada para o ângulo do norte, já na planta; depois o
    // mesmo rotateX do lote leva (x, y) para (x, 0, −y)
    const gira = (x: number, y: number) => {
      const r = a - Math.PI / 2;
      return new THREE.Vector2(
        NX + x * Math.cos(r) - y * Math.sin(r),
        NY + x * Math.sin(r) + y * Math.cos(r),
      );
    };
    const forma = new THREE.Shape([gira(0, 5), gira(2.2, -3), gira(0, -1.5), gira(-2.2, -3)]);
    const geo = new THREE.ShapeGeometry(forma);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.06, 0);
    G.norte.add(
      new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd8342c, side: THREE.DoubleSide })),
    );
    // o «N» além da ponta, sem cobri-la
    rotulo(G.norte, "N", NX + Math.cos(a) * 9.5, NY + Math.sin(a) * 9.5, 1.2, 1);
  }

  // ---------- a academia (refeita a cada troca de pé-direito ou de mezanino)
  const M = {
    parede: new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.7 }),
    laje: new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.9 }),
    piso: new THREE.MeshStandardMaterial({ color: 0x6f7377, roughness: 0.8 }),
    vidro: new THREE.MeshPhysicalMaterial({
      color: 0x9cc3d6,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    caixilho: new THREE.MeshStandardMaterial({ color: 0x15191c, roughness: 0.5 }),
    pilar: new THREE.MeshStandardMaterial({ color: 0xe8e5de, roughness: 0.8 }),
    degrau: new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.8 }),
  };
  /** caixa em coordenadas da planta: x0..x1, y0..y1, z0..z1 (z = altura) */
  function caixa(grp: THREE.Group, mat: THREE.Material, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0), Math.abs(y1 - y0)),
      mat,
    );
    m.position.set((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
    grp.add(m);
    return m;
  }
  const limpar = (g: THREE.Group) => {
    for (const o of [...g.children]) {
      g.remove(o);
      o.traverse((c) => {
        if (c instanceof THREE.Mesh || c instanceof THREE.Sprite) {
          c.geometry?.dispose();
          const mm = c.material as THREE.Material & { map?: THREE.Texture };
          if (!Object.values(M).includes(mm as never)) {
            mm.map?.dispose();
            mm.dispose();
          }
        }
      });
    }
  };
  const ESP = 0.25; // parede
  const PISO = 0.17; // piso acabado da academia sobre o chão de fora
  function montarAcademia(H: number, AM: number, POS: PosicaoMezanino) {
    // pé-direito H do piso acabado (+0,17) até o fundo da laje da cobertura (0,30)
    const HT = PISO + H + 0.3;
    for (const g of [G.academia, G.cobertura, G.mezanino]) limpar(g);
    const A = G.academia;
    // piso interno, um pouco acima do lote
    {
      const geo = new THREE.ShapeGeometry(new THREE.Shape(LOTE.map(([x, y]) => new THREE.Vector2(x, y))));
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0.17, 0);
      A.add(new THREE.Mesh(geo, M.piso));
    }
    // paredes cegas em todos os lados, menos o esquerdo (x = 0), que é a fachada de vidro
    for (const l of lados()) {
      const vidro = l.x0 === 0 && l.x1 === 0;
      if (vidro) continue;
      if (l.y0 === l.y1) {
        const dentro = l.x1 > l.x0 ? 1 : -1; // anti-horário: indo para +x, o dentro é +y
        caixa(A, M.parede, l.x0, l.y0, l.x1, l.y0 + dentro * ESP, 0, HT);
      } else {
        const dentro = l.y1 > l.y0 ? -1 : 1; // indo para +y, o dentro é −x
        caixa(A, M.parede, l.x0, l.y0, l.x0 + dentro * ESP, l.y1, 0, HT);
      }
    }
    // fachada de vidro: do piso até 1,20 m abaixo do topo, com montantes a cada 2,47 m e uma
    // faixa preta em cima (onde vai o letreiro); entrada no meio, com marquise
    const Y0 = 0,
      Y1 = 59.2,
      TOPO_VIDRO = HT - 1.2;
    caixa(A, M.vidro, 0.05, Y0 + ESP, 0.11, Y1 - ESP, 0.2, TOPO_VIDRO);
    caixa(A, M.parede, 0, Y0, ESP, Y1, TOPO_VIDRO, HT);
    caixa(A, M.parede, 0, Y0, ESP, Y0 + ESP, 0, HT);
    caixa(A, M.parede, 0, Y1 - ESP, ESP, Y1, 0, HT);
    const vaos = 24;
    for (let i = 1; i < vaos; i++) {
      const y = Y0 + ((Y1 - Y0) * i) / vaos;
      caixa(A, M.caixilho, 0, y - 0.06, 0.16, y + 0.06, 0.2, TOPO_VIDRO);
    }
    caixa(A, M.caixilho, 0, Y0, 0.16, Y1, 3.2, 3.32); // travessa na altura da porta
    const YE = (Y0 + Y1) / 2;
    caixa(A, M.caixilho, -0.05, YE - 3.2, 0.2, YE - 3.0, 0, 3.2); // batentes da entrada
    caixa(A, M.caixilho, -0.05, YE + 3.0, 0.2, YE + 3.2, 0, 3.2);
    caixa(A, M.parede, -3.0, YE - 4.5, 0, YE + 4.5, 3.6, 3.85); // marquise
    // letreiro na faixa preta, virado para o acesso ao shopping
    {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 160;
      const g = c.getContext("2d")!;
      g.fillStyle = "#1d2226";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = T.off;
      g.font = `800 112px ${T.fonte}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("ACADEMIA", c.width / 2, c.height / 2 + 6);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const placa = new THREE.Mesh(
        // 6,40 × 1,00 m: a proporção do canvas (1024 × 160), no meio da faixa preta de 1,20 m
        new THREE.PlaneGeometry(6.4, 1.0),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }),
      );
      placa.rotation.y = -Math.PI / 2;
      placa.position.set(-0.02, HT - 0.6, -YE);
      A.add(placa);
    }
    // cobertura plana e platibanda de 1,00 m em volta
    {
      const C = G.cobertura;
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(LOTE.map(([x, y]) => new THREE.Vector2(x, y))), {
        depth: 0.3,
        bevelEnabled: false,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, HT - 0.3, 0);
      C.add(new THREE.Mesh(geo, M.laje));
      for (const l of lados()) {
        if (l.y0 === l.y1) {
          const dentro = l.x1 > l.x0 ? 1 : -1;
          caixa(C, M.parede, l.x0, l.y0, l.x1, l.y0 + dentro * ESP, HT, HT + 1);
        } else {
          const dentro = l.y1 > l.y0 ? -1 : 1;
          caixa(C, M.parede, l.x0, l.y0, l.x0 + dentro * ESP, l.y1, HT, HT + 1);
        }
      }
    }
    // mezanino: laje, pilares na borda, guarda-corpo de vidro e escada (fora por enquanto)
    if (COM_MEZANINO) {
      const Z = G.mezanino;
      const m = mezanino(AM, POS),
        // o piso do mezanino conta do piso da academia (+0,17 sobre o chão de fora), não do chão
        zr = pisoMezanino(H),
        zm = PISO + zr;
      const passos = Math.ceil(zr / 0.18),
        espelho = zr / passos,
        piso = 0.28;
      if (m.frente === "norte") {
        // ponta sul: laje do vidro (x 0) até a parede do Carrefour, frente para o norte
        const XD = m.x1 - ESP,
          XE0 = XD - 1.2;
        caixa(Z, M.laje, 0.15, ESP, XD, m.y1, zm - 0.3, zm);
        for (const x of [0.3, (0.3 + XE0) / 2, XE0 - 0.5])
          caixa(Z, M.pilar, x, m.y1 - 0.4, x + 0.4, m.y1, 0.17, zm - 0.3);
        // escada encostada na parede do Carrefour, subindo do norte para o sul até a frente
        const YB = m.y1 + passos * piso;
        for (let i = 0; i < passos; i++)
          caixa(Z, M.degrau, XE0, YB - (i + 1) * piso, XD, YB - i * piso, 0.17, 0.17 + (i + 1) * espelho);
        caixa(Z, M.vidro, XE0 - 0.04, m.y1, XE0, YB, 0.2, zm + 1.1); // guarda-corpo da escada
        // guarda-corpo na frente, menos a chegada da escada
        caixa(Z, M.vidro, 0.15, m.y1 - 0.04, XE0, m.y1, zm, zm + 1.1);
        caixa(Z, M.caixilho, 0.15, m.y1 - 0.06, XE0, m.y1, zm + 1.06, zm + 1.12);
        rotulo(Z, `mezanino ${Math.round(m.w * m.h)} m² · +${metros(zr)}`, m.w / 2, m.y1 / 2, zm + 1.6, 1);
      } else {
      caixa(Z, M.laje, m.x0, m.y0, m.x1 - ESP, m.y1 - ESP, zm - 0.3, zm);
      for (const x of [m.x0, (m.x0 + m.x1) / 2, m.x1 - ESP - 0.4])
        caixa(Z, M.pilar, x, m.y0, x + 0.4, m.y0 + 0.4, 0.17, zm - 0.3);
      // escada reta encostada na lateral esquerda do mezanino, subindo para o fundo
      const XE0 = m.x0 - 1.2,
        YE1 = m.y1 - ESP - 1.2, // chega no mezanino 1,20 m antes da parede do fundo
        YE0 = YE1 - passos * piso;
      for (let i = 0; i < passos; i++)
        caixa(Z, M.degrau, XE0, YE0 + i * piso, m.x0, YE0 + (i + 1) * piso, 0.17, 0.17 + (i + 1) * espelho);
      caixa(Z, M.laje, XE0, YE1, m.x0, m.y1 - ESP, zm - 0.3, zm); // patamar
      // guarda-corpo: frente inteira e lateral esquerda (menos a chegada da escada)
      caixa(Z, M.vidro, m.x0, m.y0, m.x1 - ESP, m.y0 + 0.04, zm, zm + 1.1);
      caixa(Z, M.vidro, m.x0, m.y0, m.x0 + 0.04, YE0, zm, zm + 1.1);
      caixa(Z, M.caixilho, m.x0, m.y0, m.x1 - ESP, m.y0 + 0.06, zm + 1.06, zm + 1.12);
      caixa(Z, M.caixilho, m.x0, m.y0, m.x0 + 0.06, YE0, zm + 1.06, zm + 1.12);
      caixa(Z, M.vidro, XE0, YE0, XE0 + 0.04, YE1, 0.2, zm + 1.1); // guarda-corpo da escada
      rotulo(Z, `mezanino ${Math.round(m.w * m.h)} m² · +${metros(zr)}`, (m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, zm + 1.6, 1);
      }
    }
    rotulo(A, `pé-direito ${metros(H)} m`, -4, 47, H / 2, 0.9); // longe do «N» (y 8)
  }
  montarAcademia(ALTURA_INICIAL, MEZANINO_INICIAL, POSICAO_INICIAL);

  // ---------- câmera
  const cam = new THREE.PerspectiveCamera(45, largura() / altura(), 0.5, 2000);
  const ctr = new OrbitControls(cam, renderer.domElement);
  ctr.maxPolarAngle = Math.PI / 2.06;
  ctr.enableDamping = !reduzMovimento;
  ctr.dampingFactor = 0.07;
  const CX = 23,
    CY = 30;
  const VIEWS: Record<Vista, [number[], number[]]> = {
    tres: [
      [CX - 75, 45, -CY + 75],
      [CX, 0, -CY],
    ],
    aerea: [
      [CX - 30, 120, -CY + 95],
      [CX, 0, -CY],
    ],
    planta: [
      [CX, 150, -CY + 0.1],
      [CX, 0, -CY],
    ],
  };

  const ro = new ResizeObserver(() => {
    cam.aspect = largura() / altura();
    cam.updateProjectionMatrix();
    renderer.setSize(largura(), altura());
  });
  ro.observe(host);

  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    ctr.update();
    renderer.render(scene, cam);
  };
  loop();

  return {
    aplicar(v) {
      for (const k of Object.keys(G) as Chave[]) G[k].visible = v[k];
    },
    programa(altura, areaMezanino, posicao) {
      const vis = Object.fromEntries((Object.keys(G) as Chave[]).map((k) => [k, G[k].visible]));
      montarAcademia(altura, areaMezanino, posicao);
      for (const k of Object.keys(G) as Chave[]) G[k].visible = vis[k];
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
      cancelAnimationFrame(raf);
      ro.disconnect();
      ctr.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Sprite) {
          o.geometry?.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
