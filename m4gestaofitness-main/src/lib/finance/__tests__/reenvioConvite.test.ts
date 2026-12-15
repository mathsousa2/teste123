import { describe, it, expect } from "vitest";
import { executarReenvio, type DepsReenvio, type CadastroDoConvidado } from "../conviteReenvio";

const T0 = Date.parse("2026-08-12T12:00:00.000Z");

/** "Banco" de mentira: o registro da pessoa e o histórico de convites. */
function banco() {
  const registro: CadastroDoConvidado & { unidadesPct: number[] } = {
    id: "u1", nome: "Ana", email: "Ana@Exemplo.com",
    papel: "socio_investidor", unidades: ["Aricanduva"], unidadesPct: [30],
  };
  let ultimo: string | null = null;
  const enviados: Array<{ para: string; cadastro: CadastroDoConvidado; link: string }> = [];
  const deps = (over: Partial<DepsReenvio> = {}): DepsReenvio => ({
    ehAdmin: true,
    agora: T0,
    leitura: {
      lerCadastro: async () => ({ ...registro }),
      ultimoConvite: async () => ultimo,
    },
    gerarLink: async () => "https://link-de-uso-unico",
    enviar: async (a) => { enviados.push(a); },
    ...over,
  });
  return {
    registro, enviados, deps,
    marcarEnvio: (iso: string) => { ultimo = iso; },
    snapshot: () => JSON.stringify(registro),
  };
}

describe("reenvio de convite", () => {
  it("não altera papel, unidades nem cadastro", async () => {
    const b = banco();
    const antes = b.snapshot();
    await executarReenvio("u1", b.deps());
    expect(b.snapshot()).toBe(antes);
    expect(b.enviados).toHaveLength(1);
    // O conteúdo sai do banco, não da tela.
    expect(b.enviados[0].cadastro.papel).toBe("socio_investidor");
    expect(b.enviados[0].cadastro.unidades).toEqual(["Aricanduva"]);
    expect(b.enviados[0].para).toBe("ana@exemplo.com");
  });

  it("recusa reenvio dentro de 2 minutos com a mensagem certa", async () => {
    const b = banco();
    b.marcarEnvio(new Date(T0 - 40_000).toISOString());
    await expect(executarReenvio("u1", b.deps())).rejects.toThrow(
      "Convite reenviado há menos de 2 minutos. Aguarde 1 min 20 s para reenviar.",
    );
    expect(b.enviados).toHaveLength(0);
  });

  it("passa depois de 2 minutos", async () => {
    const b = banco();
    b.marcarEnvio(new Date(T0 - 3 * 60_000).toISOString());
    const r = await executarReenvio("u1", b.deps());
    expect(r.email).toBe("ana@exemplo.com");
    expect(b.enviados).toHaveLength(1);
  });

  it("recusa quem não é admin, e nem lê o cadastro", async () => {
    const b = banco();
    let leu = false;
    const deps = b.deps({
      ehAdmin: false,
      leitura: {
        lerCadastro: async () => { leu = true; return { ...b.registro }; },
        ultimoConvite: async () => null,
      },
    });
    await expect(executarReenvio("u1", deps)).rejects.toThrow(
      "Apenas administradores podem reenviar convites.",
    );
    expect(leu).toBe(false);
    expect(b.enviados).toHaveLength(0);
  });

  it("recusa quando a pessoa não tem e-mail", async () => {
    const b = banco();
    const deps = b.deps({
      leitura: { lerCadastro: async () => null, ultimoConvite: async () => null },
    });
    await expect(executarReenvio("u1", deps)).rejects.toThrow("não tem e-mail cadastrado");
  });
});
