/**
 * Crachá digital do colaborador — o INTERNO (com os dados do cadastro), o par do crachá de apresentação.
 * Desenhos aprovados em 14–15/12 no Figma (arquivo de marcas eJ7WCic8vsEvzz7kWxPnIu):
 *  - sem marca (Sede da M4): «AB-2 · final» (quadro 155:2) — marinho, faixa creme diagonal atrás da foto,
 *    rodapé verde cortado na diagonal com 3 listras marinho;
 *  - com marca (academia): «8f + seta dividida» (quadro 200:2) — preto, listras da cor da marca e off-white no
 *    canto, logo da marca no centro do topo, tarja da unidade, foto com anel e uma seta de cada lado (ponta na
 *    cor da marca, traseira branca), barra da cor da marca no pé com o símbolo da M4.
 * O que muda por marca vem da ficha da marca (logo para fundo escuro, fonte, cor, estilo do nome da unidade) —
 * nada aqui sabe que existe a Gaviões.
 */
import "@fontsource/teko/600.css";
import type { CSSProperties } from "react";
import { iniciais, nomeDoCracha, type MarcaCracha } from "@/lib/equipe/admissao";

export type SituacaoCracha = "rascunho" | "aguardando" | "ativo";

const NOME_SITUACAO: Record<SituacaoCracha, string> = { rascunho: "Rascunho", aguardando: "Aguardando documentos", ativo: "Ativo" };

/** Símbolo oficial da M4 (kit M4 2 › Marca-mãe › Símbolo). `mono` = uma cor só (sobre a cor da marca). */
function SimboloM4({ mono }: { mono?: boolean }) {
  return (
    <svg className="cr-m4" viewBox="300 170 460 362" aria-label="M4" role="img">
      <path fill={mono ? "currentColor" : "#f4f1ea"} d="M424.74,171.48l58.88,58.1,33.24,32.32-69.89,93.3-20.21-17.91v191.23h-103.99V219.17c0-26.34,21.35-47.69,47.69-47.69h54.28Z" />
      <path fill={mono ? "currentColor" : "#90d67c"} d="M757.23,375.92v155.48h-102.84v-94.75c-1.62-.12-3.25-.21-4.88-.29h-110.56l-73.6-64.78,161.91-203.01h124.2l-121.9,154.26h74.6c29.31,0,53.08,23.76,53.08,53.08Z" />
    </svg>
  );
}

/** Seta da marca, dividida ao longo do traço: ponta (para a foto) na cor da marca, traseira branca. */
function SetaDividida({ lado }: { lado: "esq" | "dir" }) {
  return (
    <svg className={`cr-seta cr-seta--${lado}`} viewBox="0 0 35 44" aria-hidden>
      <polygon className="cr-seta-tras" points="0,0 11,0 24,22 11,44 0,44 13,22" />
      <polygon className="cr-seta-ponta" points="11,0 22,0 35,22 22,44 11,44 24,22" />
    </svg>
  );
}

function NomeDaUnidade({ nome, marca }: { nome: string; marca: MarcaCracha }) {
  const estilo = { fontFamily: `"${marca.fonte ?? "Teko"}", "Arial Narrow", sans-serif` } as CSSProperties;
  if (marca.estiloUnidade === "setas") {
    return <div className="cr-un cr-un--setas" style={estilo}><i>»»</i> {nome}</div>;
  }
  if (marca.estiloUnidade === "rotulo") {
    return <div className="cr-un cr-un--rotulo" style={estilo}><small>Unidade</small>{nome}</div>;
  }
  return <div className="cr-un cr-un--tarja" style={estilo}><span><small>Unidade</small> {nome}</span></div>;
}

export function CrachaDigital(p: {
  marca: MarcaCracha | null;
  unidade: string | null;
  nome: string;
  cargo: string | null;
  vinculo: string | null;
  desde: string | null;
  empresa: string | null;
  situacao: SituacaoCracha;
  /** Matrícula informada (quem já tem na folha); sem ela, sai ao concluir. */
  matricula?: string | null;
  /** Foto da pessoa (D-73). Sem foto, as iniciais. */
  fotoUrl?: string | null;
}) {
  const curto = nomeDoCracha(p.nome);
  const data = p.desde ? p.desde.split("-").reverse().join("/") : null;
  const marca = p.marca;
  const estilo = marca
    ? ({ "--cr-cor": marca.cor ?? "#ff0000", "--cr-fonte": `"${marca.fonte ?? "Teko"}", "Arial Narrow", sans-serif` } as CSSProperties)
    : undefined;

  const foto = p.fotoUrl
    ? <img className="cr-foto cr-foto--img" src={p.fotoUrl} alt="" />
    : <div className="cr-foto" aria-hidden>{curto ? iniciais(p.nome) : "?"}</div>;

  const pessoa = (
    <>
      <div className={curto ? "cr-nome" : "cr-nome cr-vazio"}>{curto || "Nome da pessoa"}</div>
      <div className={p.cargo ? "cr-cargo" : "cr-cargo cr-vazio"}>{p.cargo ?? "Cargo"}</div>
      <dl className="cr-dados">
        <div><dt>Matrícula</dt>{p.matricula ? <dd>{p.matricula}</dd> : <dd className="cr-vazio">ao concluir</dd>}</div>
        <div><dt>Vínculo</dt><dd>{p.vinculo ?? "—"}</dd></div>
        <div><dt>Desde</dt><dd>{data ?? "—"}</dd></div>
        <div><dt>Empresa</dt><dd className="cr-pequeno">{p.empresa ?? "—"}</dd></div>
      </dl>
    </>
  );
  const situacao = <span className={`cr-sit cr-sit--${p.situacao}`}>{NOME_SITUACAO[p.situacao]}</span>;

  if (!marca) {
    // M4 · AB-2
    return (
      <div className="cr cr--m4" aria-label="Prévia do crachá digital">
        <div className="cr-topo">
          <div>
            <img className="cr-logo-m4" src="/marca/m4-gestao-fitness-escuro.svg" alt="M4 Gestão Fitness" />
            <div className={p.unidade ? "cr-un-m4" : "cr-un-m4 cr-vazio"}>{p.unidade ?? "Escolha a unidade"}</div>
          </div>
          {situacao}
        </div>
        <div className="cr-fotoarea"><span className="cr-faixa" aria-hidden />{foto}</div>
        {pessoa}
        <div className="cr-rodape" aria-hidden>
          <svg viewBox="0 0 324 112" preserveAspectRatio="none">
            <path className="cr-rodape-verde" d="M0 66 L324 0 L324 112 L0 112 Z" />
            <path className="cr-rodape-listra" d="M214 112 L224 112 L289 7 L277.6 9.3 Z" />
            <path className="cr-rodape-listra" d="M238 112 L248 112 L316.5 1.5 L305 3.8 Z" />
            <path className="cr-rodape-listra" d="M262 112 L272 112 L344 -4 L332.5 -1.7 Z" />
          </svg>
          <span>Equipe M4</span>
        </div>
      </div>
    );
  }

  // Marca da academia · 8f + seta dividida
  return (
    <div className="cr cr--marca" style={estilo} aria-label="Prévia do crachá digital">
      <span className="cr-canto" aria-hidden />
      <div className="cr-topo">
        {situacao}
        {marca.logoEscuro ? <img src={marca.logoEscuro} alt={marca.nome} className="cr-logo" /> : <b className="cr-logo-texto">{marca.nome}</b>}
        {p.unidade ? <NomeDaUnidade nome={p.unidade} marca={marca} /> : <div className="cr-un cr-un--vazio">Escolha a unidade para ver a marca</div>}
      </div>
      <div className="cr-fotoarea"><SetaDividida lado="esq" />{foto}<SetaDividida lado="dir" /></div>
      {pessoa}
      <div className="cr-barra"><span>Equipe</span><SimboloM4 mono /></div>
    </div>
  );
}
