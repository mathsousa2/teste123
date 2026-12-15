/**
 * Os arquivos de uma cadeia do M4 Acordo, com Abrir, Baixar, Reenviar para leitura, Devolver e Remover.
 * Saiu da LISTA de contratos (`/acordo/contratos`) para a FICHA (`/acordo/contratos/$contratoId`) no desenho
 * de 14/12: a lista mostra um contrato por linha e a linha abre a ficha; os arquivos moram na ficha, no bloco
 * «Documentos». As ações e as perguntas antes delas não mudaram.
 */
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Eye, FileText, Info, MapPin, MoreHorizontal, RotateCw, Search, Trash2, Undo2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { listDocumentos, removerDocumento, reenviarParaLeitura, gravarPosicoes, linkDoDocumento, devolverDocumento, MOTIVO_DEVOLUCAO_MIN } from "@/lib/legal/contratos.functions";
import { fmtBytes, PAPEL_LABEL, type PapelDoc, type StatusContrato } from "@/lib/legal/upload";
import { avisoDeReleitura } from "@/lib/legal/contagem";

export const STATUS_LABEL: Record<StatusContrato, string> = {
  recebido: "na fila",
  lendo: "lendo",
  lido: "lido",
  conferido: "conferido",
  arquivado: "arquivado",
  erro: "falha na leitura",
  aguardando_assinatura: "aguardando assinatura",
  aguardando_anexo: "aguardando o contrato assinado",
};

const OCR_LABEL: Record<string, string> = {
  pendente: "na fila",
  rodando: "lendo",
  ok: "lido",
  erro: "falha na leitura",
};

export function DocumentosDaCadeia({
  contratoId,
  /** Quantos itens da cadeia já foram atestados. `null` = não consegui saber. */
  conferidos,
}: { contratoId: string; conferidos: number | null }) {
  const fetchDocs = useServerFn(listDocumentos);
  const remover = useServerFn(removerDocumento);
  const reenviar = useServerFn(reenviarParaLeitura);
  const posicoes = useServerFn(gravarPosicoes);
  const devolver = useServerFn(devolverDocumento);
  const pegarLink = useServerFn(linkDoDocumento);
  const qc = useQueryClient();
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [reenviando, setReenviando] = useState<string | null>(null);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [devolvendoPara, setDevolvendoPara] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviandoDevolucao, setEnviandoDevolucao] = useState(false);

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["legalDocumentos", contratoId],
    queryFn: () => fetchDocs({ data: { contratoId } }),
    staleTime: 5_000,
  });

  function atualizar() {
    qc.invalidateQueries({ queryKey: ["legalDocumentos", contratoId] });
    qc.invalidateQueries({ queryKey: ["legalContratos"] });
    qc.invalidateQueries({ queryKey: ["legalEstados"] });
  }

  async function apagar(id: string, nome: string) {
    if (!confirm(`Remover «${nome}» desta cadeia? O arquivo e o texto lido são apagados.`)) return;
    setRemovendo(id);
    try {
      const res = await remover({ data: { documentoId: id } });
      toast.success(res.contratoRemovido ? "Documento removido. A cadeia ficou vazia e foi apagada." : "Documento removido.");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao remover");
    } finally {
      setRemovendo(null);
    }
  }

  async function reler(id: string) {
    // Mesma forma do `apagar` logo acima: `confirm` nativo, sem componente
    // novo. `null` do aviso significa que não há conferência em jogo — e aí
    // a pergunta seria só atrito.
    const aviso = avisoDeReleitura(conferidos);
    if (aviso && !confirm(aviso)) return;
    setReenviando(id);
    try {
      await reenviar({ data: { documentoId: id } });
      toast.success("Documento de volta na fila de leitura.");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao reenviar");
    } finally {
      setReenviando(null);
    }
  }

  // Leitor v2: só a posição das palavras. Não pergunta nada porque não há conferência em jogo —
  // a ficha, as faixas e o texto citado não são tocados (garantido no banco, migration 0306).
  async function gravarPosicoesDoDocumento(id: string) {
    setReenviando(id);
    try {
      await posicoes({ data: { documentoId: id } });
      toast.success("Documento na fila do leitor novo, só para gravar as posições. A ficha não muda.");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao pedir as posições");
    } finally {
      setReenviando(null);
    }
  }

  async function confirmarDevolucao(id: string) {
    setEnviandoDevolucao(true);
    try {
      await devolver({ data: { documentoId: id, motivo: motivo.trim() } });
      toast.success("Documento devolvido ao gerente.");
      setDevolvendoPara(null);
      setMotivo("");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao devolver");
    } finally {
      setEnviandoDevolucao(false);
    }
  }
  // A aba nasce no clique; a URL só existe depois do await e é descartada em seguida.
  async function abrirDocumento(id: string, baixar: boolean, pesquisavel = false) {
    const janela = window.open("", "_blank");
    if (!janela) {
      toast.error("O navegador bloqueou a janela. Libere pop-ups para este site.");
      return;
    }
    janela.opener = null;
    setAbrindo(id);
    try {
      const { url } = await pegarLink({ data: { documentoId: id, baixar, pesquisavel } });
      janela.location.replace(url);
    } catch (e) {
      janela.close();
      toast.error(e instanceof Error ? e.message : "Falha ao abrir o documento");
    } finally {
      setAbrindo((atual) => (atual === id ? null : atual));
    }
  }


  if (isLoading) return <div className="px-6 py-5 text-[14px] text-[#3e5560]">Carregando documentos…</div>;
  if (!docs.length) return <div className="px-6 py-5 text-[14px] text-[#3e5560]">Nenhum documento neste contrato.</div>;

  return (
    <div className="divide-y divide-[#dbe7f3]">
      {docs.map((d) => {
        const lendo = d.ocrStatus === "rodando";
        const podeReler = d.ocrStatus === "erro" || d.ocrStatus === "ok";
        const gravarPos = d.ocrStatus === "ok" && d.temPosicoes === false;
        const situacao = OCR_LABEL[d.ocrStatus] ?? d.ocrStatus;
        // DS-26 (14/12): uma linha por arquivo; «Abrir» e «Baixar» à vista; o resto no menu ⋯, com as mesmas perguntas.
        const BOTAO = "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#c9dcef] bg-white pl-[9px] pr-5 py-2 text-[14px] font-semibold text-[#0b3a5e] hover:bg-[#f3f8fd] disabled:opacity-40";
        const ITEM = "flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[14px] font-semibold text-[#0b3a5e]";
        return (
          <div key={d.id} className="px-6 py-[18px]">
            <div className="flex items-center gap-4">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[9px] bg-[#e8f1fa] text-[#2878c0]">
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-semibold text-[#0b3a5e]" title={d.nomeArquivo}>
                  {d.nomeArquivo.replace(/\.pdf$/i, "")}
                </div>
                <div className="text-[14px] text-[#3e5560]">
                  {PAPEL_LABEL[d.papel as PapelDoc] ?? d.papel} · {d.paginas} {d.paginas === 1 ? "página" : "páginas"} · {fmtBytes(d.bytes).replace(".", ",")}
                </div>
              </div>
              {d.devolucao ? (
                <span className="shrink-0 rounded-full bg-[#fbf1df] px-[13px] py-1 text-[13px] font-semibold text-[#8a5a12]">Devolvido</span>
              ) : d.devolucaoDesconhecida ? (
                <span className="shrink-0 rounded-full bg-[#fbf1df] px-[13px] py-1 text-[13px] font-semibold text-[#8a5a12]" title="não consegui saber se foi devolvido">Devolução: não sei</span>
              ) : null}
              <span
                className={`shrink-0 rounded-full px-[13px] py-1 text-[13px] font-semibold ${d.ocrStatus === "erro" ? "bg-[#fbe9e7] text-[#b4332b]" : "bg-[#e8f1fa] text-[#2878c0]"}`}
              >
                {situacao.charAt(0).toUpperCase() + situacao.slice(1)}
              </span>
              {/* Abrir e Baixar funcionam em qualquer ocr_status, inclusive lendo. */}
              <button onClick={() => void abrirDocumento(d.id, false)} disabled={abrindo === d.id} className={BOTAO}>
                <Eye className="size-[18px]" /> Abrir
              </button>
              <button onClick={() => void abrirDocumento(d.id, true)} disabled={abrindo === d.id} className={BOTAO}>
                <Download className="size-[18px]" /> Baixar
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Mais ações para ${d.nomeArquivo}`}
                  className="grid size-10 shrink-0 place-items-center rounded-full border border-[#c9dcef] bg-white text-[#0b3a5e] hover:bg-[#f3f8fd]"
                >
                  <MoreHorizontal className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[280px] rounded-[20px] border-[#dbe7f3] p-2">
                  {d.pesquisavel && (
                    <DropdownMenuItem className={ITEM} disabled={abrindo === d.id} onSelect={() => void abrirDocumento(d.id, true, true)}>
                      <Search className="size-[18px]" /> Baixar a cópia pesquisável
                    </DropdownMenuItem>
                  )}
                  {podeReler && (
                    <DropdownMenuItem className={ITEM} disabled={reenviando === d.id || abrindo === d.id} onSelect={() => void reler(d.id)}>
                      <RotateCw className="size-[18px]" /> Reenviar para leitura
                    </DropdownMenuItem>
                  )}
                  {gravarPos && (
                    <DropdownMenuItem
                      className={ITEM}
                      disabled={reenviando === d.id || abrindo === d.id}
                      onSelect={() => void gravarPosicoesDoDocumento(d.id)}
                      title="O leitor novo relê o documento só para guardar onde cada palavra está na página (destaque do trecho). A ficha, as faixas, as conferências e o texto citado não mudam."
                    >
                      <MapPin className="size-[18px]" /> Gravar posições
                    </DropdownMenuItem>
                  )}
                  {!d.devolucao && (
                    <DropdownMenuItem
                      className={ITEM}
                      disabled={enviandoDevolucao}
                      onSelect={() => { setDevolvendoPara((atual) => (atual === d.id ? null : d.id)); setMotivo(""); }}
                    >
                      <Undo2 className="size-[18px]" /> Devolver a quem enviou
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-[#dbe7f3]" />
                  <DropdownMenuItem
                    className={`${ITEM} text-[#b4332b] focus:text-[#b4332b]`}
                    disabled={lendo || removendo === d.id || abrindo === d.id}
                    onSelect={() => void apagar(d.id, d.nomeArquivo)}
                    title={lendo ? "aguarde a leitura terminar" : undefined}
                  >
                    <Trash2 className="size-[18px]" /> Excluir o arquivo
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {d.devolucao && (
              <div className="mt-2 pl-[60px] text-[14px] text-[#8a5a12]">
                Devolvido em {new Date(d.devolucao.devolvidoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                {" — "}
                {d.devolucao.motivo}
              </div>
            )}
            {devolvendoPara === d.id && (
              <div className="mt-3 ml-[60px] space-y-2 rounded-[16px] border border-[#e8c27a] bg-[#fff8ea] px-4 py-3">
                <label className="block text-[14px] text-[#7a5a14]" htmlFor={`motivo-${d.id}`}>
                  Por que está voltando? O gerente vai ler isto.
                </label>
                <textarea
                  id={`motivo-${d.id}`}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
                />
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-muted-foreground" aria-live="polite">
                    {motivo.trim().length} de no mínimo {MOTIVO_DEVOLUCAO_MIN} caracteres
                  </span>
                  <button
                    onClick={() => void confirmarDevolucao(d.id)}
                    disabled={motivo.trim().length < MOTIVO_DEVOLUCAO_MIN || enviandoDevolucao}
                    className="rounded-md border border-warning/50 px-2.5 py-1 text-[11px] text-warning disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {enviandoDevolucao ? "Devolvendo…" : "Confirmar devolução"}
                  </button>
                  <button
                    onClick={() => { setDevolvendoPara(null); setMotivo(""); }}
                    disabled={enviandoDevolucao}
                    className="text-[11px] text-muted-foreground hover:underline disabled:opacity-40"
                  >
                    cancelar
                  </button>
                </div>
              </div>
            )}
            {d.ocrStatus === "erro" && d.ocrErro && (
              <div className="mt-2 pl-[60px] text-[14px] text-[#b4332b]">{d.ocrErro}</div>
            )}
            {d.categoriaSugerida && (
              <div className="mt-2 flex items-start gap-2 pl-[60px] text-[14px] text-[#3e5560]" title={d.categoriaSugerida.motivo ?? undefined}>
                <Info aria-hidden className="mt-[3px] size-4 shrink-0" />
                <span>
                  {d.categoriaSugerida.como === "pistas" ? "Pelas palavras do documento, o texto parece de" : "O leitor achou que o texto parece de"}{" "}
                  <span className="font-semibold text-[#0b3a5e]">{d.categoriaSugerida.nome ?? d.categoriaSugerida.key}</span>
                  {" — é só sugestão; a categoria do contrato não muda."}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
