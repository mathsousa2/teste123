// Quebra por unidade: quem está fora da curva e o que é linha de total.
// Módulo puro — a tabela só pinta o que este cálculo apontar.

export function ehLinhaDeTotal(rotulo: string): boolean {
  return /^(total|rede|consolidado|soma)\b/i.test(rotulo.trim());
}

/**
 * A unidade fora da curva: a que mais se afasta da mediana das demais, e só
 * quando esse afastamento passa de 60% da mediana. Com menos de três valores
 * não existe curva — nada é apontado.
 */
export function indiceForaDaCurva(valores: (number | null | undefined)[]): number | null {
  const nums = valores.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
  const validos = nums.filter((v): v is number => v !== null);
  if (validos.length < 3) return null;

  const ordenado = [...validos].sort((a, b) => a - b);
  const meio = Math.floor(ordenado.length / 2);
  const mediana =
    ordenado.length % 2 ? ordenado[meio]! : (ordenado[meio - 1]! + ordenado[meio]!) / 2;
  const escala = Math.abs(mediana);
  if (escala === 0) return null;

  let alvo: number | null = null;
  let pior = 0;
  nums.forEach((v, i) => {
    if (v === null) return;
    const d = Math.abs(v - mediana);
    if (d > pior) {
      pior = d;
      alvo = i;
    }
  });
  return pior > escala * 0.6 ? alvo : null;
}
