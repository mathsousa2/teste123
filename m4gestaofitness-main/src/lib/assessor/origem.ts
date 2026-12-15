// A origem pública da requisição (https://m4gestaofitness.com.br ou o preview).
// O `redirect_uri` do Google tem de ser IDÊNTICO na ida e na volta: os dois
// lados calculam pela mesma função.

export const CAMINHO_RETORNO_GOOGLE = "/api/public/assessor-google-retorno";
export const CAMINHO_WEBHOOK = "/api/public/assessor-whatsapp";

export function origemDaRequisicao(request: Request): string {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (host) return `${proto || "https"}://${host}`;
  return new URL(request.url).origin;
}
