import { describe, expect, it } from "vitest";
import {
  oQueOferecer, oQueODiretorPodeFazer, OFERECE_BOTAO,
  type PedidoDeCorrecao, type SituacaoDaDivergencia,
} from "../correcaoPedida";

const pedido = (p: Partial<PedidoDeCorrecao> = {}): PedidoDeCorrecao => ({
  id: "p1", alvo: "escalonamento", estado: "pendente",
  pedidoPorNome: "Gustavo M.", pedidoEm: "2026-09-08T12:31:00Z",
  decididoPorNome: null, decididoEm: null, motivo: null, ...p,
});

/** Divergência conferida e sem pedido — o ponto de partida de quase tudo. */
const base: SituacaoDaDivergencia = { diverge: true, conferidos: true, pedido: null };

describe("oQueOferecer — o caminho feliz", () => {
  it("divergência com os campos conferidos oferece o pedido", () => {
    const r = oQueOferecer(base);
    expect(r.acao).toBe("pedir");
    if (r.acao === "pedir") expect(r.rotulo).toBe("Solicitar correção ao M4 Contas");
  });

  it("sem divergência não há o que pedir", () => {
    expect(oQueOferecer({ ...base, diverge: false }).acao).toBe("nada");
  });

  it("falta conferir → diz o que falta, em vez de deixar o erro para depois", () => {
    // `aplicarCorrecao` já exige campo conferido e responde com exceção. Dizer
    // antes é a mesma regra, dita no lugar onde ela ainda pode ser cumprida.
    const r = oQueOferecer({ ...base, conferidos: false });
    expect(r.acao).toBe("conferir_antes");
    expect(r.motivo).toMatch(/confirme os campos/i);
  });
});

describe("oQueOferecer — o que IMPEDE vem antes do que se quer fazer", () => {
  it("🔴 pedido aberto ganha de tudo — não se pede duas vezes a mesma coisa", () => {
    // Se «pedir» viesse antes, a tela ofereceria um segundo pedido e o índice
    // único do banco recusaria: a pessoa levaria um erro no lugar de uma
    // explicação.
    const r = oQueOferecer({ ...base, pedido: pedido() });
    expect(r.acao).toBe("esperando");
    expect(r.motivo).toContain("Gustavo M.");
  });

  it("pedido aberto ganha até de «falta conferir»", () => {
    const r = oQueOferecer({ diverge: true, conferidos: false, pedido: pedido() });
    expect(r.acao).toBe("esperando");
  });

  it("🔴 sem divergência ganha até de pedido aberto", () => {
    // Um pedido aberto sobre algo que já não diverge é resíduo, não pendência.
    const r = oQueOferecer({ diverge: false, conferidos: true, pedido: pedido() });
    expect(r.acao).toBe("nada");
  });

  it("🔴 «não sei» não vira «pode» nem «não pode»", () => {
    const r = oQueOferecer({ ...base, conferidos: null });
    expect(r.acao).toBe("nao_sei");
    expect(r.motivo).toMatch(/não consegui ler/i);
  });
});

describe("oQueOferecer — a devolução", () => {
  const devolvida = pedido({
    estado: "devolvida", decididoPorNome: "Carlos M.", decididoEm: "2026-09-08T12:47:00Z",
    motivo: "A carência foi renegociada em acordo verbal e o pagamento de Dez/2024 saiu.",
  });

  it("mostra o motivo do Finance, com todas as letras", () => {
    const r = oQueOferecer({ ...base, pedido: devolvida });
    expect(r.acao).toBe("devolvido");
    if (r.acao === "devolvido") {
      expect(r.devolucao).toContain("renegociada");
      expect(r.podePedirDeNovo).toBe(true);
    }
  });

  it("🔴 devolver NÃO fecha a divergência", () => {
    // Fechá-la esconderia um desacordo entre duas pessoas atrás de um status.
    const r = oQueOferecer({ ...base, pedido: devolvida });
    expect(r.motivo).toMatch(/divergência continua aberta/i);
    expect(r.acao).not.toBe("nada");
  });

  it("⭐ o motivo aparece MESMO quando não dá para pedir de novo", () => {
    // A releitura pode ter derrubado a conferência. Esconder o motivo por causa
    // disso faria a pessoa refazer o trabalho sem saber o que já foi respondido.
    const r = oQueOferecer({ diverge: true, conferidos: false, pedido: devolvida });
    expect(r.acao).toBe("devolvido");
    if (r.acao === "devolvido") {
      expect(r.devolucao).toContain("renegociada");
      expect(r.podePedirDeNovo).toBe(false);
    }
  });

  it("devolvida sem motivo gravado não imprime vazio", () => {
    // O banco exige ≥12 caracteres, então isto não deveria existir — mas a tela
    // não pode desenhar uma citação em branco se existir.
    const r = oQueOferecer({ ...base, pedido: pedido({ estado: "devolvida", motivo: null }) });
    if (r.acao === "devolvido") expect(r.devolucao.length).toBeGreaterThan(0);
  });

  it("pedido já aplicado, com a divergência ainda de pé, volta a oferecer o pedido", () => {
    // Aplicado e ainda diverge = é OUTRA divergência, ou a aplicação não pegou.
    // Continuar dizendo «esperando» esconderia as duas.
    const r = oQueOferecer({ ...base, pedido: pedido({ estado: "aplicada" }) });
    expect(r.acao).toBe("pedir");
  });
});

describe("o lado do Finance", () => {
  it("pedido aberto: o diretor decide", () => {
    const r = oQueODiretorPodeFazer(pedido());
    expect(r.decide).toBe(true);
    expect(r.motivo).toMatch(/o cadastro segue como está/i);
  });

  it("já decidido: não decide de novo, e diz quem decidiu", () => {
    const a = oQueODiretorPodeFazer(pedido({ estado: "aplicada", decididoPorNome: "Lucilene M" }));
    expect(a.decide).toBe(false);
    expect(a.motivo).toContain("Lucilene M");
    const d = oQueODiretorPodeFazer(pedido({ estado: "devolvida", decididoPorNome: "Lucilene M" }));
    expect(d.decide).toBe(false);
    expect(d.motivo).toMatch(/devolvido/i);
  });

  it("sem nome de quem decidiu, a frase continua inteira", () => {
    const r = oQueODiretorPodeFazer(pedido({ estado: "aplicada", decididoPorNome: null }));
    expect(r.motivo).toMatch(/já foi aplicado\.$/);
  });
});

describe("OFERECE_BOTAO", () => {
  it("só «pedir» e «devolvido» põem botão de escrita na tela", () => {
    expect(OFERECE_BOTAO).toEqual(["pedir", "devolvido"]);
  });
});
