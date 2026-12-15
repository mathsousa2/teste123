// @vitest-environment jsdom
//
// O bug: o botão "Salvar unidades" montava o array de assigns SEM o campo
// `espelhaDe`, então a escolha do select "Esta cota é a mesma de…" se perdia
// na fronteira entre o estado do componente e o onConfirm. Este teste monta o
// EditUnitsModal, escolhe um espelho e verifica que onConfirm chega com o
// campo preenchido. Também confere que voltar para "Cota própria" manda null.
import { describe, it, expect, vi, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditUnitsModal } from "@/routes/_authenticated/contas/usuarios";

let container: HTMLDivElement;
let root: Root;

async function montar() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const target = {
    id: "patricia",
    name: "Patricia M",
    role: "viewer" as const,
    currentUnits: [{ unitId: "u-rdp", pct: 33, espelhaDe: null }],
  };
  const units = [{ id: "u-rdp", name: "Rio das Pedras", color: "#B51F14" }];
  const sociosPorUnidade = {
    "u-rdp": [{ id: "claudio", name: "Claudio VB", pct: 33, espelhaDe: null }],
  };
  const onConfirm = vi.fn();
  await act(async () => {
    root.render(
      <EditUnitsModal
        target={target}
        units={units}
        sociosPorUnidade={sociosPorUnidade}
        onClose={() => {}}
        onConfirm={onConfirm}
        submitting={false}
      />,
    );
  });
  return { onConfirm };
}

(globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("EditUnitsModal — espelhaDe na fronteira onConfirm", () => {
  it("envia espelhaDe preenchido quando se escolhe um espelho", async () => {
    const { onConfirm } = await montar();

    // Abre o select e escolhe "Claudio VB".
    const select = container.querySelector("select") as HTMLSelectElement;
    await act(() => {
      select.value = "claudio";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // Clica em "Salvar unidades".
    const btn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Salvar unidades"),
    ) as HTMLButtonElement;
    await act(() => btn.click());

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const assigns = onConfirm.mock.calls[0][0] as Array<{
      unitId: string;
      pct: number;
      espelhaDe?: string | null;
    }>;
    expect(assigns).toHaveLength(1);
    expect(assigns[0].unitId).toBe("u-rdp");
    expect(assigns[0].espelhaDe).toBe("claudio");
  });

  it("envia espelhaDe null quando se volta para 'Cota própria'", async () => {
    // Parte de uma situação onde o espelho JÁ ESTÁ marcado.
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const target = {
      id: "patricia",
      name: "Patricia M",
      role: "viewer" as const,
      currentUnits: [{ unitId: "u-rdp", pct: 33, espelhaDe: "claudio" }],
    };
    const units = [{ id: "u-rdp", name: "Rio das Pedras", color: "#B51F14" }];
    const sociosPorUnidade = {
      "u-rdp": [{ id: "claudio", name: "Claudio VB", pct: 33, espelhaDe: null }],
    };
    const onConfirm = vi.fn();
    await act(async () => {
      root.render(
        <EditUnitsModal
          target={target}
          units={units}
          sociosPorUnidade={sociosPorUnidade}
          onClose={() => {}}
          onConfirm={onConfirm}
          submitting={false}
        />,
      );
    });

    const select = container.querySelector("select") as HTMLSelectElement;
    expect(select.value).toBe("claudio");

    // Volta para "Cota própria".
    await act(() => {
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const btn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Salvar unidades"),
    ) as HTMLButtonElement;
    await act(() => btn.click());

    const assigns = onConfirm.mock.calls[0][0] as Array<{
      espelhaDe?: string | null;
    }>;
    expect(assigns[0].espelhaDe).toBeNull();
  });
});
