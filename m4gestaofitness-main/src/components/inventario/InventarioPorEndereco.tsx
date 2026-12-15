import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, Copy, Wrench } from "lucide-react";
import { toast } from "sonner";
import { TrilhoM4, TopoCelularM4 } from "@/components/marca/TrilhoM4";
import { ConstelacaoM4 } from "@/components/marca/ConstelacaoM4";
import { CarePhoto } from "@/lib/care/photoUrl";
import { pickCareUnit } from "@/components/care/careUnitStore";
import { listarMeusPaineis } from "@/lib/m4/paineis.functions";
import { lerInventario, type ConjuntoDoInventario, type InventarioDoDono, type PecaDoInventario } from "@/lib/m4/inventario.functions";
import { MEDIDAS, SITUACOES, caminhoDa, caminhoDoEndereco, controleDa, dentroDa, filhasDa, lerEnderecoDoInventario, totalDe, type Categoria } from "@/lib/m4/inventario";
import "@/components/marca/hub.css";
import "@/components/configuracoes/configuracoes.css";
import "@/components/configuracoes/unidades.css";
import "./inventario.css";

/**
 * O inventário pelo endereço (Gustavo 12/12/2026, mockup aprovado): `/<rede>/<unidade>/inventario/<árvore>/<nº>`.
 * O caminho É a árvore de `care_categorias`; um número no fim é a peça — é o endereço que o QR da peça abre.
 * Lê com `lerInventario` (só quem administra o M4, por enquanto: o gerente da unidade e o professor entram com
 * as permissões unificadas, pausadas). Nada se grava aqui: cadastrar e contar seguem em Configurações › Unidades.
 */
export function InventarioPorEndereco({ rede, unidade, resto }: { rede: string; unidade: string; resto: string }) {
  const lerPaineis = useServerFn(listarMeusPaineis);
  const ler = useServerFn(lerInventario);
  const chave = `${rede}/${unidade}`;
  const pq = useQuery({ queryKey: ["m4", "meus-paineis"], queryFn: () => lerPaineis(), staleTime: 60_000, retry: false });
  const painel = pq.data?.paineis.find((p) => p.chave === chave) ?? null;
  const iq = useQuery({
    queryKey: ["m4", "inventario", painel?.empresaId, painel?.unidadeId] as const,
    enabled: !!painel,
    queryFn: () => ler({ data: { empresaId: painel!.empresaId, unidadeId: painel!.unidadeId } }),
  });

  const base = `/${rede}/${unidade}/inventario`;
  const pedacos = resto.split("/").filter(Boolean);
  const lido = iq.data ? lerEnderecoDoInventario(pedacos, iq.data.categorias) : undefined;
  const peca = lido?.numero != null ? (iq.data?.pecas.find((p) => p.numero === lido.numero && dentroDa(p.item.principal, lido.categoria, iq.data!.categorias)) ?? null) : null;
  // O número é único na unidade (D-24): QR curto, ou etiqueta de uma peça que mudou de categoria, vai para o endereço completo.
  const pecaPeloNumero = lido?.numero != null && iq.data ? (iq.data.pecas.find((p) => p.numero === lido.numero) ?? null) : null;
  const canonico = pecaPeloNumero && iq.data ? `${base}/${caminhoDoEndereco(pecaPeloNumero.item.principal ?? "", iq.data.categorias)}/${pecaPeloNumero.numero}` : null;
  const irPara = useNavigate();
  useEffect(() => {
    // a peça numerada só chega aqui pela aba do inventário (?aba=inventario): o redirecionamento a mantém
    if (canonico && canonico !== `${base}/${pedacos.join("/")}`) irPara({ to: canonico as string, search: { aba: "inventario" } as never, replace: true });
  }, [canonico]); // eslint-disable-line react-hooks/exhaustive-deps

  const aviso = pq.isError
    ? "Não consegui ler seus painéis agora."
    : pq.data && !painel
      ? "Este endereço não é um painel seu."
      : iq.isError
        ? (iq.error as Error).message
        : lido === null
          ? "Este endereço não existe no inventário."
          : lido?.numero != null && !peca && !pecaPeloNumero
            ? `Não há peça nº ${lido.numero} aqui.`
            : null;
  const carregando = !aviso && (!pq.data || !iq.data);
  const titulo = peca ? `Nº ${peca.numero}` : "Inventário";

  return (
    <div className="m4h m4-marca m4-tema m4c">
      <TrilhoM4 ativo="configuracoes" />
      <div className="m4h-corpo m4h-corpo--painel">
        <header className="m4h-topo m4h-topo--recorte">
          <ConstelacaoM4 className="m4h-constelacao" cintilar />
          <div className="m4h-miolo">
            <TopoCelularM4 ativo="configuracoes" />
            <h1>{titulo}</h1>
            <p>{painel ? [painel.nome, painel.detalhe].filter(Boolean).join(" · ") : " "}</p>
          </div>
        </header>
        <div className="m4h-base">
          <main className="m4h-miolo" style={{ width: "100%" }}>
            <div className="m4c-item" style={{ maxWidth: "none", paddingTop: 0 }}>
              <div className="un inv">
                {aviso ? (
                  <section className="m4c-caixa" role="alert">
                    <p className="un-nota" style={{ margin: 0 }}>
                      {aviso}{" "}
                      {lido === null || (lido?.numero != null && !peca) ? <Link to={base as string}>Abrir o inventário da unidade</Link> : <Link to="/hub">Voltar ao hub</Link>}
                    </p>
                  </section>
                ) : carregando || !iq.data || !lido || !painel ? (
                  <section className="m4c-caixa" role="status">
                    <p className="un-nota" style={{ margin: 0 }}>Carregando o inventário…</p>
                  </section>
                ) : (
                  <Corpo d={iq.data} base={base} categoria={lido.categoria} peca={peca} zeloId={painel.zeloId ?? null} />
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

type Contagem = { pecas: number; conjuntos: number };

function Corpo({ d, base, categoria, peca, zeloId }: { d: InventarioDoDono; base: string; categoria: string | null; peca: PecaDoInventario | null; zeloId: string | null }) {
  const cats = d.categorias;
  const cont = useMemo(() => {
    const m = new Map<string, Contagem>();
    const somar = (slug: string | null, k: keyof Contagem) => {
      if (!slug) return;
      for (const c of caminhoDa(slug, cats)) {
        const v = m.get(c.slug) ?? { pecas: 0, conjuntos: 0 };
        v[k]++;
        m.set(c.slug, v);
      }
    };
    for (const p of d.pecas) somar(p.item.principal, "pecas");
    for (const c of d.conjuntos) somar(c.item.principal, "conjuntos");
    return m;
  }, [d, cats]);
  const href = (slug: string | null) => (slug ? `${base}/${caminhoDoEndereco(slug, cats)}` : base);
  const cadeia = categoria ? caminhoDa(categoria, cats) : [];
  const atual = cadeia.at(-1) ?? null;
  const filhas = filhasDa(categoria, cats);

  return (
    <>
      <nav aria-label="Caminho" className="inv-trilha">
        {categoria || peca ? <Link to={base as string}>Inventário</Link> : <span aria-current="page">Inventário</span>}
        {cadeia.map((c, i) => (
          <span key={c.slug}>
            <ChevronRight size={14} aria-hidden="true" />
            {i === cadeia.length - 1 && !peca ? <span aria-current="page">{c.nome}</span> : <Link to={href(c.slug) as string}>{c.nome}</Link>}
          </span>
        ))}
        {peca && (
          <span>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Nº {peca.numero}</span>
          </span>
        )}
      </nav>

      <div className="inv-grade">
        <section className="m4c-caixa inv-arvore" aria-label="Árvore do inventário">
          <Arvore pai={null} cats={cats} categoria={categoria} cont={cont} href={href} />
        </section>

        {peca ? (
          <FichaPeca p={peca} d={d} voltar={href(categoria)} endereco={`${base}/${caminhoDoEndereco(categoria ?? "", cats)}/${peca.numero}`} zeloId={zeloId} />
        ) : filhas.length ? (
          <section className="m4c-caixa">
            <h2 className="inv-h2">{atual?.nome ?? "Inventário da unidade"}</h2>
            <div className="inv-cartoes">
              {filhas.map((f) => {
                const n = cont.get(f.slug);
                return (
                  <Link key={f.slug} to={href(f.slug) as string} className="inv-cartao">
                    <b>{f.nome}</b>
                    <span>{rotuloDaContagem(n)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : atual ? (
          <Folha c={atual} d={d} href={href} />
        ) : null}
      </div>
    </>
  );
}

const rotuloDaContagem = (n: Contagem | undefined) => {
  if (!n || (!n.pecas && !n.conjuntos)) return "nada cadastrado";
  const p = n.pecas ? `${n.pecas} ${n.pecas === 1 ? "peça" : "peças"}` : null;
  const c = n.conjuntos ? `${n.conjuntos} ${n.conjuntos === 1 ? "item contado" : "itens contados"}` : null;
  return [p, c].filter(Boolean).join(" · ");
};

function Arvore({ pai, cats, categoria, cont, href }: { pai: string | null; cats: Categoria[]; categoria: string | null; cont: Map<string, Contagem>; href: (s: string | null) => string }) {
  const abertos = new Set(categoria ? caminhoDa(categoria, cats).map((c) => c.slug) : []);
  return (
    <ul className={pai ? "inv-ramo" : "inv-raiz"}>
      {filhasDa(pai, cats).map((c) => {
        const n = cont.get(c.slug);
        const total = (n?.pecas ?? 0) + (n?.conjuntos ?? 0);
        return (
          <li key={c.slug}>
            <Link to={href(c.slug) as string} className={`inv-no${abertos.has(c.slug) ? " inv-no--aberto" : ""}${c.slug === categoria ? " inv-no--atual" : ""}${total ? "" : " inv-no--vazio"}`} aria-current={c.slug === categoria ? "page" : undefined}>
              <span>{c.nome}</span>
              {total ? <span className="inv-num">{total}</span> : null}
            </Link>
            {abertos.has(c.slug) && <Arvore pai={c.slug} cats={cats} categoria={categoria} cont={cont} href={href} />}
          </li>
        );
      })}
    </ul>
  );
}

function Folha({ c, d, href }: { c: Categoria; d: InventarioDoDono; href: (s: string | null) => string }) {
  const cats = d.categorias;
  const pecas = d.pecas.filter((p) => dentroDa(p.item.principal, c.slug, cats));
  const conjuntos = d.conjuntos.filter((x) => dentroDa(x.item.principal, c.slug, cats));
  const porQuantidade = controleDa(c.slug, cats) === "quantidade";
  return (
    <section className="m4c-caixa">
      <div className="inv-cab">
        <h2 className="inv-h2">{c.nome}</h2>
        <span className="un-nota inv-num">{porQuantidade ? `${conjuntos.length} ${conjuntos.length === 1 ? "item" : "itens"}` : `${pecas.length} ${pecas.length === 1 ? "peça" : "peças"}`}</span>
      </div>
      {porQuantidade ? (
        conjuntos.length ? (
          <ul className="inv-lista">
            {conjuntos.map((x) => (
              <Conjunto key={x.id} x={x} d={d} />
            ))}
          </ul>
        ) : (
          <p className="un-nota">Contado por quantidade (sem número nem QR por peça). Nada contado ainda — a contagem se faz em Configurações › Unidades › Inventário.</p>
        )
      ) : pecas.length ? (
        <div className="inv-pecas">
          {pecas.map((p) => (
            <Link key={p.id} to={`${href(c.slug)}/${p.numero}` as string} search={{ aba: "inventario" } as never} className="inv-peca">
              <CarePhoto src={p.item.foto ?? undefined} alt="" className="inv-foto" />
              <span className="inv-peca-txt">
                <b className="inv-num">Nº {p.numero ?? "—"}</b>
                <span className="inv-peca-nome">{p.item.nome}</span>
                <span className="inv-peca-sub">{p.item.marca ?? "marca a cadastrar"}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="un-nota">Nenhuma peça cadastrada aqui ainda.</p>
      )}
    </section>
  );
}

function Conjunto({ x, d }: { x: ConjuntoDoInventario; d: InventarioDoDono }) {
  const area = d.areas.find((a) => a.id === x.areaId)?.nome ?? "sem área";
  return (
    <li className="inv-linha">
      <CarePhoto src={x.item.foto ?? undefined} alt="" className="inv-foto inv-foto--mini" />
      <span>
        <b>{x.item.nome}</b>
        <span className="inv-peca-sub">
          {[x.item.marca, area, x.ultimaContagem ? `contado em ${new Date(x.ultimaContagem.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "nunca contado"].filter(Boolean).join(" · ")}
        </span>
      </span>
      <b className="inv-num">
        {totalDe(x.quantidades)} {MEDIDAS[x.medida]}
      </b>
    </li>
  );
}

function FichaPeca({ p, d, voltar, endereco, zeloId }: { p: PecaDoInventario; d: InventarioDoDono; voltar: string; endereco: string; zeloId: string | null }) {
  const navigate = useNavigate();
  const area = d.areas.find((a) => a.id === p.areaId);
  const compra = [p.compraData ? p.compraData.split("-").reverse().join("/") : null, p.compraValor != null ? p.compraValor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : null, p.compraNota ? `NF ${p.compraNota}` : null].filter(Boolean).join(" · ");
  const linha = (rot: string, val: string | null) => (
    <div className="inv-dado">
      <span>{rot}</span>
      <span className={val ? undefined : "inv-vazio"}>{val ?? "não informado"}</span>
    </div>
  );
  const abrirNoZelo = (chamado: boolean) => {
    if (zeloId) pickCareUnit(zeloId);
    navigate({ to: "/zelo/equipamentos", search: (chamado ? { mid: p.id, report: 1 } : { mid: p.id }) as never });
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + `${endereco.slice(0, endereco.indexOf("/inventario/") + "/inventario/".length)}${(p.item.principal ?? "equipamentos").split("/").at(-1)}/${p.numero}`);
      toast.success("Endereço copiado.");
    } catch {
      toast.error("Não consegui copiar o endereço.");
    }
  };
  return (
    <section className="m4c-caixa">
      <Link to={voltar as string} className="inv-volta">
        <ChevronLeft size={16} aria-hidden="true" /> Voltar para a lista
      </Link>
      <div className="inv-ficha">
        <CarePhoto src={p.item.foto ?? undefined} alt={p.item.nome} className="inv-foto inv-foto--grande" />
        <div>
          <div className="inv-num inv-sobre">Nº {p.numero}</div>
          <h2 className="inv-h2" style={{ margin: "2px 0 4px" }}>{p.item.nome}</h2>
          <p className="un-nota" style={{ marginTop: 0 }}>{[p.item.marca, p.item.codigo].filter(Boolean).join(" · ") || "marca a cadastrar"}</p>
          {linha("Situação", SITUACOES[p.situacao as keyof typeof SITUACOES] ?? p.situacao)}
          {linha("Área", area ? [area.nome, area.lugar].filter(Boolean).join(" · ") : null)}
          {linha("Nº de série", p.serie)}
          {linha("Compra", compra || null)}
          <div className="un-acoes inv-acoes">
            <button type="button" className="un-bt" onClick={() => abrirNoZelo(true)} disabled={!zeloId} title={zeloId ? undefined : "Esta unidade ainda não está no Zelo."}>
              <Wrench size={15} aria-hidden="true" /> Abrir chamado no Zelo
            </button>
            <Link to={endereco as string} className="un-bt-cl">
              Ver a manutenção
            </Link>
            <button type="button" className="un-bt-cl" onClick={copiar}>
              <Copy size={15} aria-hidden="true" /> Copiar endereço
            </button>
          </div>
          <p className="un-nota inv-endereco">
            Endereço do QR: <b>{`${endereco.slice(0, endereco.indexOf("/inventario/") + "/inventario/".length)}${(p.item.principal ?? "equipamentos").split("/").at(-1)}/${p.numero}`}</b>
          </p>
        </div>
      </div>
    </section>
  );
}
