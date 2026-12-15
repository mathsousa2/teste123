// Estado da cadeia depois de uma conferência. Server-only: recebe o cliente
// Supabase já autenticado (RLS do usuário) de quem chamou.
import type { StatusContrato } from "./upload";

type Cliente = {
  from: (t: string) => any;
};

/**
 * Sem nenhum campo pendente, a cadeia vira `conferido` — o estado que a faixa
 * do cadastro já sabe pintar de verde. Com pendência, volta para `lido`.
 */
export async function acertarStatusDaCadeia(
  supabase: Cliente,
  contratoId: string,
): Promise<StatusContrato | null> {
  const { data: campos, error } = await supabase
    .from("legal_campos")
    .select("conferido_em")
    .eq("contrato_id", contratoId);
  if (error) throw new Error(error.message);
  const lista = (campos ?? []) as Array<{ conferido_em: string | null }>;
  const pendentes = lista.filter((k) => !k.conferido_em).length;

  const { data: c } = await supabase
    .from("legal_contratos")
    .select("status")
    .eq("id", contratoId)
    .maybeSingle();
  const atual = (c as { status?: string } | null)?.status;

  // Só `lido` entra em `conferido` — espelha a volta. `arquivado`, `lendo`,
  // `recebido` e `erro` não podem ser promovidos por um Confirmar.
  if (pendentes === 0 && lista.length > 0 && atual === "lido") {
    const upd = await supabase.from("legal_contratos").update({ status: "conferido" }).eq("id", contratoId);
    if (upd.error) throw new Error(upd.error.message);
    return "conferido";
  }
  if (pendentes > 0 && atual === "conferido") {
    const upd = await supabase.from("legal_contratos").update({ status: "lido" }).eq("id", contratoId);
    if (upd.error) throw new Error(upd.error.message);
    return "lido";
  }
  return (atual as StatusContrato) ?? null;
}
