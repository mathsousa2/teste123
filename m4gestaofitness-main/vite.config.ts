// Config própria — saiu de `@lovable.dev/vite-tanstack-config` em 08/09/2026, quando
// a publicação passou para a Vercel. O que a config deles montava está aqui explícito,
// na MESMA ORDEM de plugins que ela usava; o que era só do sandbox da Lovable (ponte do
// dev server, gate de HMR, proxy de assets, loggers de erro em dev) não veio junto.
//
// ⚠️ `css.transformer: "lightningcss"` vinha de lá. O `lightningcss` era dependência do
// pacote deles; agora é dependência direta. Tirar o transformador mudaria o CSS gerado.
import { defineConfig, loadEnv } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig(async ({ mode, command }) => {
  // As `VITE_*` entram no bundle por `define` — é assim que a config da Lovable fazia,
  // e é o que garante que elas cheguem também ao build de SSR.
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const define = Object.fromEntries(
    Object.entries(env).map(([chave, valor]) => [
      `import.meta.env.${chave}`,
      JSON.stringify(valor),
    ]),
  );
  // Versão do build para o cache das consultas guardado no navegador (src/lib/pwa/query-persister.ts):
  // muda a cada deploy e descarta as respostas da versão anterior. Sem isto o buster era fixo
  // («m4-build-1») e uma resposta no formato velho sobrevivia ao deploy por até 24 h (27/11/2026).
  define["import.meta.env.VITE_BUILD_ID"] = JSON.stringify(
    env.VITE_BUILD_ID || process.env.VERCEL_GIT_COMMIT_SHA || `build-${Date.now()}`,
  );

  return {
    define,
    css: { transformer: "lightningcss" as const },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      ignoreOutdatedRequests: true,
    },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Impede que algo de `**/server/**` ou `server-only` atravesse para o cliente.
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
        // Redireciona a entrada de servidor do TanStack Start para src/server.ts.
        server: { entry: "server" },
      }),
      // O nitro só entra no build. O alvo é a Vercel; `NITRO_PRESET` sobrescreve.
      // `vercel.config` é mesclado no `.vercel/output/config.json`: é por ele que
      // o cron dos lembretes do assessor existe (a Vercel manda o CRON_SECRET).
      ...(command === "build"
        ? [
            nitro({
              preset: process.env.NITRO_PRESET ?? "vercel",
              vercel: {
                // A leitura de convenção pela IA (PDF escaneado, 20+ páginas) passa dos 5 min do padrão.
                functions: { maxDuration: 800 },
                config: {
                  version: 3,
                  crons: [
                    { path: "/api/public/assessor-lembretes", schedule: "*/5 * * * *" },
                    // T1 · índices (IBGE + Banco Central): 1x por dia, 12h UTC = 9h em São Paulo.
                    { path: "/api/public/indices-diarios", schedule: "0 12 * * *" },
                  ],
                },
              },
            }),
          ]
        : []),
      viteReact(),
    ],
  };
});
