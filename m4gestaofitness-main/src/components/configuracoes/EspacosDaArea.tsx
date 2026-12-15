import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronDown, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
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
import {
  ACESSOS,
  agruparPecas,
  areaTemPne,
  espacoNovo,
  EXTRAS_BANCADA,
  faixaDePortas,
  NOME_AQUECIMENTO,
  NOME_FECHADURA,
  pecasDoEspaco,
  type Aquecimento,
  type Espaco,
  type EspacoTipo,
  type Fechadura,
  type Formato,
} from "@/lib/m4/espacos";
import { listarEspacos, salvarAquecimento, salvarEspaco, tirarEspaco } from "@/lib/m4/espacos.functions";

/**
 * Espaços de um vestiário ou banheiro (0246, Gustavo 11–12/12/2026): quantos há de cada tipo; cada espaço numerado
 * (nunca reaproveitado) prevê as peças do inventário com a posição. Banheiro não tem box nem armários (vem do dado).
 * O aquecimento de água é da instalação do imóvel — até Imóveis › Instalações existir, fica aqui, um campo só.
 */
const LINHA = { flexDirection: "row", alignItems: "center", gap: 6 } as const;
const BOTAO = { all: "unset", cursor: "pointer", display: "flex", gap: 8, alignItems: "center", flex: 1, minWidth: 0 } as const;
const QUIETO = "#4a5f63"; // 4,67:1 sobre #DBD6CC (o apoio do tema claro)

function Contador({ valor, mudar, rotulo, min = 0, desligado }: { valor: number; mudar: (n: number) => void; rotulo: string; min?: number; desligado?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }} role="group" aria-label={rotulo}>
      <button type="button" className="un-bt-cl" aria-label={`${rotulo}: menos um`} disabled={desligado || valor <= min} onClick={() => mudar(valor - 1)} style={{ padding: "5px 8px" }}>
        <Minus size={14} />
      </button>
      <b style={{ minWidth: 26, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{valor}</b>
      <button type="button" className="un-bt-cl" aria-label={`${rotulo}: mais um`} disabled={desligado} onClick={() => mudar(valor + 1)} style={{ padding: "5px 8px" }}>
        <Plus size={14} />
      </button>
    </span>
  );
}

export function EspacosDaArea({ unidadeId, areaId, nomeArea }: { unidadeId: string; areaId: string; nomeArea: string }) {
  const chave = ["m4", "espacos", areaId] as const;
  const ler = useServerFn(listarEspacos);
  const q = useQuery({ queryKey: chave, queryFn: () => ler({ data: { unidadeId, areaId } }), retry: false });
  const qc = useQueryClient();
  const fSalvar = useServerFn(salvarEspaco);
  const fTirar = useServerFn(tirarEspaco);
  const fAquec = useServerFn(salvarAquecimento);
  const m = useMutation({
    mutationFn: (f: () => Promise<unknown>) => f(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: chave }),
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const [tiposAbertos, setTiposAbertos] = useState<string[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [tirar, setTirar] = useState<Espaco | null>(null);

  if (q.isLoading) return <p className="un-nota">Consultando os espaços…</p>;
  if (q.error || !q.data) return <p className="un-nota" role="alert">Não consegui ler os espaços: {(q.error as Error | null)?.message ?? "sem resposta do servidor."}</p>;
  const d = q.data;
  const ocupado = m.isPending;
  const aquec = d.aquecimento as Aquecimento | null;
  const temBox = d.tipos.some((t) => t.escolha?.da_area);
  const ativos = d.espacos as Espaco[];
  const tipoDe = (e: Espaco) => d.tipos.find((t) => t.slug === e.tipo) as EspacoTipo;
  const pecas = (e: Espaco) => pecasDoEspaco(e, tipoDe(e), ativos, aquec);
  const totalPecas = ativos.filter((e) => tipoDe(e)).reduce((s, e) => s + pecas(e).length, 0);
  const portas = ativos.filter((e) => tipoDe(e)?.forma === "armarios").reduce((s, e) => s + (e.portas ?? 0), 0);

  const gravar = (e: Espaco | (Omit<Espaco, "id"> & { id: null })) =>
    m.mutate(() =>
      fSalvar({
        data: {
          unidadeId, areaId,
          espaco: {
            id: e.id, tipo: e.tipo, pne: e.pne, variante: e.variante, escolha: e.escolha, formato: e.formato, cubas: e.cubas, ralos: e.ralos,
            extras: e.extras, portas: e.portas, comecaEm: e.comecaEm, fechadura: e.fechadura, acessos: e.acessos as ("Facial" | "Digital" | "Senha" | "Cartão")[],
            pneConferidoEm: e.pneConferidoEm, pneConferidoPor: e.pneConferidoPor,
          },
        },
      }),
    );
  const mudar = (e: Espaco, p: Partial<Espaco>) => gravar({ ...e, ...p });
  const mais = (t: EspacoTipo) => gravar({ ...espacoNovo(t, areaId, 0), id: null });
  const menos = (t: EspacoTipo) => {
    const ult = ativos.filter((e) => e.tipo === t.slug).sort((a, b) => b.numero - a.numero)[0];
    if (ult) setTirar(ult);
  };
  const alternarTipo = (s: string) => setTiposAbertos((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]));

  return (
    <div style={{ flexBasis: "100%", margin: "8px 0 4px", padding: "12px 14px", borderRadius: 12, background: "var(--muted)", display: "grid", gap: 10 }}>
      <span className="un-tx">
        <b>Espaços</b>
        <small>
          {ativos.length} espaços · {portas ? `${portas} armários · ` : ""}
          {totalPecas} peças previstas no inventário{areaTemPne(ativos) ? " · com espaço acessível/PNE" : ""}
        </small>
      </span>
      {temBox && (
        <div className="un-ln" style={{ alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="un-tx">
            <b>Aquecimento de água</b>
            <small>É da instalação do imóvel; os boxes herdam. Elétrico = chuveiro elétrico em cada box; central = ducha, e o aquecedor é um equipamento só.</small>
          </span>
          <label className="un-c" style={LINHA}>
            <select value={aquec ?? ""} disabled={ocupado} aria-label="Aquecimento de água"
              onChange={(x) => m.mutate(() => fAquec({ data: { unidadeId, areaId, aquecimento: (x.target.value || null) as Aquecimento | null } }))}>
              <option value="">A informar</option>
              {(Object.keys(NOME_AQUECIMENTO) as Aquecimento[]).map((k) => <option key={k} value={k}>{NOME_AQUECIMENTO[k]}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="un-nota" style={{ margin: 0 }}>
        Informe quantos há de cada. Cada espaço ganha número próprio (nunca reaproveitado) e prevê as peças com a posição — o chamado diz «Bancada 1 · cuba 4», não «{nomeArea}».
      </p>
      {d.tipos.map((t) => {
        const lista = ativos.filter((e) => e.tipo === t.slug).sort((a, b) => a.numero - b.numero);
        const ab = tiposAbertos.includes(t.slug);
        const kit = t.forma === "bancada" ? "Cubas individuais ou cuba coletiva (calha)" : t.forma === "armarios" ? "Portas por bloco; a numeração segue de um bloco para o outro"
          : `Kit: ${t.kit.map((k) => k.item).join(", ")}${t.escolha?.da_area ? " + chuveiro conforme o aquecimento" : t.escolha ? ` + ${t.escolha.rotulo.toLowerCase()} conforme o tipo` : ""}`;
        return (
          <div key={t.slug}>
            <div className="un-ln" style={{ alignItems: "center" }}>
              <button type="button" style={BOTAO} aria-expanded={ab} disabled={!lista.length} onClick={() => alternarTipo(t.slug)}>
                {lista.length ? (ab ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />) : <span style={{ width: 16 }} />}
                <span className="un-tx">
                  <b>{t.nome}</b>
                  <small>{kit}{lista.length ? ` · ${lista.reduce((s, e) => s + pecas(e).length, 0)} peças` : ""}</small>
                </span>
              </button>
              <Contador valor={lista.length} rotulo={`Quantidade de ${t.nome}`} desligado={ocupado} mudar={(n) => (n > lista.length ? mais(t) : menos(t))} />
            </div>
            {ab && lista.map((e) => {
              const ps = pecas(e);
              const abE = aberto === e.id;
              const fx = t.forma === "armarios" ? faixaDePortas(e, ativos) : null;
              const desc = t.forma === "bancada"
                ? e.formato === "coletiva" ? `Cuba coletiva · ${e.cubas ?? 0} torneiras` : `${e.cubas ?? 0} cubas individuais`
                : t.forma === "armarios" ? `${e.portas ?? 0} portas${fx ? ` · armários ${fx[0]} a ${fx[1]}` : ""} · ${e.fechadura ? NOME_FECHADURA[e.fechadura] : "fechadura a informar"}`
                : e.variante ?? "";
              return (
                <div key={e.id} style={{ marginLeft: 24 }}>
                  <div className="un-ln" style={{ alignItems: "center", flexWrap: "wrap" }}>
                    <button type="button" style={BOTAO} aria-expanded={abE} onClick={() => setAberto(abE ? null : e.id)}>
                      {abE ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                      <span className="un-tx">
                        <b>{t.prefixo} {e.numero}{e.pne ? " · acessível/PNE" : ""}</b>
                        <small>{desc ? `${desc} · ` : ""}{ps.length} peças</small>
                      </span>
                    </button>
                    {t.variantes.length > 0 && (
                      <label className="un-c" style={LINHA}>Tipo
                        <select value={e.variante ?? ""} disabled={ocupado} onChange={(x) => mudar(e, { variante: x.target.value })}>
                          {t.variantes.map((v) => <option key={v}>{v}</option>)}
                        </select>
                      </label>
                    )}
                    {t.escolha && !t.escolha.da_area && (
                      <label className="un-c" style={LINHA}>{t.escolha.rotulo}
                        <select value={e.escolha ?? ""} disabled={ocupado} onChange={(x) => mudar(e, { escolha: x.target.value })}>
                          {t.escolha.opcoes.map((o) => <option key={o.nome}>{o.nome}</option>)}
                        </select>
                      </label>
                    )}
                    {t.escolha?.da_area && <small style={{ color: QUIETO, fontWeight: 600 }}>Aquecimento: {aquec ? NOME_AQUECIMENTO[aquec].toLowerCase() : "a informar"} (da instalação)</small>}
                    {t.aceitaPne && (
                      <label className="un-c" style={{ ...LINHA, color: "var(--foreground)" }}>
                        <input type="checkbox" checked={e.pne} disabled={ocupado} onChange={(x) => mudar(e, { pne: x.target.checked })} />
                        Acessível/PNE
                      </label>
                    )}
                    <button type="button" className="un-bt-cl" disabled={ocupado} onClick={() => setTirar(e)}>Excluir</button>
                  </div>
                  {abE && (
                    <div style={{ margin: "0 0 10px 22px", padding: "10px 12px", borderRadius: 10, background: "var(--card)", display: "grid", gap: 10 }}>
                      {t.forma === "armarios" && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 22px", alignItems: "center", fontWeight: 600, fontSize: 13.5 }}>
                          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>Portas
                            <Contador valor={e.portas ?? 0} min={1} rotulo="Portas" desligado={ocupado} mudar={(n) => mudar(e, { portas: n })} />
                          </span>
                          <label className="un-c" style={LINHA}>Começa em
                            <input inputMode="numeric" defaultValue={e.comecaEm ?? ""} placeholder={fx ? String(fx[0]) : ""} disabled={ocupado} style={{ width: 80, fontVariantNumeric: "tabular-nums" }}
                              onBlur={(x) => { const v = x.target.value.replace(/\D/g, ""); const n = v ? Number(v) : null; if (n !== e.comecaEm) mudar(e, { comecaEm: n }); }} />
                          </label>
                          <label className="un-c" style={LINHA}>Fechadura
                            <select value={e.fechadura ?? "cadeado"} disabled={ocupado} onChange={(x) => { const f = x.target.value as Fechadura; mudar(e, { fechadura: f, acessos: f === "eletronica" ? e.acessos : [] }); }}>
                              {(Object.keys(NOME_FECHADURA) as Fechadura[]).map((f) => <option key={f} value={f}>{NOME_FECHADURA[f]}</option>)}
                            </select>
                          </label>
                          {e.fechadura === "eletronica" && (
                            <fieldset style={{ border: 0, padding: 0, margin: 0, display: "inline-flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                              <legend style={{ float: "left", marginRight: 6, color: QUIETO }}>Abre por</legend>
                              {ACESSOS.map((a) => (
                                <label key={a} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                                  <input type="checkbox" checked={e.acessos.includes(a)} disabled={ocupado}
                                    onChange={(x) => mudar(e, { acessos: x.target.checked ? [...e.acessos, a] : e.acessos.filter((y) => y !== a) })} />
                                  {a}
                                </label>
                              ))}
                            </fieldset>
                          )}
                        </div>
                      )}
                      {t.forma === "bancada" && (
                        <div style={{ display: "grid", gap: 10, fontWeight: 600, fontSize: 13.5 }}>
                          <label className="un-c" style={LINHA}>Formato
                            <select value={e.formato ?? "individuais"} disabled={ocupado} onChange={(x) => { const f = x.target.value as Formato; mudar(e, { formato: f, ralos: f === "coletiva" ? e.ralos : null }); }}>
                              <option value="individuais">Cubas individuais</option>
                              <option value="coletiva">Cuba coletiva (calha)</option>
                            </select>
                          </label>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 22px", alignItems: "center" }}>
                            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>{e.formato === "coletiva" ? "Torneiras" : "Cubas"}
                              <Contador valor={e.cubas ?? 0} min={1} rotulo="Quantidade" desligado={ocupado} mudar={(n) => mudar(e, { cubas: n })} />
                            </span>
                            {e.formato === "coletiva" && (
                              <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>Ralos
                                {e.ralos == null
                                  ? <button type="button" className="un-bt-cl" disabled={ocupado} onClick={() => mudar(e, { ralos: 1 })}>Informar</button>
                                  : <Contador valor={e.ralos} min={1} rotulo="Ralos" desligado={ocupado} mudar={(n) => mudar(e, { ralos: n })} />}
                              </span>
                            )}
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px" }}>
                            {EXTRAS_BANCADA.map((x) => (
                              <span key={x} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13 }}>{x}
                                <Contador valor={e.extras[x] ?? 0} rotulo={x} desligado={ocupado} mudar={(n) => mudar(e, { extras: { ...e.extras, [x]: n } })} />
                              </span>
                            ))}
                          </div>
                          {e.formato === "coletiva" && e.ralos == null && <p className="un-nota" style={{ margin: 0 }}>Ralos ainda não informados — não entram na conta até você dizer quantos.</p>}
                        </div>
                      )}
                      {e.pne && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", alignItems: "center", fontWeight: 600, fontSize: 13.5 }}>
                          <span style={{ color: QUIETO }}>Acessibilidade conferida (o laudo fica no Acordo › Licenças)</span>
                          <label className="un-c" style={LINHA}>em
                            <input type="date" defaultValue={e.pneConferidoEm ?? ""} disabled={ocupado}
                              onBlur={(x) => { const v = x.target.value || null; if (v !== e.pneConferidoEm) mudar(e, { pneConferidoEm: v }); }} />
                          </label>
                          <label className="un-c" style={LINHA}>por
                            <input defaultValue={e.pneConferidoPor ?? ""} maxLength={120} disabled={ocupado} style={{ width: 180 }}
                              onBlur={(x) => { const v = x.target.value.trim() || null; if (v !== e.pneConferidoPor) mudar(e, { pneConferidoPor: v }); }} />
                          </label>
                        </div>
                      )}
                      <div>
                        <small style={{ display: "block", fontWeight: 700, marginBottom: 6, color: QUIETO }}>Peças previstas no inventário — um modelo por linha; cada peça guarda a posição para o chamado</small>
                        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4 }}>
                          {agruparPecas(ps).map((g) => (
                            <li key={g.item} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 56px minmax(0,1fr)", gap: 12, fontSize: 13.5, fontWeight: 600 }}>
                              <span>{g.item}</span>
                              <span style={{ fontVariantNumeric: "tabular-nums" }}>× {g.qtd}</span>
                              <span style={{ color: QUIETO }}>{g.onde}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}

      <AlertDialog open={!!tirar} onOpenChange={(o) => !o && setTirar(null)}>
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>{tirar ? `Excluir «${tipoDe(tirar)?.prefixo ?? ""} ${tirar.numero}»?` : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {tirar ? `Sai da área e deixa de prever as ${pecas(tirar).length} peças. O número ${tirar.numero} não volta a ser usado.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const t = tirar; setTirar(null); if (t) m.mutate(() => fTirar({ data: { unidadeId, areaId, id: t.id } })); }}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
