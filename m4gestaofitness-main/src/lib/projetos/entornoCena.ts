// O «Entorno real (Google)» encaixado numa cena dos Projetos: o mesmo comportamento em todos os projetos
// (saiu da cena da Mercês com subsolo, 23/11/2026, quando o Gustavo pediu «pode levar também» para os
// outros). A cena do Google é desenhada primeiro (limpa a tela e pinta o céu) e a do projeto por cima,
// dividindo o mesmo fundo de profundidade. Com ele ligado, a rua e os vizinhos desenhados saem, o chão
// desenhado fica só dentro do lote e o lote some do 3D do Google. Fica fora do «Baixar» e da foto
// (regras em entornoGoogle.ts): a cena do Google nunca entra na `scene` do projeto.
import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  chaveGoogle,
  criarEntornoGoogle,
  fechoConvexo,
  planosRecorte,
  type EntornoGoogle,
  type Georreferencia,
} from "@/lib/projetos/entornoGoogle";
import { RUA } from "@/lib/projetos/rua";

export type EstadoEntorno = {
  estado: "desligado" | "carregando" | "ligado" | "erro";
  /** o texto de atribuição que a tela TEM de mostrar enquanto o entorno está ligado */
  creditos?: string;
  erro?: string;
  /** ainda chegando peças do Google (o aviso «carregando» fica na tela) */
  baixando?: boolean;
};

/** vistas do «Entorno real»: o projeto, a quadra (~200 m), o bairro (~1 km) e na rua, na altura dos olhos */
export type VistaEntorno = "projeto" | "quadra" | "bairro" | "rua";

/** O que a tela usa. */
export type ControleEntorno = {
  geo: Georreferencia;
  ligar: (ligado: boolean) => Promise<void>;
  vista: (v: VistaEntorno) => void;
  /** avisa a cada mudança de estado; devolve quem desliga o aviso */
  assinar: (cb: (e: EstadoEntorno) => void) => () => void;
  estado: () => EstadoEntorno;
};

/** O que a cena usa, além do que a tela usa. */
export type EntornoNaCena = ControleEntorno & {
  ligado: () => boolean;
  /** depois de a cena mudar a visibilidade das camadas: esconde de novo o que o Google substitui */
  ajustar: () => void;
  /** no lugar de `renderer.render(scene, cam)` no laço */
  desenhar: () => void;
  redimensionar: () => void;
  /** o fundo da cena sem o Google (a foto em PNG usa este) */
  ceu: THREE.Scene["background"];
  destruir: () => void;
};

type Vec = [number, number, number];

export function montarEntorno(o: {
  geo: Georreferencia;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  cam: THREE.PerspectiveCamera;
  ctr: OrbitControls;
  /** somem com o entorno ligado (a rua e os vizinhos desenhados) */
  esconder: THREE.Object3D[];
  /** o chão desenhado: com o entorno ligado fica só dentro do lote */
  recortar: THREE.Object3D[];
  /** a cena reaplica a visibilidade que o usuário escolheu (ao desligar o entorno) */
  reaplicar: () => void;
  /** a vista «Projeto»: [posição, alvo]; sem ela, uma vista alta de três quartos pela frente do lote
   *  (as vistas baixas das cenas ficam atrás das casas e árvores de verdade, medido no preview 23/11) */
  projeto?: [number[], number[]];
  /** alcance normal da câmera, para voltar quando desligar */
  far: number;
  /** altura do chão da cena na planta (x, y), para a vista «Na rua»; padrão: calçada plana */
  chao?: (x: number, y: number) => number;
  /** o clique duplo voa só quando isto deixar (ex.: modo de navegação Padrão) */
  podeVoar?: () => boolean;
  /** depois de mover a câmera por código (o modo de navegação recalcula o que precisa) */
  aoReposicionar?: () => void;
}): EntornoNaCena {
  const { geo, scene, renderer, cam, ctr } = o;
  const reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.localClippingEnabled = true;

  let eg: EntornoGoogle | null = null;
  let vivo = true;
  let ligado = false;
  let quer = false;
  let est: EstadoEntorno = { estado: "desligado" };
  const ouvintes = new Set<(e: EstadoEntorno) => void>();
  const avisar = (e: EstadoEntorno) => {
    est = e;
    for (const f of ouvintes) f(e);
  };
  let creditos = "";
  let baixando = true;
  let zeradoDesde = 0;
  let quadro = 0;
  const avisarLigado = () => avisar({ estado: "ligado", creditos, baixando });

  const ceu = scene.background;
  const dentroLote = planosRecorte(geo.recorte, true);
  // os materiais do chão, com o recorte que tinham antes (normalmente nenhum)
  const materiaisChao = () => {
    const ms = new Set<THREE.Material>();
    for (const g of o.recortar)
      g.traverse((x) => {
        const m = (x as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const mm of Array.isArray(m) ? m : m ? [m] : []) ms.add(mm);
      });
    return ms;
  };

  function ajustar() {
    if (ligado) for (const g of o.esconder) g.visible = false;
    for (const m of materiaisChao()) {
      m.clippingPlanes = ligado ? dentroLote : null;
      m.needsUpdate = true;
    }
    scene.background = ligado ? null : ceu;
    if (eg) eg.cena.background = ceu;
    cam.far = ligado ? 3000 : o.far; // até 3 km em volta: mais longe só pesa (medido 23/11)
    cam.updateProjectionMatrix();
    // navegação do contexto: a roda aproxima para onde o mouse aponta e dá para afastar até o bairro
    ctr.zoomToCursor = ligado;
    ctr.maxDistance = ligado ? 2500 : Infinity;
  }

  // voo suave da câmera (vistas do entorno e clique duplo)
  let voo: {
    p0: THREE.Vector3;
    t0: THREE.Vector3;
    p1: THREE.Vector3;
    t1: THREE.Vector3;
    ini: number;
    dur: number;
  } | null = null;
  const voar = (p1: THREE.Vector3, t1: THREE.Vector3) => {
    if (reduzMovimento) {
      cam.position.copy(p1);
      ctr.target.copy(t1);
      o.aoReposicionar?.();
      ctr.update();
      return;
    }
    const d = cam.position.distanceTo(p1);
    voo = {
      p0: cam.position.clone(),
      t0: ctr.target.clone(),
      p1,
      t1,
      ini: performance.now(),
      dur: Math.min(2200, 700 + d * 1.2),
    };
  };
  const passoVoo = () => {
    if (!voo) return;
    const k = Math.min(1, (performance.now() - voo.ini) / voo.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    cam.position.lerpVectors(voo.p0, voo.p1, e);
    ctr.target.lerpVectors(voo.t0, voo.t1, e);
    if (k >= 1) {
      voo = null;
      o.aoReposicionar?.();
    }
  };

  // as vistas saem do lote: o centro do contorno e a calçada do outro lado da rua
  const f = fechoConvexo(geo.recorte);
  const cx = f.reduce((s, p) => s + p[0], 0) / f.length;
  const cy = f.reduce((s, p) => s + p[1], 0) / f.length;
  const chao = o.chao ?? (() => 0.12);
  const yRua = (RUA.calcadaOposta[0] + RUA.calcadaOposta[1]) / 2;
  const alvo: Vec = [cx, 0, -cy];
  const VISTAS: Record<VistaEntorno, [number[], number[]]> = {
    projeto: o.projeto ?? [
      [cx - 48, 42, -cy + 78],
      [cx, 4, -cy],
    ],
    quadra: [[cx - 165, 120, -cy + 146], alvo],
    bairro: [[cx - 735, 640, -cy + 646], alvo],
    // na calçada do outro lado da rua, olhos a 1,60 m, de frente para a fachada
    rua: [
      [cx, chao(cx, yRua) + 1.6, -yRua],
      [cx, chao(cx, 0) + 5, -Math.min(12, cy)],
    ],
  };

  // clique duplo (entorno ligado): voa até o ponto, mais perto, olhando do mesmo lado
  const toque = new THREE.Raycaster();
  const dblclick = (ev: MouseEvent) => {
    if (!eg || !ligado || (o.podeVoar && !o.podeVoar())) return;
    const r = renderer.domElement.getBoundingClientRect();
    toque.setFromCamera(
      new THREE.Vector2(
        ((ev.clientX - r.left) / r.width) * 2 - 1,
        -((ev.clientY - r.top) / r.height) * 2 + 1,
      ),
      cam,
    );
    const doProjeto = toque.intersectObjects(scene.children, true).find((h) => {
      for (let x: THREE.Object3D | null = h.object; x; x = x.parent) if (!x.visible) return false;
      return (h.object as THREE.Mesh).isMesh;
    })?.point;
    const doGoogle = eg.tocar(toque);
    const ponto = [doProjeto, doGoogle]
      .filter((v): v is THREE.Vector3 => !!v)
      .sort((a, b) => a.distanceTo(cam.position) - b.distanceTo(cam.position))[0];
    if (!ponto) return;
    const dir = cam.position.clone().sub(ctr.target).normalize();
    const dist = THREE.MathUtils.clamp(cam.position.distanceTo(ponto) * 0.55, 25, 900);
    voar(ponto.clone().addScaledVector(dir, dist), ponto);
  };
  renderer.domElement.addEventListener("dblclick", dblclick);

  const api: EntornoNaCena = {
    geo,
    ceu,
    ligado: () => ligado,
    estado: () => est,
    assinar(cb) {
      ouvintes.add(cb);
      return () => void ouvintes.delete(cb);
    },
    ajustar,
    desenhar() {
      passoVoo();
      if (!eg || !ligado) return renderer.render(scene, cam);
      eg.atualizar();
      renderer.render(eg.cena, cam);
      renderer.autoClear = false;
      renderer.render(scene, cam);
      renderer.autoClear = true;
      if (++quadro % 15 === 0) {
        // o aviso «carregando» só apaga depois de 1 s sem nada chegando (senão pisca a cada peça)
        const agora = performance.now();
        const pend = eg.pendentes() > 0;
        if (pend) zeradoDesde = 0;
        else if (!zeradoDesde) zeradoDesde = agora;
        const b = pend || agora - zeradoDesde < 1000;
        const c = quadro % 60 === 0 ? eg.creditos() : creditos;
        if (b !== baixando || c !== creditos) {
          baixando = b;
          creditos = c;
          avisarLigado();
        }
      }
    },
    redimensionar: () => eg?.redimensionar(),
    vista(v) {
      const [p, t] = VISTAS[v];
      voar(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(t[0], t[1], t[2]));
    },
    async ligar(sim) {
      quer = sim;
      if (!sim) {
        ligado = false;
        ajustar();
        o.reaplicar();
        avisar({ estado: "desligado" });
        return;
      }
      const chave = chaveGoogle();
      if (!chave)
        return void avisar({ estado: "erro", erro: "sem a chave do Google neste ambiente" });
      if (!eg) {
        avisar({ estado: "carregando" });
        try {
          const novo = await criarEntornoGoogle(geo, chave, renderer, cam, (erro) => {
            ligado = false;
            ajustar();
            o.reaplicar();
            avisar({ estado: "erro", erro });
          });
          if (!vivo) return novo.destruir();
          eg = novo;
        } catch (e) {
          return void avisar({ estado: "erro", erro: e instanceof Error ? e.message : String(e) });
        }
      }
      if (!quer || !vivo) return;
      const primeira = !ligado;
      ligado = true;
      ajustar();
      // ao ligar, o projeto visto do alto, com a quadra em volta
      if (primeira) api.vista("projeto");
      creditos = eg.creditos();
      baixando = true;
      zeradoDesde = 0;
      avisarLigado();
    },
    destruir() {
      vivo = false;
      ouvintes.clear();
      eg?.destruir();
      eg = null;
      renderer.domElement.removeEventListener("dblclick", dblclick);
    },
  };
  return api;
}
