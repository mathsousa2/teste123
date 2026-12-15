/**
 * Formatação de dinheiro APENAS para a apresentação do chat do Orion.
 *
 * A partir de R$ 100.000 o centavo não informa nada e é justamente o que
 * empurra o número para fora da largura do painel — então some. Abaixo disso
 * o centavo fica.
 *
 * NÃO use isto em conferência, conciliação, tolerância de saldo, PDF, e-mail
 * ou telas do app: lá o centavo importa.
 */
export const LIMIAR_SEM_CENTAVOS = 100_000;

export function brlChat(v: number): string {
  const semCentavos = Math.abs(v) >= LIMIAR_SEM_CENTAVOS;
  return v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: semCentavos ? 0 : 2,
    maximumFractionDigits: semCentavos ? 0 : 2,
  });
}
