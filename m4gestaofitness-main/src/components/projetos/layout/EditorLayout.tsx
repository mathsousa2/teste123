// M4 Layout — o editor de máquinas dos projetos (Gustavo, 18/10): o painel, os atalhos, o menu do
// botão direito e os layouts salvos no banco (`proj_layouts`, migration 0072). A cena 3D
// (src/components/projetos/merces/subsolo/cena.ts) faz seleção, arrasto, ímã, laço e carimbo; aqui
// fica o que é tela. As ferramentas vêm do editor de mapa do M4 Zelo
// (src/routes/care.equipamentos.tsx) — copiar/colar, laço, setas, R, Delete, ímã, grade, trocar de
// lugar, travar, menu — mais alinhar/distribuir/fileira, folga de uso, obstáculos e desfazer em tudo.

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { Plus, Repeat2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { AcaoLayout, AjustesLayout, Cena, PavimentoLayout } from "@/components/projetos/merces/subsolo/cena";
import type { Planta } from "@/lib/projetos/mercesSubsolo";
import {
  MODELOS,
  PISOS,
  avaliar,
  doCatalogo,
  folgas,
  layoutInicial,
  modeloCaixa,
  modeloDe,
  modeloDoProduto,
  paraCare,
  registrarCatalogo,
  resumo,
  type Alinhamento,
  type Item,
  type ModeloMaquina,
  type Piso,
  type ProdutoCatalogo3d,
} from "@/lib/projetos/layoutMaquinas";
import { BALDE_MODELOS_3D, modelo3dEmbarcado } from "@/lib/care/modelo3d";
import { fetchPatioCatalog, type CatalogEquip } from "@/lib/tools/patioCatalog";
import { CatalogoLayout, LINHA_TESTE, type Contagem } from "@/components/projetos/layout/CatalogoLayout";

const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";
const SECAO = "rounded-2xl border border-border bg-card p-4";
const num = (n: number) =>
  Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";

/**
 * Código e foto (as do próprio site, que o convidado também vê) dos modelos do teste que existem no
 * catálogo do Care. Cardio da Life Fitness não está no Care; a abdutora (SS-HAB) não tem foto.
 */
const DO_CARE: Record<string, [string, string | null]> = {
  "leg-press": ["SS-LP", "/care/fotos/ss-lp.webp"],
  "leg-curl": ["SS-SLC", "/care/fotos/ss-slc.webp"],
  "leg-extension": ["SS-LE", "/care/fotos/ss-le.webp"],
  pulldown: ["SS-PD", "/care/fotos/ss-pd.webp"],
  abdutora: ["SS-HAB", null],
  "supino-iso": ["IL-HBP", "/care/fotos/il-hbp.webp"],
  banco: ["LBR-MA", "/care/fotos/lbr-ma.webp"],
  "rack-halteres": ["LBR-D2", "/care/fotos/lbr-d2.webp"],
};
/** Os modelos do teste no formato do Pátio, para a gaveta: entram na marca deles, linha «Do teste». */
const ENTRADAS_TESTE: CatalogEquip[] = MODELOS.map((m) => ({
  key: m.k,
  origem: "care",
  id: m.k,
  nome: m.nome,
  marca: m.marca,
  linha: LINHA_TESTE,
  codigo: DO_CARE[m.k]?.[0] ?? null,
  setor: m.zona === "cardio" ? "cardio" : m.zona === "peso livre" ? "peso_livre" : "musculacao",
  comprimento_cm: Math.round(m.comprimento * 100),
  largura_cm: Math.round(m.largura * 100),
  photo_url: DO_CARE[m.k]?.[1] ?? null,
  grupos: [],
}));
const CHAVE_RECENTES = "m4-layout:recentes";

type LayoutSalvo = { id: string; nome: string; status: string; itens: Item[]; updated_at: string };
const STATUS: Record<string, string> = { rascunho: "Rascunho", proposta: "Proposta", aprovado: "Aprovado" };

function baixarArquivo(nome: string, texto: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function useEditorLayout({
  projeto,
  versao,
  planta,
  cena,
  convidado,
  dono,
  aoEditar,
}: {
  projeto: string;
  versao: string;
  planta: Planta;
  cena: RefObject<Cena | null>;
  convidado: boolean;
  /** só o dono dos projetos edita, salva e aprova layouts (Gustavo, 25/10: «só eu posso editar os
   *  layouts nos projetos»); os outros veem. O banco confere de novo (0085). */
  dono: boolean;
  /** ao entrar no modo de edição (a tela tira a cobertura e as fachadas da frente) */
  aoEditar?: () => void;
}) {
  const chaveLocal = `m4-layout:${projeto}:${versao}`;
  // por ref (26/10): a cena chama o aoCriar do primeiro render, quando o «dono» ainda é false (a
  // sessão chega depois) — lia o layout de teste por cima do salvo e a mudança seguinte o gravava
  const donoRef = useRef(dono);
  donoRef.current = dono;
  const lerLocal = (): Item[] => {
    // quem não é o dono vê o layout de teste, não o que tenha mexido no navegador antes da trava
    if (!donoRef.current) return layoutInicial(planta);
    try {
      const t = window.localStorage.getItem(chaveLocal);
      if (t) return JSON.parse(t) as Item[];
    } catch {
      /* sem armazenamento: volta ao layout de teste */
    }
    return layoutInicial(planta);
  };
  const [itens, setItens] = useState<Item[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [editando, setEditando] = useState(false);
  const [ajustes, setAjustes] = useState<AjustesLayout>({ grade: false, ima: true, travar: false, folga: false });
  const [hist, setHist] = useState({ desfazer: false, refazer: false });
  const [aoVivo, setAoVivo] = useState<ReturnType<typeof folgas> | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number; preso: boolean } | null>(null);
  const [pisoNovo, setPisoNovo] = useState<Piso>("terreo");
  // o pavimento em edição (19/10): entra no térreo, com o mezanino escondido
  const [pavimento, setPavimento] = useState<PavimentoLayout>("terreo");
  const pavimentoRef = useRef(pavimento);
  pavimentoRef.current = pavimento;
  const [vao, setVao] = useState("0,60");
  const [giroFileira, setGiroFileira] = useState("180");
  const [plantaReta, setPlantaReta] = useState(false);
  const [salvos, setSalvos] = useState<LayoutSalvo[] | null>(null);
  const [atual, setAtual] = useState<LayoutSalvo | null>(null);
  const [nomeNovo, setNomeNovo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const editandoRef = useRef(editando);
  editandoRef.current = editando;
  const itensRef = useRef(itens);
  itensRef.current = itens;
  // Catálogo do Care: os produtos com modelo 3D (0073/0074). null = ainda não leu ou não pôde ler.
  const [catalogo, setCatalogo] = useState<ModeloMaquina[] | null>(null);
  // a gaveta de máquinas (19/10): o catálogo inteiro do Pátio — Care + equipamentos próprios. Quem
  // tem 3D entra com o arquivo; quem só tem medida entra como caixa (modeloCaixa).
  const [gaveta, setGaveta] = useState<"adicionar" | "trocar" | null>(null);
  const [recentes, setRecentes] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem(CHAVE_RECENTES) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const [aColocar, setAColocar] = useState<string | null>(null);
  // criativo com o mouse preso (24/10): a mira no centro e a barra de itens do Minecraft — a mão vazia
  // seleciona e carrega máquinas; com um modelo na mão, cada clique no piso coloca um
  const [mira, setMira] = useState<{ ativa: boolean; id: string | null; k: string | null; dist: number }>({
    ativa: false,
    id: null,
    k: null,
    dist: 0,
  });
  const [mao, setMao] = useState(0);
  const patio = useQuery({
    queryKey: ["patio", "catalogo"],
    queryFn: fetchPatioCatalog,
    enabled: !convidado,
    staleTime: 5 * 60 * 1000,
  });

  const guardarLocal = (lista: Item[]) => {
    setItens(lista);
    try {
      window.localStorage.setItem(chaveLocal, JSON.stringify(lista));
    } catch {
      /* sem armazenamento: o layout vale só nesta aba */
    }
  };
  const L = () => cena.current?.layout;
  const agir = (a: AcaoLayout) => L()?.acao(a);

  /** As opções que a tela passa para criarCena. */
  const opcoes = {
    aoMudarLayout: (lista: Item[], s: string[]) => {
      guardarLocal(lista);
      setSel(s);
    },
    aoArrastar: setAoVivo,
    aoMenu: (m: { id: string; x: number; y: number; preso: boolean }) => setMenu(m),
    aoHistorico: setHist,
    aoAviso: (t: string) => toast(t),
    aoPavimento: setPavimento,
    aoMira: setMira,
    aoRoda: (passo: number) => setMao((i) => (i + passo + barraRef.current.length) % barraRef.current.length),
    aoSegurar: () => setMao(0),
  };
  /** Chamado quando a cena (re)nasce — troca de versão inclusive. */
  const aoCriar = (c: Cena) => {
    const inicial = lerLocal();
    setItens(inicial);
    setSel([]);
    setAtual(null);
    c.layout.definir(inicial);
    c.layout.ajustes(ajustes);
    c.layout.pavimento(pavimentoRef.current);
    c.layout.editar(editandoRef.current);
  };

  useEffect(() => {
    L()?.editar(editando);
    if (!editando) {
      setSel([]);
      setMenu(null);
      if (plantaReta) {
        setPlantaReta(false);
        cena.current?.plantaPrecisa(false);
      }
      return;
    }
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) || alvo.isContentEditable)) return;
      const cmd = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      const l = L();
      if (!l) return;
      if (cmd && k === "z" && !e.shiftKey) l.desfazer();
      else if (cmd && ((k === "z" && e.shiftKey) || k === "y")) l.refazer();
      else if (cmd && k === "c") {
        const n = l.copiar();
        if (n) toast(`${n} máquina${n > 1 ? "s" : ""} copiada${n > 1 ? "s" : ""}`);
      } else if (cmd && k === "v") l.colar();
      else if (cmd && k === "d") agir({ tipo: "duplicar" });
      else if (cmd && k === "a") l.selecionarTudo();
      else if (!cmd && k === "r") agir({ tipo: "girar", graus: e.shiftKey ? 15 : 90 });
      else if (!cmd && (k === "1" || k === "2" || k === "3")) setPavimento(k === "1" ? "terreo" : k === "2" ? "mezanino" : "ambos");
      else if (k === "delete" || k === "backspace") agir({ tipo: "remover" });
      else if (k === "escape") {
        setMenu(null);
        l.cancelar();
      } else if (k.startsWith("arrow")) {
        const p = e.shiftKey ? 0.25 : 0.05;
        // a seta para cima anda para o fundo (y cresce para longe da rua)
        const d: Record<string, [number, number]> = {
          arrowleft: [-p, 0],
          arrowright: [p, 0],
          arrowup: [0, p],
          arrowdown: [0, -p],
        };
        l.mover(...d[k]);
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editando]);

  // a sessão chega depois da cena: virou dono, lê o layout do navegador; deixou de ser, sai da edição
  useEffect(() => {
    if (!dono) setEditando(false);
    const l = L();
    if (!l || atual) return;
    const lista = lerLocal();
    setItens(lista);
    l.definir(lista);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dono]);

  useEffect(() => {
    L()?.pavimento(pavimento);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pavimento]);

  useEffect(() => {
    L()?.ajustes(ajustes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ajustes]);

  /* ---------- banco: o catálogo do Care com modelo 3D ---------- */
  useEffect(() => {
    if (convidado) return;
    let vivo = true;
    void (async () => {
      const { data, error } = await (supabase as any)
        .from("care_products")
        .select("id, name, manufacturer_code, sector, load_type, cardio_tipo, length_cm, width_cm, height_cm, model_3d_url, care_brands(name)")
        .not("model_3d_url", "is", null)
        .order("name");
      if (error || !vivo) return;
      type Linha = Omit<ProdutoCatalogo3d, "marca"> & { model_3d_url: string; care_brands: { name: string } | null };
      const linhas = (data ?? []) as Linha[];
      // os enviados pela ficha ficam no balde privado: assina por 1 h (os oficiais vêm do site)
      const doBalde = linhas.map((l) => l.model_3d_url).filter((u) => !modelo3dEmbarcado(u));
      const assinadas = new Map<string, string>();
      if (doBalde.length) {
        const r = await supabase.storage.from(BALDE_MODELOS_3D).createSignedUrls(doBalde, 3600);
        for (const a of r.data ?? []) if (a.path && a.signedUrl) assinadas.set(a.path, a.signedUrl);
      }
      if (!vivo) return;
      const ms = linhas
        .map((l) => {
          const arquivo = modelo3dEmbarcado(l.model_3d_url) ? l.model_3d_url : assinadas.get(l.model_3d_url);
          return arquivo ? modeloDoProduto({ ...l, marca: l.care_brands?.name ?? null }, arquivo) : null;
        })
        .filter((m): m is ModeloMaquina => !!m);
      setCatalogo(ms);
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convidado]);
  // o 3D primeiro; o resto do catálogo do Pátio com medida vira caixa
  const modelosGaveta = useMemo(() => {
    const m = new Map<string, ModeloMaquina>(MODELOS.map((x) => [x.k, x]));
    for (const x of catalogo ?? []) m.set(x.k, x);
    for (const e of patio.data ?? []) {
      if (m.has(e.key)) continue;
      const c = modeloCaixa(e);
      if (c) m.set(e.key, c);
    }
    return m;
  }, [catalogo, patio.data]);
  const entradas = useMemo(() => [...ENTRADAS_TESTE, ...(patio.data ?? [])], [patio.data]);
  useEffect(() => {
    registrarCatalogo([...modelosGaveta.values()].filter((m) => doCatalogo(m.k)));
    // um layout salvo com máquinas do catálogo, aberto antes desta leitura, desenha-se de novo agora
    const l = L();
    if (l && itensRef.current.some((i) => doCatalogo(i.k))) l.definir(itensRef.current, sel);
    // equipamento próprio recém-criado: assim que o modelo dele existe, entra no modo de colocar
    if (aColocar && modelosGaveta.has(aColocar)) {
      L()?.posicionar(aColocar, pisoNovo);
      setAColocar(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelosGaveta]);
  const contagem = useMemo(() => {
    const c: Contagem = new Map();
    for (const i of itens) {
      const q = c.get(i.k) ?? { terreo: 0, mezanino: 0 };
      q[i.piso] += 1;
      c.set(i.k, q);
    }
    return c;
  }, [itens]);
  /** `p`: o pavimento da sub-aba de «Neste layout» onde a máquina foi clicada */
  const escolher = (k: string, p?: Piso) => {
    if (p) setPisoNovo(p);
    if (gaveta === "trocar") agir({ tipo: "substituir", k });
    else L()?.posicionar(k, p ?? pisoNovo);
    setGaveta(null);
    const novos = [k, ...recentes.filter((x) => x !== k)].slice(0, 12);
    setRecentes(novos);
    try {
      window.localStorage.setItem(CHAVE_RECENTES, JSON.stringify(novos));
    } catch {
      /* sem armazenamento: os recentes valem só nesta aba */
    }
  };

  /* ---------- banco: proj_layouts ---------- */
  const carregarSalvos = async () => {
    if (convidado) return;
    const { data, error } = await supabase
      .from("proj_layouts")
      .select("id, nome, status, itens, updated_at")
      .eq("projeto", projeto)
      .eq("versao", versao)
      .order("updated_at", { ascending: false });
    if (error) {
      setSalvos(null);
      return;
    }
    setSalvos((data ?? []).map((d) => ({ ...d, itens: d.itens as unknown as Item[] })));
  };
  useEffect(() => {
    void carregarSalvos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projeto, versao, convidado]);

  const abrirSalvo = (id: string) => {
    const s = salvos?.find((x) => x.id === id);
    if (!s) return;
    setAtual(s);
    guardarLocal(s.itens);
    setSel([]);
    L()?.definir(s.itens);
  };
  const salvar = async (comoNovo: boolean) => {
    const nome = (comoNovo || !atual ? nomeNovo.trim() : atual.nome) || `Layout ${new Date().toLocaleDateString("pt-BR")}`;
    setOcupado(true);
    const corpo = { itens: itens as unknown as Json, nome, updated_at: new Date().toISOString() };
    const r =
      atual && !comoNovo
        ? await supabase.from("proj_layouts").update(corpo).eq("id", atual.id).select("id, nome, status, itens, updated_at").single()
        : await supabase
            .from("proj_layouts")
            .insert({ ...corpo, projeto, versao, status: "rascunho" })
            .select("id, nome, status, itens, updated_at")
            .single();
    setOcupado(false);
    if (r.error || !r.data) {
      toast.error(`Não deu para salvar: ${r.error?.message ?? "sem resposta"}`);
      return;
    }
    setAtual({ ...r.data, itens: r.data.itens as unknown as Item[] });
    setNomeNovo("");
    toast.success(`«${nome}» salvo`);
    void carregarSalvos();
  };
  const mudarStatus = async (status: "proposta" | "aprovado" | "rascunho") => {
    if (!atual) return;
    setOcupado(true);
    const extra =
      status === "aprovado"
        ? { aprovado_em: new Date().toISOString(), aprovado_por: (await supabase.auth.getSession()).data.session?.user.id ?? null }
        : {};
    const { error } = await supabase.from("proj_layouts").update({ status, ...extra }).eq("id", atual.id);
    setOcupado(false);
    if (error) {
      toast.error(`Não deu: ${error.message}`);
      return;
    }
    setAtual({ ...atual, status });
    toast.success(status === "aprovado" ? "Layout aprovado" : status === "proposta" ? "Enviado para aprovação" : "Voltou a rascunho");
    void carregarSalvos();
  };
  const excluir = async () => {
    if (!atual || !confirm(`Excluir o layout «${atual.nome}»?`)) return;
    const { error } = await supabase.from("proj_layouts").delete().eq("id", atual.id);
    if (error) {
      toast.error(`Não deu para excluir: ${error.message}`);
      return;
    }
    setAtual(null);
    void carregarSalvos();
  };

  /* ---------- números ---------- */
  const av = avaliar(itens, planta, ajustes.folga);
  const problemas = {
    colide: [...av.values()].filter((a) => a.colide).length,
    fora: [...av.values()].filter((a) => a.fora).length,
    obstaculo: [...av.values()].filter((a) => a.obstaculo).length,
    folga: [...av.values()].filter((a) => a.folga).length,
  };
  const selItens = itens.filter((i) => sel.includes(i.id));
  const um = selItens.length === 1 ? selItens[0] : null;
  const vaosUm = um ? folgas(um, itens, planta) : null;

  const btn = "h-7 text-[12px] px-2";
  const alinhamentos: { k: Alinhamento; t: string }[] = [
    { k: "esquerda", t: "Esquerda" },
    { k: "centro-x", t: "Centro ↔" },
    { k: "direita", t: "Direita" },
    { k: "frente", t: "Frente" },
    { k: "centro-y", t: "Centro ↕" },
    { k: "fundo", t: "Fundo" },
  ];

  const painel = (
    <section className={cn(SECAO, "space-y-2")}>
      <div className="flex items-center justify-between gap-2">
        <div className={ROTULO}>Layout · máquinas</div>
        {dono && (
          <Button
            variant={editando ? "default" : "outline"}
            size="sm"
            aria-pressed={editando}
            className="font-semibold text-[12px] h-7"
            onClick={() =>
              setEditando((e) => {
                if (!e) aoEditar?.();
                return !e;
              })
            }
          >
            {editando ? "Concluir" : "Editar layout"}
          </Button>
        )}
      </div>
      <dl className="space-y-1 text-[12px]">
        {resumo(itens).map((r) => (
          <div key={r.k} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground font-semibold">{r.nome}</dt>
            <dd className="font-mono tabular-nums font-semibold whitespace-nowrap">
              {r.n} · {num(r.area)} m²{ajustes.folga ? ` · uso ${num(r.areaUso)}` : ""}
            </dd>
          </div>
        ))}
        {Object.entries({
          colide: "Encostando noutra",
          fora: "Fora do pavimento",
          obstaculo: "Em cima de obstáculo",
          folga: "Invadindo a folga",
        }).map(([k, t]) =>
          problemas[k as keyof typeof problemas] > 0 ? (
            <div key={k} className="flex items-baseline justify-between gap-3" style={{ color: "var(--warning)" }}>
              <dt className="font-semibold">{t}</dt>
              <dd className="font-mono tabular-nums font-semibold">{problemas[k as keyof typeof problemas]}</dd>
            </div>
          ) : null,
        )}
      </dl>

      {dono && editando && (
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <div className={ROTULO}>Editando</div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Pavimento em edição">
              {(
                [
                  ["terreo", "Térreo", "1"],
                  ["mezanino", "Mezanino", "2"],
                  ["ambos", "Ambos", "3"],
                ] as [PavimentoLayout, string, string][]
              ).map(([k, t, tecla]) => (
                <Button
                  key={k}
                  variant={pavimento === k ? "secondary" : "outline"}
                  size="sm"
                  className={btn}
                  aria-pressed={pavimento === k}
                  title={`Tecla ${tecla}`}
                  onClick={() => setPavimento(k)}
                >
                  {t}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
            {(
              [
                ["grade", "Grade 25 cm"],
                ["ima", "Ímã e guias"],
                ["travar", "Travar (volta)"],
                ["folga", "Folga de uso"],
              ] as [keyof AjustesLayout, string][]
            ).map(([k, t]) => (
              <label key={k} className="flex items-center gap-2 text-[12px] font-semibold cursor-pointer">
                <Checkbox checked={ajustes[k]} onCheckedChange={(v) => setAjustes((a) => ({ ...a, [k]: v === true }))} />
                {t}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Button variant="outline" size="sm" className={btn} disabled={!hist.desfazer} onClick={() => L()?.desfazer()} title="⌘/Ctrl+Z">
              Desfazer
            </Button>
            <Button variant="outline" size="sm" className={btn} disabled={!hist.refazer} onClick={() => L()?.refazer()} title="⌘/Ctrl+Shift+Z">
              Refazer
            </Button>
            <Button
              variant={plantaReta ? "secondary" : "outline"}
              size="sm"
              className={btn}
              aria-pressed={plantaReta}
              onClick={() => {
                cena.current?.plantaPrecisa(!plantaReta);
                setPlantaReta(!plantaReta);
              }}
            >
              Planta reta
            </Button>
          </div>

          {aoVivo && (
            <div className="rounded-xl bg-background/40 p-2 text-[11px] font-semibold">
              <div className={ROTULO}>Vão livre (ao vivo)</div>
              <div className="font-mono tabular-nums">
                ← {num(aoVivo.esquerda)} · → {num(aoVivo.direita)} · rua {num(aoVivo.frente)} · fundo {num(aoVivo.fundo)}
              </div>
            </div>
          )}

          {selItens.length > 0 ? (
            <div className="space-y-2 rounded-xl bg-background/40 p-2.5">
              <div className="text-[12px] font-semibold leading-tight">
                {um ? modeloDe(um.k)?.nome : `${selItens.length} máquinas selecionadas`}
                {um && (
                  <span className="block font-mono tabular-nums text-[11px] text-muted-foreground">
                    x {num(um.x)} · y {num(um.y)} · {um.giro}°
                  </span>
                )}
                {vaosUm && !aoVivo && (
                  <span className="block font-mono tabular-nums text-[11px] text-muted-foreground">
                    vão ← {num(vaosUm.esquerda)} · → {num(vaosUm.direita)} · rua {num(vaosUm.frente)} · fundo {num(vaosUm.fundo)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[-15, 15, 90, 180].map((g) => (
                  <Button key={g} variant="outline" size="sm" className={btn} onClick={() => agir({ tipo: "girar", graus: g })}>
                    {g > 0 ? `+${g}°` : `${g}°`}
                  </Button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PISOS.map((p) => (
                  <Button
                    key={p.k}
                    variant={selItens.every((i) => i.piso === p.k) ? "secondary" : "outline"}
                    size="sm"
                    className={btn}
                    onClick={() => agir({ tipo: "piso", piso: p.k })}
                  >
                    {p.nome}
                  </Button>
                ))}
                <Button variant="outline" size="sm" className={btn} onClick={() => agir({ tipo: "duplicar" })} title="⌘/Ctrl+D">
                  Duplicar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className={btn}
                  onClick={() => {
                    const n = L()?.copiar() ?? 0;
                    if (n) toast(`${n} copiada${n > 1 ? "s" : ""} · ⌘/Ctrl+V cola`);
                  }}
                  title="⌘/Ctrl+C"
                >
                  Copiar
                </Button>
              </div>
              <Button variant="outline" size="sm" className={cn(btn, "w-full gap-1.5")} onClick={() => setGaveta("trocar")}>
                <Repeat2 className="size-3.5" /> Trocar modelo{selItens.length > 1 ? ` das ${selItens.length}` : ""}
              </Button>
              {selItens.length >= 2 && (
                <div className="space-y-1.5 pt-1">
                  <div className={ROTULO}>Alinhar</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {alinhamentos.map((a) => (
                      <Button key={a.k} variant="outline" size="sm" className={btn} onClick={() => agir({ tipo: "alinhar", como: a.k })}>
                        {a.t}
                      </Button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button variant="outline" size="sm" className={btn} disabled={selItens.length < 3} onClick={() => agir({ tipo: "distribuir", eixo: "x" })}>
                      Distribuir ↔
                    </Button>
                    <Button variant="outline" size="sm" className={btn} disabled={selItens.length < 3} onClick={() => agir({ tipo: "distribuir", eixo: "y" })}>
                      Distribuir ↕
                    </Button>
                  </div>
                  <div className={cn(ROTULO, "pt-1")}>Fileira</div>
                  <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center">
                    <Input
                      value={vao}
                      onChange={(e) => setVao(e.target.value)}
                      className="h-7 text-[12px] font-mono tabular-nums"
                      aria-label="Vão entre as máquinas (m)"
                      title="Vão entre as máquinas (m)"
                    />
                    <Select value={giroFileira} onValueChange={setGiroFileira}>
                      <SelectTrigger className="h-7 text-[12px]" aria-label="Para onde olham">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="180" className="text-[12px]">olhando a rua</SelectItem>
                        <SelectItem value="0" className="text-[12px]">olhando o fundo</SelectItem>
                        <SelectItem value="90" className="text-[12px]">de lado (90°)</SelectItem>
                        <SelectItem value="270" className="text-[12px]">de lado (270°)</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="sm"
                      className={btn}
                      onClick={() => {
                        const v = Number(vao.replace(",", "."));
                        if (!Number.isFinite(v) || v < 0) return toast.error("Vão inválido");
                        agir({ tipo: "fileira", vao: v, giro: Number(giroFileira) });
                      }}
                    >
                      Montar
                    </Button>
                  </div>
                </div>
              )}
              <Button variant="ghost" size="sm" className={cn(btn, "w-full")} onClick={() => agir({ tipo: "remover" })} title="Delete">
                Remover {selItens.length > 1 ? `as ${selItens.length}` : ""}
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">Nenhuma máquina selecionada.</p>
          )}

          <button
            type="button"
            onClick={() => setGaveta("adicionar")}
            className="group w-full rounded-xl bg-foreground text-background px-3.5 py-3 text-left flex items-center gap-3 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <span className="size-8 rounded-lg bg-background/10 flex items-center justify-center shrink-0">
              <Plus className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-display font-extrabold text-[14px] leading-tight tracking-tight">Adicionar máquina</span>
              <span className="block text-[11px] opacity-70">
                {patio.data ? `${entradas.length} modelos · marcas, linhas e filtros` : convidado ? `${MODELOS.length} modelos do teste` : "Catálogo do Pátio"}
              </span>
            </span>
          </button>
          <p className="text-[11px] text-muted-foreground leading-snug">
            Clique seleciona · Shift+clique soma · Shift+arrastar no vazio faz o laço · arraste para mover · soltar uma em cima da
            outra troca de lugar · o anel em volta da selecionada gira (arraste a alça ou o trilho; de 15 em 15°, Shift de 1 em 1°) · botão direito abre o menu. Teclas: R gira 90° (Shift+R 15°) · 1/2/3 térreo, mezanino, ambos · setas 5 cm (Shift 25 cm) ·
            ⌘/Ctrl+C, V, D, A, Z · Delete · Esc.
          </p>
          <Button
            variant="ghost"
            size="sm"
            className={cn(btn, "w-full")}
            onClick={() => {
              const lista = layoutInicial(planta);
              guardarLocal(lista);
              setAtual(null);
              L()?.definir(lista);
            }}
          >
            Voltar ao layout de teste
          </Button>
        </div>
      )}

      {/* layouts salvos no banco (quem tem conta); o convidado fica com o do navegador */}
      {!convidado && (
        <div className="space-y-1.5 pt-2">
          <div className={ROTULO}>Layouts salvos</div>
          {salvos === null ? (
            <p className="text-[11px] text-muted-foreground">Não deu para ler os layouts salvos.</p>
          ) : (
            <Select value={atual?.id ?? ""} onValueChange={abrirSalvo}>
              <SelectTrigger className="h-7 text-[12px]">
                <SelectValue placeholder={salvos.length ? "Abrir um layout…" : "Nenhum layout salvo"} />
              </SelectTrigger>
              <SelectContent>
                {salvos.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-[12px]">
                    {s.nome} · {STATUS[s.status] ?? s.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {atual && (
            <div className="text-[11px] text-muted-foreground">
              Aberto: <span className="text-foreground font-semibold">{atual.nome}</span> · {STATUS[atual.status] ?? atual.status}
            </div>
          )}
          {dono && (
            <div className="grid grid-cols-[1fr_auto] gap-1.5">
              <Input
                value={nomeNovo}
                onChange={(e) => setNomeNovo(e.target.value)}
                placeholder={atual ? "Nome para salvar como novo" : "Nome do layout"}
                className="h-7 text-[12px]"
              />
              <Button variant="outline" size="sm" className={btn} disabled={ocupado} onClick={() => void salvar(true)}>
                Salvar novo
              </Button>
            </div>
          )}
          {dono && atual && (
            <div className="grid grid-cols-2 gap-1.5">
              <Button variant="outline" size="sm" className={btn} disabled={ocupado || atual.status === "aprovado"} onClick={() => void salvar(false)}>
                Salvar
              </Button>
              {atual.status === "rascunho" && (
                <Button variant="outline" size="sm" className={btn} disabled={ocupado} onClick={() => void mudarStatus("proposta")}>
                  Propor
                </Button>
              )}
              {dono && atual.status !== "aprovado" && (
                <Button variant="outline" size="sm" className={btn} disabled={ocupado} onClick={() => void mudarStatus("aprovado")}>
                  Aprovar
                </Button>
              )}
              {dono && atual.status === "aprovado" && (
                <Button variant="outline" size="sm" className={btn} disabled={ocupado} onClick={() => void mudarStatus("rascunho")}>
                  Reabrir
                </Button>
              )}
              <Button variant="ghost" size="sm" className={btn} disabled={ocupado} onClick={() => void excluir()}>
                Excluir
              </Button>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <Button
          variant="ghost"
          size="sm"
          className={btn}
          onClick={() =>
            baixarArquivo(
              `${projeto}-${versao}-layout-care.json`,
              JSON.stringify({ projeto, versao, origem: "canto esquerdo da testada; unidade do Care = 10 cm", maquinas: paraCare(itens) }, null, 2),
              "application/json",
            )
          }
          title="No formato do mapa do M4 Zelo (map_x/map_y em unidades de 10 cm, giro e andar)"
        >
          Exportar p/ M4 Zelo
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={btn}
          onClick={() => {
            const linhas = [
              "modelo;marca;piso;x_m;y_m;giro;largura_m;comprimento_m",
              ...itens.map((i) => {
                const m = modeloDe(i.k);
                return [m?.nome ?? i.k, m?.marca ?? "", i.piso, num(i.x), num(i.y), i.giro, num(m?.largura ?? NaN), num(m?.comprimento ?? NaN)].join(";");
              }),
            ];
            baixarArquivo(`${projeto}-${versao}-layout.csv`, "﻿" + linhas.join("\n"), "text/csv");
          }}
        >
          Lista (CSV)
        </Button>
      </div>
    </section>
  );

  // menu do botão direito (como o do mapa do Care), no ponto do clique
  const menuSel = menu ? itens.find((i) => i.id === menu.id) : null;
  const fecharMenu = () => {
    if (menu?.preso) L()?.prender();
    setMenu(null);
  };
  const sobreposicao =
    menu && menuSel ? (
      // o contextmenu do próprio clique que abriu o menu cai nesta camada logo em seguida: só
      // impede o menu do navegador, não fecha (fechar é clique fora ou Esc). No criativo o menu
      // soltou o mouse: clicar numa opção ou fora prende de novo; Esc deixa solto
      <div className="fixed inset-0 z-50" onMouseDown={fecharMenu} onContextMenu={(e) => e.preventDefault()}>
        <div
          className="absolute min-w-[200px] rounded-xl border border-border bg-popover p-1 shadow-lg text-[12px] font-semibold"
          style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.min(menu.y, window.innerHeight - 320) }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
            {sel.length > 1 ? `${sel.length} máquinas` : modeloDe(menuSel.k)?.nome}
          </div>
          {(
            [
              ["Girar 90°", () => agir({ tipo: "girar", graus: 90 })],
              ["Girar 15°", () => agir({ tipo: "girar", graus: 15 })],
              ...PISOS.filter((p) => p.k !== menuSel.piso).map((p) => [`Mover para o ${p.nome.toLowerCase()}`, () => agir({ tipo: "piso", piso: p.k })] as const),
              ["Duplicar", () => agir({ tipo: "duplicar" })],
              [
                "Copiar",
                () => {
                  const n = L()?.copiar() ?? 0;
                  if (n) toast(`${n} copiada${n > 1 ? "s" : ""} · ⌘/Ctrl+V cola`);
                },
              ],
              ["Remover", () => agir({ tipo: "remover" })],
            ] as [string, () => void][]
          ).map(([t, f]) => (
            <button
              key={t}
              type="button"
              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-accent"
              onClick={() => {
                f();
                fecharMenu();
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    ) : null;

  const gavetaEl =
    editando && gaveta ? (
      <CatalogoLayout
        modo={gaveta}
        entradas={convidado ? ENTRADAS_TESTE : entradas}
        modelos={modelosGaveta}
        carregando={patio.isLoading}
        contagem={contagem}
        recentes={recentes}
        piso={pisoNovo}
        aoPiso={setPisoNovo}
        aoEscolher={escolher}
        aoFechar={() => setGaveta(null)}
        aoCriarProprio={
          convidado
            ? null
            : (key) => {
                setGaveta(null);
                setAColocar(key);
                void patio.refetch();
              }
        }
      />
    ) : null;

  // a barra: a mão vazia e as últimas 8 usadas que ainda existem no catálogo
  const barra = useMemo(
    () => [null, ...recentes.filter((k) => modelosGaveta.has(k)).slice(0, 8)] as (string | null)[],
    [recentes, modelosGaveta],
  );
  const barraRef = useRef(barra);
  barraRef.current = barra;
  useEffect(() => {
    if (!mira.ativa) return;
    L()?.segurar(barra[mao] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mao, mira.ativa]);
  const nomeDe = (k: string) => modelosGaveta.get(k)?.nome ?? modeloDe(k)?.nome ?? k;
  /** a mira, o que está sob ela e a barra — dentro da caixa do 3D */
  const hud = mira.ativa ? (
    <>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none flex flex-col items-center">
        <div
          className={cn(
            "text-2xl font-light leading-none mix-blend-difference",
            mira.id ? "text-[#f5a623] mix-blend-normal" : "text-white",
          )}
        >
          +
        </div>
      </div>
      {mira.k && (
        <div className="absolute left-1/2 top-1/2 mt-5 -translate-x-1/2 pointer-events-none rounded-md bg-card/90 px-2 py-1 text-[11px] font-semibold whitespace-nowrap">
          {nomeDe(mira.k)} · {mira.dist.toFixed(1).replace(".", ",")} m
          <span className="text-muted-foreground"> · clique pega · segure e arraste carrega · role gira</span>
        </div>
      )}
      <div className="absolute left-1/2 bottom-14 -translate-x-1/2 flex gap-1 rounded-lg bg-card/90 p-1 pointer-events-none">
        {barra.map((k, i) => (
          <div
            key={k ?? "mao"}
            className={cn(
              "w-24 h-12 rounded-md border-2 px-1.5 py-1 text-[10px] font-semibold leading-tight overflow-hidden",
              i === mao ? "border-foreground bg-foreground/10" : "border-transparent text-muted-foreground",
            )}
          >
            {k ? nomeDe(k) : "Mão vazia — selecionar e mover"}
          </div>
        ))}
        {barra.length === 1 && (
          <div className="self-center px-2 text-[10px] text-muted-foreground">
            As máquinas que você adicionar pelo catálogo aparecem aqui
          </div>
        )}
      </div>
    </>
  ) : null;

  /** antes de exportar: o mezanino escondido sairia do arquivo (o exportador leva só o visível) */
  const mostrarTudo = () => {
    setPavimento("ambos");
    L()?.pavimento("ambos");
  };
  return { opcoes, aoCriar, painel, sobreposicao, hud, gaveta: gavetaEl, gavetaAberta: !!gaveta && editando, editando, mostrarTudo };
}
