/**
 * Endereços antigos dos módulos → novos (rebranding interno, 08/12/2026):
 * /finance → /contas, /care → /zelo, /legal → /acordo. 🔴 PARA SEMPRE: há
 * etiquetas físicas de máquina com QR `/care/m/<código>` coladas nas academias,
 * links em e-mails já enviados, favoritos e apps instalados no celular.
 * Arquivos estáticos (`/care/fotos`, `/care/modelos-3d`) saem pela CDN antes
 * daqui e não passam por este desvio. Query e o resto do caminho vão junto.
 */
const ENDERECOS_ANTIGOS: [string, string][] = [
  ["/finance", "/contas"],
  ["/care", "/zelo"],
  ["/legal", "/acordo"],
];
export function enderecoNovo(pathname: string): string | null {
  for (const [antigo, novo] of ENDERECOS_ANTIGOS) {
    if (pathname === antigo || pathname.startsWith(antigo + "/")) {
      const resto = pathname.slice(antigo.length);
      if (antigo === "/care" && /^\/(fotos|modelos-3d)(\/|$)/.test(resto)) return null;
      return novo + resto;
    }
  }
  return null;
}
