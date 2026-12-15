import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { invalidarIdentidade } from "@/lib/shared/sessaoQuery";
import { ModuleIcon, ModuleWordmark } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";

export function CareLockScreen() {
  const qc = useQueryClient();
  async function signOut() {
    invalidarIdentidade(qc);
    await supabase.auth.signOut();
    window.location.href = "/zelo/login";
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-background px-5 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-[440px] text-center space-y-6">
        <div className="flex items-center gap-3 justify-center">
          <ModuleIcon module={MODULES.care} size={48} />
          <div className="text-left">
            <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground font-semibold">
              Módulo
            </div>
            <ModuleWordmark
              module={MODULES.care}
              className="block font-display font-extrabold text-foreground text-xl leading-none"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <h1 className="font-display text-lg font-semibold text-foreground">
            M4 Zelo em preparação
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Estamos preparando o módulo de manutenção. Você será avisado
            quando estiver liberado.
          </p>
        </div>

        <Button
          onClick={signOut}
          variant="outline"
          className="border-input bg-transparent text-foreground hover:bg-muted"
        >
          <LogOut className="size-4 mr-1.5" /> Sair
        </Button>
      </div>
    </div>
  );
}
