/**
 * Regras puras do REENVIO de convite do Finance.
 *
 * Ficam fora do servidor de propósito: a carência e a visibilidade dos botões
 * são regra de negócio testável, não detalhe de infraestrutura.
 */

/** Intervalo mínimo entre dois convites para o mesmo e-mail. */
export const CARENCIA_REENVIO_MS = 2 * 60 * 1000;

/** Tipos de e-mail que contam para a carência (convite e reenvio). */
export const TIPOS_CONVITE = ["convite", "convite_reenvio"] as const;

/** "1 min 20 s", "45 s" — sempre no que falta, arredondado para cima. */
export function formatarEspera(ms: number): string {
  const s = Math.max(1, Math.ceil(ms / 1000));
  const min = Math.floor(s / 60);
  const seg = s % 60;
  if (min <= 0) return `${seg} s`;
  return seg === 0 ? `${min} min` : `${min} min ${seg} s`;
}

export type Carencia = { ok: true } | { ok: false; mensagem: string; faltaMs: number };

/**
 * Pode reenviar agora? Sem envio anterior conhecido, pode.
 */
export function checarCarencia(ultimoEnvioIso: string | null | undefined, agora: number): Carencia {
  if (!ultimoEnvioIso) return { ok: true };
  const t = Date.parse(ultimoEnvioIso);
  if (Number.isNaN(t)) return { ok: true };
  const falta = CARENCIA_REENVIO_MS - (agora - t);
  if (falta <= 0) return { ok: true };
  return {
    ok: false,
    faltaMs: falta,
    mensagem: `Convite reenviado há menos de 2 minutos. Aguarde ${formatarEspera(falta)} para reenviar.`,
  };
}

/**
 * Estado de acesso da pessoa, do ponto de vista de quem administra.
 * "entrou mas sem senha" é estado PRÓPRIO: quem entrou pelo link do convite e
 * nunca criou senha não consegue voltar — é justamente quem precisa de reenvio.
 */
export function semSenhaAposEntrar(entrou: boolean, temSenha: boolean | null | undefined): boolean {
  return entrou === true && temSenha === false;
}

/** Os dois botões (copiar link / reenviar) aparecem enquanto o acesso não se firmou. */
export function mostrarAcoesDeConvite(entrou: boolean, temSenha: boolean | null | undefined): boolean {
  if (!entrou) return true;
  return temSenha === false;
}

// ─────────────────────────────────────────────────────────────────────────────
// O MOTOR DO REENVIO
//
// Recebe uma FACHADA SÓ DE LEITURA do cadastro (`LeituraCadastro`). Não existe
// nenhum método de escrita nesta interface — por construção, o reenvio não tem
// como alterar perfil, papel ou unidade. As únicas escritas do fluxo são o
// e-mail em si e o registro de auditoria, que ficam fora daqui.
// ─────────────────────────────────────────────────────────────────────────────

export interface CadastroDoConvidado {
  id: string;
  nome: string;
  email: string;
  papel: string | null;
  unidades: string[];
}

export interface LeituraCadastro {
  /** Cadastro atual da pessoa (nome/papel/unidades vêm do banco, nunca da tela). */
  lerCadastro(userId: string): Promise<CadastroDoConvidado | null>;
  /** Data do último convite (ou reenvio) para este e-mail. */
  ultimoConvite(email: string): Promise<string | null>;
}

export interface DepsReenvio {
  ehAdmin: boolean;
  agora: number;
  leitura: LeituraCadastro;
  gerarLink(email: string): Promise<string>;
  enviar(args: { para: string; cadastro: CadastroDoConvidado; link: string }): Promise<void>;
}

/** Executa o reenvio. Lança em: não-admin, sem e-mail, carência ativa. */
export async function executarReenvio(userId: string, deps: DepsReenvio): Promise<{ email: string }> {
  if (!deps.ehAdmin) throw new Error("Apenas administradores podem reenviar convites.");
  const cadastro = await deps.leitura.lerCadastro(userId);
  if (!cadastro?.email) throw new Error("Este usuário não tem e-mail cadastrado.");
  const email = cadastro.email.trim().toLowerCase();

  const carencia = checarCarencia(await deps.leitura.ultimoConvite(email), deps.agora);
  if (!carencia.ok) throw new Error(carencia.mensagem);

  const link = await deps.gerarLink(email);
  await deps.enviar({ para: email, cadastro: { ...cadastro, email }, link });
  return { email };
}
