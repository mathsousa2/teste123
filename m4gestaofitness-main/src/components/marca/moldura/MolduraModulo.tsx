/**
 * Moldura dos módulos (design-m4 v2, aprovada pelo Gustavo em 14/12/2026 no Figma, página «Telas · Aprovadas»):
 * - duas faixas: IDENTIDADE em cima (saudação + céu da IA do módulo) e TRABALHO embaixo (painel claro);
 * - a lateral segue as faixas: a marca do módulo (ícone 64, nome 26) na faixa de cima, centrada com a saudação,
 *   e o menu começando NA LINHA do topo do painel (grade de duas linhas — o alinhamento sai da própria grade);
 * - a unidade/cliente se escolhe na frase da saudação, nunca num seletor repetido na lateral;
 * - tela fixa: quem rola é o painel;
 * - painel que expande (lateral vira trilho de ícones, saudação recolhe); Esc recolhe; a escolha fica guardada;
 * - botão da IA embaixo, no centro do painel; no celular fica no canto direito e se ARRASTA (encaixa na borda
 *   mais próxima, posição guardada; toque curto abre).
 * Cores, marca, IA e céu vêm de quem usa (campo por módulo, nunca `if (modulo)`).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useMyProfile } from "@/components/app/useMyProfile";
import { CeuPoeira, ConstelacaoDaIA, estrelasNoTopo, type CamadaPoeira, type ConstelacaoIA } from "./CeuModulo";
import "./moldura.css";

/**
 * O céu do módulo — DS-22, escolhido pelo Gustavo em 14/12 (proposta G, «mais cheio rumo à IA»):
 * poeira parada e fina (raio 0,6–1,3 px, bem menor que as estrelas da IA), mais densa da esquerda para a
 * direita, envolvendo a constelação; folga de 10 px em volta de CADA estrela da IA (sem buraco em volta da
 * constelação), 14 px do texto da saudação, nada na faixa fina sobre o painel nem em volta do menu e do pé.
 * Só a constelação «respira», num efeito praticamente imperceptível (moldura.css).
 */
const CEU_TOPO: CamadaPoeira = { quantos: 170, r: [0.6, 1.3], a: [0.18, 0.45] };
const CEU_LADO: CamadaPoeira = { quantos: 26, r: [0.6, 1.2], a: [0.15, 0.36] };
function livreTopo(estrelas: { x: number; y: number; r: number }[], x: number, y: number) {
  if (y > 134 - 18 && x > 256 - 18) return false; // faixa fina sobre o painel
  if (x > 262 && x < 860 && y > 16 && y < 126) return false; // saudação e frase
  for (const e of estrelas) if (Math.hypot(x - e.x, y - e.y) < e.r + 10) return false;
  return true;
}
function livreLado(x: number, y: number) {
  return x > 16 && x < 222 && y > 196 && y < 900 - 120; // entre o menu e o pé
}

export type CoresModulo = {
  /** Fundo escuro do módulo (faixa de cima e lateral). */
  fundo: string;
  /** Cor viva do módulo: item ativo, destaques. */
  acento: string;
  /** Painel claro. */
  painel: string;
  /** Texto do menu sobre o fundo escuro. */
  claro: string;
  /** Texto de apoio sobre o fundo escuro e o nome na saudação. */
  tenue: string;
  /** Tom em que as estrelas acendem (nunca verde nos módulos). */
  estrela: string;
};

export type ItemMenu = {
  chave: string;
  rotulo: string;
  para: string;
  /** Parâmetros do endereço (ex.: a unidade escolhida no hub), para o item não perder onde a pessoa está. */
  busca?: Record<string, string>;
  icone: ReactNode;
  ativo: boolean;
  contador?: number | null;
};

const CHAVE_EXPANDIDA = "m4-moldura-expandida";
const CHAVE_IA = "m4-moldura-ia";

function saudacao(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function ler<T>(chave: string, padrao: T): T {
  try {
    const v = window.localStorage.getItem(chave);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}
function gravar(chave: string, valor: unknown) {
  try {
    window.localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* navegação privada: só não lembra */
  }
}

const IconeExpandir = ({ recolher }: { recolher: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {recolher ? (
      <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
    ) : (
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    )}
  </svg>
);

const IconeMenu = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

/**
 * O botão de expandir mora NA LINHA DO TÍTULO de cada tela, ao lado do último botão dela (DS-24, 14/12):
 * a tela põe `<BotaoExpandir />` no seu grupo de ações. Tela que não tem botões no topo não precisa fazer nada —
 * a moldura põe o botão sozinha a 40/48 do painel. Nunca no canto: a 14 px de uma curva de raio 48 ele quebra
 * a regra dos cantos concêntricos.
 */
type CtxExpandir = { expandida: boolean; trocar: (v: boolean) => void; registrar: () => () => void };
const ExpandirCtx = createContext<CtxExpandir | null>(null);

function BotaoExpandirBase({ ctx, naLinha }: { ctx: CtxExpandir; naLinha: boolean }) {
  return (
    <button
      type="button"
      className={naLinha ? "mm-expandir mm-expandir--na-linha" : "mm-expandir"}
      onClick={() => ctx.trocar(!ctx.expandida)}
      aria-pressed={ctx.expandida}
      aria-label={ctx.expandida ? "Recolher o painel" : "Expandir o painel"}
      title={ctx.expandida ? "Recolher (Esc)" : "Expandir"}
    >
      <IconeExpandir recolher={ctx.expandida} />
    </button>
  );
}

/** Para o grupo de ações da linha do título de cada tela. Fora de uma moldura, não aparece. */
export function BotaoExpandir() {
  const ctx = useContext(ExpandirCtx);
  const registrar = ctx?.registrar;
  // depende só do `registrar` (estável): o objeto do contexto muda a cada render e re-registraria em laço
  useEffect(() => (registrar ? registrar() : undefined), [registrar]);
  return ctx ? <BotaoExpandirBase ctx={ctx} naLinha /> : null;
}

export function MolduraModulo({
  cores,
  marca,
  ia,
  ceu,
  frase,
  seletor,
  menu,
  painelFixo = false,
  rotuloMenu,
  children,
}: {
  cores: CoresModulo;
  marca: { nome: string; area: string; simbolo: string };
  ia: { nome: string; descricao: string; constelacao: ConstelacaoIA; simbolo: string };
  ceu: { semente: number; jeito: "espalhada" | "aglomerados" };
  /** Começo da frase sob a saudação, ex.: «Colaboradores de». */
  frase: string;
  /** O que vem depois da frase: a unidade/cliente, em negrito, com o seletor. */
  seletor?: ReactNode;
  menu: ItemMenu[];
  /** O conteúdo cuida da própria rolagem (ex.: Nova admissão com o crachá ao lado). */
  painelFixo?: boolean;
  rotuloMenu: string;
  children: ReactNode;
}) {
  const { data: perfil } = useMyProfile();
  const nome = (perfil?.display_name ?? "").trim().split(/\s+/)[0] ?? "";
  const [expandida, setExpandida] = useState(false);
  const [naLinha, setNaLinha] = useState(0);
  const [gaveta, setGaveta] = useState(false);
  const [balao, setBalao] = useState(false);
  const [ola, setOla] = useState("Olá");

  useEffect(() => {
    setExpandida(ler(CHAVE_EXPANDIDA, false));
    setOla(saudacao());
  }, []);

  const trocar = useCallback((v: boolean) => {
    setExpandida(v);
    gravar(CHAVE_EXPANDIDA, v);
  }, []);
  const registrar = useCallback(() => {
    setNaLinha((n) => n + 1);
    return () => setNaLinha((n) => n - 1);
  }, []);
  const ctxExpandir: CtxExpandir = { expandida, trocar, registrar };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (gaveta) setGaveta(false);
      else if (expandida) trocar(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [expandida, gaveta, trocar]);

  const estilo = {
    "--mm-fundo": cores.fundo,
    "--mm-acento": cores.acento,
    "--mm-painel": cores.painel,
    "--mm-claro": cores.claro,
    "--mm-tenue": cores.tenue,
    "--mm-estrela": cores.estrela,
    "--mm-simbolo": `url("${marca.simbolo}")`,
  } as CSSProperties;

  const itens = (
    <nav className="mm-menu" aria-label={rotuloMenu}>
      {menu.map((m) => (
        <Link
          key={m.chave}
          to={m.para as "/"}
          search={(m.busca ?? {}) as never}
          aria-current={m.ativo ? "page" : undefined}
          title={m.rotulo}
          onClick={() => setGaveta(false)}
        >
          {m.icone}
          <span className="mm-rot">{m.rotulo}</span>
          {m.contador ? <small className="mm-cont">{m.contador}</small> : null}
        </Link>
      ))}
    </nav>
  );

  const pe = (
    <div className="mm-pe">
      <Link to="/hub" title="Voltar ao hub">
        ← <span className="mm-rot">Voltar ao hub</span>
      </Link>
      {perfil?.display_name ? <span className="mm-rot">{perfil.display_name}</span> : null}
    </div>
  );

  const estrelasIA = estrelasNoTopo(ia.constelacao);

  return (
    <div className={`mm m4-marca${expandida ? " mm--expandida" : ""}`} style={estilo}>
      {/* céu da faixa de cima e da lateral — presos às suas áreas, nada nas faixas finas do painel */}
      <div className="mm-ceu-topo" aria-hidden="true">
        <CeuPoeira
          className="mm-poeira"
          semente={ceu.semente}
          jeito={ceu.jeito}
          largura={1440}
          altura={134}
          camadas={[CEU_TOPO]}
          densidade={(x, y) => (livreTopo(estrelasIA, x, y) ? 0.35 + (x / 1440) * 0.65 : 0)}
        />
        <ConstelacaoDaIA className="mm-constelacao" ia={ia.constelacao} semente={ceu.semente + 3} justa />
      </div>
      <div className="mm-ceu-lado" aria-hidden="true">
        <CeuPoeira className="mm-poeira" semente={ceu.semente + 101} jeito={ceu.jeito} largura={256} altura={900} camadas={[CEU_LADO]} densidade={(x, y) => (livreLado(x, y) ? 1 : 0)} />
      </div>

      <div className="mm-marca">
        <span className="mm-icone" aria-hidden="true"><i /></span>
        <div className="mm-rot">
          <b>{marca.nome}</b>
          <span>{marca.area}</span>
        </div>
        <button type="button" className="mm-abre-menu" aria-label="Abrir o menu" aria-expanded={gaveta} onClick={() => setGaveta(true)}>
          <IconeMenu />
        </button>
      </div>

      <header className="mm-topo">
        <h1 className="mm-ola">
          {ola}
          {nome ? <>, <em>{nome}</em></> : null}
        </h1>
        <p className="mm-frase">
          {frase} {seletor}
          {seletor ? "." : null}
        </p>
      </header>

      <aside className="mm-lado">
        {itens}
        {pe}
      </aside>

      <div className="mm-caixa">
        <main className={painelFixo ? "mm-painel mm-painel--fixo" : "mm-painel"}>
          {/* Sem botão na linha do título da tela, a moldura o põe a 40/48 do painel (DS-24). */}
          {naLinha === 0 ? <BotaoExpandirBase ctx={ctxExpandir} naLinha={false} /> : null}
          <ExpandirCtx.Provider value={ctxExpandir}>{children}</ExpandirCtx.Provider>
        </main>
        <BotaoIA ia={ia} onTocar={() => setBalao((b) => !b)} />
        {balao ? (
          <div className="mm-balao" role="status">
            <b>{ia.nome}</b> {ia.descricao}
            <button type="button" onClick={() => setBalao(false)} aria-label="Fechar">×</button>
          </div>
        ) : null}
      </div>

      {gaveta ? (
        <div className="mm-gaveta" role="dialog" aria-modal="true" aria-label={rotuloMenu}>
          <button type="button" className="mm-veu" aria-label="Fechar o menu" onClick={() => setGaveta(false)} />
          <div className="mm-gaveta-corpo">
            <div className="mm-gaveta-marca">
              <span className="mm-icone" aria-hidden="true"><i /></span>
              <div>
                <b>{marca.nome}</b>
                <span>{marca.area}</span>
              </div>
            </div>
            {itens}
            {pe}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * O botão da IA. No computador fica no centro, embaixo do painel. No celular (≤ 900 px) fica no canto
 * direito e se arrasta: encaixa na borda mais próxima, na altura em que foi solto, e a posição fica
 * guardada. Arrastar só começa depois de o dedo andar 8 px — toque curto abre.
 */
function BotaoIA({ ia, onTocar }: { ia: { nome: string; constelacao: ConstelacaoIA; simbolo: string }; onTocar: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ lado: "esq" | "dir"; y: number | null }>({ lado: "dir", y: null });
  const [arrastando, setArrastando] = useState<{ x: number; y: number } | null>(null);
  const inicio = useRef<{ x: number; y: number; moveu: boolean } | null>(null);

  useEffect(() => setPos(ler(CHAVE_IA, { lado: "dir" as const, y: null })), []);

  const celular = () => typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;

  const limitarY = (y: number) => Math.min(Math.max(y, 72), window.innerHeight - 56 - 40);

  return (
    <>
      {arrastando ? (
        <div className="mm-ia-alvos" aria-hidden="true">
          <span className="mm-ia-alvo mm-ia-alvo--esq" />
          <span className="mm-ia-alvo mm-ia-alvo--dir" />
          <span className="mm-ia-dica">Solte perto de uma borda</span>
        </div>
      ) : null}
      <button
        ref={ref}
        type="button"
        className={`mm-ia mm-ia--${pos.lado}${arrastando ? " mm-ia--arrastando" : ""}`}
        style={
          arrastando
            ? ({ left: arrastando.x - 28, top: arrastando.y - 28, right: "auto", bottom: "auto" } as CSSProperties)
            : pos.y !== null
              ? ({ "--mm-ia-y": `${pos.y}px` } as CSSProperties)
              : undefined
        }
        aria-label={`${ia.nome}, a IA do módulo`}
        title={ia.nome}
        onPointerDown={(e) => {
          if (!celular()) return;
          inicio.current = { x: e.clientX, y: e.clientY, moveu: false };
          (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const i = inicio.current;
          if (!i) return;
          if (!i.moveu && Math.hypot(e.clientX - i.x, e.clientY - i.y) < 8) return;
          i.moveu = true;
          setArrastando({ x: e.clientX, y: limitarY(e.clientY) });
        }}
        onPointerUp={(e) => {
          const i = inicio.current;
          inicio.current = null;
          if (i?.moveu) {
            const lado = e.clientX < window.innerWidth / 2 ? "esq" : "dir";
            const nova = { lado, y: limitarY(e.clientY) - 28 } as const;
            setPos(nova);
            gravar(CHAVE_IA, nova);
            setArrastando(null);
          }
        }}
        onPointerCancel={() => {
          inicio.current = null;
          setArrastando(null);
        }}
        onClick={(e) => {
          if (arrastando) {
            e.preventDefault();
            return;
          }
          onTocar();
        }}
      >
        <span className="mm-ia-fundo" />
        <ConstelacaoDaIA className="mm-ia-estrelas" ia={ia.constelacao} semente={11} />
      </button>
    </>
  );
}

/** A unidade/cliente na frase da saudação: o nome em negrito com a setinha; vira seletor se houver mais de um. */
export function SeletorNaFrase({
  valor,
  opcoes,
  onTrocar,
  rotulo,
  todas,
}: {
  valor: string | null | undefined;
  opcoes: { id: string; nome: string }[];
  onTrocar?: (id: string) => void;
  rotulo: string;
  /** Opção «todas» (valor vazio), ex.: «todas as unidades». */
  todas?: string;
}) {
  const atual = opcoes.find((o) => o.id === valor);
  if ((opcoes.length > 1 || todas) && onTrocar) {
    return (
      // O nome escolhido é o que se vê (largura do próprio nome); o <select> fica por cima, transparente —
      // assim a seta cola no nome, em vez de a caixa ter a largura da opção mais longa (14/12).
      <label className="mm-seletor">
        <span className="sr-only">{rotulo}</span>
        <span className="mm-seletor-nome" aria-hidden="true">
          {atual?.nome ?? (todas && !valor ? todas : rotulo)}
          <ChevronDown className="mm-seletor-seta" />
        </span>
        <select value={valor ?? ""} onChange={(e) => onTrocar(e.target.value)}>
          {todas ? <option value="">{todas}</option> : valor ? null : <option value="">{rotulo}</option>}
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return <b className="mm-seletor-fixo">{atual?.nome ?? (todas && !valor ? todas : opcoes[0]?.nome) ?? rotulo}</b>;
}
