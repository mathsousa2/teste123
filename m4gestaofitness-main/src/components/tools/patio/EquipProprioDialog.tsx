import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SETORES, SETOR_LABEL, useMuscleGroups } from "@/lib/tools/patioCatalog";

/** Formulário de equipamento próprio do usuário (proj_equipamentos). */
export function EquipProprioDialog({
  open,
  onOpenChange,
  marcasExistentes,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  marcasExistentes: string[];
  onCreated: (key: string) => void;
}) {
  const [nome, setNome] = useState("");
  const [marca, setMarca] = useState("");
  const [linha, setLinha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [setor, setSetor] = useState<string>("musculacao");
  const [comp, setComp] = useState("");
  const [larg, setLarg] = useState("");
  const [grupos, setGrupos] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const gruposQ = useMuscleGroups();

  function reset() {
    setNome("");
    setMarca("");
    setLinha("");
    setCodigo("");
    setSetor("musculacao");
    setComp("");
    setLarg("");
    setGrupos([]);
  }

  async function salvar() {
    if (!nome.trim() || !marca.trim()) {
      toast.error("Nome e marca são obrigatórios.");
      return;
    }
    const c = Number(String(comp).replace(",", "."));
    const l = Number(String(larg).replace(",", "."));
    if (!Number.isFinite(c) || !Number.isFinite(l) || c <= 0 || l <= 0) {
      toast.error("Informe comprimento e largura em cm.");
      return;
    }
    setSalvando(true);
    const { data, error } = await supabase
      .from("proj_equipamentos")
      .insert({
        nome: nome.trim(),
        marca: marca.trim(),
        linha: linha.trim() || null,
        codigo: codigo.trim() || null,
        setor,
        comprimento_cm: c,
        largura_cm: l,
        grupos,
      })
      .select("id")
      .single();
    setSalvando(false);
    if (error || !data) {
      toast.error("Não deu para salvar o equipamento.");
      return;
    }
    toast.success("Equipamento próprio criado.");
    reset();
    onOpenChange(false);
    onCreated(`own:${data.id}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="m4-marca m4-tema max-w-lg">
        <DialogHeader>
          <DialogTitle>Equipamento próprio</DialogTitle>
          <DialogDescription>
            Fica salvo na sua conta e aparece em todos os seus projetos do Pátio.
            Isso <strong>não</strong> entra no catálogo do M4 Zelo.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="ep-nome">Nome</Label>
            <Input id="ep-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ep-marca">Marca</Label>
              <Input
                id="ep-marca"
                list="ep-marcas"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
              />
              <datalist id="ep-marcas">
                {marcasExistentes.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ep-linha">Linha</Label>
              <Input id="ep-linha" value={linha} onChange={(e) => setLinha(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ep-cod">Código do fabricante</Label>
              <Input id="ep-cod" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Setor</Label>
              <div className="flex gap-1.5">
                {SETORES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSetor(s)}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
                      setor === s
                        ? "border-primary text-primary bg-primary/10"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {SETOR_LABEL[s]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ep-comp">Comprimento (cm)</Label>
              <Input
                id="ep-comp"
                inputMode="decimal"
                value={comp}
                onChange={(e) => setComp(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ep-larg">Largura (cm)</Label>
              <Input
                id="ep-larg"
                inputMode="decimal"
                value={larg}
                onChange={(e) => setLarg(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Grupos musculares</Label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
              {(gruposQ.data ?? []).map((g) => {
                const on = grupos.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setGrupos((prev) => (on ? prev.filter((x) => x !== g) : [...prev, g]))
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] ${
                      on
                        ? "border-primary text-primary bg-primary/10"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando}>
            <Plus className="size-4" /> Criar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Pede a medida na hora de inserir um produto sem medida cadastrada. */
export function MedidaDialog({
  open,
  nome,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  nome: string;
  onOpenChange: (v: boolean) => void;
  onConfirm: (comp: number, larg: number) => void;
}) {
  const [comp, setComp] = useState("");
  const [larg, setLarg] = useState("");

  const valido = useMemo(() => {
    const c = Number(String(comp).replace(",", "."));
    const l = Number(String(larg).replace(",", "."));
    return Number.isFinite(c) && Number.isFinite(l) && c > 0 && l > 0;
  }, [comp, larg]);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setComp("");
          setLarg("");
        }
        onOpenChange(v);
      }}
    >
      <DialogContent className="m4-marca m4-tema max-w-sm">
        <DialogHeader>
          <DialogTitle>Medida do equipamento</DialogTitle>
          <DialogDescription>
            “{nome}” não tem medida no catálogo. Informe agora — ela fica guardada
            junto do item neste projeto.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="md-comp">Comprimento (cm)</Label>
            <Input
              id="md-comp"
              inputMode="decimal"
              value={comp}
              onChange={(e) => setComp(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="md-larg">Largura (cm)</Label>
            <Input
              id="md-larg"
              inputMode="decimal"
              value={larg}
              onChange={(e) => setLarg(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <X className="size-4" /> Cancelar
          </Button>
          <Button
            disabled={!valido}
            onClick={() => {
              onConfirm(
                Number(String(comp).replace(",", ".")),
                Number(String(larg).replace(",", ".")),
              );
              setComp("");
              setLarg("");
            }}
          >
            Inserir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
