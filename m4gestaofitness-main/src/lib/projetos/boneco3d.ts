// O boneco do modo «criativo» (Gustavo, 24/10: «também ter um comportamento do boneco e não apenas de
// câmera»). Corpo do jogador do Minecraft em metros (1 bloco = 1 m): 1,80 de altura, 0,60 de largura,
// olho a 1,62. Gravidade, pulo de ~1,25 m, sobe degrau de até 0,60 sozinho (a escada do mezanino tem
// espelho de ~18 cm), bate em parede, pilar, vidro e máquina; espaço duas vezes liga/desliga o voo e
// pousar desliga. Colisão por raios contra as malhas visíveis perto do boneco — sem BVH, basta para um
// prédio; se pesar, o caminho é o three-mesh-bvh.
import * as THREE from "three";

const ALTURA = 1.8;
const RAIO = 0.3;
const OLHO = 1.62;
const OLHO_AGACHADO = 1.27;
const DEGRAU = 0.6;
const G = 28; // m/s² — com o pulo de 8,4 m/s dá os ~1,25 m do jogo
const PULO = 8.4;
// velocidades do jogo, em blocos/s
const ANDA = 4.317,
  CORRE = 5.612,
  AGACHA = 1.295,
  VOA = 10.92,
  VOA_CORRE = 21.78,
  VOA_SOBE = 7.5;

export type VistaBoneco = "primeira" | "costas" | "frente";

export type EntradaBoneco = {
  fr: number;
  la: number;
  pulo: boolean;
  abaixa: boolean;
  corre: boolean;
};

export function criarBoneco(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
  // ---------- o corpo, proporções do Steve (32 px de altura = 1,80 m)
  const px = ALTURA / 32;
  const corpo = new THREE.Group();
  corpo.visible = false;
  corpo.userData.semColisao = true;
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const pele = mat(0xc89b78),
    camisa = mat(0x1f8a4c), // o verde dos Projetos
    calca = mat(0x2a2f4a),
    cabelo = mat(0x3b2a1e),
    olhoM = mat(0xf7f4f0),
    pupila = mat(0x23314f),
    sapato = mat(0x1b1d22);
  const caixa = (
    w: number,
    h: number,
    d: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    pai: THREE.Object3D,
  ) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * px, h * px, d * px), m);
    b.position.set(x * px, y * px, z * px);
    b.castShadow = true;
    pai.add(b);
    return b;
  };
  // membros num pivô na junta (ombro, quadril), para balançar
  const membro = (x: number, y: number, m: THREE.Material, ponta: THREE.Material | null) => {
    const p = new THREE.Group();
    p.position.set(x * px, y * px, 0);
    caixa(4, 12, 4, m, 0, -6, 0, p);
    if (ponta) caixa(4.2, 2, 4.2, ponta, 0, -11, 0, p);
    corpo.add(p);
    return p;
  };
  const pernaE = membro(-2, 12, calca, sapato),
    pernaD = membro(2, 12, calca, sapato);
  caixa(8, 12, 4, camisa, 0, 18, 0, corpo);
  const bracoE = membro(-6, 24, camisa, pele),
    bracoD = membro(6, 24, camisa, pele);
  const cabeca = new THREE.Group();
  cabeca.position.set(0, 24 * px, 0);
  caixa(8, 8, 8, pele, 0, 4, 0, cabeca);
  caixa(8.3, 2.2, 8.3, cabelo, 0, 7.1, 0, cabeca);
  caixa(8.3, 4, 1.5, cabelo, 0, 5, 3.6, cabeca);
  // olhos para a frente (−z)
  caixa(1.6, 1, 0.3, olhoM, -2, 3.5, -4.05, cabeca);
  caixa(1.6, 1, 0.3, olhoM, 2, 3.5, -4.05, cabeca);
  caixa(0.8, 1, 0.35, pupila, -1.6, 3.5, -4.1, cabeca);
  caixa(0.8, 1, 0.35, pupila, 2.4, 3.5, -4.1, cabeca);
  corpo.add(cabeca);
  corpo.traverse((o) => (o.userData.semColisao = true));
  scene.add(corpo);

  // ---------- o que segura o boneco: malhas visíveis, menos o próprio boneco e o quase invisível.
  // As máquinas 3D têm de 7 mil a 82 mil triângulos (mediana 22 mil, medido em 24/10) e o raio sem
  // BVH testa um por um: perto delas eram ~1 milhão de testes por quadro e travava. Peça pesada e
  // pequena colide pela caixa (12 triângulos); o prédio, leve, segue exato.
  const PESADA = 1500;
  const caixaGeo = new THREE.BoxGeometry(1, 1, 1);
  const caixaMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const substitutas = new Map<THREE.Mesh, THREE.Mesh>();
  let colisores: { m: THREE.Mesh; caixa: THREE.Box3 }[] = [];
  let idadeColisores = Infinity;
  const juntarColisores = () => {
    colisores = [];
    scene.updateMatrixWorld();
    const anda = (o: THREE.Object3D) => {
      if (!o.visible || o.userData.semColisao) return;
      if (o instanceof THREE.Mesh) {
        const ms = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
        const solido = ms.some((m) => m.visible !== false && !(m.transparent && m.opacity < 0.08));
        if (solido) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const caixa = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld);
          const g = o.geometry;
          const tris = (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
          const tam = caixa.getSize(new THREE.Vector3());
          if (tris > PESADA && Math.max(tam.x, tam.y, tam.z) < 6) {
            let sub = substitutas.get(o);
            if (!sub) {
              sub = new THREE.Mesh(caixaGeo, caixaMat);
              substitutas.set(o, sub);
            }
            caixa.getCenter(sub.position);
            sub.scale.copy(tam).max(new THREE.Vector3(0.01, 0.01, 0.01));
            sub.updateMatrixWorld(true);
            colisores.push({ m: sub, caixa });
          } else colisores.push({ m: o, caixa });
        }
      }
      for (const c of o.children) anda(c);
    };
    anda(scene);
    idadeColisores = 0;
  };
  const ray = new THREE.Raycaster();
  const perto = new THREE.Box3();
  let candidatos: THREE.Mesh[] = [];
  const escolher = (margem: number) => {
    perto.min.set(pe.x - RAIO - margem, pe.y - margem - 1, pe.z - RAIO - margem);
    perto.max.set(pe.x + RAIO + margem, pe.y + ALTURA + margem, pe.z + RAIO + margem);
    candidatos = colisores.filter((c) => c.caixa.intersectsBox(perto)).map((c) => c.m);
  };
  const raio = (o: THREE.Vector3, d: THREE.Vector3, longe: number) => {
    if (!candidatos.length) return null;
    ray.set(o, d);
    ray.near = 0;
    ray.far = longe;
    return ray.intersectObjects(candidatos, false)[0] ?? null;
  };

  // ---------- estado
  const pe = new THREE.Vector3();
  const vel = new THREE.Vector3();
  let guinada = 0,
    arfagem = 0,
    noChao = false,
    voando = false,
    agachado = false,
    olhoAtual = OLHO,
    fase = 0,
    vista: VistaBoneco = "primeira";
  const BAIXO = new THREE.Vector3(0, -1, 0),
    CIMA = new THREE.Vector3(0, 1, 0);

  /** o chão sob os pés (o mais alto de 5 raios na sola), procurando até `abaixo` metros */
  const chao = (abaixo: number): number | null => {
    let y: number | null = null;
    const r = RAIO * 0.7;
    for (const [dx, dz] of [
      [0, 0],
      [r, r],
      [-r, r],
      [r, -r],
      [-r, -r],
    ]) {
      const h = raio(
        new THREE.Vector3(pe.x + dx, pe.y + DEGRAU, pe.z + dz),
        BAIXO,
        DEGRAU + abaixo,
      );
      if (h && (y == null || h.point.y > y)) y = h.point.y;
    }
    return y;
  };

  /** anda no plano batendo e escorregando pela parede (até 3 rebotes) */
  const andarPlano = (dx: number, dz: number) => {
    const resto = new THREE.Vector3(dx, 0, dz);
    for (let i = 0; i < 3 && resto.lengthSq() > 1e-8; i++) {
      const len = resto.length();
      const dir = resto.clone().divideScalar(len);
      const lado = new THREE.Vector3(-dir.z, 0, dir.x);
      let melhor: THREE.Intersection | null = null;
      // da altura do degrau para cima: o espelho da escada não é parede
      for (const h of [DEGRAU + 0.05, 1.0, ALTURA - 0.1]) {
        for (const off of [-RAIO * 0.8, 0, RAIO * 0.8]) {
          const o = pe
            .clone()
            .add(new THREE.Vector3(0, h, 0))
            .addScaledVector(lado, off);
          const hit = raio(o, dir, RAIO + len);
          if (hit && (!melhor || hit.distance < melhor.distance)) melhor = hit;
        }
      }
      if (!melhor) {
        pe.add(resto);
        return;
      }
      const livre = Math.max(0, melhor.distance - RAIO - 0.01);
      pe.addScaledVector(dir, livre);
      resto.addScaledVector(dir, -livre);
      // escorrega: tira do resto a parte que entra na parede
      const n = melhor.face
        ? melhor.face.normal.clone().transformDirection(melhor.object.matrixWorld)
        : dir.clone().negate();
      n.y = 0;
      if (n.lengthSq() < 1e-4) n.copy(dir).negate();
      n.normalize();
      const entra = resto.dot(n);
      if (entra < 0) resto.addScaledVector(n, -entra);
      // para de vez se escorregar quase nada (bateu de frente)
      if (resto.length() < 1e-4) return;
    }
  };

  const posicionarCamera = () => {
    const olho = pe.clone().add(new THREE.Vector3(0, olhoAtual, 0));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(arfagem, guinada, 0, "YXZ"));
    const fr = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    if (vista === "primeira") {
      cam.position.copy(olho);
      cam.quaternion.copy(q);
      return;
    }
    // 3ª pessoa: 4 m atrás (ou à frente olhando para o rosto), encurta se bater em parede
    const sentido = vista === "costas" ? -1 : 1;
    const d = fr.clone().multiplyScalar(sentido);
    escolher(5);
    const hit = raio(olho, d, 4);
    const dist = hit ? Math.max(0.3, hit.distance - 0.2) : 4;
    cam.position.copy(olho).addScaledVector(d, dist);
    cam.lookAt(olho);
  };

  return {
    get voando() {
      return voando;
    },
    get vista() {
      return vista;
    },
    /** nasce com os pés em `p`, olhando para `guinada` */
    entrar(p: THREE.Vector3, g: number, a: number) {
      pe.copy(p);
      vel.set(0, 0, 0);
      guinada = g;
      arfagem = a;
      voando = false;
      idadeColisores = Infinity;
      corpo.visible = vista !== "primeira";
      posicionarCamera();
    },
    sair() {
      corpo.visible = false;
    },
    olhar(dx: number, dy: number) {
      guinada -= dx * 0.0022;
      arfagem = Math.max(-1.55, Math.min(1.55, arfagem - dy * 0.0022));
    },
    alternarVoo() {
      voando = !voando;
      if (voando) vel.y = 0;
    },
    alternarVista() {
      vista = vista === "primeira" ? "costas" : vista === "costas" ? "frente" : "primeira";
      corpo.visible = vista !== "primeira";
      return vista;
    },
    passo(dt: number, e: EntradaBoneco, ritmo: number) {
      if (++idadeColisores > 45) juntarColisores(); // as máquinas do layout mudam de lugar
      agachado = !voando && e.abaixa;
      const correndo = e.corre && e.fr > 0 && !agachado;
      const vh = voando
        ? (correndo ? VOA_CORRE : VOA) * ritmo
        : agachado
          ? AGACHA
          : correndo
            ? CORRE
            : ANDA;
      const f = new THREE.Vector3(-Math.sin(guinada), 0, -Math.cos(guinada));
      const l = new THREE.Vector3(Math.cos(guinada), 0, -Math.sin(guinada));
      const quer = f.multiplyScalar(e.fr).addScaledVector(l, e.la);
      if (quer.lengthSq() > 1) quer.normalize();
      quer.multiplyScalar(vh);
      // no chão o controle é firme; no ar, o embalo manda (como no jogo)
      const k = 1 - Math.exp(-dt * (voando ? 6 : noChao ? 14 : 2.5));
      vel.x += (quer.x - vel.x) * k;
      vel.z += (quer.z - vel.z) * k;
      if (voando) {
        const qy = ((e.pulo ? 1 : 0) - (e.abaixa ? 1 : 0)) * VOA_SOBE * ritmo;
        vel.y += (qy - vel.y) * (1 - Math.exp(-dt * 8));
      } else {
        if (noChao && e.pulo) {
          vel.y = PULO;
          noChao = false;
        }
        vel.y = Math.max(-78, vel.y - G * dt);
      }

      // em pedaços de até 20 cm, para não atravessar parede fina correndo
      const mover = vel.clone().multiplyScalar(dt);
      const n = Math.max(
        1,
        Math.ceil(Math.hypot(mover.x, mover.z) / 0.2),
        Math.ceil(Math.abs(mover.y) / 0.4),
      );
      escolher(mover.length() + 0.5);
      for (let i = 0; i < n; i++) {
        // voando atravessa parede, pilar e teto (Gustavo, 24/10); só o piso ainda segura para pousar
        if (voando) {
          pe.x += mover.x / n;
          pe.z += mover.z / n;
        } else andarPlano(mover.x / n, mover.z / n);
        const dy = mover.y / n;
        if (dy > 0 && !voando) {
          const teto = raio(
            pe.clone().add(new THREE.Vector3(0, ALTURA - 0.05, 0)),
            CIMA,
            dy + 0.05,
          );
          if (teto) {
            vel.y = 0;
            mover.y = 0;
          } else pe.y += dy;
        } else pe.y += dy;
        // pé no chão: sobe o degrau e para a queda
        const y = chao(Math.max(0.05, -dy) + 0.02);
        if (y != null && pe.y <= y + 0.01 && vel.y <= 0.01) {
          pe.y = y;
          vel.y = 0;
          noChao = true;
          // pousou voando: desce do voo, como no jogo
          if (voando && e.abaixa) voando = false;
        } else noChao = false;
      }
      if (pe.y < -60) {
        pe.y = 5;
        vel.set(0, 0, 0);
      }

      // corpo: vira com o olhar, balança braço e perna conforme anda
      const vHor = Math.hypot(vel.x, vel.z);
      fase += vHor * dt * 2.2;
      const amp = voando || !noChao ? 0.15 : Math.min(1, vHor / ANDA) * 0.75;
      const s = Math.sin(fase) * amp;
      pernaE.rotation.x = s;
      pernaD.rotation.x = -s;
      bracoE.rotation.x = -s;
      bracoD.rotation.x = s;
      cabeca.rotation.x = -arfagem * 0.8;
      corpo.position.copy(pe);
      corpo.position.y -= agachado ? 0.15 : 0;
      corpo.rotation.y = guinada;
      // agachado o olho desce, como no jogo
      olhoAtual += ((agachado ? OLHO_AGACHADO : OLHO) - olhoAtual) * (1 - Math.exp(-dt * 14));
      posicionarCamera();
      return { correndo, voando, noChao };
    },
    olhoEm: () => pe.clone().add(new THREE.Vector3(0, olhoAtual, 0)),
    dispose() {
      caixaGeo.dispose();
      caixaMat.dispose();
      substitutas.clear();
      scene.remove(corpo);
      corpo.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    },
  };
}
