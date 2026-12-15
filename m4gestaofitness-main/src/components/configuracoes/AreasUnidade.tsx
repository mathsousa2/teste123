import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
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
  andaresDeCimaParaBaixo,
  buscarTipos,
  erroDaArea,
  erroDasVagas,
  erroDoElevador,
  nomeDaArea,
  NOME_COBERTURA,
  nomeDoAndar,
  nomeDoElevador,
  nomeDoMezanino,
  nomeDoNivel,
  paradasDoElevador,
  proximoNivel,
  resumoDasVagas,
  resumoDosAndares,
  rotuloAcessivel,
  sugereOPadrao,
  tiposDoLugar,
  tiposPadrao,
  type Andar,
  type Area,
  type AreasDaUnidade,
  type AreaTipo,
  type Cobertura,
  type Elevador,
  type Mezanino,
  type Vagas,
  doImovel,
  chaveDoLugar,
  erroDaEscada,
  escadaNoLugar,
  lugaresDoImovel,
  nomeDaEscada,
  trechoDaEscada,
  type Escada,
  type LugarDoImovel,
} from "@/lib/m4/areasUnidade";
import {
  acrescentarPadrao,
  listarAreas,
  salvarAndar,
  salvarArea,
  salvarElevador,
  salvarEscada,
  tirarEscada,
  salvarMezanino,
  tirarAndar,
  tirarArea,
  tirarElevador,
  tirarMezanino,
} from "@/lib/m4/areasUnidade.functions";
import { areasComEspacos } from "@/lib/m4/espacos.functions";
import { EspacosDaArea } from "./EspacosDaArea";

/**
 * Configurações › Unidades › <academia> › Áreas (0223–0228, Gustavo 11/12/2026): andares, mezaninos, elevadores e as
 * áreas de cada lugar, em campos do banco — para cruzar andar × área × inventário e direcionar a manutenção.
 * Um «+» só cria andar, subsolo, mezanino (escolhendo o andar), elevador ou plataforma (interno/externo → de/até).
 * Recolhido = só leitura; os campos de edição aparecem aberto. «Excluir» pede confirmação numa janela do app e deixa
 * o registro inativo no banco (nada se apaga).
 */

type Excluir =
  | { tipo: "area"; area: Area; onde: string }
  | { tipo: "andar"; andar: Andar }
  | { tipo: "mezanino"; mez: Mezanino }
  | { tipo: "elevador"; el: Elevador }
  | { tipo: "escada"; esc: Escada };

type Rodar = (f: () => Promise<unknown>) => void;

const ITEM = {
  all: "unset",
  boxSizing: "border-box",
  cursor: "pointer",
  width: "100%",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  padding: "9px 12px",
  borderRadius: 8,
  font: "600 14px 'Manrope Variable', sans-serif",
} as const;
const VOLTAR = { ...ITEM, color: "var(--muted-foreground)" } as const;
const SUB = { fontWeight: 600, color: "var(--muted-foreground)" } as const;
const LINHA = { flexDirection: "row", alignItems: "center", gap: 6 } as const;
const CHEVRON = (aberto: boolean, n = 18) =>
  aberto ? (
    <ChevronDown size={n} aria-hidden="true" />
  ) : (
    <ChevronRight size={n} aria-hidden="true" />
  );
const BOTAO_CABECA = {
  all: "unset",
  cursor: "pointer",
  display: "flex",
  gap: 10,
  alignItems: "center",
  flex: 1,
  minWidth: 0,
} as const;

/** Áreas por imóvel (Gustavo 11/12): a unidade com mais de um imóvel mostra a lista; cada imóvel tem os andares dele. */
export function AreasUnidade({ unidadeId }: { unidadeId: string }) {
  const ler = useServerFn(listarAreas);
  const q = useQuery({
    queryKey: ["m4", "areas", unidadeId] as const,
    queryFn: () => ler({ data: { unidadeId } }),
    retry: false,
  });
  const [aberto, setAberto] = useState<string | null>(null);
  if (q.isLoading) return <p className="un-nota">Consultando os imóveis, os andares e as áreas…</p>;
  if (q.error || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler os andares e as áreas</h2>
        <p className="un-nota">
          {(q.error as Error | null)?.message ?? "Sem resposta do servidor."}
        </p>
      </section>
    );
  const d = q.data;
  if (d.imoveis.length <= 1)
    return <AreasDoImovel unidadeId={unidadeId} imovelId={d.imoveis[0]?.id ?? null} />;
  const im = d.imoveis.find((i) => i.id === aberto);
  if (im)
    return (
      <div style={{ display: "grid", gap: 10 }}>
        <button
          type="button"
          className="un-bt-cl"
          style={{ justifySelf: "start", display: "flex", alignItems: "center", gap: 4 }}
          onClick={() => setAberto(null)}
        >
          <ChevronLeft size={15} /> Todos os imóveis
        </button>
        <h2 style={{ margin: 0 }}>{im.nome}</h2>
        <AreasDoImovel unidadeId={unidadeId} imovelId={im.id} />
      </div>
    );
  return (
    <section className="m4c-caixa">
      <h2 style={{ marginBottom: 2 }}>Imóveis</h2>
      <p className="un-nota" style={{ marginTop: 0 }}>
        Cada imóvel tem os próprios andares e áreas. Os tipos de área mudam com a categoria do
        imóvel.
      </p>
      {d.imoveis.map((i) => {
        const v = doImovel(d, i.id);
        const resumo = v.andares.length
          ? `${resumoDosAndares(v.andares.map((a) => a.nivel))} · ${v.areas.length} ${v.areas.length === 1 ? "área" : "áreas"}`
          : "Sem andares";
        return (
          <button
            key={i.id}
            type="button"
            className="un-ln"
            style={BOTAO_CABECA}
            onClick={() => setAberto(i.id)}
          >
            <span className="un-tx">
              <b>
                {i.nome}
                {i.principal ? " · endereço principal" : ""}
              </b>
              <small>{resumo}</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        );
      })}
    </section>
  );
}

function AreasDoImovel({ unidadeId, imovelId }: { unidadeId: string; imovelId: string | null }) {
  const chave = ["m4", "areas", unidadeId] as const;
  const ler = useServerFn(listarAreas);
  const q = useQuery({
    queryKey: chave,
    queryFn: () => ler({ data: { unidadeId } }),
    retry: false,
  });
  const qc = useQueryClient();
  const fAndar = useServerFn(salvarAndar);
  const fTirarAndar = useServerFn(tirarAndar);
  const fTirarArea = useServerFn(tirarArea);
  const fTirarMez = useServerFn(tirarMezanino);
  const fTirarEl = useServerFn(tirarElevador);
  const fTirarEsc = useServerFn(tirarEscada);
  const fPadrao = useServerFn(acrescentarPadrao);
  const [excluir, setExcluir] = useState<Excluir | null>(null);
  const m = useMutation({
    mutationFn: (f: () => Promise<unknown>) => f(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: chave }),
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  if (q.isLoading) return <p className="un-nota">Consultando os andares e as áreas…</p>;
  if (q.error || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler os andares e as áreas</h2>
        <p className="un-nota">
          {(q.error as Error | null)?.message ?? "Sem resposta do servidor."}
        </p>
      </section>
    );

  const d = doImovel(q.data, imovelId);
  const uso = d.imoveis[0]?.uso ?? null;
  const niveis = d.andares.map((a) => a.nivel);
  const novoAndar = (nivel: number) =>
    m.mutate(() => fAndar({ data: { unidadeId, id: null, imovelId, nivel, nome: null } }));
  const sugerir = (!uso || uso === "academia") && sugereOPadrao(d.andares, d.areas);
  const rodar: Rodar = (f) => m.mutate(f);

  const confirmar = () => {
    if (!excluir) return;
    const id =
      excluir.tipo === "area"
        ? excluir.area.id
        : excluir.tipo === "andar"
          ? excluir.andar.id
          : excluir.tipo === "mezanino"
            ? excluir.mez.id
            : excluir.tipo === "escada"
              ? excluir.esc.id
              : excluir.el.id;
    const f =
      excluir.tipo === "area"
        ? fTirarArea
        : excluir.tipo === "andar"
          ? fTirarAndar
          : excluir.tipo === "mezanino"
            ? fTirarMez
            : excluir.tipo === "escada"
              ? fTirarEsc
              : fTirarEl;
    m.mutate(() => f({ data: { unidadeId, id } }));
    setExcluir(null);
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {!d.andares.length ? (
        <section className="m4c-caixa">
          <h2>Andares e áreas</h2>
          <p className="m4c-ex">
            Ainda não cadastrados nesta unidade. Comece pelo térreo; depois acrescente andares acima
            ou subsolos.
          </p>
          <div className="un-acoes" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              className="un-bt"
              disabled={m.isPending}
              onClick={() => novoAndar(0)}
            >
              Acrescentar o térreo
            </button>
          </div>
        </section>
      ) : (
        <section className="m4c-caixa">
          <div className="un-ln" style={{ borderTop: 0, paddingTop: 0, paddingBottom: 0 }}>
            <span className="un-tx">
              <b>
                {resumoDosAndares(niveis)}
                {d.mezaninos.length
                  ? ` · ${d.mezaninos.length} ${d.mezaninos.length === 1 ? "mezanino" : "mezaninos"}`
                  : ""}
              </b>
              <small>
                {d.areas.length} {d.areas.length === 1 ? "área" : "áreas"} cadastradas
              </small>
            </span>
            <MenuMais
              d={d}
              unidadeId={unidadeId}
              ocupado={m.isPending}
              novoAndar={novoAndar}
              rodar={rodar}
            />
          </div>
        </section>
      )}

      {andaresDeCimaParaBaixo(d.andares).map((a) => (
        <BlocoAndar
          key={a.id}
          a={a}
          d={d}
          unidadeId={unidadeId}
          ocupado={m.isPending}
          sugestao={sugerir ? tiposPadrao(d.tipos) : null}
          aceitarSugestao={() => m.mutate(() => fPadrao({ data: { unidadeId, imovelId } }))}
          pedirExclusao={setExcluir}
          rodar={rodar}
        />
      ))}

      {d.elevadores.length + d.escadas.length > 0 && (
        <BlocoLigacoes
          d={d}
          unidadeId={unidadeId}
          ocupado={m.isPending}
          rodar={rodar}
          pedirExclusao={setExcluir}
        />
      )}

      <AlertDialog open={!!excluir} onOpenChange={(o) => !o && setExcluir(null)}>
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {excluir?.tipo === "area"
                ? `Excluir «${nomeDaArea(excluir.area, d.tipos)}»?`
                : excluir?.tipo === "andar"
                  ? `Excluir o ${nomeDoAndar(excluir.andar)}?`
                  : excluir?.tipo === "mezanino"
                    ? `Excluir o ${nomeDoMezanino(excluir.mez)}?`
                    : excluir?.tipo === "elevador"
                      ? `Excluir «${nomeDoElevador(excluir.el)}»?`
                      : excluir?.tipo === "escada"
                        ? `Excluir «${nomeDaEscada(excluir.esc)}»?`
                        : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {excluir?.tipo === "area" ? (
                <>
                  A área sai do {excluir.onde}. O registro fica guardado no histórico.
                  {excluir.area.numero
                    ? ` O número ${excluir.area.numero} não volta a ser usado: a próxima área deste tipo ganha um número novo.`
                    : ""}
                </>
              ) : excluir?.tipo === "andar" ? (
                "O andar sai da unidade. Ele está vazio; o registro fica guardado no histórico."
              ) : excluir?.tipo === "mezanino" ? (
                "O mezanino sai do andar. Ele está vazio; o registro fica guardado no histórico e o número não volta a ser usado."
              ) : (
                "Sai da unidade. O registro fica guardado no histórico e o número não volta a ser usado."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmar}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** O «+» do topo (Gustavo 11/12): Andar / Subsolo / Mezanino › andar / Elevador e Plataforma › interno|externo › de/até. */
function MenuMais({
  d,
  unidadeId,
  ocupado,
  novoAndar,
  rodar,
}: {
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  novoAndar: (nivel: number) => void;
  rodar: Rodar;
}) {
  const fMez = useServerFn(salvarMezanino);
  const fEl = useServerFn(salvarElevador);
  const fEsc = useServerFn(salvarEscada);
  const [menu, setMenu] = useState<null | "raiz" | "mezanino" | "lado" | "trecho" | "escada">(null);
  const lugares = lugaresDoImovel(d);
  const [esc, setEsc] = useState({ de: "", ate: "" });
  const lugarDe = (chave: string) => lugares.find((l) => l.chave === chave);
  const refDe = (chave: string) => {
    const l = lugarDe(chave);
    return { andarId: l?.andarId ?? "", mezaninoId: l?.mezaninoId ?? null };
  };
  const erroEsc = erroDaEscada({ de: refDe(esc.de), ate: refDe(esc.ate) }, lugares);
  const [rasc, setRasc] = useState<{
    tipo: Elevador["tipo"];
    lado: Elevador["lado"];
    de: number;
    ate: number;
  }>({ tipo: "elevador", lado: "interno", de: 0, ate: 0 });
  const niveis = d.andares.map((a) => a.nivel);
  const ordenados = andaresDeCimaParaBaixo(d.andares);
  const acima = proximoNivel(niveis, "acima");
  const abaixo = proximoNivel(niveis, "abaixo");
  const erroTrecho = erroDoElevador({ nivelDe: rasc.de, nivelAte: rasc.ate }, niveis);
  const fechar = () => setMenu(null);
  const rotuloEl = rasc.tipo === "elevador" ? "Elevador" : "Plataforma";

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="un-bt-cl"
        aria-label="Acrescentar andar, subsolo, mezanino, escada, elevador ou plataforma"
        aria-haspopup="menu"
        aria-expanded={!!menu}
        disabled={ocupado}
        onClick={() => setMenu(menu ? null : "raiz")}
        style={{ padding: "8px 10px", display: "inline-flex" }}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
      {menu && (
        <div
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            zIndex: 30,
            minWidth: 260,
            padding: 4,
            borderRadius: 12,
            background: "var(--card)",
            boxShadow: "0 10px 30px rgba(15,46,61,.18)",
          }}
        >
          {menu === "raiz" ? (
            <>
              {acima !== null && (
                <button
                  type="button"
                  role="menuitem"
                  style={ITEM}
                  onClick={() => {
                    novoAndar(acima);
                    fechar();
                  }}
                >
                  Andar <small style={SUB}>{nomeDoNivel(acima)}</small>
                </button>
              )}
              {abaixo !== null && (
                <button
                  type="button"
                  role="menuitem"
                  style={ITEM}
                  onClick={() => {
                    novoAndar(abaixo);
                    fechar();
                  }}
                >
                  Subsolo <small style={SUB}>{nomeDoNivel(abaixo)}</small>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                style={ITEM}
                onClick={() => setMenu("mezanino")}
              >
                Mezanino <ChevronRight size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                role="menuitem"
                style={ITEM}
                disabled={lugares.length < 2}
                title={
                  lugares.length < 2 ? "Precisa de dois lugares: andares ou mezanino" : undefined
                }
                onClick={() => {
                  const baixo = lugares[lugares.length - 1];
                  const cima =
                    lugares.find((l) => l.ordem === (baixo?.ordem ?? 0) + 1) ?? lugares[0];
                  setEsc({ de: baixo?.chave ?? "", ate: cima?.chave ?? "" });
                  setMenu("escada");
                }}
              >
                <span style={{ opacity: lugares.length < 2 ? 0.55 : 1 }}>Escada</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
              {(["elevador", "plataforma"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="menuitem"
                  style={ITEM}
                  disabled={d.andares.length < 2}
                  title={d.andares.length < 2 ? "Precisa de pelo menos dois andares" : undefined}
                  onClick={() => {
                    setRasc((r) => ({ ...r, tipo: t }));
                    setMenu("lado");
                  }}
                >
                  <span style={{ opacity: d.andares.length < 2 ? 0.55 : 1 }}>
                    {t === "elevador" ? "Elevador" : "Plataforma elevatória (PNE)"}
                  </span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ))}
            </>
          ) : menu === "mezanino" ? (
            <>
              <button type="button" role="menuitem" style={VOLTAR} onClick={() => setMenu("raiz")}>
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <ChevronLeft size={15} aria-hidden="true" /> Mezanino em qual andar?
                </span>
              </button>
              {ordenados.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="menuitem"
                  style={ITEM}
                  onClick={() => {
                    rodar(() =>
                      fMez({ data: { unidadeId, id: null, andarId: a.id, nome: null, sobre: [] } }),
                    );
                    fechar();
                  }}
                >
                  {nomeDoAndar(a)}
                </button>
              ))}
            </>
          ) : menu === "escada" ? (
            <div style={{ padding: "4px 8px 8px", display: "grid", gap: 10 }}>
              <button
                type="button"
                style={{ ...VOLTAR, padding: "6px 4px" }}
                onClick={() => setMenu("raiz")}
              >
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <ChevronLeft size={15} aria-hidden="true" /> Escada
                </span>
              </button>
              {(["de", "ate"] as const).map((k) => (
                <label key={k} className="un-c">
                  {k === "de" ? "Liga" : "a"}
                  <select value={esc[k]} onChange={(x) => setEsc({ ...esc, [k]: x.target.value })}>
                    {lugares.map((l) => (
                      <option key={l.chave} value={l.chave}>
                        {l.nome}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {erroEsc && (
                <b style={{ fontSize: 12.5 }} role="alert">
                  {erroEsc}
                </b>
              )}
              <button
                type="button"
                className="un-bt-cl"
                disabled={!!erroEsc || ocupado}
                onClick={() => {
                  rodar(() =>
                    fEsc({
                      data: {
                        unidadeId,
                        imovelId: d.imoveis[0]?.id ?? null,
                        id: null,
                        de: refDe(esc.de),
                        ate: refDe(esc.ate),
                        nome: null,
                      },
                    }),
                  );
                  fechar();
                }}
              >
                Acrescentar escada
              </button>
            </div>
          ) : menu === "lado" ? (
            <>
              <button type="button" role="menuitem" style={VOLTAR} onClick={() => setMenu("raiz")}>
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <ChevronLeft size={15} aria-hidden="true" />
                  {rasc.tipo === "elevador" ? "Elevador" : "Plataforma elevatória"}
                </span>
              </button>
              {(["interno", "externo"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="menuitem"
                  style={ITEM}
                  onClick={() => {
                    setRasc((r) => ({
                      ...r,
                      lado: l,
                      de: Math.min(...niveis),
                      ate: Math.max(...niveis),
                    }));
                    setMenu("trecho");
                  }}
                >
                  {l === "interno" ? "Interno" : "Externo"}{" "}
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ))}
            </>
          ) : (
            <div style={{ padding: "4px 8px 8px", display: "grid", gap: 10 }}>
              <button
                type="button"
                style={{ ...VOLTAR, padding: "6px 4px" }}
                onClick={() => setMenu("lado")}
              >
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <ChevronLeft size={15} aria-hidden="true" /> {rotuloEl} {rasc.lado}
                </span>
              </button>
              <label className="un-c">
                De
                <select
                  value={rasc.de}
                  onChange={(x) => setRasc({ ...rasc, de: Number(x.target.value) })}
                >
                  {ordenados.map((a) => (
                    <option key={a.id} value={a.nivel}>
                      {nomeDoAndar(a)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="un-c">
                Até
                <select
                  value={rasc.ate}
                  onChange={(x) => setRasc({ ...rasc, ate: Number(x.target.value) })}
                >
                  {ordenados.map((a) => (
                    <option key={a.id} value={a.nivel}>
                      {nomeDoAndar(a)}
                    </option>
                  ))}
                </select>
              </label>
              {erroTrecho && (
                <b style={{ fontSize: 12.5 }} role="alert">
                  {erroTrecho}
                </b>
              )}
              <button
                type="button"
                className="un-bt-cl"
                disabled={!!erroTrecho || ocupado}
                onClick={() => {
                  rodar(() =>
                    fEl({
                      data: {
                        unidadeId,
                        imovelId: d.imoveis[0]?.id ?? null,
                        id: null,
                        tipo: rasc.tipo,
                        lado: rasc.lado,
                        nivelDe: rasc.de,
                        nivelAte: rasc.ate,
                        semParada: [],
                        nome: null,
                      },
                    }),
                  );
                  fechar();
                }}
              >
                Acrescentar {rasc.tipo === "elevador" ? "elevador" : "plataforma"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BlocoElevador({
  e,
  d,
  unidadeId,
  ocupado,
  rodar,
  pedirExclusao,
}: {
  e: Elevador;
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
  pedirExclusao: (x: Excluir) => void;
}) {
  const fEl = useServerFn(salvarElevador);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(e.nome ?? "");
  const niveis = d.andares.map((a) => a.nivel);
  const ps = paradasDoElevador(e, niveis);
  const ordenados = andaresDeCimaParaBaixo(d.andares);
  const salvar = (p: Partial<Elevador>) => {
    const n = { ...e, ...p };
    const erro = erroDoElevador(n, niveis);
    if (erro) return toast.error(erro);
    rodar(() =>
      fEl({
        data: {
          unidadeId,
          imovelId: e.imovelId,
          id: e.id,
          tipo: e.tipo,
          lado: n.lado,
          nivelDe: n.nivelDe,
          nivelAte: n.nivelAte,
          semParada: n.semParada,
          nome: n.nome,
        },
      }),
    );
  };
  return (
    <div>
      <div className="un-ln" style={{ alignItems: "center" }}>
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((x) => !x)}
          style={BOTAO_CABECA}
        >
          {CHEVRON(aberto, 16)}
          <span className="un-tx">
            <b>{nomeDoElevador(e)}</b>
            <small>
              {e.tipo === "plataforma" ? "plataforma elevatória (PNE) · " : ""}
              {e.lado} · {nomeDoNivel(e.nivelDe)} ↔ {nomeDoNivel(e.nivelAte)} · {ps.length}{" "}
              {ps.length === 1 ? "parada" : "paradas"}
            </small>
          </span>
        </button>
        <button
          type="button"
          className="un-bt-cl"
          disabled={ocupado}
          onClick={() => pedirExclusao({ tipo: "elevador", el: e })}
        >
          Excluir
        </button>
      </div>
      {aberto && (
        <div
          style={{
            margin: "0 0 10px 24px",
            padding: "12px 14px",
            borderRadius: 12,
            background: "var(--muted)",
            display: "grid",
            gap: 12,
          }}
        >
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: "10px 20px", alignItems: "center" }}
          >
            <label className="un-c" style={LINHA}>
              Lado
              <select
                value={e.lado}
                disabled={ocupado}
                onChange={(x) => salvar({ lado: x.target.value as Elevador["lado"] })}
              >
                <option value="interno">Interno</option>
                <option value="externo">Externo</option>
              </select>
            </label>
            <label className="un-c" style={LINHA}>
              De
              <select
                value={e.nivelDe}
                disabled={ocupado}
                onChange={(x) => salvar({ nivelDe: Number(x.target.value) })}
              >
                {ordenados.map((a) => (
                  <option key={a.id} value={a.nivel}>
                    {nomeDoAndar(a)}
                  </option>
                ))}
              </select>
            </label>
            <label className="un-c" style={LINHA}>
              Até
              <select
                value={e.nivelAte}
                disabled={ocupado}
                onChange={(x) => salvar({ nivelAte: Number(x.target.value) })}
              >
                {ordenados.map((a) => (
                  <option key={a.id} value={a.nivel}>
                    {nomeDoAndar(a)}
                  </option>
                ))}
              </select>
            </label>
            <label className="un-c" style={LINHA}>
              Nome (opcional)
              <input
                value={nome}
                maxLength={40}
                placeholder="ex.: Social"
                style={{ width: 140 }}
                onChange={(x) => setNome(x.target.value)}
                onBlur={() =>
                  (nome.trim() || null) !== e.nome && salvar({ nome: nome.trim() || null })
                }
              />
            </label>
          </div>
          <div>
            <small
              style={{
                display: "block",
                fontWeight: 700,
                marginBottom: 6,
                color: "var(--muted-foreground)",
              }}
            >
              Para em (desmarque o andar onde não para)
            </small>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px" }}>
              {ordenados
                .filter((a) => a.nivel >= e.nivelDe && a.nivel <= e.nivelAte)
                .map((a) => (
                  <label
                    key={a.id}
                    style={{
                      display: "inline-flex",
                      gap: 6,
                      alignItems: "center",
                      fontWeight: 600,
                      fontSize: 13.5,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!e.semParada.includes(a.nivel)}
                      disabled={ocupado || a.nivel === e.nivelDe || a.nivel === e.nivelAte}
                      onChange={(x) =>
                        salvar({
                          semParada: x.target.checked
                            ? e.semParada.filter((n) => n !== a.nivel)
                            : [...e.semParada, a.nivel],
                        })
                      }
                    />
                    {nomeDoAndar(a)}
                  </label>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BlocoAndar({
  a,
  d,
  unidadeId,
  ocupado,
  sugestao,
  aceitarSugestao,
  pedirExclusao,
  rodar,
}: {
  a: Andar;
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  sugestao: AreaTipo[] | null;
  aceitarSugestao: () => void;
  pedirExclusao: (e: Excluir) => void;
  rodar: Rodar;
}) {
  // Andares começam recolhidos (Gustavo 11/12); abre sozinho só o andar único ainda vazio, onde há a sugestão.
  const [aberto, setAberto] = useState(!!sugestao);
  const areas = d.areas.filter((x) => x.andarId === a.id && !x.mezaninoId);
  const mezs = d.mezaninos.filter((m) => m.andarId === a.id);
  const ordenadas = ordenar(areas, d.tipos);
  // O mezanino aparece sob a primeira área (na ordem do andar) de um tipo marcado em «fica sobre»; nas outras,
  // uma linha «também fica em cima»; sem nenhuma, depois das áreas.
  const primeiraDe = (m: Mezanino) => ordenadas.find((x) => m.sobre.includes(x.tipo))?.id ?? null;
  const soltos = mezs.filter((m) => !primeiraDe(m));
  const elevs = d.elevadores.filter((e) =>
    paradasDoElevador(
      e,
      d.andares.map((x) => x.nivel),
    ).includes(a.nivel),
  );
  const vazio = !areas.length && !mezs.length;

  return (
    <section className="m4c-caixa">
      <div
        className="un-ln"
        style={{ borderTop: 0, paddingTop: 0, paddingBottom: aberto ? undefined : 0 }}
      >
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((x) => !x)}
          style={BOTAO_CABECA}
        >
          {CHEVRON(aberto)}
          <span className="un-tx">
            <b style={{ fontSize: 17 }}>{nomeDoAndar(a)}</b>
            <small>
              {areas.length
                ? `${areas.length} ${areas.length === 1 ? "área" : "áreas"}`
                : "Sem áreas"}
              {mezs.length
                ? ` · ${mezs.length} ${mezs.length === 1 ? "mezanino" : "mezaninos"}`
                : ""}
              {!aberto && (areas.length || mezs.length)
                ? `: ${[...ordenadas.map((x) => nomeDaArea(x, d.tipos)), ...mezs.map(nomeDoMezanino)].join(", ")}`
                : ""}
            </small>
          </span>
        </button>
        {vazio && (
          <button
            type="button"
            className="un-bt-cl"
            disabled={ocupado}
            onClick={() => pedirExclusao({ tipo: "andar", andar: a })}
          >
            Excluir andar
          </button>
        )}
      </div>
      {aberto && (
        <>
          {sugestao && (
            <div className="un-contas" style={{ margin: "6px 0 4px" }}>
              <b style={{ display: "block", fontSize: 13.5 }}>Academia de um andar só?</b>
              <span style={{ fontSize: 13 }}>
                Sugestão: {sugestao.map((t) => t.nome).join(", ")}.
              </span>
              <div className="un-acoes" style={{ justifyContent: "flex-start", marginTop: 10 }}>
                <button
                  type="button"
                  className="un-bt-cl"
                  disabled={ocupado}
                  onClick={aceitarSugestao}
                >
                  Acrescentar a sugestão
                </button>
              </div>
            </div>
          )}
          {ordenadas.map((x) => (
            <Fragment key={x.id}>
              <LinhaArea
                x={x}
                d={d}
                unidadeId={unidadeId}
                ocupado={ocupado}
                rodar={rodar}
                onde={nomeDoAndar(a)}
                pedirExclusao={pedirExclusao}
              />
              {mezs
                .filter((m) => primeiraDe(m) === x.id)
                .map((m) => (
                  <BlocoMezanino
                    key={m.id}
                    m={m}
                    a={a}
                    d={d}
                    unidadeId={unidadeId}
                    ocupado={ocupado}
                    rodar={rodar}
                    pedirExclusao={pedirExclusao}
                  />
                ))}
              {mezs
                .filter((m) => m.sobre.includes(x.tipo) && primeiraDe(m) !== x.id)
                .map((m) => (
                  <p key={m.id} className="un-nota" style={{ margin: "0 0 8px 28px" }}>
                    ↳ {nomeDoMezanino(m)} também fica em cima desta área
                  </p>
                ))}
            </Fragment>
          ))}
          {soltos.map((m) => (
            <BlocoMezanino
              key={m.id}
              m={m}
              a={a}
              d={d}
              unidadeId={unidadeId}
              ocupado={ocupado}
              rodar={rodar}
              pedirExclusao={pedirExclusao}
            />
          ))}
          <EscadasAqui d={d} chave={`a:${a.id}`} />
          {elevs.map((e) => (
            <div key={e.id} className="un-ln">
              <span className="un-tx">
                <b style={{ fontWeight: 600 }}>{nomeDoElevador(e)} para aqui</b>
                <small>
                  {e.lado} · {nomeDoNivel(e.nivelDe)} ↔ {nomeDoNivel(e.nivelAte)}
                </small>
              </span>
            </div>
          ))}
          <AcrescentarArea
            a={a}
            mezaninoId={null}
            jaAqui={areas}
            d={d}
            unidadeId={unidadeId}
            ocupado={ocupado}
            rodar={rodar}
          />
        </>
      )}
    </section>
  );
}

function ordenar(areas: Area[], tipos: AreaTipo[]): Area[] {
  const ordem = (x: Area) =>
    (tipos.find((k) => k.slug === x.tipo)?.ordem ?? 999) * 1000 + (x.numero ?? 0);
  return [...areas].sort((x, y) => ordem(x) - ordem(y));
}

/** Mezanino: nível do andar com áreas próprias. Recolhido = nome e resumo; aberto = nome, «fica sobre» e as áreas. */
function BlocoMezanino({
  m,
  a,
  d,
  unidadeId,
  ocupado,
  rodar,
  pedirExclusao,
}: {
  m: Mezanino;
  a: Andar;
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
  pedirExclusao: (e: Excluir) => void;
}) {
  const fMez = useServerFn(salvarMezanino);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(m.nome ?? "");
  const areas = ordenar(
    d.areas.filter((x) => x.mezaninoId === m.id),
    d.tipos,
  );
  const nomeTipo = (s: string) => d.tipos.find((t) => t.slug === s)?.nome ?? s;
  const salvar = (p: Partial<Mezanino>) =>
    rodar(() =>
      fMez({
        data: {
          unidadeId,
          id: m.id,
          andarId: m.andarId,
          nome: p.nome !== undefined ? p.nome : m.nome,
          sobre: p.sobre ?? m.sobre,
        },
      }),
    );
  return (
    <div
      style={{
        margin: "4px 0 10px 28px",
        padding: "12px 14px",
        borderRadius: 14,
        background: "var(--muted)",
      }}
    >
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((x) => !x)}
          style={{ ...BOTAO_CABECA, gap: 8, minWidth: 220 }}
        >
          {CHEVRON(aberto, 16)}
          <span className="un-tx">
            <b>{nomeDoMezanino(m)}</b>
            <small>
              {areas.length
                ? `${areas.length} ${areas.length === 1 ? "área" : "áreas"}`
                : "Sem áreas"}
              {!aberto && areas.length
                ? `: ${areas.map((x) => nomeDaArea(x, d.tipos)).join(", ")}`
                : ""}
              {m.sobre.length ? ` · sobre ${m.sobre.map(nomeTipo).join(", ")}` : ""}
            </small>
          </span>
        </button>
        {aberto && (
          <label className="un-c" style={LINHA}>
            Nome (opcional)
            <input
              value={nome}
              maxLength={40}
              placeholder="ex.: Lutas"
              style={{ width: 140 }}
              onChange={(x) => setNome(x.target.value)}
              onBlur={() =>
                (nome.trim() || null) !== m.nome && salvar({ nome: nome.trim() || null })
              }
            />
          </label>
        )}
        {!areas.length && (
          <button
            type="button"
            className="un-bt-cl"
            disabled={ocupado}
            onClick={() => pedirExclusao({ tipo: "mezanino", mez: m })}
          >
            Excluir mezanino
          </button>
        )}
      </div>
      {aberto && (
        <>
          <FicaSobre
            sobre={m.sobre}
            tipos={d.tipos}
            ocupado={ocupado}
            mudar={(sobre) => salvar({ sobre })}
          />
          <EscadasAqui d={d} chave={`m:${m.id}`} />
          <div style={{ marginTop: 6 }}>
            {areas.map((x) => (
              <LinhaArea
                key={x.id}
                x={x}
                d={d}
                unidadeId={unidadeId}
                ocupado={ocupado}
                rodar={rodar}
                onde={nomeDoMezanino(m)}
                pedirExclusao={pedirExclusao}
              />
            ))}
            <AcrescentarArea
              a={a}
              mezaninoId={m.id}
              jaAqui={areas}
              d={d}
              unidadeId={unidadeId}
              ocupado={ocupado}
              rodar={rodar}
            />
          </div>
        </>
      )}
    </div>
  );
}

/** «Fica sobre»: qualquer tipo do catálogo (Gustavo: «toda»), vários, com busca; etiquetas com × para tirar. */
function FicaSobre({
  sobre,
  tipos,
  ocupado,
  mudar,
}: {
  sobre: string[];
  tipos: AreaTipo[];
  ocupado: boolean;
  mudar: (s: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const [aberta, setAberta] = useState(false);
  const lista = buscarTipos(
    tipos.filter((t) => t.ativo),
    q,
  );
  const marca = (s: string) =>
    mudar(sobre.includes(s) ? sobre.filter((z) => z !== s) : [...sobre, s]);
  const nomeTipo = (s: string) => tipos.find((t) => t.slug === s)?.nome ?? s;
  return (
    <div style={{ margin: "8px 0 0 24px", display: "grid", gap: 6 }}>
      <span
        style={{
          font: "600 12.5px 'Manrope Variable', sans-serif",
          color: "var(--muted-foreground)",
        }}
      >
        Fica sobre (pode marcar várias)
      </span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {sobre.map((s) => (
          <span
            key={s}
            style={{
              display: "inline-flex",
              gap: 6,
              alignItems: "center",
              padding: "4px 6px 4px 10px",
              borderRadius: 99,
              background: "var(--card)",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            {nomeTipo(s)}
            <button
              type="button"
              aria-label={`Tirar ${nomeTipo(s)}`}
              disabled={ocupado}
              onClick={() => marca(s)}
              style={{ all: "unset", cursor: "pointer", padding: "0 4px", fontWeight: 700 }}
            >
              ×
            </button>
          </span>
        ))}
        <span style={{ position: "relative" }}>
          <input
            value={q}
            placeholder="Buscar área…"
            aria-label="Buscar área para «fica sobre»"
            onFocus={() => setAberta(true)}
            onBlur={() => setTimeout(() => setAberta(false), 150)}
            onChange={(x) => {
              setQ(x.target.value);
              setAberta(true);
            }}
            style={{
              border: "1px solid #6a7f84",
              borderRadius: 10,
              padding: "6px 10px",
              font: "500 13.5px 'Manrope Variable', sans-serif",
              background: "var(--background)",
              color: "var(--foreground)",
              width: 200,
            }}
          />
          {aberta && (
            <ul
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                zIndex: 30,
                width: 320,
                maxHeight: 260,
                overflowY: "auto",
                margin: "4px 0 0",
                padding: 4,
                listStyle: "none",
                background: "var(--card)",
                borderRadius: 12,
                boxShadow: "0 10px 30px rgba(15,46,61,.18)",
              }}
            >
              {lista.map((t) => (
                <li key={t.slug}>
                  <label
                    onMouseDown={(e) => e.preventDefault()}
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      padding: "7px 10px",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: 13.5,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={sobre.includes(t.slug)}
                      disabled={ocupado}
                      onChange={() => marca(t.slug)}
                    />
                    {t.nome}
                  </label>
                </li>
              ))}
              {!lista.length && (
                <li style={{ padding: "8px 10px", fontSize: 13, color: "var(--muted-foreground)" }}>
                  Nenhum tipo com «{q}».
                </li>
              )}
            </ul>
          )}
        </span>
      </div>
    </div>
  );
}

const CAMPOS_VAGA: [keyof Vagas, string][] = [
  ["carro", "Carros (total)"],
  ["pne", "das quais PNE"],
  ["idoso", "das quais idoso"],
  ["moto", "Motos"],
  ["bicicleta", "Bicicletas"],
];

/** Uma área: nome, marcas e, aberto o andar, os campos dela (PNE, cobertura, andar, vagas). */
function LinhaArea({
  x,
  d,
  unidadeId,
  ocupado,
  rodar,
  onde,
  pedirExclusao,
}: {
  x: Area;
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
  onde: string;
  pedirExclusao: (e: Excluir) => void;
}) {
  const fArea = useServerFn(salvarArea);
  const tp = d.tipos.find((k) => k.slug === x.tipo);
  // 0246: vestiário e banheiro têm espaços; o PNE da área passa a ser calculado por eles (Gustavo 12/12).
  const lerComEspacos = useServerFn(areasComEspacos);
  const qEsp = useQuery({ queryKey: ["m4", "areas-com-espacos"], queryFn: () => lerComEspacos(), retry: false, staleTime: 600_000 });
  const temEspacos = !!qEsp.data?.includes(x.tipo);
  const [espacosAbertos, setEspacosAbertos] = useState(false);
  const texto = (v: Vagas) =>
    Object.fromEntries(CAMPOS_VAGA.map(([k]) => [k, v[k] === null ? "" : String(v[k])])) as Record<
      keyof Vagas,
      string
    >;
  const [vagas, setVagas] = useState(texto(x.vagas));
  const vagasNum: Vagas = Object.fromEntries(
    CAMPOS_VAGA.map(([k]) => [k, vagas[k] === "" ? null : Number(vagas[k])]),
  ) as Vagas;
  const erroVagas = tp?.temVagas ? erroDasVagas(vagasNum) : null;
  const gravar = (p: Partial<Area>) => {
    const n = { ...x, ...p };
    rodar(() =>
      fArea({
        data: {
          unidadeId,
          id: x.id,
          andarId: n.andarId,
          mezaninoId: n.mezaninoId,
          tipo: x.tipo,
          nome: n.nome,
          acessivel: n.acessivel,
          cobertura: n.cobertura,
          vagas: tp?.temVagas ? n.vagas : null,
        },
      }),
    );
  };
  const salvarVagas = () => {
    if (erroVagas) return;
    if (CAMPOS_VAGA.every(([k]) => vagasNum[k] === x.vagas[k])) return;
    gravar({ vagas: vagasNum });
  };
  const detalhes = [
    (x.nome || x.numero) && tp ? tp.nome : null,
    rotuloAcessivel(x, d.tipos),
    tp?.temCobertura
      ? x.cobertura
        ? NOME_COBERTURA[x.cobertura].toLowerCase()
        : "cobertura a informar"
      : null,
    tp?.temVagas ? resumoDasVagas(x.vagas) || "vagas a informar" : null,
  ].filter(Boolean);
  return (
    <div className="un-ln" style={{ flexWrap: "wrap" }}>
      <span className="un-tx" style={{ flex: 1 }}>
        <b>{nomeDaArea(x, d.tipos)}</b>
        {detalhes.length > 0 && <small>{detalhes.join(" · ")}</small>}
      </span>
      {temEspacos && (
        <button
          type="button"
          className="un-bt-cl"
          aria-expanded={espacosAbertos}
          onClick={() => setEspacosAbertos((v) => !v)}
          style={{ display: "inline-flex", gap: 4, alignItems: "center" }}
        >
          {CHEVRON(espacosAbertos, 15)} Espaços
        </button>
      )}
      {tp?.rotuloAcessivel && !temEspacos && (
        <label className="un-c" style={{ ...LINHA, color: "var(--foreground)" }}>
          <input
            type="checkbox"
            checked={x.acessivel}
            disabled={ocupado}
            onChange={(e) => gravar({ acessivel: e.target.checked })}
          />
          Acessível/PNE
        </label>
      )}
      {tp?.temCobertura && (
        <label className="un-c" style={LINHA}>
          Cobertura
          <select
            value={x.cobertura ?? ""}
            disabled={ocupado}
            onChange={(e) => gravar({ cobertura: (e.target.value || null) as Cobertura | null })}
          >
            <option value="">A informar</option>
            {(Object.keys(NOME_COBERTURA) as Cobertura[]).map((c) => (
              <option key={c} value={c}>
                {NOME_COBERTURA[c]}
              </option>
            ))}
          </select>
        </label>
      )}
      {d.andares.length > 1 && !tp?.soTerreo && (
        <label className="un-c" style={LINHA}>
          Andar
          <select
            value={x.andarId}
            disabled={ocupado}
            onChange={(e) => gravar({ andarId: e.target.value, mezaninoId: null })}
          >
            {andaresDeCimaParaBaixo(d.andares).map((o) => (
              <option key={o.id} value={o.id}>
                {nomeDoAndar(o)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className="un-bt-cl"
        disabled={ocupado}
        onClick={() => pedirExclusao({ tipo: "area", area: x, onde })}
      >
        Excluir
      </button>
      {temEspacos && espacosAbertos && (
        <EspacosDaArea unidadeId={unidadeId} areaId={x.id} nomeArea={nomeDaArea(x, d.tipos)} />
      )}
      {tp?.temVagas && (
        <div
          style={{
            flexBasis: "100%",
            display: "flex",
            flexWrap: "wrap",
            gap: "8px 14px",
            marginTop: 8,
          }}
        >
          {CAMPOS_VAGA.map(([k, r]) => (
            <label key={k} className="un-c" style={{ width: 120 }}>
              {r}
              <input
                inputMode="numeric"
                value={vagas[k]}
                placeholder="0"
                disabled={ocupado}
                onChange={(e) =>
                  setVagas((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 4) }))
                }
                onBlur={salvarVagas}
                style={{ fontVariantNumeric: "tabular-nums" }}
              />
            </label>
          ))}
          {erroVagas && (
            <p
              className="un-nota"
              role="alert"
              style={{ flexBasis: "100%", margin: 0, fontWeight: 700, color: "var(--foreground)" }}
            >
              {erroVagas}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Busca + nome opcional + PNE de uma área nova, no andar ou num mezanino. */
function AcrescentarArea({
  a,
  mezaninoId,
  jaAqui,
  d,
  unidadeId,
  ocupado,
  rodar,
}: {
  a: Andar;
  mezaninoId: string | null;
  jaAqui: Area[];
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
}) {
  const fArea = useServerFn(salvarArea);
  const [tipo, setTipo] = useState<AreaTipo | null>(null);
  const [nome, setNome] = useState("");
  const [acessivel, setAcessivel] = useState(false);
  const lugar = { nivel: a.nivel, noMezanino: !!mezaninoId, uso: d.imoveis[0]?.uso ?? null };
  const tipos = tiposDoLugar(d.tipos, lugar);
  const erro = tipo
    ? erroDaArea({ tipo: tipo.slug, nome: nome || null }, jaAqui, d.tipos, lugar)
    : null;
  // Depois de acrescentar, a busca volta vazia e com o cursor nela (Gustavo 11/12). Tipo que não repete entra direto
  // ao escolher na lista; os numerados pedem o nome opcional.
  const [rodada, setRodada] = useState(0);
  const gravar = (t: AreaTipo, nomeArea: string | null, pne: boolean) => {
    rodar(() =>
      fArea({
        data: {
          unidadeId,
          id: null,
          andarId: a.id,
          mezaninoId,
          tipo: t.slug,
          nome: nomeArea,
          acessivel: pne && !!t.rotuloAcessivel,
          cobertura: null,
          vagas: null,
        },
      }),
    );
    setTipo(null);
    setNome("");
    setAcessivel(false);
    setRodada((r) => r + 1);
  };
  const escolher = (t: AreaTipo | null) => {
    if (t && !t.varias) gravar(t, null, false);
    else setTipo(t);
  };
  return (
    <>
      <div className="un-f" style={{ marginTop: 12, alignItems: "end" }}>
        <BuscaTipo
          key={rodada}
          focar={rodada > 0}
          tipos={tipos}
          jaNoAndar={jaAqui}
          escolhido={tipo}
          escolher={escolher}
        />
        {tipo?.varias ? (
          <label className="un-c">
            Nome (opcional)
            <input
              value={nome}
              maxLength={60}
              placeholder={tipo.nomeSugerido ?? ""}
              onChange={(e) => setNome(e.target.value)}
            />
          </label>
        ) : (
          <span />
        )}
      </div>
      {tipo?.rotuloAcessivel && (
        <label
          className="un-c"
          style={{ ...LINHA, gap: 8, marginTop: 10, color: "var(--foreground)" }}
        >
          <input
            type="checkbox"
            checked={acessivel}
            onChange={(e) => setAcessivel(e.target.checked)}
          />
          {tipo.rotuloAcessivel.startsWith("com ")
            ? `Tem banheiro acessível/PNE dentro`
            : "É acessível/PNE"}
        </label>
      )}
      {tipo?.varias && (
        <p className="un-nota">
          Ganha o próximo número desta unidade ({tipo.prefixoNumero} 1, 2, 3…); o nome aparece ao
          lado.
          {tipo.temVagas || tipo.temCobertura
            ? " Vagas e cobertura se informam na linha da área, depois de acrescentar."
            : ""}
        </p>
      )}
      {erro && (
        <p className="un-nota" style={{ fontWeight: 700, color: "var(--foreground)" }}>
          {erro}
        </p>
      )}
      <div className="un-acoes">
        <button
          type="button"
          className="un-bt-cl"
          disabled={!tipo || !!erro || ocupado}
          onClick={() => tipo && !erro && gravar(tipo, nome || null, acessivel)}
        >
          Acrescentar
        </button>
      </div>
    </>
  );
}

/** «Acrescentar área» com busca: digita, filtra sem acento; Enter escolhe o primeiro; setas andam na lista. */
function BuscaTipo({
  tipos,
  jaNoAndar,
  escolhido,
  escolher,
  focar,
}: {
  focar: boolean;
  tipos: AreaTipo[];
  jaNoAndar: Area[];
  escolhido: AreaTipo | null;
  escolher: (t: AreaTipo | null) => void;
}) {
  const [texto, setTexto] = useState("");
  const [aberta, setAberta] = useState(false);
  const [foco, setFoco] = useState(0);
  const lista = buscarTipos(tipos, texto);
  const ocupado = (t: AreaTipo) => !t.varias && jaNoAndar.some((x) => x.tipo === t.slug);
  const pegar = (t: AreaTipo) => {
    if (ocupado(t)) return;
    escolher(t);
    setTexto(t.nome);
    setAberta(false);
  };
  return (
    <label className="un-c" style={{ position: "relative" }}>
      Acrescentar área
      <input
        value={texto}
        autoFocus={focar}
        placeholder="Buscar: sala, banheiro, copa…"
        role="combobox"
        aria-expanded={aberta}
        aria-autocomplete="list"
        onFocus={() => setAberta(true)}
        onBlur={() => setTimeout(() => setAberta(false), 150)}
        onChange={(e) => {
          setTexto(e.target.value);
          setAberta(true);
          setFoco(0);
          if (escolhido) escolher(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setFoco((f) => Math.min(f + 1, lista.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setFoco((f) => Math.max(f - 1, 0));
          } else if (e.key === "Enter" && lista[foco]) {
            e.preventDefault();
            pegar(lista[foco]);
          } else if (e.key === "Escape") setAberta(false);
        }}
      />
      {aberta && (
        <ul
          role="listbox"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 20,
            margin: "4px 0 0",
            padding: 4,
            listStyle: "none",
            background: "var(--card)",
            borderRadius: 12,
            boxShadow: "0 10px 30px rgba(15,46,61,.18)",
            maxHeight: 260,
            overflowY: "auto",
          }}
        >
          {lista.length ? (
            lista.map((t, i) => (
              <li key={t.slug} role="option" aria-selected={i === foco} aria-disabled={ocupado(t)}>
                <button
                  type="button"
                  disabled={ocupado(t)}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setFoco(i)}
                  onClick={() => pegar(t)}
                  style={{
                    all: "unset",
                    boxSizing: "border-box",
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "8px 10px",
                    borderRadius: 8,
                    cursor: ocupado(t) ? "default" : "pointer",
                    font: "600 14px 'Manrope Variable', sans-serif",
                    color: ocupado(t) ? "var(--muted-foreground)" : "var(--foreground)",
                    background: i === foco && !ocupado(t) ? "var(--muted)" : "transparent",
                  }}
                >
                  {t.nome}
                  <small style={{ fontWeight: 600, color: "var(--muted-foreground)" }}>
                    {ocupado(t) ? "já neste andar" : t.varias ? "numerada" : ""}
                  </small>
                </button>
              </li>
            ))
          ) : (
            <li style={{ padding: "8px 10px", fontSize: 13, color: "var(--muted-foreground)" }}>
              Nenhum tipo com «{texto}».
            </li>
          )}
        </ul>
      )}
    </label>
  );
}

/** «Escada 1 chega aqui» / «passa aqui» num andar ou mezanino. */
function EscadasAqui({ d, chave }: { d: AreasDaUnidade; chave: string }) {
  const lugares = lugaresDoImovel(d);
  return (
    <>
      {d.escadas.map((e) => {
        const como = escadaNoLugar(e, lugares, chave);
        if (!como) return null;
        return (
          <div key={e.id} className="un-ln">
            <span className="un-tx">
              <b style={{ fontWeight: 600 }}>
                {nomeDaEscada(e)} {como === "chega" ? "chega aqui" : "passa aqui"}
              </b>
              <small>{trechoDaEscada(e, lugares)}</small>
            </span>
          </div>
        );
      })}
    </>
  );
}

/** Uma escada (0230): liga dois lugares (andar ou mezanino); nome opcional. */
function BlocoEscada({
  e,
  d,
  unidadeId,
  ocupado,
  rodar,
  pedirExclusao,
}: {
  e: Escada;
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
  pedirExclusao: (x: Excluir) => void;
}) {
  const fEsc = useServerFn(salvarEscada);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(e.nome ?? "");
  const lugares = lugaresDoImovel(d);
  const refDe = (l: LugarDoImovel | undefined) => ({
    andarId: l?.andarId ?? "",
    mezaninoId: l?.mezaninoId ?? null,
  });
  const salvar = (p: Partial<Pick<Escada, "de" | "ate" | "nome" | "emergencia">>) => {
    const n = { ...e, ...p };
    const erro = erroDaEscada(n, lugares);
    if (erro) return toast.error(erro);
    rodar(() =>
      fEsc({
        data: {
          unidadeId,
          imovelId: e.imovelId,
          id: e.id,
          de: n.de,
          ate: n.ate,
          nome: n.nome,
          emergencia: n.emergencia,
        },
      }),
    );
  };
  return (
    <div>
      <div className="un-ln" style={{ alignItems: "center" }}>
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((x) => !x)}
          style={BOTAO_CABECA}
        >
          {CHEVRON(aberto, 16)}
          <span className="un-tx">
            <b>{nomeDaEscada(e)}</b>
            <small>
              {e.emergencia ? "emergência · " : ""}
              {trechoDaEscada(e, lugares)}
            </small>
          </span>
        </button>
        <button
          type="button"
          className="un-bt-cl"
          disabled={ocupado}
          onClick={() => pedirExclusao({ tipo: "escada", esc: e })}
        >
          Excluir
        </button>
      </div>
      {aberto && (
        <div
          style={{
            margin: "0 0 10px 24px",
            padding: "12px 14px",
            borderRadius: 12,
            background: "var(--muted)",
            display: "flex",
            flexWrap: "wrap",
            gap: "10px 20px",
            alignItems: "center",
          }}
        >
          {(["de", "ate"] as const).map((k) => (
            <label key={k} className="un-c" style={LINHA}>
              {k === "de" ? "Liga" : "a"}
              <select
                value={chaveDoLugar(e[k])}
                disabled={ocupado}
                onChange={(x) =>
                  salvar({ [k]: refDe(lugares.find((l) => l.chave === x.target.value)) })
                }
              >
                {lugares.map((l) => (
                  <option key={l.chave} value={l.chave}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="un-c" style={LINHA}>
            Nome (opcional)
            <input
              value={nome}
              maxLength={40}
              placeholder="ex.: Central"
              style={{ width: 140 }}
              onChange={(x) => setNome(x.target.value)}
              onBlur={() =>
                (nome.trim() || null) !== e.nome && salvar({ nome: nome.trim() || null })
              }
            />
          </label>
          <label
            style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600, fontSize: 14 }}
          >
            <input
              type="checkbox"
              checked={e.emergencia}
              disabled={ocupado}
              onChange={(x) => salvar({ emergencia: x.target.checked })}
            />
            Escada de emergência
          </label>
        </div>
      )}
    </div>
  );
}

// Escadas, elevadores e plataformas: embaixo dos andares e recolhido (Gustavo 11/12: «deixe minimizado e embaixo
// dos andares/subsolos»); fechado, o resumo lista os nomes.
function BlocoLigacoes({
  d,
  unidadeId,
  ocupado,
  rodar,
  pedirExclusao,
}: {
  d: AreasDaUnidade;
  unidadeId: string;
  ocupado: boolean;
  rodar: Rodar;
  pedirExclusao: (e: Excluir) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const total = d.elevadores.length + d.escadas.length;
  const nomes = [...d.escadas.map(nomeDaEscada), ...d.elevadores.map(nomeDoElevador)];
  return (
    <section className="m4c-caixa">
      <div
        className="un-ln"
        style={{ borderTop: 0, paddingTop: 0, paddingBottom: aberto ? undefined : 0 }}
      >
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((x) => !x)}
          style={BOTAO_CABECA}
        >
          {CHEVRON(aberto)}
          <span className="un-tx">
            <b style={{ fontSize: 17 }}>Escadas, elevadores e plataformas</b>
            <small>
              {total} {total === 1 ? "ligação" : "ligações"}
              {aberto ? " entre andares e mezaninos" : `: ${nomes.join(", ")}`}
            </small>
          </span>
        </button>
      </div>
      {aberto && (
        <>
          {d.escadas.map((e) => (
            <BlocoEscada
              key={e.id}
              e={e}
              d={d}
              unidadeId={unidadeId}
              ocupado={ocupado}
              rodar={rodar}
              pedirExclusao={pedirExclusao}
            />
          ))}
          {d.elevadores.map((e) => (
            <BlocoElevador
              key={e.id}
              e={e}
              d={d}
              unidadeId={unidadeId}
              ocupado={ocupado}
              rodar={rodar}
              pedirExclusao={pedirExclusao}
            />
          ))}
        </>
      )}
    </section>
  );
}
