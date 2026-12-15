import { useEffect, useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listarMeusPaineis } from "@/lib/m4/paineis.functions";
import { lembrarPainel, type Painel } from "@/lib/m4/paineis";
import { useMyProfile } from "@/components/app/useMyProfile";
import { pickCareUnit } from "@/components/care/careUnitStore";
import { VIEWER_UNIT_PICKED_KEY } from "@/components/app/PeriodContext";
import "@/components/marca/hub.css";

/**
 * `/gavioes/aricanduva/contas` (10/12/2026): abre o módulo já na unidade do painel. Cada módulo
 * guarda a unidade do seu jeito — o Contas lê `?unit=`, o Acordo `?unidade=` (os dois com o
 * `legal_unit_id`), o Zelo o `careUnitStore`, o Equipe `?unidade=` com o id da `m4_unidades`.
 * Aqui só se escolhe a unidade e se entra; as telas de dentro seguem com o endereço delas.
 */
export function AbrirModuloNoPainel({ chave, modulo }: { chave: string; modulo: string }) {
  const navigate = useNavigate();
  const ler = useServerFn(listarMeusPaineis);
  const { data, isError } = useQuery({ queryKey: ["m4", "meus-paineis"], queryFn: () => ler(), staleTime: 60_000, retry: false });
  const { data: perfil } = useMyProfile();
  const feito = useRef(false);
  const painel = data?.paineis.find((p) => p.chave === chave) ?? null;
  const destino = painel && perfil !== undefined ? endereco(painel, modulo, perfil?.role ?? null) : null;

  useEffect(() => {
    if (!painel || !destino || feito.current) return;
    feito.current = true;
    lembrarPainel(painel.chave);
    if (modulo === "zelo" && painel.zeloId) pickCareUnit(painel.zeloId);
    if (modulo === "contas") {
      try {
        window.sessionStorage.setItem(VIEWER_UNIT_PICKED_KEY, "1");
      } catch {
        /* modo privado */
      }
    }
    navigate({ href: destino, replace: true });
  }, [painel, destino, modulo, navigate]);

  const aviso = isError
    ? "Não consegui ler seus painéis agora."
    : data && !painel
      ? "Este endereço não é um painel seu."
      : data && painel && !destino && perfil !== undefined
        ? "Este módulo não abre por unidade."
        : null;
  return (
    <div className="m4h m4-marca m4-tema" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <p style={{ color: "var(--creme)", fontFamily: "var(--f-texto)", fontWeight: 600 }} role={aviso ? "alert" : "status"}>
        {aviso ?? "Abrindo…"}{" "}
        {aviso && (
          <Link to="/hub" style={{ color: "#90D67C", fontWeight: 700 }}>
            Voltar ao hub
          </Link>
        )}
      </p>
    </div>
  );
}

function endereco(p: Painel, modulo: string, papel: string | null): string | null {
  const m4 = p.empresaId === "m4";
  const q = (k: string, v: string | null | undefined) => (v ? `?${k}=${encodeURIComponent(v)}` : "");
  switch (modulo) {
    case "contas": {
      const base = papel === "viewer" || papel === "socio_investidor" ? "/contas/portal" : "/contas/lancamentos";
      return base + (m4 ? "" : q("unit", p.codigo));
    }
    case "zelo":
      return "/zelo";
    case "equipe":
      return "/equipe" + (m4 ? "?so=m4" : q("unidade", p.unidadeId));
    case "acordo":
      return "/acordo/contratos" + (m4 ? "" : q("unidade", p.codigo));
    default:
      return null;
  }
}
