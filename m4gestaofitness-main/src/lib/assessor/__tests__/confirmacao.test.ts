import { describe, expect, it } from "vitest";
import { lerResposta } from "../confirmacao";

describe("o «sim» que executa", () => {
  it.each(["sim", "Sim!", "SIM.", "s", "pode", "Pode marcar", "ok", "Confirmo", "👍", "isso mesmo", "fechado", "sim, pode"])(
    "%s confirma",
    (t) => expect(lerResposta(t)).toBe("sim"),
  );

  it.each(["não", "Nao", "n", "esquece", "deixa pra lá", "👎", "não precisa"])("%s descarta", (t) =>
    expect(lerResposta(t)).toBe("nao"),
  );

  // como o transcritor devolve o que foi falado: maiúscula, vírgula, ponto
  it.each(["Sim.", "Sim, pode marcar.", "Pode confirmar.", "Tá bom.", "Tá certo.", "Sim, confirmo."])(
    "falado: %s confirma",
    (t) => expect(lerResposta(t)).toBe("sim"),
  );

  it.each(["Não.", "Melhor não.", "Não, pode deixar."])("falado: %s descarta", (t) => expect(lerResposta(t)).toBe("nao"));

  it.each(["Pode deixar.", "Sim, mas muda pra quatro.", "Obrigado."])("falado: %s não decide", (t) =>
    expect(lerResposta(t)).toBeNull(),
  );

  it.each([
    "sim, mas às 16h",
    "pode ser às 10?",
    "cancela",
    "cancelar",
    "simulação",
    "não sei",
    "",
    "   ",
  ])("%s não decide — vai para o modelo", (t) => expect(lerResposta(t)).toBeNull());
});
