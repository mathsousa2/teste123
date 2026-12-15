// Página de erro do SERVIDOR (quando nem o app sobe). Mesma identidade das telas
// de aviso do app (TelaAviso, 12/11/2026): marinho, creme, verde M4, em português.
// HTML puro — sem React, sem CSS do app; o símbolo vai inline.
const M =
  "M 167.25 76.5 L 185.746094 94.753906 L 196.1875 104.90625 L 174.238281 134.222656 L 167.890625 128.597656 L 167.890625 188.683594 L 135.226562 188.683594 L 135.226562 91.484375 C 135.226562 83.207031 141.929688 76.5 150.203125 76.5 L 167.253906 76.5 Z";
const Q =
  "M 271.679688 140.738281 L 271.679688 189.597656 L 239.378906 189.597656 L 239.378906 159.824219 C 238.871094 159.789062 238.359375 159.757812 237.847656 159.734375 L 203.117188 159.734375 L 180 139.378906 L 230.855469 75.59375 L 269.867188 75.59375 L 231.578125 124.0625 L 255.007812 124.0625 C 264.214844 124.0625 271.679688 131.53125 271.679688 140.738281 Z";

export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Esta página não carregou — M4 Gestão Fitness</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0F2E3D" />
    <style>
      body { font: 16px/1.5 system-ui, -apple-system, sans-serif; background: #0F2E3D; color: #F4F1EA; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 30rem; width: 100%; text-align: center; }
      svg { width: 56px; height: auto; display: block; margin: 0 auto 1.75rem; }
      h1 { font-size: 1.5rem; letter-spacing: -0.02em; margin: 0 0 0.6rem; }
      p { color: #C7D3D6; margin: 0 0 1.75rem; }
      .actions { display: flex; gap: 0.6rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.7rem 1.15rem; border-radius: 0.75rem 0 0.45rem 0.45rem; font: 600 0.95rem system-ui, sans-serif; cursor: pointer; text-decoration: none; border: 0; }
      .primary { background: #90D67C; color: #0F2E3D; }
      .secondary { background: transparent; color: #F4F1EA; box-shadow: inset 0 0 0 1.5px rgba(244,241,234,0.45); }
    </style>
  </head>
  <body>
    <div class="card">
      <svg viewBox="135.2 75.5 136.5 114.1" aria-label="M4 Gestão Fitness"><path fill="#F4F1EA" d="${M}"/><path fill="#90D67C" d="${Q}"/></svg>
      <h1>Esta página não carregou</h1>
      <p>Algo deu errado do nosso lado. Tente de novo ou volte ao início.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Tentar de novo</button>
        <a class="secondary" href="/">Voltar ao início</a>
      </div>
    </div>
  </body>
</html>`;
}
