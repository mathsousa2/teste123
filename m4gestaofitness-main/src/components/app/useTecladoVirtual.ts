// Ajusta o campo de escrever quando o teclado virtual sobe (iOS/Android).
// Só o campo se move — a tela inteira não rola.
import { useEffect, useState } from "react";

export function useTecladoVirtual(): number {
  const [altura, setAltura] = useState(0);

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const medir = () => {
      const sobra = window.innerHeight - (vv.height + vv.offsetTop);
      setAltura(sobra > 40 ? Math.round(sobra) : 0);
    };
    medir();
    vv.addEventListener("resize", medir);
    vv.addEventListener("scroll", medir);
    return () => {
      vv.removeEventListener("resize", medir);
      vv.removeEventListener("scroll", medir);
    };
  }, []);

  return altura;
}
