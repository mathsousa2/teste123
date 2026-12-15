/** Rótulos dos papéis do M4 Finance, em português. Fonte única. */
export const ROLE_LABEL_FINANCE: Record<string, string> = {
  admin: "Administrador",
  manager: "Gestor",
  socio_investidor: "Sócio-investidor",
  viewer: "Leitura",
};

export function rotuloPapelFinance(role: string | null | undefined): string {
  if (!role) return "Acesso";
  return ROLE_LABEL_FINANCE[role] ?? role;
}
