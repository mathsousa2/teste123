import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Box, ChevronDown } from "lucide-react";
import type { ToolDef } from "@/lib/tools/registry";
import { TOOL_ICONS } from "@/lib/tools/toolIcons";
import "./hub.css";

/**
 * Cartão de ferramenta da área do M4 — o mesmo no hub e em /ferramentas.
 *
 * 09/12/2026 (meio-termo aprovado pelo Gustavo): o cartão fechado mostra só o
 * `resumo`. Tocar no cartão abre a ferramenta direto, como antes; só o botão
 * «Ver detalhes» expande a descrição completa (`desc`). No computador, passar
 * o mouse também mostra os detalhes (hub.css).
 */
export function CartaoFerramenta({
  t,
  passo,
  selecionado = false,
  onApontar,
}: {
  t: ToolDef;
  /** Número do passo na jornada de /ferramentas («Passo 1»…). */
  passo?: number;
  /** O cartão cuja ficha está aberta embaixo (só no computador). */
  selecionado?: boolean;
  /** Mouse em cima ou foco: a tela troca a ficha para este cartão. */
  onApontar?: () => void;
}) {
  const clickable = t.status === "active";
  const Icone = TOOL_ICONS[t.key] ?? Box;
  const [aberto, setAberto] = useState(false);
  const idDet = useId();
  const cabeca = (
    <>
      {t.iconeImagem ? (
        <img className="m4h-ferramenta-imagem" src={t.iconeImagem} alt="" aria-hidden="true" />
      ) : (
        <span className="m4h-modulo-icone" aria-hidden="true">
          <Icone />
        </span>
      )}
      <span className="m4h-ferramenta-texto">
        {passo ? <span className="m4h-ferramenta-passo">Passo {passo}</span> : null}
        <strong>{t.name}</strong>
        <span>{t.resumo}</span>
      </span>
    </>
  );
  // Na área do M4 a ferramenta usa o verde da marca, não `t.color` (o vermelho
  // da Gaviões, identidade antiga) — pedido de 11/11. O registry continua com
  // o vermelho porque as telas do Pátio e da BTS ainda são da identidade antiga.
  const estilo = { ["--cor" as string]: "var(--verde)" };
  return (
    <div
      className={`m4h-ferramenta${clickable ? " m4h-ferramenta--ativa" : ""}${aberto ? " m4h-ferramenta--aberta" : ""}${selecionado ? " m4h-ferramenta--sel" : ""}`}
      style={estilo}
      onMouseEnter={onApontar}
      onFocus={onApontar}
    >
      {clickable ? (
        <Link to={t.path} className="m4h-ferramenta-cabeca" title={`Abrir ${t.name}`}>
          {cabeca}
        </Link>
      ) : (
        <div className="m4h-ferramenta-cabeca">{cabeca}</div>
      )}
      <button
        type="button"
        className="m4h-ferramenta-ver"
        aria-expanded={aberto}
        aria-controls={idDet}
        onClick={() => setAberto((v) => !v)}
      >
        Ver detalhes
        <ChevronDown aria-hidden="true" />
      </button>
      <div className="m4h-ferramenta-detalhes" id={idDet}>
        <div>
          <p>{t.desc}</p>
        </div>
      </div>
    </div>
  );
}
