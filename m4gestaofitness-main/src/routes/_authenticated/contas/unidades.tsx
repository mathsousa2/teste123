import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Contas › Unidades saiu (13/12/2026, Gustavo: «não é aí»): abrir, editar e encerrar academia é em
 * Configurações › Unidades — decisão de 09/12 (a unidade é a filial cadastrada lá). O endereço antigo leva para lá.
 */
export const Route = createFileRoute("/_authenticated/contas/unidades")({
  beforeLoad: () => {
    throw redirect({ to: "/configuracoes", search: { item: "unidades" } as never });
  },
});
