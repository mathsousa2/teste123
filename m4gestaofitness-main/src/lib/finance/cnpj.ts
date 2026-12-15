/** Utilitários de CNPJ: máscara 00.000.000/0000-00 e validação de dígitos verificadores. */

export function onlyDigits(s: string): string {
  return (s ?? "").replace(/\D/g, "");
}

export function maskCnpj(s: string): string {
  const d = onlyDigits(s).slice(0, 14);
  let out = d.slice(0, 2);
  if (d.length > 2) out += "." + d.slice(2, 5);
  if (d.length > 5) out += "." + d.slice(5, 8);
  if (d.length > 8) out += "/" + d.slice(8, 12);
  if (d.length > 12) out += "-" + d.slice(12, 14);
  return out;
}

/** Vazio é aceito (não temos os números de todos os contratos). */
export function isValidCnpj(s: string | null | undefined): boolean {
  const d = onlyDigits(s ?? "");
  if (d.length === 0) return true;
  if (d.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(d)) return false;

  const calc = (len: number) => {
    let pos = len - 7;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      sum += Number(d[i]) * pos--;
      if (pos < 2) pos = 9;
    }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };

  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}
