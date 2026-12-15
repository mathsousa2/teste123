import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { ModuleIcon } from "@/components/app/ModuleMark";
import { MODULES } from "@/lib/modules/registry";
import { MODULE_LIST } from "@/lib/modules/registry";
import {
  avisosDoSino, lerAvisoDoSino, lerTodosDoSino,
  type AvisoDoSino, type ModuloDoSino,
} from "@/lib/shared/sino.functions";
import "./sino.css";

/**
 * O SINO DO M4 (09/12/2026 — proposta 1 escolhida pelo Gustavo): no trilho,
 * acima da lua, número em verde; a lista abre ao lado do trilho, na altura
 * toda. No celular fica na barra de cima, ao lado do Menu, e a lista ocupa a
 * largura.
 *
 * Junta os avisos de Contas, Acordo e Zelo (`avisosDoSino`). Os sinos de
 * dentro de cada módulo continuam como estão.
 *
 * 🔴 Três estados: carregando · «não consegui ler <módulo>» · a lista. Uma
 * falha de leitura nunca vira «nada por aqui», e o número só conta o que se leu.
 */
const CHAVE = ["sino-m4"];

/** Nome e destino saem do registro — nunca escritos na tela. */
const FICHA = Object.fromEntries(
  MODULE_LIST.filter((m) => ["finance", "legal", "care"].includes(m.key)).map((m) => [
    m.key,
    { nome: `M4 ${m.short}`, home: m.home ?? "/hub" },
  ]),
) as Record<ModuloDoSino, { nome: string; home: string }>;

/**
 * Para onde o aviso leva. O banco guarda O QUE é; aqui se decide PARA ONDE.
 * Sem destino conhecido, leva para o módulo.
 */
function destino(a: AvisoDoSino): string {
  if (a.modulo === "finance" && a.alvoTipo === "correcao_pedida") return "/contas/apontamentos";
  if (a.alvoTipo === "apontamento") return a.modulo === "legal" ? "/acordo/apontamentos" : "/contas/apontamentos";
  if (a.alvoTipo === "convencao") return "/configuracoes?item=convencoes";
  if (a.alvoTipo === "solicitacao_acordo") return a.modulo === "legal" ? "/acordo/apontamentos" : "/configuracoes?item=unidades";
  if (a.modulo === "care") return "/zelo/equipamentos";
  return FICHA[a.modulo].home;
}

export function useSinoM4() {
  const buscar = useServerFn(avisosDoSino);
  return useQuery({
    queryKey: CHAVE,
    queryFn: () => buscar(),
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

/** O botão. `variante="celular"` é o da barra de cima. */
export function SinoM4({ variante = "trilho" }: { variante?: "trilho" | "celular" }) {
  const { data } = useSinoM4();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const novos = data ? data.avisos.filter((a) => !a.lidaEm).length : 0;

  return (
    <>
      <button
        ref={botao}
        type="button"
        className={`m4a-icone m4s-botao${variante === "celular" ? " m4s-botao--cel" : ""}${aberto ? " m4a-icone--ativo" : ""}`}
        onClick={() => setAberto((v) => !v)}
        aria-label={novos > 0 ? `Notificações: ${novos} novas` : "Notificações"}
        title="Notificações"
        aria-expanded={aberto}
        aria-haspopup="dialog"
      >
        <span className="m4s-sino" aria-hidden="true" />
        {novos > 0 && <i className="m4s-num">{novos > 99 ? "99+" : novos}</i>}
      </button>
      {aberto && typeof document !== "undefined" &&
        createPortal(
          <PainelSino
            variante={variante}
            fechar={() => {
              setAberto(false);
              requestAnimationFrame(() => botao.current?.focus());
            }}
          />,
          document.body,
        )}
    </>
  );
}

function PainelSino({ variante, fechar }: { variante: "trilho" | "celular"; fechar: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useSinoM4();
  const ler = useServerFn(lerAvisoDoSino);
  const lerTodos = useServerFn(lerTodosDoSino);
  const [aba, setAba] = useState<"novos" | "todos">("novos");
  const painel = useRef<HTMLDivElement>(null);

  const mUm = useMutation({
    mutationFn: (a: AvisoDoSino) => ler({ data: { modulo: a.modulo, id: a.id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
  const mTodos = useMutation({
    mutationFn: () => lerTodos(),
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", tecla);
    requestAnimationFrame(() => painel.current?.querySelector<HTMLElement>("button")?.focus());
    return () => document.removeEventListener("keydown", tecla);
  }, [fechar]);

  const avisos = data?.avisos ?? [];
  const novos = avisos.filter((a) => !a.lidaEm);
  const lista = aba === "novos" ? novos : avisos;
  const falhou = data?.falhou ?? [];

  return (
    <div className="m4-marca m4-tema m4s-raiz">
      <div className="m4s-veu" onClick={fechar} />
      <div
        ref={painel}
        className={`m4s-painel${variante === "celular" ? " m4s-painel--cel" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Notificações"
      >
        <div className="m4s-cab">
          <b>Notificações</b>
          <button type="button" className="m4s-x" onClick={fechar} aria-label="Fechar">
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="m4s-abas">
          <button type="button" className={aba === "novos" ? "on" : ""} onClick={() => setAba("novos")}>
            Novas · <span className="font-mono tabular-nums">{novos.length}</span>
          </button>
          <button type="button" className={aba === "todos" ? "on" : ""} onClick={() => setAba("todos")}>
            Todas
          </button>
          {novos.length > 0 && (
            <button type="button" className="m4s-lido" onClick={() => mTodos.mutate()} disabled={mTodos.isPending}>
              Marcar como lidas
            </button>
          )}
        </div>

        <div className="m4s-lista">
          {falhou.length > 0 && (
            <p className="m4s-falha">
              Não consegui ler {falhou.map((m) => FICHA[m].nome).join(" e ")} agora. Não quer dizer que não há
              avisos lá.
            </p>
          )}
          {isLoading ? (
            <p className="m4s-vazio">Carregando…</p>
          ) : isError || !data ? (
            <p className="m4s-vazio">Não consegui ler as notificações agora. Não quer dizer que não há.</p>
          ) : lista.length === 0 ? (
            <p className="m4s-vazio">
              {aba === "novos" ? "Nenhuma notificação nova." : "Nenhuma notificação por aqui."}
            </p>
          ) : (
            lista.map((a) => {
              return (
                <Link
                  key={`${a.modulo}-${a.id}`}
                  to={destino(a)}
                  className={`m4s-item${a.lidaEm ? "" : " nv"}`}
                  onClick={() => {
                    if (!a.lidaEm) mUm.mutate(a);
                    fechar();
                  }}
                >
                  <ModuleIcon module={MODULES[a.modulo]} size={38} />
                  <span className="m4s-tx">
                    <b>{a.titulo}</b>
                    {a.corpo && <span>{a.corpo}</span>}
                    <small>
                      {FICHA[a.modulo].nome} · {quando(a.criadaEm)}
                    </small>
                  </span>
                  {!a.lidaEm && <i className="m4s-pt" aria-label="nova" />}
                </Link>
              );
            })
          )}
        </div>

        <div className="m4s-pe">
          <Link to="/configuracoes" search={{ item: "avisos" }} onClick={fechar}>
            Preferências ›
          </Link>
        </div>
      </div>
    </div>
  );
}

/** «há 4 min» — a mesma escala dos sinos dos módulos. */
function quando(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const s = Math.max(0, Math.floor((Date.now() - d) / 1000));
  if (s < 60) return "agora";
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const dd = Math.floor(h / 24);
  if (dd < 30) return `há ${dd} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
}
