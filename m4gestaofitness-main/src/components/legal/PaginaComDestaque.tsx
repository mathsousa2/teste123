import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { linkDoDocumento, paginaParaConferir } from "@/lib/legal/contratos.functions";
import { localizarTrecho } from "@/lib/legal/trechoNaPagina";

/**
 * Leitor v2: a página do PDF desenhada no navegador, com o trecho citado em faixas azuis do Acordo
 * dentro de uma moldura arredondada (Figma «Telas · Aprovadas», ficha do contrato) e os números que o
 * leitor achou duvidosos contornados em âmbar — verde não vai sobre fundo claro (some) e vermelho é erro. As caixas vêm do
 * banco em FRAÇÃO da página, então valem em qualquer tamanho de tela.
 *
 * Estados distintos (nunca um só): carregando · falhou · página do leitor antigo
 * (sem posição das palavras) · trecho não localizado · trecho localizado.
 */
export function PaginaComDestaque({
  documentoId,
  pagina,
  trecho,
}: {
  documentoId: string;
  pagina: number;
  trecho: string | null;
}) {
  const buscarPagina = useServerFn(paginaParaConferir);
  const buscarLink = useServerFn(linkDoDocumento);
  const dados = useQuery({
    queryKey: ["legalPaginaConferir", documentoId, pagina],
    queryFn: () => buscarPagina({ data: { documentoId, pagina } }),
    staleTime: 5 * 60_000,
  });
  const link = useQuery({
    queryKey: ["legalLinkDocumento", documentoId],
    queryFn: () => buscarLink({ data: { documentoId } }),
    staleTime: 30_000, // o link assinado vale pouco
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  const [desenho, setDesenho] = useState<"desenhando" | "pronto" | string>("desenhando");

  useEffect(() => {
    const url = link.data?.url;
    if (!url || !canvas.current) return;
    let cancelado = false;
    let destruir: (() => void) | null = null;
    setDesenho("desenhando");
    (async () => {
      try {
        // carregado só aqui: o pdf.js é pesado e só serve neste painel
        const pdfjs = await import("pdfjs-dist");
        const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const tarefa = pdfjs.getDocument({ url });
        destruir = () => void tarefa.destroy();
        const doc = await tarefa.promise;
        if (cancelado) return;
        const pg = await doc.getPage(pagina);
        const largura = caixaRef.current?.clientWidth || 680;
        const base = pg.getViewport({ scale: 1 });
        const escala = (largura / base.width) * (window.devicePixelRatio || 1);
        const vp = pg.getViewport({ scale: escala });
        const c = canvas.current!;
        c.width = vp.width;
        c.height = vp.height;
        await pg.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
        if (!cancelado) setDesenho("pronto");
      } catch (e) {
        if (!cancelado) setDesenho(e instanceof Error ? e.message : "falha ao desenhar a página");
      }
    })();
    return () => {
      cancelado = true;
      destruir?.();
    };
  }, [link.data?.url, pagina]);

  const achado = useMemo(() => localizarTrecho(dados.data?.palavras, trecho), [dados.data?.palavras, trecho]);
  const caixasTrecho = achado ? achado.indices.map((i) => dados.data!.palavras![i]!.c) : [];
  const linhasTrecho = useMemo(() => faixasPorLinha(caixasTrecho), [achado]); // eslint-disable-line react-hooks/exhaustive-deps
  const moldura = caixasTrecho.length ? uniao(caixasTrecho) : null;
  const suspeitas = dados.data?.suspeitas ?? [];

  // leva a rolagem até o trecho quando a página fica pronta
  useEffect(() => {
    if (desenho !== "pronto" || !caixasTrecho.length || !caixaRef.current) return;
    const el = caixaRef.current;
    const y = caixasTrecho[0]![1] * el.scrollHeight - el.clientHeight / 3;
    el.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  }, [desenho, caixasTrecho.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const aviso = dados.isError
    ? `Não consegui ler as posições desta página: ${dados.error instanceof Error ? dados.error.message : ""}`
    : link.isError
      ? `Não consegui abrir o documento: ${link.error instanceof Error ? link.error.message : ""}`
      : typeof desenho === "string" && desenho !== "desenhando" && desenho !== "pronto"
        ? `Não consegui desenhar a página: ${desenho}`
        : null;

  return (
    <div className="space-y-2">
      <div className="min-h-[18px] text-[13px] text-[#3e5560]">
        {dados.isPending ? (
          "Carregando a página…"
        ) : dados.data?.palavras == null ? (
          "Este documento foi lido pelo leitor antigo, que não guardava a posição das palavras: a página aparece sem destaque."
        ) : !achado ? (
          "Não achei o trecho citado nesta página — confira lendo a página inteira."
        ) : (
          <>
            <span className="mr-1.5 inline-block size-2.5 rounded-[3px] border border-[#2878c0] bg-[#2878c0]/20 align-middle" />
            trecho citado{achado.inteiro ? "" : " (só parte dele bateu com a leitura)"}
            {suspeitas.length > 0 && (
              <>
                {"  ·  "}
                <span className="mr-1.5 inline-block size-2.5 rounded-[3px] border-2 border-[#b7791f] align-middle" />
                {suspeitas.length} número(s) que o leitor achou duvidoso(s)
              </>
            )}
          </>
        )}
      </div>
      {aviso && <div className="text-[12px] text-warning">{aviso}</div>}
      <div ref={caixaRef} className="relative max-h-[70vh] overflow-y-auto rounded-md border border-border bg-white">
        <div className="relative">
          <canvas ref={canvas} className="block w-full h-auto" />
          {desenho === "pronto" && (
            <>
              {moldura && (
                <div
                  className="pointer-events-none absolute rounded-[6px] border-[1.5px] border-[#2878c0]/70"
                  style={caixa(moldura, 0.008)}
                />
              )}
              {linhasTrecho.map((c, i) => (
                <div key={`t${i}`} className="pointer-events-none absolute rounded-[3px] bg-[#2878c0]/[0.16]" style={caixa(c, 0.002)} />
              ))}
              {suspeitas.map((s, i) => (
                <div
                  key={`s${i}`}
                  title={`lido «${s.t}» — duvidoso (${s.motivo})`}
                  className="absolute rounded-[3px] ring-2 ring-[#b7791f]"
                  style={caixa(s.c, 0.002)}
                />
              ))}
            </>
          )}
          {desenho === "desenhando" && !aviso && (
            <div className="px-4 py-10 text-center text-[12px] text-muted-foreground">Desenhando a página {pagina}…</div>
          )}
        </div>
      </div>
    </div>
  );
}

const caixa = (c: [number, number, number, number], folga = 0) => ({
  left: `${(c[0] - folga) * 100}%`,
  top: `${(c[1] - folga) * 100}%`,
  width: `${(c[2] + 2 * folga) * 100}%`,
  height: `${(c[3] + 2 * folga) * 100}%`,
});

type Caixa = [number, number, number, number];

/** As palavras do trecho viram UMA faixa por linha (do começo da primeira ao fim da última palavra da linha). */
function faixasPorLinha(cs: Caixa[]): Caixa[] {
  const ord = [...cs].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const linhas: Caixa[][] = [];
  for (const c of ord) {
    const l = linhas[linhas.length - 1];
    if (l && Math.abs(l[0]![1] - c[1]) < Math.max(l[0]![3], c[3]) * 0.6) l.push(c);
    else linhas.push([c]);
  }
  return linhas.map(uniao);
}

function uniao(cs: Caixa[]): Caixa {
  const x0 = Math.min(...cs.map((c) => c[0])), y0 = Math.min(...cs.map((c) => c[1]));
  const x1 = Math.max(...cs.map((c) => c[0] + c[2])), y1 = Math.max(...cs.map((c) => c[1] + c[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}
