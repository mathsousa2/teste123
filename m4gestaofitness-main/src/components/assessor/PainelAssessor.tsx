// O painel do assessor do WhatsApp — uma seção de M4 → Conta (`/conta`), só
// para quem administra o M4. Morou no Finance (Integração) até 07/10, e saiu
// porque o assessor é do M4 inteiro, não do financeiro (Gustavo, 07/10).
//
// Os blocos seguem as seções da `/conta`: `rounded-2xl`, título em caixa alta.
// `PainelAssessorView` recebe os dados prontos — dá para renderizar com dados
// falsos numa `tela-teste-*` sem login.

import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Copy, ExternalLink, Loader2, Plug, Settings } from "lucide-react";
import { SecaoMeusConectores, useMeusConectores } from "./MeusConectores";
import "./assessor-config.css";
import {
  alternarAvisoAssessor,
  alternarExternosAssessor,
  excluirNumeroAssessor,
  mudarPapelAssessor,
  alternarNumeroAssessor,
  desconectarAgendaDaPessoa,
  getPainelAssessor,
  iniciarConexaoGoogle,
  listarAgendasGoogle,
  salvarAgendaAssessor,
  salvarNumeroAssessor,
  salvarPermissaoAssessor,
  getModelosMeta,
  getGastoIa,
  salvarWabaAssessor,
  enviarModelosMeta,
  getAtalhosWhats,
  aplicarAtalhosWhats,
  type NumeroAssessor,
  type PainelAssessor,
} from "@/lib/assessor/admin.functions";
import { ATALHOS_NA_META, COMANDOS, QUEBRA_GELOS } from "@/lib/assessor/atalhos";
import { MODELOS_META, ROTULO_ESTADO, eMarketing, rotuloCategoria, type EstadoModelo } from "@/lib/assessor/modelos";
import { DOLAR_EM_REAIS } from "@/lib/assessor/uso";
import { THEO } from "@/lib/assessor/identidade";
import { ROTULO_MODO, type ModoPermissao } from "@/lib/assessor/permissoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const rotulo = "text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold";

/** Fundo tênue da cor + texto em foreground: o par que passa contraste (design-m4). */
function Selo({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold text-foreground"
      style={{ background: `color-mix(in srgb, ${cor} 18%, var(--card))` }}
    >
      {children}
    </span>
  );
}

/** A seção da `/conta`: cartão `rounded-2xl`, título em caixa alta. */
function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="font-display text-sm uppercase tracking-wider">{titulo}</h2>
        {subtitulo && <p className="mt-1 text-[12.5px] text-muted-foreground max-w-[72ch]">{subtitulo}</p>}
      </div>
      {children}
    </section>
  );
}

function fmtTelefone(d: string): string {
  if (d.startsWith("55") && d.length === 13) return `+55 (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.startsWith("55") && d.length === 12) return `+55 (${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  return `+${d}`;
}

const fmtDataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

function Copiavel({ valor }: { valor: string }) {
  return (
    <div className="flex items-center gap-2">
      <code className="flex-1 min-w-0 truncate rounded-md bg-muted px-2 py-1 text-[11px] font-mono">{valor}</code>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Copiar"
        onClick={() => {
          void navigator.clipboard?.writeText(valor).then(() => toast.success("Copiado."));
        }}
      >
        <Copy className="size-3.5" />
      </Button>
    </div>
  );
}

function BlocoGoogle({ painel }: { painel: PainelAssessor }) {
  const qc = useQueryClient();
  const conectarFn = useServerFn(iniciarConexaoGoogle);
  const agendasFn = useServerFn(listarAgendasGoogle);
  const salvarFn = useServerFn(salvarAgendaAssessor);
  const g = painel.google;

  const [calendarId, setCalendarId] = useState(g.calendarId);
  const [lembrete, setLembrete] = useState(String(g.lembretePadraoMinutos));
  useEffect(() => {
    setCalendarId(g.calendarId);
    setLembrete(String(g.lembretePadraoMinutos));
  }, [g.calendarId, g.lembretePadraoMinutos]);

  const conectar = useMutation({
    mutationFn: () => conectarFn(),
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const agendas = useQuery({
    queryKey: ["assessor-agendas"],
    queryFn: () => agendasFn(),
    enabled: g.conectado,
    staleTime: 5 * 60_000,
  });

  const salvar = useMutation({
    mutationFn: () => {
      const n = Number(lembrete);
      const nome = agendas.data?.find((a) => a.id === calendarId)?.nome ?? g.calendarNome;
      return salvarFn({ data: { calendarId, calendarNome: nome ?? null, lembretePadraoMinutos: n } });
    },
    onSuccess: () => {
      toast.success("Configuração salva.");
      void qc.invalidateQueries({ queryKey: ["assessor-painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lembreteValido = /^\d+$/.test(lembrete) && Number(lembrete) >= 5 && Number(lembrete) <= 10080;

  return (
    <Bloco
      titulo="Agenda do Google"
      subtitulo="Os compromissos caem numa agenda da conta conectada. Uma agenda só do M4 evita que a equipe veja o resto da sua. Ao conectar, o Google pede também para ler as reuniões do Meet e os arquivos que o próprio Meet cria (as anotações do Gemini) — nada além disso do Drive; sem essa permissão, só não chegam os próximos passos das reuniões."
    >
      <div className="flex flex-wrap items-center gap-2">
        {g.conectado ? (
          <Selo cor="var(--positive)">Conectada</Selo>
        ) : (
          <Selo cor="var(--warning)">Não conectada</Selo>
        )}
        {g.email && <span className="text-[12px] font-semibold">{g.email}</span>}
        {g.conectadoEm && (
          <span className="text-[11px] text-muted-foreground">
            desde <span className="font-mono tabular-nums">{fmtDataHora(g.conectadoEm)}</span>
          </span>
        )}
        <div className="flex-1" />
        <Button
          type="button"
          variant={g.conectado ? "outline" : "default"}
          size="sm"
          disabled={conectar.isPending}
          onClick={() => conectar.mutate()}
        >
          {conectar.isPending && <Loader2 className="size-3.5 animate-spin" />}
          {g.conectado ? "Reconectar" : "Conectar Google Agenda"}
        </Button>
      </div>

      {g.conectado && (
        <div className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
          <label className="space-y-1">
            <span className={rotulo}>Agenda onde gravar</span>
            {agendas.isError ? (
              <div className="text-[12px] text-destructive">Não consegui listar as agendas: {(agendas.error as Error).message}</div>
            ) : (
              <Select value={calendarId} onValueChange={setCalendarId} disabled={!agendas.data}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder={agendas.isLoading ? "Carregando…" : (g.calendarNome ?? g.calendarId)} />
                </SelectTrigger>
                <SelectContent>
                  {(agendas.data ?? []).map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.nome}
                      {a.primaria ? " (principal)" : ""}
                    </SelectItem>
                  ))}
                  {agendas.data && !agendas.data.some((a) => a.id === calendarId) && (
                    <SelectItem value={calendarId}>{g.calendarNome ?? calendarId}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
          </label>
          <label className="space-y-1">
            <span className={rotulo}>Lembrete padrão (min)</span>
            <Input
              inputMode="numeric"
              className="h-9 font-mono tabular-nums"
              value={lembrete}
              onChange={(e) => setLembrete(e.target.value.trim())}
            />
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            disabled={!lembreteValido || salvar.isPending}
            onClick={() => salvar.mutate()}
          >
            {salvar.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Salvar
          </Button>
        </div>
      )}
      {g.conectado && !lembreteValido && (
        <div className="text-[11px] text-destructive">O lembrete padrão vai de 5 a 10080 minutos (7 dias).</div>
      )}
    </Bloco>
  );
}

/**
 * As permissões do Matheus IV da pessoa (0157): por ação, Permitir / Perguntar
 * / Nunca. Sem nada gravado, tudo pergunta. Resposta antiga (cache) sem o
 * campo não mostra nada — «não sei», não «tudo no padrão».
 */
function PermissoesDaPessoa({ n }: { n: NumeroAssessor }) {
  const qc = useQueryClient();
  const salvarFn = useServerFn(salvarPermissaoAssessor);
  const [aberto, setAberto] = useState(false);
  const salvar = useMutation({
    mutationFn: (v: { chave: string; modo: ModoPermissao }) => salvarFn({ data: { telefone: n.telefone, ...v } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["assessor-painel"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const linhas = n.permissoes as NumeroAssessor["permissoes"] | undefined;
  if (!linhas) return null;
  const personalizadas = linhas.filter((l) => l.personalizado);
  return (
    <div className="basis-full text-[11px]">
      <button
        type="button"
        className="font-semibold text-foreground underline-offset-2 hover:underline"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        Permissões{" "}
        <span className="font-normal text-muted-foreground">
          {personalizadas.length === 0
            ? "· tudo pede «sim» (padrão)"
            : `· ${personalizadas.length} personalizada${personalizadas.length > 1 ? "s" : ""}`}
        </span>
      </button>
      {aberto && (
        <ul className="mt-1.5 space-y-1">
          {linhas.map((l) => (
            <li key={l.chave} className="flex flex-wrap items-center gap-2">
              <span className="min-w-[16rem] flex-1 text-foreground">{l.rotulo}</span>
              {l.personalizado && <span className="text-muted-foreground">personalizado · o padrão é {ROTULO_MODO[l.padrao].toLowerCase()}</span>}
              {l.fixa ? (
                <span className="text-muted-foreground">sempre {ROTULO_MODO[l.modo].toLowerCase()}</span>
              ) : (
                <Select
                  value={l.modo}
                  disabled={salvar.isPending}
                  onValueChange={(v) => salvar.mutate({ chave: l.chave, modo: v as ModoPermissao })}
                >
                  <SelectTrigger className="h-7 w-[130px] text-[11px]" aria-label={l.rotulo}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {l.opcoes.map((m) => (
                      <SelectItem key={m} value={m}>
                        {ROTULO_MODO[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </li>
          ))}
          <li className="text-muted-foreground">
            «Permitir» faz sem pedir «sim» e só vale para compromisso sem convidados; o que avisa outras pessoas sempre pergunta.
          </li>
        </ul>
      )}
    </div>
  );
}

type PapelPainel = "dono" | "master" | "equipe";
const ROTULO_PAPEL: Record<PapelPainel, string> = { dono: "Dono", master: "Master", equipe: "Equipe" };
const DESCRICAO_PAPEL: Record<PapelPainel, string> = {
  dono: "tudo, com os avisos do sistema",
  master: "tudo, sem os avisos do sistema",
  equipe: "ocupado/livre e o que ela marcou",
};

function LinhaNumero({ n }: { n: NumeroAssessor }) {
  const qc = useQueryClient();
  const alternarFn = useServerFn(alternarNumeroAssessor);
  const alternar = useMutation({
    mutationFn: () => alternarFn({ data: { id: n.id, ativo: !n.ativo } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["assessor-painel"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const desconectarFn = useServerFn(desconectarAgendaDaPessoa);
  const desconectar = useMutation({
    mutationFn: () => desconectarFn({ data: { telefone: n.telefone } }),
    onSuccess: (r) => {
      toast.success(r.desligou ? `Agenda de ${n.nome} desconectada.` : `${n.nome} já não tinha agenda própria conectada.`);
      void qc.invalidateQueries({ queryKey: ["assessor-painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const avisoFn = useServerFn(alternarAvisoAssessor);
  const aviso = useMutation({
    mutationFn: (podeAvisar: boolean) => avisoFn({ data: { id: n.id, podeAvisar } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["assessor-painel"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const externosFn = useServerFn(alternarExternosAssessor);
  const externos = useMutation({
    mutationFn: (podeExternos: boolean) => externosFn({ data: { id: n.id, podeExternos } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["assessor-painel"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const papelFn = useServerFn(mudarPapelAssessor);
  const trocarPapel = useMutation({
    mutationFn: (papel: PapelPainel) => papelFn({ data: { id: n.id, papel } }),
    onSuccess: (_r, papel) => {
      toast.success(`${n.nome} agora é ${ROTULO_PAPEL[papel]}.`);
      void qc.invalidateQueries({ queryKey: ["assessor-painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const excluirFn = useServerFn(excluirNumeroAssessor);
  const excluir = useMutation({
    mutationFn: () => excluirFn({ data: { id: n.id } }),
    onSuccess: () => {
      toast.success(`${n.nome} saiu da lista do Matheus IV.`);
      void qc.invalidateQueries({ queryKey: ["assessor-painel"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const papelAtual: PapelPainel = n.papel === "equipe" ? "equipe" : n.avisosSistema ? "dono" : "master";
  return (
    <li className={cn("flex flex-wrap items-center gap-2 rounded-md bg-muted/40 px-3 py-1.5", !n.ativo && "opacity-60")}>
      <span className="text-[13px] font-semibold">{n.nome}</span>
      <span className="text-[12px] font-mono tabular-nums text-muted-foreground">{fmtTelefone(n.telefone)}</span>
      <Select value={papelAtual} disabled={trocarPapel.isPending} onValueChange={(v) => trocarPapel.mutate(v as PapelPainel)}>
        <SelectTrigger className="h-7 w-auto gap-1.5 px-2 text-[11px] font-semibold" aria-label={`Papel de ${n.nome}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(["dono", "master", "equipe"] as const).map((p) => (
            <SelectItem key={p} value={p}>
              {ROTULO_PAPEL[p]}
              <span className="ml-1.5 text-muted-foreground">— {DESCRICAO_PAPEL[p]}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!n.ativo && <span className="text-[11px] text-muted-foreground">desativado</span>}
      <div className="flex-1" />
      <Button type="button" variant="ghost" size="sm" disabled={alternar.isPending} onClick={() => alternar.mutate()}>
        {n.ativo ? "Desativar" : "Reativar"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        disabled={excluir.isPending}
        onClick={() => {
          if (
            window.confirm(
              `Excluir ${n.nome} da lista do Matheus IV? A pessoa deixa de conversar com ele. As conversas e pendências dela ficam guardadas; para voltar, é só adicionar o número de novo.`,
            )
          ) {
            excluir.mutate();
          }
        }}
      >
        Excluir
      </Button>
      <div className="basis-full flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span>
          {n.agendaPropria ? (
            <>
              Agenda própria: <span className="font-semibold text-foreground">{n.agendaPropria}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-1 h-6 px-2 text-[11px]"
                disabled={desconectar.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Desconectar a agenda de ${n.nome}? O Matheus IV deixa de usar a agenda dela e o acesso é cancelado no Google. Ela pode conectar de novo mandando «conectar minha agenda».`,
                    )
                  ) {
                    desconectar.mutate();
                  }
                }}
              >
                {desconectar.isPending && <Loader2 className="size-3 animate-spin" />}
                Desconectar
              </Button>
            </>
          ) : (
            "Usa a agenda do M4 — para usar a dela, a pessoa manda «conectar minha agenda» ao Matheus IV."
          )}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <Switch
            checked={n.podeAvisar}
            disabled={n.papel === "dono" || aviso.isPending}
            onCheckedChange={(v) => aviso.mutate(v)}
            aria-label="Pode mandar recados e convites"
          />
          Pode mandar recados e convites{n.papel === "dono" ? " (o dono sempre pode)" : ""}
        </label>
        <label className="inline-flex items-center gap-1.5">
          <Switch
            checked={n.podeExternos}
            disabled={n.papel === "dono" || externos.isPending}
            onCheckedChange={(v) => externos.mutate(v)}
            aria-label="Contatos e reuniões com quem é de fora"
          />
          Contatos e reuniões com quem é de fora{n.papel === "dono" ? " (o dono sempre pode)" : ""}
        </label>
      </div>
      <div className="basis-full text-[11px] text-muted-foreground">
        {n.configuracao ?? "Sem configuração própria: lembrete padrão e nenhum resumo."}
      </div>
      <PermissoesDaPessoa n={n} />
    </li>
  );
}

function BlocoNumeros({ numeros }: { numeros: NumeroAssessor[] }) {
  const qc = useQueryClient();
  const salvarFn = useServerFn(salvarNumeroAssessor);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [papel, setPapel] = useState<PapelPainel>("equipe");

  const salvar = useMutation({
    mutationFn: () => salvarFn({ data: { nome, telefone, papel } }),
    onSuccess: () => {
      toast.success("Número salvo.");
      setNome("");
      setTelefone("");
      setPapel("equipe");
      void qc.invalidateQueries({ queryKey: ["assessor-painel"] });
    },
    onError: (e: Error) => {
      // O zod devolve a lista de problemas em JSON; mostra só a primeira frase.
      let msg = e.message;
      try {
        msg = JSON.parse(e.message)?.[0]?.message ?? msg;
      } catch {
        /* mensagem simples */
      }
      toast.error(msg);
    },
  });

  return (
    <Bloco
      titulo="Quem pode usar"
      subtitulo="Só estes números conversam com o assessor; os outros não recebem resposta. Dono vê os títulos da agenda e mexe em tudo que o assessor marcou; equipe vê só ocupado ou livre e mexe só no que ela marcou. Master é um dono que não recebe os avisos do sistema (modelos na Meta). Resumos e lembretes, cada pessoa configura pelo próprio WhatsApp. Recados que o dono pede vão também para quem está aprovado no M4 com telefone no cadastro — sem precisar estar aqui, e sem poder conversar com o assessor."
    >
      {numeros.length === 0 ? (
        <div className="text-[12px] text-muted-foreground">Nenhum número cadastrado ainda.</div>
      ) : (
        <ul className="space-y-1.5">
          {numeros.map((n) => (
            <LinhaNumero key={n.id} n={n} />
          ))}
        </ul>
      )}

      <form
        className="grid gap-2 sm:grid-cols-[1fr_1fr_130px_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          salvar.mutate();
        }}
      >
        <label className="space-y-1">
          <span className={rotulo}>Nome</span>
          <Input className="h-9" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Gustavo" />
        </label>
        <label className="space-y-1">
          <span className={rotulo}>WhatsApp (DDI + DDD + número)</span>
          <Input
            className="h-9 font-mono tabular-nums"
            inputMode="tel"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="5511999998888"
          />
        </label>
        <label className="space-y-1">
          <span className={rotulo}>Papel</span>
          <Select value={papel} onValueChange={(v) => setPapel(v as PapelPainel)}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="equipe">Equipe</SelectItem>
              <SelectItem value="master">Master</SelectItem>
              <SelectItem value="dono">Dono</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Button type="submit" variant="outline" size="sm" className="h-9" disabled={salvar.isPending || !nome.trim() || !telefone.trim()}>
          {salvar.isPending && <Loader2 className="size-3.5 animate-spin" />}
          Adicionar
        </Button>
      </form>
    </Bloco>
  );
}

function BlocoConfiguracao({ painel }: { painel: PainelAssessor }) {
  const faltando = painel.variaveis.filter((v) => !v.presente).length;
  return (
    <Bloco
      titulo="Ligação com a Meta e a Vercel"
      subtitulo="O que precisa estar configurado fora do app. A tela mostra só se cada variável existe — nunca o valor."
    >
      <div className="grid gap-1.5 sm:grid-cols-2">
        {painel.variaveis.map((v) => (
          <div key={v.nome} className="flex items-center gap-2 text-[12px]">
            <Selo cor={v.presente ? "var(--positive)" : "var(--warning)"}>{v.presente ? "ok" : "falta"}</Selo>
            <code className="font-mono text-[11px]">{v.nome}</code>
          </div>
        ))}
      </div>
      {faltando > 0 && (
        <div className="text-[11px] text-muted-foreground">
          Variável nova só vale depois de a Vercel reconstruir o app.
        </div>
      )}
      <div className="space-y-2">
        <div className="space-y-1">
          <div className={rotulo}>URL do webhook (Meta → WhatsApp → Configuração)</div>
          <Copiavel valor={painel.urls.webhook} />
        </div>
        <div className="space-y-1">
          <div className={rotulo}>URI de redirecionamento (Google Cloud → cliente OAuth)</div>
          <Copiavel valor={painel.urls.retornoGoogle} />
        </div>
      </div>
    </Bloco>
  );
}

const COR_ESTADO: Record<EstadoModelo, string> = {
  aprovado: "var(--positive)",
  em_analise: "var(--warning)",
  recusado: "var(--destructive)",
  pausado: "var(--warning)",
  desativado: "var(--destructive)",
  nao_cadastrado: "var(--muted-foreground)",
  outro: "var(--muted-foreground)",
};

/**
 * Os modelos de mensagem na Meta (0162): a lista oficial (`modelos.ts`), o
 * estado de cada um pela API e o botão que manda para aprovação os que faltam.
 * O token fica na Vercel; aqui só o ID da conta (WABA), que não é segredo.
 */
function BlocoModelosMeta() {
  const qc = useQueryClient();
  const lerFn = useServerFn(getModelosMeta);
  const salvarFn = useServerFn(salvarWabaAssessor);
  const enviarFn = useServerFn(enviarModelosMeta);
  const q = useQuery({ queryKey: ["assessor-modelos-meta"], queryFn: () => lerFn() });
  const [waba, setWaba] = useState("");
  useEffect(() => {
    if (q.data?.wabaId) setWaba(q.data.wabaId);
  }, [q.data?.wabaId]);
  const salvar = useMutation({
    mutationFn: () => salvarFn({ data: { wabaId: waba } }),
    onSuccess: () => {
      toast.success("ID da conta salvo.");
      void qc.invalidateQueries({ queryKey: ["assessor-modelos-meta"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const enviar = useMutation({
    mutationFn: () => enviarFn(),
    onSuccess: (r) => {
      const falhas = r.filter((x) => !x.ok);
      if (r.length === 0) toast.success("Nada a enviar: todos já estão na Meta.");
      else if (falhas.length === 0) toast.success(`${r.length} modelo(s) enviados para aprovação.`);
      else toast.error(`${falhas.length} de ${r.length} não foram aceitos: ${falhas[0].nome} — ${falhas[0].detalhe}`);
      void qc.invalidateQueries({ queryKey: ["assessor-modelos-meta"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const d = q.data;
  const linhas = d && d.wabaId && d.modelos ? d.modelos : null;
  const faltam = linhas ? linhas.filter((l) => l.estado === "nao_cadastrado").length : 0;
  const wabaValido = /^\d{8,25}$/.test(waba);

  return (
    <Bloco
      titulo="Modelos de mensagem na Meta"
      subtitulo={`Fora das 24 h depois da última mensagem da pessoa, o WhatsApp só deixa sair modelo aprovado. Estes são os ${MODELOS_META.length} que o ${THEO.nome} usa; o botão manda para aprovação os que faltam (categoria Utilidade, português). A análise da Meta costuma levar de minutos a algumas horas.`}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="space-y-1">
          <span className={rotulo}>ID da conta do WhatsApp Business (WABA)</span>
          <Input
            inputMode="numeric"
            className="h-9 font-mono tabular-nums"
            placeholder="ex.: 123456789012345"
            value={waba}
            onChange={(e) => setWaba(e.target.value.replace(/\D/g, ""))}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          disabled={!wabaValido || waba === d?.wabaId || salvar.isPending}
          onClick={() => salvar.mutate()}
        >
          {salvar.isPending && <Loader2 className="size-3.5 animate-spin" />}
          Salvar
        </Button>
      </div>

      {q.isLoading && <div className="text-[12px] text-muted-foreground">Consultando a Meta…</div>}
      {q.isError && <div className="text-[12px] text-destructive">Não consegui ler: {(q.error as Error).message}</div>}
      {d && !d.wabaId && (
        <div className="text-[12px] text-muted-foreground">Salve o ID da conta para ver o estado de cada modelo.</div>
      )}
      {d && d.wabaId && d.erro && (
        <div className="text-[12px] text-destructive">A Meta não respondeu à lista: {d.erro}</div>
      )}

      {linhas && (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {linhas.map((l) => (
              <li key={l.nome} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="font-mono text-[12px] font-semibold">{l.nome}</span>
                <span className="text-[11px] text-muted-foreground">{l.descricao}</span>
                <div className="flex-1" />
                {rotuloCategoria(l.categoria) && (
                  <Selo cor={eMarketing(l.categoria) ? "var(--destructive)" : "var(--muted-foreground)"}>
                    {rotuloCategoria(l.categoria)}
                  </Selo>
                )}
                <Selo cor={COR_ESTADO[l.estado]}>{ROTULO_ESTADO[l.estado]}</Selo>
                {l.motivo && <span className="w-full text-[11px] text-destructive">Motivo da recusa: {l.motivo}</span>}
                {l.substituidoPor && (
                  <span className="w-full text-[11px] text-muted-foreground">
                    Substituído por <span className="font-mono">{l.substituidoPor}</span> quando ele for aprovado
                    {l.aindaUsadoEm ? `; continua em uso em: ${l.aindaUsadoEm}` : ""}.
                  </span>
                )}
                {l.substitui && (
                  <span className="w-full text-[11px] text-muted-foreground">
                    Substitui <span className="font-mono">{l.substitui}</span>; até ser aprovado, vai o antigo.
                  </span>
                )}
                {eMarketing(l.categoria) && (
                  <span className="w-full text-[11px] text-destructive">
                    A Meta classificou como Marketing: cada envio custa ~9× o de Utilidade.
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted-foreground">
              {faltam === 0 ? "Todos estão na Meta." : `${faltam} ainda não cadastrado(s).`}
            </span>
            <div className="flex-1" />
            <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching}>
              Atualizar
            </Button>
            <Button type="button" size="sm" disabled={faltam === 0 || enviar.isPending} onClick={() => enviar.mutate()}>
              {enviar.isPending && <Loader2 className="size-3.5 animate-spin" />}
              Enviar para aprovação
            </Button>
          </div>
        </>
      )}
    </Bloco>
  );
}

/** Quebra-gelos e comandos do número (componentes de conversa da Meta). */
function BlocoAtalhos() {
  const qc = useQueryClient();
  const lerFn = useServerFn(getAtalhosWhats);
  const aplicarFn = useServerFn(aplicarAtalhosWhats);
  const q = useQuery({ queryKey: ["assessor-atalhos"], queryFn: () => lerFn() });
  const aplicar = useMutation({
    mutationFn: () => aplicarFn(),
    onSuccess: () => {
      toast.success(ATALHOS_NA_META ? "Atalhos aplicados no WhatsApp." : "Atalhos tirados do WhatsApp.");
      void qc.invalidateQueries({ queryKey: ["assessor-atalhos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const d = q.data;
  return (
    <Bloco
      titulo="Atalhos no WhatsApp"
      subtitulo={
        ATALHOS_NA_META
          ? "Quebra-gelos aparecem na primeira conversa de cada pessoa; comandos, ao digitar «/». Para ver os quebra-gelos no seu celular, apague a conversa e abra de novo."
          : "Desligados na Meta (08/12): a Meta mostra quebra-gelos e comandos a qualquer pessoa que abre a conversa, inclusive a quem não está liberado. Os comandos digitados abaixo continuam valendo para a equipe."
      }
    >
      <div className={ATALHOS_NA_META ? "grid gap-4 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2 opacity-70"}>
        <div className="space-y-1">
          <span className={rotulo}>Quebra-gelos</span>
          <ul className="space-y-1 text-[12.5px]">
            {QUEBRA_GELOS.map((p) => (
              <li key={p}>«{p}»</li>
            ))}
          </ul>
        </div>
        <div className="space-y-1">
          <span className={rotulo}>Comandos</span>
          <ul className="space-y-1 text-[12.5px]">
            {COMANDOS.map((c) => (
              <li key={c.nome}>
                <span className="font-mono font-semibold">/{c.nome}</span>{" "}
                <span className="text-muted-foreground">{c.descricao}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {q.isLoading ? (
          <span className="text-[12px] text-muted-foreground">Consultando a Meta…</span>
        ) : d?.erro ? (
          <span className="text-[12px] text-destructive">Não consegui ler: {d.erro}</span>
        ) : d?.emDia ? (
          <Selo cor="var(--positive)">{ATALHOS_NA_META ? "Aplicados" : "Fora da Meta"}</Selo>
        ) : (
          <Selo cor="var(--warning)">{ATALHOS_NA_META ? "Ainda não aplicados" : "Ainda aparecem no WhatsApp"}</Selo>
        )}
        <div className="flex-1" />
        <Button type="button" size="sm" disabled={aplicar.isPending} onClick={() => aplicar.mutate()}>
          {aplicar.isPending && <Loader2 className="size-3.5 animate-spin" />}
          {ATALHOS_NA_META ? "Aplicar no WhatsApp" : "Tirar do WhatsApp"}
        </Button>
      </div>
    </Bloco>
  );
}

function BlocoAtividade({ painel }: { painel: PainelAssessor }) {
  const a = painel.atividade;
  return (
    <Bloco titulo="Atividade">
      <div className="flex flex-wrap gap-6">
        <div>
          <div className={rotulo}>Mensagens em 24 h</div>
          <div className="text-xl font-mono tabular-nums font-semibold">{a.mensagens24h}</div>
        </div>
        <div>
          <div className={rotulo}>Propostas aguardando «sim»</div>
          <div className="text-xl font-mono tabular-nums font-semibold">{a.propostasAguardando}</div>
        </div>
        <div>
          <div className={rotulo}>Pendências abertas</div>
          <div className="text-xl font-mono tabular-nums font-semibold">{a.tarefasAbertas}</div>
        </div>
        <div>
          <div className={rotulo}>Recados agendados</div>
          <div className="text-xl font-mono tabular-nums font-semibold">{a.recadosAgendados}</div>
        </div>
        <div>
          <div className={rotulo}>Avisos automáticos em 24 h</div>
          <div className="text-xl font-mono tabular-nums font-semibold">
            {a.avisos24h.enviados}
            {a.avisos24h.falharam > 0 && (
              <span className="ml-2 text-[12px] font-semibold text-destructive">{a.avisos24h.falharam} falharam</span>
            )}
          </div>
        </div>
      </div>
      {a.ultimoErro && (
        <div className="space-y-1">
          <div className={rotulo}>Último erro</div>
          <div className="text-[12px]">
            <span className="font-mono tabular-nums text-muted-foreground">{fmtDataHora(a.ultimoErro.quando)}</span>{" "}
            <span className="text-destructive">{a.ultimoErro.erro}</span>
          </div>
        </div>
      )}
    </Bloco>
  );
}

const reais = (usd: number) =>
  (usd * DOLAR_EM_REAIS).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const dolares = (usd: number) => `US$ ${usd.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Quanto a IA gastou: tokens de cada chamada × tabela do modelo (registrado desde a 0167). */
function BlocoGastoIa() {
  const lerFn = useServerFn(getGastoIa);
  const q = useQuery({ queryKey: ["assessor-gasto-ia"], queryFn: () => lerFn() });
  const d = q.data;
  const periodo = (titulo: string, p: { custoUsd: number; respostas: number }) => (
    <div>
      <div className={rotulo}>{titulo}</div>
      <div className="text-xl font-mono tabular-nums font-semibold">≈ {reais(p.custoUsd)}</div>
      <div className="text-[11px] font-mono tabular-nums text-muted-foreground">
        {dolares(p.custoUsd)} · {p.respostas} resposta{p.respostas === 1 ? "" : "s"}
      </div>
    </div>
  );
  return (
    <Bloco titulo="Gasto da IA">
      {q.isLoading && <div className="text-[12px] text-muted-foreground">Carregando…</div>}
      {q.isError && <div className="text-[12px] text-destructive">Não consegui ler: {(q.error as Error).message}</div>}
      {d && !d.disponivel && (
        <div className="text-[12px] text-muted-foreground">O registro de gasto ainda não foi ligado no banco.</div>
      )}
      {d && d.disponivel && (
        <>
          <div className="flex flex-wrap gap-6">
            {periodo("Hoje", d.hoje)}
            {periodo("7 dias", d.dias7)}
            {periodo("30 dias", d.dias30)}
            {d.dias30.respostas > 0 && (
              <div>
                <div className={rotulo}>Média por resposta</div>
                <div className="text-xl font-mono tabular-nums font-semibold">
                  ≈ {reais(d.dias30.custoUsd / d.dias30.respostas)}
                </div>
              </div>
            )}
          </div>
          {d.porPessoa.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {d.porPessoa.map((p) => (
                <li key={p.nome} className="flex items-center gap-2 px-3 py-2 text-[12px]">
                  <span className="font-semibold">{p.nome}</span>
                  <div className="flex-1" />
                  <span className="font-mono tabular-nums text-muted-foreground">{p.respostas} respostas</span>
                  <span className="font-mono tabular-nums font-semibold">≈ {reais(p.custoUsd)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="text-[11px] text-muted-foreground">
            Só a IA que conversa (Claude). Calculado pelos tokens de cada resposta e a tabela do modelo; em reais com
            US$ 1 = R$ {DOLAR_EM_REAIS.toLocaleString("pt-BR")}. A cobrança oficial fica no painel da Anthropic.
          </div>
        </>
      )}
    </Bloco>
  );
}

/** O que o assessor faz — texto de quem usa, não de quem configura. */
const FAZ: { titulo: string; texto: string }[] = [
  { titulo: "Agenda", texto: "Marca, consulta, remarca e cancela compromissos, por texto ou áudio." },
  { titulo: "Pendências", texto: "Guarda o que cada pessoa tem para fazer e lembra na hora certa." },
  { titulo: "Resumos e lembretes", texto: "Manda o resumo do dia e avisa antes de cada compromisso." },
  { titulo: "Recados", texto: "A pedido do dono, avisa a equipe pelo WhatsApp." },
];

/** Frases que funcionam hoje — para a equipe aprender a pedir. Texto ou áudio. */
const EXEMPLOS: { frase: string; nota?: string }[] = [
  { frase: "O que eu tenho hoje?" },
  { frase: "Marca reunião amanhã às 15h com o Eric." },
  { frase: "Remarca o dentista para sexta às 10h." },
  { frase: "Me lembra de pagar o fornecedor na segunda." },
  { frase: "Avisa a equipe que a reunião começa às 9h.", nota: "só quem pode mandar recado" },
  { frase: "Conectar minha agenda", nota: "para usar a sua agenda do Google" },
];

type Aba = "inicio" | "integracoes" | "configuracoes";

function SeloCapa({ ok, onClick, children }: { ok: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--verde,#90D67C)]"
      style={{
        background: ok ? "color-mix(in srgb, var(--verde, #90D67C) 16%, transparent)" : "color-mix(in srgb, #ffc24a 16%, transparent)",
        color: ok ? "var(--verde, #90D67C)" : "#ffc24a",
      }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: "currentColor" }} />
      {children}
    </button>
  );
}

function BotaoCapa({
  ativo,
  rotulo,
  onClick,
  children,
}: {
  ativo: boolean;
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      aria-label={ativo ? `Voltar ao início (fechar ${rotulo.toLowerCase()})` : rotulo}
      title={ativo ? "Voltar ao início" : rotulo}
      className="inline-flex size-10 items-center justify-center rounded-xl border transition-colors hover:border-[var(--verde,#90D67C)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--verde,#90D67C)]"
      style={{
        borderColor: ativo ? "var(--verde, #90D67C)" : "#2f5566",
        background: ativo ? "color-mix(in srgb, var(--verde, #90D67C) 16%, transparent)" : "transparent",
        color: ativo ? "var(--verde, #90D67C)" : "inherit",
      }}
    >
      {children}
    </button>
  );
}

/**
 * Capa do assessor (pedido do Gustavo, 24/11/2026): retrato do Matheus IV
 * (o mesmo do app desde 05/12/2026; antes, o desenho do Brandbook p. 52), o estado em três selos que levam aonde se
 * resolve, e dois ícones — Integrações (tomada) e Configurações (engrenagem).
 */
function CapaAssessor({ painel, aba, ir }: { painel: PainelAssessor; aba: Aba; ir: (a: Aba) => void }) {
  const ativos = painel.numeros.filter((n) => n.ativo).length;
  const faltam = painel.variaveis.filter((v) => !v.presente).length;
  const alternar = (a: Aba) => ir(aba === a ? "inicio" : a);
  return (
    <section
      className="relative overflow-hidden rounded-2xl p-5 sm:p-7"
      style={{ background: "var(--marinho, #0F2E3D)", color: "var(--creme, #F4F1EA)" }}
    >
      <div className="absolute right-4 top-4 flex gap-2">
        <BotaoCapa ativo={aba === "integracoes"} rotulo="Integrações" onClick={() => alternar("integracoes")}>
          <Plug className="size-5" />
        </BotaoCapa>
        <BotaoCapa ativo={aba === "configuracoes"} rotulo="Configurações" onClick={() => alternar("configuracoes")}>
          <Settings className="size-5" />
        </BotaoCapa>
      </div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6 sm:pr-24">
        <img
          src="/marca/matheus-iv-retrato.png"
          alt={`Retrato do ${THEO.nome}`}
          width={112}
          height={112}
          className="size-24 sm:size-28 shrink-0 rounded-full bg-white object-cover"
        />
        <div className="min-w-0 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "#a9bcc1" }}>
            {aba === "integracoes" ? "Integrações" : aba === "configuracoes" ? "Configurações" : "Assessor da M4 no WhatsApp"}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">{THEO.nome}</h2>
          <p className="max-w-[60ch] text-[13.5px] leading-relaxed" style={{ color: "#c7d3d6" }}>
            Cuida da agenda, das pendências e dos recados da equipe. Nada muda na agenda e nenhum
            recado sai sem a pessoa responder «sim» — só compromisso sem convidados pode sair direto, se a
            própria pessoa liberar nas permissões.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <SeloCapa ok={painel.google.conectado} onClick={() => ir("integracoes")}>
              {painel.google.conectado ? "Agenda conectada" : "Agenda não conectada"}
            </SeloCapa>
            <SeloCapa ok={ativos > 0} onClick={() => ir("configuracoes")}>
              {ativos === 0 ? "Nenhum número liberado" : ativos === 1 ? "1 número liberado" : `${ativos} números liberados`}
            </SeloCapa>
            <SeloCapa ok={faltam === 0} onClick={() => ir("integracoes")}>
              {faltam === 0 ? "Integrações ok" : faltam === 1 ? "Falta 1 integração" : `Faltam ${faltam} integrações`}
            </SeloCapa>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Só os dígitos, para o link do WhatsApp («+55 11 93072-9028» → «551193072…»). */
function digitos(n: string): string {
  return n.replace(/\D/g, "");
}

function FalarComEle({ painel }: { painel: PainelAssessor }) {
  // Resposta de antes de 24/11 (cache) não traz o campo: «não sei», nunca «não tem».
  const w = painel.whatsapp as PainelAssessor["whatsapp"] | undefined;
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-sm uppercase tracking-wider">Falar com o {THEO.nome}</h2>
      {!w ? (
        <p className="mt-2 text-[12.5px] text-muted-foreground">Consultando o número…</p>
      ) : !w.configurado ? (
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          O número do WhatsApp dele ainda não foi configurado. Veja em Integrações.
        </p>
      ) : !w.numero ? (
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          Não consegui ler o número na Meta agora. Tente de novo em alguns minutos.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="font-mono text-lg tabular-nums">{w.numero}</span>
          <a
            href={`https://wa.me/${digitos(w.numero)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold"
            style={{ background: "var(--verde, #90D67C)", color: "var(--marinho, #0F2E3D)" }}
          >
            Abrir conversa no WhatsApp <ExternalLink className="size-4" />
          </a>
        </div>
      )}
      <p className="mt-3 text-[12px] text-muted-foreground">
        Só respondem os números liberados em Configurações.
      </p>
    </section>
  );
}

function ExemplosDePedido() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-sm uppercase tracking-wider">Como pedir</h2>
      <p className="mt-1 text-[12.5px] text-muted-foreground">Por texto ou por áudio, do jeito que se fala.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {EXEMPLOS.map((e) => (
          <li
            key={e.frase}
            className="rounded-xl rounded-bl-sm px-3.5 py-2 text-[13px]"
            style={{ background: "color-mix(in srgb, var(--verde, #90D67C) 16%, var(--card))" }}
          >
            «{e.frase}»
            {e.nota && <span className="block text-[11px] text-muted-foreground">{e.nota}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function OQueEleFaz() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-sm uppercase tracking-wider">O que ele faz</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {FAZ.map((f) => (
          <li key={f.titulo} className="border-l-2 pl-3" style={{ borderColor: "var(--verde, #90D67C)" }}>
            <div className="text-[14px] font-semibold">{f.titulo}</div>
            <div className="text-[12.5px] text-muted-foreground leading-relaxed">{f.texto}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BlocoProximos({ painel }: { painel: PainelAssessor }) {
  const p = painel.atividade.proximos;
  return (
    <Bloco titulo="Próximos compromissos marcados por ele">
      {p.length === 0 ? (
        <div className="text-[12px] text-muted-foreground">Nenhum.</div>
      ) : (
        <ul className="space-y-1">
          {p.map((c, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-2 text-[12px]">
              <span className="font-mono tabular-nums text-muted-foreground">{fmtDataHora(c.inicio)}</span>
              <span className="font-semibold">{c.titulo}</span>
              <span className="text-[11px] text-muted-foreground">{c.lembrete}</span>
            </li>
          ))}
        </ul>
      )}
    </Bloco>
  );
}

/** Uma linha por integração: o nome, o que está ligado, e o estado. */
function EstadoIntegracoes({ painel }: { painel: PainelAssessor }) {
  const g = painel.google;
  const meta = painel.variaveis.filter((v) => v.nome.startsWith("META_"));
  const servidor = painel.variaveis.filter((v) => !v.nome.startsWith("META_"));
  const w = painel.whatsapp as PainelAssessor["whatsapp"] | undefined;
  const linhas = [
    {
      nome: "Google Agenda",
      detalhe: g.conectado ? `${g.email ?? "conta conectada"} · ${g.calendarNome ?? g.calendarId}` : "Nenhuma conta conectada",
      ok: g.conectado,
    },
    {
      nome: "WhatsApp (Meta)",
      detalhe: !w
        ? "Consultando…"
        : !w.configurado
          ? "Número do assessor não configurado"
          : w.numero ?? "Configurado — a Meta não respondeu agora",
      ok: meta.every((v) => v.presente) && !!w?.configurado,
    },
    {
      nome: "Servidor (Vercel)",
      detalhe: `${servidor.filter((v) => v.presente).length} de ${servidor.length} variáveis presentes`,
      ok: servidor.every((v) => v.presente),
    },
  ];
  return (
    <Bloco titulo="Estado das integrações">
      <ul className="divide-y divide-border">
        {linhas.map((l) => (
          <li key={l.nome} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold">{l.nome}</div>
              <div className="text-[12px] text-muted-foreground break-words">{l.detalhe}</div>
            </div>
            <Selo cor={l.ok ? "var(--positive)" : "var(--warning)"}>{l.ok ? "conectada" : "falta"}</Selo>
          </li>
        ))}
      </ul>
    </Bloco>
  );
}

/**
 * Três partes (Gustavo, 24/11/2026): o início é do assessor (quem é, como falar,
 * como pedir, o que fez); a tomada abre as integrações e o estado delas; a
 * engrenagem, quem pode usar. Nenhuma função saiu — só mudou de lugar.
 */
export function PainelAssessorView({ painel, configAberta = false }: { painel: PainelAssessor; configAberta?: boolean }) {
  // Voltando do Google (?google=…), a pessoa estava conectando a agenda: abre nas integrações.
  const [aba, setAba] = useState<Aba>(configAberta ? "integracoes" : "inicio");
  return (
    <>
      <CapaAssessor painel={painel} aba={aba} ir={setAba} />
      {aba === "inicio" && (
        <>
          <FalarComEle painel={painel} />
          <ExemplosDePedido />
          <OQueEleFaz />
          <BlocoAtividade painel={painel} />
          <BlocoGastoIa />
          <BlocoProximos painel={painel} />
        </>
      )}
      {aba === "integracoes" && (
        <>
          <EstadoIntegracoes painel={painel} />
          <BlocoGoogle painel={painel} />
          <BlocoConfiguracao painel={painel} />
          <BlocoModelosMeta />
          <BlocoAtalhos />
        </>
      )}
      {aba === "configuracoes" && <BlocoNumeros numeros={painel.numeros} />}
    </>
  );
}

const RETORNO_GOOGLE: Record<string, { tipo: "ok" | "erro"; texto: string }> = {
  ok: { tipo: "ok", texto: "Agenda do Google conectada." },
  recusado: { tipo: "erro", texto: "A conexão foi cancelada na tela do Google." },
  expirado: { tipo: "erro", texto: "O pedido de conexão venceu (10 min). Clique em conectar de novo." },
  invalido: { tipo: "erro", texto: "O Google voltou sem os dados da conexão. Tente de novo." },
  erro: { tipo: "erro", texto: "Não consegui concluir a conexão com o Google. Confira se a permissão da agenda foi marcada e tente de novo." },
};

/**
 * A seção inteira, como a `/conta` a mostra. `google` é o `?google=` com que o
 * retorno do Google cai aqui: avisa uma vez e pede para limpar a URL.
 */
export function SecaoAssessor({ google, aoLerRetorno }: { google?: string; aoLerRetorno: () => void }) {
  const painelFn = useServerFn(getPainelAssessor);
  const { data, isLoading, error } = useQuery({
    queryKey: ["assessor-painel"],
    queryFn: () => painelFn(),
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!google) return;
    const r = RETORNO_GOOGLE[google] ?? RETORNO_GOOGLE.erro;
    if (r.tipo === "ok") toast.success(r.texto);
    else toast.error(r.texto);
    aoLerRetorno();
  }, [google, aoLerRetorno]);

  return (
    <div className="space-y-4">
      {isLoading && (
        <section className="rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">Consultando o assessor…</p>
        </section>
      )}
      {error && (
        <section className="rounded-2xl border border-destructive/40 bg-card p-6">
          <h2 className="font-display text-sm uppercase tracking-wider text-destructive">Não consegui carregar o assessor</h2>
          <p className="mt-3 font-mono text-[11.5px] text-muted-foreground">{(error as Error).message}</p>
        </section>
      )}
      {data && <PainelAssessorView painel={data} configAberta={!!google} />}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Configurações › Assessor — proposta 2 aprovada pelo Gustavo (09/12/2026):
 * ficha marinho no topo (retrato, «Matheus IV», abrir conversa, o estado à
 * direita); embaixo, à esquerda o que é de quem usa (O que ele faz, com os
 * exemplos abrindo no toque, e Meus conectores); à direita, só para quem
 * administra, os itens que ficavam atrás da tomada e da engrenagem — cada um
 * abre uma subpágina (`?sub=`). Nenhuma função saiu: os blocos são os mesmos.
 * ──────────────────────────────────────────────────────────────────────────── */

export type SubAssessor = "numeros" | "integracoes" | "modelos" | "atalhos" | "atividade";

export const SUBS_ASSESSOR: { k: SubAssessor; icone: string; nome: string; d: string }[] = [
  { k: "numeros", icone: "pessoa-escudo", nome: "Quem pode usar", d: "Os números liberados, o papel de cada um e o que pode fazer sem pedir «sim»." },
  { k: "integracoes", icone: "tomada", nome: "Integrações", d: "Google Agenda, WhatsApp (Meta) e o servidor: o que está ligado e o que falta." },
  { k: "modelos", icone: "documento-visto", nome: "Modelos de mensagem na Meta", d: "O estado de cada modelo e os que faltam mandar para aprovação." },
  { k: "atalhos", icone: "lista", nome: "Atalhos no WhatsApp", d: "Quebra-gelos e comandos que aparecem na conversa." },
  { k: "atividade", icone: "relogio", nome: "Atividade e gasto da IA", d: "Mensagens, propostas aguardando «sim», próximos compromissos e quanto a IA gastou." },
];

const FAZ_P2: { icone: string; titulo: string; texto: string; exemplos: { frase: string; nota?: string }[]; nota?: string }[] = [
  {
    icone: "relogio",
    titulo: "Agenda",
    texto: "Marca, consulta, remarca e cancela compromissos.",
    exemplos: [{ frase: "O que eu tenho hoje?" }, { frase: "Marca reunião amanhã às 15h com o Eric." }, { frase: "Remarca o dentista para sexta às 10h." }],
  },
  { icone: "lista", titulo: "Pendências", texto: "Guarda o que cada pessoa tem para fazer e lembra na hora certa.", exemplos: [{ frase: "Me lembra de pagar o fornecedor na segunda." }] },
  { icone: "sino", titulo: "Resumos e lembretes", texto: "Manda o resumo do dia e avisa antes de cada compromisso.", exemplos: [], nota: "Vem sozinho, não precisa pedir." },
  {
    icone: "conversa",
    titulo: "Recados",
    texto: "A pedido de quem pode, avisa a equipe pelo WhatsApp.",
    exemplos: [{ frase: "Avisa a equipe que a reunião começa às 9h.", nota: "só quem pode mandar recado" }],
  },
  { icone: "tomada", titulo: "Sua agenda do Google", texto: "Usa a sua própria agenda, em vez da agenda da M4.", exemplos: [{ frase: "Conectar minha agenda" }] },
];

function Ic({ nome }: { nome: string }) {
  return (
    <span className="m4c-ci">
      <img src={`/marca/icones/${nome}.svg`} alt="" />
    </span>
  );
}

function SeloFicha({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <span className={cn("mt-est", ok && "mt-est--ok")}>{children}</span>;
}

function LinhaFicha({ nome, desc, ok, selo, acao }: { nome: string; desc: string; ok: boolean; selo: string; acao?: React.ReactNode }) {
  return (
    <div className="mt-ln">
      <span className="mt-tx">
        <b>{nome}</b>
        <small>{desc}</small>
      </span>
      <SeloFicha ok={ok}>{selo}</SeloFicha>
      {acao}
    </div>
  );
}

function OQueEleFazP2() {
  return (
    <section className="mt-cx">
      <h2>O que ele faz</h2>
      <p className="mt-ex">Por texto ou por áudio, do jeito que se fala. Toque para ver como pedir.</p>
      {FAZ_P2.map((f) => (
        <details key={f.titulo} className="mt-fz">
          <summary>
            <Ic nome={f.icone} />
            <span className="mt-tx">
              <b>{f.titulo}</b>
              <small>{f.texto}</small>
            </span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <div className="mt-fz-ab">
            {f.exemplos.map((e) => (
              <div key={e.frase} className="mt-bal">
                «{e.frase}»{e.nota && <small>{e.nota}</small>}
              </div>
            ))}
            {f.nota && <p className="mt-nota">{f.nota}</p>}
          </div>
        </details>
      ))}
    </section>
  );
}

/**
 * A tela inteira do item. `sub` vem da URL; `irSub` troca (null = volta à
 * principal). `google` é o retorno do Google da agenda da M4 (só admin).
 */
export function AssessorNasConfiguracoes({
  admin,
  sub,
  irSub,
  google,
  aoLerRetorno,
}: {
  admin: boolean;
  sub?: SubAssessor;
  irSub: (s: SubAssessor | null) => void;
  google?: string;
  aoLerRetorno: () => void;
}) {
  const painelFn = useServerFn(getPainelAssessor);
  const painelQ = useQuery({ queryKey: ["assessor-painel"], queryFn: () => painelFn(), refetchInterval: 60_000, enabled: admin });
  const meus = useMeusConectores();

  useEffect(() => {
    if (!google) return;
    const r = RETORNO_GOOGLE[google] ?? RETORNO_GOOGLE.erro;
    if (r.tipo === "ok") toast.success(r.texto);
    else toast.error(r.texto);
    aoLerRetorno();
  }, [google, aoLerRetorno]);

  const painel = painelQ.data;
  if (sub && admin) {
    if (painelQ.isLoading) return <p className="mt-nota">Consultando o assessor…</p>;
    if (painelQ.error || !painel) return <p className="mt-nota">Não consegui carregar o assessor: {(painelQ.error as Error | null)?.message ?? "sem resposta"}</p>;
    return (
      <div className="mt-col1 space-y-4">
        {sub === "numeros" && <BlocoNumeros numeros={painel.numeros} />}
        {sub === "integracoes" && (
          <>
            <EstadoIntegracoes painel={painel} />
            <BlocoGoogle painel={painel} />
            <BlocoConfiguracao painel={painel} />
          </>
        )}
        {sub === "modelos" && <BlocoModelosMeta />}
        {sub === "atalhos" && <BlocoAtalhos />}
        {sub === "atividade" && (
          <>
            <BlocoAtividade painel={painel} />
            <BlocoGastoIa />
            <BlocoProximos painel={painel} />
          </>
        )}
      </div>
    );
  }

  const m = meus.data;
  const minha = m?.liberado ? m.conta : null;
  const agendaLigada = !!minha?.ligados.agenda;
  // número: o admin lê do painel; quem usa, dos próprios conectores. undefined = ainda não sei.
  const numero = admin ? painel?.whatsapp?.numero : m?.liberado ? m.whatsapp : undefined;
  const ativos = painel?.numeros.filter((n) => n.ativo).length ?? 0;
  const faltam = painel?.variaveis.filter((v) => !v.presente).length ?? 0;

  return (
    <div className="mt-p2">
      <section className="mt-ficha">
        <img className="mt-av" src="/marca/matheus-iv-retrato.png" alt={`Retrato do ${THEO.nome}`} width={116} height={116} />
        <div className="mt-fi-tx">
          <h3>{THEO.nome}</h3>
          <p>Cuida da agenda, das pendências e dos recados da equipe. Nada muda na agenda e nenhum recado sai sem a pessoa responder «sim».</p>
          {numero ? (
            <a className="mt-ab" href={`https://wa.me/${digitos(numero)}`} target="_blank" rel="noreferrer">
              Abrir conversa no WhatsApp <ExternalLink aria-hidden="true" />
            </a>
          ) : numero === null ? (
            <p className="mt-fi-nota">
              O número do WhatsApp dele não está disponível agora.{admin ? " Veja em Integrações." : " Quem administra o M4 cuida disso."}
            </p>
          ) : (
            <p className="mt-fi-nota">Consultando o número…</p>
          )}
        </div>
        <div className="mt-fi-est">
          <LinhaFicha
            nome="Sua agenda do Google"
            desc={!m ? "Consultando…" : agendaLigada ? `Conectada · ${minha?.email ?? ""}` : "Não conectada"}
            ok={agendaLigada}
            selo={agendaLigada ? "ok" : "falta"}
          />
          {admin && (
            <>
              <LinhaFicha
                nome="Números liberados"
                desc={!painel ? "Consultando…" : ativos === 1 ? "1 número pode falar com ele" : `${ativos} números podem falar com ele`}
                ok={ativos > 0}
                selo={ativos > 0 ? "ok" : "falta"}
                acao={<button type="button" className="mt-bt" onClick={() => irSub("numeros")}>Ver</button>}
              />
              <LinhaFicha
                nome="Integrações"
                desc={!painel ? "Consultando…" : faltam === 0 ? "Tudo ligado" : faltam === 1 ? "Falta 1 para ele responder no WhatsApp" : `Faltam ${faltam} para ele responder no WhatsApp`}
                ok={!!painel && faltam === 0}
                selo={painel && faltam === 0 ? "ok" : "falta"}
                acao={<button type="button" className="mt-bt" onClick={() => irSub("integracoes")}>Ver</button>}
              />
            </>
          )}
        </div>
      </section>

      <div className={cn("mt-cols", !admin && "mt-cols--uma")}>
        <div className="mt-c">
          <OQueEleFazP2 />
          <SecaoMeusConectores />
        </div>
        {admin && (
          <div className="mt-c">
            <section className="mt-cx">
              <h2>Administração</h2>
              <p className="mt-ex">Só quem administra o M4 vê.</p>
              {SUBS_ASSESSOR.map((s) => (
                <button key={s.k} type="button" className="mt-linha" onClick={() => irSub(s.k)}>
                  <Ic nome={s.icone} />
                  <span className="mt-tx">
                    <b>{s.nome}</b>
                    <small>{s.d}</small>
                  </span>
                  <ChevronRight aria-hidden="true" />
                </button>
              ))}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
