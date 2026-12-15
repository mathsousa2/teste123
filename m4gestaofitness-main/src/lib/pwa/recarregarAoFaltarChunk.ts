/**
 * Recarrega a página quando um chunk da build some — um guarda a mais, não o único.
 *
 * Medido em 16/09/2026, em produção: depois de um deploy na Vercel, a aba que
 * ainda tinha o HTML da build anterior navegou e pediu `route-C-JJGNbS.js` —
 * um chunk que a build nova não tem. O `import()` falhou, o Vite emitiu
 * `vite:preloadError` e a aba ficou em «This page didn't load» até alguém
 * desregistrar o service worker.
 *
 * ⚠️ O que já existia, lido em `@tanstack/react-router` 1.168.25
 * (`lazyRouteComponent.js`): para chunk de ROTA — e as rotas deste app são
 * todas code-split pelo plugin do Start (`autoCodeSplitting: true`) — o
 * roteador já recarrega UMA vez sozinho quando o erro é «Failed to fetch
 * dynamically imported module…» (chave `tanstack_router_reload:<mensagem>` no
 * `sessionStorage`, sem expiração). Este módulo NÃO substitui isso; o que ele
 * cobre e o roteador não são os `import()` fora de rota — `jspdf` (etiquetas do
 * Care, PDFs do Finance), `xlsx`/`exceljs` (`export-data`,
 * `planoAmortizacaoXlsx`), `passwordReset`/`guardSenha` (login e convite), e o
 * que `grep -rn 'import("' src` listar quando você ler isto.
 *
 * A sequência, com os dois guardas, é limitada — não é laço:
 *   1ª falha → este guarda chama `reload()` e NÃO chama `preventDefault()`: o
 *      Vite relança o erro para quem fez o `import()`, e num chunk de rota o
 *      roteador vê o «module not found» de verdade e suspende (sem piscar o
 *      `ErrorComponent`) enquanto a recarga chega — os dois pedem a MESMA recarga.
 *   2ª falha (< `JANELA_MS`, o HTML continua velho) → este guarda recusa; o
 *      roteador também (a chave dele) → `ErrorComponent`, e para. Decidido em
 *      16/09/2026 depois da revisão: com `preventDefault` o roteador recebia
 *      `undefined` como módulo e lançava TypeError por cima.
 *
 * ⚠️ Premissa a medir no próximo deploy com aba antiga (ou na aba de 16/09):
 * se `Object.keys(sessionStorage).filter(k => k.startsWith("tanstack_router_reload:"))`
 * já estiver preenchido, o roteador JÁ tinha recarregado e a página continuou
 * quebrada — aí recarregar não resolve, e o defeito está em quem serve o HTML
 * velho (service worker / cache), não na aba.
 *
 * A decisão é uma função pura (`deveRecarregar`), testada sem DOM: uma recarga
 * por página (chave com o `href`) por janela; armazém que falha → não recarrega.
 */

export const PREFIXO_CHAVE = "m4:recarregou-por-chunk:";

/** Depois deste tempo, a mesma página pode voltar a recarregar uma vez. */
export const JANELA_MS = 5 * 60_000;

/** Só o que o guarda usa do `sessionStorage` — testável com um objeto simples. */
export type ArmazemDoGuarda = Pick<Storage, "getItem" | "setItem">;

/**
 * Decide, e marca. `true` = ainda não recarregou esta página nesta janela:
 * grava o carimbo e manda recarregar. `false` = já recarregou (ou o armazém
 * falhou — sem memória não há como impedir o laço, então não recarrega).
 */
export function deveRecarregar(
  armazem: ArmazemDoGuarda,
  href: string,
  agora: number = Date.now(),
): boolean {
  const chave = PREFIXO_CHAVE + href;
  try {
    const carimbo = Number(armazem.getItem(chave));
    if (Number.isFinite(carimbo) && carimbo > 0 && agora - carimbo < JANELA_MS) return false;
    armazem.setItem(chave, String(agora));
    return true;
  } catch {
    return false;
  }
}

let instalado = false;

/** Liga o ouvinte no `window`. Idempotente; fora do navegador não faz nada. */
export function instalarRecarregaAoFaltarChunk(): void {
  if (typeof window === "undefined" || instalado) return;
  instalado = true;
  window.addEventListener("vite:preloadError", () => {
    let armazem: ArmazemDoGuarda | null = null;
    try {
      armazem = window.sessionStorage;
    } catch {
      armazem = null;
    }
    if (!armazem || !deveRecarregar(armazem, window.location.href)) return;
    // Sem `preventDefault`: o Vite relança o erro e o roteador trata o chunk de
    // rota do jeito dele (suspende, sem piscar); a recarga é uma só (docblock).
    window.location.reload();
  });
}
