// Entorno real (Google): o 3D fotográfico do Google Maps Platform (Map Tiles API) em volta de um projeto
// dos Projetos, e o Street View da frente do lote (Maps Embed API). Pedido do Gustavo (23/11/2026):
// «vamos para o /projetos usando essa ferramenta do Google». Começa pela Mercês.
//
// Regras do Google (termos da Map Tiles API e diretrizes de marca), e por que o código é assim:
// - o 3D só pode ser MOSTRADO, com a atribuição visível: ele mora numa cena própria, desenhada junto
//   na tela, e fica FORA do «Baixar» (GLB, IFC, DXF…) e da foto em PNG — nada do Google sai do navegador;
// - não pode ser medido nem copiado para virar geometria nossa: ninguém lê os vértices além do raio
//   que só acerta a altura do chão;
// - sem cache próprio: as peças vêm do Google a cada abertura (a sessão é dele).
// A chave do navegador (VITE_GOOGLE_MAPS_BROWSER_KEY) é pública por natureza e só vale nos domínios do
// M4 (restrição por site no Google Cloud, projeto m4-concorrencia). Sem ela, os botões nem aparecem.
//
// O pacote npm 3d-tiles-renderer puxa React, postprocessing e @types/three 0.187, e a 0.4+ exige
// three >= 0.166: o que usamos (TilesRenderer + GoogleCloudAuthPlugin da 0.3.46) está empacotado em
// src/vendor/3d-tiles-renderer, com o three do próprio M4. Carrega só quando alguém liga o entorno.

import * as THREE from "three";

/** Onde a planta de um projeto fica no mundo. Planta: x para a direita de quem olha da rua, y para o
 *  fundo, metros; cena: X = x, Y = altura (0 = COTA_ZERO do projeto), Z = −y. Cena espelhada (Santana):
 *  a georreferência é escrita no sistema da CENA (x = X, y = −Z), que é o do mundo real. */
export type Georreferencia = {
  /** latitude/longitude (graus) do ponto (0, 0) da planta */
  origem: { lat: number; lon: number };
  /** giro (rad) em torno do eixo vertical que leva norte/leste do Google para X/Z da cena */
  giro: number;
  /** altitude ortométrica (m) do Y = 0 da cena */
  cotaZero: number;
  /** ondulação do geoide no local (m): altura elipsoidal = ortométrica + geoide; o raio refina */
  geoide: number;
  /** contorno da planta [x, y] em que o 3D do Google é recortado: o lote, onde mora o nosso projeto
   *  (vale o fecho convexo; um lote com reentrância é recortado pelo contorno de fora) */
  recorte: [number, number][];
  /** pontos da calçada [x, y, altura na cena] para acertar a altura do Google pela do levantamento */
  nivel: [number, number, number][];
  /** Street View: um ponto na rua, de frente para o lote */
  rua: { lat: number; lon: number; rumo: number };
  /** de onde veio e quanto erra (aparece na tela) */
  fonte: string;
};

export const chaveGoogle = (): string | null => {
  const k = (import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined)?.trim();
  return k ? k : null;
};

/** Street View da frente do lote, pela Maps Embed API (gratuita; só embutido, nunca imagem salva). */
export function urlStreetView(g: Georreferencia, chave: string) {
  const p = new URLSearchParams({
    key: chave,
    location: `${g.rua.lat},${g.rua.lon}`,
    heading: String(Math.round(g.rua.rumo)),
    pitch: "4",
    fov: "85",
    language: "pt-BR",
  });
  return `https://www.google.com/maps/embed/v1/streetview?${p}`;
}

/** Fecho convexo (anti-horário) de pontos da planta. */
export function fechoConvexo(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cruz = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const baixo: [number, number][] = [];
  const cima: [number, number][] = [];
  for (const q of p) {
    while (baixo.length >= 2 && cruz(baixo[baixo.length - 2], baixo[baixo.length - 1], q) <= 0)
      baixo.pop();
    baixo.push(q);
  }
  for (const q of [...p].reverse()) {
    while (cima.length >= 2 && cruz(cima[cima.length - 2], cima[cima.length - 1], q) <= 0)
      cima.pop();
    cima.push(q);
  }
  return [...baixo.slice(0, -1), ...cima.slice(0, -1)];
}

/** Os planos verticais do contorno (fecho convexo) da planta, em coordenadas da cena. Normais para
 *  fora: com `clipIntersection` some o que está DENTRO; com `dentro`, as normais viram e, sem
 *  `clipIntersection`, some o que está FORA. */
export function planosRecorte(contorno: [number, number][], dentro = false) {
  const f = fechoConvexo(contorno);
  const s = dentro ? -1 : 1;
  return f.map(([x0, y0], i) => {
    const [x1, y1] = f[(i + 1) % f.length];
    // planta (x, y) → cena (X, Z) = (x, −y); anti-horário na planta, a normal de fora é (dy, −dx)
    const n = new THREE.Vector3(y1 - y0, 0, x1 - x0).normalize().multiplyScalar(s);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(x0, 0, -y0));
  });
}

export type EntornoGoogle = {
  /** a cena do Google: desenhe ANTES da cena do projeto (ela limpa a tela e pinta o céu) */
  cena: THREE.Scene;
  /** chame a cada quadro, antes de desenhar */
  atualizar: () => void;
  /** chame quando o tamanho da tela mudar */
  redimensionar: () => void;
  /** o texto de atribuição exigido pelo Google, já com «Google» */
  creditos: () => string;
  /** peças ainda baixando ou sendo lidas (0 = tudo o que a câmera pede já chegou) */
  pendentes: () => number;
  /** onde o raio toca o 3D do Google (para o clique duplo voar até lá; só o ponto, nada é guardado) */
  tocar: (raio: THREE.Raycaster) => THREE.Vector3 | null;
  destruir: () => void;
};

export async function criarEntornoGoogle(
  g: Georreferencia,
  chave: string,
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  aoErro?: (msg: string) => void,
): Promise<EntornoGoogle> {
  const { TilesRenderer, GoogleCloudAuthPlugin } =
    await import("@/vendor/3d-tiles-renderer/index.js");
  const cena = new THREE.Scene();
  const ancora = new THREE.Group();
  ancora.rotation.y = g.giro;
  cena.add(ancora);

  const tiles = new TilesRenderer();
  tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: chave, autoRefreshToken: true }));
  tiles.setLatLonToYUp(
    THREE.MathUtils.degToRad(g.origem.lat),
    THREE.MathUtils.degToRad(g.origem.lon),
  );
  // altura elipsoidal do zero da cena: o chão do Google desce até a cota do projeto
  tiles.group.position.y -= g.cotaZero + g.geoide;
  tiles.group.updateMatrixWorld(true);
  // velocidade (medido 23/11 numa tela Retina 1600×1000, mesma câmera): detalhe 8 na resolução Retina levou
  // ~194 s e 3.120 pedidos — o cache de 0,4 GB não dava conta e a biblioteca jogava fora e baixava de novo;
  // detalhe 16 na resolução da tela em CSS (sem dobrar pelo Retina) levou ~24 s e 551 pedidos, com a
  // imagem praticamente igual. O Google recomenda 40 (mais grosso). Depois, a pedido («me preocupo com a
  // qualidade mas não podemos demorar»): detalhe 10 levou 15–18 s e 16 levou 13–26 s (a rede do Google varia
  // mais que o detalhe); a primeira imagem, grossa, aparece em 2–3 s nos dois. Fica o 10.
  tiles.errorTarget = 10;
  tiles.setCamera(camera);
  const resolucao = () => {
    const t = renderer.getSize(new THREE.Vector2());
    tiles.setResolution(camera, t.x, t.y);
  };
  resolucao();
  ancora.add(tiles.group);

  // o lote sai do 3D do Google (a casa que está lá hoje some; no lugar, o nosso projeto)
  const recorte = planosRecorte(g.recorte);
  // e um fundo escuro abaixo do subsolo dentro do recorte: onde o projeto não tem piso (a rampa, as
  // beiradas) aparecia o céu pelo buraco; tão fundo que não tampa a rampa nem as vagas
  {
    const forma = new THREE.Shape(fechoConvexo(g.recorte).map(([x, y]) => new THREE.Vector2(x, y)));
    const fundo = new THREE.Mesh(
      new THREE.ShapeGeometry(forma),
      new THREE.MeshBasicMaterial({ color: 0x2f3236, toneMapped: false, side: THREE.DoubleSide }),
    );
    fundo.rotation.x = -Math.PI / 2; // (x, y) da forma → (X, −Z) da cena
    fundo.position.y = -6;
    // como o anel abaixo: desenhado antes e sem profundidade. Fixo em −6 ele ficava ACIMA das vagas da ponta
    // baixa da Moreira (Santana, ~−6,5) e as pintava de escuro com o entorno ligado (27/11)
    fundo.renderOrder = -1;
    (fundo.material as THREE.MeshBasicMaterial).depthWrite = false;
    cena.add(fundo);
    // e um chão de sombra EM VOLTA do lote (Vila Prudente, 26/11): o 3D do Google é uma casca e não tem
    // chão debaixo das copas; quando o recorte corta uma árvore que passa da divisa, a copa fica aberta e
    // por baixo dela aparecia o céu (um buraco azul nos fundos). Fica 4 m abaixo do zero (a 6 m os raios passavam do anel) e o Google pinta por cima onde
    // tem chão; só aparece por dentro das copas cortadas, na cor da sombra delas
    const raio = 150;
    const anel = new THREE.Shape();
    anel.absarc(
      forma.getPoints().reduce((a, p) => a + p.x, 0) / forma.getPoints().length,
      forma.getPoints().reduce((a, p) => a + p.y, 0) / forma.getPoints().length,
      raio,
      0,
      Math.PI * 2,
      false,
    );
    anel.holes.push(
      new THREE.Path(fechoConvexo(g.recorte).map(([x, y]) => new THREE.Vector2(x, y))),
    );
    const sombra = new THREE.Mesh(
      new THREE.ShapeGeometry(anel, 64),
      new THREE.MeshBasicMaterial({ color: 0x2c3529, toneMapped: false, side: THREE.DoubleSide }),
    );
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = -4;
    // desenhado ANTES de tudo e sem gravar profundidade: qualquer peça do Google pinta por cima, esteja
    // acima ou abaixo dele. Antes ele concorria pela profundidade e, em Santana (rua descendo 15%), o
    // chão real ficava abaixo dos −4 m e o anel tampava o bairro de verde-escuro (27/11)
    sombra.renderOrder = -1;
    (sombra.material as THREE.MeshBasicMaterial).depthWrite = false;
    cena.add(sombra);
  }
  // a biblioteca só escreve o erro no console: sem nenhuma peça em 12 s, a chave ou a rede falhou
  let pecas = 0;
  const vigia = window.setTimeout(() => {
    if (pecas === 0)
      aoErro?.("o Google não mandou o 3D (chave recusada neste endereço ou sem rede)");
  }, 12000);
  tiles.addEventListener("load-model", (e) => {
    pecas++;
    e.scene?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = false;
      const velho = m.material as THREE.MeshStandardMaterial;
      // as fotos do Google já trazem luz: material sem iluminação, cor como veio (sem tone mapping)
      // as duas faces: onde o chão real atrás do lote é mais alto que o do projeto, o recorte deixa ver
      // POR BAIXO da casca do Google, e de uma face só aparecia o céu (Jabaquara, Santana e Vila Prudente
      // no preview, 23/11)
      const novo = new THREE.MeshBasicMaterial({
        map: velho.map ?? null,
        color: velho.map ? 0xffffff : velho.color,
        side: THREE.DoubleSide,
      });
      novo.toneMapped = false;
      novo.clippingPlanes = recorte;
      novo.clipIntersection = true;
      velho.dispose();
      m.material = novo;
    });
  });
  tiles.addEventListener("dispose-model", (e) => {
    e.scene?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
    });
  });

  // a altura: o raio desce sobre a calçada e o Google se ajusta à cota do levantamento. Remede a cada meio
  // segundo ENQUANTO o entorno estiver ligado: as peças grossas, perto das torres, erram ~20 m, e quando o
  // Google demorou 60 s para mandar as finas o acerto de 20 s travou na altura errada e o prédio flutuou
  // (preview, 23/11). Só o raio lê a malha, e só a altura do ponto
  const raio = new THREE.Raycaster();
  const baixo = new THREE.Vector3(0, -1, 0);
  let quadro = 0;
  const nivelar = () => {
    const difs: number[] = [];
    for (const [x, y, z] of g.nivel) {
      raio.set(new THREE.Vector3(x, z + 120, -y), baixo);
      const hit = raio.intersectObject(tiles.group, true)[0];
      if (hit && Math.abs(hit.point.y - z) < 40) difs.push(hit.point.y - z);
    }
    if (difs.length < 2) return;
    difs.sort((a, b) => a - b);
    const med = difs[Math.floor(difs.length / 2)];
    if (Math.abs(med) > 0.05) {
      tiles.group.position.y -= med;
      tiles.group.updateMatrixWorld(true);
    }
  };

  return {
    cena,
    atualizar() {
      camera.updateMatrixWorld();
      tiles.update();
      if (++quadro % 30 === 0) nivelar();
    },
    redimensionar: resolucao,
    pendentes: () => tiles.stats.downloading + tiles.stats.parsing,
    tocar: (r) => r.intersectObject(tiles.group, true)[0]?.point.clone() ?? null,
    creditos() {
      // o Google manda «Google; Vexcel Imaging US, Inc.»: um nome por fornecedor, sem repetir o Google
      const extra = tiles
        .getAttributions()
        .flatMap((a) => (typeof a.value === "string" ? a.value.split(";") : []))
        .map((t) => t.trim())
        .filter((t) => t && t !== "Google");
      return ["Google", ...new Set(extra)].join(" · ");
    },
    destruir() {
      window.clearTimeout(vigia);
      tiles.dispose();
      cena.clear();
    },
  };
}
