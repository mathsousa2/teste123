import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  marcarNotificacaoLida, marcarTodasLidas, minhasNotificacoes,
  type ModuloComSino, type Notificacao,
} from "@/lib/shared/notificacoes.functions";
import { cn } from "@/lib/utils";

/**
 * O sino de um módulo.
 *
 * ⭐ Um componente para os dois (M4 Finance e M4 Legal) porque as tabelas
 * nasceram com a mesma forma. As tabelas são separadas — decisão de 08/09 —,
 * o código que as lê não precisa ser.
 *
 * ⚠️ O M4 Care tem o sino DELE, com outro formato e outra origem
 * (`care_notifications`, com `link_machine_id`). Não é este. Unificar exigiria
 * mexer numa tela que funciona.
 *
 * 🔴 Ele NÃO substitui o contador da aba «Correções». São perguntas diferentes:
 * o sino responde «me avisaram?» e apaga quando você lê; o contador responde
 * «alguém decidiu?» e só apaga quando alguém decide. Um pedido fica pendente
 * independente de quem leu o aviso — se só houvesse o sino, a fila sumiria da
 * vista no instante em que alguém abrisse o popover.
 */
export function SinoDeNotificacoes({ modulo }: { modulo: ModuloComSino }) {
  const qc = useQueryClient();
  const buscar = useServerFn(minhasNotificacoes);
  const marcar = useServerFn(marcarNotificacaoLida);
  const marcarTodas = useServerFn(marcarTodasLidas);

  const chave = ["notificacoes", modulo];
  const { data: lista } = useQuery({
    queryKey: chave,
    queryFn: () => buscar({ data: { modulo } }),
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const mutUma = useMutation({
    mutationFn: (id: string) => marcar({ data: { modulo, id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
  const mutTodas = useMutation({
    mutationFn: () => marcarTodas({ data: { modulo } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });

  /**
   * 🔴 `lista === null` é «não consegui ler», e o sino fica MUDO — sem bolinha
   * e sem «nenhuma notificação». Desenhar «nenhuma» seria afirmar o que não se
   * sabe, e é a afirmação que faz a pessoa parar de olhar.
   */
  const naoSei = lista === null;
  const naoLidas = (lista ?? []).filter((n) => !n.lidaEm).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="relative inline-flex size-9 items-center justify-center rounded-full hover:bg-accent"
          aria-label={naoLidas > 0 ? `${naoLidas} notificações não lidas` : "Notificações"}
        >
          <Bell className="size-4" />
          {naoLidas > 0 && (
            <span
              className="absolute right-1.5 top-1.5 size-2 rounded-full"
              style={{ background: "var(--warning)" }}
            />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <span className="font-display text-[13px] font-semibold">Notificações</span>
          {naoLidas > 0 && (
            <button
              onClick={() => mutTodas.mutate()}
              disabled={mutTodas.isPending}
              className="text-[11.5px] text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              marcar todas como lidas
            </button>
          )}
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {naoSei ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">
              Não consegui ler as notificações agora. <strong>Não quer dizer que não há</strong> —
              quer dizer que não sei.
            </p>
          ) : !lista ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">Carregando…</p>
          ) : lista.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">
              Nada por aqui.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {lista.map((n) => (
                <li key={n.id}>
                  <Linha n={n} modulo={modulo} onLer={() => !n.lidaEm && mutUma.mutate(n.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Para onde o aviso leva. ⭐ O banco guarda O QUE é (`alvo_tipo`), e é AQUI que
 * se decide PARA ONDE ir — foi por isso que a tabela não copiou o
 * `link_machine_id` do Care: destino novo não custa migration.
 */
function destino(n: Notificacao, modulo: ModuloComSino): string | null {
  if (modulo === "finance" && n.alvoTipo === "correcao_pedida") return "/contas/apontamentos";
  if (n.alvoTipo === "apontamento") return modulo === "finance" ? "/contas/apontamentos" : "/acordo/apontamentos";
  // «Solicitar ao M4 Acordo» (0204): o pedido chega no Acordo; o «atendido» volta para quem pediu.
  if (n.alvoTipo === "convencao") return "/configuracoes?item=convencoes";
  if (n.alvoTipo === "solicitacao_acordo") return modulo === "legal" ? "/acordo/apontamentos" : "/configuracoes?item=unidades";
  return null;
}

function Linha({ n, modulo, onLer }: { n: Notificacao; modulo: ModuloComSino; onLer: () => void }) {
  const para = destino(n, modulo);
  const corpo = (
    <div className={cn("px-4 py-3 text-left", !n.lidaEm && "bg-muted/40")}>
      <div className="flex items-start gap-2">
        {!n.lidaEm && (
          <span
            className="mt-1.5 size-1.5 shrink-0 rounded-full"
            style={{ background: "var(--warning)" }}
            aria-hidden
          />
        )}
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold">{n.titulo}</div>
          {n.corpo && (
            <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{n.corpo}</p>
          )}
          <div className="mt-1 text-[10.5px] text-muted-foreground/70">{quando(n.criadaEm)}</div>
        </div>
      </div>
    </div>
  );

  if (para) {
    return (
      <Link to={para} onClick={onLer} className="block hover:bg-accent">
        {corpo}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onLer} className="block w-full hover:bg-accent">
      {corpo}
    </button>
  );
}

/** «há 4 min». Mesma escala do sino do Care — não invento uma segunda. */
function quando(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const s = Math.max(0, Math.floor((Date.now() - d) / 1000));
  if (s < 60) return `há ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const dd = Math.floor(h / 24);
  if (dd < 30) return `há ${dd} d`;
  const mo = Math.floor(dd / 30);
  return `há ${mo} ${mo === 1 ? "mês" : "meses"}`;
}
