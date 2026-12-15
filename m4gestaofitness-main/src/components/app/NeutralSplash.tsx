import { useEffect, useRef, useState } from "react";
import { M_PATH, QUATRO_PATH, MARCA_VIEWBOX } from "@/components/marca/MarcaM4";

// Carregamento do M4 (fora dos módulos) na identidade nova (11/11/2026):
// o próprio símbolo é a barra de progresso (ver a «D comprimida» abaixo).
//
// 12/11: o enchimento era movido por requestAnimationFrame contando o tempo
// desde a hidratação — justo quando o navegador está ocupado carregando o resto
// do site. Os quadros travavam, o relógio corria, e o 4 aparecia quase cheio de
// uma vez («anima muito cedo e passa despercebida», Gustavo). Agora é animação
// CSS: começa quando a tela é PINTADA (já no HTML do servidor, antes do JS), roda
// fora da thread principal, e a tela só some quando ela termina de verdade.
// «Reduzir movimento»: o símbolo já vem cheio e a tela sai logo.
//
// 12/11 (2): o símbolo INTEIRO anima — «D comprimida», escolhida pelo Gustavo
// no mockup: M e 4 chegam apagados (o M sobe, o 4 desce encaixando) e uma
// varredura só enche os dois, o M de creme e o 4 de verde. Termina em ~1,65 s,
// o mesmo tempo da versão anterior: ninguém espera mais por causa dela.

const FIM_MS = 1650; // fim do enchimento do 4 (a última animação)

/**
 * Classe posta no <html> quando esta tela COMEÇA a sair (07/12/2026). Quem tem
 * uma cena de abertura espera por ela — a da página principal tocava inteira
 * escondida aqui atrás (useAbertura.ts). Fica lá: numa navegação posterior a
 * tela de carregamento não volta, e a cena pode tocar na hora.
 */
export const CLASSE_CARREGOU = "m4-carregou";

const css = `
.m4-splash-mf{transform-box:fill-box;transform:translateY(40%);opacity:0;animation:m4s-sobe .4s cubic-bezier(.2,.7,.2,1) .1s forwards}
.m4-splash-qf{transform-box:fill-box;transform:translate(35%,-45%);opacity:0;animation:m4s-encaixa .45s cubic-bezier(.3,1.35,.5,1) .25s forwards}
.m4-splash-m{clip-path:inset(0 100% 0 0);animation:m4s-enche .33s cubic-bezier(.45,0,.4,1) .65s forwards}
.m4-splash-quatro{clip-path:inset(0 100% 0 0);animation:m4s-enche .7s cubic-bezier(.3,0,.25,1) .95s forwards}
@keyframes m4s-sobe{to{transform:none;opacity:.18}}
@keyframes m4s-encaixa{to{transform:none;opacity:.18}}
@keyframes m4s-enche{to{clip-path:inset(0 0 0 0)}}
@media (prefers-reduced-motion:reduce){
  .m4-splash-mf,.m4-splash-qf{animation:none;transform:none;opacity:.18}
  .m4-splash-m,.m4-splash-quatro{animation:none;clip-path:none}
}
`;

export function NeutralSplash() {
  const quatro = useRef<SVGPathElement>(null);
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const el = quatro.current;
    let feito = false;
    const relogios: number[] = [];
    const sair = () => {
      if (feito) return;
      feito = true;
      relogios.push(
        window.setTimeout(() => {
          setFading(true);
          document.documentElement.classList.add(CLASSE_CARREGOU);
        }, 240),
        window.setTimeout(() => setGone(true), 680),
      );
    };
    // 🔴 Esta tela é REMONTADA logo depois de hidratar (a raiz troca de
    // invólucro em __root.tsx) e a animação recomeça na instância nova. A
    // antiga, ao sumir, tem a animação cancelada — `finished` rejeita e chamava
    // `sair`. Era inofensivo enquanto `sair` só mexia no próprio estado; com o
    // aviso no <html> ele saía ~1,7 s cedo (medido em 07/12/2026). Quem
    // desmonta não avisa mais nada.
    const calar = () => {
      feito = true;
      relogios.forEach((id) => window.clearTimeout(id));
    };
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduz || !el) {
      sair();
      return calar;
    }
    // A animação pode já ter terminado antes da hidratação (JS lento):
    // getAnimations diz se ainda está rodando; senão, sai na hora.
    const anim = el.getAnimations?.()[0];
    if (anim && anim.playState !== "finished") {
      anim.finished.then(sair, sair);
    } else {
      sair();
    }
    // rede de segurança: nunca prender a tela além do tempo da animação + folga
    relogios.push(window.setTimeout(sair, FIM_MS + 1500));
    return calar;
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "#0f2e3d",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        opacity: fading ? 0 : 1,
        transition: "opacity .42s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <style>{css}</style>
      <svg viewBox={MARCA_VIEWBOX} style={{ width: 112, height: "auto", overflow: "visible" }}>
        <path className="m4-splash-mf" fill="#f4f1ea" d={M_PATH} />
        <path className="m4-splash-qf" fill="#90d67c" d={QUATRO_PATH} />
        <path className="m4-splash-m" fill="#f4f1ea" d={M_PATH} />
        <path ref={quatro} className="m4-splash-quatro" fill="#90d67c" d={QUATRO_PATH} />
      </svg>
    </div>
  );
}
