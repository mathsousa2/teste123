import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { CarePhoto } from "@/lib/care/photoUrl";
import { MAX_FOTOS, subirFotoBts } from "@/lib/tools/btsFotos";
import type { BtsFoto } from "@/lib/tools/bts";

const C = {
  texto: "var(--foreground)",
  apoio: "var(--muted-foreground)",
  linha: "var(--border)",
  cartao: "var(--muted)",
  vermelho: "var(--destructive)",
};

/** Fotos do projeto (máx. 3) — só entram no PDF. */
export function FotosProjeto({
  fotos,
  onChange,
}: {
  fotos: BtsFoto[];
  onChange: (f: BtsFoto[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [subindo, setSubindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const cheio = fotos.length >= MAX_FOTOS;

  async function anexar(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErro(null);
    setSubindo(true);
    try {
      const espaco = MAX_FOTOS - fotos.length;
      const lote = Array.from(files).slice(0, Math.max(0, espaco));
      const novas: BtsFoto[] = [];
      for (const f of lote) novas.push(await subirFotoBts(f));
      onChange([...fotos, ...novas].slice(0, MAX_FOTOS));
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar a foto.");
    } finally {
      setSubindo(false);
      if (input.current) input.current.value = "";
    }
  }

  function mover(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= fotos.length) return;
    const copia = [...fotos];
    const a = copia[i]!;
    copia[i] = copia[j]!;
    copia[j] = a;
    onChange(copia);
  }

  return (
    <div className="mt-4">
      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
        Fotos do projeto (opcional)
      </span>

      {fotos.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-2">
          {fotos.map((f, i) => (
            <div
              key={f.id}
              className="relative overflow-hidden rounded-lg border"
              style={{ borderColor: C.linha, background: C.cartao }}
            >
              <CarePhoto
                src={f.url}
                alt={`Foto ${i + 1} do projeto`}
                className="h-24 w-full object-cover"
              />
              <button
                type="button"
                aria-label="Remover foto"
                onClick={() => onChange(fotos.filter((x) => x.id !== f.id))}
                className="absolute right-1 top-1 rounded-full p-1"
                style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}
              >
                <X className="size-3.5" />
              </button>
              <div className="flex justify-between px-1 py-1">
                <button
                  type="button"
                  aria-label="Mover para a esquerda"
                  onClick={() => mover(i, -1)}
                  disabled={i === 0}
                  style={{ color: i === 0 ? C.linha : C.apoio }}
                >
                  <ArrowLeft className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Mover para a direita"
                  onClick={() => mover(i, 1)}
                  disabled={i === fotos.length - 1}
                  style={{ color: i === fotos.length - 1 ? C.linha : C.apoio }}
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(ev) => void anexar(ev.target.files)}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={cheio || subindo}
        className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[12px] font-semibold disabled:opacity-50"
        style={{ borderColor: C.linha, color: C.texto, background: C.cartao }}
      >
        {subindo ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        {subindo ? "Enviando…" : cheio ? "Máximo de 3 fotos" : "Anexar foto"}
      </button>
      <p className="text-[11px] mt-1" style={{ color: C.apoio }}>
        Aparecem só no PDF, numa página de anexo depois da proposta.
      </p>
      {erro && (
        <p className="text-[11px] mt-1" style={{ color: C.vermelho }}>
          {erro}
        </p>
      )}
    </div>
  );
}
