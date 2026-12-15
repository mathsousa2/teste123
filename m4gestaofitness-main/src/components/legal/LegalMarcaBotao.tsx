import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LegalMark } from "./LegalMark";
import { marcaLegal, avisoSemPrincipal, type EstadoContrato } from "@/lib/legal/upload";
import { contar } from "@/lib/legal/plural";
import { ACORDO_ACENTO, ACORDO_BOTAO, ACORDO_COR_TEXTO, LEGAL_NOME } from "@/lib/legal/marca";
import { cn } from "@/lib/utils";

/**
 * A marca do M4 Acordo no cartão do cadastro. O clique nunca navega: quem leva
 * para outro lugar é o rodapé do balão. A marca nunca muda de cor — o que muda
 * é o véu de opacidade — e a opacidade cheia fica reservada para o degrau que
 * ainda não existe (o confronto com este cadastro).
 */
export function LegalMarcaBotao({
  est,
  nome,
  podeImportar,
  motivoTrava,
  onImportar,
  carregando = false,
}: {
  est: EstadoContrato | null | undefined;
  /** Identificador do contrato mostrado no cabeçalho do balão. */
  nome: string;
  podeImportar: boolean;
  motivoTrava: string | null;
  onImportar: () => void;
  /** Consulta de estados ainda não resolveu — quatro campos ficam neutros. */
  carregando?: boolean;
}) {
  const m0 = marcaLegal(est);
  // Enquanto a consulta não chega, nada pode dizer "sem documento": título,
  // frase, botão e aria-label ficam neutros. `marcaLegal` não é tocada.
  const m = carregando
    ? { ...m0, titulo: "Documento", frase: "Consultando o M4 Acordo…" }
    : m0;
  const ariaLabel = carregando
    ? `${LEGAL_NOME}: consultando`
    : `${LEGAL_NOME}: ${m.titulo.toLowerCase()}`;
  const [aberto, setAberto] = useState(false);
  const [trilha, setTrilha] = useState(false);

  // Rolar a página fecha o balão: ele é ancorado e a lista é longa.
  useEffect(() => {
    if (!aberto) return;
    const fechar = () => setAberto(false);
    window.addEventListener("scroll", fechar, true);
    return () => window.removeEventListener("scroll", fechar, true);
  }, [aberto]);

  const lido = est != null && ["lido", "conferido", "arquivado"].includes(est.status);
  const conferido = est?.status === "conferido";
  const docs = est?.documentos ?? 0;

  return (
    <Popover open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) setTrilha(false); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "relative rounded-md transition-opacity outline-none",
            "hover:opacity-100 focus-visible:opacity-100",
            "focus-visible:ring-2 focus-visible:ring-offset-0",
            aberto && "ring-2",
          )}
          style={{
            opacity: aberto ? 1 : m.opacidade,
            ...(aberto
              ? { boxShadow: `0 0 0 2px ${ACORDO_ACENTO}` }
              : m.halo
                ? { boxShadow: `0 0 0 3px color-mix(in srgb, ${ACORDO_ACENTO} 16%, transparent)` }
                : null),
          }}
        >
          <LegalMark size={26} discreta={m.discreta} />
          {m.badge && (
            <span
              aria-hidden
              className="absolute -top-1 -right-1 inline-flex items-center justify-center rounded-full bg-warning text-card text-[10px] font-bold leading-none px-[3px]"
              style={{ minWidth: 15, height: 15 }}
            >
              {m.badgeTexto}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" side="bottom" className="w-[330px] p-0">
        <div className="px-3 py-2.5 border-b border-border">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">
            {LEGAL_NOME} · {nome}
          </div>
          <div className="text-sm font-medium mt-0.5">{m.titulo}</div>
        </div>

        <div className="px-3 py-2.5 space-y-1">
          <p className="text-[12px] text-muted-foreground">{m.frase}</p>
          {m.divergencias.slice(1).map((d) => (
            <p key={d} className="text-[12px] text-muted-foreground">{d}</p>
          ))}
          {m.maisDivergencias > 0 && est && (
            <Link
              to="/acordo/contratos/$contratoId"
              params={{ contratoId: est.contratoId }}
              onClick={() => setAberto(false)}
              className="m4-cor-modulo block text-[11px] hover:underline"
              style={ACORDO_COR_TEXTO}
            >
              e mais {m.maisDivergencias} ›
            </Link>
          )}
          {m.placar && <p className="text-[11px] font-mono text-foreground">{m.placar}</p>}
          {m.numeros && <p className="text-[11px] font-mono text-foreground">{m.numeros}</p>}
          {/* O texto do leitor, como ele o escreveu — nunca parafraseado. */}
          {m.avisoFaixas && <p className="text-[10px] text-muted-foreground">{m.avisoFaixas}</p>}
          {est?.semContratoPrincipal && (() => {
            const av = avisoSemPrincipal(est.perfil);
            return (
              <>
                <p className="text-[11px] text-warning">{av.aviso}</p>
                <p className="text-[10px] text-muted-foreground">
                  No painel de envio, marque o arquivo{" "}
                  {av.papel ? <>como <strong>{av.papel}</strong></> : "com o papel principal"}{" "}
                  no seletor de papel.
                </p>
              </>
            );
          })()}
          {est?.status === "erro" && (
            <p className="text-[11px] text-muted-foreground">
              A releitura do documento é pedida na{" "}
              <Link
                to="/acordo/contratos"
                onClick={() => setAberto(false)}
                className="m4-cor-modulo hover:underline"
                style={ACORDO_COR_TEXTO}
              >
                lista do {LEGAL_NOME}
              </Link>
              .
            </p>
          )}
        </div>

        {est && (
          <div className="px-3 pb-2.5">
            <button
              type="button"
              className="m4-cor-modulo text-[11px] hover:underline"
              style={ACORDO_COR_TEXTO}
              onClick={() => setTrilha((v) => !v)}
              aria-expanded={trilha}
            >
              {trilha ? "menos ‹" : "detalhes ›"}
            </button>
            {trilha && (
              <ol className="mt-2 space-y-2 border-l border-border pl-3">
                <Etapa
                  feita
                  titulo="Enviado"
                  detalhe={
                    contar(docs, "documento", "documentos") +
                    (est.paginasTotal != null ? ` · ${contar(est.paginasTotal, "página", "páginas")}` : "")
                  }
                />
                <Etapa
                  feita={lido}
                  titulo="Lido"
                  detalhe={lido ? null : `${contar(est.paginasLidas, "página lida", "páginas lidas")} até agora`}
                />
                <Etapa feita={conferido} titulo="Conferido" detalhe={conferido ? null : "campo a campo, na ficha"} />
                <Etapa
                  feita={m.conciliado}
                  titulo="Conciliado"
                  detalhe={m.conciliado ? null : "o cadastro ainda não bate com o papel"}
                />
              </ol>
            )}
          </div>
        )}

        <div className="px-3 py-2.5 border-t border-border space-y-2">
          {/* REGRA DE PESO, não de peça: link de texto < contornado < cheio, e
              o elemento de MAIOR peso é sempre o ÚLTIMO (o de baixo). Assim o
              botão cheio fica ancorado embaixo em todos os casos em que existe,
              e quem troca de posição são as peças, não o peso visual.
              Nunca as duas cheias ao mesmo tempo. Os rótulos não mudam — o que
              muda é peso e ordem. */}
          {(() => {
            // Peça B — ação de envio, SEMPRE renderizada. Tabela lida de cima
            // para baixo; o primeiro caso que casa ganha.
            const rotuloB = carregando
              ? "Documento" // desabilitada abaixo
              : !est
                ? "Importar documento"
                : est.status === "arquivado"
                  ? "Importar documento"
                  : est.semContratoPrincipal === true
                    ? "Enviar o documento principal"
                    : "Adicionar documento";
            // B é cheia quando completa a cadeia: sem cadeia, arquivada ou sem
            // o contrato principal. Nos demais casos, contornada.
            const bCheia = !carregando && (!est || est.status === "arquivado" || est.semContratoPrincipal === true);
            const desabilitadoB = carregando || !podeImportar;
            const pecaB = (
              <>
                <button
                  type="button"
                  disabled={desabilitadoB}
                  onClick={() => { setAberto(false); onImportar(); }}
                  className={
                    bCheia
                      ? "w-full rounded-md px-3 py-1.5 text-[12px] font-medium disabled:opacity-40"
                      : "w-full rounded-md px-3 py-1.5 text-[12px] font-medium border border-border text-foreground hover:bg-accent disabled:opacity-40"
                  }
                  style={bCheia ? ACORDO_BOTAO : undefined}
                >
                  {rotuloB}
                </button>
                {!carregando && !podeImportar && motivoTrava && (
                  <p className="text-[10px] text-muted-foreground">{motivoTrava}</p>
                )}
              </>
            );

            // Peça A — SOMENTE quando a cadeia existe; a guarda real {est && …}
            // não vira asserção: sem ela, locação sem contrato quebra a página
            // inteira em tempo de render. Peso: link de texto quando B é a
            // cheia ou quando a ação é passiva (acompanhar); cheia nos demais
            // (lido / conferido / erro). O rótulo continua vindo de m.acao —
            // uma cadeia em `recebido` e sem contrato principal continua
            // dizendo "acompanhar", porque a ficha ainda não tem nada lido.
            let pecaA: ReactNode = null;
            let aCheia = false;
            if (est) {
              const rotuloA =
                m.acao === "acompanhar"
                  ? `acompanhar no ${LEGAL_NOME} ›`
                  : m.divergencias.length > 0
                    ? "Ver e corrigir"
                    : "Ver a ficha";
              aCheia = !bCheia && m.acao !== "acompanhar";
              pecaA = aCheia ? (
                <Link
                  to="/acordo/contratos/$contratoId"
                  params={{ contratoId: est.contratoId }}
                  onClick={() => setAberto(false)}
                  className="inline-flex w-full items-center justify-center rounded-md px-3 py-1.5 text-[12px] font-medium"
                  style={ACORDO_BOTAO}
                >
                  {rotuloA}
                </Link>
              ) : (
                <Link
                  to="/acordo/contratos/$contratoId"
                  params={{ contratoId: est.contratoId }}
                  onClick={() => setAberto(false)}
                  className="m4-cor-modulo inline-block text-[12px] hover:underline"
                  style={ACORDO_COR_TEXTO}
                >
                  {rotuloA}
                </Link>
              );
            }

            // Ordem: o mais pesado por último. Se A é cheia, B sobe; senão A
            // em cima (quando existe) e B embaixo.
            return aCheia ? (
              <>
                {pecaB}
                {pecaA}
              </>
            ) : (
              <>
                {pecaA}
                {pecaB}
              </>
            );
          })()}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Etapa({ feita, titulo, detalhe }: { feita: boolean; titulo: string; detalhe: string | null }) {
  return (
    <li className="relative text-[11px]">
      <span
        aria-hidden
        className={cn("absolute -left-[17px] top-[4px] inline-block size-2 rounded-full", feita ? "" : "bg-border")}
        style={feita ? { background: ACORDO_ACENTO } : undefined}
      />
      <span className={feita ? "text-foreground" : "text-muted-foreground"}>{titulo}</span>
      {detalhe && <span className="text-muted-foreground"> — {detalhe}</span>}
    </li>
  );
}
