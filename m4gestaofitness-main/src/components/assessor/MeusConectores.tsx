// «Meus conectores» em Meu perfil (08/12, mockup XdKtjzFGYcFW7m4AeRH2e6): a
// mesma lista da tela de conectores do app, nos mesmos grupos. Só os do Google
// se ligam aqui; os do iPhone ficam no app; os módulos da M4 ainda não existem.
// O status é o do banco — o mesmo que o app e o WhatsApp leem.

import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plug } from "lucide-react";
import { conectarMeuGoogle, desconectarMeuGoogle, getMeusConectores, type MeusConectores } from "@/lib/assessor/conectores.functions";
import type { ConectorGoogle, PedidoGoogle } from "@/lib/assessor/google-conectores";

export const CHAVE_MEUS_CONECTORES = ["assessor-meus-conectores"] as const;

/** Quem está liberado no Matheus IV vê a seção (a consulta é a mesma da seção). */
export function useMeusConectores() {
  const fn = useServerFn(getMeusConectores);
  return useQuery({
    queryKey: CHAVE_MEUS_CONECTORES,
    queryFn: () => fn(),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

const GOOGLE: { id: ConectorGoogle; nome: string; desc: string }[] = [
  { id: "agenda", nome: "Google Agenda", desc: "Compromissos, lembretes, convites e as anotações do Gemini." },
  { id: "gmail", nome: "Gmail", desc: "Procurar e ler e-mails; escrever, com o seu «sim»." },
  { id: "contatos", nome: "Contatos do Google", desc: "Achar e-mail e telefone pelo nome." },
  { id: "tarefas", nome: "Google Tarefas", desc: "Suas listas e tarefas do Google." },
  { id: "drive", nome: "Google Drive", desc: "Achar arquivos e ler o conteúdo." },
  { id: "planilhas", nome: "Planilhas Google", desc: "Ler e atualizar planilhas, com o seu «sim»." },
];

/** Conta de fora da M4: o Google não libera ler e-mail nem o Drive inteiro. */
const DESC_PUBLICO: Partial<Record<ConectorGoogle, string>> = {
  gmail: "Escrever e-mails, com o seu «sim» (conta de fora da M4: o Google não deixa ler).",
  drive: "Ler os arquivos que você escolher.",
};

type Fixo = { nome: string; desc: string; selo: string; ok?: boolean };
const OUTROS: { titulo: string; nota?: string; itens: Fixo[] }[] = [
  { titulo: "Mensagens", itens: [{ nome: "WhatsApp", desc: "Fale com ele por lá; a conversa é a mesma do app.", selo: "Funcionando", ok: true }] },
  {
    titulo: "Transporte",
    itens: [{ nome: "Uber", desc: "Ele deixa a corrida pronta com o destino; você confirma no app da Uber. Não precisa conectar conta.", selo: "Funcionando", ok: true }],
  },
  {
    titulo: "Do seu iPhone",
    nota: "precisam do app instalado no celular",
    itens: [
      { nome: "Calendário da Apple", desc: "Os eventos do iPhone: ler e gravar com o seu «sim».", selo: "Só no app do iPhone" },
      { nome: "Contatos da Apple", desc: "Nome, telefones e e-mails dos contatos do iPhone.", selo: "Só no app do iPhone" },
      { nome: "Lembretes da Apple", desc: "Listas e lembretes do iPhone: ler e criar com o seu «sim».", selo: "Só no app do iPhone" },
    ],
  },
  {
    titulo: "Módulos da M4",
    nota: "ainda não existem, nem no app",
    itens: [
      { nome: "M4 Contas", desc: "Faturamento, contas a pagar e caixa.", selo: "Em breve" },
      { nome: "M4 Zelo", desc: "Máquinas, manutenção e Pátio.", selo: "Em breve" },
      { nome: "M4 Equipe", desc: "Pessoas, escalas e ponto.", selo: "Em breve" },
      { nome: "M4 Insumo", desc: "Compras e estoque.", selo: "Em breve" },
      { nome: "M4 Acordo", desc: "Contratos e prazos.", selo: "Em breve" },
      { nome: "M4 Alcance", desc: "Captação, estudo de ponto e projetos.", selo: "Em breve" },
    ],
  },
];

function Selo({ texto, ok }: { texto: string; ok?: boolean }) {
  return (
    <span
      className={
        ok
          ? "rounded-full bg-primary/10 px-2.5 py-0.5 text-[12px] font-semibold text-primary"
          : "rounded-full bg-muted px-2.5 py-0.5 text-[12px] font-semibold text-muted-foreground"
      }
    >
      {texto}
    </span>
  );
}

function Grupo({ titulo, nota }: { titulo: string; nota?: string }) {
  return (
    <div className="pt-5">
      <p className="font-display text-[12px] uppercase tracking-wider text-primary">{titulo}</p>
      {nota && <p className="text-[12px] text-muted-foreground">{nota}</p>}
    </div>
  );
}

function Linha({ nome, desc, children }: { nome: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{nome}</p>
        <p className="text-[13px] text-muted-foreground">{desc}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

export function SecaoMeusConectores() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useMeusConectores();
  const conectarFn = useServerFn(conectarMeuGoogle);
  const desconectarFn = useServerFn(desconectarMeuGoogle);
  const [abrindo, setAbrindo] = useState<PedidoGoogle | null>(null);
  const atualizar = () => qc.invalidateQueries({ queryKey: CHAVE_MEUS_CONECTORES });

  const conectar = async (pedido: PedidoGoogle) => {
    // A aba abre no clique (senão o navegador bloqueia) e recebe o endereço quando o link chegar.
    const aba = window.open("about:blank", "_blank");
    setAbrindo(pedido);
    try {
      const { url } = await conectarFn({ data: { pedido } });
      if (aba) aba.location.href = url;
      else window.location.href = url;
    } catch (e) {
      aba?.close();
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setAbrindo(null);
    }
  };

  const desligar = useMutation({
    mutationFn: () => desconectarFn(),
    onSuccess: (r) => {
      toast.success(r.desligou ? "Conta Google desconectada. Os conectores do Google foram desligados." : "Não havia conta Google conectada.");
      void atualizar();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-sm uppercase tracking-wider flex items-center gap-2">
        <Plug className="size-4 text-primary" /> Meus conectores
      </h2>
      {isLoading && <p className="mt-4 text-sm text-muted-foreground">Consultando…</p>}
      {error && <p className="mt-4 text-sm text-destructive">Não consegui ler os conectores: {(error as Error).message}</p>}
      {data && !data.liberado && <p className="mt-4 text-sm text-muted-foreground">{data.motivo}</p>}
      {data?.liberado && <Corpo d={data} abrindo={abrindo} conectar={conectar} desligar={() => desligar.mutate()} desligando={desligar.isPending} />}
    </section>
  );
}

function Corpo({
  d,
  abrindo,
  conectar,
  desligar,
  desligando,
}: {
  d: Extract<MeusConectores, { liberado: true }>;
  abrindo: PedidoGoogle | null;
  conectar: (p: PedidoGoogle) => void;
  desligar: () => void;
  desligando: boolean;
}) {
  const conta = d.conta;
  const faltam = GOOGLE.filter((g) => !conta?.ligados[g.id]);
  const publico = d.cliente === "publico";
  return (
    <div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {conta ? `Conta Google: ${conta.email}` : "Nenhuma conta Google conectada."}
        </p>
        <div className="flex flex-wrap gap-2">
          {d.pronto && faltam.length > 1 && (
            <button
              onClick={() => conectar("todos")}
              disabled={!!abrindo}
              className="rounded-md border border-primary px-3 py-1.5 text-[13px] font-semibold text-primary hover:bg-primary/5 disabled:opacity-60"
            >
              {abrindo === "todos" ? "Abrindo…" : "Conectar todos do Google"}
            </button>
          )}
          {conta && (
            <button
              onClick={desligar}
              disabled={desligando}
              className="rounded-md border border-border px-3 py-1.5 text-[13px] font-semibold text-destructive hover:border-destructive/50 disabled:opacity-60"
            >
              {desligando ? "Desconectando…" : "Desconectar o Google"}
            </button>
          )}
        </div>
      </div>

      <Grupo titulo="Google" nota="conta Google · ligar e desligar aqui, no app ou pelo WhatsApp" />
      {GOOGLE.map((g) => {
        const ligado = !!conta?.ligados[g.id];
        let desc = (publico && DESC_PUBLICO[g.id]) || g.desc;
        if (g.id === "drive" && ligado && conta?.driveSoEscolhidos) desc = "Só os arquivos que você escolher.";
        return (
          <Linha key={g.id} nome={g.nome} desc={desc}>
            {ligado ? (
              <Selo texto="Ligado" ok />
            ) : !d.pronto ? (
              <Selo texto={publico ? "Em breve" : "Falta configurar"} />
            ) : (
              <>
                <Selo texto="Desligado" />
                <button
                  onClick={() => conectar(g.id)}
                  disabled={!!abrindo}
                  className="rounded-md bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                >
                  {abrindo === g.id ? "Abrindo…" : "Conectar"}
                </button>
              </>
            )}
          </Linha>
        );
      })}

      {OUTROS.map((grupo) => (
        <div key={grupo.titulo}>
          <Grupo titulo={grupo.titulo} nota={grupo.nota} />
          {grupo.itens.map((i) => (
            <Linha key={i.nome} nome={i.nome} desc={i.desc}>
              <Selo texto={i.selo} ok={i.ok} />
            </Linha>
          ))}
        </div>
      ))}

      <p className="mt-4 rounded-lg bg-muted/60 px-3.5 py-3 text-[13px] text-muted-foreground">
        «Conectar» abre a tela do Google numa aba nova; ao voltar para esta, o status atualiza sozinho. «Desconectar o Google» desliga os
        seis juntos (o Google não deixa desligar um só). No WhatsApp: <i>meus conectores</i>, <i>conectar meu gmail</i>,{" "}
        <i>conectar tudo do google</i>.
      </p>
    </div>
  );
}
