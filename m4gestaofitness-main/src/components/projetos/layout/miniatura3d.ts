// M4 Layout — a «foto 3D» dos cards da gaveta (Gustavo, 19/10: «ter os 2 tipos de visualização por
// opção selecionada (imagem e 3d) assim como o M4 Care»). Um só renderizador fora da tela, em fila:
// abre o GLB (ou monta a caixa de quem não tem 3D), enquadra como o visualizador do Care
// (Modelo3DViewer: mesma câmera, luz e grade de 50 cm), tira a imagem e descarta a malha. A imagem
// fica guardada por modelo enquanto a página estiver aberta — 240 cards não viram 240 WebGL.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import type { ModeloMaquina } from "@/lib/projetos/layoutMaquinas";

const W = 400,
  H = 300;
type Palco = { r: THREE.WebGLRenderer; cena: THREE.Scene; cam: THREE.PerspectiveCamera; loader: GLTFLoader };
let palco: Palco | null = null;
const prontas = new Map<string, Promise<string | null>>();
let fila: Promise<unknown> = Promise.resolve();

function montarPalco(): Palco {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const cena = new THREE.Scene();
  cena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  cena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(3, 5, 4);
  cena.add(sol);
  cena.add(new THREE.GridHelper(6, 12, 0x555560, 0x2a2a30));
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.setKTX2Loader(new KTX2Loader().setTranscoderPath("/projetos/maquinas/basis/").detectSupport(r));
  return { r, cena, cam: new THREE.PerspectiveCamera(35, W / H, 0.05, 100), loader };
}

/** A caixa de quem não tem 3D, igual à da cena (cena.ts → caixaDoModelo). */
function caixa(m: ModeloMaquina): THREE.Object3D {
  const geo = new THREE.BoxGeometry(m.largura, m.altura, m.comprimento);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a9ca3, roughness: 0.85 })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x2b2d33 })));
  return g;
}

function descartar(o: THREE.Object3D) {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh || x instanceof THREE.LineSegments) {
      x.geometry.dispose();
      const ms = Array.isArray(x.material) ? x.material : [x.material];
      for (const mt of ms) {
        for (const v of Object.values(mt)) if (v instanceof THREE.Texture) v.dispose();
        mt.dispose();
      }
    }
  });
}

async function fotografar(m: ModeloMaquina): Promise<string | null> {
  palco ??= montarPalco();
  const { r, cena, cam, loader } = palco;
  const o = m.arquivo ? (await loader.loadAsync(m.arquivo)).scene : caixa(m);
  const cx = new THREE.Box3().setFromObject(o, true); // precisa: a solta faz o GLB flutuar (cena.ts)
  const c = cx.getCenter(new THREE.Vector3());
  const s = cx.getSize(new THREE.Vector3());
  o.position.set(-c.x, -cx.min.y, -c.z);
  cena.add(o);
  // mesma direção do visualizador do Care, mais perto: no card a máquina enche o quadro
  const d = Math.max(s.x, s.y, s.z) * 0.68;
  cam.position.set(d * 1.6, d * 1.1, d * 1.8);
  cam.lookAt(0, s.y / 2, 0);
  r.render(cena, cam);
  const url = r.domElement.toDataURL("image/webp", 0.85);
  cena.remove(o);
  descartar(o);
  return url;
}

/** A imagem 3D do modelo (uma por vez, na fila); null se o arquivo não abriu. */
export function miniatura3d(m: ModeloMaquina): Promise<string | null> {
  let p = prontas.get(m.k);
  if (!p) {
    p = fila.then(() => fotografar(m)).catch(() => null);
    fila = p;
    prontas.set(m.k, p);
  }
  return p;
}
