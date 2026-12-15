import { Link } from "@tanstack/react-router";
import { useUnidadesDoQR } from "@/lib/care/unidadesDoQR";
import { MaquinaDoQR } from "@/components/care/MaquinaDoQR";
import { useCareIdentity } from "@/components/care/useCareIdentity";
import { useOnlineStatus } from "@/components/care/OfflineOutboxBadge";

/**
 * A peça lida pelo QR do inventário (D-22/D-24/D-26, 12/12/2026): `/gavioes/riodaspedras/inventario/maquinas/30`.
 * Abre a aba Manutenção (o Zelo) para quem tem acesso à unidade — o professor só avisa ou relata problema;
 * quem é admin ganha o atalho para a ficha completa do inventário. A peça é achada pelo número (único na unidade),
 * então a categoria do endereço não precisa estar atualizada.
 */
export function PecaPorQR({ rede, unidade, numero, enderecoAtual }: { rede: string; unidade: string; numero: number; enderecoAtual: string }) {
  const online = useOnlineStatus();
  const identidade = useCareIdentity();
  const uq = useUnidadesDoQR(online);
  const u = (uq.data ?? []).find((x) => (x.marca_id ?? x.empresa_id) === rede && x.slug === unidade) ?? null;

  if (uq.data && (!u || !u.care_unit_id || !u.sigla)) {
    return (
      <div style={{ padding: 24, fontFamily: "inherit" }}>
        <p>{!u ? "Esta unidade não é sua ou não existe." : "Esta unidade ainda não está no Zelo."}</p>
        <Link to="/hub">Voltar ao hub</Link>
      </div>
    );
  }
  if (!u) {
    return (
      <div style={{ padding: 24, fontFamily: "inherit" }}>
        <p>{uq.isError && !online ? "Sem internet e sem cópia guardada desta unidade. Abra uma vez com internet." : uq.isError ? "Não consegui ler a unidade agora." : "Carregando…"}</p>
      </div>
    );
  }
  const codigo = `${u.sigla}-MAQ-${String(numero).padStart(3, "0")}`;
  return (
    <>
      {identidade.isAdminOrGG && (
        <nav aria-label="Abas da peça" style={{ display: "flex", gap: 12, padding: "10px 16px", fontSize: 14, borderBottom: "1px solid var(--borda, #ddd)" }}>
          <b>Manutenção</b>
          <Link to={enderecoAtual as string} search={{ aba: "inventario" } as any}>Inventário e ficha técnica</Link>
        </nav>
      )}
      <MaquinaDoQR code={codigo} careUnitId={u.care_unit_id} loginRedirect={enderecoAtual} />
    </>
  );
}
