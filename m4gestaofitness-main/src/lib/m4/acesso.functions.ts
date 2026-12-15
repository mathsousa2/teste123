import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LEGAL_ROLES } from "@/lib/legal/acesso.functions";
import { MAIL_M4, MODULES, SITE } from "@/lib/modules/registry";
import { listarUnidades, montarAvisoDeAcesso } from "./avisoDeAcesso";
import type { ModuloComPapel } from "./pessoas";

/**
 * Conceder acesso ao M4 Legal a quem JÁ TEM CONTA no M4.
 *
 * 🔴 Este arquivo tem UMA função só, e isso é a decisão: Finance e Care já têm
 * a delas (`changeUserRole` e `updateCareMember`), então a tela chama a de cada
 * módulo. Escrever um «roteador» que chamasse as três daqui não acrescentaria
 * nada e acrescentaria uma camada a manter.
 *
 * ⚠️ Cheguei a escrever esse roteador e desfiz: para o Care ele precisava
 * chamar `updateCareMember` de dentro de outra server function — que o `tsc`
 * aceita e eu não tenho como provar que funciona em runtime. Uma peça que não
 * dá para verificar não entra.
 *
 * A regra de permissão NÃO mora aqui. Quem decide se você pode conceder é
 * `legal_direcao()`, dentro da função de banco — a mesma guarda que
 * `convidarParaLegal` já exigia. A mensagem de recusa que sobe é a do Legal.
 */

const Entrada = z.object({
  alvo: z.string().uuid(),
  papel: z.enum(LEGAL_ROLES),
  /** Vazio quando o papel é `admin`: ele enxerga todas as unidades. */
  unidades: z.array(z.string()).default([]),
});

export const concederAcessoLegal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Entrada.parse(i))
  .handler(async ({ data, context }) => {
    // ⚠️ `as any`: `legal_conceder_papel` nasceu na migration 0031 e o
    // `types.ts` é gerado do banco — ele só a conhece depois que a migration
    // for aplicada e os tipos regenerados. Mesmo recurso que
    // `care/invite.functions.ts` já usa em oito lugares.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (context.supabase as any).rpc("legal_conceder_papel", {
      _alvo: data.alvo,
      _role: data.papel,
      _unit_ids: data.unidades,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Qual função a tela chama para conceder, por módulo. Não é roteador: é mapa,
 * para a tela não precisar de um `if` espalhado e para o teste poder afirmar
 * que nenhum módulo ficou sem caminho.
 */
export const COMO_CONCEDER: Record<ModuloComPapel, { fn: string; onde: string }> = {
  finance: { fn: "changeUserRole", onde: "lib/finance/users.functions.ts" },
  care: { fn: "updateCareMember", onde: "lib/care/invite.functions.ts" },
  legal: { fn: "concederAcessoLegal", onde: "lib/m4/acesso.functions.ts" },
};

/**
 * O aviso de que alguém ganhou acesso a um módulo.
 *
 * 🔴 SEPARADO da concessão, de propósito. Se o envio fizesse parte dela, uma
 * falha do Resend derrubaria uma escrita que já aconteceu no banco — ou pior,
 * seria engolida e o acesso existiria sem ninguém saber. Aqui a tela concede
 * primeiro, avisa depois, e sabe dizer «concedi, mas o aviso não foi enviado».
 *
 * ⚠️ Este é o ÚNICO ponto desta área que manda e-mail. Ele sai com a identidade
 * do M4 (`MAIL_M4`), não a do módulo: quem concedeu foi o M4.
 *
 * Mesma forma do `enviarEmailDoConvite` do M4 Legal — `fetch` direto na API do
 * Resend, chave em `RESEND_API_KEY`, nunca no cliente.
 */
const AvisoEntrada = z.object({
  para: z.string().email(),
  nome: z.string().trim().min(1),
  concedidoPor: z.string().trim().min(1),
  /** ⭐ O MÓDULO, não o nome dele: o texto e o link saem do registro, aqui. */
  modulo: z.enum(["finance", "care", "legal"]),
  papelLabel: z.string().trim().min(1),
  unidades: z.array(z.string()).default([]),
});

export const avisarDeAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => AvisoEntrada.parse(i))
  .handler(async ({ data }) => {
    const apiKey = process.env["RESEND_API_KEY"];
    // 🔴 Não silencia: a tela precisa poder dizer que o acesso entrou e o aviso
    // não. «Concedido» sem aviso é um estado real, e esconder isso faria alguém
    // achar que a pessoa foi informada.
    if (!apiKey) throw new Error("RESEND_API_KEY não configurada — o acesso entrou, o aviso não foi enviado.");

    // 🔴 Nome e destino saem do REGISTRO, no servidor. Montados no cliente, o
    // link do e-mail sairia `localhost` em desenvolvimento — e um cliente
    // adulterado poderia mandar quem recebe para outro lugar.
    const mod = MODULES[data.modulo];
    const aviso = montarAvisoDeAcesso({
      nome: data.nome,
      concedidoPor: data.concedidoPor,
      moduloNome: mod.name,
      papelLabel: data.papelLabel,
      unidadesLabel: listarUnidades(data.unidades),
      linkDoModulo: `${SITE}${mod.home ?? "/hub"}`,
    });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: MAIL_M4.from,
        to: [data.para],
        subject: aviso.subject,
        html: aviso.html,
        text: aviso.text,
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`o acesso entrou, mas o aviso não foi enviado — Resend ${res.status}: ${t}`);
    }
    return { ok: true };
  });
