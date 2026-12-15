import { SimboloM4 } from "@/components/marca/MarcaM4";
import { TrilhoM4 } from "@/components/marca/TrilhoM4";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Box,
  Download,
  Image as ImageIcon,
  PenTool,
  Layers,
  Ruler,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ehDonoProjetos } from "@/lib/projetos/convidado";
import { baixarProjeto, type FormatoBaixar } from "@/components/projetos/vilaprudente/exportar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { EntornoGoogle } from "@/components/projetos/EntornoGoogle";
import type { ControleEntorno } from "@/lib/projetos/entornoCena";
import { MODOS_NAVEGACAO, modoSalvo, salvarModo, type ModoNavegacao } from "@/lib/projetos/navegacao3d";
import type { Cena } from "@/components/projetos/merces/subsolo/cena";
import { useEditorLayout } from "@/components/projetos/layout/EditorLayout";
import {
  COTAS,
  GRUPOS_CAMADAS,
  LOTE,
  VERSAO_PADRAO,
  montar,
  Z_COBERTURA,
  Z_MEZANINO,
  VISTAS,
  VIS_INICIAL,
  alternar,
  aplicarVista,
  medidas,
  numeros,
  type Chave,
  type Visibilidade,
  type EscadaMezanino,
  type Vista,
} from "@/lib/projetos/mercesSubsolo";
import { BotaoCroqui } from "@/components/projetos/croqui/BotaoCroqui";

/* Casco da ÁREA M4 na identidade M4 (11/11/2026): TrilhoM4 + topo .m4a-topo +
   tema .m4-tema (src/components/marca/area.css), como hub/configurações/conta.
   Até então: rail #141b17, cabeçalho MAIL_M4.headerBg e acento off-white local. */

const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";
const SECAO = "rounded-2xl border border-border bg-card p-4";

/**
 * Página do Mercês com subsolo: a mesma casca das outras páginas de projeto (rail, cabeçalho,
 * camadas, cotas, medidas, baixar), com a academia de 1.087 m² no térreo, o mezanino (450 m² no fundo, 18/10), o
 * estacionamento no subsolo e o relevo do GeoSampa. Casca copiada da de Santana.
 * `convidado`: quem abriu o link sem sessão. Vê o modelo inteiro, mas nenhuma
 * porta para dentro do M4 — sem rail e sem o «Hub» do cabeçalho.
 */
export function MercesSubsoloTela({
  vistaInicial = "tres",
  convidado = false,
}: {
  vistaInicial?: Vista;
  convidado?: boolean;
} = {}) {
  const NOME = "Mercês";
  const texto = (t: string) => t;
  // só a versão «Padrão» do estacionamento ficou (Gustavo, 25/10): sem seletor; um ?v= antigo abre ela
  const versao = VERSAO_PADRAO;
  // a escada do mezanino fechou na U (Gustavo, 18/10: «vamos fechar na U»)
  const escada: EscadaMezanino = "u";
  const NUMEROS = numeros(versao, escada);
  const MEDIDAS: Record<string, [string, [string, string, string][]]> = medidas(versao, escada);
  const GRUPOS = GRUPOS_CAMADAS;
  const COTAS_TELA = COTAS;
  const host = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena | null>(null);
  const [vis, setVis] = useState<Visibilidade>(() => aplicarVista(VIS_INICIAL, vistaInicial));
  const visAtual = useRef(vis);
  const vistaAtual = useRef<Vista>(vistaInicial);
  // jeito de mexer a câmera: o padrão de antes ou o criativo (Gustavo, 25/10)
  const [nav, setNavEstado] = useState<ModoNavegacao>(() => (typeof window === "undefined" ? "padrao" : modoSalvo()));
  const navAtual = useRef(nav);
  navAtual.current = nav;
  const setNav = (m: ModoNavegacao) => {
    setNavEstado(m);
    salvarModo(m);
    cena.current?.navegacao(m);
  };
  visAtual.current = vis;
  const [erro, setErro] = useState<string | null>(null);
  const [painelMovel, setPainelMovel] = useState(false);
  // no celular a caixa de medidas cobre o modelo inteiro: começa fechada, abre pelo botão
  const telaLarga = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
  const [medidasAbertas, setMedidasAbertas] = useState(telaLarga);
  // «Entorno real (Google)» e Street View (23/11): o controle da cena atual
  const [entorno, setEntorno] = useState<ControleEntorno | null>(null);

  // three.js entra só no navegador e só nesta rota
  useEffect(() => {
    let cancelado = false;
    import("@/components/projetos/merces/subsolo/cena")
      .then(({ criarCena }) => {
        if (cancelado || !host.current) return;
        const c = criarCena(host.current, versao, escada, editor.opcoes);
        // o layout da versão (o salvo no navegador ou o de teste) e o estado do editor
        editor.aoCriar(c);
        cena.current = c;
        c.aplicar(visAtual.current);
        c.vista(vistaAtual.current);
        c.navegacao(navAtual.current);
        setEntorno(c.entorno);
      })
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelado = true;
      cena.current?.destruir();
      cena.current = null;
      setEntorno(null);
    };
  }, [versao]);

  useEffect(() => {
    cena.current?.aplicar(vis);
  }, [vis]);

  const alterna = (k: Chave, ligado: boolean) => setVis((v) => alternar(v, k, ligado));
  const irPara = (v: Vista) => {
    vistaAtual.current = v;
    setVis((atual) => aplicarVista(atual, v));
    cena.current?.vista(v);
    setMedidasAbertas(telaLarga());
    setPainelMovel(false);
  };

  const cotasLigadas = COTAS_TELA.filter((c) => vis[c.k]);


  // o dono aprova os layouts do M4 Layout (o «Baixar» era só dele até 19/10; hoje é de todos)
  const [dono, setDono] = useState(false);
  useEffect(() => {
    if (!convidado) void ehDonoProjetos().then(setDono);
  }, [convidado]);
  // M4 Layout (18/10): o editor de máquinas — painel, atalhos, menu e layouts salvos no banco
  const editor = useEditorLayout({
    projeto: "merces",
    versao,
    planta: montar(versao),
    cena,
    convidado,
    dono,
    // editando, a cobertura e as fachadas saem da frente (dá para religar nas camadas)
    aoEditar: () => setVis((v) => ({ ...v, cob: false, casca: false, maquinas: true })),
  });
  // no celular o painel mora numa gaveta que cobre a cena: sai da frente quando o catálogo abre
  useEffect(() => {
    if (editor.gavetaAberta) setPainelMovel(false);
  }, [editor.gavetaAberta]);
  const baixar = (f: FormatoBaixar) => {
    const c = cena.current;
    if (!c) return;
    editor.mostrarTudo();
    const id = toast.loading(`Gerando ${f.toUpperCase()}…`);
    // um quadro para o toast aparecer antes do trabalho pesado
    setTimeout(() => {
      const P = montar(versao, escada);
      baixarProjeto(f, c, {
        titulo: NOME,
        // a planta é a do subsolo (o térreo é a academia inteira), com o lote e a projeção dela
        elementos: P.SUBSOLO,
        lote: LOTE,
        projecao: P.PROJECAO,
        fundos: P.FUNDOS,
        // IFC: os pavimentos pelas cotas do projeto, e as salas (academia no térreo, salas do mezanino)
        pavimentos: [
          { nome: "Subsolo", elevacao: P.Z_SUBSOLO },
          { nome: "Térreo", elevacao: 0 },
          { nome: "Mezanino", elevacao: Z_MEZANINO },
          { nome: "Cobertura", elevacao: Z_COBERTURA },
        ],
        espacos: [
          { nome: "Academia", pavimento: "Térreo", pts: P.PROJECAO, z0: 0, z1: Z_MEZANINO },
          ...P.SALAS_MEZ.map((s) => ({
            nome: s.nome,
            pavimento: "Mezanino",
            pts: [
              [s.x, s.y],
              [s.x + s.w, s.y],
              [s.x + s.w, s.y + s.h],
              [s.x, s.y + s.h],
            ] as [number, number][],
            z0: Z_MEZANINO,
            z1: Z_MEZANINO + 3,
          })),
        ],
      })
        .then(() => toast.success(`${f.toUpperCase()} baixado.`, { id }))
        .catch((e: unknown) =>
          toast.error(
            `Não deu para gerar o ${f.toUpperCase()}: ${e instanceof Error ? e.message : String(e)}`,
            { id },
          ),
        );
    }, 30);
  };

  const painel = (
    <div className="space-y-3">
      {editor.painel}
      {GRUPOS.map((g) => (
        <section key={g.titulo} className={SECAO}>
          <div className={cn(ROTULO, "mb-2")}>{g.titulo}</div>
          {g.itens.map((i) => (
            <Linha
              key={i.k}
              id={i.k}
              nome={texto(i.nome)}
              marcado={vis[i.k]}
              onChange={(b) => alterna(i.k, b)}
            />
          ))}
        </section>
      ))}
      <section className={SECAO}>
        <div className={cn(ROTULO, "mb-2")}>Cotas</div>
        {COTAS_TELA.map((c, idx) => (
          <div key={c.k}>
            {c.sub && !COTAS_TELA[idx - 1]?.sub && (
              <div className="text-[11px] text-muted-foreground font-semibold pt-1.5 pb-0.5">
                Construção
              </div>
            )}
            <Linha
              id={c.k}
              nome={texto(c.nome)}
              marcado={vis[c.k]}
              onChange={(b) => alterna(c.k, b)}
              recuo={c.sub}
            />
          </div>
        ))}
      </section>
      <section className={SECAO}>
        <div className={cn(ROTULO, "mb-2")}>Vistas</div>
        <div className="grid grid-cols-2 gap-2">
          {VISTAS.map((v) => (
            <Button
              key={v.k}
              variant="outline"
              size="sm"
              className="font-semibold text-[12px]"
              onClick={() => irPara(v.k)}
            >
              {v.nome}
            </Button>
          ))}
        </div>
      </section>
      <section className={SECAO}>
        <div className={cn(ROTULO, "mb-2")}>Números</div>
        <dl className="space-y-1.5 text-[12px]">
          {NUMEROS.map(([a, v]) => (
            <div key={a} className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground font-semibold">{a}</dt>
              <dd className="font-mono tabular-nums font-semibold whitespace-nowrap">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );

  return (
    <div className="h-[100dvh] flex bg-background text-foreground m4-marca m4-tema m4-projeto">
      {editor.sobreposicao}
      {/* O convidado não tem rail: sem a navegação, sobrava só a marca numa faixa vazia. */}
      {!convidado && <TrilhoM4 />}

      <div className="flex-1 min-w-0 flex flex-col">
        <section
          className="m4a-topo px-5 sm:px-8 py-3.5 text-white pt-[calc(0.875rem+env(safe-area-inset-top))]"
        >
          <div className="flex items-center gap-x-4 gap-y-2">
            {/* marca sem link: o convidado não ganha porta para dentro do M4 */}
            <span className="m4a-marca-projeto">
              <SimboloM4 m="var(--creme)" quatro="var(--verde)" titulo="" />
              <span className="hidden sm:inline">M4 Projetos</span>
            </span>
            <h1 className="font-display text-lg font-extrabold tracking-tight">{NOME}</h1>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setPainelMovel(true)}
                aria-label="Camadas"
                className="lg:hidden inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-[12.5px] text-white/70 hover:text-white hover:border-white/30"
              >
                <Layers className="size-3.5" /> <span className="hidden sm:inline">Camadas</span>
              </button>
              {/* o croqui próprio (subsolo, mezanino e corte), na versão escolhida (16/10) */}
              <BotaoCroqui
                href={`/projetos/merces-croqui${versao === VERSAO_PADRAO ? "" : `?v=${versao}`}`}
              />
              {/* «Baixar» de todos, convidado inclusive (Gustavo, 19/10: «preciso liberar o download para convidados») */}
              <MenuBaixar onBaixar={(f) => baixar(f)} />
              {!convidado && (
                <Link
                  to="/hub"
                  aria-label="Voltar ao hub"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-[12.5px] text-white/70 hover:text-white hover:border-white/30"
                >
                  <ArrowLeft className="size-3.5" /> <span className="hidden sm:inline">Hub</span>
                </Link>
              )}
            </div>
          </div>
        </section>

        <div className="flex-1 min-h-0 flex gap-4 p-3 sm:p-4">
          <div className="hidden lg:flex flex-col w-[280px] shrink-0 min-h-0">
            <p className="text-[11px] text-muted-foreground font-semibold mb-3 px-1">
              Modelo em escala · medidas em metros
            </p>
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">{painel}</div>
          </div>

          <div className="relative flex-1 min-w-0 rounded-2xl overflow-hidden border border-border bg-card">
            <div ref={host} className="absolute inset-0" />
            {editor.gaveta}
            {erro && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="rounded-2xl bg-card p-5 max-w-md text-sm font-semibold">
                  O modelo 3D não abriu neste navegador.{" "}
                  <span className="text-muted-foreground">({erro})</span>
                </div>
              </div>
            )}

            {cotasLigadas.length > 0 &&
              (medidasAbertas ? (
                <div className="absolute right-3 top-3 w-[min(calc(100%-24px),300px)] max-h-[calc(100%-24px)] overflow-y-auto rounded-2xl bg-card/95 backdrop-blur p-4 shadow-lg">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={ROTULO}>Medidas</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label="Fechar medidas"
                      onClick={() => setMedidasAbertas(false)}
                    >
                      <X />
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {cotasLigadas.map(({ k }) => {
                      const [titulo, linhas] = MEDIDAS[k];
                      return (
                        <div key={k}>
                          <div className="text-[12px] font-display font-extrabold tracking-tight mb-1.5">
                            {titulo}
                          </div>
                          <div className="space-y-1">
                            {linhas.map(([a, v, d]) => (
                              <div
                                key={a}
                                className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-[12px]"
                              >
                                <div className="flex items-baseline justify-between gap-3">
                                  <span className="font-semibold">{a}</span>
                                  {v && (
                                    <span className="font-mono tabular-nums font-semibold whitespace-nowrap">
                                      {v}
                                    </span>
                                  )}
                                </div>
                                {d && (
                                  <div className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                                    {d}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute right-3 top-3 font-semibold"
                  onClick={() => setMedidasAbertas(true)}
                >
                  <Ruler /> Medidas
                </Button>
              ))}

            <EntornoGoogle controle={entorno} mostrarDica={nav === "padrao"} />
            {editor.hud}
            <div className="hidden sm:flex absolute left-3 bottom-3 right-3 items-center gap-2 pointer-events-none">
              <div className="flex rounded-md bg-card/90 p-0.5 pointer-events-auto">
                {MODOS_NAVEGACAO.map((m) => (
                  <button
                    key={m.k}
                    type="button"
                    onClick={() => setNav(m.k)}
                    className={cn(
                      "rounded px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      nav === m.k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.nome}
                  </button>
                ))}
              </div>
              <div className="rounded-md bg-card/90 px-2.5 py-1.5 text-[11px] text-muted-foreground font-semibold truncate">
                {MODOS_NAVEGACAO.find((m) => m.k === nav)!.dica}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Sheet open={painelMovel} onOpenChange={setPainelMovel}>
        <SheetContent
          side="left"
          className="m4-marca m4-tema m4-projeto w-[min(88vw,320px)] overflow-y-auto bg-background"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="font-display font-extrabold tracking-tight uppercase text-lg">
              {NOME}
            </SheetTitle>
            <SheetDescription className="text-[11px] font-semibold">
              Modelo em escala · medidas em metros
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">{painel}</div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Linha({
  id,
  nome,
  marcado,
  onChange,
  recuo,
}: {
  id: string;
  nome: string;
  marcado: boolean;
  onChange: (b: boolean) => void;
  recuo?: boolean;
}) {
  const htmlId = `merces-subsolo-${id}`;
  return (
    <label
      htmlFor={htmlId}
      className={cn(
        "flex items-center gap-2 py-1 text-[13px] font-semibold cursor-pointer select-none",
        recuo && "pl-5",
      )}
    >
      {/* Quadrado: o rounded-sm do componente vale 7 px, e numa caixa de 16 px isso é
          um círculo. Nenhum degrau da escala do --radius dá quadrado aqui, por isso 3 px. */}
      <Checkbox
        id={htmlId}
        checked={marcado}
        onCheckedChange={(c) => onChange(c === true)}
        className="rounded-[3px]"
      />
      {nome}
    </label>
  );
}

/* ---------- baixar o projeto (de todos, convidado inclusive, desde 19/10) ---------- */

const FORMATOS: { grupo: string; itens: { k: FormatoBaixar; nome: string; dica: string }[] }[] = [
  {
    grupo: "Modelo 3D",
    itens: [
      { k: "ifc", nome: "IFC", dica: "Revit, ArchiCAD · paredes, lajes, pilares e salas por pavimento" },
      { k: "glb", nome: "GLB", dica: "Blender, SketchUp, visualizadores · com cores e letreiros" },
      { k: "usdz", nome: "USDZ", dica: "iPhone e iPad · realidade aumentada" },
      { k: "dwg", nome: "DWG", dica: "AutoCAD · 3D por pavimento, máquinas em caixa · abre e «Salvar como» .dwg" },
      { k: "obj", nome: "OBJ", dica: "Blender, Revit, SketchUp · sem letreiros" },
      { k: "stl", nome: "STL", dica: "impressão 3D da maquete · sem cor" },
    ],
  },
  {
    grupo: "Imagem",
    itens: [{ k: "png", nome: "PNG", dica: "a vista atual em 4K, sem os painéis" }],
  },
  { grupo: "Planta", itens: [{ k: "dxf", nome: "DXF", dica: "planta do térreo para o AutoCAD" }] },
];
const ICONE_GRUPO = { "Modelo 3D": Box, Imagem: ImageIcon, Planta: PenTool } as const;

function MenuBaixar({ onBaixar }: { onBaixar: (f: FormatoBaixar) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Baixar o projeto"
        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-[12.5px] text-white/70 hover:text-white hover:border-white/30 data-[state=open]:text-white data-[state=open]:border-white/30"
      >
        <Download className="size-3.5" /> <span className="hidden sm:inline">Baixar</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="m4-marca m4-tema m4-projeto w-[300px] p-1.5">
        {FORMATOS.map((g, gi) => {
          const Icone = ICONE_GRUPO[g.grupo as keyof typeof ICONE_GRUPO];
          return (
            <div key={g.grupo}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                <Icone className="size-3" /> {g.grupo}
              </DropdownMenuLabel>
              {g.itens.map((f) => (
                <DropdownMenuItem
                  key={f.k}
                  onSelect={() => onBaixar(f.k)}
                  className="flex items-baseline gap-2.5 py-1.5 cursor-pointer"
                >
                  <span className="font-mono tabular-nums text-[12px] font-semibold w-9 shrink-0">
                    {f.nome}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-semibold leading-snug">
                    {f.dica}
                  </span>
                </DropdownMenuItem>
              ))}
            </div>
          );
        })}
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[10.5px] text-muted-foreground font-semibold leading-snug">
          Sai com o nome do projeto e só com as camadas ligadas na tela.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
