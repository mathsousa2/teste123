// A porta do app do Matheus IV (iPhone e Android).
//
// GET  — o estado: conversa, cartão aberto, pedidos e permissões.
// POST — { tipo: "mensagem", texto } | { tipo: "botao", botaoId, titulo } | { tipo: "permissao", chave, modo }
//        | { tipo: "conectar_agenda" } → { url } | { tipo: "desconectar_agenda" }
//        | { tipo: "conectar_google", conector, login?: "interno"|"publico" } → { url } | { tipo: "desconectar_google" }
//        | { tipo: "tarefa_feita", id } | { tipo: "preferencias", campos }
//        | { tipo: "gasto_apagar", id, parcelas? } | { tipo: "gastos_mes", mes } → os gastos daquele mês
//        | { tipo: "relatorio_gastos", mes } → { url, imagem, nome }
//        | { tipo: "iphone_sync", conector, itens, calendarios } | { tipo: "iphone_desconectar", conector, confirmado: true }
//        | { tipo: "iphone_escrita", id, ok, erro }.
//        iPhone: o APP lê no aparelho (permissão do iOS) e manda; o M4 nunca fala com o iCloud.
//
// «public» só quer dizer que não passa pelo login por cookie do site: TODA
// chamada exige o token do M4 no `Authorization`, conferido em `autenticar`.
// CORS aberto porque a autenticação é pelo token, não por cookie (e o Expo web precisa).

import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", ...CORS } });
}

async function tratar(request: Request, fazer: (pessoa: any, origem: string) => Promise<unknown>): Promise<Response> {
  const { autenticar, ErroApp } = await import("@/lib/assessor/canal-app.server");
  const { origemDaRequisicao } = await import("@/lib/assessor/origem");
  try {
    const pessoa = await autenticar(request);
    return json(await fazer(pessoa, origemDaRequisicao(request)));
  } catch (e) {
    if (e instanceof ErroApp) return json({ erro: e.codigo, mensagem: e.message }, e.status);
    console.error("[assessor-app] falha", { erro: e instanceof Error ? e.message : String(e) });
    return json({ erro: "falha", mensagem: "Não consegui falar com o Matheus IV agora. Tente de novo em alguns minutos." }, 500);
  }
}

export const Route = createFileRoute("/api/public/assessor-app")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),

      GET: async ({ request }) =>
        tratar(request, async (pessoa, origem) => {
          const { estadoDoApp } = await import("@/lib/assessor/canal-app.server");
          return estadoDoApp(pessoa, origem);
        }),

      POST: async ({ request }) =>
        tratar(request, async (pessoa, origem) => {
          const {
            conversarPeloApp,
            salvarPermissaoPeloApp,
            conectarAgendaPeloApp,
            desconectarAgendaPeloApp,
            conectarGooglePeloApp,
            desconectarGooglePeloApp,
            concluirTarefaPeloApp,
            salvarPreferenciasPeloApp,
            apagarGastoPeloApp,
            relatorioGastosPeloApp,
            gastosDoMesPeloApp,
            sincronizarIphonePeloApp,
            desconectarIphonePeloApp,
            escritaIphonePeloApp,
            ErroApp,
          } = await import(
            "@/lib/assessor/canal-app.server"
          );
          let c: any;
          try {
            c = await request.json();
          } catch {
            throw new ErroApp(400, "entrada_invalida", "Pedido inválido.");
          }
          if (c?.tipo === "mensagem") return conversarPeloApp(pessoa, { texto: String(c.texto ?? "") }, origem);
          if (c?.tipo === "botao") {
            return conversarPeloApp(pessoa, { botaoId: String(c.botaoId ?? ""), titulo: String(c.titulo ?? "") }, origem);
          }
          if (c?.tipo === "conectar_agenda") return conectarAgendaPeloApp(pessoa, origem);
          if (c?.tipo === "desconectar_agenda") return desconectarAgendaPeloApp(pessoa, origem);
          if (c?.tipo === "conectar_google") return conectarGooglePeloApp(pessoa, c.conector, c.login, origem);
          if (c?.tipo === "desconectar_google") return desconectarGooglePeloApp(pessoa, origem);
          if (c?.tipo === "tarefa_feita") return concluirTarefaPeloApp(pessoa, c.id, origem);
          if (c?.tipo === "preferencias") return salvarPreferenciasPeloApp(pessoa, c.campos, origem);
          if (c?.tipo === "gasto_apagar") return apagarGastoPeloApp(pessoa, c.id, c.parcelas);
          if (c?.tipo === "relatorio_gastos") return relatorioGastosPeloApp(pessoa, c.mes);
          if (c?.tipo === "gastos_mes") return gastosDoMesPeloApp(pessoa, c.mes);
          if (c?.tipo === "iphone_sync") return sincronizarIphonePeloApp(pessoa, c);
          if (c?.tipo === "iphone_desconectar") return desconectarIphonePeloApp(pessoa, c);
          if (c?.tipo === "iphone_escrita") return escritaIphonePeloApp(pessoa, c);
          if (c?.tipo === "permissao") {
            await salvarPermissaoPeloApp(pessoa, c.chave, c.modo);
            return { ok: true };
          }
          throw new ErroApp(400, "entrada_invalida", "Pedido inválido.");
        }),
    },
  },
});
