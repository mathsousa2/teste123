import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, Copy, LayoutGrid, Lock, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TOOLS } from "@/lib/tools/registry";
import { useUnidadesOperacao } from "@/lib/tools/patioUnidades";
import { usePatioCatalog } from "@/lib/tools/patioCatalog";
import { ToolHeader } from "@/components/tools/ToolHeader";
import {
  NOVO_PATIO_DATA,
  normalizeData,
  resumoProjeto,
  type PatioProjeto,
} from "@/lib/tools/patio";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";


export const Route = createFileRoute("/ferramentas/patio/")({
  component: PatioPage,
});

async function fetchProjetos(): Promise<PatioProjeto[]> {
  const { data, error } = await supabase
    .from("proj_projetos")
    .select("id, nome, data, created_at, updated_at")
    .eq("ferramenta", "patio")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    nome: r.nome,
    data: normalizeData(r.data),
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
}

function PatioPage() {
  const tool = TOOLS.patio;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: projetos = [], isLoading } = useQuery({
    queryKey: ["proj_projetos"],
    queryFn: fetchProjetos,
  });

  const [novoOpen, setNovoOpen] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [renomear, setRenomear] = useState<PatioProjeto | null>(null);
  const [renomeNome, setRenomeNome] = useState("");
  const [apagar, setApagar] = useState<PatioProjeto | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["proj_projetos"] });

  const criar = useMutation({
    mutationFn: async (nome: string) => {
      const { data, error } = await supabase
        .from("proj_projetos")
        .insert({ nome, ferramenta: "patio", data: NOVO_PATIO_DATA as never })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      setNovoOpen(false);
      setNovoNome("");
      invalidate();
      navigate({ to: "/ferramentas/patio/$id", params: { id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const renomearMut = useMutation({
    mutationFn: async ({ id, nome }: { id: string; nome: string }) => {
      const { error } = await supabase.from("proj_projetos").update({ nome }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setRenomear(null);
      invalidate();
      toast.success("Projeto renomeado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const duplicar = useMutation({
    mutationFn: async (p: PatioProjeto) => {
      const { error } = await supabase
        .from("proj_projetos")
        .insert({ nome: `${p.nome} (cópia)`, ferramenta: "patio", data: p.data as never });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Projeto duplicado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const apagarMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("proj_projetos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setApagar(null);
      invalidate();
      toast.success("Projeto apagado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="m4-marca m4-tema min-h-screen bg-background text-foreground flex flex-col">
      <ToolHeader toolName={tool.name} backTo="/hub" />

      <main className="flex-1 px-5 sm:px-8 py-8">
        <div className="mx-auto max-w-[1000px]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground font-semibold">
              Projetos
            </div>
            <Button size="sm" onClick={() => setNovoOpen(true)}>
              <Plus className="size-4" />
              Novo projeto
            </Button>
          </div>

          {isLoading ? (
            <div className="text-sm text-muted-foreground">Carregando…</div>
          ) : projetos.length === 0 ? (
            <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
              <span className="mx-auto size-12 rounded-xl flex items-center justify-center bg-muted text-muted-foreground">
                <LayoutGrid className="size-6" />
              </span>
              <h2 className="mt-4 font-display font-bold text-lg">Nenhum projeto ainda</h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-prose mx-auto">
                Crie um projeto para começar a montar o pátio de equipamentos. Cada projeto pode ter
                várias opções de pátio para comparar.
              </p>
              <Button className="mt-5" onClick={() => setNovoOpen(true)}>
                <Plus className="size-4" />
                Criar primeiro projeto
              </Button>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {projetos.map((p) => (
                <li
                  key={p.id}
                  className="group rounded-lg border border-border bg-card/60 hover:bg-card hover:border-input transition-colors flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/ferramentas/patio/$id", params: { id: p.id } })}
                    className="flex-1 min-w-0 text-left px-4 py-3.5"
                  >
                    <div className="font-display font-bold text-[14px] truncate">{p.nome}</div>
                    <div className="text-[12px] text-muted-foreground mt-0.5">
                      {resumoProjeto(p.data)}
                    </div>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="shrink-0 mr-2 size-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        aria-label={`Ações de ${p.nome}`}
                      >
                        <MoreVertical className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="m4-marca m4-tema" align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setRenomear(p);
                          setRenomeNome(p.nome);
                        }}
                      >
                        <Pencil className="size-4" />
                        Renomear
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => duplicar.mutate(p)}>
                        <Copy className="size-4" />
                        Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setApagar(p)}
                      >
                        <Trash2 className="size-4" />
                        Apagar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}

          <AcademiasEmOperacao />
        </div>

      </main>

      {/* Novo projeto */}
      <Dialog open={novoOpen} onOpenChange={setNovoOpen}>
        <DialogContent className="m4-marca m4-tema">
          <DialogHeader>
            <DialogTitle>Novo projeto</DialogTitle>
            <DialogDescription>
              Dê um nome ao projeto. As opções de pátio você monta depois, dentro dele.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="novo-nome">Nome do projeto</Label>
            <Input
              id="novo-nome"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              placeholder="Ex.: Unidade Centro"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && novoNome.trim()) criar.mutate(novoNome.trim());
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNovoOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!novoNome.trim() || criar.isPending}
              onClick={() => criar.mutate(novoNome.trim())}
            >
              Criar projeto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Renomear */}
      <Dialog open={!!renomear} onOpenChange={(o) => !o && setRenomear(null)}>
        <DialogContent className="m4-marca m4-tema">
          <DialogHeader>
            <DialogTitle>Renomear projeto</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="renome">Nome do projeto</Label>
            <Input
              id="renome"
              value={renomeNome}
              onChange={(e) => setRenomeNome(e.target.value)}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenomear(null)}>
              Cancelar
            </Button>
            <Button
              disabled={!renomeNome.trim() || renomearMut.isPending}
              onClick={() =>
                renomear && renomearMut.mutate({ id: renomear.id, nome: renomeNome.trim() })
              }
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Apagar */}
      <AlertDialog open={!!apagar} onOpenChange={(o) => !o && setApagar(null)}>
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar “{apagar?.nome}”?</AlertDialogTitle>
            <AlertDialogDescription>
              O projeto e todas as opções de pátio dele serão apagados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => apagar && apagarMut.mutate(apagar.id)}>
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Pátio real das academias em operação, lido do M4 Zelo. Só leitura. */
function AcademiasEmOperacao() {
  const navigate = useNavigate();
  const unidadesQ = useUnidadesOperacao();
  const catalogoQ = usePatioCatalog();
  const marcaDe = (chave: string) =>
    (catalogoQ.data ?? []).find((e) => e.key === chave)?.marca ?? null;

  return (
    <section className="mt-10">
      <div className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground font-semibold mb-5">
        Academias em operação
      </div>

      {unidadesQ.isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : unidadesQ.isError ? (
        <div className="text-sm text-destructive">Não deu para ler as unidades do M4 Zelo.</div>
      ) : (
        <ul className="flex flex-col gap-2">
          {(unidadesQ.data ?? []).map((u) => {
            const vazia = u.estacoes === 0;
            const marcas = new Set(
              u.chaves.map(marcaDe).filter((m): m is string => !!m),
            ).size;
            const conteudo = (
              <>
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-[14px] truncate flex items-center gap-2">
                    <Building2 className="size-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{u.nome}</span>
                  </div>
                  <div className="text-[12px] text-muted-foreground mt-0.5">
                    {vazia
                      ? "sem máquinas cadastradas no M4 Zelo"
                      : `${u.chaves.length} ${u.chaves.length === 1 ? "modelo" : "modelos"} · ${marcas} ${marcas === 1 ? "marca" : "marcas"} · só leitura`}
                  </div>
                </div>
                {!vazia && (
                  <span className="shrink-0 text-right">
                    <span className="block font-display font-extrabold text-[15px]">
                      {u.estacoes}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">estações</span>
                  </span>
                )}
                {vazia && <Lock className="size-4 text-muted-foreground shrink-0" />}
              </>
            );
            return (
              <li key={u.id}>
                {vazia ? (
                  <div
                    aria-disabled="true"
                    className="rounded-lg border border-border bg-card/30 px-4 py-3.5 flex items-center gap-3 opacity-50 cursor-not-allowed"
                  >
                    {conteudo}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      navigate({
                        to: "/ferramentas/patio/unidade/$code",
                        params: { code: u.code },
                      })
                    }
                    className="w-full text-left rounded-lg border border-border bg-card/60 hover:bg-card hover:border-input transition-colors px-4 py-3.5 flex items-center gap-3"
                  >
                    {conteudo}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-[12px] text-muted-foreground max-w-prose">
        Pátio real vindo do cadastro do M4 Zelo. Não é editável: existe para você comparar com o que
        está montando.
      </p>
    </section>
  );
}
