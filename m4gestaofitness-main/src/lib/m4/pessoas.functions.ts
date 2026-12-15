import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  montarMatriz, montarMeuAcesso,
  type ConvitesPendentes, type FontesDePapeis, type MatrizDeAcesso, type MeuAcesso,
  type MinhasFontes, type NomesDeUnidade,
} from "./pessoas";

/**
 * A matriz «quem tem acesso a quê» — a pergunta que hoje nenhuma tela responde:
 * `/contas/usuarios` mostra os papéis do Finance, `/acordo/usuarios` os do Legal,
 * e ninguém vê a linha completa de uma pessoa.
 *
 * A regra mora em `pessoas.ts`, pura e com teste. Aqui só a rede.
 *
 * 🔴 `error` de cada consulta é LIDO e vira `null` na fonte — não lista vazia.
 * `montarMatriz` devolve `null` se qualquer uma falhou, e a tela diz «não sei»
 * em vez de afirmar que alguém não tem acesso. `const { data } = await …` sem
 * pegar o `error` é o defeito que o §3 do CLAUDE.md mais caça.
 */
export const listarAcessos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MatrizDeAcesso | null> => {
    const sb = context.supabase;

    const [
      perfisRes, financeRes, careRes, legalRes, careUnitsRes, unitsRes,
      convitesCareRes, convitesLegalRes,
    ] = await Promise.all([
        sb.from("profiles").select("id, display_name, email, status"),
        sb.from("user_roles").select("user_id, role"),
        sb.from("care_user_roles").select("user_id, role, unit_id"),
        sb.from("legal_user_roles").select("user_id, role, unit_id"),
        // 🔴 DUAS tabelas de unidade, não uma. Medido em 06/09, na tela: o
        // `unit_id` do Care é um uuid de `care_units` e o do Legal é o código
        // curto que É a chave de `units` (`ari`, `rdp`, `tai`). Sem resolver os
        // dois, a tela imprimia `374810a6-8c97-49e4-9a81-d00dec7764ba` no lugar
        // do nome da unidade — nome de coluna do banco virando interface, que é
        // o defeito do §3.1.
        sb.from("care_units").select("id, name"),
        sb.from("units").select("id, name"),
        // Convites PARADOS. Os valores de status foram medidos no código de
        // cada módulo, não supostos: `care/invite.functions.ts` trata
        // `pending_auth` e `sent` como abertos (linhas 395 e 454), e
        // `legal/acesso.functions.ts` usa `pendente` (linhas 179 e 378).
        // ⚠️ O Finance não entra: ele não tem tabela de convite.
        sb.from("care_invites").select("email, status").in("status", ["pending_auth", "sent"]),
        sb.from("legal_invites").select("email, status").eq("status", "pendente"),
      ]);

    const fontes: FontesDePapeis = {
      perfis: perfisRes.error ? null : (perfisRes.data ?? []),
      finance: financeRes.error ? null : (financeRes.data ?? []),
      care: careRes.error ? null : (careRes.data ?? []),
      legal: legalRes.error ? null : (legalRes.data ?? []),
    };

    /**
     * ⚠️ Estas duas NÃO entram em `fontes`, e a diferença é de propósito: nome
     * de unidade é RÓTULO, não fato de acesso. Se a consulta de nomes falhar,
     * quem tem acesso continua verdadeiro — a tela diz «unidade não
     * identificada» e segue mostrando a matriz. Derrubar a matriz inteira por
     * causa de um rótulo esconderia a resposta que a tela existe para dar.
     */
    const mapa = (
      r: { error: unknown; data: { id: string; name: string }[] | null },
    ): Record<string, string> | null =>
      r.error ? null : Object.fromEntries((r.data ?? []).map((u) => [u.id, u.name]));

    const nomes: NomesDeUnidade = {
      care: mapa(careUnitsRes),
      legal: mapa(unitsRes),
    };

    /** `null` quando a consulta falhou — a tela então diz «não conferi». */
    const emails = (
      r: { error: unknown; data: { email: string | null }[] | null },
    ): Set<string> | null =>
      r.error
        ? null
        : new Set((r.data ?? [])
            .map((x) => (x.email ?? "").trim().toLowerCase())
            .filter(Boolean));

    const convites: ConvitesPendentes = {
      care: emails(convitesCareRes),
      legal: emails(convitesLegalRes),
    };

    return montarMatriz(fontes, nomes, convites);
  });

/**
 * O acesso da PRÓPRIA pessoa — «Meus módulos», na tela de perfil.
 *
 * 🔴 Não é `listarAcessos` filtrada, e a diferença é de permissão: aquela lê
 * `profiles` inteiro e as três tabelas sem filtro, o que só quem administra o
 * M4 tende a conseguir. Esta lê só as linhas de quem perguntou — a pergunta que
 * qualquer pessoa pode fazer sobre si mesma.
 *
 * O `user_id` vem de `context.userId`, nunca da entrada: quem chama não escolhe
 * de quem é o acesso que vai ler.
 */
export const meusAcessos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MeuAcesso | null> => {
    const sb = context.supabase;
    const eu = context.userId;

    const [financeRes, careRes, legalRes, careUnitsRes, unitsRes] = await Promise.all([
      sb.from("user_roles").select("user_id, role").eq("user_id", eu),
      sb.from("care_user_roles").select("user_id, role, unit_id").eq("user_id", eu),
      sb.from("legal_user_roles").select("user_id, role, unit_id").eq("user_id", eu),
      sb.from("care_units").select("id, name"),
      sb.from("units").select("id, name"),
    ]);

    const fontes: MinhasFontes = {
      finance: financeRes.error ? null : (financeRes.data ?? []),
      care: careRes.error ? null : (careRes.data ?? []),
      legal: legalRes.error ? null : (legalRes.data ?? []),
    };

    const mapa = (
      r: { error: unknown; data: { id: string; name: string }[] | null },
    ): Record<string, string> | null =>
      r.error ? null : Object.fromEntries((r.data ?? []).map((u) => [u.id, u.name]));

    return montarMeuAcesso(fontes, {
      care: mapa(careUnitsRes),
      legal: mapa(unitsRes),
    });
  });
