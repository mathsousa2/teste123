import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { EquipFoto } from "@/components/tools/patio/EquipFoto";
import { FichaMaquina, type LadoFicha } from "@/components/tools/patio/FichaMaquina";
import { CampoBuscaPatio } from "@/components/tools/patio/BuscaPatio";
import { normalizeData, type PatioData, type PatioItem } from "@/lib/tools/patio";
import {
  SETORES,
  SETOR_LABEL,
  matchBusca,
  medidaLabel,
  type CatalogEquip,
} from "@/lib/tools/patioCatalog";
import { useUnidadeItens, useUnidadesOperacao } from "@/lib/tools/patioUnidades";

/**
 * COMPARAR (01/12/2026): o pátio aberto contra outro, máquina por máquina,
 * no mesmo layout da tela Ver (tipo › marca › linha). O outro lado pode ser outra
 * opção deste projeto, a opção atual de outro projeto ou uma unidade real do Care.
 * Quantidade editável nos DOIS lados (+ / − na linha e na ficha), menos unidade
 * do Care, que é só leitura (são as máquinas reais da unidade).
 * «Por exercício» saiu (01/12): precisa de um campo de exercício no catálogo.
 * Mockup: claude.ai/artifact/KTxxTTZpuYMaxmJb2fst9Z.
 */

type Linha = {
  chave: string;
  equip: CatalogEquip;
  qa: number;
  qb: number;
  medida: string | null;
};

type Mudar = (equip: CatalogEquip, qtd: number) => void;
/** gravação por coluna; ausente = só leitura */
type Editar = { a?: Mudar; b?: Mudar };

type Filtro = "dif" | "todos" | "soA" | "soB" | "ambos";
const FILTROS: { id: Filtro; t: string }[] = [
  { id: "dif", t: "Diferenças" },
  { id: "todos", t: "Todas" },
  { id: "soA", t: "Só em A" },
  { id: "soB", t: "Só em B" },
  { id: "ambos", t: "Nos dois" },
];
const PASSA: Record<Filtro, (l: { qa: number; qb: number }) => boolean> = {
  todos: () => true,
  dif: (l) => l.qa !== l.qb,
  soA: (l) => l.qa > 0 && l.qb === 0,
  soB: (l) => l.qb > 0 && l.qa === 0,
  ambos: (l) => l.qa > 0 && l.qb > 0,
};

const ordemSetor = (s: string) => {
  const i = SETORES.indexOf(s as never);
  return i < 0 ? 99 : i;
};

const COR_A = "var(--primary)";
const COR_B = "var(--cor-anilheiro,#3F8058)";

/** nova lista de itens com a quantidade de um equipamento trocada (0 remove) */
function comQtd(lista: PatioItem[], equip: CatalogEquip, qtd: number): PatioItem[] {
  if (qtd <= 0) return lista.filter((i) => i.equip_id !== equip.key);
  const idx = lista.findIndex((i) => i.equip_id === equip.key);
  if (idx < 0) return [...lista, { equip_id: equip.key, qtd }];
  const cp = [...lista];
  cp[idx] = { ...cp[idx], qtd };
  return cp;
}

export function PatioComparar({
  itensA,
  nomeA,
  opAtualId,
  data,
  projetoId,
  catalogo,
  fotos,
  onSetQtd,
  onRepor,
  onSetQtdOpcao,
  busca = "",
  onLimparBusca,
  onBusca,
}: {
  itensA: PatioItem[];
  nomeA: string;
  opAtualId: string | null;
  data: PatioData;
  projetoId: string;
  catalogo: Map<string, CatalogEquip>;
  fotos: boolean;
  /** grava a quantidade NESTE pátio (0 remove) */
  onSetQtd?: (equip: CatalogEquip, qtd: number) => void;
  /** repõe um item removido (desfazer) */
  onRepor?: (item: PatioItem) => void;
  /** grava a quantidade em OUTRA opção deste projeto */
  onSetQtdOpcao?: (opId: string, equip: CatalogEquip, qtd: number) => void;
  /** busca da tela: só esconde linhas da lista (números do topo contam tudo) */
  busca?: string;
  onLimparBusca?: () => void;
  onBusca?: (v: string) => void;
}) {
  useLogosMarcas();
  const qc = useQueryClient();
  const [alvo, setAlvo] = useState("");
  const [trocado, setTrocado] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("dif");
  const [ficha, setFicha] = useState<string | null>(null);

  const projetos = useQuery({
    queryKey: ["proj_projetos", "lista"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("proj_projetos")
        .select("id, nome")
        .eq("ferramenta", "patio")
        .order("nome")
        .limit(200);
      if (error) throw error;
      return (rows ?? []).map((r) => ({ id: r.id as string, nome: r.nome as string }));
    },
    staleTime: 60 * 1000,
  });
  const unidades = useUnidadesOperacao();

  const opId = alvo.startsWith("op:") ? alvo.slice(3) : null;
  const projId = alvo.startsWith("proj:") ? alvo.slice(5) : null;
  const chaveProj = ["proj_projetos", "data", projId] as const;
  const projQ = useQuery({
    queryKey: chaveProj,
    enabled: !!projId,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: row, error } = await supabase
        .from("proj_projetos")
        .select("id, nome, data")
        .eq("ferramenta", "patio")
        .eq("id", projId as string)
        .maybeSingle();
      if (error) throw error;
      return row ? { nome: row.nome as string, data: normalizeData(row.data) } : null;
    },
  });
  const unCode = alvo.startsWith("un:") ? alvo.slice(3) : null;
  const unQ = useUnidadeItens(unCode, !!unCode);

  const outrasOpcoes = data.opcoes.filter((o) => o.id !== opAtualId);

  const b = useMemo<{ nome: string; itens: PatioItem[] | null }>(() => {
    if (opId) {
      const o = data.opcoes.find((x) => x.id === opId);
      return { nome: o?.nome ?? "Opção", itens: o?.itens ?? [] };
    }
    if (projId) {
      const p = projQ.data;
      if (!p) return { nome: "Carregando…", itens: null };
      const op = p.data.opcoes[p.data.op] ?? p.data.opcoes[0];
      return {
        nome: p.data.opcoes.length > 1 ? `${p.nome} · ${op?.nome ?? ""}` : p.nome,
        itens: op?.itens ?? [],
      };
    }
    if (unCode) {
      const u = unidades.data?.find((x) => x.code === unCode);
      return { nome: u?.nome ?? unCode, itens: unQ.data ?? null };
    }
    return { nome: "", itens: null };
  }, [opId, data.opcoes, projId, projQ.data, unCode, unidades.data, unQ.data]);

  const ladoA = { nome: nomeA, itens: itensA };
  const [A, B] = trocado ? [b, ladoA] : [ladoA, b];

  const linhas = useMemo<Linha[] | null>(() => {
    if (!A.itens || !B.itens) return null;
    const m = new Map<string, { qa: number; qb: number; it: PatioItem }>();
    for (const it of A.itens) {
      if (!it.qtd) continue;
      const x = m.get(it.equip_id) ?? { qa: 0, qb: 0, it };
      x.qa += it.qtd;
      m.set(it.equip_id, x);
    }
    for (const it of B.itens) {
      if (!it.qtd) continue;
      const x = m.get(it.equip_id) ?? { qa: 0, qb: 0, it };
      x.qb += it.qtd;
      m.set(it.equip_id, x);
    }
    const out: Linha[] = [];
    for (const [chave, x] of m) {
      const equip = catalogo.get(chave);
      if (!equip) continue;
      out.push({
        chave,
        equip,
        qa: x.qa,
        qb: x.qb,
        medida: medidaLabel({
          comprimento_cm: x.it.comprimento_cm ?? equip.comprimento_cm,
          largura_cm: x.it.largura_cm ?? equip.largura_cm,
        }),
      });
    }
    return out;
  }, [A.itens, B.itens, catalogo]);

  const fichaLinha = ficha && linhas ? (linhas.find((l) => l.chave === ficha) ?? null) : null;

  // ---------------------------------------------------------------- gravação

  /** este pátio: mesmo caminho da tela Ver; remover mostra Desfazer */
  const mudarAberto: Mudar | undefined = onSetQtd
    ? (equip, n) => {
        if (n > 0) return onSetQtd(equip, n);
        const guardado = itensA.find((i) => i.equip_id === equip.key);
        onSetQtd(equip, 0);
        toast(`${equip.nome} saiu de ${nomeA}`, {
          action:
            guardado && onRepor
              ? { label: "Desfazer", onClick: () => onRepor({ ...guardado }) }
              : undefined,
        });
      }
    : undefined;

  // outro projeto: lê a versão MAIS NOVA do banco, muda só a opção atual dele e grava;
  // os cliques entram em fila para um não passar por cima do outro
  const fila = useRef<Promise<void>>(Promise.resolve());
  const mudarOutroProjeto: Mudar = (equip, n) => {
    const id = projId as string;
    const chave = ["proj_projetos", "data", id];
    const antes = qc.getQueryData<{ nome: string; data: PatioData } | null>(chave);
    if (antes) {
      const d = antes.data;
      const i = d.opcoes[d.op] ? d.op : 0;
      const opcoes = d.opcoes.map((o, k) =>
        k === i ? { ...o, itens: comQtd(o.itens, equip, n) } : o,
      );
      qc.setQueryData(chave, { ...antes, data: { ...d, opcoes } });
    }
    fila.current = fila.current.then(async () => {
      const { data: row, error } = await supabase
        .from("proj_projetos")
        .select("data")
        .eq("id", id)
        .maybeSingle();
      if (error || !row) {
        toast.error("Não deu para gravar no outro pátio.");
        void qc.invalidateQueries({ queryKey: chave });
        return;
      }
      const d = normalizeData(row.data);
      const i = d.opcoes[d.op] ? d.op : 0;
      const opcoes = d.opcoes.map((o, k) =>
        k === i ? { ...o, itens: comQtd(o.itens, equip, n) } : o,
      );
      const novo = { ...d, opcoes };
      const r = await supabase
        .from("proj_projetos")
        .update({ data: novo as unknown as never })
        .eq("id", id);
      if (r.error) {
        toast.error("Não deu para gravar no outro pátio.");
        void qc.invalidateQueries({ queryKey: chave });
      }
    });
  };

  const mudarOutro: Mudar | undefined = opId
    ? onSetQtdOpcao
      ? (equip, n) => onSetQtdOpcao(opId, equip, n)
      : undefined
    : projId
      ? mudarOutroProjeto
      : undefined;
  const motivoOutro = unCode ? "unidade do M4 Zelo: só leitura" : undefined;

  const editar: Editar = trocado
    ? { a: mudarOutro, b: mudarAberto }
    : { a: mudarAberto, b: mudarOutro };

  const seletor = (
    <SeletorB
      alvo={alvo}
      onAlvo={(v) => {
        setAlvo(v);
        setTrocado(false);
      }}
      outrasOpcoes={outrasOpcoes}
      projetos={(projetos.data ?? []).filter((p) => p.id !== projetoId)}
      unidades={(unidades.data ?? []).filter((u) => u.estacoes > 0)}
    />
  );
  const nomeAberto = (
    <div className="truncate font-display text-[16px] font-extrabold">{nomeA}</div>
  );

  const lados: LadoFicha[] | undefined = fichaLinha
    ? [
        {
          letra: "A",
          nome: A.nome,
          qtd: fichaLinha.qa,
          cor: COR_A,
          onQtd: editar.a ? (n) => editar.a!(fichaLinha.equip, n) : undefined,
          motivo: trocado ? motivoOutro : undefined,
        },
        {
          letra: "B",
          nome: B.nome,
          qtd: fichaLinha.qb,
          cor: COR_B,
          corTexto: "var(--cor-anilheiro-texto)",
          onQtd: editar.b ? (n) => editar.b!(fichaLinha.equip, n) : undefined,
          motivo: trocado ? undefined : motivoOutro,
        },
      ]
    : undefined;

  return (
    <div className="space-y-5">
      {/* A × B */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
        <Lado letra="A" cor={COR_A} rotulo={trocado ? "comparar com" : "este pátio"}>
          {trocado ? seletor : nomeAberto}
        </Lado>
        <button
          type="button"
          aria-label="Trocar A e B"
          disabled={!alvo}
          onClick={() => setTrocado((v) => !v)}
          className="flex w-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <ArrowLeftRight className="size-4" />
        </button>
        <Lado letra="B" cor={COR_B} rotulo={trocado ? "este pátio" : "comparar com"}>
          {trocado ? nomeAberto : seletor}
        </Lado>
      </div>

      {!alvo ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <div className="font-display font-bold">Escolha com o que comparar</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Outra opção deste projeto, outro projeto ou uma unidade que já está no M4 Zelo.
          </p>
        </div>
      ) : !linhas ? (
        <div className="text-sm text-muted-foreground">Carregando {b.nome}…</div>
      ) : (
        <Resultado
          linhas={linhas}
          filtro={filtro}
          onFiltro={setFiltro}
          editar={editar}
          fotos={fotos}
          onAbrir={setFicha}
          avisoUnidade={!!unCode}
          busca={busca}
          onLimparBusca={onLimparBusca}
          onBusca={onBusca}
        />
      )}

      <FichaMaquina
        equip={fichaLinha?.equip ?? null}
        item={
          fichaLinha ? { equip_id: fichaLinha.chave, qtd: fichaLinha.qa || fichaLinha.qb } : null
        }
        onFechar={() => setFicha(null)}
        lados={lados}
      />
    </div>
  );
}

function Lado({
  letra,
  cor,
  rotulo,
  children,
}: {
  letra: string;
  cor: string;
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border-2 bg-card px-4 py-2" style={{ borderColor: cor }}>
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
        {letra} · {rotulo}
      </div>
      {children}
    </div>
  );
}

function SeletorB({
  alvo,
  onAlvo,
  outrasOpcoes,
  projetos,
  unidades,
}: {
  alvo: string;
  onAlvo: (v: string) => void;
  outrasOpcoes: { id: string; nome: string }[];
  projetos: { id: string; nome: string }[];
  unidades: { id: string; code: string; nome: string; estacoes: number }[];
}) {
  return (
    <select
      aria-label="Comparar com"
      value={alvo}
      onChange={(e) => onAlvo(e.target.value)}
      className="mt-0.5 block w-full truncate bg-transparent font-display text-[16px] font-extrabold focus:outline-none"
    >
      <option value="">Escolher…</option>
      {outrasOpcoes.length > 0 && (
        <optgroup label="Opções deste projeto">
          {outrasOpcoes.map((o) => (
            <option key={o.id} value={`op:${o.id}`}>
              {o.nome}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Outros projetos">
        {projetos.map((p) => (
          <option key={p.id} value={`proj:${p.id}`}>
            {p.nome}
          </option>
        ))}
      </optgroup>
      <optgroup label="Unidades (M4 Zelo)">
        {unidades.map((u) => (
          <option key={u.id} value={`un:${u.code}`}>
            {u.nome} · {u.estacoes} máquinas
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function Resultado({
  linhas,
  filtro,
  onFiltro,
  editar,
  fotos,
  onAbrir,
  avisoUnidade,
  busca,
  onLimparBusca,
  onBusca,
}: {
  busca: string;
  onLimparBusca?: () => void;
  onBusca?: (v: string) => void;
  linhas: Linha[];
  filtro: Filtro;
  onFiltro: (f: Filtro) => void;
  editar: Editar;
  fotos: boolean;
  onAbrir: (chave: string) => void;
  avisoUnidade: boolean;
}) {
  const soma = (xs: { qa: number; qb: number }[], k: "qa" | "qb") =>
    xs.reduce((t, x) => t + x[k], 0);
  const tA = soma(linhas, "qa");
  const tB = soma(linhas, "qb");
  const mA = linhas.filter((l) => l.qa).length;
  const mB = linhas.filter((l) => l.qb).length;
  const brA = new Set(linhas.filter((l) => l.qa).map((l) => l.equip.marca)).size;
  const brB = new Set(linhas.filter((l) => l.qb).map((l) => l.equip.marca)).size;
  const comum = linhas.filter((l) => l.qa && l.qb);
  const termo = busca.trim();
  const achadas = termo ? linhas.filter((l) => matchBusca(l.equip, termo)) : linhas;
  const conta = (f: Filtro) => achadas.filter(PASSA[f]).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi rotulo="estações" a={tA} b={tB} nota={dif(tA - tB)} />
        <Kpi rotulo="modelos" a={mA} b={mB} nota={dif(mA - mB)} />
        <Kpi rotulo="marcas" a={brA} b={brB} nota={`mesmo modelo nos dois: ${comum.length}`} />
        <Kpi
          rotulo="em comum"
          a={soma(comum, "qa")}
          b={soma(comum, "qb")}
          nota="estações dos modelos iguais"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onFiltro(f.id)}
            className={`h-9 rounded-full border px-3.5 text-[12.5px] font-bold ${
              filtro === f.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {f.t} · {conta(f.id)}
          </button>
        ))}
      </div>
      <p className="-mt-2 text-[12px] text-muted-foreground">
        Passe o mouse num número para usar o + / −, ou clique na máquina para abrir a ficha com os
        dois pátios.{avisoUnidade ? " A unidade do M4 Zelo é só leitura." : ""}
      </p>

      {onBusca && <CampoBuscaPatio grande valor={busca} onValor={onBusca} />}

      {termo && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground">
          <span className="min-w-0 flex-1">
            Buscando “<strong className="text-foreground">{termo}</strong>” ·{" "}
            <strong className="text-foreground tabular-nums">{achadas.length}</strong> de{" "}
            {linhas.length} modelos
          </span>
          {onLimparBusca && (
            <button
              type="button"
              onClick={onLimparBusca}
              className="font-semibold text-muted-foreground hover:text-foreground"
            >
              limpar
            </button>
          )}
        </div>
      )}

      <PorMarca
        linhas={achadas.filter(PASSA[filtro])}
        todas={linhas}
        fotos={fotos}
        onAbrir={onAbrir}
        editar={editar}
      />
    </div>
  );
}

const dif = (n: number) => (n === 0 ? "igual" : `${n > 0 ? "+" : "−"}${Math.abs(n)} em A`);

function Kpi({ rotulo, a, b, nota }: { rotulo: string; a: number; b: number; nota: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {rotulo}
      </div>
      <div className="mt-1 flex items-baseline gap-2 font-display font-extrabold tabular-nums">
        <span className="text-2xl">{a}</span>
        <span className="text-[13px] text-muted-foreground">×</span>
        <span className="text-2xl" style={{ color: COR_B }}>
          {b}
        </span>
      </div>
      <div className="mt-1 text-[11.5px] text-muted-foreground">{nota}</div>
    </div>
  );
}

function Selo({ qa, qb }: { qa: number; qb: number }) {
  const [t, lado] =
    qa > 0 && qb === 0
      ? ["só em A", "a"]
      : qb > 0 && qa === 0
        ? ["só em B", "b"]
        : qa === qb
          ? ["igual", ""]
          : qa > qb
            ? [`+${qa - qb} em A`, "a"]
            : [`+${qb - qa} em B`, "b"];
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
        lado === "a"
          ? "bg-primary/12 text-foreground"
          : lado === "b"
            ? "bg-[color-mix(in_srgb,var(--cor-anilheiro,#3F8058)_18%,transparent)] text-foreground"
            : "bg-muted text-muted-foreground"
      }`}
    >
      {t}
    </span>
  );
}

/** Quantidade de um lado; onde grava, vira + / − ao passar o mouse (ou com foco). */
function Qtd({
  v,
  cor,
  letra,
  onMudar,
  nome,
}: {
  v: number;
  cor?: string;
  letra: string;
  onMudar?: (n: number) => void;
  nome: string;
}) {
  const numero = (
    <span
      className={`font-display text-[16px] font-extrabold tabular-nums ${v ? "" : "text-muted-foreground/50"}`}
      style={v && cor ? { color: cor } : undefined}
    >
      {v || "—"}
    </span>
  );
  if (!onMudar) return <span className="w-[92px] shrink-0 text-center">{numero}</span>;
  const botao =
    "size-7 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted";
  return (
    <span className="group/q flex w-[92px] shrink-0 items-center justify-center gap-1">
      <button
        type="button"
        aria-label={`Diminuir ${nome} em ${letra}`}
        disabled={!v}
        onClick={() => onMudar(v - 1)}
        className={`${botao} hidden group-hover/q:flex group-focus-within/q:flex disabled:opacity-30`}
      >
        <Minus className="size-3.5" />
      </button>
      <span className="min-w-6 text-center">{numero}</span>
      <button
        type="button"
        aria-label={`Aumentar ${nome} em ${letra}`}
        onClick={() => onMudar(v + 1)}
        className={`${botao} hidden group-hover/q:flex group-focus-within/q:flex`}
      >
        <Plus className="size-3.5" />
      </button>
    </span>
  );
}

function CabColunas() {
  return (
    <div className="flex items-center gap-3 px-3 pb-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
      <span className="flex-1">máquina</span>
      <span className="w-[92px] text-center">A</span>
      <span className="w-[92px] text-center" style={{ color: COR_B }}>
        B
      </span>
      <span className="w-[86px] text-right">diferença</span>
    </div>
  );
}

function Aba({
  setor,
  a,
  b,
  primeiro,
}: {
  setor: string;
  a: number;
  b: number;
  primeiro: boolean;
}) {
  return (
    <div className={`flex items-end border-b-2 border-primary ${primeiro ? "mt-2" : "mt-10"} mb-4`}>
      <span className="rounded-t-md bg-primary px-4 pb-1.5 pt-2 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground">
        {SETOR_LABEL[setor] ?? setor}
      </span>
      <span className="ml-auto pb-1.5 text-[12px] font-bold tabular-nums">
        A {a} · <span style={{ color: COR_B }}>B {b}</span>
      </span>
    </div>
  );
}

function PorMarca({
  linhas,
  todas,
  fotos,
  onAbrir,
  editar,
}: {
  linhas: Linha[];
  todas: Linha[];
  fotos: boolean;
  onAbrir: (chave: string) => void;
  editar: Editar;
}) {
  const grupos = useMemo(() => {
    const m = new Map<string, { setor: string; marca: string; linha: string; itens: Linha[] }>();
    for (const l of linhas) {
      const e = l.equip;
      const k = `${e.setor}|${e.marca}|${e.linha}`;
      if (!m.has(k)) m.set(k, { setor: e.setor, marca: e.marca, linha: e.linha, itens: [] });
      m.get(k)!.itens.push(l);
    }
    const gs = [...m.values()].sort(
      (x, y) =>
        ordemSetor(x.setor) - ordemSetor(y.setor) ||
        x.marca.localeCompare(y.marca, "pt-BR") ||
        x.linha.localeCompare(y.linha, "pt-BR"),
    );
    for (const g of gs) g.itens.sort((x, y) => x.equip.nome.localeCompare(y.equip.nome, "pt-BR"));
    return gs;
  }, [linhas]);

  if (grupos.length === 0) return <Vazio />;

  const soma = (xs: Linha[], k: "qa" | "qb") => xs.reduce((t, x) => t + x[k], 0);
  return (
    <div className="flex flex-col">
      {grupos.map((g, gi) => {
        const novoTipo = gi === 0 || grupos[gi - 1].setor !== g.setor;
        const novaMarca = novoTipo || grupos[gi - 1].marca !== g.marca;
        const doTipo = todas.filter((l) => l.equip.setor === g.setor);
        const daMarca = doTipo.filter((l) => l.equip.marca === g.marca);
        return (
          <section key={`${g.setor}|${g.marca}|${g.linha}`}>
            {novoTipo && (
              <Aba
                setor={g.setor}
                a={soma(doTipo, "qa")}
                b={soma(doTipo, "qb")}
                primeiro={gi === 0}
              />
            )}
            {novaMarca && (
              <div className={`flex items-center gap-3 ${novoTipo ? "" : "mt-7"} mb-1`}>
                {temLogo(g.marca) ? (
                  <span className="flex h-9 items-center">
                    <LogoMarca
                      marca={g.marca}
                      espaco={{ area: 2400, larguraMax: 150, alturaMax: 34 }}
                    />
                  </span>
                ) : (
                  <span className="font-display text-[17px] font-bold">{g.marca}</span>
                )}
                <span className="ml-auto text-[12px] font-bold tabular-nums">
                  A {soma(daMarca, "qa")} ·{" "}
                  <span style={{ color: COR_B }}>B {soma(daMarca, "qb")}</span>
                </span>
              </div>
            )}
            <div className="ml-2 border-l-2 border-border pl-4 pb-3">
              <div className="pt-1.5 pb-1 font-display text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {g.linha}
              </div>
              <CabColunas />
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {g.itens.map((l) => (
                  <li
                    key={l.chave}
                    className="flex items-center gap-3 px-3 py-2.5"
                    style={{
                      boxShadow:
                        l.qa && !l.qb
                          ? `inset 4px 0 0 ${COR_A}`
                          : l.qb && !l.qa
                            ? `inset 4px 0 0 ${COR_B}`
                            : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onAbrir(l.chave)}
                      aria-label={`Ver ficha de ${l.equip.nome}`}
                      className="group flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {fotos && (
                        <EquipFoto
                          equip={l.equip}
                          className="size-12 shrink-0 rounded-md"
                          plateTextClass="text-[9px]"
                        />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold group-hover:underline underline-offset-2">
                          {l.equip.nome}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {[l.equip.codigo, l.medida ?? "sem medida"].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                    <Qtd
                      v={l.qa}
                      letra="A"
                      nome={l.equip.nome}
                      onMudar={editar.a ? (n) => editar.a!(l.equip, n) : undefined}
                    />
                    <Qtd
                      v={l.qb}
                      cor={COR_B}
                      letra="B"
                      nome={l.equip.nome}
                      onMudar={editar.b ? (n) => editar.b!(l.equip, n) : undefined}
                    />
                    <span className="flex w-[86px] justify-end">
                      <Selo qa={l.qa} qb={l.qb} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Vazio() {
  return (
    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      Nada neste filtro.
    </div>
  );
}
