import { SimboloM4 } from "@/components/marca/MarcaM4";
import { TrilhoM4 } from "@/components/marca/TrilhoM4";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { EntornoGoogle } from "@/components/projetos/EntornoGoogle";
import type { ControleEntorno } from "@/lib/projetos/entornoCena";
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
import type { Cena } from "@/components/projetos/santana/cena";
import {
  COTAS,
  elementosDe,
  FUNDOS,
  GRUPOS_CAMADAS,
  LOTE,
  PROJECAO,
  VISTAS,
  VIS_INICIAL,
  alternar,
  aplicarVista,
  RECUOS_ACIMA_10M,
  medidas,
  medidasTerreno,
  numeros,
  numerosTerreno,
  type Chave,
  type Visibilidade,
  type VersaoSantana,
  type Vista,
} from "@/lib/projetos/santana";
import { BotaoCroqui } from "@/components/projetos/croqui/BotaoCroqui";

/* Casco da ÁREA M4 na identidade M4 (11/11/2026): TrilhoM4 + topo .m4a-topo +
   tema .m4-tema (src/components/marca/area.css), como hub/configurações/conta.
   Até então: rail #141b17, cabeçalho MAIL_M4.headerBg e acento off-white local. */

const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";
const SECAO = "rounded-2xl border border-border bg-card p-4";

/**
 * Página de Santana: a mesma casca das outras páginas de projeto (rail, cabeçalho, camadas, cotas,
 * medidas, baixar), com a academia de 10 m (térreo + mezanino, porta na quina), a garagem no subsolo (−3,20,
 * entrada pela Moreira) e o relevo da Moreira de Barros.
 * `convidado`: quem abriu o link sem sessão. Vê o modelo inteiro, mas nenhuma
 * porta para dentro do M4 — sem rail e sem o «Hub» do cabeçalho.
 */
export function SantanaTela({
  vistaInicial = "tres",
  convidado = false,
  soTerreno = false,
  versao = "padrao",
}: {
  vistaInicial?: Vista;
  convidado?: boolean;
  /** só o lote vazio, para a arquiteta (/projetos/santana-terreno) */
  soTerreno?: boolean;
  /** «ramal»: a versão alternativa com vagas de frente na Ramal até os fundos (/projetos/santana e /projetos/santana-ramal, desde 27/11) */
  versao?: VersaoSantana;
} = {}) {
  const NOME = soTerreno ? "Santana · terreno" : "Santana";
  const texto = (t: string) => t;
  const NUMEROS = soTerreno ? numerosTerreno() : numeros(versao);
  const MEDIDAS: Record<string, [string, [string, string, string][]]> = soTerreno
    ? medidasTerreno()
    : medidas(versao);
  // no terreno vazio, só o contexto (sem carros) e as cotas do terreno e dos recuos
  const GRUPOS = soTerreno
    ? GRUPOS_CAMADAS.filter((g) => g.titulo === "Contexto").map((g) => ({
        ...g,
        itens: g.itens.filter((i) => i.k !== "carros"),
      }))
    : GRUPOS_CAMADAS;
  const COTAS_TELA = soTerreno ? COTAS.filter((c) => c.k === "terreno" || c.k === "recuos") : COTAS;
  const host = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena | null>(null);
  const [vis, setVis] = useState<Visibilidade>(() =>
    soTerreno
      ? { ...aplicarVista(VIS_INICIAL, vistaInicial), terreno: true, recuos: true }
      : aplicarVista(VIS_INICIAL, vistaInicial),
  );
  const visAtual = useRef(vis);
  const vistaAtual = useRef<Vista>(vistaInicial);
  visAtual.current = vis;
  const [erro, setErro] = useState<string | null>(null);
  const [painelMovel, setPainelMovel] = useState(false);
  // no celular a caixa de medidas cobre o modelo inteiro: começa fechada, abre pelo botão
  const telaLarga = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
  const [medidasAbertas, setMedidasAbertas] = useState(telaLarga);

  // three.js entra só no navegador e só nesta rota
  // «Entorno real (Google)» e Street View (23/11): o controle da cena atual
  const [entorno, setEntorno] = useState<ControleEntorno | null>(null);
  useEffect(() => {
    let cancelado = false;
    import("@/components/projetos/santana/cena")
      .then(({ criarCena }) => {
        if (cancelado || !host.current) return;
        const c = criarCena(host.current, { terreno: soTerreno, versao });
        cena.current = c;
        setEntorno(c.entorno);
        c.aplicar(visAtual.current);
        c.vista(vistaAtual.current);
      })
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelado = true;
      cena.current?.destruir();
      cena.current = null;
      setEntorno(null);
    };
  }, [soTerreno, versao]);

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


  const baixar = (f: FormatoBaixar) => {
    const c = cena.current;
    if (!c) return;
    const id = toast.loading(`Gerando ${f.toUpperCase()}…`);
    // um quadro para o toast aparecer antes do trabalho pesado
    setTimeout(() => {
      baixarProjeto(f, c, {
        titulo: NOME,
        // a planta sai como o lote é de verdade: espelhada em x, a esquina à esquerda de quem
        // olha da Moreira (a lib trabalha espelhada — ver o cabeçalho de santana.ts)
        // no terreno vazio, a planta leva só o lote e o contorno dos recuos (na camada da projeção)
        elementos: soTerreno ? [] : elementosDe(versao).map((e) => ({ ...e, x: 40 - e.x - e.w })),
        lote: LOTE.map(([x, y]) => [40 - x, y] as [number, number]).reverse(),
        projecao: (soTerreno ? RECUOS_ACIMA_10M : PROJECAO)
          .map(([x, y]) => [40 - x, y] as [number, number])
          .reverse(),
        fundos: soTerreno ? 47 : FUNDOS,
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
              <BotaoCroqui p="santana" v={soTerreno ? "terreno" : versao === "ramal" ? "ramal" : null} />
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

            <EntornoGoogle controle={entorno} />
            <div className="hidden sm:block absolute left-3 bottom-3 rounded-md bg-card/90 px-2.5 py-1.5 text-[11px] text-muted-foreground font-semibold pointer-events-none">
              Arraste para girar · role para aproximar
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
  const htmlId = `santana-${id}`;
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
