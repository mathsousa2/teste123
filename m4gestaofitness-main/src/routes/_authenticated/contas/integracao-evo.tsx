import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Plug, Loader2, AlertTriangle, Database, Menu, RefreshCw, Search, Settings2,
  ShieldCheck, Upload,
} from "lucide-react";
import {
  getEvoStatus,
  saveEvoCredential,
  evoTestConnection,
  evoImportPreview,
  evoDumpDeposits,
  evoDumpSales,
  evoDumpCheckins,
  evoDumpVendas,
  evoDumpPlanos,
  evoDescobrirFilial,
  filialSugerida,
  type EvoDescobertaFilial,
  type EvoTestResponse,
  type EvoPreviewResponse,
  type EvoDumpDepositsResponse,
  type EvoDumpSalesResponse,
  type EvoDumpCheckinsResponse,
  type EvoDumpVendasResponse,
  type EvoDumpPlanosResponse,
  evoDumpStatus,
  evoSondarCatalogo,
  evoAmostraCaminho,
  type EvoSondaItem,
  type EvoAmostraResponse,
} from "@/lib/integrations/evo.functions";
import { EVO_GRUPOS, EVO_NAO_SONDAVEIS, EVO_GROUP_BRANCHES, EVO_CATALOGO } from "@/lib/integrations/evoCatalogo";



import { usePeriod } from "@/components/app/PeriodContext";
import { MONTHS_FULL } from "@/lib/finance/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NativeSelect } from "@/components/app/NativeSelect";
import { LancarEvoDialog } from "@/components/finance/LancarEvoDialog";
import { chaveDaPrevia } from "@/lib/finance/conferenciaEvo";


export const Route = createFileRoute("/_authenticated/contas/integracao-evo")({
  head: () => ({ meta: [{ title: "Integração EVO — M4 Contas" }] }),
  beforeLoad: ({ context }) => {
    // O beforeLoad do layout já devolveu { user, profile } — ler do contexto,
    // sem rede.
    if (context.profile.role !== "admin") throw redirect({ to: "/contas/dashboard" });
  },
  component: IntegracaoEvoPage,
});

type FormState = { dns: string; secretKey: string; branch?: string };

const fmtBRL = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);

const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(v || 0);

function linhaFiliais(filiais?: { id: number | null; n: number }[]) {
  if (!filiais || filiais.length === 0) return null;
  return (
    <div className="text-muted-foreground">
      Filiais encontradas:{" "}
      {filiais.map((f) => `${f.id ?? "sem filial"} (${fmtN(f.n)})`).join(" · ")}
    </div>
  );
}

/** Rótulo curto em PT-BR dizendo o que cada endpoint do EVO entrega. */
const ROTULO_ENDPOINT: Record<string, string> = {
  "/api/v1/configuration": "Dados da unidade",
  "/api/v1/members": "Alunos",
  "/api/v1/receivables": "Recebíveis (é o que já importamos)",
  "/api/v1/sales": "Vendas",
  "/api/v1/prospects": "Leads",
  "/api/v1/entries": "Lançamentos financeiros",
  "/api/v1/employees": "Funcionários",
  "/api/v1/activities": "Aulas",
  "/api/v1/invoices": "Notas fiscais",
  "/api/v1/bank-accounts": "Contas bancárias",
  "/api/v1/payables": "Contas a pagar (despesas)",
  "/api/v1/membership": "Planos",
  "/api/v2/accessControl/turnstiles": "Catracas",
};
function rotuloCaminho(path: string): string | null {
  const base = path.split("?")[0];
  return ROTULO_ENDPOINT[base] ?? null;
}

/** Texto de veredicto da sonda: nenhum afirma causa que não foi medida. */
function veredictoSonda(it: EvoSondaItem): { texto: string; cor: string } {
  if (it.status >= 200 && it.status < 300) {
    return { texto: "responde", cor: "text-positive" };
  }
  if (it.status === 403) {
    return {
      texto: "sem permissão nesta chave — marcar a entidade nas permissões do token (Configuração → Integrações → aba Tokens → editar)",
      cor: "text-destructive",
    };
  }
  if (it.status === 404) {
    return {
      texto: "o caminho existe na documentação; a chamada provavelmente precisa de um identificador",
      cor: "text-muted-foreground",
    };
  }
  if (it.status === 400) {
    return { texto: "responde, mas quer parâmetro", cor: "text-muted-foreground" };
  }
  if (it.status >= 500) {
    return {
      texto: "erro do lado do EVO, ou valor inválido em algum parâmetro nosso",
      cor: "text-destructive",
    };
  }
  return { texto: String(it.status) || "ERR", cor: "text-muted-foreground" };
}

/** Só mede: mostra quem descartou o quê na importação de recebíveis. */
function DiagnosticoImportacao({ r }: { r: EvoDumpDepositsResponse }) {
  if (r.daApi == null) return null;
  const semCadastro = r.branchIdCadastrado == null;
  return (
    <div className="space-y-1 border-t pt-2">
      <div>
        {fmtN(r.daApi)} vieram da API · {fmtN(r.count)} gravados (recebidos, em aberto e cancelados — quem separa é a prévia) ·{" "}
        {fmtN(r.descStatus ?? 0)} ainda não recebidos · {fmtN(r.descCancelado ?? 0)} cancelados · descartados:{" "}
        {fmtN(r.descFilial ?? 0)} de outra filial
      </div>
      {linhaFiliais(r.filiais)}
      <div className={semCadastro ? "text-warning" : "text-muted-foreground"}>
        Filial usada no filtro: {r.branchIdUsado ?? "nenhuma (sem filtro de filial)"}
        {semCadastro
          ? " — palpite do código; evo_branch_id não está cadastrado para esta unidade, o filtro está rodando num palpite."
          : " — vinda do cadastro da unidade."}
      </div>
    </div>
  );
}



/**
 * O que a tela diz em «Consolidado».
 *
 * ⭐ Não é preguiça de somar: a integração do EVO é POR CHAVE. Cada unidade tem
 * a sua Secret Key, o seu DNS e o seu id de filial, e toda ação daqui — testar,
 * mapear, importar — roda contra uma credencial específica. Não existe «testar
 * a conexão do consolidado», e um total das três traria um número que o botão
 * logo abaixo dele não poderia lançar.
 *
 * ⚠️ Os botões escrevem no MESMO `setUnit` do cabeçalho, e não num estado desta
 * tela. Uma segunda fonte para a unidade é o que esta correção veio desfazer;
 * um segundo BOTÃO para a mesma fonte é só um atalho.
 */
function EscolhaUnidade({
  rows,
  onEscolher,
}: {
  rows: { unit_id: string; unit_name: string; has_key: boolean }[];
  onEscolher: (u: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="text-sm font-medium">Escolha uma unidade</div>
      <p className="text-xs text-muted-foreground">
        A integração do EVO é por chave, e cada unidade tem a sua — por isso não há
        consolidado aqui. A escolha vale para o app inteiro.
      </p>
      <div className="flex flex-wrap gap-2">
        {rows.map((u) => (
          <Button key={u.unit_id} variant="outline" size="sm" onClick={() => onEscolher(u.unit_id)}>
            {u.unit_name}
            {!u.has_key && <span className="ml-1.5 text-warning">sem chave</span>}
          </Button>
        ))}
      </div>
    </div>
  );
}

function IntegracaoEvoPage() {
  const qc = useQueryClient();
  const statusFn = useServerFn(getEvoStatus);
  const saveFn = useServerFn(saveEvoCredential);
  const testFn = useServerFn(evoTestConnection);
  const previewFn = useServerFn(evoImportPreview);
  const dumpFn = useServerFn(evoDumpDeposits);
  const salesFn = useServerFn(evoDumpSales);
  const checkinsFn = useServerFn(evoDumpCheckins);
  const vendasV2Fn = useServerFn(evoDumpVendas);
  const planosFn = useServerFn(evoDumpPlanos);
  const descobrirFn = useServerFn(evoDescobrirFilial);

  // 🔴 A unidade vem do CONTEXTO do app, não de um seletor desta tela.
  // O `AppShell` já mostra as unidades e o «Consolidado», e a escolha vive em
  // `localStorage` (`m4:selected_unit`), atravessando as telas. Um seletor
  // local seria uma segunda fonte para o mesmo dado — o §2 do CLAUDE.md — e na
  // prática significava escolher Taipas no topo e a tela abrir em Rio das
  // Pedras.
  const { year, month, setYear, setMonth, unit, setUnit } = usePeriod();
  const dumpStatusFn = useServerFn(evoDumpStatus);
  const anos = [year - 2, year - 1, year, year + 1].filter((v, i, a) => a.indexOf(v) === i);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["evoStatus"],
    queryFn: () => statusFn(),
  });

  const { data: baixados = [] } = useQuery({
    queryKey: ["evoDumpStatus", year, month],
    queryFn: () => dumpStatusFn({ data: { year, month } }),
  });

  const [forms, setForms] = useState<Record<string, FormState>>({});
  const [testResults, setTestResults] = useState<Record<string, EvoTestResponse>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  /**
   * 🔴 Os resultados que CARREGAM MÊS ficam guardados por `chaveDaPrevia(unidade, ano, mês)`, não
   * por unidade. Até 16/09 `previewResults` era por unidade e trocar o período não o limpava: o
   * diálogo de julho abriu com a prévia de setembro sob o título de julho, e o «Substituir» teria
   * gravado setembro dentro de julho (registro 2026-09-16_0246). Prévia de outro mês simplesmente
   * não aparece — o bloco «Prévia — AAAA/MM» some e o botão do diálogo não existe até o de cima
   * correr de novo. Mesma forma, mesma chave: `dumpResults` (entra no diálogo como `diag` e no
   * «Continuar de onde parou»), `salesResults`, `checkinResults` e `vendasV2Results` (o
   * «Continuar» de cada um manda o `nextSkip` de UM mês para a importação do mês da tela).
   * Sem mês — `testResults`, `planosResults`, `descobertas`, `sondas`, `amostras` — ficam por unidade.
   */
  const [previewResults, setPreviewResults] = useState<Record<string, EvoPreviewResponse>>({});
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [dumpResults, setDumpResults] = useState<Record<string, EvoDumpDepositsResponse>>({});
  const [dumpingId, setDumpingId] = useState<string | null>(null);
  const [salesResults, setSalesResults] = useState<Record<string, EvoDumpSalesResponse>>({});
  const [salesId, setSalesId] = useState<string | null>(null);
  const [checkinResults, setCheckinResults] = useState<Record<string, EvoDumpCheckinsResponse>>({});
  const [checkinId, setCheckinId] = useState<string | null>(null);
  const [vendasV2Results, setVendasV2Results] = useState<Record<string, EvoDumpVendasResponse>>({});
  const [vendasV2Id, setVendasV2Id] = useState<string | null>(null);
  const [planosResults, setPlanosResults] = useState<Record<string, EvoDumpPlanosResponse>>({});
  const [planosId, setPlanosId] = useState<string | null>(null);
  const [testandoCompletoId, setTestandoCompletoId] = useState<string | null>(null);
  const [chaveAberta, setChaveAberta] = useState<Record<string, boolean>>({});
  const [config, setConfig] = useState(false);
  const [menu, setMenu] = useState(false);
  const [descobertas, setDescobertas] = useState<Record<string, EvoDescobertaFilial>>({});
  const [descobrindoId, setDescobrindoId] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<{ tipo: "recebiveis" | "vendas" | "checkins" | "vendasv2" | "planos"; unitId: string } | null>(null);
  const sondaFn = useServerFn(evoSondarCatalogo);
  const amostraFn = useServerFn(evoAmostraCaminho);
  /** Amostras já lidas, por unidade+caminho. Nada é gravado — só memória da tela. */
  const [amostras, setAmostras] = useState<Record<string, EvoAmostraResponse>>({});
  const [amostraCarregando, setAmostraCarregando] = useState<string | null>(null);
  const [sondandoId, setSondandoId] = useState<string | null>(null);
  const [sondas, setSondas] = useState<
    Record<
      string,
      {
        items: EvoSondaItem[];
        total: number;
        nextIndex: number | null;
        medidoEm: string;
        filiais: { id: number | null; nome: string; grupo: string | null }[] | null;
        filiaisNaoLidos: number | null;
        filiaisRecebidos: number | null;
        filiaisBruto: string | null;
      }
    >
  >({});

  async function verAmostra(unitId: string, path: string) {
    const chave = `${unitId}|${path}`;
    if (amostraCarregando) return;
    setAmostraCarregando(chave);
    try {
      const r = await amostraFn({ data: { unitId, path } });
      setAmostras((prev) => ({ ...prev, [chave]: r }));
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao ler a amostra");
    } finally {
      setAmostraCarregando(null);
    }
  }

  /**
   * Guard global: o limite de 40 req/min do EVO é por credencial e as três
   * unidades usam o mesmo DNS. Enquanto QUALQUER operação roda, todos os
   * botões de todas as unidades ficam bloqueados.
   */
  const [ocupado, setOcupado] = useState<{ unitId: string; acao: string } | null>(null);
  const [decorrido, setDecorrido] = useState(0);
  const t0Ref = useRef(0);
  useEffect(() => {
    if (!ocupado) { setDecorrido(0); return; }
    t0Ref.current = Date.now();
    const id = setInterval(() => setDecorrido(Math.floor((Date.now() - t0Ref.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [ocupado]);
  const nomeUnidade = (id: string) => rows.find((r) => r.unit_id === id)?.unit_name ?? id;
  /** ~35 req/min => uma página a cada ~1,7s; take de 200 por página. */
  const paginasEstimadas = Math.max(1, Math.round(decorrido / 1.7));

  const monthLabel = MONTHS_FULL[month].toLowerCase();




  const saveMut = useMutation({
    mutationFn: (d: { unitId: string; dns: string; secretKey?: string; evoBranchId?: number | null }) =>
      saveFn({ data: d }),
    onSuccess: (_r, vars) => {
      toast.success("Credencial salva");
      setForms((f) => ({ ...f, [vars.unitId]: { ...(f[vars.unitId] ?? { dns: "", secretKey: "" }), secretKey: "" } }));
      qc.invalidateQueries({ queryKey: ["evoStatus"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao salvar"),
  });

  const runTest = async (unitId: string, full = false) => {
    if (full) setTestandoCompletoId(unitId);
    else setTestingId(unitId);
    setOcupado({ unitId, acao: full ? "diagnóstico completo" : "teste de conexão" });
    try {
      const r = await testFn({ data: { unitId, full } });
      setTestResults((t) => ({ ...t, [unitId]: r }));
    } catch (e: any) {
      setTestResults((t) => ({
        ...t,
        [unitId]: { results: [], firstErrorBody: e?.message ?? String(e), receivablesProbes: [] },
      }));
    } finally {
      setTestandoCompletoId(null);
      setTestingId(null);
      setOcupado(null);
    }
  };

  const runPreview = async (unitId: string) => {
    setPreviewingId(unitId);
    setOcupado({ unitId, acao: "prévia de faturamento" });
    try {
      const r = await previewFn({ data: { unitId, year, month, somenteDump: true } });
      // A resposta diz de que mês é — a chave sai dela, não do período da tela de agora.
      setPreviewResults((p) => ({ ...p, [chaveDaPrevia(r.unitId, r.year, r.month)]: r }));
    } catch (e: any) {
      toast.error(e?.message ?? "Falha na prévia");
    } finally {
      setPreviewingId(null);
      setOcupado(null);
      qc.invalidateQueries({ queryKey: ["evoDumpStatus"] });
    }
  };

  const runDump = async (unitId: string, startSkip = 0) => {
    setDumpingId(unitId);
    setOcupado({ unitId, acao: "importação de recebíveis" });
    try {
      const r = await dumpFn({ data: { unitId, year, month, startSkip } });
      // `year`/`month` são os que foram pedidos — a resposta não os carrega.
      setDumpResults((p) => ({ ...p, [chaveDaPrevia(unitId, year, month)]: r }));
      qc.invalidateQueries({ queryKey: ["evoDumpStatus"] });
      if (r.ok && !r.partial) toast.success(`${r.count} recebíveis salvos (${r.deposits} Deposit)`);
      else if (r.partial) toast.warning(`Parcial: ${r.count} salvos — dá para continuar de onde parou`);
      else toast.error(r.error ?? "Falha no dump");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha no dump");
    } finally {
      setDumpingId(null);
      setOcupado(null);
    }
  };

  const runSales = async (unitId: string, startSkip = 0) => {
    setSalesId(unitId);
    setOcupado({ unitId, acao: "importação de vendas" });
    try {
      const r = await salesFn({ data: { unitId, year, month, startSkip } });
      setSalesResults((p) => ({ ...p, [chaveDaPrevia(unitId, year, month)]: r }));
      qc.invalidateQueries({ queryKey: ["evoDumpStatus"] });
      if (r.ok && !r.partial) toast.success(`Vendas: ${r.count} recebíveis salvos`);
      else if (r.partial) toast.warning(`Parcial: ${r.count} salvos — dá para continuar de onde parou`);
      else toast.error(r.error ?? "Falha nas vendas");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha nas vendas");
    } finally {
      setSalesId(null);
      setOcupado(null);
    }
  };

  const runCheckins = async (unitId: string, startSkip = 0) => {
    setCheckinId(unitId);
    setOcupado({ unitId, acao: "importação de check-ins" });
    try {
      const r = await checkinsFn({ data: { unitId, year, month, startSkip } });
      setCheckinResults((p) => ({ ...p, [chaveDaPrevia(unitId, year, month)]: r }));
      if (r.ok && !r.partial) toast.success(`Check-ins: ${r.count} linhas salvas`);
      else if (r.partial) toast.warning(`Parcial: ${r.count} salvos — dá para continuar de onde parou`);
      else toast.error(r.error ?? "Falha nos check-ins");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha nos check-ins");
    } finally {
      setCheckinId(null);
      setOcupado(null);
    }
  };

  const runVendas = async (unitId: string, startSkip = 0) => {
    setVendasV2Id(unitId);
    setOcupado({ unitId, acao: "importação de vendas" });
    try {
      const r = await vendasV2Fn({ data: { unitId, year, month, startSkip } });
      setVendasV2Results((p) => ({ ...p, [chaveDaPrevia(unitId, year, month)]: r }));
      if (r.ok && !r.partial) toast.success(`Vendas: ${r.count} vendas e ${r.itens} itens salvos`);
      else if (r.partial) toast.warning(`Parcial: ${r.count} vendas salvas — dá para continuar de onde parou`);
      else toast.error(r.error ?? "Falha nas vendas");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha nas vendas");
    } finally {
      setVendasV2Id(null);
      setOcupado(null);
    }
  };

  /** Catálogo de planos: não tem mês e não apaga nada — só acrescenta versão. */
  const runPlanos = async (unitId: string, startSkip = 0) => {
    setPlanosId(unitId);
    setOcupado({ unitId, acao: "importação da tabela de planos" });
    try {
      const r = await planosFn({ data: { unitId, startSkip } });
      setPlanosResults((p) => ({ ...p, [unitId]: r }));
      if (r.ok && !r.partial) toast.success(`Planos: ${r.count} lidos · ${r.versoesNovas} versões novas`);
      else if (r.partial) toast.warning(`Parcial: ${r.count} salvos — dá para continuar de onde parou`);
      else toast.error(r.error ?? "Falha na tabela de planos");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha na tabela de planos");
    } finally {
      setPlanosId(null);
      setOcupado(null);
    }
  };

  /** Sondagem de UMA página nos últimos 30 dias. Só lê — não grava dump. */
  const runDescobrir = async (unitId: string) => {
    setDescobrindoId(unitId);
    setOcupado({ unitId, acao: "sondagem de filial" });
    try {
      const r = await descobrirFn({ data: { unitId } });
      setDescobertas((d) => ({ ...d, [unitId]: r }));
    } catch (e: any) {
      setDescobertas((d) => ({
        ...d,
        [unitId]: { ok: false, unitId, inicio: "", fim: "", total: 0, filiais: [], error: e?.message ?? String(e) },
      }));
    } finally {
      setDescobrindoId(null);
      setOcupado(null);
    }
  };

  /**
   * Sonda do catálogo completo: 33 caminhos, todos GET, espaçados em ~1,7s
   * (máx. 35 req/min). Roda em lotes para dar progresso e nunca voltar vazia
   * por tempo — quando o servidor devolve parcial, dá para continuar.
   */
  const runSonda = async (unitId: string, startIndex = 0) => {
    setSondandoId(unitId);
    setOcupado({ unitId, acao: "sonda do catálogo" });
    let indice = startIndex;
    const base = startIndex > 0 ? (sondas[unitId]?.items ?? []) : [];
    let acumulado: EvoSondaItem[] = [...base];
    try {
      for (;;) {
        const r = await sondaFn({ data: { unitId, startIndex: indice } });
        acumulado = [...acumulado, ...r.items];
        setSondas((s) => ({
          ...s,
          [unitId]: {
            items: acumulado,
            total: r.total,
            nextIndex: r.nextIndex,
            medidoEm: r.medidoEm,
            filiais: r.filiais ?? s[unitId]?.filiais ?? null,
            filiaisNaoLidos: r.filiaisNaoLidos ?? s[unitId]?.filiaisNaoLidos ?? null,
            filiaisRecebidos: r.filiaisRecebidos ?? s[unitId]?.filiaisRecebidos ?? null,
            filiaisBruto: r.filiaisBruto ?? s[unitId]?.filiaisBruto ?? null,
          },
        }));
        if (r.nextIndex === null) break;
        if (r.items.length === 0) break;
        indice = r.nextIndex;
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Falha na sonda");
      setSondas((s) => ({
        ...s,
        [unitId]: {
          items: acumulado,
          total: s[unitId]?.total ?? EVO_CATALOGO.length,
          nextIndex: indice,
          medidoEm: new Date().toISOString(),
          filiais: s[unitId]?.filiais ?? null,
          filiaisNaoLidos: s[unitId]?.filiaisNaoLidos ?? null,
          filiaisRecebidos: s[unitId]?.filiaisRecebidos ?? null,
          filiaisBruto: s[unitId]?.filiaisBruto ?? null,
        },
      }));
    } finally {
      setSondandoId(null);
      setOcupado(null);
    }
  };







  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <div className="flex items-center gap-3">
        <Plug className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold">Integração EVO</h1>
          <p className="text-sm text-muted-foreground">
            As chaves ficam guardadas com segurança no servidor e não são exibidas de volta.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1">Período</div>
        <div className="flex items-center gap-2">
          <NativeSelect
            size="sm"
            wrapperClassName="w-[140px]"
            value={String(month)}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Mês"
          >
            {MONTHS_FULL.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </NativeSelect>
          <NativeSelect
            size="sm"
            wrapperClassName="w-[96px]"
            className="font-mono"
            value={String(year)}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Ano"
          >
            {anos.map((y) => <option key={y} value={y}>{y}</option>)}
          </NativeSelect>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          As ações de cada unidade usam o período escolhido acima.
        </p>
      </div>

      {ocupado && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />
          <div>
            <div className="font-medium">
              Aguarde — {ocupado.acao} de {nomeUnidade(ocupado.unitId)}.
            </div>
            <div className="text-xs text-muted-foreground">
              {decorrido}s · ~{paginasEstimadas} página{paginasEstimadas === 1 ? "" : "s"} lida
              {paginasEstimadas === 1 ? "" : "s"} · ritmo limitado a 35 req/min (o EVO permite 40).
              As unidades compartilham o mesmo limite da API do EVO, então todos os botões ficam
              bloqueados até terminar.
            </div>
          </div>
        </div>
      )}

      {isLoading && <div className="text-sm text-muted-foreground">Carregando…</div>}

      {(() => {
        // ⭐ UMA unidade por vez. A tela anterior empilhava as três num
        // assistente de quatro passos, o que serve a quem CONFIGURA, uma vez
        // na vida. Quem vive aqui é o diretor financeiro, que trabalha numa
        // unidade de cada vez e já configurou tudo há meses.
        // Consolidado não tem chave, nem DNS, nem filial: toda ação desta tela
        // roda contra UMA credencial. Somar os quatro cartões das três daria um
        // número que o botão embaixo dele não pode lançar.
        if (unit === "ALL") return <EscolhaUnidade rows={rows} onEscolher={setUnit} />;
        const r = rows.find((x) => x.unit_id === unit);
        if (!r) {
          return (
            <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
              A unidade escolhida no topo não está na lista da integração.
            </div>
          );
        }

        const form = forms[r.unit_id] ?? { dns: r.dns ?? "gavioes", secretKey: "" };
        const result = testResults[r.unit_id];
        // Tudo o que carrega mês é lido pela chave do período ATUAL: o que foi medido para
        // outro mês não aparece, em vez de aparecer sob o título errado.
        const chaveDoMes = chaveDaPrevia(r.unit_id, year, month);
        const preview = previewResults[chaveDoMes];
        const dump = dumpResults[chaveDoMes];
        const sales = salesResults[chaveDoMes];
        const checkins = checkinResults[chaveDoMes];
        const vendasV2 = vendasV2Results[chaveDoMes];

        const jaBaixado = baixados.find((b) => b.unitId === r.unit_id);
        const conj = jaBaixado?.conjuntos;
        const semChave = !r.has_key;
        const travado = semChave || !!ocupado;
        const motivoBloqueio = semChave
          ? "cadastre a Secret Key primeiro"
          : ocupado
            ? `Aguarde — ${ocupado.acao} de ${nomeUnidade(ocupado.unitId)}. As unidades compartilham o mesmo limite da API do EVO.`
            : undefined;
        // O que a tela salva é EXATAMENTE o que está no campo. O palpite de
        // filial (DEFAULT_BRANCH_MAP) existe só no servidor, em tempo de
        // execução, e nunca vira dado gravado por aqui.
        const branchId = r.evo_branch_id;
        const branchCampo =
          forms[r.unit_id]?.branch ?? (r.evo_branch_id != null ? String(r.evo_branch_id) : "");
        const branchInvalido = branchCampo.trim() !== "" && !/^\d+$/.test(branchCampo.trim());
        // Campo vazio -> null -> a RPC mantém o que está gravado (não apaga).
        const branchParaSalvar = branchCampo.trim() === "" ? null : parseInt(branchCampo.trim(), 10);
        const branchMudou = branchCampo.trim() !== (r.evo_branch_id != null ? String(r.evo_branch_id) : "");
        const desc = descobertas[r.unit_id];
        const p3Feito = !!(jaBaixado && jaBaixado.deposits > 0);

        /**
         * Os quatro conjuntos, com o nome que descreve o que eles SÃO.
         *
         * ⚠️ Os nomes antigos vinham da tabela e mentiam. `evo_deposit_dump`
         * não guarda só «Deposit» — guarda TODO recebível do mês de
         * competência (desde 15/09; antes, por data de recebimento), cartão
         * inclusive, recebido ou não. E desde 09/09/2026 sabemos que
         * «Deposit» é PIX, o que tornava «Depósitos» duplamente confuso.
         */
        const CONJUNTOS = conj
          ? ([
              {
                rotulo: "Recebíveis do mês",
                nota: "por competência (desde 15/09) · é o que alimenta o DRE",
                tabela: "evo_deposit_dump",
                c: conj.depositos,
              },
              {
                rotulo: "Vendas registradas",
                nota: "por data de venda · competência, não caixa",
                tabela: "evo_sales_dump",
                c: conj.recebiveis,
              },
              {
                rotulo: "Vendas com itens",
                nota: "traz vendedor, desconto e plano",
                tabela: "evo_venda_dump",
                c: conj.vendas,
              },
              {
                rotulo: "Check-ins de agregador",
                nota: "Wellhub e TotalPass",
                tabela: "evo_checkin_dump",
                c: conj.checkins,
              },
            ] as const)
          : [];

        /**
         * A faixa de estado. Só aparece quando há o que dizer.
         *
         * 🔴 Ela existe porque recolher o caminho de recuperação dentro de um
         * menu o torna invisível justamente para quem já está perdido. Em
         * 08/09/2026 a tela dizia «credenciais não configuradas», que era
         * verdade, e foi lida como «a integração não está respondendo».
         */
        const faixa = semChave
          ? {
              titulo: "A chave desta unidade não está configurada.",
              corpo: "Nada do mês pode ser trazido enquanto isso. Os números abaixo, se houver, são da última importação.",
              acao: "Configurar a chave",
            }
          : branchId == null
            ? {
                titulo: "A filial desta unidade não está cadastrada.",
                corpo: "A importação está filtrando por um palpite do código. Descubra e salve o número certo antes de lançar no DRE.",
                acao: "Cadastrar a filial",
              }
            : null;

        return (
          <div className="space-y-3">
            {/* ── barra: unidade, período, engrenagem e menu ───────────── */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm">{r.unit_name}</span>
              <span className="text-[11px] text-muted-foreground">
                {monthLabel}/{year}
              </span>
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => { setConfig((v) => !v); setMenu(false); }}
                  title="Configurações desta unidade"
                  aria-label="Configurações desta unidade"
                  className={`rounded-md border p-1.5 ${config ? "border-foreground/40" : "border-border"}`}
                >
                  <Settings2 className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => { setMenu((v) => !v); setConfig(false); }}
                  title="Ações da integração"
                  aria-label="Ações da integração"
                  className={`rounded-md border p-1.5 ${menu ? "border-foreground/40" : "border-border"}`}
                >
                  <Menu className="size-4" />
                </button>
              </div>
            </div>

            {/* ── faixa de estado ──────────────────────────────────────── */}
            {faixa && (
              <div className="flex items-start gap-3 rounded-xl border border-warning/50 bg-warning/5 p-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                <div className="min-w-0 space-y-1 text-sm">
                  <div className="font-medium text-warning">{faixa.titulo}</div>
                  <p className="text-xs text-muted-foreground">{faixa.corpo}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-1"
                    onClick={() => { setConfig(true); setMenu(false); }}
                  >
                    {faixa.acao}
                  </Button>
                </div>
              </div>
            )}

            {/* ── engrenagem: configuração desta unidade ───────────────── */}
            {config && (
              <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  configuração de {r.unit_name}
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-3 text-xs">
                  <span className="text-muted-foreground">unit_id</span>
                  <code className="font-mono">{r.unit_id}</code>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground">Secret Key</span>
                  {r.has_key ? (
                    // Ícone sozinho: chave guardada é o estado ROTINEIRO, e o
                    // rótulo à esquerda já diz do que se trata. Medido:
                    // `--positive` sobre `--card` dá 8,24:1, acima dos 4,5:1 que
                    // a skill exige de ícone com sentido próprio. A AUSÊNCIA
                    // continua por extenso — ela precisa dizer o que falta.
                    <span
                      className="flex items-center gap-1.5"
                      title="Chave guardada no Vault do servidor"
                      aria-label="Chave guardada no Vault do servidor"
                    >
                      <ShieldCheck className="size-4 text-positive" />
                    </span>
                  ) : (
                    <span className="text-warning">não configurada</span>
                  )}
                </div>
              {!r.has_key || chaveAberta[r.unit_id] ? (
                <div className="space-y-3">
                  {!r.has_key && (
                    <p className="text-xs text-warning">
                      Sem Secret Key salva — sem isto, nada abaixo funciona.
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>DNS</Label>
                      <Input
                        value={form.dns}
                        onChange={(e) => setForms((f) => ({ ...f, [r.unit_id]: { ...form, dns: e.target.value } }))}
                        placeholder="gavioes"
                      />
                    </div>
                    <div>
                      <Label>Secret Key</Label>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        value={form.secretKey}
                        onChange={(e) => setForms((f) => ({ ...f, [r.unit_id]: { ...form, secretKey: e.target.value } }))}
                        placeholder={r.has_key ? "•••• já salvo — deixe em branco para manter" : "Cole a Secret Key"}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() =>
                        saveMut.mutate({
                          unitId: r.unit_id,
                          dns: form.dns.trim(),
                          secretKey: form.secretKey.trim() || undefined,
                          evoBranchId: branchParaSalvar,
                        })
                      }
                      disabled={saveMut.isPending || branchInvalido || !form.dns.trim() || (!r.has_key && !form.secretKey.trim())}
                    >
                      {saveMut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
                    </Button>
                    {r.has_key && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setChaveAberta((a) => ({ ...a, [r.unit_id]: false }))}
                      >
                        Fechar
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    DNS <code>{form.dns}</code> · Secret Key guardada no servidor. Sem isto, nada
                    abaixo funciona.
                    {branchId == null && (
                      <span className="text-warning">
                        {" "}· filial não cadastrada — a importação está rodando num palpite do código.
                      </span>
                    )}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setChaveAberta((a) => ({ ...a, [r.unit_id]: true }))}
                  >
                    Trocar chave
                  </Button>
                </div>
              )}

              {/* ID da filial: editável, mostra o que está gravado hoje.
                  A descoberta SUGERE — quem grava é o Salvar. */}
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="w-44">
                    <Label>ID da filial no EVO</Label>
                    <Input
                      inputMode="numeric"
                      value={branchCampo}
                      onChange={(e) =>
                        setForms((f) => ({
                          ...f,
                          [r.unit_id]: {
                            ...(f[r.unit_id] ?? { dns: r.dns ?? "gavioes", secretKey: "" }),
                            branch: e.target.value,
                          },
                        }))
                      }
                      placeholder="ex.: 54"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => runDescobrir(r.unit_id)}
                    disabled={travado}
                    title={motivoBloqueio ?? "Sonda os últimos 30 dias — uma requisição, não grava nada"}
                  >
                    {descobrindoId === r.unit_id ? <Loader2 className="size-4 animate-spin" /> : "Descobrir"}
                  </Button>
                  {branchMudou && !branchInvalido && (
                    <Button
                      size="sm"
                      onClick={() =>
                        saveMut.mutate({
                          unitId: r.unit_id,
                          dns: form.dns.trim(),
                          evoBranchId: branchParaSalvar,
                        })
                      }
                      disabled={saveMut.isPending}
                    >
                      {saveMut.isPending ? <Loader2 className="size-4 animate-spin" /> : "Salvar filial"}
                    </Button>
                  )}
                </div>
                {branchInvalido && (
                  <p className="text-[11px] text-destructive">
                    Use só números — o id da filial no EVO é inteiro.
                  </p>
                )}
                {r.evo_branch_id == null ? (
                  <p className="text-[11px] text-warning">
                    Filial não cadastrada — a importação de recebíveis está filtrando por um palpite
                    do código. Descubra e salve o número certo.
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Filial salva: <code>{r.evo_branch_id}</code>. Para corrigir, sobrescreva com o
                    número certo — salvar com o campo vazio não apaga o valor atual.
                  </p>
                )}
                {desc && (
                  desc.error ? (
                    <p className="text-[11px] text-destructive">{desc.error}</p>
                  ) : desc.total === 0 ? (
                    <p className="text-[11px] text-muted-foreground">
                      Nenhum recebível nos últimos 30 dias ({desc.inicio} a {desc.fim}) — tente uma
                      janela maior.
                    </p>
                  ) : (
                    <div className="space-y-1 text-[11px]">
                      <div className="text-muted-foreground">
                        Filiais encontradas ({fmtN(desc.total)} recebíveis de {desc.inicio} a {desc.fim}):{" "}
                        {desc.filiais.map((f) => `${f.id ?? "sem filial"} (${fmtN(f.n)})`).join(" · ")}
                      </div>
                      {(() => {
                        const sugestao = filialSugerida(desc.filiais);
                        if (sugestao != null) {
                          return (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setForms((f) => ({
                                  ...f,
                                  [r.unit_id]: {
                                    ...(f[r.unit_id] ?? { dns: r.dns ?? "gavioes", secretKey: "" }),
                                    branch: String(sugestao),
                                  },
                                }))
                              }
                            >
                              Usar {sugestao}
                            </Button>
                          );
                        }
                        if (desc.filiais.some((f) => f.id != null && f.n > 0)) {
                          return (
                            <div className="text-warning">
                              Esta chave enxerga mais de uma filial — confirme qual é a desta unidade
                              antes de salvar.
                            </div>
                          );
                        }
                        return (
                          <div className="text-muted-foreground">Os registros não informam filial.</div>
                        );
                      })()}
                    </div>
                  )
                )}
              </div>
              </div>
            )}

            {/* ── menu: as ações de fora-da-rotina ─────────────────────── */}
            {menu && (
              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {[
                  {
                    icone: RefreshCw,
                    rotulo: "Testar a conexão",
                    nota: "2 requisições · ~3 s · não grava nada",
                    onClick: () => runTest(r.unit_id),
                    ocupada: testingId === r.unit_id,
                  },
                  {
                    icone: AlertTriangle,
                    rotulo: "Diagnóstico completo",
                    nota: "16 requisições · ~40 s · só lê",
                    onClick: () => runTest(r.unit_id, true),
                    ocupada: testandoCompletoId === r.unit_id,
                  },
                  {
                    icone: Search,
                    rotulo: "Mapear o que esta chave enxerga",
                    nota: `${EVO_CATALOGO.length} caminhos · ~1 min · só leitura`,
                    onClick: () => runSonda(r.unit_id),
                    ocupada: sondandoId === r.unit_id,
                  },
                  {
                    icone: Upload,
                    rotulo: `Importar os recebimentos de ${monthLabel}`,
                    nota: `regrava ${monthLabel} · ~40 páginas · ~2 min`,
                    onClick: () => setConfirmacao({ tipo: "recebiveis", unitId: r.unit_id }),
                    ocupada: dumpingId === r.unit_id,
                  },
                  {
                    icone: Database,
                    rotulo: "Importar as vendas por data de venda",
                    nota: "não entra no DRE · serve para conferir caixa × competência",
                    onClick: () => setConfirmacao({ tipo: "vendas", unitId: r.unit_id }),
                    ocupada: salesId === r.unit_id,
                  },
                  {
                    icone: Database,
                    rotulo: "Importar as vendas com os itens",
                    nota: "traz vendedor, desconto e plano · não entra no DRE",
                    onClick: () => setConfirmacao({ tipo: "vendasv2", unitId: r.unit_id }),
                    ocupada: vendasV2Id === r.unit_id,
                  },
                  {
                    icone: Database,
                    rotulo: "Importar os check-ins de agregador",
                    nota: "Wellhub e TotalPass · não entra no DRE",
                    onClick: () => setConfirmacao({ tipo: "checkins", unitId: r.unit_id }),
                    ocupada: checkinId === r.unit_id,
                  },
                  {
                    icone: Database,
                    rotulo: "Importar a tabela de planos",
                    nota: "não tem mês e NÃO apaga nada — preço novo vira versão",
                    onClick: () => setConfirmacao({ tipo: "planos", unitId: r.unit_id }),
                    ocupada: planosId === r.unit_id,
                  },
                ].map(({ icone: Icone, rotulo, nota, onClick, ocupada }) => (
                  <button
                    key={rotulo}
                    type="button"
                    onClick={onClick}
                    disabled={travado}
                    title={motivoBloqueio}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/30 disabled:opacity-40"
                  >
                    {ocupada ? (
                      <Loader2 className="size-4 shrink-0 animate-spin" />
                    ) : (
                      <Icone className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="text-xs">{rotulo}</span>
                    <span className="ml-auto text-[10px] text-muted-foreground">{nota}</span>
                  </button>
                ))}
                {sondandoId !== r.unit_id && sondas[r.unit_id]?.nextIndex != null && (
                  <button
                    type="button"
                    disabled={travado}
                    onClick={() => runSonda(r.unit_id, sondas[r.unit_id]!.nextIndex!)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs hover:bg-muted/30 disabled:opacity-40"
                  >
                    Continuar o mapeamento de onde parou
                  </button>
                )}
                <p className="px-3 py-2 text-[10px] text-muted-foreground">
                  O plano API Plus do EVO permite 100 requisições por dia e 1.000 por mês. As três
                  unidades dividem o mesmo limite.
                </p>
              </div>
            )}

            {/* ── o corpo: só o que veio da API neste mês ──────────────── */}
            {conj ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {CONJUNTOS.map((d) => (
                  <div key={d.tabela} className="rounded-xl border border-border bg-card p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs">{d.rotulo}</span>
                      <span
                        className={`font-mono text-base font-semibold tabular-nums ${
                          d.c.n === 0 ? "text-muted-foreground" : ""
                        }`}
                      >
                        {fmtN(d.c.n)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
                      <span>{d.nota}</span>
                      {/* «nunca importado» e «importado e veio vazio» são coisas
                          diferentes, e a tela precisa distinguir (§3). */}
                      <span>
                        {d.c.ultimoEm
                          ? `importado ${new Date(d.c.ultimoEm).toLocaleString("pt-BR")}`
                          : "nunca importado"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
                Lendo o que existe de {monthLabel}/{year}…
              </div>
            )}

            {/* ── conferir e lançar no DRE ─────────────────────────────── */}
            <Button
              className="w-full"
              onClick={() => runPreview(r.unit_id)}
              disabled={travado || !p3Feito}
              title={!p3Feito ? "Traga os recebimentos do mês primeiro (no menu)." : motivoBloqueio}
            >
              {previewingId === r.unit_id ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                `Conferir e lançar ${monthLabel} no DRE`
              )}
            </Button>
            {!p3Feito && (
              <p className="text-center text-[11px] text-muted-foreground">
                Nenhum recebimento de {monthLabel}/{year} foi importado ainda — use o menu.
              </p>
            )}


            {sales && (
              <div className="rounded border p-3 text-xs space-y-1">
                <div className="font-semibold">Dump vendas (registrationDate)</div>
                {sales.error ? (
                  <div className="text-destructive">{sales.error}</div>
                ) : (
                  <div className="space-y-1">
                    <div>
                      {sales.count} recebíveis salvos ·{" "}
                      {sales.pagesFetched} páginas ·{" "}
                      {sales.requests} requisições
                      {sales.paginaMaxObservada != null && (
                        <> · até {sales.paginaMaxObservada} por página</>
                      )}
                      {sales.partial && <span className="text-warning"> · parcial</span>}
                    </div>
                    {linhaFiliais(sales.filiais)}

                    {sales.partial && sales.nextSkip != null && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={travado}
                        onClick={() => runSales(r.unit_id, sales.nextSkip ?? 0)}
                      >
                        Continuar de onde parou
                      </Button>
                    )}
                  </div>
                )}
                {sales.sample && (
                  <pre className="max-h-40 overflow-auto rounded border bg-muted p-2 text-xs whitespace-pre-wrap break-all">
{sales.sample}
                  </pre>
                )}
              </div>
            )}


            {checkins && (
              <div className="rounded border p-3 text-xs space-y-1">
                <div className="font-semibold">Check-ins de agregador</div>
                {checkins.error ? (
                  <div className="text-destructive">{checkins.error}</div>
                ) : (
                  <div className="space-y-1">
                    <div>
                      {fmtN(checkins.count)} nesta chamada
                      {checkins.totalNoBanco != null && (
                        <> · {fmtN(checkins.totalNoBanco!)} no mês</>
                      )}
                      {checkins.totalApi != null && (
                        <> · o EVO diz {fmtN(checkins.totalApi!)}</>
                      )}{" "}
                      · {checkins.pagesFetched} páginas ·{" "}
                      {checkins.requests} requisições
                      {checkins.paginaMaxObservada != null && (
                        <> · até {checkins.paginaMaxObservada} por página</>
                      )}
                      {checkins.partial && <span className="text-warning"> · parcial</span>}
                      {(checkins.duplicatasNoLote ?? 0) > 0 && (
                        <span className="text-muted-foreground">
                          {" "}· {fmtN(checkins.duplicatasNoLote!)} repetidas descartadas
                        </span>
                      )}
                    </div>
                    {/* Compara o que EXISTE na janela com o que o EVO declara.
                        `count` é só o que veio nesta chamada e num mês parcelado
                        em três chamadas ele sempre seria menor. `null` não vira
                        alarme nem vira selo de tudo certo. */}
                    {!checkins.partial &&
                      checkins.totalApi != null &&
                      checkins.totalNoBanco != null &&
                      checkins.totalNoBanco !== checkins.totalApi && (
                        <div className="rounded border border-warning/50 px-2 py-1 font-medium text-warning">
                          {checkins.totalNoBanco! > checkins.totalApi!
                            ? "Sobrou linha"
                            : "Faltou linha"}
                          : o EVO diz {fmtN(checkins.totalApi!)}, temos no mês{" "}
                          {fmtN(checkins.totalNoBanco!)}.
                        </div>
                      )}
                    {linhaFiliais(checkins.filiais)}
                    {checkins.agregadores &&
                      checkins.agregadores!.length > 0 && (
                        <div className="text-muted-foreground">
                          Agregadores:{" "}
                          {checkins
                            .agregadores!.map((a) => `${a.nome ?? "sem nome"} (${fmtN(a.n)})`)
                            .join(" · ")}
                        </div>
                      )}
                    {checkins.partial && checkins.nextSkip != null && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={travado}
                        onClick={() => runCheckins(r.unit_id, checkins.nextSkip ?? 0)}
                      >
                        Continuar de onde parou
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}


            {vendasV2 && (() => {
              const v = vendasV2;
              return (
                <div className="rounded border p-3 text-xs space-y-1">
                  <div className="font-semibold">Vendas com itens</div>
                  {v.error ? (
                    <div className="text-destructive">{v.error}</div>
                  ) : (
                    <div className="space-y-1">
                      <div>
                        {fmtN(v.count)} vendas · {fmtN(v.itens)} itens nesta chamada
                        {v.vendasNoBanco != null && <> · {fmtN(v.vendasNoBanco)} vendas no mês</>}
                        {v.itensNoBanco != null && <> · {fmtN(v.itensNoBanco)} itens no mês</>}
                        {v.totalApi != null && <> · o EVO diz {fmtN(v.totalApi)}</>}{" "}
                        · {v.pagesFetched} páginas · {v.requests} requisições
                        {v.paginaMaxObservada != null && <> · até {v.paginaMaxObservada} por página</>}
                        {v.partial && <span className="text-warning"> · parcial</span>}
                      </div>
                      <div className="text-muted-foreground">
                        Vendas sem nenhum item: {fmtN(v.semItens)}
                      </div>
                      {linhaFiliais(v.filiais)}
                      {v.partial && v.nextSkip != null && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={travado}
                          onClick={() => runVendas(r.unit_id, v.nextSkip ?? 0)}
                        >
                          Continuar de onde parou
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}


            {planosResults[r.unit_id] && (() => {
              const p = planosResults[r.unit_id];
              return (
                <div className="rounded border p-3 text-xs space-y-1">
                  <div className="font-semibold">Tabela de planos</div>
                  {p.error ? (
                    <div className="text-destructive">{p.error}</div>
                  ) : (
                    <div className="space-y-1">
                      <div>
                        {fmtN(p.count)} lidos nesta chamada · {fmtN(p.versoesNovas)} versões novas
                        {p.planosNoBanco != null && <> · {fmtN(p.planosNoBanco)} planos no banco</>}
                        {p.totalApi != null && <> · o EVO diz {fmtN(p.totalApi)}</>}{" "}
                        · {fmtN(p.inativos)} inativos · {p.pagesFetched} páginas ·{" "}
                        {p.requests} requisições
                        {p.paginaMaxObservada != null && <> · até {p.paginaMaxObservada} por página</>}
                        {p.partial && <span className="text-warning"> · parcial</span>}
                        {p.duplicatasNoLote > 0 && (
                          <span className="text-muted-foreground">
                            {" "}· {fmtN(p.duplicatasNoLote)} repetidas descartadas
                          </span>
                        )}
                      </div>
                      {linhaFiliais(p.filiais)}
                      {p.partial && p.nextSkip != null && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={travado}
                          onClick={() => runPlanos(r.unit_id, p.nextSkip ?? 0)}
                        >
                          Continuar de onde parou
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}


            {dump && (
              <div className="rounded border p-3 text-xs">
                <div className="font-semibold">Importação de recebíveis</div>
                {dump.error ? (
                  <div className="text-destructive">{dump.error}</div>
                ) : (
                  <div className="space-y-1">
                    <div>
                      {dump.count} recebíveis salvos ({dump.deposits} Deposit) ·{" "}
                      {dump.pagesFetched} páginas ·{" "}
                      {dump.requests} requisições
                      {dump.paginaMaxObservada != null && (
                        <> · até {dump.paginaMaxObservada} por página</>
                      )}
                      {dump.partial && <span className="text-warning"> · parcial</span>}
                    </div>
                    {dump.partial && dump.nextSkip != null && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={travado}
                        onClick={() => runDump(r.unit_id, dump.nextSkip ?? 0)}
                      >
                        Continuar de onde parou
                      </Button>
                    )}
                    <DiagnosticoImportacao r={dump} />
                  </div>
                )}

              </div>
            )}


            {preview && (
              <div className="space-y-2 rounded border p-3">
                <div className="text-sm font-semibold">
                  Prévia — {preview.year}/{String(preview.month + 1).padStart(2, "0")}
                  <> · competência · {preview.count} recebíveis do mês</>
                  {preview.completo === true && <span className="ml-2 text-[10px] uppercase tracking-wider text-positive">importação completa</span>}
                  {preview.completo === false && <span className="ml-2 text-[10px] uppercase tracking-wider text-warning">importação parcial</span>}
                  {preview.completo === null && <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground">dump antigo (por recebimento) — reimporte por competência</span>}
                </div>
                <div className="text-xs text-muted-foreground">
                  {preview.fromCache
                    ? "Lida do dump já salvo deste mês — nenhuma requisição gasta na API."
                    : "Varredura nova — os recebíveis do mês também ficaram salvos no dump."}
                </div>
                {preview.error && (
                  <div className="rounded bg-destructive/10 p-2 text-xs text-destructive">{preview.error}</div>
                )}
                {preview.partial && (
                  <div className="rounded bg-warning/10 p-2 text-xs text-warning">
                    Prévia parcial (muitos recebimentos) — {preview.pagesFetched} páginas lidas
                  </div>
                )}

                {preview.groups.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-left">
                          <th className="py-1 pr-2">Forma de pagamento</th>
                          <th className="py-1 pr-2 text-right">Qtd</th>
                          <th className="py-1 pr-2 text-right">Bruto</th>
                          <th className="py-1">Linha sugerida</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.groups.map((g) => (
                          <tr key={g.paymentType} className="border-b last:border-0">
                            <td className="py-1 pr-2">
                              {g.rotuloForma}
                              {g.rotuloForma !== g.paymentType && (
                                <span className="ml-1.5 text-[10px] text-muted-foreground">
                                  {g.paymentType}
                                </span>
                              )}
                            </td>
                            <td className="py-1 pr-2 text-right">{g.count}</td>
                            <td
                              className={`py-1 pr-2 text-right ${
                                g.destino === "linha" ? "" : "text-muted-foreground line-through"
                              }`}
                            >
                              {fmtBRL(g.gross)}
                            </td>
                            <td
                              className={`py-1 ${
                                g.destino === "desconhecida"
                                  ? "text-warning"
                                  : g.destino === "fora"
                                    ? "text-muted-foreground"
                                    : ""
                              }`}
                            >
                              {g.suggestedLine}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 🔴 O que saiu da conta tem de aparecer. Exclusão silenciosa é o
                    mesmo defeito com roupa nova: quem lê o total não descobre que
                    ele é parcial. */}
                {preview.foraDoFaturamento.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-border p-2.5 text-[11px]">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      fora do faturamento, de propósito
                    </div>
                    {preview.foraDoFaturamento.map((f) => (
                      <div key={f.paymentType} className="leading-relaxed">
                        <span className="text-foreground">{f.paymentType}</span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {" "}· {fmtN(f.count)} linha{f.count === 1 ? "" : "s"} · {fmtBRL(f.gross)}
                        </span>
                        <span className="text-muted-foreground"> — {f.porque}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Forma que ninguém ensinou: NÃO foi lançada. Antes de 09/09/2026
                    ela virava «vendas» em silêncio. */}
                {preview.desconhecidas.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-warning/50 bg-warning/5 p-2.5 text-[11px]">
                    <div className="font-semibold text-warning">
                      {preview.desconhecidas.length === 1
                        ? "Uma forma de pagamento que o sistema não conhece"
                        : `${preview.desconhecidas.length} formas de pagamento que o sistema não conhece`}
                    </div>
                    {preview.desconhecidas.map((d) => (
                      <div key={d.paymentType} className="text-muted-foreground">
                        <span className="text-foreground">{d.paymentType}</span>
                        <span className="font-mono tabular-nums">
                          {" "}· {fmtN(d.count)} linha{d.count === 1 ? "" : "s"} · {fmtBRL(d.gross)}
                        </span>
                      </div>
                    ))}
                    <p className="text-muted-foreground">
                      Não foram lançadas em linha nenhuma. Enquanto isto aparecer, o mês está
                      incompleto — alguém precisa dizer o que esta forma é antes de fechar.
                    </p>
                  </div>
                )}
                <div className="grid gap-1 pt-2 text-xs sm:grid-cols-2">
                  <div>Vendas (bruto, competência): <strong>{fmtBRL(preview.lineTotals.vendas)}</strong></div>
                  <div>Gympass: <strong>{fmtBRL(preview.lineTotals.gympass)}</strong></div>
                  <div>Totalpass: <strong>{fmtBRL(preview.lineTotals.totalpass)}</strong></div>
                  <div>Taxas de cartão (estimativa do EVO): <strong>{fmtBRL(preview.totalFees)}</strong></div>
                  <div>Inadimplência do mês (vendido, não caiu): <strong>{fmtBRL(preview.inadimplencia)}</strong></div>
                  <div className="text-muted-foreground">
                    Cancelados (fora de tudo): {fmtN(preview.cancelados.count)} · {fmtBRL(preview.cancelados.gross)}
                    {preview.cancelados.pago > 0 && <> · já pagos {fmtBRL(preview.cancelados.pago)}</>}
                  </div>
                </div>
                <div className="pt-2">
                  {/* Os valores a gravar o diálogo lê da própria `preview` — a que ele confere
                      contra `year/month` antes de mostrar o botão. */}
                  <LancarEvoDialog
                    unitId={r.unit_id}
                    unitName={r.unit_name}
                    year={year}
                    month={month}
                    preview={preview}
                    diag={dump}
                    onContinuarImportacao={() =>
                      runDump(r.unit_id, dump?.nextSkip ?? 0)
                    }
                  />

                </div>
              </div>
            )}



            {result && (() => {
              const importa = result.results.filter((rr) => rr.path.toLowerCase().includes("receivable"));
              const outrasSondas = result.results.filter((rr) => !rr.path.toLowerCase().includes("receivable"));
              // O teste rápido bate em /api/v1/receivables?take=1 sem filtro de
              // data, e o EVO responde 400 — não é falha. 400 aqui é prova de
              // autenticação bem-sucedida: o servidor aceitou a credencial e
              // recusou só a consulta sem filtro de data. Credencial inválida
              // devolveria 401, não 400. Por isso contamos o 400 do receivables
              // como "importação funcionando" no veredicto.
              const receivables400 = importa.some(
                (rr) => rr.path.includes("receivables?take=1") && rr.status === 400,
              );
              const importaOk =
                importa.some((rr) => rr.ok)
                || result.receivablesProbes.some((pb) => pb.status >= 200 && pb.status < 300)
                || receivables400;
              // Verdadeiro quando só o 400 sustenta o veredicto verde — usado
              // para afinar o texto de apoio sem mentir sobre o caminho percorrido.
              const soPor400 =
                receivables400
                && !importa.some((rr) => rr.ok)
                && !result.receivablesProbes.some((pb) => pb.status >= 200 && pb.status < 300);
              return (
                <div className="space-y-2">
                  <div
                    className={`rounded-xl border bg-card p-3 text-sm text-foreground ${
                      importaOk ? "border-positive/40" : "border-destructive/50"
                    }`}
                  >
                    <div className={`font-semibold ${importaOk ? "text-positive" : "text-destructive"}`}>
                      {importaOk ? "A importação está funcionando" : "A importação não está respondendo"}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {soPor400
                        ? "Credencial aceita pelo EVO. A consulta real da importação usa filtro de data (mês), então funciona onde esta sonda rápida recusou."
                        : "O que a importação usa é o endpoint de receivables."}
                    </p>
                    <div className="mt-2 space-y-1">
                      {importa.map((rr) => {
                        // A sonda sem filtro de data é recusada pelo EVO por definição:
                        // 400 aqui é o comportamento esperado, não uma falha.
                        const esperado400 = rr.path.includes("receivables?take=1") && rr.status === 400;
                        return (
                          <div key={rr.path} className="flex items-start justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <code className="block truncate text-muted-foreground">{rr.path}</code>
                              {rotuloCaminho(rr.path) && (
                                <span className="block text-[11px] text-foreground/70">{rotuloCaminho(rr.path)}</span>
                              )}
                              {esperado400 && (
                                <span className="text-[11px] text-muted-foreground">
                                  400 é esperado: sonda sem filtro de data, que o EVO recusa por definição.
                                </span>
                              )}
                            </div>
                            <span
                              className={`shrink-0 font-mono font-semibold ${
                                rr.ok
                                  ? "text-positive"
                                  : esperado400
                                    ? "text-muted-foreground"
                                    : "text-destructive"
                              }`}
                            >
                              {rr.status || "ERR"}
                            </span>
                          </div>
                        );
                      })}
                      {result.receivablesProbes.map((pb) => (
                        <div key={pb.label} className="flex items-center justify-between gap-3 text-xs">
                          <code className="truncate text-muted-foreground">{pb.label}</code>
                          <span
                            className={`shrink-0 font-mono font-semibold ${
                              pb.status >= 200 && pb.status < 300 ? "text-positive" : "text-destructive"
                            }`}
                          >
                            {pb.status || "ERR"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>


                  <details className="rounded border p-2 text-xs">
                    <summary className="cursor-pointer select-none font-medium">Ver detalhes técnicos</summary>
                    <p className="mt-2 text-muted-foreground">
                      As linhas abaixo são sondas rápidas de outros endpoints do EVO. O mapa completo do
                      que a chave enxerga está no bloco &quot;O que esta chave enxerga&quot;.
                    </p>

                    <div className="mt-2 rounded border divide-y">
                      {outrasSondas.map((rr) => (
                        <div key={rr.path} className="flex items-center justify-between gap-3 px-2 py-1">
                          <div className="min-w-0">
                            <code className="block truncate">{rr.path}</code>
                            {rotuloCaminho(rr.path) && (
                              <span className="block text-[11px] text-muted-foreground">{rotuloCaminho(rr.path)}</span>
                            )}
                          </div>
                          <span className={`shrink-0 font-semibold ${rr.ok ? "text-positive" : "text-muted-foreground"}`}>
                            {rr.status || "ERR"}
                          </span>
                        </div>
                      ))}
                    </div>
                    {result.firstErrorBody && (
                      <pre className="mt-2 max-h-64 overflow-auto rounded border bg-muted p-2 whitespace-pre-wrap break-all">
{result.firstErrorBody}
                      </pre>
                    )}
                    {result.receivablesProbes.map((pb) => (
                      <div key={pb.label} className="mt-2 space-y-1">
                        <code className="truncate">{pb.label}</code>
                        <pre className="max-h-56 overflow-auto rounded border bg-muted p-2 whitespace-pre-wrap break-all">
{pb.body || "(corpo vazio)"}
                        </pre>
                      </div>
                    ))}
                  </details>
                </div>
              );
            })()}

            {sondas[r.unit_id] && (() => {
              const s = sondas[r.unit_id]!;
              const respondem = s.items.filter((it) => it.ok).length;
              const salvo = r.evo_branch_id;
              return (
                <div className="mt-2 rounded-xl border border-border bg-card p-3 text-sm">
                  <div className="font-semibold">O que esta chave enxerga</div>
                  <div className="text-xs text-muted-foreground">
                    {respondem} de {s.total} caminhos respondem
                    {s.items.length < s.total && ` · ${s.items.length} sondados até agora`} · última
                    sondagem em {new Date(s.medidoEm).toLocaleString("pt-BR")}
                  </div>

                  {EVO_GRUPOS.map((g) => {
                    const linhas = s.items.filter((it) => it.grupo === g);
                    if (linhas.length === 0) return null;
                    return (
                      <div key={g} className="mt-3">
                        <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{g}</div>
                        <div className="mt-1 divide-y rounded border">
                          {linhas.map((it) => {
                            const esperado400 = it.path === "/api/v1/receivables" && it.status === 400;
                            const bloqueado = it.status === 403;
                            const amostravel =
                              (it.status >= 200 && it.status < 300) || it.status === 400;
                            const chaveAmostra = `${r.unit_id}|${it.path}`;
                            const amostra = amostras[chaveAmostra];
                            const carregandoEsta = amostraCarregando === chaveAmostra;
                            const vd = veredictoSonda(it);
                            return (
                              <div key={it.path} className={bloqueado ? "bg-destructive/5" : ""}>
                              <div className="flex items-start justify-between gap-3 px-2 py-1 text-xs">
                                <div className="min-w-0">
                                  <code className="block truncate text-muted-foreground">{it.path}</code>
                                  <span className="block text-[11px] text-foreground/80">{it.rotulo}</span>
                                  {esperado400 && (
                                    <span className="block text-[11px] text-muted-foreground">
                                      400 esperado — responde, mas quer filtro de data.
                                    </span>
                                  )}
                                  {!esperado400 && (
                                    <span className={`block text-[11px] ${vd.cor}`}>{vd.texto}</span>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span
                                    className={`font-mono font-semibold ${
                                      it.ok
                                        ? "text-positive"
                                        : bloqueado || it.status >= 500
                                          ? "text-destructive"
                                          : "text-muted-foreground"
                                    }`}
                                  >
                                    {it.status || "ERR"}
                                  </span>
                                  {amostravel && (
                                    <button
                                      type="button"
                                      className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                                      disabled={amostraCarregando !== null}
                                      onClick={() => verAmostra(r.unit_id, it.path)}
                                    >
                                      {carregandoEsta ? "lendo…" : "ver amostra"}
                                    </button>
                                  )}
                                </div>
                              </div>
                              {amostra && (
                                <details className="px-2 pb-2 text-[11px]" open>
                                  <summary className="cursor-pointer text-muted-foreground">
                                    Amostra do que o EVO respondeu
                                  </summary>
                                  <div className="mt-1 break-all text-muted-foreground">
                                    <code>{amostra.url}</code>
                                  </div>
                                  <div className="mt-0.5 font-mono">status {amostra.status || "ERR"}</div>
                                  <pre className="mt-1 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 text-[10px]">
                                    {amostra.corpo}
                                  </pre>
                                </details>
                              )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {(s.filiaisBruto != null || (s.filiais && s.filiais.length > 0)) && (() => {
                    const lidas = s.filiais ?? [];
                    const comId = lidas.filter((f) => f.id != null);
                    const leu = comId.length > 0;
                    const confere = leu && salvo != null && comId.some((f) => f.id === salvo);
                    return (
                      <div className="mt-3 rounded border p-2 text-xs">
                        <div className="font-medium">Filiais do grupo (fonte: {EVO_GROUP_BRANCHES})</div>
                        {lidas.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {lidas.map((f, idx) => (
                              <div key={`${f.id ?? "s"}-${idx}`} className="text-muted-foreground">
                                <span className="font-mono">{f.id ?? "sem id"}</span> — {f.nome}
                                {f.grupo ? ` · ${f.grupo}` : ""}
                              </div>
                            ))}
                          </div>
                        )}

                        {leu ? (
                          <>
                            <div className="mt-2">
                              salvo: {salvo ?? "nenhum"} · o EVO diz:{" "}
                              {comId.map((f) => f.id).join(" · ")}
                            </div>
                            {confere && <div className="mt-1 text-positive">salvo: {salvo} · confere</div>}
                            {salvo != null && !confere && (
                              <div className="mt-1 text-warning">
                                O id salvo não aparece na lista do EVO. Nada foi alterado — decida e salve
                                manualmente no passo da chave.
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="mt-2 text-muted-foreground">
                            O EVO respondeu com {s.filiaisRecebidos ?? 0} registros, mas não reconheci os
                            campos de id e nome. Nada foi comparado. Abra "Ver o que o EVO respondeu" para
                            ver o formato.
                          </div>
                        )}

                        {s.filiaisBruto && (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-muted-foreground">
                              Ver o que o EVO respondeu
                            </summary>
                            <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 text-[10px]">
                              {s.filiaisBruto}
                            </pre>
                          </details>
                        )}
                      </div>
                    );
                  })()}

                  <div className="mt-3 text-[11px] text-muted-foreground">
                    <div className="font-medium text-foreground/80">Não sondável sem um id real</div>
                    {EVO_NAO_SONDAVEIS.map((p) => (
                      <div key={p}>
                        <code>{p}</code> — não sondável sem um id real
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}


          </div>
        );
      })()}

      {/* Confirmação antes de apagar: as duas ações que regravam o mês */}
      <AlertDialog open={!!confirmacao} onOpenChange={(o) => { if (!o) setConfirmacao(null); }}>
        {confirmacao && (() => {
          // Quatro casos explícitos: qualquer lógica binária passa a mentir aqui.
          const tipo = confirmacao.tipo;
          const nomeU = nomeUnidade(confirmacao.unitId);
          const b = baixados.find((x) => x.unitId === confirmacao.unitId);
          const salvas =
            tipo === "recebiveis" ? (b?.deposits ?? 0) : tipo === "vendas" ? (b?.sales ?? 0) : 0;
          const titulo =
            tipo === "recebiveis"
              ? `Importar os recebimentos de ${monthLabel}/${year} de ${nomeU}?`
              : tipo === "vendas"
                ? `Importar as vendas de ${monthLabel}/${year} de ${nomeU}?`
                : tipo === "checkins"
                  ? `Importar os check-ins de agregador de ${monthLabel}/${year} de ${nomeU}?`
                  : tipo === "planos"
                    ? `Importar a tabela de planos de ${nomeU}?`
                    : `Importar as vendas com os itens de ${monthLabel}/${year} de ${nomeU}?`;
          return (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
{titulo}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>
                      {tipo === "planos" ? (
                        <>
                          <strong className="font-medium text-foreground">Nada será apagado.</strong>{" "}
                          O catálogo não tem mês: o preço de hoje é guardado como uma versão, e um
                          preço que mudar entra como versão nova ao lado da antiga.
                        </>
                      ) : tipo === "vendasv2" ? (
                        <>
                          As vendas e os itens de {monthLabel}/{year} já salvos desta chave serão{" "}
                          <strong className="font-medium text-foreground">apagados</strong> e o mês
                          será lido de novo do EVO desde o começo.
                        </>
                      ) : tipo === "checkins" ? (
                        <>
                          Os check-ins de {monthLabel}/{year} já salvos desta chave serão{" "}
                          <strong className="font-medium text-foreground">apagados</strong> e o mês
                          será lido de novo do EVO desde o começo.
                        </>
                      ) : salvas > 0 ? (
                        <>
                          As <span className="font-mono">{fmtN(salvas)}</span> linhas já salvas serão{" "}
                          <strong className="font-medium text-foreground">apagadas</strong> e o mês
                          será lido de novo do EVO desde o começo.
                        </>
                      ) : (
                        "Nenhuma linha será apagada — o mês ainda não foi importado."
                      )}
                    </p>
                    {tipo !== "recebiveis" && (
                      <p>
                        Este dump <strong className="font-medium text-foreground">não entra no DRE</strong>{" "}
                        — serve só para a conferência de caixa contra competência.
                      </p>
                    )}
                    <p>
                      {tipo === "planos"
                        ? "É uma lista curta, poucos segundos. Os botões das três unidades ficam bloqueados até terminar."
                        : "São cerca de 40 páginas, uns 2 minutos. Os botões das três unidades ficam bloqueados até terminar."}
                    </p>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    const c = confirmacao;
                    setConfirmacao(null);
                    if (!c) return;
                    if (c.tipo === "recebiveis") void runDump(c.unitId);
                    else if (c.tipo === "vendas") void runSales(c.unitId);
                    else if (c.tipo === "checkins") void runCheckins(c.unitId);
                    else if (c.tipo === "planos") void runPlanos(c.unitId);
                    else void runVendas(c.unitId);
                  }}
                >
                  {tipo === "planos"
                    ? "Importar a tabela de planos"
                    : tipo === "vendasv2"
                    ? `Importar as vendas de ${monthLabel}`
                    : tipo === "checkins"
                    ? `Importar os check-ins de ${monthLabel}`
                    : salvas > 0
                      ? `Apagar ${monthLabel} e importar de novo`
                      : `Importar ${monthLabel}`}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          );
        })()}
      </AlertDialog>
    </div>
  );
}
