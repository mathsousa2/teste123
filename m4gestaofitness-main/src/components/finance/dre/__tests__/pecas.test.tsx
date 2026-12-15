// @vitest-environment jsdom
//
// As peças da tela de Lançamentos por natureza (leva 2b): a régua de respostas, a faixa de
// subtotal, a bolinha, o chip de origem e o «não tem». Olha o HTML que a pessoa vê.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReguaRespostas } from "../ReguaRespostas";
import { Faixa, FaixaTerceiros } from "../Faixa";
import { Ponto } from "../Ponto";
import { ChipOrigem } from "../ChipOrigem";
import { BotaoNaoTem, CampoNaoTem } from "../NaoTem";

afterEach(cleanup);

describe("ReguaRespostas", () => {
  it("diz «N de T respostas dadas» e «faltam K — em branco não é zero», com a barra em warning", () => {
    render(<ReguaRespostas contagem={{ total: 57, respondidas: 12, faltam: 45, naoTem: 2 }} />);
    expect(screen.getByText("12 de 57 respostas dadas")).toBeTruthy();
    expect(screen.getByText("faltam 45 — em branco não é zero")).toBeTruthy();
    const barra = screen.getByTestId("regua-respostas").querySelector("span span") as HTMLElement;
    expect(barra.className).toContain("bg-warning");
    expect(barra.style.width).toBe(`${(12 / 57) * 100}%`);
  });

  it("completo: barra em positive e a palavra «completo»", () => {
    render(<ReguaRespostas contagem={{ total: 57, respondidas: 57, faltam: 0, naoTem: 9 }} />);
    expect(screen.getByText("completo")).toBeTruthy();
    const barra = screen.getByTestId("regua-respostas").querySelector("span span") as HTMLElement;
    expect(barra.className).toContain("bg-positive");
    expect(barra.style.width).toBe("100%");
  });

  it("zero linhas não é «completo»", () => {
    render(<ReguaRespostas contagem={{ total: 0, respondidas: 0, faltam: 0, naoTem: 0 }} />);
    expect(screen.queryByText("completo")).toBeNull();
    expect(screen.getByText("0 de 0 respostas dadas")).toBeTruthy();
  });
});

describe("Faixa", () => {
  it("imprime nome, valor em moeda e o % da receita líquida quando há base", () => {
    render(<Faixa nome="= Margem de Contribuição" valor={80000} base={100000} chave tone="positive" testId="f" />);
    expect(screen.getByText("= Margem de Contribuição")).toBeTruthy();
    expect(screen.getByText("80,0% da receita líquida")).toBeTruthy();
    const valor = screen.getByText((t) => t.replace(/\u00a0/g, " ") === "R$ 80.000,00");
    expect(valor.className).toContain("text-positive");
    expect(valor.className).toContain("text-xl");
    expect(valor.className).toContain("tabular-nums");
  });

  it("a barra da esquerda é a cor de marca no FUNDO — nunca `text-primary`", () => {
    render(<Faixa nome="= Receita Líquida" valor={1} testId="f" />);
    const faixa = screen.getByTestId("f");
    const barra = faixa.querySelector("span") as HTMLElement;
    expect(barra.style.backgroundColor).toBe("var(--primary)");
    expect(faixa.innerHTML).not.toContain("text-primary");
    expect(screen.queryByText(/da receita líquida/)).toBeNull();
  });

  it("tone negative pinta com --destructive", () => {
    render(<Faixa nome="= Resultado Líquido" valor={-5} tone="negative" testId="f" />);
    const valor = screen.getByText((t) => t.replace(/\u00a0/g, " ") === "-R$ 5,00");
    expect(valor.className).toContain("text-destructive");
  });

  it("FaixaTerceiros: N linhas · % dos fixos · valor (singular no 1)", () => {
    const { unmount } = render(<FaixaTerceiros n={10} total={3465} fixos={50000} />);
    expect(screen.getByText("10 linhas · 6,9% dos fixos")).toBeTruthy();
    unmount();
    render(<FaixaTerceiros n={1} total={10} fixos={0} />);
    expect(screen.getByText("1 linha · — dos fixos")).toBeTruthy();
  });
});

describe("Ponto", () => {
  it("em branco é warning, «não tem» é muted-foreground (5,64:1 — accent dava 1,32:1), valor é só um espaçador", () => {
    const { container, rerender } = render(<Ponto estado="em_branco" />);
    expect((container.firstChild as HTMLElement).className).toContain("bg-warning");
    rerender(<Ponto estado="nao_tem" />);
    expect((container.firstChild as HTMLElement).className).toContain("bg-muted-foreground");
    expect((container.firstChild as HTMLElement).className).not.toContain("bg-accent");
    rerender(<Ponto estado="valor" />);
    const el = container.firstChild as HTMLElement;
    expect(el.className).not.toContain("bg-");
    expect(el.style.width).toBe("7px");
  });
});

describe("ChipOrigem", () => {
  it("EVO ajustado ganha o asterisco e a borda em warning (sem sky-400, cor fora da paleta); os outros são mudos", () => {
    const { rerender } = render(<ChipOrigem origem="evo" ajustado title="veio do EVO" />);
    expect(screen.getByText("EVO*").className).toContain("border-warning/60");
    expect(screen.getByText("EVO*").className).not.toContain("sky");
    expect(screen.getByText("EVO*").getAttribute("title")).toBe("veio do EVO");
    rerender(<ChipOrigem origem="cadastro" />);
    expect(screen.getByText("cadastro").className).toContain("border-border");
    rerender(<ChipOrigem origem="calculado" />);
    expect(screen.getByText("calculado")).toBeTruthy();
    rerender(<ChipOrigem origem="banco" />);
    expect(screen.getByText("banco")).toBeTruthy();
  });
});

describe("«não tem»", () => {
  it("o chip-botão chama onClick", () => {
    const onClick = vi.fn();
    render(<BotaoNaoTem onClick={onClick} />);
    fireEvent.click(screen.getByText("não tem"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("o campo mostra «não tem · digite se houver» e digitar um valor desfaz; zero não", () => {
    const onCommit = vi.fn();
    render(<CampoNaoTem onCommit={onCommit} />);
    expect(screen.getByText("não tem · digite se houver")).toBeTruthy();
    const input = screen.getByPlaceholderText("0,00") as HTMLInputElement;
    expect(input.className).toContain("opacity-60");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1.500,00" } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(1500);
  });

  it("desabilitado (mês fechado, somente leitura) o campo diz só «não tem» — não manda digitar o que não se pode", () => {
    render(<CampoNaoTem onCommit={vi.fn()} disabled />);
    expect(screen.getByText("não tem")).toBeTruthy();
    expect(screen.queryByText("não tem · digite se houver")).toBeNull();
    expect((screen.getByPlaceholderText("0,00") as HTMLInputElement).disabled).toBe(true);
  });
});
