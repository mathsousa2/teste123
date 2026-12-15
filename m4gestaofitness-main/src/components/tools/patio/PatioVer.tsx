import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { useFamilias } from "@/lib/care/fichaTecnica";
import { AlertTriangle, ArrowLeftRight, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { EquipFoto } from "@/components/tools/patio/EquipFoto";
import { CampoBuscaPatio } from "@/components/tools/patio/BuscaPatio";
import { FichaMaquina } from "@/components/tools/patio/FichaMaquina";
import {
  SETORES,
  SETOR_LABEL,
  matchBusca,
  medidaLabel,
  type CatalogEquip,
} from "@/lib/tools/patioCatalog";
import { M2_POR_ESTACAO, type PatioItem } from "@/lib/tools/patio";

type Linha = {
  /** null quando o item não existe mais no catálogo (removido ou renomeado) */
  equip: CatalogEquip | null;
  item: PatioItem;
  medida: string | null;
};

/**
 * Controles de edição da lista. São OPCIONAIS: sem eles (pátio real da unidade,
 * que é somente leitura) o componente renderiza exatamente como antes.
 */
export type PatioVerEdicao = {
  /** catálogo inteiro, para a busca do painel de troca */
  catalogo: CatalogEquip[];
  /** qtd <= 0 remove o item */
  onQtd: (equipId: string, qtd: number) => void;
  /** troca o produto preservando a quantidade */
  onTrocar: (equipId: string, novo: CatalogEquip) => void;
  /** repõe um item removido, com a quantidade que ele tinha (desfazer) */
  onRepor: (item: PatioItem) => void;
};

/** Modo VER: a lista do pátio, agrupada por "Setor — Marca · Linha". */
export function PatioVer({
  itens,
  catalogo,
  fotos,
  edicao,
  busca = "",
  onLimparBusca,
  onBusca,
  onAbrirCatalogo,
}: {
  /** marca/linha viram atalho para o catálogo (modo Editar) — sem cara de botão (01/12) */
  onAbrirCatalogo?: (marca: string, linha?: string) => void;
  itens: PatioItem[];
  catalogo: Map<string, CatalogEquip>;
  fotos: boolean;
  edicao?: PatioVerEdicao;
  /** busca da TELA: esconde linhas, não muda os números nem a exportação */
  busca?: string;
  onLimparBusca?: () => void;
  /** com ele, o campo de busca fica logo acima da lista (01/12) */
  onBusca?: (v: string) => void;
}) {
  useLogosMarcas(); // redesenha quando o cadastro de logos chega do banco
  const linhas = useMemo<Linha[]>(() => {
    const out: Linha[] = [];
    for (const it of itens) {
      if (!it.qtd) continue;
      const equip = catalogo.get(it.equip_id) ?? null;
      const comp = it.comprimento_cm ?? equip?.comprimento_cm ?? null;
      const larg = it.largura_cm ?? equip?.largura_cm ?? null;
      out.push({
        equip,
        item: it,
        medida: medidaLabel({ comprimento_cm: comp, largura_cm: larg }),
      });
    }
    return out;
  }, [itens, catalogo]);

  const orfas = useMemo(() => linhas.filter((l) => !l.equip), [linhas]);
  const conhecidas = useMemo(() => linhas.filter((l) => l.equip), [linhas]);

  // os números do topo contam TUDO, inclusive o que saiu do catálogo
  const estacoes = linhas.reduce((a, l) => a + l.item.qtd, 0);
  const modelos = linhas.length;
  const marcas = new Set(conhecidas.map((l) => l.equip!.marca)).size;
  const m2 = Math.round(estacoes * M2_POR_ESTACAO);

  // recorte APENAS visual: quem não casa com a busca some da lista
  const termo = busca.trim();
  const conhecidasVis = useMemo(
    () => (termo ? conhecidas.filter((l) => matchBusca(l.equip!, termo)) : conhecidas),
    [conhecidas, termo],
  );
  const orfasVis = useMemo(
    () => (termo ? orfas.filter((l) => casaTexto(l.item.equip_id, termo)) : orfas),
    [orfas, termo],
  );
  const modelosVis = conhecidasVis.length + orfasVis.length;

  const grupos = useMemo(() => {
    const map = new Map<string, { setor: string; marca: string; linha: string; itens: Linha[] }>();
    for (const l of conhecidasVis) {
      const e = l.equip!;
      const k = `${e.setor}|${e.marca}|${e.linha}`;
      if (!map.has(k)) map.set(k, { setor: e.setor, marca: e.marca, linha: e.linha, itens: [] });
      map.get(k)!.itens.push(l);
    }
    const ordemSetor = (s: string) => {
      const i = SETORES.indexOf(s as never);
      return i < 0 ? 99 : i;
    };
    return [...map.values()].sort(
      (a, b) =>
        ordemSetor(a.setor) - ordemSetor(b.setor) ||
        a.marca.localeCompare(b.marca) ||
        a.linha.localeCompare(b.linha),
    );
  }, [conhecidasVis]);

  // uma linha "aberta" por vez: hover no desktop, toque no celular
  const [ativa, setAtiva] = useState<string | null>(null);
  const [fixa, setFixa] = useState<string | null>(null);
  const [trocando, setTrocando] = useState<string | null>(null);
  // ficha da máquina (01/12): abre ao clicar na foto ou no nome
  const [ficha, setFicha] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement | null>(null);

  const fechar = useCallback(() => {
    setAtiva(null);
    setFixa(null);
    setTrocando(null);
  }, []);

  useEffect(() => {
    if (!edicao) return;
    if (!fixa && !trocando) return;
    const fora = (ev: Event) => {
      const alvo = ev.target as Node | null;
      if (alvo && raiz.current?.contains(alvo)) return;
      fechar();
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [edicao, fixa, trocando, fechar]);

  const controles = edicao
    ? {
        edicao,
        ativa,
        trocando,
        onEntrar: (k: string) => setAtiva((a) => (fixa && fixa !== k ? a : k)),
        onSair: (k: string) =>
          setAtiva((a) => (fixa === k || trocando === k ? a : a === k ? null : a)),
        onTocar: (k: string) => {
          if (fixa === k) {
            fechar();
          } else {
            setFixa(k);
            setAtiva(k);
            setTrocando(null);
          }
        },
        onTrocar: (k: string | null) => {
          setTrocando(k);
          if (k) {
            setFixa(k);
            setAtiva(k);
          }
        },
        fechar,
      }
    : null;

  return (
    <div ref={raiz}>
      <div className="grid grid-cols-3 gap-3">
        <Numero valor={estacoes} rotulo="estações" />
        <Numero valor={modelos} rotulo="modelos" />
        <Numero valor={marcas} rotulo="marcas" />
      </div>
      <p className="mt-3 text-[12px] text-muted-foreground">
        Pede ≈ <strong className="text-foreground">{m2} m²</strong> de salão, no padrão da Rio das
        Pedras
      </p>

      {onBusca && linhas.length > 0 && (
        <CampoBuscaPatio grande valor={busca} onValor={onBusca} className="mt-5" />
      )}

      {termo && linhas.length > 0 && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 text-[12px] text-muted-foreground">
            Buscando “<strong className="text-foreground">{termo}</strong>” ·{" "}
            <strong className="text-foreground tabular-nums">{modelosVis}</strong> de{" "}
            <span className="tabular-nums">{modelos}</span> modelos
          </span>
          {onLimparBusca && (
            <button
              type="button"
              onClick={onLimparBusca}
              className="shrink-0 text-[12px] font-semibold text-muted-foreground hover:text-foreground"
            >
              limpar
            </button>
          )}
        </div>
      )}

      {linhas.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
          <div className="font-display font-bold">Pátio vazio</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Toque em “Editar” para escolher marcas e modelos.
          </p>
        </div>
      ) : termo && modelosVis === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
          <div className="font-display font-bold">Nenhuma máquina do pátio casa com “{termo}”.</div>
          {onLimparBusca && (
            <button
              type="button"
              onClick={onLimparBusca}
              className="mt-3 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground"
            >
              Limpar busca
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 flex flex-col">
          {grupos.map((g, gi) => {
            // mesma organização do PDF (23/11): tipo (aba) › marca (uma vez) › linha (discreta) › máquinas recuadas
            const novoTipo = gi === 0 || grupos[gi - 1].setor !== g.setor;
            const novaMarca = novoTipo || grupos[gi - 1].marca !== g.marca;
            const doTipo = grupos.filter((x) => x.setor === g.setor);
            const marcasNoTipo = new Set(doTipo.map((x) => x.marca)).size;
            const linhasDaMarca = doTipo.filter((x) => x.marca === g.marca);
            return (
              <section key={`${g.setor}|${g.marca}|${g.linha}`}>
                {novoTipo && (
                  <div
                    className={`flex items-end border-b-2 border-primary ${gi === 0 ? "mt-2" : "mt-10"} mb-4`}
                  >
                    <span className="rounded-t-md bg-primary px-4 pb-1.5 pt-2 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground">
                      {SETOR_LABEL[g.setor] ?? g.setor}
                    </span>
                    <span className="ml-auto pb-1.5 text-[12px] font-bold tabular-nums">
                      <Totais itens={doTipo.flatMap((x) => x.itens)} />
                    </span>
                  </div>
                )}
                {novaMarca && (
                  <div className={`flex items-center gap-3 ${novoTipo ? "" : "mt-7"} mb-1`}>
                    <AtalhoCatalogo
                      onClick={onAbrirCatalogo ? () => onAbrirCatalogo(g.marca) : undefined}
                      rotulo={`Abrir ${g.marca} no catálogo`}
                    >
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
                    </AtalhoCatalogo>
                    {/* tipo com uma marca só: o total já está na aba */}
                    {marcasNoTipo > 1 && (
                      <span className="ml-auto text-[12px] font-bold tabular-nums">
                        <Totais itens={linhasDaMarca.flatMap((x) => x.itens)} />
                      </span>
                    )}
                  </div>
                )}
                {/* linhas e máquinas recuadas sob a marca, com filete à esquerda */}
                <div className="ml-2 border-l-2 border-border pl-4 pb-3">
                  <div className="flex items-center pt-1.5 pb-1">
                    <AtalhoCatalogo
                      onClick={
                        onAbrirCatalogo ? () => onAbrirCatalogo(g.marca, g.linha) : undefined
                      }
                      rotulo={`Abrir ${g.marca} · ${g.linha} no catálogo`}
                    >
                      <span className="font-display text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground group-hover/atalho:text-foreground">
                        {g.linha}
                      </span>
                    </AtalhoCatalogo>
                    {/* marca com uma linha só: o total já está na marca */}
                    {linhasDaMarca.length > 1 && (
                      <span className="ml-auto text-[11px] font-semibold text-muted-foreground tabular-nums">
                        {unidadesTxt(g.itens)}
                      </span>
                    )}
                  </div>
                  <ul className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
                    {g.itens.map((l) => (
                      <LinhaItem
                        key={l.equip!.key}
                        chave={l.equip!.key}
                        linha={l}
                        fotos={fotos}
                        controles={controles}
                        onAbrir={() => setFicha(l.equip!.key)}
                      />
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}

          {orfasVis.length > 0 && <ForaDoCatalogo linhas={orfasVis} controles={controles} />}
        </div>
      )}

      <Ficha
        linha={ficha ? (conhecidas.find((l) => l.equip!.key === ficha) ?? null) : null}
        edicao={edicao}
        onFechar={() => setFicha(null)}
        onTrocar={(k) => {
          setFicha(null);
          controles?.onTrocar(k);
        }}
      />
    </div>
  );
}

/** A ficha ligada à edição da lista: mesma quantidade, mesmo «desfazer» ao remover. */
function Ficha({
  linha,
  edicao,
  onFechar,
  onTrocar,
}: {
  linha: Linha | null;
  edicao?: PatioVerEdicao;
  onFechar: () => void;
  onTrocar: (chave: string) => void;
}) {
  const e = linha?.equip ?? null;
  const item = linha?.item ?? null;
  const remover = () => {
    if (!edicao || !item || !e) return;
    const guardado = { ...item };
    edicao.onQtd(item.equip_id, 0);
    onFechar();
    toast(`${e.nome} saiu do pátio`, {
      action: { label: "Desfazer", onClick: () => edicao.onRepor(guardado) },
    });
  };
  return (
    <FichaMaquina
      equip={e}
      item={item}
      onFechar={onFechar}
      onQtd={edicao && item ? (n) => edicao.onQtd(item.equip_id, n) : undefined}
      onRemover={edicao ? remover : undefined}
      onTrocar={edicao && e ? () => onTrocar(e.key) : undefined}
    />
  );
}

/** «N unidades» */
function unidadesTxt(itens: Linha[]): string {
  const un = itens.reduce((t, l) => t + (l.item.qtd || 0), 0);
  return `${un} ${un === 1 ? "unidade" : "unidades"}`;
}

/**
 * «146 unidades · 65 modelos» — os mesmos números do PDF. Conta o que está na
 * tela: com filtro ou busca, acompanha.
 */
function Totais({ itens }: { itens: Linha[] }) {
  return (
    <>
      {unidadesTxt(itens)}
      {itens.length > 1 && (
        <span className="font-medium text-muted-foreground"> · {itens.length} modelos</span>
      )}
    </>
  );
}

type Controles = {
  edicao: PatioVerEdicao;
  ativa: string | null;
  trocando: string | null;
  onEntrar: (k: string) => void;
  onSair: (k: string) => void;
  onTocar: (k: string) => void;
  onTrocar: (k: string | null) => void;
  fechar: () => void;
};

/** Marca/linha clicável sem parecer caixa: em repouso igual a antes; no hover aparece «catálogo →». */
function AtalhoCatalogo({
  onClick,
  rotulo,
  children,
}: {
  onClick?: () => void;
  rotulo: string;
  children: ReactNode;
}) {
  if (!onClick) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={onClick}
      title={rotulo}
      aria-label={rotulo}
      className="group/atalho inline-flex items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
      <span className="text-[11px] font-semibold text-muted-foreground opacity-0 transition-opacity group-hover/atalho:opacity-100 group-focus-visible/atalho:opacity-100">
        catálogo →
      </span>
    </button>
  );
}

/** Uma linha da lista. Em repouso é idêntica à de antes. */
function LinhaItem({
  chave,
  linha,
  fotos,
  controles,
  onAbrir,
}: {
  chave: string;
  linha: Linha;
  fotos: boolean;
  controles: Controles | null;
  onAbrir: () => void;
}) {
  const e = linha.equip!;
  const aberta = controles?.ativa === chave;
  const painel = controles?.trocando === chave;

  return (
    <li
      onMouseEnter={controles ? () => controles.onEntrar(chave) : undefined}
      onMouseLeave={controles ? () => controles.onSair(chave) : undefined}
      onClick={controles ? () => controles.onTocar(chave) : undefined}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        {/* foto + nome abrem a ficha da máquina (01/12) */}
        <button
          type="button"
          onClick={(ev) => {
            ev.stopPropagation();
            onAbrir();
          }}
          aria-label={`Ver ficha de ${e.nome}`}
          className="group flex min-w-0 flex-1 items-center gap-3 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {fotos && (
            <EquipFoto
              equip={e}
              className="size-12 rounded-md shrink-0 transition-shadow group-hover:ring-2 group-hover:ring-primary/30"
              plateTextClass="text-[9px]"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-[13px] truncate group-hover:underline underline-offset-2">
              {e.nome}
              {e.origem === "own" && (
                <span className="ml-2 rounded-sm border border-border px-1 py-px text-[9px] uppercase tracking-wide text-muted-foreground">
                  próprio
                </span>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              {[e.codigo, linha.medida ?? "sem medida"].filter(Boolean).join(" · ")}
            </div>
          </div>
        </button>
        <Direita
          chave={chave}
          item={linha.item}
          nome={e.nome}
          aberta={aberta}
          painelAberto={painel}
          controles={controles}
        />
      </div>

      {painel && controles && (
        <PainelTroca
          atual={e}
          catalogo={controles.edicao.catalogo}
          onEscolher={(novo) => {
            controles.edicao.onTrocar(linha.item.equip_id, novo);
            controles.fechar();
          }}
          onFechar={() => controles.onTrocar(null)}
        />
      )}
    </li>
  );
}

/** Quantidade em repouso; contador + trocar + remover quando a linha está ativa. */
function Direita({
  chave,
  item,
  nome,
  aberta,
  painelAberto,
  controles,
}: {
  chave: string;
  item: PatioItem;
  nome: string;
  aberta: boolean;
  painelAberto: boolean;
  controles: Controles | null;
}) {
  if (!controles || !aberta) {
    return (
      <div className="font-display font-extrabold text-[15px] tabular-nums shrink-0">
        {item.qtd}
      </div>
    );
  }

  const { edicao } = controles;

  const remover = () => {
    const guardado = { ...item };
    edicao.onQtd(item.equip_id, 0);
    controles.fechar();
    toast(`${nome} saiu do pátio`, {
      action: { label: "Desfazer", onClick: () => edicao.onRepor(guardado) },
    });
  };

  return (
    <div
      className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150"
      onClick={(ev) => ev.stopPropagation()}
    >
      <BotaoIcone
        rotulo="Trocar equipamento"
        onClick={() => controles.onTrocar(painelAberto ? null : chave)}
        ativo={painelAberto}
      >
        <ArrowLeftRight className="size-4" />
      </BotaoIcone>
      <BotaoIcone rotulo="Remover do pátio" onClick={remover} destrutivo>
        <Trash2 className="size-4" />
      </BotaoIcone>
      <div className="ml-1 flex items-center gap-1 rounded-lg border border-border px-1 py-0.5">
        <BotaoIcone
          rotulo="Diminuir quantidade"
          onClick={() => (item.qtd <= 1 ? remover() : edicao.onQtd(item.equip_id, item.qtd - 1))}
        >
          <Minus className="size-4" />
        </BotaoIcone>
        <span className="min-w-[1.75rem] text-center font-display font-extrabold text-[15px] tabular-nums">
          {item.qtd}
        </span>
        <BotaoIcone
          rotulo="Aumentar quantidade"
          onClick={() => edicao.onQtd(item.equip_id, item.qtd + 1)}
        >
          <Plus className="size-4" />
        </BotaoIcone>
      </div>
    </div>
  );
}

function BotaoIcone({
  children,
  rotulo,
  onClick,
  destrutivo,
  ativo,
}: {
  children: ReactNode;
  rotulo: string;
  onClick: () => void;
  destrutivo?: boolean;
  ativo?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className={`rounded-md p-1.5 transition-colors ${
        destrutivo
          ? "text-muted-foreground hover:text-destructive"
          : ativo
            ? "text-primary"
            : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

/** m² por estação de um produto, quando ele tem as duas medidas. */
function m2De(e: { comprimento_cm: number | null; largura_cm: number | null }): number | null {
  if (e.comprimento_cm == null || e.largura_cm == null) return null;
  return (e.comprimento_cm * e.largura_cm) / 10000;
}

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Busca livre num texto solto — usada nos itens fora do catálogo (só o equip_id). */
function casaTexto(alvo: string, termo: string): boolean {
  const t = semAcento(termo).trim();
  if (!t) return true;
  const a = semAcento(alvo);
  return t.split(/\s+/).every((p) => a.includes(p));
}

const IRRELEVANTES = new Set(["de", "do", "da", "com", "para", "em", "e", "the"]);

function palavrasChave(nome: string): string[] {
  return semAcento(nome)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !IRRELEVANTES.has(p));
}

/** Painel de troca: busca no catálogo inteiro, sem recorte de setor. */
function PainelTroca({
  atual,
  catalogo,
  onEscolher,
  onFechar,
}: {
  atual: CatalogEquip | null;
  catalogo: CatalogEquip[];
  onEscolher: (e: CatalogEquip) => void;
  onFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    campo.current?.focus();
  }, []);

  const m2Atual = atual ? m2De(atual) : null;

  // 02/12: a mesma FAMÍLIA (exercício + carga + braços, pesquisada na ficha oficial) vem antes;
  // sem família pesquisada, cai no parecido pelo nome, como antes.
  const fam = useFamilias().data;
  const familiaAtual = atual && atual.origem === "care" ? (fam?.porProduto.get(atual.id) ?? null) : null;
  const nomeFamilia = familiaAtual ? (fam?.familias.get(familiaAtual)?.nome ?? null) : null;

  const mesmaFamilia = useMemo(() => {
    if (!atual || !familiaAtual || !fam) return [];
    return catalogo
      .filter((e) => e.key !== atual.key && e.origem === "care" && fam.porProduto.get(e.id) === familiaAtual)
      .sort((a, b) => {
        // mesmo eixo primeiro (02/12, «família semelhante»)
        const ex = fam.eixoDe.get(atual.id);
        const px = fam.pilhasDe.get(atual.id);
        const pt = (e: CatalogEquip) =>
          Number(!!ex && fam.eixoDe.get(e.id) === ex) + Number(px === "2" && fam.pilhasDe.get(e.id) === "2") * 2;
        const ma = pt(a);
        const mb = pt(b);
        return mb - ma || a.marca.localeCompare(b.marca) || a.nome.localeCompare(b.nome);
      });
  }, [atual, catalogo, familiaAtual, fam]);

  const sugestoes = useMemo(() => {
    if (!atual) return [];
    const alvo = palavrasChave(atual.nome);
    if (alvo.length === 0) return [];
    const ja = new Set(mesmaFamilia.map((e) => e.key));
    const pontuado: { e: CatalogEquip; p: number }[] = [];
    for (const e of catalogo) {
      if (e.key === atual.key || ja.has(e.key)) continue;
      const p = palavrasChave(e.nome).filter((w) => alvo.includes(w)).length;
      if (p > 0) pontuado.push({ e, p });
    }
    return pontuado
      .sort((a, b) => b.p - a.p || a.e.nome.localeCompare(b.e.nome))
      .slice(0, mesmaFamilia.length ? 6 : 12)
      .map((x) => x.e);
  }, [atual, catalogo, mesmaFamilia]);

  const achados = useMemo(() => {
    const t = busca.trim();
    if (!t) return null;
    return catalogo.filter((e) => matchBusca(e, t)).slice(0, 40);
  }, [busca, catalogo]);

  const lista = achados ?? sugestoes;

  return (
    <div
      className="border-t border-border bg-muted/20 px-3 py-3"
      onClick={(ev) => ev.stopPropagation()}
    >
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            ref={campo}
            value={busca}
            onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Buscar em todo o catálogo"
            className="pl-8 h-9 text-[13px]"
          />
        </div>
        <button
          type="button"
          aria-label="Fechar troca"
          onClick={onFechar}
          className="rounded-md p-1.5 text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {!achados && mesmaFamilia.length > 0 && (
        <>
          <div className="mt-3 text-[11px] uppercase tracking-[0.16em] text-primary font-semibold">
            Equivalentes · mesma família
          </div>
          {nomeFamilia && <div className="text-[11.5px] text-muted-foreground">{nomeFamilia}</div>}
          <ul className="mt-2 flex flex-col gap-1.5 max-h-[320px] overflow-y-auto">
            {mesmaFamilia.map((e) => (
              <li key={e.key}>
                <OpcaoTroca e={e} m2Atual={m2Atual} onEscolher={onEscolher} />
              </li>
            ))}
          </ul>
        </>
      )}

      {!achados && (
        <div className="mt-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-semibold">
          {mesmaFamilia.length ? "Parecidos pelo nome" : "Sugestões · mesmo exercício"}
        </div>
      )}

      {lista.length === 0 ? (
        <p className="mt-3 text-[12px] text-muted-foreground">
          {achados ? "Nada encontrado no catálogo." : "Sem sugestões parecidas."}
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5 max-h-[320px] overflow-y-auto">
          {lista.map((e) => (
            <li key={e.key}>
              <OpcaoTroca e={e} m2Atual={m2Atual} onEscolher={onEscolher} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OpcaoTroca({
  e,
  m2Atual,
  onEscolher,
}: {
  e: CatalogEquip;
  m2Atual: number | null;
  onEscolher: (e: CatalogEquip) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onEscolher(e)}
      className="w-full flex items-center gap-3 rounded-lg border border-border bg-card px-2.5 py-2 text-left hover:border-primary/50"
    >
      <EquipFoto equip={e} className="size-10 rounded-md shrink-0" plateTextClass="text-[8px]" lazy />
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-[12.5px] truncate">{e.nome}</div>
        <div className="text-[11px] text-muted-foreground truncate">
          {[e.marca, e.linha, e.codigo, medidaLabel(e) ?? "sem medida"].filter(Boolean).join(" · ")}
        </div>
      </div>
      <Metragem opcao={e} m2Atual={m2Atual} />
    </button>
  );
}

/** Diferença de metragem por estação (ou absoluta, sem referência). */
function Metragem({ opcao, m2Atual }: { opcao: CatalogEquip; m2Atual: number | null }) {
  const m2 = m2De(opcao);
  if (m2 == null) {
    return (
      <span className="shrink-0 text-[10.5px] text-muted-foreground text-right max-w-[92px]">
        metragem não publicada
      </span>
    );
  }
  const fmt = (n: number) => n.toFixed(2).replace(".", ",");
  if (m2Atual == null) {
    return (
      <span className="shrink-0 text-[11px] tabular-nums font-semibold text-muted-foreground">
        {fmt(m2)} m²
      </span>
    );
  }
  const d = m2 - m2Atual;
  if (Math.abs(d) < 0.005) {
    return (
      <span className="shrink-0 text-[11px] tabular-nums font-semibold text-muted-foreground">
        mesma área
      </span>
    );
  }
  return (
    <span
      className={`shrink-0 text-[11px] tabular-nums font-semibold ${
        d < 0 ? "text-positive" : "text-destructive"
      }`}
    >
      {d < 0 ? "−" : "+"}
      {fmt(Math.abs(d))} m²
    </span>
  );
}

/** Itens cuja chave não existe mais no catálogo: continuam contando e aparecem aqui. */
export function ForaDoCatalogo({
  linhas,
  controles,
}: {
  linhas: { item: PatioItem }[];
  controles?: Controles | null;
}) {
  return (
    <section>
      <div className="text-[11px] uppercase tracking-[0.18em] text-[var(--warning)] font-semibold">
        Fora do catálogo
      </div>
      <ul className="mt-2 rounded-xl border border-warning/50 bg-warning/5 divide-y divide-warning/20 overflow-hidden">
        {linhas.map((l) => {
          const chave = `orfa:${l.item.equip_id}`;
          const aberta = controles?.ativa === chave;
          const painel = controles?.trocando === chave;
          return (
            <li
              key={l.item.equip_id}
              onMouseEnter={controles ? () => controles.onEntrar(chave) : undefined}
              onMouseLeave={controles ? () => controles.onSair(chave) : undefined}
              onClick={controles ? () => controles.onTocar(chave) : undefined}
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <AlertTriangle className="size-4 text-[var(--warning)] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[13px] text-[var(--warning)]">
                    Equipamento fora do catálogo — foi removido ou renomeado
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate font-mono">
                    {l.item.equip_id}
                  </div>
                </div>
                <Direita
                  chave={chave}
                  item={l.item}
                  nome="Equipamento fora do catálogo"
                  aberta={!!aberta}
                  painelAberto={!!painel}
                  controles={controles ?? null}
                />
              </div>
              {painel && controles && (
                <PainelTroca
                  atual={null}
                  catalogo={controles.edicao.catalogo}
                  onEscolher={(novo) => {
                    controles.edicao.onTrocar(l.item.equip_id, novo);
                    controles.fechar();
                  }}
                  onFechar={() => controles.onTrocar(null)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="font-display font-extrabold text-3xl tabular-nums leading-none">{valor}</div>
      <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-semibold">
        {rotulo}
      </div>
    </div>
  );
}
