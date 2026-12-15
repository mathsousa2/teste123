import { useState } from "react";
import { Copy, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { estacoesDaOpcao, type PatioOpcao } from "@/lib/tools/patio";

export function OpcoesSheet({
  open,
  onOpenChange,
  opcoes,
  atual,
  onTrocar,
  onRenomear,
  onDuplicar,
  onApagar,
  onNova,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  opcoes: PatioOpcao[];
  atual: number;
  onTrocar: (i: number) => void;
  onRenomear: (i: number, nome: string) => void;
  onDuplicar: (i: number) => void;
  onApagar: (i: number) => void;
  onNova: (copiarAtual: boolean) => void;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  const [nome, setNome] = useState("");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="m4-marca m4-tema max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Opções do projeto</SheetTitle>
          <SheetDescription>
            Cada opção é um pátio diferente para o mesmo projeto.
          </SheetDescription>
        </SheetHeader>

        <ul className="mt-4 flex flex-col gap-2">
          {opcoes.map((o, i) => {
            const est = estacoesDaOpcao(o);
            const ativa = i === atual;
            return (
              <li
                key={o.id}
                className={`rounded-lg border px-3 py-2.5 ${ativa ? "border-primary bg-primary/5" : "border-border bg-card"}`}
              >
                {editando === o.id ? (

                  <div className="flex items-center gap-2">
                    <Input
                      autoFocus
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && nome.trim()) {
                          onRenomear(i, nome.trim());
                          setEditando(null);
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (nome.trim()) onRenomear(i, nome.trim());
                        setEditando(null);
                      }}
                    >
                      Salvar
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left flex items-center gap-2"
                      onClick={() => {
                        onTrocar(i);
                        onOpenChange(false);
                      }}
                    >
                      <Layers className="size-4 text-primary shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[13px] truncate">{o.nome}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {est === 0 ? "vazia" : `${est} ${est === 1 ? "estação" : "estações"}`}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Renomear"
                      className="size-8 rounded-md border border-border flex items-center justify-center text-muted-foreground"
                      onClick={() => {
                        setEditando(o.id);
                        setNome(o.nome);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Duplicar"
                      className="size-8 rounded-md border border-border flex items-center justify-center text-muted-foreground"
                      onClick={() => onDuplicar(i)}
                    >
                      <Copy className="size-3.5" />
                    </button>
                    {opcoes.length > 1 && (
                      <button
                        type="button"
                        aria-label="Apagar"
                        className="size-8 rounded-md border border-border flex items-center justify-center text-destructive"
                        onClick={() => onApagar(i)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <Button variant="outline" className="flex-1" onClick={() => onNova(false)}>
            <Plus className="size-4" /> Nova opção vazia
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => onNova(true)}>
            <Copy className="size-4" /> Nova copiando a atual
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
