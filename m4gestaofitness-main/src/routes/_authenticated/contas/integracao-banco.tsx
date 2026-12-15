import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Landmark, Loader2 } from "lucide-react";
import {
  getBancoMesesCarregados,
  getBancoPedidos,
  getBancoSaude,
  puxarExtrato,
  salvarCertificadoValidade,
  type BancoContaInfo,
  type BancoConexaoSaude,
  type BancoExecucaoInfo,
  type BancoPedidoInfo,
} from "@/lib/integrations/banco.functions";
import {
  diasAte,
  estadoDoMes,
  fmtCnpj,
  fmtDataBR,
  fmtDataHora,
  fmtDataOuDataHora,
  fmtDuracao,
  fmtRelativo,
  JANELA_BLOQUEIO_MS,
  nivelCertificado,
  nivelExecucao,
  nivelPedido,
  nivelSincronizacao,
  pedidoEsquecido,
  rotuloPedido,
  rotuloStatus,
  tiraMeses,
  type EstadoCard,
  type MesTira,
  type NivelSemaforo,
} from "@/lib/integrations/banco";
import { usePeriod } from "@/components/app/PeriodContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/contas/integracao-banco")({
  head: () => ({
    meta: [
      { title: "Integração Banco (Santander) — M4 Contas" },
      {
        name: "description",
        content: "Saúde da sincronização diária do extrato Santander: última execução, validade do certificado e histórico de execuções.",
      },
      { property: "og:title", content: "Integração Banco (Santander) — M4 Contas" },
      { property: "og:description", content: "Painel administrativo de saúde da integração bancária." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ context }) => {
    // O beforeLoad do layout já devolveu { user, profile } — ler do contexto,
    // sem rede.
    if (context.profile.role !== "admin") throw redirect({ to: "/contas/dashboard" });
  },
  component: IntegracaoBancoPage,
});

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 space-y-3">
      <div>
        <div className="text-sm font-semibold">{titulo}</div>
        {subtitulo && <div className="text-[11px] text-muted-foreground mt-0.5">{subtitulo}</div>}
      </div>
      {children}
    </Card>
  );
}

const COR_PONTO: Record<NivelSemaforo, string> = {
  verde: "bg-positive",
  ambar: "bg-warning",
  vermelho: "bg-destructive",
  neutro: "bg-muted-foreground/40",
};

function Ponto({ nivel, className }: { nivel: NivelSemaforo; className?: string }) {
  return <span className={cn("inline-block size-2 rounded-full shrink-0", COR_PONTO[nivel], className)} />;
}

function LinhaSemaforo({ nivel, titulo, detalhe }: { nivel: NivelSemaforo; titulo: string; detalhe?: string }) {
  return (
    <div className="flex items-start gap-2">
      <Ponto nivel={nivel} className="mt-1.5" />
      <div className="min-w-0">
        <div className="text-[13px] font-medium">{titulo}</div>
        {detalhe && <div className="text-[11px] text-muted-foreground">{detalhe}</div>}
      </div>
    </div>
  );
}

function CampoCertificado({ conexao }: { conexao: BancoConexaoSaude }) {
  const qc = useQueryClient();
  const salvarFn = useServerFn(salvarCertificadoValidade);
  const [valor, setValor] = useState(conexao.certificadoValidoAte ?? "");
  useEffect(() => setValor(conexao.certificadoValidoAte ?? ""), [conexao.certificadoValidoAte]);

  const salvar = useMutation({
    mutationFn: (validoAte: string | null) =>
      salvarFn({ data: { conexaoId: conexao.id, validoAte } }),
    onSuccess: () => {
      toast.success("Validade do certificado gravada.");
      void qc.invalidateQueries({ queryKey: ["banco-saude"] });
      void qc.invalidateQueries({ queryKey: ["banco-alerta"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sujo = (valor || null) !== (conexao.certificadoValidoAte ?? null);

  return (
    <div className="flex items-center gap-2 pt-1">
      <Input
        type="date"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        className="w-[160px]"
        aria-label="Validade do certificado"
      />
      <Button
        size="sm"
        variant="outline"
        disabled={!sujo || salvar.isPending}
        onClick={() => salvar.mutate(valor || null)}
      >
        {salvar.isPending ? <Loader2 className="size-3.5 animate-spin" /> : "Salvar"}
      </Button>
    </div>
  );
}

function CardConexao({ conexao, agora }: { conexao: BancoConexaoSaude; agora: Date }) {
  const nivelSync = nivelSincronizacao(conexao.ultimaSyncEm, agora);
  const nivelCert = nivelCertificado(conexao.certificadoValidoAte, agora);
  const exec = conexao.ultimaExecucao;

  const tituloSync = !conexao.ultimaSyncEm
    ? "Aguardando a primeira sincronização"
    : `Última sincronização ${fmtRelativo(conexao.ultimaSyncEm, agora)}`;
  const detalheSync = conexao.ultimaSyncEm ? fmtDataHora(conexao.ultimaSyncEm) : "O worker roda uma vez por dia.";

  let tituloCert: string;
  if (!conexao.certificadoValidoAte) {
    tituloCert = "Validade do certificado não cadastrada";
  } else {
    const dias = diasAte(conexao.certificadoValidoAte, agora);
    tituloCert =
      dias < 0
        ? `Certificado vencido há ${-dias} dia${dias === -1 ? "" : "s"}`
        : `Certificado vence em ${dias} dia${dias === 1 ? "" : "s"}`;
  }
  const detalheCert = conexao.certificadoValidoAte
    ? `Válido até ${fmtDataBR(conexao.certificadoValidoAte)}`
    : "Sem a validade, o aviso de vencimento não funciona. Cadastre abaixo.";

  return (
    <Bloco
      titulo={`${conexao.banco} — ${conexao.ambiente}`}
      subtitulo={
        conexao.entidade
          ? `${conexao.entidade.razaoSocial} · CNPJ ${fmtCnpj(conexao.entidade.cnpj)}`
          : undefined
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <LinhaSemaforo nivel={nivelSync} titulo={tituloSync} detalhe={detalheSync} />
        <div>
          <LinhaSemaforo nivel={nivelCert} titulo={tituloCert} detalhe={detalheCert} />
          <CampoCertificado conexao={conexao} />
        </div>
      </div>

      <div className="border-t border-border/60 pt-3 space-y-1.5">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Última execução</div>
        {!exec ? (
          <div className="text-[12px] text-muted-foreground">Nenhuma execução registrada ainda.</div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Ponto nivel={nivelExecucao(exec.status)} />
                {rotuloStatus(exec.status)}
              </span>
              <span className="text-muted-foreground">{fmtDataHora(exec.inicio)}</span>
              <span className="text-muted-foreground">duração {fmtDuracao(exec.inicio, exec.fim)}</span>
            </div>
            <div className="text-[12px] text-muted-foreground">
              {exec.janelaDe && exec.janelaAte && (
                <>Janela {fmtDataOuDataHora(exec.janelaDe)} a {fmtDataOuDataHora(exec.janelaAte)} · </>
              )}
              {exec.paginasLidas} página(s) · {exec.linhasNovas} nova(s) · {exec.linhasRepetidas} repetida(s)
            </div>
            {exec.status === "erro" && exec.erro && (
              <div className="rounded bg-destructive/10 p-2 text-xs text-destructive">{exec.erro}</div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border/60 pt-3 space-y-1">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Contas</div>
        {conexao.contas.length === 0 ? (
          <div className="text-[12px] text-muted-foreground">Nenhuma conta vinculada.</div>
        ) : (
          conexao.contas.map((ct) => (
            <div key={ct.id} className="flex items-center justify-between py-0.5 text-[13px]">
              <span className={cn(!ct.ativa && "text-muted-foreground line-through")}>
                Ag. {ct.agencia} · Cc. {ct.numero}
                {ct.apelido ? ` — ${ct.apelido}` : ""}
              </span>
              <span className="text-[12px] text-muted-foreground">{ct.unitNome ?? "sem unidade"}</span>
            </div>
          ))
        )}
      </div>

      {conexao.contas.length > 0 && (
        <div className="border-t border-border/60 pt-3 space-y-3">
          {conexao.contas.map((ct) => (
            <BlocoPuxarExtrato key={ct.id} conta={ct} agora={agora} />
          ))}
        </div>
      )}
    </Bloco>
  );
}

function TabelaExecucoes({ execucoes }: { execucoes: BancoExecucaoInfo[] }) {
  if (execucoes.length === 0) {
    return <div className="text-[12px] text-muted-foreground">Nenhuma execução registrada ainda.</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground">
            <th className="py-1 pr-3 font-medium">Início</th>
            <th className="py-1 pr-3 font-medium">Status</th>
            <th className="py-1 pr-3 font-medium">Janela</th>
            <th className="py-1 pr-3 font-medium text-right">Páginas</th>
            <th className="py-1 pr-3 font-medium text-right">Novas</th>
            <th className="py-1 pr-3 font-medium text-right">Repetidas</th>
            <th className="py-1 pr-3 font-medium">Duração</th>
            <th className="py-1 font-medium">Erro</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {execucoes.map((e) => (
            <tr key={e.id}>
              <td className="py-1.5 pr-3 whitespace-nowrap">{fmtDataHora(e.inicio)}</td>
              <td className="py-1.5 pr-3 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <Ponto nivel={nivelExecucao(e.status)} />
                  {rotuloStatus(e.status)}
                </span>
              </td>
              <td className="py-1.5 pr-3 whitespace-nowrap text-muted-foreground">
                {e.janelaDe && e.janelaAte
                  ? `${fmtDataOuDataHora(e.janelaDe)} → ${fmtDataOuDataHora(e.janelaAte)}`
                  : "—"}
              </td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{e.paginasLidas}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{e.linhasNovas}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{e.linhasRepetidas}</td>
              <td className="py-1.5 pr-3 whitespace-nowrap text-muted-foreground">{fmtDuracao(e.inicio, e.fim)}</td>
              <td className="py-1.5 text-destructive max-w-[280px] truncate" title={e.erro ?? undefined}>
                {e.erro ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Fila do worker: aviso a partir de 20 pedidos parados, trava em 24. */
const FILA_AVISO = 20;
const FILA_MAX = 24;

function MesCard({
  mes,
  estado,
  cooldownMin,
  filaCheia,
  ocupado,
  erro,
  onImportar,
  onVisualizar,
}: {
  mes: MesTira;
  estado: EstadoCard;
  /** Minutos até destravar o botão (janela pedida há menos de 10 min). */
  cooldownMin: number | null;
  filaCheia: boolean;
  ocupado: boolean;
  erro: string | null;
  onImportar: (mes: MesTira) => void;
  onVisualizar: (mes: MesTira) => void;
}) {
  const vazio = mes.linhas === null;
  const emAndamento = estado.tipo === "fila" || estado.tipo === "lendo";
  // Altura reservada: o card nunca encolhe nem cresce quando o estado muda,
  // senão a fileira inteira de meses pula.
  return (
    <div
      className={cn(
        "flex min-h-[120px] flex-col rounded-md border p-2 space-y-1.5",
        vazio && estado.tipo !== "lendo" && estado.tipo !== "erro"
          ? "border-dashed border-warning/60 bg-warning/5"
          : "border-border/60",
      )}
    >
      <div className="text-[11px] font-medium text-muted-foreground">
        {mes.rotulo}
        {mes.corrente && <span className="block text-[10px]">até hoje</span>}
      </div>

      {estado.tipo === "fila" && (
        <>
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-warning">
            <span className="inline-block size-2 animate-pulse rounded-full bg-warning" />
            Na fila <span className="tabular-nums text-muted-foreground">{estado.segundos}s</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-warning/25">
            <div className="h-full w-full animate-pulse rounded-full bg-warning/70" />
          </div>
          <div className="text-[11px] text-muted-foreground">na fila — o worker confere a cada minuto</div>
        </>
      )}
      {estado.tipo === "lendo" && (
        <>
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-destructive">
            <span className="inline-block size-2 rounded-full bg-destructive" />
            Lendo o extrato <span className="tabular-nums text-muted-foreground">{estado.segundos}s</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-destructive/20">
            <div className="m4-barra-correndo h-full w-1/3 rounded-full bg-destructive" />
          </div>
          <div className="text-[11px] text-muted-foreground">
            lendo {fmtDataBR(estado.de)} → {fmtDataBR(estado.ate)}
          </div>
        </>
      )}
      {(estado.tipo === "normal" || estado.tipo === "feito") && (
        <div className={cn("text-[13px] font-semibold tabular-nums", vazio && "text-warning")}>
          {vazio ? "vazio" : `${mes.linhas} linha${mes.linhas === 1 ? "" : "s"}`}
        </div>
      )}
      {estado.tipo === "feito" && estado.novas !== null && (
        <div className="text-[11px] text-positive tabular-nums">
          {estado.novas} novas · {estado.repetidas ?? 0} repetidas
        </div>
      )}
      {estado.tipo === "erro" && (
        <>
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-destructive">
            <span className="inline-block size-2 rounded-full bg-destructive" />
            Não deu <span className="tabular-nums text-muted-foreground">{estado.segundos}s</span>
          </div>
          {estado.mensagem && (
            <div className="rounded bg-destructive/10 p-2 text-xs text-destructive line-clamp-2" title={estado.mensagem}>
              {estado.mensagem}
            </div>
          )}
        </>
      )}

      {!emAndamento && (
        <div className="mt-auto flex flex-wrap items-center gap-1">
          {!vazio && estado.tipo !== "erro" && (
            <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => onVisualizar(mes)}>
              Visualizar
            </Button>
          )}
          <Button
            size="sm"
            variant={vazio && estado.tipo !== "erro" ? "outline" : "ghost"}
            className={cn("h-7 px-2 text-[11px]", !vazio && "text-muted-foreground")}
            disabled={ocupado || cooldownMin !== null || filaCheia}
            onClick={() => onImportar(mes)}
          >
            {ocupado ? (
              <Loader2 className="size-3 animate-spin" />
            ) : estado.tipo === "erro" ? (
              "Tentar de novo"
            ) : vazio ? (
              "Importar"
            ) : (
              "Importar novamente"
            )}
          </Button>
          {cooldownMin !== null && (
            <span className="text-[11px] text-muted-foreground tabular-nums">disponível em {cooldownMin} min</span>
          )}
        </div>
      )}
      {erro && <div className="text-[11px] text-destructive">{erro}</div>}
    </div>
  );
}

function PeriodoPersonalizado({
  ocupado,
  filaCheia,
  erro,
  onPuxar,
}: {
  ocupado: boolean;
  filaCheia: boolean;
  erro: string | null;
  onPuxar: (de: string, ate: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  return (
    <div className="border-t border-border/60 pt-3 space-y-2">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
      >
        {aberto ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        Período personalizado
      </button>
      {aberto && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={de}
              onChange={(e) => setDe(e.target.value)}
              className="w-[160px]"
              aria-label="De"
            />
            <span className="text-[12px] text-muted-foreground">até</span>
            <Input
              type="date"
              value={ate}
              onChange={(e) => setAte(e.target.value)}
              className="w-[160px]"
              aria-label="Até"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!de || !ate || ocupado || filaCheia}
              onClick={() => onPuxar(de, ate)}
            >
              {ocupado ? <Loader2 className="size-3.5 animate-spin" /> : "Importar período"}
            </Button>
          </div>
          {erro && <div className="text-[11px] text-destructive">{erro}</div>}
        </div>
      )}
    </div>
  );
}

function LinhaPedido({ pedido, agora }: { pedido: BancoPedidoInfo; agora: Date }) {
  return (
    <div className="py-1.5 space-y-0.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Ponto nivel={nivelPedido(pedido.status)} />
          {rotuloPedido(pedido.status)}
        </span>
        <span className="text-muted-foreground">
          {fmtDataBR(pedido.janelaDe)} → {fmtDataBR(pedido.janelaAte)}
        </span>
        <span className="text-[12px] text-muted-foreground">
          pedido {fmtRelativo(pedido.pedidoEm, agora)}
        </span>
        {pedido.status === "feito" && pedido.linhasNovas !== null && (
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {pedido.linhasNovas} nova(s) · {pedido.linhasRepetidas} repetida(s)
          </span>
        )}
      </div>
      {pedido.status === "pendente" && (
        <div className="text-[11px] text-muted-foreground">
          na fila — o worker confere a cada minuto
        </div>
      )}
      {pedidoEsquecido(pedido.status, pedido.pedidoEm, agora) && (
        <div className="text-[11px] text-warning">
          o worker ainda não pegou este pedido — se continuar assim, a leitura automática das 06:10
          provavelmente também não está acontecendo
        </div>
      )}
      {pedido.status === "erro" && pedido.erro && (
        <div className="rounded bg-destructive/10 p-2 text-xs text-destructive">{pedido.erro}</div>
      )}
    </div>
  );
}

function BlocoPuxarExtrato({ conta, agora }: { conta: BancoContaInfo; agora: Date }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const period = usePeriod();
  const mesesFn = useServerFn(getBancoMesesCarregados);
  const pedidosFn = useServerFn(getBancoPedidos);
  const puxarFn = useServerFn(puxarExtrato);

  const mesesQ = useQuery({
    queryKey: ["banco-meses", conta.id],
    queryFn: () => mesesFn({ data: { contaId: conta.id } }),
  });
  const pedidosQ = useQuery({
    queryKey: ["banco-pedidos", conta.id],
    queryFn: () => pedidosFn({ data: { contaId: conta.id } }),
    // Enquanto houver pedido em andamento (fim nulo) o card acompanha de 3 em
    // 3s — a leitura costuma durar 6-9s e precisa virar "Feito" na hora.
    refetchInterval: (q) => (q.state.data?.some((p) => !p.fim && p.status !== "erro") ? 3_000 : false),
  });
  const pedidos = useMemo(() => pedidosQ.data ?? [], [pedidosQ.data]);

  // Relógio de 1s: os segundos do card e a contagem do cooldown andam sem
  // esperar o próximo refetch. Só liga quando há andamento ou pedido recente.
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  const precisaTick = useMemo(
    () =>
      pedidos.some(
        (p) => (!p.fim && p.status !== "erro") || Date.now() - Date.parse(p.pedidoEm) < JANELA_BLOQUEIO_MS,
      ),
    [pedidos],
  );
  useEffect(() => {
    if (!precisaTick) return;
    const i = setInterval(() => setAgoraMs(Date.now()), 1000);
    return () => clearInterval(i);
  }, [precisaTick]);

  // Fila do worker (pedidos que ainda não começaram): aviso em 20, trava em 24.
  const pendentesNaFila = pedidos.filter((p) => !p.inicio && !p.fim && p.status !== "erro").length;
  const filaCheia = pendentesNaFila >= FILA_MAX;

  // Erro de banco_pedido_criar aparece como veio, junto do botão clicado
  // (alvo = chave do mês ou "personalizado").
  const [erroAlvo, setErroAlvo] = useState<{ alvo: string; msg: string } | null>(null);
  const puxar = useMutation({
    mutationFn: (v: { de: string; ate: string; alvo: string }) =>
      puxarFn({ data: { contaId: conta.id, de: v.de, ate: v.ate } }),
    onSuccess: (_r, v) => {
      setErroAlvo((prev) => (prev?.alvo === v.alvo ? null : prev));
      void qc.invalidateQueries({ queryKey: ["banco-pedidos", conta.id] });
    },
    onError: (e: Error, v) => setErroAlvo({ alvo: v.alvo, msg: e.message }),
  });

  // Quando um pedido termina com sucesso, a contagem daquele mês mudou:
  // recarrega também a tira de meses.
  const statusAnteriores = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const pedidos = pedidosQ.data;
    if (!pedidos) return;
    const anterior = statusAnteriores.current;
    statusAnteriores.current = new Map(pedidos.map((p) => [p.id, p.status]));
    if (!anterior) return;
    if (pedidos.some((p) => p.status === "feito" && anterior.get(p.id) !== "feito")) {
      void qc.invalidateQueries({ queryKey: ["banco-meses", conta.id] });
    }
  }, [pedidosQ.data, qc, conta.id]);

  const tira = useMemo(() => tiraMeses(agora, mesesQ.data ?? []), [agora, mesesQ.data]);

  // "Visualizar" leva para a conciliação já no mês do cartão, com marca de
  // origem para a tela mostrar o caminho de volta.
  const visualizar = (mes: MesTira) => {
    period.setYear(Number(mes.chave.slice(0, 4)));
    period.setMonth(Number(mes.chave.slice(5, 7)) - 1);
    void navigate({ to: "/contas/conciliacao", search: { de: "integracao-banco" } });
  };

  return (
    <Bloco
      titulo="Importar extrato"
      subtitulo={`Pedido manual de leitura — Ag. ${conta.agencia} · Cc. ${conta.numero}. Quem executa é o worker; aqui você acompanha o estado do pedido.`}
    >
      {mesesQ.isLoading && <div className="text-[12px] text-muted-foreground">Carregando…</div>}
      {mesesQ.error && <div className="text-[12px] text-destructive">{mesesQ.error.message}</div>}
      {pendentesNaFila >= FILA_AVISO && (
        <div className="rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-[12px] text-warning">
          A fila está quase cheia ({pendentesNaFila} de {FILA_MAX}) — espere drenar antes de pedir mais.
        </div>
      )}
      {mesesQ.data && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {tira.map((m) => {
            const { estado, cooldownMs } = estadoDoMes(m, pedidos, agoraMs);
            return (
              <MesCard
                key={m.chave}
                mes={m}
                estado={estado}
                cooldownMin={cooldownMs > 0 ? Math.ceil(cooldownMs / 60_000) : null}
                filaCheia={filaCheia}
                ocupado={puxar.isPending}
                erro={erroAlvo?.alvo === m.chave ? erroAlvo.msg : null}
                onImportar={(mes) => puxar.mutate({ de: mes.de, ate: mes.ate, alvo: mes.chave })}
                onVisualizar={visualizar}
              />
            );
          })}
        </div>
      )}

      <PeriodoPersonalizado
        ocupado={puxar.isPending}
        filaCheia={filaCheia}
        erro={erroAlvo?.alvo === "personalizado" ? erroAlvo.msg : null}
        onPuxar={(de, ate) => puxar.mutate({ de, ate, alvo: "personalizado" })}
      />

      <div className="border-t border-border/60 pt-3 space-y-1">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
          Fila e histórico — últimos 30 dias
        </div>
        {pedidosQ.isLoading && <div className="text-[12px] text-muted-foreground">Carregando…</div>}
        {pedidosQ.data && pedidosQ.data.length === 0 && (
          <div className="text-[12px] text-muted-foreground">Nenhum pedido nos últimos 30 dias.</div>
        )}
        <div className="divide-y divide-border/40">
          {pedidosQ.data?.map((p) => <LinhaPedido key={p.id} pedido={p} agora={agora} />)}
        </div>
      </div>
    </Bloco>
  );
}

function IntegracaoBancoPage() {
  const { unit } = usePeriod();
  const saudeFn = useServerFn(getBancoSaude);
  const { data, isLoading } = useQuery({
    queryKey: ["banco-saude"],
    queryFn: () => saudeFn(),
    refetchInterval: 60_000,
  });
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Cartões de saúde seguem o seletor: uma conexão aparece quando alguma conta
  // ativa dela pertence à unidade escolhida. Consolidado mostra todas.
  const conexoesFiltradas = useMemo(() => {
    if (!data) return [];
    if (unit === "ALL") return data.conexoes;
    return data.conexoes.filter((c) => c.contas.some((ct) => ct.ativa && ct.unitId === unit));
  }, [data, unit]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      <header className="flex items-center gap-2">
        <Landmark className="size-5 text-primary" />
        <div>
          <h1 className="text-lg font-semibold">Integração bancária</h1>
          <p className="text-[12px] text-muted-foreground">
            Saúde da leitura diária do extrato. Só metadado de execução — lançamentos do extrato não aparecem aqui.
          </p>
        </div>
      </header>

      {isLoading && <div className="text-[13px] text-muted-foreground">Carregando…</div>}

      {data && data.conexoes.length === 0 && (
        <div className="text-[13px] text-muted-foreground">Nenhuma conexão bancária ativa.</div>
      )}

      {data && unit !== "ALL" && conexoesFiltradas.length === 0 && (
        <div className="text-[13px] text-muted-foreground">
          Nenhuma conexão bancária para esta unidade.
          <br />
          Escolha "Consolidado" no seletor para ver todas.
        </div>
      )}

      {conexoesFiltradas.map((c) => <CardConexao key={c.id} conexao={c} agora={agora} />)}

      {data && data.execucoes.length > 0 && (
        <Bloco titulo="Últimas 20 execuções" subtitulo="Todas as conexões ativas, da mais recente para a mais antiga.">
          <TabelaExecucoes execucoes={data.execucoes} />
        </Bloco>
      )}
    </div>
  );
}
