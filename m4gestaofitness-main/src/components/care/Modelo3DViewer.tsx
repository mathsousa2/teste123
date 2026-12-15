// Visualizador do modelo 3D (.glb) na ficha do produto do Care. Carregado sob demanda (React.lazy)
// para o three.js não entrar no pacote do Care para quem nunca abre a aba «Modelo 3D».
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { Loader2 } from "lucide-react";
import type { Medida3d } from "@/lib/care/modelo3d";

export default function Modelo3DViewer({ url, aoMedir }: { url: string; aoMedir: (m: Medida3d | null) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const medir = useRef(aoMedir);
  medir.current = aoMedir;
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setCarregando(true);
    setErro(null);
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(el.clientWidth, el.clientHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(r.domElement);
    const cena = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    cena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(3, 5, 4);
    cena.add(sol);
    const cam = new THREE.PerspectiveCamera(35, el.clientWidth / el.clientHeight, 0.05, 100);
    const ctr = new OrbitControls(cam, r.domElement);
    ctr.enableDamping = true;
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctr.autoRotate = !parado;
    ctr.autoRotateSpeed = 1.2;
    cena.add(new THREE.GridHelper(6, 12, 0x555560, 0x2a2a30)); // grade de 50 cm
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader().setTranscoderPath("/projetos/maquinas/basis/").detectSupport(r);
    loader.setKTX2Loader(ktx2);
    let vivo = true;
    loader
      .loadAsync(url)
      .then((g) => {
        if (!vivo) return;
        const o = g.scene;
        // precisa (vértice a vértice): a caixa solta dos GLB comprimidos descia até 1,17 m abaixo dos
        // pés — o modelo flutuava sobre a grade e a medida saía inflada (62 de 126, 19/10)
        const cx = new THREE.Box3().setFromObject(o, true);
        const c = cx.getCenter(new THREE.Vector3());
        const s = cx.getSize(new THREE.Vector3());
        o.position.set(-c.x, -cx.min.y, -c.z);
        cena.add(o);
        let tri = 0;
        o.traverse((m) => {
          if (m instanceof THREE.Mesh) tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
        });
        medir.current({ x: s.x, y: s.y, z: s.z, tri: Math.round(tri) });
        const d = Math.max(s.x, s.y, s.z);
        cam.position.set(d * 1.6, d * 1.1, d * 1.8);
        ctr.target.set(0, s.y / 2, 0);
        ctr.update();
        setCarregando(false);
      })
      .catch((e: unknown) => {
        if (!vivo) return;
        setErro(e instanceof Error ? e.message : String(e));
        medir.current(null);
        setCarregando(false);
      });
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      ctr.update();
      r.render(cena, cam);
    };
    loop();
    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      r.setSize(el.clientWidth, el.clientHeight);
      cam.aspect = el.clientWidth / el.clientHeight;
      cam.updateProjectionMatrix();
    });
    ro.observe(el);
    const parar = () => (ctr.autoRotate = false);
    r.domElement.addEventListener("pointerdown", parar);
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      r.domElement.removeEventListener("pointerdown", parar);
      ctr.dispose();
      ktx2.dispose();
      pm.dispose();
      r.dispose();
      r.domElement.remove();
    };
  }, [url]);

  return (
    <div ref={host} className="absolute inset-0">
      {carregando && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      )}
      {erro && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-xs text-destructive text-center">
          Não deu para abrir o modelo: {erro}
        </div>
      )}
    </div>
  );
}
