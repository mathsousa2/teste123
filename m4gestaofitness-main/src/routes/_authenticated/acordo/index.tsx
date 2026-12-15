import { createFileRoute, redirect } from "@tanstack/react-router";
import { MODULES } from "@/lib/modules/registry";

/**
 * `/acordo` não tem tela própria: manda para a home da ficha do módulo.
 *
 * IMPORTANTE: este redirecionamento precisa ficar numa rota "index"
 * (só `/acordo` exato). Sem ela, o layout `/acordo` fica com um `Outlet` vazio,
 * o BootStuck do `__root` conta 10 segundos e o usuário vê um aviso falso de
 * "está demorando mais que o normal" em vez de simplesmente ir para a home.
 */
export const Route = createFileRoute("/_authenticated/acordo/")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ href: MODULES.legal.home ?? "/acordo/contratos" });
  },
});
