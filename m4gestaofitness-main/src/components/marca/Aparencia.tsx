import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

/**
 * Aparência da área do M4: claro, escuro ou automático (segue o aparelho).
 * Pedido do Gustavo em 11/11/2026.
 *
 * ⚠️ Fica guardada NO APARELHO (localStorage), não na pessoa: trocar de
 * celular volta para o padrão. Guardar por pessoa pede coluna no banco
 * (migration) — decisão dele, não feita aqui.
 *
 * O atributo `data-m4-aparencia` no <html> é o que o area.css lê. Desde o
 * rebranding interno (08/12/2026) vale em TODA tela, módulos inclusive: o
 * `<body>` leva `.m4-tema` e um script no `<head>` (__root.tsx) aplica a
 * escolha antes da 1ª pintura.
 */
export type Aparencia = "claro" | "escuro" | "auto";

const CHAVE = "m4_aparencia";
const PADRAO: Aparencia = "claro";

function ler(): Aparencia {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v === "claro" || v === "escuro" || v === "auto") return v;
  } catch {
    /* navegação privada ou armazenamento bloqueado: fica o padrão */
  }
  return PADRAO;
}

function aplicar(v: Aparencia) {
  document.documentElement.dataset.m4Aparencia = v;
}

/** Aplica a aparência guardada. Montado pelo TrilhoM4 em toda tela da área. */
export function useAplicarAparencia() {
  useEffect(() => {
    aplicar(ler());
  }, []);
}

function efetiva(v: Aparencia): "claro" | "escuro" {
  if (v !== "auto") return v;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "escuro"
    : "claro";
}

/**
 * Atalho no trilho (24/11/2026, pedido do Gustavo): alterna claro ⇄ escuro sem
 * abrir Configurações. Em «automático», parte do que o aparelho mostra agora e
 * grava a escolha oposta. Mostra o destino: lua no claro, sol no escuro.
 */
export function BotaoTema({ className }: { className?: string }) {
  const [agora, setAgora] = useState<"claro" | "escuro">("claro");
  useEffect(() => setAgora(efetiva(ler())), []);
  const alternar = () => {
    const nova = agora === "escuro" ? "claro" : "escuro";
    setAgora(nova);
    aplicar(nova);
    try {
      localStorage.setItem(CHAVE, nova);
    } catch {
      /* sem armazenamento: vale só até recarregar */
    }
  };
  const rotulo = agora === "escuro" ? "Mudar para o claro" : "Mudar para o escuro";
  return (
    <button type="button" onClick={alternar} className={className} title={rotulo} aria-label={rotulo}>
      {agora === "escuro" ? <Sun /> : <Moon />}
    </button>
  );
}

/**
 * As três opções lado a lado, para o menu do celular (TopoCelularM4, 08/12/2026):
 * no celular a opção fica à vista, com nome, em vez do ícone que só alterna.
 */
export function SeletorAparencia({ className }: { className?: string }) {
  const [valor, setValor] = useState<Aparencia>(PADRAO);
  useEffect(() => setValor(ler()), []);
  const escolher = (v: Aparencia) => {
    setValor(v);
    aplicar(v);
    try {
      localStorage.setItem(CHAVE, v);
    } catch {
      /* sem armazenamento: vale só até recarregar */
    }
  };
  const opcoes: { v: Aparencia; rotulo: string }[] = [
    { v: "claro", rotulo: "Claro" },
    { v: "escuro", rotulo: "Escuro" },
    { v: "auto", rotulo: "Automático" },
  ];
  return (
    <div role="radiogroup" aria-label="Aparência" className={className}>
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={valor === o.v}
          onClick={() => escolher(o.v)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

export function SecaoAparencia() {
  const [valor, setValor] = useState<Aparencia>(PADRAO);
  useEffect(() => setValor(ler()), []);

  const escolher = (v: Aparencia) => {
    setValor(v);
    aplicar(v);
    try {
      localStorage.setItem(CHAVE, v);
    } catch {
      /* sem armazenamento: vale só até recarregar */
    }
  };

  const opcoes: { v: Aparencia; rotulo: string; texto: string; icone: typeof Sun }[] = [
    { v: "claro", rotulo: "Claro", texto: "Fundo creme, como o site.", icone: Sun },
    { v: "escuro", rotulo: "Escuro", texto: "Fundo marinho, para pouca luz.", icone: Moon },
    {
      v: "auto",
      rotulo: "Automático",
      texto: "Segue o modo do seu celular ou computador.",
      icone: Monitor,
    },
  ];

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold tracking-tight">Aparência</h2>
      <p className="mt-1 text-[13px] text-muted-foreground max-w-[72ch]">
        Vale para o hub, as ferramentas, as configurações e o seu perfil, neste aparelho. Os módulos
        mantêm a identidade de cada um.
      </p>
      <div role="radiogroup" aria-label="Aparência" className="mt-5 grid gap-2 sm:grid-cols-3">
        {opcoes.map((o) => {
          const ativo = valor === o.v;
          return (
            <button
              key={o.v}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => escolher(o.v)}
              className={
                "text-left rounded-xl p-4 transition-colors " +
                (ativo
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-accent")
              }
            >
              <span className="flex items-center gap-2 font-display font-bold text-[15px]">
                <o.icone className="size-4" aria-hidden="true" /> {o.rotulo}
              </span>
              <span
                className={
                  "mt-1 block text-[12.5px] " +
                  (ativo ? "text-primary-foreground" : "text-muted-foreground")
                }
              >
                {o.texto}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/**
 * A tela está escura AGORA? Para quem precisa de cor concreta (SVG pintado por
 * atributo, canvas), que não lê var(). Acompanha a troca no botão do trilho
 * (atributo no <html>) e, em «automático», a troca do aparelho.
 */
export function useTelaEscura(): boolean {
  const [escura, setEscura] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const medir = () => {
      const v = html.dataset.m4Aparencia;
      setEscura(v === "escuro" || (v === "auto" && !!mq?.matches));
    };
    medir();
    const obs = new MutationObserver(medir);
    obs.observe(html, { attributes: true, attributeFilter: ["data-m4-aparencia"] });
    mq?.addEventListener?.("change", medir);
    return () => {
      obs.disconnect();
      mq?.removeEventListener?.("change", medir);
    };
  }, []);
  return escura;
}
