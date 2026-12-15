import { describe, expect, it } from "vitest";
import { enderecoNovo } from "@/lib/modules/enderecos";
import { MODULES } from "@/lib/modules/registry";

describe("enderecoNovo — os endereços antigos dos módulos continuam abrindo", () => {
  it("o QR das etiquetas impressas leva à ficha da máquina no M4 Zelo", () => {
    expect(enderecoNovo("/care/m/RDP002")).toBe("/zelo/m/RDP002");
  });
  it("cada módulo vai para o nome novo, com o resto do caminho", () => {
    expect(enderecoNovo("/finance")).toBe("/contas");
    expect(enderecoNovo("/finance/lancamentos")).toBe("/contas/lancamentos");
    expect(enderecoNovo("/finance/convite")).toBe("/contas/convite");
    expect(enderecoNovo("/care")).toBe("/zelo");
    expect(enderecoNovo("/care/equipamentos")).toBe("/zelo/equipamentos");
    expect(enderecoNovo("/legal/contratos/abc")).toBe("/acordo/contratos/abc");
  });
  it("não mexe nos arquivos estáticos do Zelo nem em quem só começa parecido", () => {
    expect(enderecoNovo("/care/fotos/ss-lp.webp")).toBeNull();
    expect(enderecoNovo("/care/modelos-3d/ss-lp.glb")).toBeNull();
    expect(enderecoNovo("/careers")).toBeNull();
    expect(enderecoNovo("/financeiro")).toBeNull();
    expect(enderecoNovo("/contas/lancamentos")).toBeNull();
    expect(enderecoNovo("/hub")).toBeNull();
  });
  it("o registry já aponta para os endereços novos", () => {
    expect(MODULES.finance.pathPrefix).toBe("/contas");
    expect(MODULES.care.pathPrefix).toBe("/zelo");
    expect(MODULES.legal.pathPrefix).toBe("/acordo");
  });
});
