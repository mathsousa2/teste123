// Retorno do consentimento do Google (OAuth), vindo do Google com `code` e
// `state`. Dois caminhos, decididos pelo state gravado:
//   · do ADMIN (painel, `user_id`): a agenda do M4 — volta para a tela;
//   · de uma PESSOA (WhatsApp, `telefone`): a agenda própria dela — sem login
//     no M4, a resposta é uma página simples; e-mail fora do domínio do M4 não
//     é guardado (o token recebido é revogado).
//
// O `state` foi criado por `iniciarConexaoGoogle` e gravado por HASH em
// `assessor_oauth_estados`: vale uma vez, por 10 minutos, e diz QUEM conectou.
// O refresh token vai direto para o Vault (`assessor_google_guardar`) — nunca
// para a tela, nunca para o log.

import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "crypto";
import { origemDaRequisicao, CAMINHO_RETORNO_GOOGLE } from "@/lib/assessor/origem";
import { emailDoDominio, paginaDeConexao, paginaDoConector } from "@/lib/assessor/conexao";
import {
  clienteDoEmail,
  conectorDoState,
  escopoEssencial,
  ligadosDe,
  NOME_DO_PEDIDO,
  type ClienteGoogle,
  type ConectorGoogle,
  type PedidoGoogle,
} from "@/lib/assessor/google-conectores";
import { textoGoogleConectado } from "@/lib/assessor/comandos-google";
import { DOMINIO_GOOGLE } from "@/lib/assessor/constantes";

/** O painel do assessor mora em M4 → Conta (saiu do Finance em 07/10). */
const TELA = "/configuracoes?item=assessor";

function voltar(origem: string, resultado: string): Response {
  return new Response(null, { status: 302, headers: { Location: `${origem}${TELA}&google=${resultado}` } });
}

export const Route = createFileRoute("/api/public/assessor-google-retorno")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origem = origemDaRequisicao(request);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const admin = supabaseAdmin as any;
        if (!state) return voltar(origem, "invalido");
        // Conector do app («gmail.publico.<aleatório>»): a resposta é a página do conector, nunca a tela do painel.
        const doApp = conectorDoState(state);
        const conector = doApp?.conector ?? null;
        const hash = createHash("sha256").update(state).digest("hex");
        const { data: usado, error: eErr } = await admin
          .from("assessor_oauth_estados")
          .update({ usado_em: new Date().toISOString() })
          .eq("estado_hash", hash)
          .is("usado_em", null)
          .gt("expira_em", new Date().toISOString())
          .select("user_id, telefone");
        if (eErr) {
          console.error("[assessor] state não conferido", eErr.message);
          return voltar(origem, "erro");
        }
        // Sem saber de quem é, não há como dizer onde voltar: a tela do painel serve aos dois.
        if (!usado?.length) return conector ? paginaDoConector("expirado", NOME_DO_PEDIDO[conector]) : voltar(origem, "expirado");

        const telefone: string | null = usado[0].telefone ?? null;
        if (conector) {
          if (!telefone) return paginaDoConector("invalido", NOME_DO_PEDIDO[conector]);
          return conectarConector(admin, origem, telefone, conector, doApp!.cliente, url, !!doApp!.peloWhatsapp);
        }
        if (telefone) return conectarPessoa(admin, origem, telefone, url);
        if (url.searchParams.get("error")) return voltar(origem, "recusado");
        if (!code) return voltar(origem, "invalido");

        try {
          const { trocarCodigo } = await import("@/lib/assessor/google.server");
          const { refreshToken, email } = await trocarCodigo(code, `${origem}${CAMINHO_RETORNO_GOOGLE}`);
          const { error } = await admin.rpc("assessor_google_guardar", {
            _refresh_token: refreshToken,
            _email: email,
            _user_id: usado[0].user_id,
          });
          if (error) throw new Error(error.message);
        } catch (e) {
          console.error("[assessor] conexão com o Google falhou", e instanceof Error ? e.message : String(e));
          return voltar(origem, "erro");
        }
        return voltar(origem, "ok");
      },
    },
  },
});

/** A agenda PRÓPRIA de uma pessoa, pelo link do WhatsApp. */
async function conectarPessoa(admin: any, origem: string, telefone: string, url: URL): Promise<Response> {
  if (url.searchParams.get("error")) return paginaDeConexao("recusado");
  const code = url.searchParams.get("code");
  if (!code) return paginaDeConexao("invalido");
  try {
    const { trocarCodigo, revogarToken } = await import("@/lib/assessor/google.server");
    const { refreshToken, email, escopos } = await trocarCodigo(code, `${origem}${CAMINHO_RETORNO_GOOGLE}`);
    if (!emailDoDominio(email, DOMINIO_GOOGLE)) {
      // O app «Interno» já barra; se passar, não se guarda — e o token recebido é revogado.
      await revogarToken(refreshToken);
      return paginaDeConexao("dominio");
    }
    const { error } = await admin.rpc("assessor_google_guardar_pessoa", {
      _telefone: telefone,
      _refresh_token: refreshToken,
      _email: email,
      _escopos: escopos,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[assessor] conexão da agenda própria falhou", e instanceof Error ? e.message : String(e));
    return paginaDeConexao("erro");
  }
  return paginaDeConexao("ok");
}

/**
 * Um conector do app (06/12): só os escopos daquele conector, no cliente que
 * o state diz — interno (contas da M4) ou público (as outras). A conta tem de
 * bater com o cliente: o refresh token só vale em quem o emitiu, e o cliente
 * de cada conta sai do domínio dela. Uma conta por pessoa: entrou com outra,
 * o token recebido é revogado e nada muda.
 */
async function conectarConector(
  admin: any,
  origem: string,
  telefone: string,
  conector: PedidoGoogle,
  cliente: ClienteGoogle,
  url: URL,
  peloWhatsapp = false,
): Promise<Response> {
  const nome = NOME_DO_PEDIDO[conector];
  let ligados: ConectorGoogle[] = [];
  if (url.searchParams.get("error")) return paginaDoConector("recusado", nome);
  const code = url.searchParams.get("code");
  if (!code) return paginaDoConector("invalido", nome);
  try {
    const { trocarCodigo, revogarToken, ErroEscopoNegado } = await import("@/lib/assessor/google.server");
    let recebido: { refreshToken: string; email: string | null; escopos: string[] };
    try {
      recebido = await trocarCodigo(code, `${origem}${CAMINHO_RETORNO_GOOGLE}`, escopoEssencial(conector, cliente), cliente);
    } catch (e) {
      if (e instanceof ErroEscopoNegado) return paginaDoConector("escopo", nome);
      throw e;
    }
    if (!recebido.email || clienteDoEmail(recebido.email) !== cliente) {
      await revogarToken(recebido.refreshToken);
      return paginaDoConector(cliente === "interno" ? "conta_de_fora" : "conta_da_m4", nome);
    }
    const { data: atual, error: eAtual } = await admin
      .from("assessor_google_contas")
      .select("email")
      .eq("telefone", telefone)
      .is("desconectado_em", null)
      .maybeSingle();
    if (eAtual) throw new Error(eAtual.message);
    if (atual?.email && atual.email.toLowerCase() !== recebido.email.toLowerCase()) {
      await revogarToken(recebido.refreshToken);
      return paginaDoConector("outra_conta", nome);
    }
    const { error } = await admin.rpc("assessor_google_guardar_pessoa", {
      _telefone: telefone,
      _refresh_token: recebido.refreshToken,
      _email: recebido.email,
      _escopos: recebido.escopos,
    });
    if (error) throw new Error(error.message);
    ligados = ligadosDe(recebido.escopos);
  } catch (e) {
    console.error("[assessor] conector do Google falhou", { conector, cliente, erro: e instanceof Error ? e.message : String(e) });
    return paginaDoConector("erro", nome);
  }
  // Pedido pelo WhatsApp (08/12): a confirmação vai por lá — a janela está aberta, a pessoa acabou de escrever.
  if (peloWhatsapp) {
    try {
      const { criarDepsAssessor } = await import("@/lib/assessor/deps.server");
      await criarDepsAssessor(origem).enviar(telefone, textoGoogleConectado(conector, ligados));
    } catch (e) {
      console.error("[assessor] confirmação do conector no WhatsApp falhou", e instanceof Error ? e.message : String(e));
    }
  }
  return paginaDoConector("ok", nome);
}
