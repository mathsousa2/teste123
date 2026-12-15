import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { X, Send, History, Pin, PinOff } from "lucide-react";
import { usePeriod } from "@/components/app/PeriodContext";
import { BotaoDitado } from "@/components/app/BotaoDitado";
import { useTecladoVirtual } from "@/components/app/useTecladoVirtual";
import {
  alturaDoCompositor,
  ALTURA_UMA_LINHA,
  ALTURA_MAXIMA,
  enterEnvia,
} from "@/lib/finance/compositor";
import { useMyProfile } from "@/components/app/useMyProfile";

import { listUnits } from "@/lib/finance/entries.functions";
import { listMesesFechados } from "@/lib/finance/freeze.functions";
import { perguntarFinance, type RespostaIA } from "@/lib/finance/ia/ask.functions";
import { ORION } from "@/lib/finance/ia/identidade";
import { planejarAbertura, saudacaoEmDuasLinhas } from "@/lib/finance/ia/abertura";
import { abrirOrion, ouvirOrion } from "@/lib/finance/ia/orionBus";
import { humanizarProcedencia } from "@/lib/finance/ia/procedencia";
import { carimbosDaResposta, COR_ETIQUETA, etiquetaDePeriodo } from "@/lib/finance/ia/etiquetas";
import {
  OPCOES_AMORTIZACAO,
  PERGUNTA_AMORTIZACAO,
  PERGUNTA_APORTE,
  perguntaComPremissa,
  precisaPremissaDeAmortizacao,
} from "@/lib/finance/ia/elicitacao";
import {
  desafixar,
  fixar,
  gravarPerguntas,
  lerPerguntas,
  registrar,
  type PerguntasSalvas,
} from "@/lib/finance/ia/perguntasSalvas";

import { CARREGANDO_PADRAO, textoDeCarregamento } from "@/lib/finance/ia/carregamento";
import { OrionMark, OrionLogo, OrionEstrelas, OrionLoading } from "@/components/finance/OrionMark";

import { OrionEtiquetas } from "@/components/finance/OrionEtiquetas";
import { CartaoElicitacao, CartaoValor } from "@/components/finance/OrionElicitacao";
import { MONTHS_FULL } from "@/lib/finance/schema";
import { cn } from "@/lib/utils";
import { OrionResultados } from "@/components/finance/OrionResultados";
import { partesDeTexto } from "@/lib/finance/ia/textoRico";
import { mensagemAmigavel, podeEnviar } from "@/lib/finance/ia/falhas";

interface Turno {
  pergunta: string;
  resposta?: RespostaIA;
  erro?: string;
  /** premissa pendente: o Orion pergunta antes de responder */
  elic?: { escolha: "sem" | "com" | null; aporte: number | null };
}

/**
 * Único caminho de texto do balão: **negrito** vira negrito e QUALQUER outra
 * marcação é removida — nada de asterisco cru na tela, venha de texto fixo,
 * leitura, ressalva ou do que o modelo escrever.
 */
function TextoComNegrito({ texto }: { texto: string }) {
  return (
    <>
      {partesDeTexto(texto).map((p, i) =>
        p.negrito ? (
          <strong key={i} className="font-medium text-foreground/90">
            {p.texto}
          </strong>
        ) : (
          <span key={i}>{p.texto}</span>
        ),
      )}
    </>
  );
}

/** Envelope de chegada: opacidade + leve subida, sem biblioteca nova. */
function Chegada({
  visivel,
  animar,
  children,
  className,
  ...props
}: {
  visivel: boolean;
  animar: boolean;
  children: React.ReactNode;
  className?: string;
} & React.HTMLAttributes<HTMLDivElement>) {
  if (!visivel) return null;
  return (
    <div
      className={className}
      style={animar ? { animation: "orion-chegada .32s ease-out both" } : undefined}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * ESTADO VAZIO — logo e a saudação POR HORÁRIO em duas linhas, nada mais.
 * Aqui NUNCA entra o texto de identidade (`ORION.saudacao`/`ORION.tagline`):
 * aquele é a resposta ao "olá", não o cumprimento da tela.
 */
export function TelaVazia({
  saudacao,
  animar = false,
}: {
  saudacao: { saudacao: string; nome: string };
  animar?: boolean;
}) {
  return (
    <Chegada
      visivel
      animar={animar}
      data-testid="orion-tela-vazia"
      className="flex flex-col items-center justify-center text-center gap-4"
    >
      <OrionLogo size={60} className="shrink-0 rounded-full" />
      <div className="leading-tight" style={{ fontSize: 29 }} data-testid="orion-saudacao">
        <div style={{ fontWeight: 200 }}>
          {saudacao.saudacao}
          {saudacao.nome ? "," : ""}
        </div>
        {saudacao.nome && <div style={{ fontWeight: 500 }}>{saudacao.nome}</div>}
      </div>
    </Chegada>
  );
}

export function FinanceAssistant() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { unit, year, month } = usePeriod();
  const [open, setOpen] = useState(false);
  const [texto, setTexto] = useState("");
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [rotuloCarregando, setRotuloCarregando] = useState(CARREGANDO_PADRAO);

  const fimRef = useRef<HTMLDivElement>(null);
  const entradaRef = useRef<HTMLTextAreaElement>(null);
  const perguntar = useServerFn(perguntarFinance);
  const teclado = useTecladoVirtual();
  const { data: perfil } = useMyProfile();
  // Saudação da TELA VAZIA: por horário + primeiro nome. Nunca o texto de
  // identidade (ORION.saudacao/tagline) — aquele é a resposta ao "olá".
  const saudacao = useMemo(
    () => saudacaoEmDuasLinhas(perfil?.display_name),
    [perfil?.display_name],
  );

  /** Zera a altura e reaplica pelo conteúdo — o campo cresce, nunca rola na horizontal. */
  const ajustarAltura = useCallback(() => {
    const el = entradaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${alturaDoCompositor(el.scrollHeight, ALTURA_MAXIMA)}px`;
  }, []);

  // ---- abertura: estado vazio centralizado, animado só quando é chegada nova
  const [plano, setPlano] = useState({ mostrarCartao: false, animar: false });
  useEffect(() => {
    if (!open) return;
    setPlano(planejarAbertura());
  }, [open]);

  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: () => listUnits(),
    staleTime: 60_000,
    enabled: open,
  });

  const unitId = unit === "ALL" ? null : unit;
  const unitNome = unitId
    ? (units.find((u) => u.id === unitId)?.name ?? null)
    : "Rede (todas as unidades)";

  // Estado do período vem do banco (mês conciliado ou não), nunca do modelo.
  const mesesFechadosFn = useServerFn(listMesesFechados);
  const { data: fechados = [] } = useQuery({
    queryKey: ["orion-meses-fechados", unitId, year],
    queryFn: () => mesesFechadosFn({ data: { unitId, anos: [year] } }),
    staleTime: 60_000,
    enabled: open,
  });

  const periodo = useMemo(
    () => ({
      year,
      month,
      fechado: fechados.includes(`${year}-${month}`),
      mesPorExtenso: MONTHS_FULL[month] ?? "",
    }),
    [fechados, year, month],
  );

  // ---- lateral: perguntas recentes e fixadas (por aparelho) ---------------
  const [salvas, setSalvas] = useState<PerguntasSalvas>({ fixadas: [], recentes: [] });
  const [lateral, setLateral] = useState(false);
  useEffect(() => {
    if (open) setSalvas(lerPerguntas());
  }, [open]);

  // memória de conversa: os últimos 6 turnos completos vão junto na pergunta
  const turnosRef = useRef<Turno[]>([]);
  turnosRef.current = turnos;

  /** Chama o servidor e grava a resposta no turno indicado. */
  const responder = useCallback(
    async (indice: number, q: string) => {
      const historico = turnosRef.current
        .filter((t) => t.resposta)
        .slice(-6)
        .map((t) => ({
          pergunta: t.pergunta.slice(0, 500),
          resposta: (t.resposta?.resposta ?? "").slice(0, 2000),
          ferramenta: t.resposta?.ferramenta ?? null,
        }));
      setRotuloCarregando(textoDeCarregamento(q));
      setCarregando(true);

      try {
        const r = await perguntar({
          data: { pergunta: q, contexto: { unitId, unitNome, year, month }, historico },
        });
        setTurnos((t) => t.map((x, i) => (i === indice ? { ...x, resposta: r } : x)));
      } catch (e) {
        // Regra do componente: erro estruturado (JSON do validador, por
        // exemplo) NUNCA chega à tela — sempre vira frase em português.
        const msg = mensagemAmigavel(e);
        setTurnos((t) => t.map((x, i) => (i === indice ? { ...x, erro: msg } : x)));
      } finally {
        setCarregando(false);
      }
    },
    [perguntar, unitId, unitNome, year, month],
  );

  const enviar = useCallback(
    async (pergunta: string) => {
      const q = pergunta.trim();
      if (!podeEnviar(q)) return;
      setTexto("");
      baseRef.current = "";
      setLateral(false);
      // Depois de enviar o campo volta a uma linha (o valor some, mas a altura
      // inline ficaria grudada se não resetássemos aqui).
      if (entradaRef.current) entradaRef.current.style.height = `${ALTURA_UMA_LINHA}px`;

      setSalvas((s) => gravarPerguntas(registrar(s, q)));

      const precisa = precisaPremissaDeAmortizacao(q);
      const indice = turnosRef.current.length;
      setTurnos((t) => [
        ...t,
        precisa ? { pergunta: q, elic: { escolha: null, aporte: null } } : { pergunta: q },
      ]);
      if (precisa) return;
      await responder(indice, q);
    },
    [responder],
  );

  /** A premissa escolhida vira pergunta completa, montada aqui. */
  const escolherPremissa = useCallback(
    (indice: number, escolha: "sem" | "com") => {
      const base = turnosRef.current[indice]?.pergunta ?? "";
      setTurnos((t) =>
        t.map((x, i) => (i === indice ? { ...x, elic: { escolha, aporte: null } } : x)),
      );
      if (escolha === "sem") void responder(indice, perguntaComPremissa(base, "sem"));
    },
    [responder],
  );

  const simularAporte = useCallback(
    (indice: number, reais: number) => {
      const base = turnosRef.current[indice]?.pergunta ?? "";
      setTurnos((t) =>
        t.map((x, i) => (i === indice ? { ...x, elic: { escolha: "com", aporte: reais } } : x)),
      );
      void responder(indice, perguntaComPremissa(base, "com", reais));
    },
    [responder],
  );

  // ditado: o texto reconhecido ACRESCENTA ao que já estava no campo e nunca envia sozinho
  const baseRef = useRef("");
  const aoDitar = useCallback(
    (t: string, parcial: boolean) => {
      const base = baseRef.current;
      const junto = base ? `${base.replace(/\s+$/, "")} ${t}` : t;
      if (!parcial) baseRef.current = junto;
      setTexto(junto);
      // Ditado também faz o campo crescer — a altura segue o conteúdo, venha de onde vier.
      requestAnimationFrame(ajustarAltura);
    },
    [ajustarAltura],
  );

  // abrir por qualquer gatilho (cabeçalho, flutuante, portal)
  useEffect(
    () =>
      ouvirOrion((pergunta) => {
        setOpen(true);
        if (pergunta) void enviar(pergunta);
        setTimeout(() => entradaRef.current?.focus(), 80);
      }),
    [enviar],
  );

  // atalho de teclado ⌘K / Ctrl+K
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        setTimeout(() => entradaRef.current?.focus(), 80);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turnos, carregando]);

  // teclado subiu: leva a conversa para o fim (só o campo se move, a tela não)
  useEffect(() => {
    if (teclado > 0) fimRef.current?.scrollIntoView({ block: "end" });
  }, [teclado]);

  if (!pathname.startsWith("/contas")) return null;

  return (
    <>
      {/* Mobile: botão flutuante discreto (só o símbolo). No desktop o gatilho vive no cabeçalho. */}
      <button
        type="button"
        onClick={() => abrirOrion()}
        aria-label={`Abrir ${ORION.nome}`}
        title={ORION.nome}
        className={cn(
          "sm:hidden fixed z-40 right-4 size-11 rounded-full border border-border/60 bg-card/90 backdrop-blur",
          "flex items-center justify-center text-primary shadow-lg transition hover:border-primary/50",
          open && "hidden",
        )}
        style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <OrionLogo size={22} className="rounded-full" />
      </button>

      {open && (
        <>
          <style>{`@keyframes orion-chegada{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){[style*="orion-chegada"]{animation:none!important}}`}</style>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
          <div
            className={cn(
              // celular: tela cheia. sm+: painel flutuante, 24px de folga.
              "fixed z-50 right-0 top-0 bottom-0 h-[100dvh] w-full border-l border-border/60 rounded-none",
              "sm:right-6 sm:top-6 sm:bottom-6 sm:h-[calc(100dvh-48px)] sm:w-[420px] lg:w-[480px]",
              "sm:rounded-[18px] sm:border sm:border-border/60",
              "bg-card shadow-2xl flex flex-col overflow-hidden",
            )}
          >
            {/* FAIXA 1 — topo fixo, duas linhas apenas */}
            <div
              className="shrink-0 px-4 py-3 border-b border-border/60 flex items-start justify-between gap-3 bg-card"
              style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <OrionLogo size={28} className="shrink-0 mt-0.5 rounded-full" />
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold leading-tight">{ORION.nome}</div>
                  <div className="text-[11.5px] text-muted-foreground leading-tight">
                    Assistente de I.A. do M4 Contas
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLateral((v) => !v)}
                  aria-label="Perguntas recentes e fixadas"
                  aria-expanded={lateral}
                  className="size-11 sm:size-9 rounded-md border border-border/60 flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <History className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar"
                  className="size-11 sm:size-9 rounded-md border border-border/60 flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* LATERAL — guarda a pergunta, não a resposta: tocar refaz a consulta */}
            {lateral && (
              <div className="shrink-0 max-h-[45%] overflow-y-auto border-b border-border/60 px-4 py-3 space-y-3 bg-card">
                {(["Fixadas", "Perguntas recentes"] as const).map((titulo) => {
                  const lista = titulo === "Fixadas" ? salvas.fixadas : salvas.recentes;
                  return (
                    <div key={titulo} className="space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {titulo}
                      </div>
                      {lista.length === 0 ? (
                        <div className="text-[12px] text-muted-foreground/70">
                          {titulo === "Fixadas"
                            ? "Nenhuma pergunta fixada."
                            : "Nenhuma pergunta ainda."}
                        </div>
                      ) : (
                        lista.map((q) => (
                          <div key={q} className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void enviar(q)}
                              className="flex-1 min-w-0 min-h-[44px] text-left text-[13px] leading-snug hover:text-primary"
                            >
                              <span className="line-clamp-2">{q}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSalvas((s) =>
                                  gravarPerguntas(
                                    titulo === "Fixadas" ? desafixar(s, q) : fixar(s, q),
                                  ),
                                )
                              }
                              aria-label={
                                titulo === "Fixadas" ? "Desafixar pergunta" : "Fixar pergunta"
                              }
                              className="size-11 shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground"
                            >
                              {titulo === "Fixadas" ? (
                                <PinOff className="size-3.5" />
                              ) : (
                                <Pin className="size-3.5" />
                              )}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* FAIXA 2 — conversa, a única que rola */}

            <div
              className={cn(
                "flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 text-sm flex flex-col",
                turnos.length === 0 && !texto.trim() ? "justify-center" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "space-y-5 w-full",
                  turnos.length === 0 && !texto.trim() ? "" : "mt-auto",
                )}
              >
                {turnos.length === 0 && !texto.trim() && (
                  <TelaVazia saudacao={saudacao} animar={plano.animar} />
                )}

                {turnos.map((t, i) => (
                  <div key={i} className="space-y-2.5">
                    <div
                      className="flex items-start justify-end gap-1.5"
                      style={{ animation: "orion-chegada .25s ease-out both" }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSalvas((s) =>
                            gravarPerguntas(
                              s.fixadas.includes(t.pergunta)
                                ? desafixar(s, t.pergunta)
                                : fixar(s, t.pergunta),
                            ),
                          )
                        }
                        aria-label={
                          salvas.fixadas.includes(t.pergunta)
                            ? "Desafixar pergunta"
                            : "Fixar pergunta"
                        }
                        className="size-11 sm:size-8 shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        {salvas.fixadas.includes(t.pergunta) ? (
                          <PinOff className="size-3.5" />
                        ) : (
                          <Pin className="size-3.5" />
                        )}
                      </button>
                      <span className="inline-block max-w-[80%] text-left rounded-2xl rounded-br-sm bg-primary/15 border border-primary/20 px-3.5 py-2 text-[13px] leading-relaxed text-foreground">
                        {t.pergunta}
                      </span>
                    </div>

                    {/* Premissa em dois passos — cartão separado da fala do Orion. */}
                    {t.elic && (
                      <div className="space-y-2">
                        <CartaoElicitacao
                          pergunta={PERGUNTA_AMORTIZACAO}
                          opcoes={OPCOES_AMORTIZACAO.map((o) => ({ ...o }))}
                          escolhida={t.elic.escolha}
                          onEscolher={(id) => escolherPremissa(i, id as "sem" | "com")}
                        />
                        {t.elic.escolha === "com" && (
                          <CartaoValor
                            pergunta={PERGUNTA_APORTE}
                            valorEscolhido={t.elic.aporte}
                            onSimular={(v) => simularAporte(i, v)}
                          />
                        )}
                      </div>
                    )}

                    {t.erro && <div className="text-[13px] text-destructive">{t.erro}</div>}
                    {t.resposta && (
                      <div
                        className="flex items-start gap-2"
                        style={{ animation: "orion-chegada .25s ease-out both" }}
                      >
                        {/* Avatar da resposta: as MESMAS estrelas soltas do carregamento, paradas. */}
                        <OrionEstrelas size={25} className="shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-2">
                          {/* CARIMBOS — escopo, estado do período e premissas */}

                          <OrionEtiquetas
                            etiquetas={carimbosDaResposta({
                              unitNome: unitId ? unitNome : null,
                              ferramenta: t.resposta.ferramenta,
                              argumentos: t.resposta.argumentos,
                              periodo,
                            })}
                          />

                          {/* BLOCO 1 — o dado grande primeiro, o contexto abaixo */}
                          {t.resposta.destaque && (
                            <div className="py-1">
                              <div
                                className="leading-tight text-foreground break-words tabular-nums"
                                style={{ fontSize: 26, fontWeight: 300 }}
                              >
                                <TextoComNegrito texto={t.resposta.destaque.valor} />
                              </div>
                              <div className="text-[12px] text-muted-foreground leading-snug">
                                <TextoComNegrito
                                  texto={`${t.resposta.destaque.rotulo} · ${t.resposta.destaque.periodo}${t.resposta.destaque.apoio ? ` · ${t.resposta.destaque.apoio}` : ""}`}
                                />
                              </div>
                            </div>
                          )}

                          {/* BLOCO 2 — a leitura */}
                          <div className="text-[13px] leading-relaxed whitespace-pre-wrap">
                            <TextoComNegrito texto={t.resposta.resposta} />
                          </div>

                          {/* BLOCO 3 — a evidência */}
                          {(() => {
                            const blocos = t.resposta!.blocos?.length
                              ? t.resposta!.blocos
                              : t.resposta!.tabela.length
                                ? [
                                    {
                                      ferramenta: t.resposta!.ferramenta ?? "",
                                      titulo: t.resposta!.titulo ?? "",
                                      linhas: t.resposta!.tabela,
                                    },
                                  ]
                                : [];
                            return blocos.length ? <OrionResultados blocos={blocos} /> : null;
                          })()}

                          {/* BLOCO 4 — as ressalvas, com borda esquerda na cor do estado */}
                          {t.resposta.ressalvas && t.resposta.ressalvas.length > 0 && (
                            <div
                              className="pl-2.5 space-y-0.5"
                              style={{
                                borderLeft: `2px solid ${COR_ETIQUETA[etiquetaDePeriodo(periodo).cor]}`,
                              }}
                            >
                              {t.resposta.ressalvas.map((r) => (
                                <div
                                  key={r}
                                  className="text-[11px] leading-snug text-muted-foreground/70"
                                >
                                  <TextoComNegrito texto={r} />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Sem botão de ação depois da resposta — a resposta é o fim. */}
                          {t.resposta.procedencia && t.resposta.procedencia.length > 0 && (
                            <details className="pt-1">
                              <summary className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground select-none">
                                como cheguei nisso
                                {t.resposta.doCache ? " · resposta reaproveitada" : ""}
                              </summary>
                              <div className="mt-1.5 space-y-2 rounded-lg border border-border/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                                {t.resposta.procedencia.map((p, k) => {
                                  const h = humanizarProcedencia(p);
                                  const varios = (t.resposta?.procedencia?.length ?? 0) > 1;
                                  return (
                                    <div key={k} className="space-y-0.5">
                                      <div>
                                        {varios && (
                                          <span className="text-foreground/60">{k + 1}. </span>
                                        )}
                                        <TextoComNegrito texto={h.frase} />
                                      </div>
                                      <div className="opacity-80">{h.fonte}</div>
                                    </div>
                                  );
                                })}
                              </div>
                            </details>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* Linha de carregamento: entra ~0,45s depois da bolha e SOME quando
                  a resposta chega — nunca vira histórico. */}
                {carregando && (
                  <div style={{ animation: "orion-chegada .25s ease-out .45s both" }}>
                    <OrionLoading label={rotuloCarregando} />
                  </div>
                )}

                <div ref={fimRef} />
              </div>
            </div>

            {/* FAIXA 3 — campo de escrever, colado embaixo e sempre visível */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!carregando) void enviar(texto);
              }}
              className="shrink-0 border-t border-border/60 bg-background/95 backdrop-blur px-2 pt-2 transition-[padding] duration-150"
              style={{
                paddingBottom: `calc(0.5rem + ${teclado > 0 ? `${teclado}px` : "env(safe-area-inset-bottom)"})`,
              }}
            >
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-2 py-1 focus-within:border-primary/50">
                <textarea
                  ref={entradaRef}
                  rows={1}
                  value={texto}
                  onFocus={() => {
                    // Volta ao campo = continua de onde parou: cursor no fim e

                    // textarea rolado para o fim, sem ninguém arrastar nada.
                    const el = entradaRef.current;
                    if (el) {
                      const n = el.value.length;
                      el.setSelectionRange(n, n);
                      el.scrollTop = el.scrollHeight;
                    }
                    setTimeout(() => fimRef.current?.scrollIntoView({ block: "end" }), 120);
                  }}
                  onChange={(e) => {
                    baseRef.current = e.target.value;
                    setTexto(e.target.value);
                    ajustarAltura();
                  }}
                  onKeyDown={(e) => {
                    // Computador: Enter envia, Shift+Enter quebra. Celular: Enter quebra.
                    if (e.key === "Enter" && !e.shiftKey && enterEnvia()) {
                      e.preventDefault();
                      if (!carregando) void enviar(texto);
                    }
                  }}
                  placeholder={ORION.placeholder}
                  /* text-base = 16px exatos: é o que impede o zoom do Safari. Não reduzir. */
                  className="flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none placeholder:text-muted-foreground"
                  style={{ height: ALTURA_UMA_LINHA, maxHeight: ALTURA_MAXIMA }}
                />
                <BotaoDitado titulo="Ditar a pergunta" onTexto={aoDitar} />
                <button
                  type="submit"
                  disabled={carregando || !podeEnviar(texto)}
                  className="size-8 shrink-0 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary disabled:opacity-40"
                >
                  <Send className="size-3.5" />
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </>
  );
}

/** Gatilho compacto para o cabeçalho (desktop). */
export function OrionTrigger({ className }: { className?: string }) {
  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");
  return (
    <button
      type="button"
      onClick={() => abrirOrion()}
      title={`Perguntar à ${ORION.nome} (${isMac ? "⌘" : "Ctrl+"}K)`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5",
        "text-[12px] font-medium text-primary transition-colors hover:border-primary/50",
        className,
      )}
    >
      <OrionMark className="size-3.5" />
      {ORION.nome}
      <span className="ml-1 hidden lg:inline text-[10px] font-mono text-muted-foreground">
        {isMac ? "⌘K" : "Ctrl+K"}
      </span>
    </button>
  );
}
