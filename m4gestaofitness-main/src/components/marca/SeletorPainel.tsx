import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown } from "lucide-react";
import { listarMeusPaineis } from "@/lib/m4/paineis.functions";
import { lembrarPainel, painelAtual, ultimoPainel, type MarcaDoPainel, type Painel } from "@/lib/m4/paineis";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import "@/components/marca/seletor-painel.css";

/**
 * Seletor de painel no hub (Gustavo, 09/12/2026): o lugar entra na frase que já existe
 * («Escolha um módulo para começar em Aricanduva ▾» — proposta A, estilo 2: negrito creme e a
 * setinha, nada embaixo). A lista é a «marcas × unidades» (proposta 3) com o símbolo SOLTO.
 * No celular a lista sobe de baixo, como folha. Nome da marca só aparece na lista.
 */
export function SeletorPainel({ doEndereco }: { doEndereco: string | null }) {
  const ler = useServerFn(listarMeusPaineis);
  const { data } = useQuery({ queryKey: ["m4", "meus-paineis"], queryFn: () => ler(), staleTime: 60_000, retry: false });
  const [aberto, setAberto] = useState(false);
  const ancora = useRef<HTMLButtonElement>(null);
  const paineis = data?.paineis ?? [];
  const atual = data ? painelAtual(paineis, doEndereco, ultimoPainel()) : null;

  useEffect(() => {
    if (atual && doEndereco) lembrarPainel(atual.chave);
  }, [atual, doEndereco]);

  // Sem painel (ainda lendo, ou pessoa sem atuação no modelo novo): a frase de sempre.
  if (!data || !paineis.length) return <p>Escolha um módulo para começar.</p>;
  if (doEndereco && !atual)
    return (
      <p>
        Este endereço não é um painel seu.{" "}
        <span className="m4u-ancora">
          <button ref={ancora} type="button" className="m4u-a" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
            Escolher um painel
            <ChevronDown aria-hidden="true" />
          </button>
        </span>
        {aberto && <Lista marcas={data.marcas} paineis={paineis} atual={null} ancora={ancora} fechar={() => setAberto(false)} />}
      </p>
    );
  if (paineis.length === 1)
    return (
      <p>
        Escolha um módulo para começar em <b className="m4u-fixo">{atual!.nome}</b>.
      </p>
    );
  return (
    <p>
      Escolha um módulo para começar em{" "}
      <span className="m4u-ancora">
        <button ref={ancora} type="button" className="m4u-a" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {atual!.nome}
          <ChevronDown aria-hidden="true" />
        </button>
      </span>
      .{aberto && <Lista marcas={data.marcas} paineis={paineis} atual={atual} ancora={ancora} fechar={() => setAberto(false)} />}
    </p>
  );
}

function useCelular() {
  const [cel, setCel] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const f = () => setCel(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return cel;
}

function Lista({
  marcas,
  paineis,
  atual,
  ancora,
  fechar,
}: {
  marcas: MarcaDoPainel[];
  paineis: Painel[];
  atual: Painel | null;
  ancora: React.RefObject<HTMLButtonElement | null>;
  fechar: () => void;
}) {
  const navigate = useNavigate();
  const cel = useCelular();
  const caixa = useRef<HTMLDivElement>(null);
  const [marca, setMarca] = useState(atual?.marcaId ?? marcas.find((m) => m.id !== "m4")?.id ?? marcas[0]?.id);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // A largura vem do conteúdo (DS-30): mede a caixa já desenhada (invisível) e só então a posiciona.
  useLayoutEffect(() => {
    if (cel || !ancora.current || !caixa.current) return;
    const r = ancora.current.getBoundingClientRect();
    const largura = caixa.current.getBoundingClientRect().width;
    setPos({ left: Math.max(16, Math.min(r.left + r.width / 2 - largura / 2, window.innerWidth - largura - 16)), top: r.bottom + 10 });
  }, [cel, ancora, marca]);

  useEffect(() => {
    const fora = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!caixa.current?.contains(t) && !ancora.current?.contains(t)) fechar();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        fechar();
        ancora.current?.focus();
      }
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    caixa.current?.querySelector<HTMLButtonElement>(".mc3.on, .li.at, button")?.focus();
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [fechar, ancora]);

  function abrir(p: Painel) {
    lembrarPainel(p.chave);
    fechar();
    navigate({ to: `/${p.chave}` });
  }

  const daMarca = paineis.filter((p) => p.marcaId === marca);
  // DS-30 + D-98 (15/12): o sistema é da marca e o modelo costuma ser o mesmo — quando todas as unidades
  // da marca têm o mesmo modelo e o mesmo sistema, eles aparecem UMA vez, no cabeçalho; senão, em cada linha.
  const iguais =
    daMarca.length > 1 &&
    daMarca.every((p) => p.detalhe === daMarca[0]!.detalhe && (p.sistema ?? null) === (daMarca[0]!.sistema ?? null));
  const cab = iguais ? daMarca[0]! : null;
  const plural = (d: string | null) => (d === "Franquia" ? "Franquias" : d === "Marca própria" ? "Unidades próprias" : d);
  const corpo = (
    <div
      ref={caixa}
      className={`m4u-pop v3${cel ? " folha" : ""}`}
      role="dialog"
      aria-label="Trocar de painel"
      style={cel ? undefined : pos ? { left: pos.left, top: pos.top } : { visibility: "hidden" }}
    >
      {cel && <div className="tit">Trocar de unidade</div>}
      <div className={`c3${cel ? " cel" : ""}`}>
        <div className="c3m">
          {marcas.map((m) => (
            <button key={m.id} type="button" className={`mc3${m.id === marca ? " on" : ""}`} aria-pressed={m.id === marca} onClick={() => setMarca(m.id)}>
              <SimboloSolto marca={m} t={30} />
              <span>
                <b>{m.id === "m4" ? "M4" : m.nome}</b>
                {!cel && <small>{m.sub}</small>}
              </span>
            </button>
          ))}
        </div>
        <div className="c3u">
          {cab && (cab.detalhe || cab.logoSistema) && (
            <div className="cab">
              <span>
                {plural(cab.detalhe)}
                {cab.detalhe && cab.logoSistema ? " · sistema" : cab.logoSistema ? "Sistema" : ""}
              </span>
              {cab.logoSistema && <img className="sis" src={cab.logoSistema} alt={cab.sistema ?? ""} title={cab.sistema ?? ""} />}
            </div>
          )}
          {daMarca.map((p) => {
            const at = p.chave === atual?.chave;
            const logo = p.logoSistema ?? undefined;
            return (
              <button key={p.chave} type="button" className={`li${at ? " at" : ""}${cab ? " so" : ""}`} aria-current={at ? "page" : undefined} onClick={() => abrir(p)}>
                <span className="tx">
                  <b>{p.nome}</b>
                  {!cab && p.detalhe && <small>{p.detalhe}</small>}
                </span>
                {!cab && logo && <img className="sis" src={logo} alt={p.sistema ?? ""} title={p.sistema ?? ""} />}
                <span className="ok" aria-hidden="true">{at && <Check />}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
  return createPortal(
    <>
      {cel && <div className="m4u-veu" onClick={fechar} aria-hidden="true" />}
      {corpo}
    </>,
    document.body,
  );
}

/** Símbolo da marca sem caixa (decisão 09/12: «Solto»). M4 = o símbolo do kit; demais = o símbolo na cor da marca. */
function SimboloSolto({ marca, t }: { marca: MarcaDoPainel; t: number }) {
  if (marca.id === "m4")
    return (
      <span className="ms" style={{ width: t, height: t }}>
        <SimboloM4 m="#0F2E3D" quatro="#3E8E3A" titulo="" className="ms-m4" />
      </span>
    );
  if (!marca.simbolo)
    return (
      <span className="ms ms-letra" style={{ width: t, height: t }} aria-hidden="true">
        {marca.nome.slice(0, 1)}
      </span>
    );
  return (
    <span className="ms" style={{ width: t, height: t }} aria-hidden="true">
      <img src={marca.simbolo} alt="" style={{ width: "86%", height: "86%", objectFit: "contain" }} />
    </span>
  );
}
