// Navegação das cenas 3D de /projetos. Dois jeitos (Gustavo, 25/10: «pode deixar apenas o criativo/versão
// padrão que já tinha antes de desenharmos essa» — Livre, Órbita, Mapa e Voo saíram):
//   «padrao»   o OrbitControls puro de antes de 24/10: arrastar gira, botão direito desliza, roda aproxima
//   «criativo» o Minecraft criativo com boneco (boneco3d.ts): clique prende o mouse (Esc solta), anda com
//             gravidade, pula, sobe degrau, bate em parede; espaço 2× voa (espaço sobe, Shift desce);
//             W 2× corre; V/F5 troca 1ª pessoa, costas e frente; a roda muda a velocidade do voo
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarBoneco } from "@/lib/projetos/boneco3d";

export type ModoNavegacao = "padrao" | "criativo";

export const MODOS_NAVEGACAO: { k: ModoNavegacao; nome: string; dica: string }[] = [
  {
    k: "padrao",
    nome: "Padrão",
    dica: "Arraste gira · botão direito desliza · role aproxima",
  },
  {
    k: "criativo",
    nome: "Criativo",
    dica: "Clique prende o mouse (Esc solta) · WASD anda · espaço pula · espaço 2× voa · Shift agacha/desce · W W corre · V câmera",
  },
];

const CHAVE = "m4:projetos:navegacao:3"; // :3 — só Padrão e Criativo (25/10)

export function modoSalvo(): ModoNavegacao {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v === "padrao" || v === "criativo") return v;
  } catch {
    /* sem armazenamento: fica no padrão */
  }
  return "padrao";
}

export function salvarModo(m: ModoNavegacao) {
  try {
    localStorage.setItem(CHAVE, m);
  } catch {
    /* idem */
  }
}

export type Navegacao = {
  ctr: OrbitControls;
  modo: (m: ModoNavegacao) => void;
  atual: () => ModoNavegacao;
  /** chamar a cada quadro no lugar de ctr.update() */
  update: () => void;
  /** depois de mexer em cam/ctr.target por fora (vistas prontas): o criativo renasce lá */
  reposicionou: () => void;
  dispose: () => void;
};

export function criarNavegacao(
  cam: THREE.PerspectiveCamera,
  el: HTMLElement,
  scene: THREE.Scene,
  o: { reduzMovimento: boolean; maxPolar: number },
): Navegacao {
  // os ouvintes daqui entram antes dos do OrbitControls. Os do editor de layout entraram antes
  // ainda — se ele pegou a máquina, nada disto roda.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let modo: ModoNavegacao = "padrao";
  const teclas = new Set<string>();
  let ultimo = performance.now();

  const visivel = (obj: THREE.Object3D) => {
    // o boneco do criativo não conta: nem para mirar, nem como chão
    for (let p: THREE.Object3D | null = obj; p; p = p.parent)
      if (!p.visible || p.userData.semColisao) return false;
    return true;
  };
  /** o primeiro sólido visível sob o ponto da tela (rótulos e linhas não contam) */
  const tocar = (cx: number, cy: number): THREE.Vector3 | null => {
    const r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    for (const h of ray.intersectObject(scene, true)) {
      if (!(h.object instanceof THREE.Mesh) || !visivel(h.object)) continue;
      const m = h.object.material as THREE.Material;
      if (m.transparent && m.opacity < 0.5) continue; // atravessa vidro e guarda-corpo
      return h.point;
    }
    return null;
  };
  /** o chão logo abaixo de p (onde o boneco do criativo nasce) */
  const chaoSob = (p: THREE.Vector3, de = 40): number | null => {
    ray.set(new THREE.Vector3(p.x, p.y + de, p.z), new THREE.Vector3(0, -1, 0));
    ray.far = de + 60;
    let y: number | null = null;
    for (const h of ray.intersectObject(scene, true)) {
      if (!(h.object instanceof THREE.Mesh) || !visivel(h.object)) continue;
      const m = h.object.material as THREE.Material;
      if (m.transparent && m.opacity < 0.5) continue;
      // de cima para baixo: o primeiro piso abaixo do olho atual (não a cobertura)
      if (h.point.y <= p.y + 0.3) {
        y = h.point.y;
        break;
      }
    }
    ray.far = Infinity;
    return y;
  };

  const frente = () => cam.getWorldDirection(new THREE.Vector3());

  const pointerdown = (e: PointerEvent) => {
    if (modo !== "criativo") return;
    if (e.button === 0 && document.pointerLockElement !== el) {
      // o Chrome recusa prender logo depois do Esc (~1 s): o próximo clique prende
      const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => undefined);
    }
  };
  // no criativo a roda muda a velocidade do voo (o OrbitControls está desligado)
  const wheel = (e: WheelEvent) => {
    if (modo !== "criativo") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    MC.ritmo = Math.min(4, Math.max(0.25, MC.ritmo * Math.pow(1.0015, -e.deltaY)));
  };

  const campo = (t: EventTarget | null) => {
    const a = t as HTMLElement | null;
    return !!a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable);
  };
  const keydown = (e: KeyboardEvent) => {
    if (modo !== "criativo" || campo(e.target) || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (k === "v" || e.key === "F5") {
      // F5 do jogo: 1ª pessoa → costas → de frente (o F5 do navegador recarregaria a página)
      e.preventDefault();
      boneco.alternarVista();
      return;
    }
    if (["w", "a", "s", "d", " ", "shift"].includes(k)) {
      const agora = performance.now();
      // W duas vezes em até 0,3 s corre, como no jogo; corre até soltar o W
      if (k === "w" && !e.repeat) {
        if (agora - MC.ultimoW < 300) MC.correndo = true;
        MC.ultimoW = agora;
      }
      // espaço duas vezes liga/desliga o voo
      if (k === " " && !e.repeat) {
        if (agora - MC.ultimoEspaco < 300) {
          boneco.alternarVoo();
          MC.ultimoEspaco = 0;
        } else MC.ultimoEspaco = agora;
      }
      teclas.add(k);
      if (k === " ") e.preventDefault();
    }
  };
  const keyup = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    teclas.delete(k);
    if (k === "w") MC.correndo = false;
  };
  const blur = () => teclas.clear();

  el.addEventListener("pointerdown", pointerdown);
  el.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", blur);

  // o de antes de 24/10, sem mais nada: só o teto do ângulo e o amortecimento
  const ctr = new OrbitControls(cam, el);
  ctr.maxPolarAngle = o.maxPolar;
  ctr.enableDamping = !o.reduzMovimento;
  ctr.dampingFactor = 0.07;

  // ---------- criativo: o boneco manda na câmera (o OrbitControls fica desligado)
  const boneco = criarBoneco(scene, cam);
  const MC = {
    correndo: false,
    ultimoW: 0,
    ultimoEspaco: 0,
    ritmo: 1,
    fov: cam.fov,
    sincronizar: true,
    arrastando: false,
  };
  const mousemove = (e: MouseEvent) => {
    if (modo !== "criativo") return;
    if (document.pointerLockElement === el || MC.arrastando) boneco.olhar(e.movementX, e.movementY);
  };
  // sem prender o mouse (ou com o navegador recusando), arrastar também olha
  const mcBaixo = (e: PointerEvent) => {
    if (modo === "criativo" && e.button === 0 && document.pointerLockElement !== el)
      MC.arrastando = true;
  };
  const mcCima = () => {
    MC.arrastando = false;
  };
  const eu = new THREE.Euler(0, 0, 0, "YXZ");
  /** o boneco nasce no chão sob o centro da tela, olhando para onde a câmera olhava */
  const nascer = () => {
    const r = el.getBoundingClientRect();
    const p = tocar(r.left + r.width / 2, r.top + r.height / 2) ?? ctr.target.clone();
    const y = chaoSob(p, 0.5) ?? p.y;
    eu.setFromQuaternion(cam.quaternion, "YXZ");
    // olhando de cima, nasce olhando para a frente (arfagem zero), não para o chão
    boneco.entrar(new THREE.Vector3(p.x, y + 0.05, p.z), eu.y, 0);
  };
  const passoCriativo = (dt: number) => {
    const fr = (teclas.has("w") ? 1 : 0) - (teclas.has("s") ? 1 : 0);
    const la = (teclas.has("d") ? 1 : 0) - (teclas.has("a") ? 1 : 0);
    const r = boneco.passo(
      dt,
      { fr, la, pulo: teclas.has(" "), abaixa: teclas.has("shift"), corre: MC.correndo },
      MC.ritmo,
    );
    // correndo, o campo de visão abre como no jogo
    const alvoFov = MC.fov * (r.correndo ? 1.15 : 1);
    if (Math.abs(cam.fov - alvoFov) > 0.01) {
      cam.fov += (alvoFov - cam.fov) * (1 - Math.exp(-dt * 10));
      cam.updateProjectionMatrix();
    }
  };
  const entrarCriativo = () => {
    MC.fov = 70; // o padrão do jogo
    cam.fov = 70;
    cam.updateProjectionMatrix();
    MC.sincronizar = true;
  };
  const sairCriativo = () => {
    if (document.pointerLockElement === el) document.exitPointerLock();
    boneco.sair();
    cam.fov = 48;
    cam.updateProjectionMatrix();
    // o OrbitControls volta olhando para onde a câmera olhava
    ctr.target.copy(cam.position).addScaledVector(frente(), 10);
  };
  document.addEventListener("mousemove", mousemove);
  el.addEventListener("pointerdown", mcBaixo);
  window.addEventListener("pointerup", mcCima);

  return {
    ctr,
    atual: () => modo,
    modo(m) {
      if (m === modo) return;
      modo = m;
      teclas.clear();
      if (m === "criativo") entrarCriativo();
      else sairCriativo();
      ctr.enabled = m !== "criativo";
      ctr.update();
    },
    reposicionou() {
      MC.sincronizar = true;
    },
    update() {
      const agora = performance.now();
      const dt = Math.min(0.1, (agora - ultimo) / 1000);
      ultimo = agora;
      if (modo === "criativo") {
        // vistas prontas mexem na câmera pelo OrbitControls: aplica uma vez e retoma o controle
        if (MC.sincronizar) {
          cam.lookAt(ctr.target);
          nascer();
          MC.sincronizar = false;
        }
        passoCriativo(dt);
        return;
      }
      ctr.update();
    },
    dispose() {
      el.removeEventListener("pointerdown", pointerdown);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("mousemove", mousemove);
      el.removeEventListener("pointerdown", mcBaixo);
      window.removeEventListener("pointerup", mcCima);
      if (document.pointerLockElement === el) document.exitPointerLock();
      boneco.dispose();
      ctr.dispose();
    },
  };
}
