import { useMemo, useState } from "react";
import { prefCatalogoNoPatio, prefCatalogoTotal, prefCatalogoVista } from "@/lib/preferencias";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { toast } from "sonner";
import { Check, ChevronRight, LayoutGrid, List, Minus, Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { EquipFoto } from "@/components/tools/patio/EquipFoto";
import {
  EquipProprioDialog,
  MedidaDialog,
} from "@/components/tools/patio/EquipProprioDialog";
import {
  SETOR_LABEL,
  matchBusca,
  medidaLabel,
  type CatalogEquip,
} from "@/lib/tools/patioCatalog";
import { normalizeData, type PatioItem } from "@/lib/tools/patio";
import {
  FILTRO_VAZIO,
  alternar,
  filtroAtivo,
  opcoesDoCatalogo,
  passaNoFiltro,
  resumoDoFiltro,
  sincronizarLinhas,
  type OpcaoFiltro,
  type PatioFiltro,
} from "@/lib/tools/patioFiltro";

export function PatioEditor({
  catalogo,
  itens,
  fotos,
  onSetQtd,
  onCatalogoMudou,
  filtroPagina,
  abrirEm,
}: {
  /** abre o catálogo já na marca (e linha) clicada na tela Ver (01/12) */
  abrirEm?: { marca: string; linha?: string } | null;
  /** filtro da barra da tela (Filtros): também vale aqui (01/12, ele achou que não filtrava) */
  filtroPagina?: PatioFiltro;
  catalogo: CatalogEquip[];
  itens: PatioItem[];
  fotos: boolean;
  /** medida só chega quando o produto não tem medida cadastrada */
  onSetQtd: (equip: CatalogEquip, qtd: number, medida?: { c: number; l: number }) => void;
  onCatalogoMudou: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [marca, setMarca] = useState<string | null>(abrirEm?.marca ?? null);
  const [linha, setLinha] = useState<string | null>(abrirEm?.linha ?? null);
  /** "tudo" = catálogo inteiro; "marca" = tudo da marca aberta */
  const [geral, setGeral] = useState<"tudo" | "marca" | null>(null);
  const [novoOpen, setNovoOpen] = useState(false);
  // a quantidade pedida vai junto: quem digita 5 numa máquina sem medida grava 5, não 1
  const [pedirMedida, setPedirMedida] = useState<{ equip: CatalogEquip; qtd: number } | null>(null);
  /** filtro do catálogo — sobrevive à navegação; só "limpar tudo" zera */
  const [filtro, setFiltro] = useState<PatioFiltro>(FILTRO_VAZIO);

  const pagina = useMemo(() => {
    const f = filtroPagina;
    return (e: CatalogEquip) => !f || !filtroAtivo(f) || passaNoFiltro(e, f);
  }, [filtroPagina]);

  const qtdDe = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of itens) m.set(it.equip_id, it.qtd);
    return m;
  }, [itens]);

  const marcas = useMemo(() => {
    const m = new Map<string, { nome: string; own: boolean; modelos: number; qtd: number }>();
    for (const e of catalogo) {
      if (!pagina(e)) continue;
      const cur = m.get(e.marca) ?? { nome: e.marca, own: false, modelos: 0, qtd: 0 };
      cur.modelos += 1;
      cur.qtd += qtdDe.get(e.key) ?? 0;
      if (e.origem === "own") cur.own = true;
      m.set(e.marca, cur);
    }
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  }, [catalogo, qtdDe, pagina]);

  const linhas = useMemo(() => {
    if (!marca) return [];
    const m = new Map<string, { nome: string; modelos: number; qtd: number }>();
    for (const e of catalogo) {
      if (e.marca !== marca || !pagina(e)) continue;
      const cur = m.get(e.linha) ?? { nome: e.linha, modelos: 0, qtd: 0 };
      cur.modelos += 1;
      cur.qtd += qtdDe.get(e.key) ?? 0;
      m.set(e.linha, cur);
    }
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  }, [catalogo, marca, qtdDe, pagina]);

  const LIMITE_BUSCA = 200;

  const buscando = !!busca.trim();
  const temFiltro = filtroAtivo(filtro);

  /** recorte fixo da navegação + busca, antes do filtro por chips */
  const base = useMemo(() => {
    return (e: CatalogEquip) => {
      if (!pagina(e)) return false;
      if (geral === "marca" && marca && e.marca !== marca) return false;
      if (buscando && !matchBusca(e, busca)) return false;
      return true;
    };
  }, [geral, marca, busca, buscando, pagina]);

  const opcoes = useMemo(
    () => opcoesDoCatalogo(catalogo, filtro, base, filtro.marca.length > 1),
    [catalogo, filtro, base],
  );

  const achados = useMemo(() => {
    if (!buscando) return null;
    return catalogo.filter((e) => pagina(e) && matchBusca(e, busca) && passaNoFiltro(e, filtro));
  }, [catalogo, busca, buscando, filtro, pagina]);

  const filtrados = useMemo(() => {
    if (achados) return achados;
    if (geral === "tudo")
      return catalogo
        .filter((e) => pagina(e) && passaNoFiltro(e, filtro))
        .sort((a, b) => a.marca.localeCompare(b.marca) || a.nome.localeCompare(b.nome));
    if (geral === "marca" && marca)
      return catalogo
        .filter((e) => e.marca === marca && pagina(e) && passaNoFiltro(e, filtro))
        .sort((a, b) => a.nome.localeCompare(b.nome));
    if (!marca || !linha) return [];
    return catalogo
      .filter((e) => e.marca === marca && e.linha === linha && pagina(e))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [catalogo, marca, linha, achados, geral, filtro, pagina]);

  const modelos = useMemo(
    () => (achados ? filtrados.slice(0, LIMITE_BUSCA) : filtrados),
    [achados, filtrados],
  );

  const escondidos = achados ? Math.max(0, achados.length - modelos.length) : 0;

  function mudarFiltro(f: PatioFiltro) {
    setFiltro(sincronizarLinhas(f));
  }

  const mostrarBarra = !!geral;
  // mostra também quando há linha marcada, senão o recorte fica valendo escondido
  const mostrarLinhaBanda =
    geral === "marca" || filtro.marca.length > 0 || filtro.marcaLinha.length > 0;

  function alterar(e: CatalogEquip, delta: number) {
    const atual = qtdDe.get(e.key) ?? 0;
    const novo = Math.max(0, atual + delta);
    const semMedida = e.comprimento_cm == null || e.largura_cm == null;
    const itemTemMedida = itens.find((i) => i.equip_id === e.key)?.comprimento_cm != null;
    if (delta > 0 && atual === 0 && semMedida && !itemTemMedida) {
      setPedirMedida({ equip: e, qtd: novo });
      return;
    }
    onSetQtd(e, novo);
  }

  async function apagarProprio(e: CatalogEquip) {
    // o equipamento próprio é do USUÁRIO e serve a todos os projetos:
    // é preciso varrer todas as opções de todos os projetos antes de apagar.
    const { data: projetos, error: erroBusca } = await supabase
      .from("proj_projetos")
      .select("id, nome, data")
      .eq("ferramenta", "patio");
    if (erroBusca) {
      toast.error("Não deu para conferir onde esse equipamento é usado.");
      return;
    }
    let nProjetos = 0;
    let nOpcoes = 0;
    for (const p of projetos ?? []) {
      const d = normalizeData((p as { data: unknown }).data);
      const usos = d.opcoes.filter((o) =>
        o.itens.some((it) => it?.equip_id === e.key && (Number(it?.qtd) || 0) > 0),
      ).length;
      if (usos > 0) {
        nProjetos += 1;
        nOpcoes += usos;
      }
    }
    if (nProjetos > 0) {
      toast.error(
        `Esse equipamento está em uso em ${nProjetos} ${nProjetos === 1 ? "projeto" : "projetos"} · ` +
          `${nOpcoes} ${nOpcoes === 1 ? "opção" : "opções"}. Tire ele de lá antes de apagar.`,
      );
      return;
    }
    const { error } = await supabase.from("proj_equipamentos").delete().eq("id", e.id);
    if (error) {
      toast.error("Não deu para apagar.");
      return;
    }
    toast.success("Equipamento apagado.");
    onCatalogoMudou();
  }


  return (
    <div>
      <div className="relative">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busca}
          onChange={(ev) => setBusca(ev.target.value)}
          placeholder="Buscar por nome, marca, linha ou código"
          className="pl-9"
        />
      </div>

      {!buscando && (marca || linha || geral) && (
        <div className="mt-3 flex items-center gap-1 text-[12px] text-muted-foreground flex-wrap">
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => {
              setMarca(null);
              setLinha(null);
              setGeral(null);
            }}
          >
            Marcas
          </button>
          {marca && (
            <>
              <ChevronRight className="size-3" />
              <button
                type="button"
                className={
                  linha || geral === "marca"
                    ? "underline underline-offset-2"
                    : "text-foreground font-semibold"
                }
                onClick={() => {
                  setLinha(null);
                  setGeral(null);
                }}
              >
                {marca}
              </button>
            </>
          )}
          {linha && (
            <>
              <ChevronRight className="size-3" />
              <span className="text-foreground font-semibold">{linha}</span>
            </>
          )}
          {geral && (
            <>
              <ChevronRight className="size-3" />
              <span className="text-foreground font-semibold">Ver tudo</span>
            </>
          )}
        </div>
      )}

      {mostrarBarra && (
        <div className="mt-4 space-y-3">
          {geral !== "marca" && (
            <Faixa
              rotulo="Marca"
              lista={opcoes.marca}
              ativos={filtro.marca}
              onAlternar={(v) => mudarFiltro(alternar(filtro, "marca", v))}
            />
          )}
          {mostrarLinhaBanda && (
            <Faixa
              rotulo="Linha"
              lista={opcoes.marcaLinha}
              ativos={filtro.marcaLinha}
              onAlternar={(v) => mudarFiltro(alternar(filtro, "marcaLinha", v))}
            />
          )}
          <Faixa
            rotulo="Setor"
            lista={opcoes.setor}
            ativos={filtro.setor}
            onAlternar={(v) => mudarFiltro(alternar(filtro, "setor", v))}
          />
          <Faixa
            rotulo="Grupo muscular"
            lista={opcoes.grupo}
            ativos={filtro.grupo}
            onAlternar={(v) => mudarFiltro(alternar(filtro, "grupo", v))}
          />

          <div className="flex items-center gap-2 flex-wrap text-[12px] text-muted-foreground">
            <span>
              <b className="text-foreground tabular-nums">{filtrados.length}</b> de{" "}
              {catalogo.length} modelos
            </span>
            {temFiltro && <span>· {resumoDoFiltro(filtro)}</span>}
            {temFiltro && (
              <button
                type="button"
                className="text-primary font-semibold"
                onClick={() => setFiltro(FILTRO_VAZIO)}
              >
                limpar tudo
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-4">
        {buscando ? (
          <ResultadosPorMarca
            lista={modelos}
            escondidos={escondidos}
            fotos={fotos}
            qtdDe={qtdDe}
            itens={itens}
            onAlterar={alterar}
            onApagarProprio={apagarProprio}
          />
        ) : geral ? (
          <Modelos
            lista={modelos}
            fotos={fotos}
            qtdDe={qtdDe}
            itens={itens}
            mostrarLinha
            destacarCodigo
            lazy
            onAlterar={alterar}
            onApagarProprio={apagarProprio}
          />
        ) : !marca ? (
          <ul className="grid gap-2">
            <li>
              <button
                type="button"
                onClick={() => setNovoOpen(true)}
                className="w-full rounded-lg border border-dashed border-border px-4 py-3.5 text-left flex items-center gap-2 hover:border-primary transition-colors"
              >
                <Plus className="size-4 text-primary" />
                <span className="font-semibold text-[13px]">Equipamento próprio</span>
                <span className="text-[11px] text-muted-foreground">
                  não entra no catálogo do M4 Zelo
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setGeral("tudo")}
                className="w-full rounded-lg border border-border bg-card px-4 py-3.5 text-left flex items-center gap-3 hover:border-primary transition-colors"
              >
                <LayoutGrid className="size-4 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-[14px] truncate">Ver tudo</div>
                  <div className="text-[11px] text-muted-foreground">
                    catálogo inteiro em uma grade — {catalogo.length}{" "}
                    {catalogo.length === 1 ? "modelo" : "modelos"}
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              </button>
            </li>
          </ul>
        ) : null}

        {!buscando && !geral && !marca && (
          <CatalogoCartoes
            rotulo="Marcas"
            itens={marcas.map((m) => ({ chave: m.nome, nome: m.nome, marca: true, own: m.own, modelos: m.modelos, qtd: m.qtd }))}
            onAbrir={setMarca}
          />
        )}

        {buscando || geral || !marca ? null : !linha ? (
          <ul className="grid gap-2">
            <li>
              <button
                type="button"
                onClick={() => setGeral("marca")}
                className="w-full rounded-lg border border-border bg-card px-4 py-3.5 text-left flex items-center gap-3 hover:border-primary transition-colors"
              >
                <LayoutGrid className="size-4 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-[14px] truncate">
                    Ver tudo da marca
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    todos os modelos de {marca}, sem separar por linha
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              </button>
            </li>
          </ul>
        ) : null}

        {!buscando && !geral && marca && !linha && (
          <CatalogoCartoes
            rotulo="Linhas"
            itens={linhas.map((l) => ({ chave: l.nome, nome: l.nome, marca: false, modelos: l.modelos, qtd: l.qtd }))}
            onAbrir={setLinha}
          />
        )}

        {!buscando && !geral && marca && linha ? (
          <Modelos
            lista={modelos}
            escondidos={escondidos}
            fotos={fotos}
            qtdDe={qtdDe}
            itens={itens}
            onAlterar={alterar}
            onApagarProprio={apagarProprio}
          />
        ) : null}
      </div>


      <EquipProprioDialog
        open={novoOpen}
        onOpenChange={setNovoOpen}
        marcasExistentes={marcas.map((m) => m.nome)}
        onCreated={() => onCatalogoMudou()}
      />

      <MedidaDialog
        open={!!pedirMedida}
        nome={pedirMedida?.equip.nome ?? ""}
        onOpenChange={(v) => {
          if (!v) setPedirMedida(null);
        }}
        onConfirm={(c, l) => {
          if (pedirMedida) onSetQtd(pedirMedida.equip, pedirMedida.qtd, { c, l });
          setPedirMedida(null);
        }}
      />
    </div>
  );
}

function Modelos({
  lista,
  escondidos = 0,
  fotos,
  qtdDe,
  itens,
  mostrarLinha = false,
  linhaEtiqueta = false,
  destacarCodigo = false,
  lazy = false,
  onAlterar,
  onApagarProprio,
}: {
  lista: CatalogEquip[];
  escondidos?: number;
  fotos: boolean;
  qtdDe: Map<string, number>;
  itens: PatioItem[];
  /** mostra "marca · linha" no cartão (usado na visão geral) */
  mostrarLinha?: boolean;
  /** linha como etiqueta acima do nome (busca agrupada por marca: a marca já está no título do grupo) */
  linhaEtiqueta?: boolean;
  /** código do fabricante em destaque, para conferência visual da foto */
  destacarCodigo?: boolean;
  /** pede a foto só quando o cartão entra na tela */
  lazy?: boolean;
  onAlterar: (e: CatalogEquip, delta: number) => void;
  onApagarProprio: (e: CatalogEquip) => void;
}) {
  if (lista.length === 0)
    return <div className="text-sm text-muted-foreground">Nenhum equipamento encontrado.</div>;

  const medidaDe = (e: CatalogEquip) => {
    const it = itens.find((i) => i.equip_id === e.key);
    const c = it?.comprimento_cm ?? e.comprimento_cm;
    const l = it?.largura_cm ?? e.largura_cm;
    return medidaLabel({ comprimento_cm: c ?? null, largura_cm: l ?? null });
  };

  if (fotos)
    return (
      <>
      <ul className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {lista.map((e) => {
          const qtd = qtdDe.get(e.key) ?? 0;
          const med = medidaDe(e);
          return (
            <li key={e.key} className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="relative">
                <EquipFoto equip={e} className="w-full aspect-[4/3]" lazy={lazy} />
                {destacarCodigo && (
                  <span className="absolute left-2 bottom-2 rounded-md bg-background/85 border border-border px-1.5 py-0.5 font-mono font-bold text-[11px] uppercase tracking-wide text-foreground">
                    {e.codigo || "sem código"}
                  </span>
                )}
              </div>
              <div className="p-3">
                {linhaEtiqueta && e.linha && (
                  <span className="mb-1 inline-block max-w-full truncate rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {e.linha}
                  </span>
                )}
                <div className="font-semibold text-[13px] line-clamp-2">
                  {e.nome}
                  {e.origem === "own" && <TagPropria />}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground truncate">
                  {[e.codigo, SETOR_LABEL[e.setor] ?? e.setor].filter(Boolean).join(" · ")}
                </div>
                {mostrarLinha && (
                  <div className="text-[11px] text-muted-foreground truncate">
                    {e.marca} · {e.linha}
                  </div>
                )}
                <div
                  className={`text-[11px] ${med ? "text-muted-foreground" : "text-destructive font-semibold"}`}
                >
                  {med ?? "sem medida"}
                </div>
                <Contador
                  qtd={qtd}
                  onMenos={() => onAlterar(e, -1)}
                  onMais={() => onAlterar(e, 1)}
                  onDefinir={(n) => onAlterar(e, n - qtd)}
                  onApagar={e.origem === "own" ? () => onApagarProprio(e) : undefined}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <AvisoCorte escondidos={escondidos} />
      </>
    );


  return (
    <>
    <ul className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
      {lista.map((e) => {
        const qtd = qtdDe.get(e.key) ?? 0;
        const med = medidaDe(e);
        return (
          <li key={e.key} className="flex items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[13px] truncate">
                {e.nome}
                {e.origem === "own" && <TagPropria />}
              </div>
              <div className="text-[11px] truncate">
                <span className="text-muted-foreground">
                  {[linhaEtiqueta ? null : e.marca, e.linha, e.codigo].filter(Boolean).join(" · ")}
                </span>{" "}
                <span className={med ? "text-muted-foreground" : "text-destructive font-semibold"}>
                  · {med ?? "sem medida"}
                </span>
              </div>
            </div>
            <Contador
              compacto
              qtd={qtd}
              onMenos={() => onAlterar(e, -1)}
              onMais={() => onAlterar(e, 1)}
              onDefinir={(n) => onAlterar(e, n - qtd)}
              onApagar={e.origem === "own" ? () => onApagarProprio(e) : undefined}
            />
          </li>
        );
      })}
    </ul>
    <AvisoCorte escondidos={escondidos} />
    </>
  );
}

export function Faixa({
  rotulo,
  lista,
  ativos,
  onAlternar,
}: {
  rotulo: string;
  lista: OpcaoFiltro[];
  ativos: string[];
  onAlternar: (valor: string) => void;
}) {
  if (lista.length === 0) return null;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[1.4px] text-muted-foreground">{rotulo}</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {lista.map((o) => {
          const ativo = ativos.includes(o.valor);
          return (
            <button
              key={o.valor}
              type="button"
              onClick={() => onAlternar(o.valor)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                ativo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {ativo && <Check className="size-3.5" />}
              {o.rotulo}
              <span className="opacity-70 tabular-nums">{o.qtd}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type CartaoCatalogo = {
  chave: string;
  nome: string;
  /** cartão de MARCA (mostra o logo); linha mostra o nome */
  marca: boolean;
  own?: boolean;
  modelos: number;
  qtd: number;
};

/**
 * Marcas (ou linhas) do catálogo do modo Editar — 23/11, a pedido do Gustavo:
 * lista ou grade (os ícones do Care em Máquinas) e os números opcionais
 * («N no pátio» ligado por padrão, total do catálogo desligado). Tudo lembrado
 * por pessoa neste navegador. O total desligado continua no `title` (mouse).
 */
function CatalogoCartoes({
  rotulo,
  itens,
  onAbrir,
}: {
  rotulo: string;
  itens: CartaoCatalogo[];
  onAbrir: (nome: string) => void;
}) {
  const [vista, setVista] = prefCatalogoVista.use();
  const [noPatio, setNoPatio] = prefCatalogoNoPatio.use();
  const [total, setTotal] = prefCatalogoTotal.use();
  const plural = (n: number) => `${n} ${n === 1 ? "modelo" : "modelos"}`;

  const etiqueta = (c: CartaoCatalogo) =>
    noPatio && c.qtd > 0 ? (
      <span className="rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap bg-[#E3F4DE] text-[#256B31] dark:bg-[#1D3A25] dark:text-[#A7E39A]">
        {c.qtd} no pátio
      </span>
    ) : null;
  const totalTxt = (c: CartaoCatalogo) =>
    total ? <span className="text-[11.5px] text-muted-foreground tabular-nums whitespace-nowrap">{plural(c.modelos)}</span> : null;

  const cabeca = (c: CartaoCatalogo, grande = false) =>
    c.marca && temLogo(c.nome) ? (
      <span className="flex h-8 items-center">
        <LogoMarca
          marca={c.nome}
          espaco={grande ? { area: 2200, larguraMax: 150, alturaMax: 34 } : undefined}
        />
      </span>
    ) : (
      <span className="font-display font-bold text-[14px] truncate">
        {c.nome}
        {c.own && <TagPropria />}
      </span>
    );

  const Chave = ({ ligado, onClick, children }: { ligado: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-1.5 pr-2.5 text-[11.5px] font-semibold transition-colors ${ligado ? "text-foreground" : "text-muted-foreground"}`}
    >
      <span className={`relative h-3.5 w-6 rounded-full transition-colors ${ligado ? "bg-positive" : "bg-border"}`}>
        <span className={`absolute top-0.5 size-2.5 rounded-full bg-card transition-[left] ${ligado ? "left-3" : "left-0.5"}`} />
      </span>
      {children}
    </button>
  );

  return (
    <section className="mt-2">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {rotulo}
        </span>
        <Chave ligado={noPatio} onClick={() => setNoPatio(!noPatio)}>No pátio</Chave>
        <Chave ligado={total} onClick={() => setTotal(!total)}>Total do catálogo</Chave>
        <div className="inline-flex overflow-hidden rounded-lg border border-border" role="group" aria-label="Como ver">
          {(["lista", "grade"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={vista === v}
              title={v === "lista" ? "Lista" : "Grade"}
              onClick={() => setVista(v)}
              className={`px-2.5 py-1.5 ${vista === v ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}
            >
              {v === "lista" ? <List className="size-4" /> : <LayoutGrid className="size-4" />}
            </button>
          ))}
        </div>
      </div>

      {vista === "lista" ? (
        <ul className="grid gap-2">
          {itens.map((c) => (
            <li key={c.chave}>
              <button
                type="button"
                onClick={() => onAbrir(c.nome)}
                title={`${c.nome} · ${plural(c.modelos)} no catálogo`}
                className="w-full rounded-lg border border-border bg-card px-4 py-2.5 text-left flex items-center gap-3 hover:border-primary transition-colors min-h-[52px]"
              >
                <span className="min-w-0 flex-1 flex items-center">{cabeca(c)}</span>
                {etiqueta(c)}
                {totalTxt(c)}
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid gap-2 grid-cols-2 sm:grid-cols-3">
          {itens.map((c) => (
            <li key={c.chave}>
              <button
                type="button"
                onClick={() => onAbrir(c.nome)}
                title={`${c.nome} · ${plural(c.modelos)} no catálogo`}
                className="relative w-full h-24 rounded-lg border border-border bg-card px-3 flex items-center justify-center text-center hover:border-primary transition-colors"
              >
                {cabeca(c, true)}
                <span className="absolute top-2 right-2">{etiqueta(c)}</span>
                <span className="absolute bottom-1.5 right-2.5">{totalTxt(c)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TagPropria() {
  return (
    <span className="ml-2 rounded-sm border border-border px-1 py-px text-[9px] uppercase tracking-wide text-muted-foreground">
      próprio
    </span>
  );
}

/**
 * Busca: resultado agrupado por marca (proposta B, escolhida pelo Gustavo em 29/11).
 * Cada grupo tem o logo (ou o nome) da marca e a contagem; a linha vira etiqueta no cartão.
 * Grupos com mais resultados primeiro; empate em ordem alfabética.
 */
function ResultadosPorMarca({
  lista,
  escondidos,
  ...resto
}: Omit<Parameters<typeof Modelos>[0], "linhaEtiqueta" | "mostrarLinha">) {
  if (lista.length === 0) return <Modelos lista={lista} {...resto} />;
  const grupos = new Map<string, CatalogEquip[]>();
  for (const e of lista) {
    const m = e.marca || "Sem marca";
    if (!grupos.has(m)) grupos.set(m, []);
    grupos.get(m)!.push(e);
  }
  const ordem = [...grupos.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  return (
    <div className="space-y-6">
      {ordem.map(([marca, itens]) => (
        <section key={marca} aria-label={marca}>
          <div className="mb-3 flex items-baseline gap-3 border-b-2 border-foreground pb-1.5">
            <h2 className="flex items-center font-display text-[17px] font-bold">
              {temLogo(marca) ? (
                <>
                  <LogoMarca marca={marca} />
                  <span className="sr-only">{marca}</span>
                </>
              ) : (
                marca
              )}
            </h2>
            <span className="text-[12px] text-muted-foreground tabular-nums">
              {itens.length} {itens.length === 1 ? "resultado" : "resultados"}
            </span>
          </div>
          <Modelos lista={itens} linhaEtiqueta {...resto} />
        </section>
      ))}
      <AvisoCorte escondidos={escondidos ?? 0} />
    </div>
  );
}

function AvisoCorte({ escondidos }: { escondidos: number }) {
  if (!escondidos) return null;
  return (
    <p className="mt-2 text-[11px] text-muted-foreground">
      Mostrando os 200 primeiros — há mais {escondidos}{" "}
      {escondidos === 1 ? "resultado" : "resultados"}. Refine a busca.
    </p>
  );
}

function Contador({
  qtd,
  onMenos,
  onMais,
  onApagar,
  onDefinir,
  compacto,
}: {
  qtd: number;
  onMenos: () => void;
  onMais: () => void;
  onApagar?: () => void;
  onDefinir: (n: number) => void;
  compacto?: boolean;
}) {
  return (
    <div className={`flex items-center gap-1.5 shrink-0 ${compacto ? "" : "mt-3"}`}>
      {onApagar && qtd === 0 && (
        <button
          type="button"
          onClick={onApagar}
          aria-label="Apagar equipamento próprio"
          className="size-8 rounded-md border border-border text-muted-foreground flex items-center justify-center"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={onMenos}
        disabled={qtd === 0}
        aria-label="Menos um"
        className="size-8 rounded-md border border-border flex items-center justify-center disabled:opacity-40"
      >
        <Minus className="size-4" />
      </button>
      <QtdDigitavel qtd={qtd} onDefinir={onDefinir} />
      <button
        type="button"
        onClick={onMais}
        aria-label="Mais um"
        className="size-8 rounded-md border border-primary text-primary flex items-center justify-center"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/**
 * Quantidade que parece um número, mas é um campo: clica, digita e confirma com Enter
 * (ou saindo do campo). Esc desfaz. Evita apertar «+» dezenas de vezes.
 */
function QtdDigitavel({ qtd, onDefinir }: { qtd: number; onDefinir: (n: number) => void }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const confirmar = () => {
    if (rascunho == null) return;
    const n = Math.min(999, Math.max(0, Math.floor(Number(rascunho.replace(/\D/g, "")) || 0)));
    setRascunho(null);
    if (n !== qtd) onDefinir(n);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label="Quantidade"
      title="Clique e digite a quantidade"
      value={rascunho ?? String(qtd)}
      onFocus={(ev) => {
        setRascunho(String(qtd));
        ev.currentTarget.select();
      }}
      onChange={(ev) => setRascunho(ev.target.value.replace(/\D/g, "").slice(0, 3))}
      onBlur={confirmar}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") ev.currentTarget.blur();
        if (ev.key === "Escape") {
          setRascunho(null);
          requestAnimationFrame(() => (ev.target as HTMLInputElement).blur());
        }
      }}
      className="w-9 h-8 rounded-md bg-transparent text-center font-display font-extrabold tabular-nums text-[14px] border border-transparent hover:border-border focus:border-primary focus:outline-none cursor-text"
    />
  );
}
