import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Upload, Wand2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  ESPACO_TITULO,
  chaveMarca,
  logoDaMarca,
  tamanhoLogo,
  todosOsLogos,
} from "@/lib/marcas/logos";
import { gerarOutraVersao, prepararArquivo, type LogoPronto } from "@/lib/marcas/processarLogo";
import { recarregarLogos, useLogosMarcas } from "@/lib/marcas/useLogosMarcas";

const MARINHO = "#0F2E3D";
const BUCKET = "marcas-logos";

type Versao = "claro" | "escuro";
type Rascunho = {
  /** endereço para mostrar: o que está salvo, ou um blob: do arquivo novo */
  src: string;
  aspecto: number;
  gerado: boolean;
  /** arquivo novo ainda não enviado */
  novo?: LogoPronto;
};

const ROTULO: Record<Versao, string> = { claro: "Para fundo claro", escuro: "Para fundo escuro" };

/**
 * Cadastro do logo de UMA marca (vale para todos os setores dela). Envia SVG ou
 * PNG, corta a margem, gera a versão que falta, ajusta o tamanho com a régua.
 * Grava em `marcas_logos` + bucket público `marcas-logos` (0096).
 */
export function LogoMarcaDialog({
  marca,
  open,
  onOpenChange,
}: {
  marca: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  useLogosMarcas();
  const chave = chaveMarca(marca);
  const atual = logoDaMarca(marca);

  const [claro, setClaro] = useState<Rascunho | null>(null);
  const [escuro, setEscuro] = useState<Rascunho | null>(null);
  const [otico, setOtico] = useState(1);
  const [semSilhueta, setSemSilhueta] = useState(false);
  const [fonte, setFonte] = useState("");
  const [ocupado, setOcupado] = useState<null | Versao | "salvar">(null);
  const blobs = useRef<string[]>([]);

  // abre com o que está cadastrado
  useEffect(() => {
    if (!open) return;
    const l = logoDaMarca(marca);
    setClaro(l ? { src: l.claro.src, aspecto: l.claro.aspecto, gerado: !!l.claro.gerado } : null);
    setEscuro(l ? { src: l.escuro.src, aspecto: l.escuro.aspecto, gerado: !!l.escuro.gerado } : null);
    setOtico(l?.otico ?? 1);
    setSemSilhueta(!!l?.semSilhueta);
    setFonte("");
    void (supabase as any)
      .from("marcas_logos")
      .select("fonte")
      .eq("chave", chave)
      .maybeSingle()
      .then(({ data }: { data: { fonte: string | null } | null }) => setFonte(data?.fonte ?? ""));
  }, [open, marca, chave]);

  useEffect(
    () => () => {
      blobs.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  const setPor = (v: Versao) => (v === "claro" ? setClaro : setEscuro);

  const usarPronto = (v: Versao, p: LogoPronto, gerado: boolean) => {
    const u = URL.createObjectURL(p.blob);
    blobs.current.push(u);
    setPor(v)({ src: u, aspecto: p.aspecto, gerado, novo: p });
  };

  const enviar = async (v: Versao, arquivo: File) => {
    setOcupado(v);
    try {
      usarPronto(v, await prepararArquivo(arquivo), false);
    } catch (e: any) {
      toast.error(e?.message ?? "Não deu para usar este arquivo.");
    } finally {
      setOcupado(null);
    }
  };

  const gerar = async (v: Versao) => {
    const base = v === "claro" ? escuro : claro;
    if (!base) return;
    setOcupado(v);
    try {
      usarPronto(v, await gerarOutraVersao(base.src, base.aspecto, v), true);
    } catch (e: any) {
      toast.error(e?.message ?? "Não deu para gerar a versão.");
    } finally {
      setOcupado(null);
    }
  };

  const salvar = async () => {
    if (!claro || !escuro) {
      toast.error("Faltam as duas versões: envie uma e gere a outra, ou envie as duas.");
      return;
    }
    setOcupado("salvar");
    try {
      const subir = async (v: Versao, r: Rascunho): Promise<string> => {
        if (!r.novo) return r.src;
        const caminho = `${chave}/${v}-${Date.now()}.${r.novo.ext}`;
        const { error } = await supabase.storage.from(BUCKET).upload(caminho, r.novo.blob, {
          contentType: r.novo.ext === "svg" ? "image/svg+xml" : "image/png",
          upsert: false,
        });
        if (error) throw new Error(error.message);
        return supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
      };
      const claroUrl = await subir("claro", claro);
      const escuroUrl = await subir("escuro", escuro);
      const { error } = await (supabase as any).from("marcas_logos").upsert(
        {
          chave,
          nome: marca,
          claro_url: claroUrl,
          claro_aspecto: Math.round(claro.aspecto * 1000) / 1000,
          claro_gerado: claro.gerado,
          escuro_url: escuroUrl,
          escuro_aspecto: Math.round(escuro.aspecto * 1000) / 1000,
          escuro_gerado: escuro.gerado,
          otico: Math.round(otico * 100) / 100,
          sem_silhueta: semSilhueta,
          fonte: fonte.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "chave" },
      );
      if (error) throw new Error(error.message);
      await recarregarLogos();
      toast.success(`Logo da ${marca} salvo.`);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Não deu para salvar o logo.");
    } finally {
      setOcupado(null);
    }
  };

  // régua: esta marca entre as vizinhas, todas no mesmo espaço fixo
  const regua = useMemo(() => {
    const todos = todosOsLogos().filter((l) => chaveMarca(l.nome) !== chave);
    return todos.slice(0, 3);
  }, [chave, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const Slot = ({ v }: { v: Versao }) => {
    const r = v === "claro" ? claro : escuro;
    const outra = v === "claro" ? escuro : claro;
    const input = useRef<HTMLInputElement | null>(null);
    return (
      <div className="rounded-xl border border-border overflow-hidden flex flex-col">
        <div
          className="h-20 flex items-center justify-center p-3 relative"
          style={{ background: v === "claro" ? "#FFFFFF" : MARINHO }}
        >
          {r ? (
            <img src={r.src} alt="" className="max-h-9 max-w-[85%] object-contain" />
          ) : (
            <span className="text-xs" style={{ color: v === "claro" ? "#8A9BA1" : "#6F8C97" }}>
              sem arquivo
            </span>
          )}
          {r && (
            <span
              className="absolute top-1.5 right-1.5 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded"
              style={
                r.gerado
                  ? { background: "#FBEFD6", color: "#8A5A00" }
                  : { background: "#E3F4DE", color: "#256B31" }
              }
            >
              {r.gerado ? "Gerada" : "Oficial"}
            </span>
          )}
        </div>
        <div className="p-2.5 space-y-2">
          <div className="text-[12px] font-semibold">{ROTULO[v]}</div>
          <input
            ref={input}
            type="file"
            accept="image/svg+xml,image/png,.svg,.png"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void enviar(v, f);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-[11px] px-2"
              disabled={!!ocupado}
              onClick={() => input.current?.click()}
            >
              {ocupado === v ? <Loader2 className="size-3 animate-spin mr-1" /> : <Upload className="size-3 mr-1" />}
              Enviar arquivo
            </Button>
            {outra && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-[11px] px-2"
                disabled={!!ocupado}
                onClick={() => void gerar(v)}
                title="Troca só as cores neutras da outra versão"
              >
                <Wand2 className="size-3 mr-1" /> Gerar a partir da outra
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const linhaRegua = (nome: string, src: string, aspecto: number, ot: number | undefined, eu = false) => {
    const t = tamanhoLogo(aspecto, ot, ESPACO_TITULO);
    return (
      <div
        key={nome + (eu ? "*" : "")}
        className="flex items-center gap-2.5 py-1.5 border-b last:border-b-0"
        style={{ borderColor: "#E4E8E9", background: eu ? "color-mix(in srgb, var(--primary) 14%, transparent)" : undefined }}
      >
        <span className="flex items-center" style={{ width: 120, height: 28 }}>
          <img src={src} alt={nome} style={{ width: t.largura, height: t.altura, objectFit: "contain" }} />
        </span>
        <span
          className="text-[10px] font-bold uppercase tracking-wider pl-2.5"
          style={{ borderLeft: "1px solid #C9D3D5", color: MARINHO }}
        >
          {nome}
        </span>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !ocupado && onOpenChange(v)}>
      <DialogContent className="max-w-[640px] max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Logo — {marca}</DialogTitle>
          <DialogDescription>
            Vale para todos os setores desta marca, no M4 Zelo, no Pátio e nos Projetos.
          </DialogDescription>
        </DialogHeader>

        <div className="grid sm:grid-cols-2 gap-2.5">
          <Slot v="claro" />
          <Slot v="escuro" />
        </div>
        <p className="text-[12px] text-muted-foreground">
          SVG ou PNG com fundo transparente, até 2 MB. A margem transparente é cortada no envio.
          A versão gerada troca só as cores neutras (branco, preto, bege) e fica marcada até chegar
          o arquivo oficial.
        </p>

        <div className="space-y-2">
          <Label>Tamanho</Label>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-muted-foreground">Menor</span>
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.01}
              value={otico}
              onChange={(e) => setOtico(Number(e.target.value))}
              className="flex-1 accent-primary"
              aria-label="Ajuste fino de tamanho"
            />
            <span className="text-[11px] text-muted-foreground">Maior</span>
            <span className="w-10 text-right font-mono text-[12px]">{Math.round(otico * 100)}%</span>
          </div>
          <p className="text-[12px] text-muted-foreground">
            Todos os logos já ocupam a mesma área. O ajuste é só para logo com pouco peso no
            desenho (selo, subtítulo).
          </p>
          <div className="rounded-lg border border-border bg-white px-3 py-1">
            {claro && linhaRegua(marca, claro.src, claro.aspecto, otico, true)}
            {regua.map((l) => linhaRegua(l.nome, l.claro.src, l.claro.aspecto, l.otico))}
          </div>
        </div>

        <label className="flex items-start gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={semSilhueta}
            onChange={(e) => setSemSilhueta(e.target.checked)}
            className="mt-1 accent-primary"
          />
          <span>
            No PDF «tudo em marinho», manter as cores originais
            <span className="block text-[12px] text-muted-foreground">
              Para selo com fundo próprio (como o da Technogym), que pintado de marinho vira um bloco.
            </span>
          </span>
        </label>

        <div className="space-y-1.5">
          <Label htmlFor="logo-fonte">Fonte do arquivo</Label>
          <Input
            id="logo-fonte"
            value={fonte}
            onChange={(e) => setFonte(e.target.value)}
            placeholder="ex.: site do fabricante, kit enviado pelo fornecedor"
            maxLength={300}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" disabled={!!ocupado} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            disabled={!!ocupado || !claro || !escuro}
            onClick={() => void salvar()}
          >
            {ocupado === "salvar" && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Salvar logo
          </Button>
        </div>
        {!atual && !claro && !escuro && (
          <p className="text-[12px] text-muted-foreground -mt-1">
            Esta marca ainda não tem logo: até ter, ela aparece escrita.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
