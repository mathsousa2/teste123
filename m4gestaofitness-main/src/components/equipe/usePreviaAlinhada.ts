import { useEffect, type RefObject } from "react";

/**
 * Prévia do crachá ao lado do formulário (15/12, Figma «Prévia · Crachá alinhado a Vínculo e cargo»):
 * - o crachá desce até a altura do primeiro quadro do formulário — com o rótulo «Crachá digital · prévia» junto,
 *   logo acima dele (a margem vai no rótulo) —, SE couber inteiro no painel; se não couber
 *   (tela baixa, título em duas linhas), fica no alto, inteiro — o corte é o que a opção A existe para evitar;
 * - ao rolar o formulário, a coluna do crachá rola junto até o fim dela (aparece a nota de baixo) e para.
 * Só em tela larga (≥ 1101 px); abaixo disso a coluna vai para cima do formulário e nada disto vale.
 */
export function usePreviaAlinhada(
  formRef: RefObject<HTMLElement | null>,
  ladoRef: RefObject<HTMLElement | null>,
  crachaRef: RefObject<HTMLElement | null>,
  ativo: boolean,
) {
  useEffect(() => {
    const form = formRef.current;
    const lado = ladoRef.current;
    const cracha = crachaRef.current;
    if (!ativo || !form || !lado || !cracha) return;
    const largo = window.matchMedia("(min-width: 1101px)");

    const sincronizar = () => {
      if (!largo.matches) return;
      lado.scrollTop = Math.min(form.scrollTop, lado.scrollHeight - lado.clientHeight);
    };
    // A margem vai no elemento ANTES do crachá (o rótulo), para os dois descerem juntos (15/12).
    const alvo = (cracha.previousElementSibling as HTMLElement | null) ?? cracha;
    const ajustar = () => {
      alvo.style.marginTop = "";
      if (largo.matches) {
        const topoLado = lado.getBoundingClientRect().top;
        const topoCracha = cracha.getBoundingClientRect().top + lado.scrollTop - topoLado;
        const topoForm = form.getBoundingClientRect().top - topoLado;
        const desloc = Math.round(topoForm - topoCracha);
        const cabe = topoForm + cracha.offsetHeight <= lado.clientHeight;
        if (desloc > 0 && cabe) alvo.style.marginTop = `${desloc}px`;
      }
      sincronizar();
    };

    const ro = new ResizeObserver(ajustar);
    ro.observe(form);
    ro.observe(lado);
    ro.observe(cracha);
    if (form.parentElement) ro.observe(form.parentElement);
    form.addEventListener("scroll", sincronizar, { passive: true });
    largo.addEventListener("change", ajustar);
    ajustar();
    return () => {
      ro.disconnect();
      form.removeEventListener("scroll", sincronizar);
      largo.removeEventListener("change", ajustar);
      alvo.style.marginTop = "";
    };
  }, [formRef, ladoRef, crachaRef, ativo]);
}
