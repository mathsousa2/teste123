import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  listarAcessoLegal, convidarParaLegal, cancelarConviteLegal, reenviarConviteLegal,
  erroDasUnidades, LEGAL_ROLES, LEGAL_ROLE_LABEL, type LegalRole,
} from "@/lib/legal/acesso.functions";
import { listUnits } from "@/lib/finance/entries.functions";

export const Route = createFileRoute("/_authenticated/acordo/usuarios")({
  head: () => ({ meta: [{ title: "Acesso — M4 Acordo" }] }),
  component: UsuariosLegalPage,
});

function dataCurta(s: string): string {
  return new Date(s).toLocaleDateString("pt-BR");
}

function UsuariosLegalPage() {
  const buscar = useServerFn(listarAcessoLegal);
  const fetchUnits = useServerFn(listUnits);
  const convidar = useServerFn(convidarParaLegal);
  const cancelar = useServerFn(cancelarConviteLegal);
  const reenviar = useServerFn(reenviarConviteLegal);
  const qc = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["legalAcesso"], queryFn: () => buscar(), retry: false, staleTime: 10_000,
  });
  const { data: units = [] } = useQuery({ queryKey: ["units"], queryFn: () => fetchUnits(), staleTime: 60_000 });

  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [role, setRole] = useState<LegalRole>("advogado");
  const [unitIds, setUnitIds] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const escolheUnidades = role !== "admin";
  const erroUnidade = erroDasUnidades(role, unitIds);
  const podeConvidar =
    email.trim().includes("@") && !erroUnidade && !enviando;

  function alternarUnidade(id: string) {
    setUnitIds((atual) => (atual.includes(id) ? atual.filter((u) => u !== id) : [...atual, id]));
  }

  function atualizar() {
    qc.invalidateQueries({ queryKey: ["legalAcesso"] });
  }

  async function enviarConvite() {
    setEnviando(true);
    try {
      const r = await convidar({
        data: {
          email: email.trim().toLowerCase(),
          displayName: nome.trim() || undefined,
          role,
          unitIds: escolheUnidades ? unitIds : [],
        },
      });
      if (r.aviso) toast.warning(r.aviso);
      else toast.success("Convite enviado.");
      setEmail(""); setNome(""); setUnitIds([]);
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao convidar");
    } finally {
      setEnviando(false);
    }
  }

  async function reenviarUm(id: string) {
    setOcupado(id);
    try {
      await reenviar({ data: { conviteId: id } });
      toast.success("Convite reenviado.");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao reenviar");
    } finally { setOcupado(null); }
  }

  async function cancelarUm(id: string, alvo: string) {
    if (!confirm(`Cancelar o convite de ${alvo}?`)) return;
    setOcupado(id);
    try {
      await cancelar({ data: { conviteId: id } });
      toast.success("Convite cancelado.");
      atualizar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao cancelar");
    } finally { setOcupado(null); }
  }

  if (isError) {
    return (
      <div className="space-y-5">
        <Cabecalho />
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-warning">
          {error instanceof Error ? error.message : "Você não tem acesso a esta tela."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Cabecalho />

      <section className="rounded-xl border border-border bg-card">
        <header className="border-b border-border px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground">
          Quem tem acesso
        </header>
        {isLoading ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">Carregando…</div>
        ) : (data?.cracha.length ?? 0) === 0 ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            Ninguém tem acesso ao M4 Acordo ainda — os convites aceitos aparecem aqui.
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {data!.cracha.map((c) => (
              <li key={c.userId} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className="min-w-[160px] font-medium">{c.nome ?? "—"}</span>
                <span className="min-w-[200px] text-muted-foreground">{c.email ?? "—"}</span>
                <span>{LEGAL_ROLE_LABEL[c.role]}</span>
                <span className="text-muted-foreground">
                  {c.unitNames.length ? c.unitNames.join(" · ") : "todas as unidades"}
                </span>
                <span className="ml-auto text-[11px] text-muted-foreground">desde {dataCurta(c.criadoEm)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card">
        <header className="border-b border-border px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground">
          Convites pendentes
        </header>
        {isLoading ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">Carregando…</div>
        ) : (data?.pendentes.length ?? 0) === 0 ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum convite aguardando resposta — todo convite enviado já foi aceito ou cancelado.
          </div>
        ) : (
          <ul className="divide-y divide-border/40">
            {data!.pendentes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className="min-w-[200px] font-medium">{p.email}</span>
                <span>{LEGAL_ROLE_LABEL[p.role]}</span>
                <span className="text-muted-foreground">
                  {p.unitNames.length ? p.unitNames.join(" · ") : "todas as unidades"}
                </span>
                <span className="text-[11px] text-warning">aguardando</span>
                <span className="text-[11px] text-muted-foreground">
                  convidado por {p.convidadoPor ?? "—"} em {dataCurta(p.criadoEm)}
                </span>
                <span className="ml-auto flex items-center gap-3">
                  <button
                    onClick={() => void reenviarUm(p.id)}
                    disabled={ocupado === p.id}
                    className="text-primary text-[11px] hover:underline disabled:opacity-40"
                  >
                    {ocupado === p.id ? "…" : "Reenviar"}
                  </button>
                  <button
                    onClick={() => void cancelarUm(p.id, p.email)}
                    disabled={ocupado === p.id}
                    className="text-[11px] text-muted-foreground hover:underline disabled:opacity-40"
                  >
                    Cancelar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card">
        <header className="border-b border-border px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground">
          Convidar
        </header>
        <div className="grid gap-3 px-4 py-4 md:grid-cols-4">
          <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
            E-mail
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm normal-case tracking-normal text-foreground"
            />
          </label>
          <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Nome
            <input
              value={nome} onChange={(e) => setNome(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm normal-case tracking-normal text-foreground"
            />
          </label>
          <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Papel
            <select
              value={role}
              onChange={(e) => { setRole(e.target.value as LegalRole); setUnitIds([]); }}
              className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm normal-case tracking-normal text-foreground"
            >
              {LEGAL_ROLES.map((r) => (
                <option key={r} value={r}>{LEGAL_ROLE_LABEL[r]}</option>
              ))}
            </select>
          </label>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Unidades
            {escolheUnidades ? (
              <ul className="mt-1 space-y-1">
                {units.map((u) => (
                  <li key={u.id}>
                    <label className="flex cursor-pointer items-center gap-2 text-sm normal-case tracking-normal text-foreground">
                      <input
                        type="checkbox"
                        checked={unitIds.includes(u.id)}
                        onChange={() => alternarUnidade(u.id)}
                        className="h-3.5 w-3.5 accent-primary"
                      />
                      {u.name}
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm normal-case tracking-normal text-muted-foreground">
                O administrador enxerga todas as unidades.
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-border px-4 py-3">
          <button
            onClick={() => void enviarConvite()}
            disabled={!podeConvidar}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {enviando ? "Enviando…" : "Enviar convite"}
          </button>
          {erroUnidade && <span className="text-[11px] text-warning">{erroUnidade}</span>}
        </div>
      </section>
    </div>
  );
}

function Cabecalho() {
  return (
    <div className="flex items-center gap-2.5">
      <h1 className="font-display flex items-center gap-3 text-[30px] font-bold text-[#0b3a5e]">
        <span aria-hidden="true" className="h-[0.85em] w-[5px] shrink-0 rounded-[3px] bg-[#2878c0]" />
        Acesso
      </h1>
    </div>
  );
}
