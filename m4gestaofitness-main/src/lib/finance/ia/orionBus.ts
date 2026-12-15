// Barramento simples para abrir o painel do Orion de qualquer lugar
// (cabeçalho no desktop, botão flutuante no mobile, portal do investidor).

const EVENTO = "orion:abrir";

export function abrirOrion(pergunta?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { pergunta: pergunta ?? null } }));
}

export function ouvirOrion(cb: (pergunta: string | null) => void) {
  if (typeof window === "undefined") return () => {};
  const h = (e: Event) => cb((e as CustomEvent<{ pergunta: string | null }>).detail?.pergunta ?? null);
  window.addEventListener(EVENTO, h);
  return () => window.removeEventListener(EVENTO, h);
}
