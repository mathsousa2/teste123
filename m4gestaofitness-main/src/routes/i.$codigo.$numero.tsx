import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useUnidadesDoQR } from "@/lib/care/unidadesDoQR";
import { useOnlineStatus } from "@/components/care/OfflineOutboxBadge";

/**
 * O QR da etiqueta (opção B, 13/12/2026): `/i/8F977E/30` — código curto e fixo da unidade + número da peça.
 * Leva ao endereço da peça no inventário da unidade (`/gavioes/riodaspedras/inventario/30`), que abre a aba
 * Manutenção; quem é admin vê a categoria ao abrir a ficha. Funciona sem internet depois do primeiro uso.
 */
export const Route = createFileRoute("/i/$codigo/$numero")({
  ssr: false,
  head: () => ({ meta: [{ title: "M4 — Peça" }] }),
  component: Pagina,
});

function Pagina() {
  const { codigo, numero } = Route.useParams();
  const online = useOnlineStatus();
  const irPara = useNavigate();
  const uq = useUnidadesDoQR(online);
  const n = /^\d+$/.test(numero) ? Number(numero) : null;
  const u = (uq.data ?? []).find((x) => (x.codigo_qr ?? "").toUpperCase() === codigo.toUpperCase()) ?? null;
  const destino = u && u.slug && n !== null ? `/${u.marca_id ?? u.empresa_id}/${u.slug}/inventario/${n}` : null;

  useEffect(() => {
    if (destino) irPara({ to: destino as string, replace: true });
  }, [destino]); // eslint-disable-line react-hooks/exhaustive-deps

  const msg = n === null
    ? "Este QR não tem o número da peça."
    : uq.isError
      ? (!online ? "Sem internet e sem cópia guardada. Abra uma vez com internet." : "Não consegui ler a unidade agora. Se não tiver entrado, entre e leia o QR de novo.")
      : uq.data && !u
        ? "Esta peça não é de uma unidade sua, ou o QR não é do M4."
        : "Abrindo a peça…";
  return (
    <div style={{ padding: 24, fontFamily: "inherit" }}>
      <p>{msg}</p>
      {uq.data && !u && <Link to="/zelo/login" search={{ redirect: `/i/${codigo}/${numero}` } as never}>Entrar</Link>}
    </div>
  );
}
