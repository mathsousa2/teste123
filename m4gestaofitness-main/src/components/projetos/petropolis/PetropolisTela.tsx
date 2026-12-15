import { SimboloM4 } from "@/components/marca/MarcaM4";
import { TrilhoM4 } from "@/components/marca/TrilhoM4";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Layers,
  Ruler,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Cena } from "@/components/projetos/petropolis/cena";
import {
  ALTURAS,
  ALTURA_INICIAL,
  CAMADAS,
  COM_MEZANINO,
  MEZANINOS,
  MEZANINO_INICIAL,
  POSICAO_INICIAL,
  POSICOES,
  VISTAS,
  VIS_INICIAL,
  medidas,
  numeros,
  type Altura,
  type AreaMezanino,
  type Chave,
  type PosicaoMezanino,
  type Visibilidade,
  type Vista,
} from "@/lib/projetos/petropolis";
import { BotaoCroqui } from "@/components/projetos/croqui/BotaoCroqui";

/* Casco da ÁREA M4 na identidade M4 (11/11/2026): TrilhoM4 + topo .m4a-topo +
   tema .m4-tema (src/components/marca/area.css), como hub/configurações/conta.
   Até então: rail #141b17, cabeçalho MAIL_M4.headerBg e acento off-white local. */
const ROTULO = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";
const SECAO = "rounded-2xl border border-border bg-card p-4";

/** Petrópolis: por enquanto só o terreno (05/10). `convidado`: sem rail e sem o «Hub». */
export function PetropolisTela({ convidado = false }: { convidado?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena | null>(null);
  const [vis, setVis] = useState<Visibilidade>(VIS_INICIAL);
  // pé-direito e mezanino vieram como faixa no pedido (05/10): a página deixa escolher
  const [altura, setAltura] = useState<Altura>(ALTURA_INICIAL);
  const [mez, setMez] = useState<AreaMezanino>(MEZANINO_INICIAL);
  const [pos, setPos] = useState<PosicaoMezanino>(POSICAO_INICIAL);
  const prog = useRef({ altura, mez, pos });
  prog.current = { altura, mez, pos };
  const visAtual = useRef(vis);
  visAtual.current = vis;
  const [erro, setErro] = useState<string | null>(null);
  const [painelMovel, setPainelMovel] = useState(false);
  const telaLarga = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
  const [medidasAbertas, setMedidasAbertas] = useState(telaLarga);

  // three.js entra só no navegador e só nesta rota
  useEffect(() => {
    let cancelado = false;
    import("@/components/projetos/petropolis/cena")
      .then(({ criarCena }) => {
        if (cancelado || !host.current) return;
        const c = criarCena(host.current);
        cena.current = c;
        c.programa(prog.current.altura, prog.current.mez, prog.current.pos);
        c.aplicar(visAtual.current);
        c.vista("tres");
      })
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelado = true;
      cena.current?.destruir();
      cena.current = null;
    };
  }, []);

  useEffect(() => {
    cena.current?.aplicar(vis);
  }, [vis]);

  useEffect(() => {
    cena.current?.programa(altura, mez, pos);
  }, [altura, mez, pos]);

  const irPara = (v: Vista) => {
    cena.current?.vista(v);
    setPainelMovel(false);
  };


  const escolha = <T extends number>(
    rotulo: string,
    opcoes: readonly T[],
    atual: T,
    set: (v: T) => void,
    un: string,
  ) => (
    <div>
      <div className="text-[11px] text-muted-foreground font-semibold mb-1.5">{rotulo}</div>
      <div className="grid grid-cols-3 gap-2">
        {opcoes.map((o) => (
          <Button
            key={o}
            variant={o === atual ? "default" : "outline"}
            size="sm"
            aria-pressed={o === atual}
            className="font-semibold text-[12px]"
            onClick={() => set(o)}
          >
            {o} {un}
          </Button>
        ))}
      </div>
    </div>
  );

  const painel = (
    <div className="space-y-3">
      <section className={cn(SECAO, "space-y-3")}>
        <div className={ROTULO}>Academia</div>
        {escolha(COM_MEZANINO ? "Pé-direito duplo" : "Pé-direito", ALTURAS, altura, setAltura, "m")}
        {/* mezanino fora por enquanto (05/10): COM_MEZANINO em src/lib/projetos/petropolis.ts */}
        {COM_MEZANINO && (
          <>
            {escolha("Mezanino", MEZANINOS, mez, setMez, "m²")}
            <div>
              <div className="text-[11px] text-muted-foreground font-semibold mb-1.5">
                Posição do mezanino
              </div>
              <div className="grid grid-cols-2 gap-2">
                {POSICOES.map((p) => (
                  <Button
                    key={p.k}
                    variant={p.k === pos ? "default" : "outline"}
                    size="sm"
                    aria-pressed={p.k === pos}
                    className="font-semibold text-[12px]"
                    onClick={() => setPos(p.k)}
                  >
                    {p.nome}
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
      <section className={SECAO}>
        <div className={cn(ROTULO, "mb-2")}>Camadas</div>
        {CAMADAS.map((c) => (
          <label
            key={c.k}
            htmlFor={`petro-${c.k}`}
            className="flex items-center gap-2 py-1 text-[13px] font-semibold cursor-pointer select-none"
          >
            <Checkbox
              id={`petro-${c.k}`}
              checked={vis[c.k]}
              onCheckedChange={(b) => setVis((v) => ({ ...v, [c.k as Chave]: b === true }))}
              className="rounded-[3px]"
            />
            {c.nome}
          </label>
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
          {numeros(altura, mez, pos).map(([a, v]) => (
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
            <h1 className="font-display text-lg font-extrabold tracking-tight">
              Petrópolis
            </h1>
            {!convidado && (
              <span className="hidden sm:inline m4a-selo">
                estudo inicial · academia de 1 pavimento{COM_MEZANINO ? " com mezanino" : ""}
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setPainelMovel(true)}
                aria-label="Camadas"
                className="lg:hidden inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-[12.5px] text-white/70 hover:text-white hover:border-white/30"
              >
                <Layers className="size-3.5" /> <span className="hidden sm:inline">Camadas</span>
              </button>
              <BotaoCroqui p="shopping" v={altura} />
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
              Terreno em escala · medidas em metros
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

            {medidasAbertas ? (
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
                  {medidas(altura, mez, pos).map(({ titulo, linhas }) => (
                    <div key={titulo}>
                      <div className="text-[12px] font-display font-extrabold tracking-tight mb-1.5">
                        {titulo}
                      </div>
                      <div className="space-y-1">
                        {linhas.map(([a, v, d]) => (
                          <div key={a} className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-[12px]">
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
                  ))}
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
            )}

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
              Petrópolis
            </SheetTitle>
            <SheetDescription className="text-[11px] font-semibold">
              Terreno em escala · medidas em metros
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">{painel}</div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
