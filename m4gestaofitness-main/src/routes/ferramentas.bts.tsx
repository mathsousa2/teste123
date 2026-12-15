import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Printer,
  FolderOpen,
  Pencil,
  Plus,
  MoreVertical,
  Trash2,
  X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  BLOCOS_DOCUMENTO,
  ENTRADA_INICIAL,
  brl,
  calcularPrimario,
  calcularSecundario,
  anosFmt,
  custoShellEfetivo,
  custoTkEfetivo,
  cenariosAtivos,
  documentoDe,
  entregaEfetiva,
  mostraEntrega,
  num,
  pct,
  rotuloEntrega,
  rotuloSistema,
  SISTEMA_LABEL,
  seguro,
  taxaEmbutida,
  primarioEhTk,
  resumoTerrenos,
  type BtsDocumento,
  type BtsEntrada,
  type BtsEntrega,
  type BtsPlayer,
  type BtsPlayerResultado,
  type BtsResultado,
  milFmt,
  rotuloFixoMaisPct,
  type BtsSistema,
  type BtsTerreno,
} from "@/lib/tools/bts";

import { FotosProjeto } from "@/components/tools/bts/FotosProjeto";

import { BtsPropostaPrint, esperarFotosBtsPrint } from "@/components/tools/bts/BtsPropostaPrint";
import { TextoCopiavelSheet } from "@/components/tools/bts/TextoCopiavelSheet";
import { dataPtBr, nomeArquivoProposta, textoBts } from "@/lib/tools/btsExport";
import { BtsPngPreviewDialog } from "@/components/tools/bts/BtsPngPreviewDialog";
import {
  clonarEntrada,
  normalizeBtsData,
  normalizeEntrada,
  novoId,
  novoProjetoData,
  proximoNomeOpcao,
  type BtsOpcao,
  type BtsProjeto,
  type BtsProjetoData,
} from "@/lib/tools/btsProjeto";

// Paleta da BTS apontando para os tokens do tema da área M4 (11/11/2026):
// acompanha claro/escuro (Configurações → Aparência). Até então eram hex fixos
// do escuro da Gaviões. O PDF da proposta (BtsPropostaPrint) tem a dele.
const C = {
  bg: "var(--background)",
  painel: "var(--card)",
  cartao: "var(--muted)",
  linha: "var(--border)",
  texto: "var(--foreground)",
  apoio: "var(--muted-foreground)",
  vermelho: "var(--primary)",
  ambar: "var(--warning)",
  verde: "var(--positive)",
};

export const Route = createFileRoute("/ferramentas/bts")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Simulador de BTS — M4 Ferramentas" },
      {
        name: "description",
        content:
          "Simula a locação built to suit: investimento do terreno e da obra, rateio entre players e aluguel proposto.",
      },
      { property: "og:title", content: "Simulador de BTS — M4 Ferramentas" },
      {
        property: "og:description",
        content:
          "Simula a locação built to suit: investimento do terreno e da obra, rateio entre players e aluguel proposto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  component: BtsPage,
});

/* ---------- banco ---------- */

async function fetchProjetos(): Promise<BtsProjeto[]> {
  const { data, error } = await supabase
    .from("proj_projetos")
    .select("id, nome, data, created_at, updated_at")
    .eq("ferramenta", "bts")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    nome: r.nome,
    data: normalizeBtsData(r.data),
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
}

async function fetchProjeto(id: string): Promise<BtsProjeto | null> {
  const { data, error } = await supabase
    .from("proj_projetos")
    .select("id, nome, data, created_at, updated_at")
    .eq("ferramenta", "bts")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    nome: data.nome,
    data: normalizeBtsData(data.data),
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

async function gravarData(id: string, d: BtsProjetoData) {
  const { error } = await supabase
    .from("proj_projetos")
    .update({ data: d as unknown as never, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });

/* ---------- peças de interface ---------- */

function Secao({
  titulo,
  acao,
  children,
}: {
  titulo: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-xl border p-4 sm:p-5"
      style={{ background: C.painel, borderColor: C.linha }}
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2
          className="text-[10px] uppercase tracking-[0.24em] font-semibold"
          style={{ color: C.apoio }}
        >
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </section>
  );
}


function Campo({
  label,
  valor,
  onChange,
  sufixo,
  prefixo,
  placeholder,
  dica,
}: {
  label: string;
  valor: number;
  onChange: (v: number) => void;
  sufixo?: string;
  prefixo?: string;
  /** o que aparece no campo vazio (padrão "0") */
  placeholder?: string;
  /** linha de apoio abaixo do campo */
  dica?: string;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const vnum = seguro(valor);
  const mostrado = texto ?? (vnum ? num(vnum) : "");
  return (
    <label className="block">
      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
        {label}
      </span>
      <div
        className="flex items-center gap-2 rounded-lg border px-3 py-2"
        style={{ background: C.cartao, borderColor: C.linha }}
      >
        {prefixo && (
          <span className="text-[12px]" style={{ color: C.apoio }}>
            {prefixo}
          </span>
        )}
        <input
          inputMode="numeric"
          value={mostrado}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "");
            const n = digits ? Number(digits) : 0;
            setTexto(digits ? n.toLocaleString("pt-BR") : "");
            onChange(n);
          }}
          onBlur={() => setTexto(null)}
          placeholder={placeholder ?? "0"}
          className="w-full bg-transparent outline-none text-[15px] font-semibold tabular-nums"
          style={{ color: C.texto }}
        />
        {sufixo && (
          <span className="text-[12px] shrink-0" style={{ color: C.apoio }}>
            {sufixo}
          </span>
        )}
      </div>
      {dica && (
        <span className="block text-[11px] mt-1" style={{ color: C.apoio }}>
          {dica}
        </span>
      )}
    </label>
  );
}

/** Campo numérico que aceita vazio = herda o padrão do projeto. */
function CampoOpcional({
  label,
  valor,
  herdado,
  onChange,
  prefixo,
}: {
  label: string;
  valor: number | null;
  herdado: number;
  onChange: (v: number | null) => void;
  prefixo?: string;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado = texto ?? (valor === null ? "" : num(seguro(valor)));
  return (
    <label className="block">
      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
        {label}
      </span>
      <div
        className="flex items-center gap-2 rounded-lg border px-3 py-2"
        style={{ background: C.cartao, borderColor: C.linha }}
      >
        {prefixo && (
          <span className="text-[12px]" style={{ color: C.apoio }}>
            {prefixo}
          </span>
        )}
        <input
          inputMode="numeric"
          value={mostrado}
          onChange={(ev) => {
            const digits = ev.target.value.replace(/\D/g, "");
            setTexto(digits ? Number(digits).toLocaleString("pt-BR") : "");
            onChange(digits ? Number(digits) : null);
          }}
          onBlur={() => setTexto(null)}
          placeholder={herdado > 0 ? num(herdado) : "0"}
          className="w-full bg-transparent outline-none text-[15px] font-semibold tabular-nums"
          style={{ color: C.texto }}
        />
      </div>
      <span className="block text-[11px] mt-1" style={{ color: C.apoio }}>
        vazio = herda o padrão do projeto
      </span>
    </label>
  );
}

/** Taxa opcional em % a.m. — aceita decimal com vírgula; vazio = herda a taxa do player. */
function CampoTaxaOpcional({
  label,
  valor,
  herdado,
  onChange,
}: {
  label: string;
  valor: number | null;
  herdado: number;
  onChange: (v: number | null) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado =
    texto ??
    (valor === null
      ? ""
      : seguro(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  return (
    <label className="block">
      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
        {label}
      </span>
      <div
        className="flex items-center gap-2 rounded-lg border px-3 py-2"
        style={{ background: C.cartao, borderColor: C.linha }}
      >
        <input
          inputMode="decimal"
          value={mostrado}
          onChange={(ev) => {
            const bruto = ev.target.value.replace(/[^\d,.]/g, "");
            setTexto(bruto);
            const n = Number(bruto.replace(",", "."));
            onChange(bruto.trim() === "" || !Number.isFinite(n) ? null : n);
          }}
          onBlur={() => setTexto(null)}
          placeholder={herdado.toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          className="w-full bg-transparent outline-none text-[15px] font-semibold tabular-nums"
          style={{ color: C.texto }}
        />
        <span className="text-[12px] shrink-0" style={{ color: C.apoio }}>
          % a.m.
        </span>
      </div>
      <span className="block text-[11px] mt-1" style={{ color: C.apoio }}>
        vazio = usa a taxa mensal do player
      </span>
    </label>
  );
}

/** Override opcional de entrega e custo no cartão do player (herança dinâmica). */
function Personalizar({
  e,
  p,
  invTk,
  taxaTkEfetiva,
  onChange,
}: {
  e: BtsEntrada;
  p: BtsPlayer;
  /** investimento do player no cenário Turn Key (para gravar o aluguel que a taxa digitada dá) */
  invTk: number | null;
  /** taxa Turn Key efetiva (aluguel ÷ investimento) quando há aluguel Turn Key gravado */
  taxaTkEfetiva: number | null;
  onChange: (patch: Partial<BtsPlayer>) => void;
}) {
  const temOverride =
    (p.entrega ?? null) !== null ||
    (p.custoObraShell ?? null) !== null ||
    (p.custoObraTurnKey ?? null) !== null ||
    (p.sistemaConstrutivo ?? null) !== null ||
    (p.taxaTurnKey ?? null) !== null;
  const [aberto, setAberto] = useState(temOverride);
  const ent = entregaEfetiva(e, p);
  const faltaShell = ent !== "turnkey" && custoShellEfetivo(e, p) <= 0;
  const faltaTk = ent !== "shell" && custoTkEfetivo(e, p) <= 0;

  const opcoes: [BtsEntrega | null, string][] = [
    [null, "Herdar do projeto"],
    ["shell", "Shell"],
    ["turnkey", "Turn Key"],
    ["ambas", "Os dois"],
  ];

  const sistemas: [BtsSistema | null, string][] = [
    [null, "Herdar"],
    ["metalica", "Metálica"],
    ["alvenaria", "Alvenaria"],
    ["steelframe", "Steel Frame"],
  ];

  return (
    <div className="mt-3 border-t pt-3" style={{ borderColor: C.linha }}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="text-[12px] font-semibold"
        style={{ color: C.apoio }}
      >
        {aberto ? "Ocultar personalização" : "Personalizar entrega e custo"}
        {!aberto && temOverride ? ` · ${rotuloEntrega(ent)}` : ""}
      </button>

      {aberto && (
        <div className="mt-3 space-y-3">
          <div>
            <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
              Entrega
            </span>
            <div className="flex flex-wrap gap-1.5">
              {opcoes.map(([k, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onChange({ entrega: k })}
                  className="rounded-full border px-3 py-1.5 text-[12px] font-semibold"
                  style={
                    (p.entrega ?? null) === k
                      ? { background: C.vermelho, color: "var(--primary-foreground)", borderColor: C.vermelho }
                      : { color: C.apoio, background: "transparent", borderColor: C.linha }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
              Sistema construtivo
            </span>
            <div className="flex flex-wrap gap-1.5">
              {sistemas.map(([k, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onChange({ sistemaConstrutivo: k })}
                  className="rounded-full border px-3 py-1.5 text-[12px] font-semibold"
                  style={
                    (p.sistemaConstrutivo ?? null) === k
                      ? { background: C.vermelho, color: "var(--primary-foreground)", borderColor: C.vermelho }
                      : { color: C.apoio, background: "transparent", borderColor: C.linha }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="block text-[11px] mt-1" style={{ color: C.apoio }}>
              herdando: {rotuloSistema(e.sistemaConstrutivo ?? null)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {ent !== "turnkey" && (
              <CampoOpcional
                label="Custo Shell próprio (R$/m²)"
                prefixo="R$"
                valor={p.custoObraShell ?? null}
                herdado={e.custoObraShell}
                onChange={(v) => onChange({ custoObraShell: v })}
              />
            )}
            {ent !== "shell" && (
              <CampoOpcional
                label="Custo Turn Key próprio (R$/m²)"
                prefixo="R$"
                valor={p.custoObraTurnKey ?? null}
                herdado={e.custoObraTurnKey}
                onChange={(v) => onChange({ custoObraTurnKey: v })}
              />
            )}
            {ent !== "shell" && (
              <CampoTaxaOpcional
                label="Taxa no Turn Key (% a.m.)"
                valor={(p.aluguelTurnKey ?? null) !== null ? taxaTkEfetiva : (p.taxaTurnKey ?? null)}
                herdado={p.taxa}
                onChange={(v) =>
                  onChange({
                    taxaTurnKey: v,
                    // a taxa digitada vale como o aluguel que ela dá hoje; vazio = volta a herdar
                    aluguelTurnKey: v === null || invTk === null || invTk <= 0 ? null : Math.round((invTk * v) / 100),
                  })
                }
              />
            )}
          </div>

          {(faltaShell || faltaTk) && (
            <div
              className="rounded-lg border px-3 py-2 text-[12px]"
              style={{ borderColor: C.ambar, color: C.ambar, background: "color-mix(in srgb, var(--warning) 10%, transparent)" }}
            >
              {faltaShell && faltaTk
                ? "Informe os custos de Shell e de Turn Key — nem o player nem o projeto têm valor."
                : faltaShell
                  ? "Sem custo de Shell — nem no player nem no projeto."
                  : "Sem custo de Turn Key — nem no player nem no projeto."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** % do bruto — decimal com vírgula; vazio = 0. */
function CampoPct({
  label,
  valor,
  onChange,
}: {
  label: string;
  valor: number;
  onChange: (v: number) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado = texto ?? (valor > 0 ? num(valor, Number.isInteger(valor) ? 0 : 2) : "");
  return (
    <label className="block">
      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
        {label}
      </span>
      <div
        className="flex items-center gap-2 rounded-lg border px-3 py-2"
        style={{ background: C.cartao, borderColor: C.linha }}
      >
        <input
          inputMode="decimal"
          value={mostrado}
          onChange={(ev) => {
            const bruto = ev.target.value.replace(/[^\d,.]/g, "");
            setTexto(bruto);
            const n = Number(bruto.replace(",", "."));
            onChange(Number.isFinite(n) ? Math.max(0, Math.min(30, n)) : 0);
          }}
          onBlur={() => setTexto(null)}
          placeholder="0"
          className="w-full bg-transparent outline-none text-[15px] font-semibold tabular-nums"
          style={{ color: C.texto }}
        />
        <span className="text-[12px] shrink-0" style={{ color: C.apoio }}>
          %
        </span>
      </div>
    </label>
  );
}

/**
 * Aluguel fixo + % do faturamento bruto (régua das propostas Mercês e Ibitirama). Ligar e
 * desligar MANTÉM o total no faturamento de referência: o fixo de hoje vira «fixo + %» com a
 * mesma taxa, e volta. Com o bloco ligado, o que se digita na conta inversa é a parte fixa.
 */
function ParteVariavel({
  p,
  rp,
  rtkp,
  onChange,
}: {
  p: BtsPlayer;
  rp: BtsPlayerResultado | null;
  rtkp: BtsPlayerResultado | null;
  onChange: (patch: Partial<BtsPlayer>) => void;
}) {
  // null = desligado; 0 = ligado com o campo em branco (enquanto se digita)
  const ligado = (p.pctBruto ?? null) !== null;
  const taxaFmt = (t: number) =>
    `${t.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.`;

  const ligar = (on: boolean) => {
    if (on) {
      const pctB = 4;
      const ref = seguro(p.faturamentoRef) || 530_000;
      const v = (pctB / 100) * ref;
      onChange({
        pctBruto: pctB,
        faturamentoRef: ref,
        faturamentoMin: p.faturamentoMin ?? 480_000,
        faturamentoMax: p.faturamentoMax ?? 580_000,
        // o total de hoje continua o mesmo: a parte fixa é o que sobra
        aluguel: rp ? Math.max(0, Math.round(rp.aluguel - v)) : (p.aluguel ?? null),
        aluguelTurnKey:
          (p.aluguelTurnKey ?? null) !== null && rtkp
            ? Math.max(0, Math.round(rtkp.aluguel - v))
            : (p.aluguelTurnKey ?? null),
      });
    } else {
      onChange({
        pctBruto: null,
        aluguel: rp ? Math.round(rp.aluguel) : (p.aluguel ?? null),
        aluguelTurnKey:
          (p.aluguelTurnKey ?? null) !== null && rtkp
            ? Math.round(rtkp.aluguel)
            : (p.aluguelTurnKey ?? null),
      });
    }
  };

  return (
    <div className="mt-3 rounded-lg border p-3" style={{ borderColor: C.linha }}>
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <span>
          <span className="block text-[12px] font-semibold" style={{ color: C.texto }}>
            Fixo + % do faturamento bruto
          </span>
          <span className="block text-[11px]" style={{ color: C.apoio }}>
            {ligado
              ? "o aluguel acompanha o faturamento; a taxa é medida no faturamento de referência"
              : "ligue para propor parte fixa + % do bruto (o total de hoje é mantido)"}
          </span>
        </span>
        <Switch checked={ligado} onCheckedChange={ligar} />
      </label>

      {ligado && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoPct
              label="% do faturamento bruto"
              valor={seguro(p.pctBruto)}
              onChange={(v) => onChange({ pctBruto: v })}
            />
            <Campo
              label="Faturamento de referência (R$/mês)"
              prefixo="R$"
              valor={seguro(p.faturamentoRef)}
              onChange={(v) => onChange({ faturamentoRef: v || null })}
              dica="a taxa e o yield saem deste faturamento"
            />
            <Campo
              label="Faturamento pessimista (opcional)"
              prefixo="R$"
              valor={seguro(p.faturamentoMin)}
              onChange={(v) => onChange({ faturamentoMin: v || null })}
            />
            <Campo
              label="Faturamento otimista (opcional)"
              prefixo="R$"
              valor={seguro(p.faturamentoMax)}
              onChange={(v) => onChange({ faturamentoMax: v || null })}
            />
          </div>

          {rp && rp.faturamentoRef !== null && (
            <div className="rounded-lg p-3 text-[12px]" style={{ background: C.cartao }}>
              <div className="font-semibold tabular-nums" style={{ color: C.texto }}>
                {rotuloFixoMaisPct(rp.parteFixa, rp.pctBruto)} = {brl(rp.aluguel)}/mês a{" "}
                {milFmt(rp.faturamentoRef)} · {taxaFmt(rp.taxa)}
              </div>
              {rtkp && Math.abs(rtkp.parteFixa - rp.parteFixa) > 0.5 && (
                <div className="mt-0.5 font-semibold tabular-nums" style={{ color: C.ambar }}>
                  Turn Key: {rotuloFixoMaisPct(rtkp.parteFixa, rtkp.pctBruto)} ={" "}
                  {brl(rtkp.aluguel)}/mês · {taxaFmt(rtkp.taxa)}
                </div>
              )}
              {rp.cenariosFat.length > 1 && (
                <table className="mt-2 w-full tabular-nums text-[11px]">
                  <thead>
                    <tr style={{ color: C.apoio }}>
                      <th className="text-left font-normal">Faturamento</th>
                      <th className="text-right font-normal">Aluguel</th>
                      <th className="text-right font-normal">Taxa</th>
                      {rtkp && <th className="text-right font-normal">Turn Key</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rp.cenariosFat.map((c, i) => (
                      <tr
                        key={c.faturamento}
                        style={{ color: C.texto, fontWeight: c.referencia ? 700 : 400 }}
                      >
                        <td>{milFmt(c.faturamento)}</td>
                        <td className="text-right">{brl(c.aluguel)}</td>
                        <td className="text-right">{taxaFmt(c.taxa)}</td>
                        {rtkp && (
                          <td className="text-right" style={{ color: C.ambar }}>
                            {brl(rtkp.cenariosFat[i]?.aluguel)} ·{" "}
                            {taxaFmt(rtkp.cenariosFat[i]?.taxa ?? 0)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const taxaValidaCI = (t: number | null) => t !== null && t >= 0 && t <= 20;

/**
 * Um campo de aluguel proposto, ancorado num investimento e numa cor.
 * O número digitado é GRAVADO como aluguel do player (o dado); a taxa mostrada abaixo é
 * consequência — aluguel ÷ investimento — e muda quando a base muda, não o aluguel.
 */
function CampoAluguelInverso({
  rotulo,
  investimento,
  aluguelFixo,
  taxaAtual,
  cor,
  onAluguel,
  variavel = 0,
}: {
  rotulo: string;
  investimento: number;
  /** aluguel gravado (null = ainda sai da taxa) — com variável, é a PARTE FIXA */
  aluguelFixo: number | null;
  taxaAtual: number;
  cor: string;
  onAluguel: (v: number) => void;
  /** parte variável no faturamento de referência (R$/mês); entra na taxa, não no campo */
  variavel?: number;
}) {
  const [texto, setTexto] = useState<string | null>(null);

  const aluguelAtual =
    aluguelFixo ??
    (investimento > 0 ? Math.max(0, (investimento * seguro(taxaAtual)) / 100 - variavel) : 0);
  const digitado = texto === null ? null : Number(texto.replace(/\D/g, "") || "0");
  const aluguel = digitado ?? aluguelAtual;
  const mostrado =
    texto ?? (aluguelAtual > 0 ? Math.round(aluguelAtual).toLocaleString("pt-BR") : "");

  const t = investimento > 0 ? taxaEmbutida(aluguel + variavel, investimento) : null;
  const valida = taxaValidaCI(t);

  return (
    <div>
      <span className="block text-[11px]" style={{ color: C.apoio }}>
        {rotulo}
      </span>
      <div
        className="flex items-center gap-2 rounded-lg border px-3 py-2 mt-1"
        style={{ background: C.cartao, borderColor: C.linha }}
      >
        <span className="text-[12px]" style={{ color: C.apoio }}>
          R$
        </span>
        <input
          inputMode="numeric"
          value={mostrado}
          onChange={(ev) => {
            const digits = ev.target.value.replace(/\D/g, "");
            setTexto(digits ? Number(digits).toLocaleString("pt-BR") : "");
            if (digits === "") return;
            onAluguel(Number(digits));
          }}
          onBlur={() => setTexto(null)}
          onFocus={(ev) => ev.currentTarget.select()}
          placeholder="0"
          className="w-full bg-transparent outline-none text-[15px] font-semibold tabular-nums"
          style={{ color: C.texto }}
        />
      </div>

      {valida ? (
        <div className="mt-1 text-[12px] font-semibold tabular-nums" style={{ color: cor }}>
          {t!.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.
          ·{" "}
          {((Math.pow(1 + t! / 100, 12) - 1) * 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}
          % a.a.
          {investimento > 0 ? ` — sobre ${brl(investimento)}` : ""}
        </div>
      ) : (
        <>
          <div className="mt-1 text-[12px] font-semibold" style={{ color: cor }}>
            —
          </div>
          {texto !== null && (
            <div className="mt-1 text-[11px]" style={{ color: C.ambar }}>
              Valor fora da faixa — confira o aluguel digitado
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Conta inversa: o aluguel digitado É o dado gravado (desde 16/09); a taxa é consequência.
 * A caixinha mostra a taxa embutida e grava o aluguel daquele padrão de entrega.
 */
function ContaInversa({
  taxa,
  taxaTk,
  invPrimario,
  invShell,
  invTk,
  aluguel,
  aluguelTk,
  onTaxa,
  onAluguel,
  onAluguelTk,
  variavel = 0,
}: {
  /** parte variável no faturamento de referência; com ela, os campos são a parte fixa */
  variavel?: number;
  /** taxa efetiva do cenário principal (aluguel ÷ investimento) */
  taxa: number;
  /** taxa efetiva no Turn Key */
  taxaTk: number;
  invPrimario: number;
  invShell: number | null;
  invTk: number | null;
  /** aluguéis gravados (null = ainda saem da taxa) */
  aluguel: number | null;
  aluguelTk: number | null;
  /** slider: a rota converte em aluguel e grava */
  onTaxa: (v: number) => void;
  onAluguel: (v: number) => void;
  onAluguelTk: (v: number) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const dois = invShell !== null && invTk !== null;
  const aa = Math.pow(1 + seguro(taxa) / 100, 12) - 1;

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2 text-[12px] mb-1">
        <span className="flex items-center gap-2" style={{ color: C.apoio }}>
          Taxa mensal
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
            style={
              aberto
                ? { borderColor: C.ambar, color: C.ambar }
                : { borderColor: C.linha, color: C.apoio }
            }
          >
            <ArrowLeftRight className="size-3" /> conta inversa
          </button>
        </span>
        <span className="font-semibold tabular-nums" style={{ color: C.texto }}>
          {seguro(taxa).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          % a.m. ·{" "}
          {(seguro(aa) * 100).toLocaleString("pt-BR", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}
          % a.a.
        </span>
      </div>

      <Slider
        min={0.3}
        max={1.5}
        step={0.01}
        value={Math.min(1.5, Math.max(0.3, seguro(taxa)))}
        onChange={onTaxa}
      />

      {aberto && (
        <div
          className="mt-2 rounded-lg border border-dashed p-3 space-y-3"
          style={{ borderColor: C.linha, background: "color-mix(in srgb, var(--foreground) 3%, transparent)" }}
        >
          <span className="block text-[11px]" style={{ color: C.apoio }}>
            {variavel > 0
              ? "digite a parte fixa da mesa — ela fica; a taxa (fixo + % no faturamento de referência) é a consequência"
              : "digite o valor da mesa — ele fica; a taxa é a consequência"}
          </span>

          {dois ? (
            <>
              <CampoAluguelInverso
                rotulo={`${variavel > 0 ? "Parte fixa" : "Aluguel proposto"} — Shell (R$/mês)`}
                variavel={variavel}
                investimento={invShell!}
                aluguelFixo={aluguel}
                taxaAtual={taxa}
                cor={C.vermelho}
                onAluguel={onAluguel}
              />
              <CampoAluguelInverso
                rotulo={`${variavel > 0 ? "Parte fixa" : "Aluguel proposto"} — Turn Key (R$/mês)`}
                variavel={variavel}
                investimento={invTk!}
                aluguelFixo={aluguelTk}
                taxaAtual={taxaTk}
                cor={C.ambar}
                onAluguel={onAluguelTk}
              />
            </>
          ) : (
            (() => {
              const soTk = invTk !== null && invShell === null;
              return (
                <CampoAluguelInverso
                  rotulo={variavel > 0 ? "Parte fixa do aluguel (R$/mês)" : "Aluguel proposto (R$/mês)"}
                  variavel={variavel}
                  investimento={invPrimario}
                  aluguelFixo={soTk ? aluguelTk : aluguel}
                  taxaAtual={soTk ? taxaTk : taxa}
                  cor={soTk ? C.ambar : C.vermelho}
                  onAluguel={soTk ? onAluguelTk : onAluguel}
                />
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}



function Slider({
  min,
  max,
  step,
  value,
  onChange,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[var(--primary)]"
    />
  );
}

function Tile({
  label,
  valor,
  legenda,
  destaque,
  turnKey,
}: {
  label: string;
  valor: string;
  legenda?: string;
  destaque?: boolean;
  /** valor do cenário Turn Key — quando presente, o grande vira "Shell" */
  turnKey?: string;
}) {
  return (
    <div className="rounded-lg border p-3" style={{ background: C.cartao, borderColor: C.linha }}>
      <div className="text-[10px] uppercase tracking-[0.18em] font-semibold" style={{ color: C.apoio }}>
        {label}
      </div>
      {turnKey && (
        <div className="mt-1 text-[10px] font-semibold" style={{ color: C.apoio }}>
          Shell
        </div>
      )}
      <div
        className={turnKey ? "font-display font-extrabold text-lg sm:text-xl tabular-nums" : "mt-1 font-display font-extrabold text-lg sm:text-xl tabular-nums"}
        style={{ color: destaque ? C.vermelho : C.texto }}
      >
        {valor}
      </div>
      {turnKey && (
        <div className="mt-0.5 text-[12px] font-semibold tabular-nums" style={{ color: C.ambar }}>
          Turn Key: {turnKey}
        </div>
      )}
      {legenda && (
        <div className="text-[11px] mt-0.5" style={{ color: C.apoio }}>
          {legenda}
        </div>
      )}
    </div>
  );
}


/**
 * Barra do projeto inteiro, presa no rodapé enquanto a seção Players está na tela: quem
 * digita o aluguel de um player vê na hora o yield do conjunto, sem descer até o Resultado.
 */
function BarraProjeto({ r, rTk, tk }: { r: BtsResultado; rTk: BtsResultado | null; tk: boolean }) {
  const linha = (res: BtsResultado, rotulo: string | null, cor: string) => (
    <div className="min-w-0 tabular-nums" title={`Cap rate (12 × a.m., simples): ${pct(res.capSimples, 1)}`}>
      <div className="text-[13px] font-semibold" style={{ color: cor }}>
        {rotulo ? `${rotulo} ` : ""}
        {brl(res.aluTotal)}/mês
      </div>
      <div className="text-[11px]" style={{ color: C.apoio }}>
        <span className="font-semibold" style={{ color: C.texto }}>
          {pct(res.yieldMensal, 2)} a.m. · {pct(res.capComposto, 1)} a.a.
        </span>{" "}
        sobre {brl(res.invTotal)}
      </div>
    </div>
  );
  return (
    <div
      className="sticky bottom-0 z-10 -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 mt-4 rounded-b-xl border-t px-4 sm:px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur flex flex-wrap items-center gap-x-6 gap-y-2"
      style={{ background: "color-mix(in srgb, var(--popover) 94%, transparent)", borderColor: C.linha }}
    >
      <span
        className="text-[10px] uppercase tracking-[0.24em] font-semibold"
        style={{ color: C.apoio }}
      >
        Projeto
      </span>
      {rTk ? (
        <>
          {linha(r, "Shell", C.vermelho)}
          {linha(rTk, "Turn Key", C.ambar)}
        </>
      ) : (
        linha(r, null, tk ? C.ambar : C.vermelho)
      )}
    </div>
  );
}

function NomeEditavel({
  nome,
  onSalvar,
  className,
  editandoExterno,
  onEditandoChange,
}: {
  nome: string;
  onSalvar: (v: string) => void;
  className?: string;
  editandoExterno?: boolean;
  onEditandoChange?: (v: boolean) => void;
}) {
  const [editandoLocal, setEditandoLocal] = useState(false);
  const editando = editandoExterno ?? editandoLocal;
  const setEditando = (v: boolean) => {
    setEditandoLocal(v);
    onEditandoChange?.(v);
  };
  const [v, setV] = useState(nome);
  useEffect(() => setV(nome), [nome]);
  if (!editando) {
    return <span className={`block truncate text-left ${className ?? ""}`}>{nome}</span>;
  }
  const confirmar = () => {
    const t = v.trim();
    setEditando(false);
    if (t && t !== nome) onSalvar(t);
    else setV(nome);
  };
  return (
    <span className="inline-flex items-center gap-1.5" onClick={(ev) => ev.stopPropagation()}>
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        onClick={(ev) => ev.stopPropagation()}
        onBlur={confirmar}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") confirmar();
          if (e.key === "Escape") {
            setV(nome);
            setEditando(false);
          }
        }}
        className="rounded-md border bg-transparent px-2 py-1 text-[13px] font-semibold outline-none"
        style={{ borderColor: C.linha, color: C.texto }}
      />
      <Check className="size-3.5" style={{ color: C.verde }} />
    </span>
  );
}

/** Cartão/linha clicável com hover padrão da casa e menu ⋯ que não dispara o clique. */
function CartaoClicavel({
  onAbrir,
  menu,
  children,
}: {
  onAbrir: () => void;
  menu: React.ReactNode;
  children: React.ReactNode;
  fundo?: string;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          onAbrir();
        }
      }}
      className="rounded-xl border border-border bg-card/60 hover:bg-card hover:border-input transition-colors p-3.5 cursor-pointer outline-none"
    >

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <div className="shrink-0" onClick={(ev) => ev.stopPropagation()}>
          {menu}
        </div>
      </div>
    </div>
  );
}

function BotaoMais({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title="Mais ações"
          aria-label="Mais ações"
          className="inline-flex size-[34px] items-center justify-center rounded-lg border"
          style={{ borderColor: C.linha, color: C.apoio }}
        >
          <MoreVertical className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="m4-marca m4-tema" align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}


/* ---------- tela ---------- */

type Editando = { projetoId: string; opcaoId: string } | null;

function BtsPage() {
  const qc = useQueryClient();
  const [aba, setAba] = useState<"avulso" | "projetos">("avulso");
  const [e, setE] = useState<BtsEntrada>(ENTRADA_INICIAL);
  const [editando, setEditando] = useState<Editando>(null);
  const [projetoAberto, setProjetoAberto] = useState<string | null>(null);
  const [salvarNome, setSalvarNome] = useState<string | null>(null);

  const projetosQ = useQuery({ queryKey: ["bts_projetos"], queryFn: fetchProjetos });
  const projetos = projetosQ.data ?? [];

  const erroProjetos = projetosQ.isError;
  useEffect(() => {
    if (erroProjetos) toast.error("Não foi possível carregar os projetos.");
  }, [erroProjetos]);


  const abertoQ = useQuery({
    queryKey: ["bts_projetos", projetoAberto],
    queryFn: () => fetchProjeto(projetoAberto as string),
    enabled: !!projetoAberto,
  });

  const invalidate = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["bts_projetos"] });
  }, [qc]);

  const r = useMemo(() => calcularPrimario(e), [e]);
  const rTk = useMemo(() => calcularSecundario(e), [e]);
  const [personalizarAberto, setPersonalizarAberto] = useState(false);
  const doc = documentoDe(e);
  const temFotos = (e.fotos?.length ?? 0) > 0;
  // «Fotos» só conta quando há foto anexada; os demais blocos contam sempre.
  const blocosAtivos = BLOCOS_DOCUMENTO.filter((b) => b.chave !== "fotos" || temFotos);
  const blocosLigados = blocosAtivos.filter((b) => doc[b.chave]).length;
  const setBloco = (chave: keyof BtsDocumento, ligado: boolean) =>
    set({ documento: { ...doc, [chave]: ligado } });
  const cen = useMemo(() => cenariosAtivos(e), [e]);


  const set = (patch: Partial<BtsEntrada>) => setE((v) => ({ ...v, ...patch }));
  // terrenos: o 1º mora nos campos de sempre; os outros em `terrenosExtras`
  const tr = resumoTerrenos(e);
  const extras = e.terrenosExtras ?? [];
  const setTerreno = (i: number, patch: Partial<BtsTerreno>) => {
    if (i > 0) {
      set({ terrenosExtras: extras.map((t, j) => (j === i - 1 ? { ...t, ...patch } : t)) });
      return;
    }
    set({
      ...(patch.endereco !== undefined ? { endereco: patch.endereco } : {}),
      ...(patch.origem !== undefined ? { origemTerreno: patch.origem } : {}),
      ...(patch.area !== undefined ? { areaTerreno: patch.area } : {}),
      ...(patch.valor !== undefined ? { valorTerreno: patch.valor } : {}),
    });
  };
  const addTerreno = () =>
    set({
      terrenosExtras: [
        ...extras,
        { id: `t${Date.now()}`, endereco: "", origem: "comprar", area: 0, valor: 0 },
      ],
    });
  const remTerreno = (i: number) => set({ terrenosExtras: extras.filter((_, j) => j !== i - 1) });
  // índice do terreno à espera da confirmação de remoção (pop-up)
  const [removerTerreno, setRemoverTerreno] = useState<number | null>(null);
  const setPlayer = (id: string, patch: Partial<BtsPlayer>) =>
    setE((v) => ({ ...v, players: v.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const addPlayer = () =>
    setE((v) =>
      v.players.length >= 3
        ? v
        : {
            ...v,
            players: [
              ...v.players,
              {
                id: `p${Date.now()}`,
                nome: `Player ${v.players.length + 1}`,
                construcao: 0,
                terrenoOcupado: 0,
                estac: 0,
                taxa: 1,
              },

            ],
          },
    );
  const removePlayer = (id: string) =>
    setE((v) => (v.players.length <= 1 ? v : { ...v, players: v.players.filter((p) => p.id !== id) }));

  /* --- autosave da opção em edição (800 ms, com flush ao sair) --- */
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulaPrimeira = useRef(false);
  const pendente = useRef<{ alvo: { projetoId: string; opcaoId: string }; payload: BtsEntrada } | null>(
    null,
  );

  const gravarPendente = useCallback(async () => {
    const pend = pendente.current;
    pendente.current = null;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!pend) return;
    try {
      const atual = await fetchProjeto(pend.alvo.projetoId);
      if (!atual) {
        toast.error("Projeto não encontrado — pode ter sido apagado. A alteração não foi salva.");
        return;
      }
      const d: BtsProjetoData = {
        ...atual.data,
        opcoes: atual.data.opcoes.map((o) =>
          o.id === pend.alvo.opcaoId ? { ...o, data: pend.payload } : o,
        ),
      };
      await gravarData(pend.alvo.projetoId, d);
      invalidate();
    } catch (err) {
      toast.error(
        err instanceof Error ? `Não deu para salvar: ${err.message}` : "Não deu para salvar a opção.",
      );
    }
  }, [invalidate]);

  useEffect(() => {
    if (!editando) return;
    if (pulaPrimeira.current) {
      pulaPrimeira.current = false;
      return;
    }
    pendente.current = { alvo: editando, payload: clonarEntrada(e) };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void gravarPendente();
    }, 800);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [e, editando, gravarPendente]);

  // Ao trocar/limpar a opção em edição (ou desmontar), grava o que ficou pendente.
  useEffect(() => {
    return () => {
      void gravarPendente();
    };
  }, [editando, gravarPendente]);


  /* --- ações de projeto --- */

  const criarProjeto = useMutation({
    mutationFn: async (nome: string) => {
      const { data, error } = await supabase
        .from("proj_projetos")
        .insert({ nome, ferramenta: "bts", data: novoProjetoData(e) as unknown as never })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      setSalvarNome(null);
      invalidate();
      setProjetoAberto(id);
      setAba("projetos");
      toast.success("Projeto criado");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const renomearProjeto = useMutation({
    mutationFn: async ({ id, nome }: { id: string; nome: string }) => {
      const { error } = await supabase.from("proj_projetos").update({ nome }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (err: Error) => toast.error(err.message),
  });

  const [apagar, setApagar] = useState<BtsProjeto | null>(null);
  const apagarProjeto = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("proj_projetos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, id) => {
      setApagar(null);
      if (projetoAberto === id) setProjetoAberto(null);
      if (editando?.projetoId === id) setEditando(null);
      invalidate();
      toast.success("Projeto apagado");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Read-modify-write: relê o projeto no banco antes de gravar, pra não
  // sobrescrever o que o autosave acabou de salvar.
  const salvarData = useMutation({
    mutationFn: async ({
      id,
      aplicar,
    }: {
      id: string;
      aplicar: (d: BtsProjetoData) => BtsProjetoData;
    }) => {
      const atual = await fetchProjeto(id);
      if (!atual) throw new Error("Projeto não encontrado — pode ter sido apagado.");
      await gravarData(id, aplicar(atual.data));
    },
    onSuccess: invalidate,
    onError: (err: Error) => toast.error(err.message),
  });


  const [apagarOpcao, setApagarOpcao] = useState<BtsOpcao | null>(null);

  const projetoEmEdicao = editando ? projetos.find((p) => p.id === editando.projetoId) : undefined;
  const opcaoEmEdicao = projetoEmEdicao?.data.opcoes.find((o) => o.id === editando?.opcaoId);

  /* --- exportação --- */
  const [texto, setTexto] = useState<{ titulo: string; corpo: string } | null>(null);
  const [previaPng, setPreviaPng] = useState(false);
  const hoje = dataPtBr();
  const nomeAvulso = (e.nome ?? "").trim();
  const tituloDoc = editando
    ? (projetoEmEdicao?.nome ?? "Proposta BTS")
    : nomeAvulso || "Proposta BTS";
  const subDoc = editando
    ? `Proposta BTS · ${opcaoEmEdicao?.nome ?? "Opção"} · ${hoje}`
    : nomeAvulso
      ? `Proposta BTS · ${hoje}`
      : hoje;
  const contextoTexto = editando
    ? `${projetoEmEdicao?.nome ?? "Projeto"} · ${opcaoEmEdicao?.nome ?? "Opção"}`
    : "Proposta BTS";


  const imprimir = () => {
    toast.info("Na folha de imprimir, escolha \u201cSalvar em PDF\u201d.");
    // o «Salvar em PDF» usa o título da página como nome do arquivo: troca pelo da proposta
    // durante a impressão e devolve o título da página depois
    const tituloPagina = document.title;
    const nomePdf = nomeArquivoProposta({
      projeto: editando ? projetoEmEdicao?.nome : null,
      opcao: editando ? opcaoEmEdicao?.nome : null,
      nome: nomeAvulso,
      endereco: e.endereco,
    });
    void (async () => {
      // as fotos chegam por URL assinada — imprimir antes deixa a página em branco
      await esperarFotosBtsPrint();
      const restaurar = () => {
        document.title = tituloPagina;
        window.removeEventListener("afterprint", restaurar);
      };
      window.addEventListener("afterprint", restaurar);
      document.title = nomePdf;
      setTimeout(() => window.print(), 150);
    })();
  };

  const baixarImagem = () => setPreviaPng(true);


  const abrirOpcao = (projeto: BtsProjeto, opcao: BtsOpcao) => {
    pulaPrimeira.current = true;
    setE(clonarEntrada(normalizeEntrada(opcao.data)));
    setEditando({ projetoId: projeto.id, opcaoId: opcao.id });
    setAba("avulso");
  };

  const composicao = [
    { nome: "Terreno", valor: r.terrenoTotal, cor: C.vermelho },
    { nome: "Obra loja", valor: r.obraLojaTotal, cor: C.ambar },
    { nome: "Obra estac.", valor: r.obraEstacTotal, cor: "var(--chart-3)" },
  ].filter((x) => x.valor > 0);
  const somaComp = composicao.reduce((s, x) => s + x.valor, 0);

  return (
    <div className="min-h-screen m4-marca m4-tema" style={{ background: C.bg, color: C.texto }}>
      <ToolHeader toolName="Simulador de BTS" backTo="/ferramentas" backLabel="Ferramentas">
        {/* abas segmentadas */}
        <div>
          <div
            className="inline-flex rounded-lg border p-1 gap-1"
            style={{ background: C.cartao, borderColor: C.linha }}
          >
            {([
              ["avulso", "Cálculo avulso"],
              ["projetos", projetos.length ? `Projetos (${projetos.length})` : "Projetos"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setAba(k)}
                className="rounded-md px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap"
                style={
                  aba === k
                    ? { background: C.vermelho, color: "var(--primary-foreground)" }
                    : { color: C.apoio, background: "transparent" }
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </ToolHeader>

      <main className="mx-auto max-w-[1000px] px-5 sm:px-8 py-6 space-y-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        {aba === "projetos" ? (
          <ProjetosArea
            projetos={projetos}
            carregando={projetosQ.isLoading}
            erro={projetosQ.isError}
            aberto={projetoAberto ? (abertoQ.data ?? projetos.find((p) => p.id === projetoAberto) ?? null) : null}
            abrirProjeto={setProjetoAberto}
            voltar={() => setProjetoAberto(null)}
            renomearProjeto={(id, nome) => renomearProjeto.mutate({ id, nome })}
            pedirApagar={setApagar}
            salvarData={(id, aplicar) => salvarData.mutate({ id, aplicar })}
            abrirOpcao={abrirOpcao}
            pedirApagarOpcao={setApagarOpcao}
          />
        ) : (
          <>
            {editando && (
              <div
                className="rounded-xl border px-4 py-3"
                style={{ borderColor: C.vermelho, background: "color-mix(in srgb, var(--primary) 10%, transparent)" }}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="font-display font-bold text-[13px] truncate">
                    {(projetoEmEdicao?.nome ?? "Projeto") + " · " + (opcaoEmEdicao?.nome ?? "Opção")}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void gravarPendente();
                      setEditando(null);
                      setProjetoAberto(editando.projetoId);
                      setAba("projetos");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold"
                    style={{ borderColor: C.vermelho, color: C.texto }}
                  >
                    <ArrowLeft className="size-4" /> Voltar ao projeto
                  </button>
                </div>
                <p className="text-[11px] mt-1.5" style={{ color: C.apoio }}>
                  Alterações salvas automaticamente nesta opção. Pra experimentar sem mexer nela, volte e
                  toque em Duplicar.
                </p>
              </div>
            )}

            {/* TERRENO */}
            <Secao titulo="Terreno">
              {!editando && (
                <label className="block mb-3">
                  <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                    Nome do projeto (opcional)
                  </span>
                  <div
                    className="flex items-center gap-2 rounded-lg border px-3 py-2"
                    style={{ background: C.cartao, borderColor: C.linha }}
                  >
                    <input
                      value={e.nome ?? ""}
                      onChange={(ev) => set({ nome: ev.target.value })}
                      placeholder="Ex.: BTS Anhanguera"
                      className="w-full bg-transparent outline-none text-[15px] font-semibold"
                      style={{ color: C.texto }}
                    />
                  </div>
                </label>
              )}
              {tr.lista.map((t, i) => (
                <div
                  key={t.id}
                  className={tr.varios ? "rounded-lg border p-3 mb-3" : ""}
                  style={tr.varios ? { borderColor: C.linha } : undefined}
                >
                  {tr.varios && (
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                        style={{ color: C.apoio }}
                      >
                        Terreno {i + 1}
                      </span>
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => setRemoverTerreno(i)}
                          aria-label={`Remover terreno ${i + 1}`}
                          title="Remover terreno"
                          className="size-7 -mr-1 flex items-center justify-center rounded-md hover:bg-muted"
                          style={{ color: C.apoio }}
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </div>
                  )}
                  <label className="block mb-3">
                    <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                      Endereço (opcional)
                    </span>
                    <div
                      className="flex items-center gap-2 rounded-lg border px-3 py-2"
                      style={{ background: C.cartao, borderColor: C.linha }}
                    >
                      <input
                        value={t.endereco}
                        onChange={(ev) => setTerreno(i, { endereco: ev.target.value })}
                        placeholder={
                          i === 0 ? "Rua, número — bairro, cidade" : "Rua, número — se for outro endereço"
                        }
                        className="w-full bg-transparent outline-none text-[15px] font-semibold"
                        style={{ color: C.texto }}
                      />
                    </div>
                  </label>

                  <div className="mb-3">
                    <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                      Origem do terreno
                    </span>
                    <div
                      className="inline-flex rounded-lg border p-1 gap-1"
                      style={{ background: C.cartao, borderColor: C.linha }}
                    >
                      {([
                        ["comprar", "A comprar"],
                        ["proprio", "Do investidor"],
                      ] as const).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setTerreno(i, { origem: k })}
                          className="rounded-md px-3 py-1.5 text-[12px] font-semibold"
                          style={
                            t.origem === k
                              ? { background: C.vermelho, color: "var(--primary-foreground)" }
                              : { color: C.apoio, background: "transparent" }
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Campo
                      label="Área do terreno"
                      sufixo="m²"
                      valor={t.area}
                      onChange={(v) => setTerreno(i, { area: v })}
                    />
                    <div>
                      <Campo
                        label={
                          t.origem === "proprio" ? "Valor de referência do terreno" : "Valor do terreno"
                        }
                        prefixo="R$"
                        valor={t.valor}
                        onChange={(v) => setTerreno(i, { valor: v })}
                      />
                      {t.origem === "proprio" && (
                        <p className="text-[11px] mt-1" style={{ color: C.apoio }}>
                          Usado só na conta da remuneração — NÃO sai na proposta.
                        </p>
                      )}
                    </div>
                  </div>
                  {/* com vários terrenos, cada um diz o próprio preço; o total fica embaixo do card */}
                  {tr.varios && (
                    <div
                      className="mt-3 inline-flex rounded-full px-3 py-1.5 text-[12px] font-semibold"
                      style={{ background: C.cartao, color: C.texto, border: `1px solid ${C.linha}` }}
                    >
                      {t.origem === "proprio" ? "Referência" : "Preço"}: {num(t.area)} m² ·{" "}
                      {brl(t.valor)} ·{" "}
                      {t.area > 0 && t.valor > 0 ? `${brl(t.valor / t.area)}/m²` : "—/m²"}
                    </div>
                  )}
                </div>
              ))}

              {/* discreto: quando a operação envolve mais de um lote (p.ex. um do investidor e outro a comprar) */}
              <button
                type="button"
                onClick={addTerreno}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors hover:bg-muted ${tr.varios ? "" : "mt-3"}`}
                style={{ color: C.apoio, borderColor: C.linha, background: C.cartao }}
              >
                <Plus className="size-3.5" />
                Adicionar terreno
              </button>

              <div className="mt-3 flex flex-wrap gap-2">
                <div
                  className="inline-flex rounded-full px-3 py-1.5 text-[12px] font-semibold"
                  style={{ background: C.cartao, color: C.texto, border: `1px solid ${C.linha}` }}
                >
                  {tr.varios
                    ? `Total: ${num(tr.areaTotal)} m² · ${brl(tr.valorTotal)} · ${
                        r.precoTerrenoM2 === null ? "—" : `${brl(r.precoTerrenoM2)}/m²`
                      } médio`
                    : `Preço do terreno: ${
                        r.precoTerrenoM2 === null ? "—" : `${brl(r.precoTerrenoM2)}/m²`
                      }`}
                </div>
                {tr.misto && (
                  <div
                    className="inline-flex rounded-full px-3 py-1.5 text-[12px] font-semibold"
                    style={{ background: C.cartao, color: C.texto, border: `1px solid ${C.linha}` }}
                    title="O dinheiro que sai: terreno a comprar + obra. A remuneração continua sobre o capital total."
                  >
                    Desembolso: {brl(r.desembolso)}
                  </div>
                )}
                {e.players.length > 1 && (
                  <div
                    className="inline-flex rounded-full px-3 py-1.5 text-[12px] font-semibold"
                    style={{ background: C.cartao, color: C.texto, border: `1px solid ${C.linha}` }}
                  >
                    {r.ocupacaoAssumida && r.ocupacaoTotal === 0
                      ? "Ocupação: não informada — terreno rateado pela construção"
                      : `Ocupação: ${num(r.ocupacaoTotal)} de ${num(tr.areaTotal)} m²${
                          r.ocupacaoPct === null ? "" : ` (${pct(r.ocupacaoPct, 1)})`
                        }${r.ocupacaoAssumida ? " · sem o chão de quem não informou" : ""}`}
                  </div>
                )}
              </div>

            </Secao>

            {/* CONSTRUÇÃO */}
            <Secao titulo="Construção">
              <div className="mb-3">
                <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                  Padrão de entrega
                </span>
                <div
                  className="inline-flex rounded-lg border p-1 gap-1"
                  style={{ background: C.cartao, borderColor: C.linha }}
                >
                  {([
                    ["shell", "Shell"],
                    ["turnkey", "Turn Key"],
                    ["ambas", "Os dois"],
                  ] as const).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => set({ entrega: k })}
                      className="rounded-md px-3 py-1.5 text-[12px] font-semibold"
                      style={
                        e.entrega === k
                          ? { background: C.vermelho, color: "var(--primary-foreground)" }
                          : { color: C.apoio, background: "transparent" }
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] mt-1.5" style={{ color: C.apoio }}>
                  Padrões do projeto — cada player pode personalizar no próprio cartão.
                </p>

              </div>

              {cen.shell && (
                <div className="mb-3">
                  <Campo
                    label="Custo da obra — Shell (R$/m²)"
                    prefixo="R$"
                    valor={e.custoObraShell}
                    onChange={(v) => set({ custoObraShell: v })}
                  />
                  <p className="text-[11px] mt-1" style={{ color: C.apoio }}>
                    Entregue no cinza — acabamento por conta do locatário.
                  </p>
                </div>
              )}

              {cen.turnkey && (
                <div>
                  <Campo
                    label="Custo da obra — Turn Key (R$/m²)"
                    prefixo="R$"
                    valor={e.custoObraTurnKey}
                    onChange={(v) => set({ custoObraTurnKey: v })}
                  />
                  <p className="text-[11px] mt-1" style={{ color: C.apoio }}>
                    Pronto para uso, acabamentos conforme o projeto arquitetônico.
                  </p>
                  {e.custoObraTurnKey <= 0 && (
                    <div
                      className="mt-2 rounded-lg border px-3 py-2 text-[12px]"
                      style={{ borderColor: C.ambar, color: C.ambar, background: "color-mix(in srgb, var(--warning) 10%, transparent)" }}
                    >
                      Informe o custo do Turn Key.
                    </div>
                  )}
                </div>
              )}
              <div className="mt-4">
                <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                  Sistema construtivo
                </span>
                <div
                  className="inline-flex flex-wrap rounded-lg border p-1 gap-1"
                  style={{ background: C.cartao, borderColor: C.linha }}
                >
                  {([null, "metalica", "alvenaria", "steelframe"] as (BtsSistema | null)[]).map(
                    (k) => (
                      <button
                        key={k ?? "nenhum"}
                        type="button"
                        onClick={() => set({ sistemaConstrutivo: k ?? undefined })}
                        className="rounded-md px-3 py-1.5 text-[12px] font-semibold"
                        style={
                          (e.sistemaConstrutivo ?? null) === k
                            ? { background: C.vermelho, color: "var(--primary-foreground)" }
                            : { color: C.apoio, background: "transparent" }
                        }
                      >
                        {k === null ? "—" : SISTEMA_LABEL[k]}
                      </button>
                    ),
                  )}
                </div>
                <p className="text-[11px] mt-1.5" style={{ color: C.apoio }}>
                  Opcional — aparece nos documentos; cada player pode sobrescrever.
                </p>
              </div>

              <FotosProjeto fotos={e.fotos ?? []} onChange={(fotos) => set({ fotos })} />

              <label className="mt-4 flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={e.temEstac}
                  onChange={(ev) => set({ temEstac: ev.target.checked })}
                  className="size-4 accent-[var(--primary)]"
                />
                <span className="text-[13px] font-semibold">Tem estacionamento</span>
              </label>

              {e.temEstac && (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="block text-[11px] mb-1" style={{ color: C.apoio }}>
                        Tipo
                      </span>
                      <select
                        value={e.tipoEstac}
                        onChange={(ev) => set({ tipoEstac: ev.target.value as "subsolo" | "terreo" })}
                        className="w-full rounded-lg border px-3 py-2 text-[15px] font-semibold outline-none"
                        style={{ background: C.cartao, borderColor: C.linha, color: C.texto }}
                      >
                        <option value="subsolo">Subsolo</option>
                        <option value="terreo">Térreo</option>
                      </select>
                      <span className="block text-[11px] mt-1" style={{ color: C.apoio }}>
                        Térreo ocupa terreno; subsolo não.
                      </span>
                    </label>

                    <Campo
                      label="Área total do estacionamento"
                      sufixo="m²"
                      valor={e.areaEstacTotal}
                      onChange={(v) => set({ areaEstacTotal: v })}
                    />
                    <Campo
                      label="Custo da obra — estac. (R$/m²)"
                      prefixo="R$"
                      valor={e.custoObraEstac}
                      onChange={(v) => set({ custoObraEstac: v })}
                    />
                  </div>
                  <p className="text-[11px]" style={{ color: C.apoio }}>
                    O custo total da obra do estacionamento é rateado entre os players na proporção das
                    vagas (m²) de cada um. Sem vaga informada, a área é dividida em partes iguais.
                  </p>
                </div>
              )}
            </Secao>

            {/* PLAYERS */}
            <Secao titulo="Players">
              <div className="space-y-3">
                {e.players.map((p) => {
                  const entP = entregaEfetiva(e, p);
                  const primTk = primarioEhTk(e);
                  const rp = r.players.find((x) => x.id === p.id) ?? null;
                  const rtkp = rTk?.players.find((x) => x.id === p.id) ?? null;
                  const invPrimario = rp?.investimento ?? 0;
                  const invShell = entP === "turnkey" || primTk ? null : invPrimario;
                  const invTk =
                    entP === "shell" ? null : primTk ? invPrimario : (rtkp?.investimento ?? null);

                  return (
                    <div
                      key={p.id}
                      className="rounded-lg border p-3"
                      style={{ background: C.cartao, borderColor: C.linha }}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          value={p.nome}
                          onChange={(ev) => setPlayer(p.id, { nome: ev.target.value })}
                          className="flex-1 min-w-0 bg-transparent outline-none font-display font-bold text-[14px] border-b border-transparent focus:border-[#2C3138] py-1"
                          style={{ color: C.texto }}
                        />
                        {e.players.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePlayer(p.id)}
                            className="p-1.5 rounded-md"
                            style={{ color: C.apoio }}
                            aria-label={`Remover ${p.nome}`}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                      <div className={`grid gap-3 mt-3 ${e.players.length === 1 ? "" : "sm:grid-cols-2"}`}>
                        <Campo
                          label="Construção"
                          sufixo="m²"
                          valor={p.construcao}
                          onChange={(v) => setPlayer(p.id, { construcao: v })}
                        />
                        {e.players.length > 1 && (
                          <Campo
                            label="Ocupação do terreno"
                            sufixo="m²"
                            valor={p.terrenoOcupado}
                            onChange={(v) => setPlayer(p.id, { terrenoOcupado: v })}
                            dica={
                              rp?.ocupacaoAssumida
                                ? `vazio = rateio do terreno pela construção (${num(rp.terrenoLoja)} m²)`
                                : undefined
                            }
                          />
                        )}
                        {e.temEstac && (
                          <Campo
                            label="Estacionamento"
                            sufixo="m²"
                            valor={p.estac}
                            onChange={(v) => setPlayer(p.id, { estac: v })}
                            placeholder={
                              r.estacIgualPorPlayer === null ? undefined : num(r.estacIgualPorPlayer)
                            }
                            dica={
                              r.estacIgualPorPlayer === null
                                ? undefined
                                : `vazio = rateio igual (${num(r.estacIgualPorPlayer)} m²)`
                            }
                          />
                        )}
                      </div>

                      <ContaInversa
                        taxa={rp?.taxa ?? p.taxa}
                        taxaTk={rtkp?.taxa ?? rp?.taxa ?? p.taxaTurnKey ?? p.taxa}
                        invPrimario={invPrimario}
                        invShell={invShell}
                        invTk={invTk}
                        aluguel={p.aluguel ?? null}
                        aluguelTk={p.aluguelTurnKey ?? null}
                        variavel={rp?.variavel ?? 0}
                        onTaxa={(v) => {
                          // o slider escolhe a taxa; o que se grava é o aluguel que ela dá HOJE
                          // (com variável: a parte fixa que, somada ao %, dá essa taxa)
                          const soTk = entP === "turnkey";
                          const base = soTk ? (invTk ?? invPrimario) : invPrimario;
                          const alu =
                            base > 0
                              ? Math.max(0, Math.round((base * v) / 100 - (rp?.variavel ?? 0)))
                              : null;
                          setPlayer(
                            p.id,
                            soTk
                              ? { taxaTurnKey: v, aluguelTurnKey: alu }
                              : { taxa: v, aluguel: alu },
                          );
                        }}
                        onAluguel={(v) => setPlayer(p.id, { aluguel: v })}
                        onAluguelTk={(v) => setPlayer(p.id, { aluguelTurnKey: v })}
                      />

                      <ParteVariavel
                        p={p}
                        rp={rp}
                        rtkp={rtkp}
                        onChange={(patch) => setPlayer(p.id, patch)}
                      />



                      <Personalizar
                        e={e}
                        p={p}
                        invTk={invTk}
                        taxaTkEfetiva={rtkp?.taxa ?? null}
                        onChange={(patch) => setPlayer(p.id, patch)}
                      />
                    </div>

                  );
                })}
              </div>

              {e.players.length < 3 && (
                <button
                  type="button"
                  onClick={addPlayer}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
                  style={{ borderColor: C.linha, color: C.texto }}
                >
                  <Plus className="size-4" /> Adicionar player (até 3)
                </button>
              )}

              <p className="text-[11px] mt-3" style={{ color: C.apoio }}>
                Obra é paga pela área construída (soma dos pavimentos). O terreno é rateado pela ocupação
                de cada player — vagas térreas ocupam terreno, subsolo não. Cada player negocia a própria
                taxa.
              </p>

              {e.players.length > 1 && <BarraProjeto r={r} rTk={rTk} tk={primarioEhTk(e)} />}
            </Secao>

            {/* CONTRATO */}
            <Secao titulo="Contrato">
              <div className="flex items-center justify-between text-[12px] mb-1">
                <span style={{ color: C.apoio }}>Prazo do contrato</span>
                <span className="font-semibold tabular-nums">
                  {e.prazoMeses === 0
                    ? "sem prazo definido"
                    : `${e.prazoMeses} meses (${anosFmt(e.prazoMeses)})`}
                </span>
              </div>
              <Slider
                min={0}
                max={240}
                step={12}
                value={e.prazoMeses}
                onChange={(v) => set({ prazoMeses: v })}
              />
              <p className="text-[11px] mt-2" style={{ color: C.apoio }}>
                Prazo × aluguel = valor total do contrato.
              </p>
            </Secao>

            {/* RESULTADO */}
            <Secao titulo="Resultado">
              <div className="grid gap-3 sm:grid-cols-3">
                <Tile
                  label="Investimento total"
                  valor={brl(r.invTotal)}
                  turnKey={rTk ? brl(rTk.invTotal) : undefined}
                  legenda={`terreno ${brl(r.terrenoTotal)} + obra ${brl(r.obraLojaTotal + r.obraEstacTotal)}`}
                />
                <Tile
                  label="Aluguel / mês"
                  valor={brl(r.aluTotal)}
                  destaque
                  turnKey={rTk ? brl(rTk.aluTotal) : undefined}
                  legenda={
                    r.players.length === 1 && r.players[0]!.faturamentoRef !== null
                      ? `${rotuloFixoMaisPct(r.players[0]!.parteFixa, r.players[0]!.pctBruto)} · a ${milFmt(r.players[0]!.faturamentoRef!)}`
                      : r.precoM2Total === null
                        ? "—"
                        : `${brl(r.precoM2Total)}/m² · ${num(r.areaTotal)} m²`
                  }
                />
                <Tile
                  label="Valor do contrato"
                  valor={r.contrato === null ? "—" : brl(r.contrato)}
                  turnKey={rTk ? (rTk.contrato === null ? "—" : brl(rTk.contrato)) : undefined}
                  legenda={e.prazoMeses > 0 ? `${e.prazoMeses} meses` : "sem prazo definido"}
                />
              </div>

              {/* a.a. é sempre composto, (1 + a.m.)¹² − 1; o cap simples fica na dica e no PDF */}
              <div
                className="mt-3 text-[12px]"
                style={{ color: C.apoio }}
                title={`Cap rate (12 × a.m., simples): ${pct(r.capSimples, 1)}`}
              >
                {rTk ? "Shell — Yield mensal: " : "Yield mensal: "}{" "}
                <span className="font-semibold" style={{ color: C.texto }}>
                  {pct(r.yieldMensal, 2)}
                </span>{" "}
                · Retorno anual:{" "}
                <span className="font-semibold" style={{ color: C.texto }}>
                  {pct(r.capComposto, 1)}
                </span>
              </div>

              {rTk && (
                <div
                  className="mt-1 text-[12px]"
                  style={{ color: C.apoio }}
                  title={`Cap rate (12 × a.m., simples): ${pct(rTk.capSimples, 1)}`}
                >
                  Turn Key — Yield mensal:{" "}
                  <span className="font-semibold" style={{ color: C.ambar }}>
                    {pct(rTk.yieldMensal, 2)}
                  </span>{" "}
                  · Retorno anual:{" "}
                  <span className="font-semibold" style={{ color: C.ambar }}>
                    {pct(rTk.capComposto, 1)}
                  </span>
                </div>
              )}

              {/* composição */}
              {somaComp > 0 && (
                <div className="mt-4">
                  <div className="flex h-3 w-full overflow-hidden rounded-full" style={{ background: C.cartao }}>
                    {composicao.map((x) => (
                      <div key={x.nome} style={{ width: `${(x.valor / somaComp) * 100}%`, background: x.cor }} />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: C.apoio }}>
                    {composicao.map((x) => (
                      <span key={x.nome} className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: x.cor }} />
                        {x.nome}: <span style={{ color: C.texto }}>{brl(x.valor)}</span> (
                        {pct(x.valor / somaComp, 1)})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {r.excedeEstac && (
                <div
                  className="mt-4 rounded-lg border px-3 py-2 text-[12px]"
                  style={{ borderColor: C.ambar, color: C.ambar, background: "color-mix(in srgb, var(--warning) 10%, transparent)" }}
                >
                  As vagas dos players somam mais que a área total do estacionamento.
                </div>
              )}

              {r.ocupacaoAssumida && r.players.length > 1 && (
                <div
                  className="mt-4 rounded-lg border px-3 py-2 text-[12px]"
                  style={{ borderColor: C.linha, color: C.apoio, background: C.cartao }}
                >
                  Ocupação do terreno não informada (
                  {r.players
                    .filter((p) => p.ocupacaoAssumida)
                    .map((p) => p.nome)
                    .join(", ")}
                  ) — a construção entrou como peso do rateio:{" "}
                  {r.players.map((p) => `${p.nome} ${pct(p.pctTerreno, 1)}`).join(", ")}. Os totais
                  (investimento, aluguel, yield e cap) não dependem desse rateio — só a divisão por player.
                  Preencha a ocupação para mudar.
                </div>
              )}

              {r.estacIgualPorPlayer !== null && (
                <div
                  className="mt-4 rounded-lg border px-3 py-2 text-[12px]"
                  style={{ borderColor: C.linha, color: C.apoio, background: C.cartao }}
                >
                  {r.players.length === 1
                    ? `Sem vaga informada, o estacionamento inteiro fica com o único player: ${num(
                        e.areaEstacTotal,
                      )} m²${r.obraEstacTotal > 0 ? ` e ${brl(r.obraEstacTotal)} de obra` : ""}.`
                    : `Nenhum player tem vaga informada — os ${num(
                        e.areaEstacTotal,
                      )} m² do estacionamento foram divididos em partes iguais: ${num(
                        r.estacIgualPorPlayer,
                      )} m²${
                        r.obraEstacTotal > 0 ? ` e ${brl(r.obraEstacTotal / r.players.length)} de obra` : ""
                      } por player. Preencha as vagas para mudar o rateio.`}
                </div>
              )}

              {r.excedeTerreno && r.players.length > 1 && (
                <div
                  className="mt-4 rounded-lg border px-3 py-2 text-[12px]"
                  style={{ borderColor: C.ambar, color: C.ambar, background: "color-mix(in srgb, var(--warning) 10%, transparent)" }}
                >
                  Os players ocupam {num(r.ocupacaoTotal)} m², mais que os {num(tr.areaTotal)} m² do
                  terreno.
                </div>
              )}


              {/* por player — a entrega aparece pela mesma régua dos documentos (mostraEntrega) */}
              <div className="mt-4 space-y-3">
                {r.players.map((p, i) => (
                  <div
                    key={p.id}
                    className="rounded-lg border p-3"
                    style={{ background: C.cartao, borderColor: C.linha }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display font-bold text-[14px] truncate">{p.nome}</span>
                      <span className="flex items-baseline gap-2 shrink-0">
                        {p.entrega === "turnkey" && !primarioEhTk(e) && (
                          <span
                            className="text-[10px] uppercase tracking-[0.18em] font-semibold"
                            style={{ color: C.ambar }}
                          >
                            Turn Key
                          </span>
                        )}
                        <span
                          className="font-display font-extrabold text-[17px] tabular-nums"
                          style={{ color: C.vermelho }}
                        >
                          {brl(p.aluguel)}/mês
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 space-y-1 text-[11px]" style={{ color: C.apoio }}>
                      <div>
                        Construção <span style={{ color: C.texto }}>{num(p.construcao)} m²</span>
                        {r.players.length > 1 && p.ocupacaoAssumida && (
                          <>
                            {" "}
                            · <span style={{ color: C.texto }}>{pct(p.pctTerreno, 1)}</span> do terreno,
                            pela construção
                          </>
                        )}
                        {r.players.length > 1 && !p.ocupacaoAssumida && (
                          <>
                            {" "}
                            · ocupa{" "}
                            <span style={{ color: C.texto }}>{num(p.ocupacaoTerreno)} m²</span> do
                            terreno ({pct(p.pctTerreno, 1)} do rateio)
                          </>
                        )}
                        {mostraEntrega(e) && (
                          <>
                            {" "}
                            · entrega <span style={{ color: C.texto }}>{rotuloEntrega(p.entrega)}</span>
                          </>
                        )}
                      </div>
                      <div>
                        Investimento <span style={{ color: C.texto }}>{brl(p.investimento)}</span> — terreno{" "}
                        {brl(p.custoTerreno)} + obra {brl(p.obraLoja + p.obraEstac)}
                      </div>

                      <div>
                        Taxa{" "}
                        {seguro(p.taxa).toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                        % a.m. = retorno de{" "}
                        <span style={{ color: C.verde }}>{pct(p.retornoAno, 1)}</span> ao ano pro
                        investidor
                      </div>
                      {p.faturamentoRef !== null && (
                        <div>
                          Aluguel{" "}
                          <span style={{ color: C.texto }}>
                            {rotuloFixoMaisPct(p.parteFixa, p.pctBruto)}
                          </span>{" "}
                          — {brl(p.variavel)} de variável a {milFmt(p.faturamentoRef)}/mês
                          {p.cenariosFat.length > 1 &&
                            ` (${p.cenariosFat
                              .map((c) => `${milFmt(c.faturamento)} → ${brl(c.aluguel)}`)
                              .join(" · ")})`}
                        </div>
                      )}
                      <div>Aluguel {p.precoM2 === null ? "—" : `${brl(p.precoM2)}/m²`}</div>
                      {rTk?.players[i] && p.entrega === "ambas" && (
                        <div style={{ color: C.ambar }}>
                          Turn Key: {brl(rTk.players[i].aluguel)}/mês
                          {rTk.players[i].precoM2 === null
                            ? ""
                            : ` (${brl(rTk.players[i].precoM2 as number)}/m²)`}
                          {Math.abs(rTk.players[i].taxa - p.taxa) > 1e-9
                            ? ` · taxa ${seguro(rTk.players[i].taxa).toLocaleString("pt-BR", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}% a.m.`
                            : ""}
                        </div>
                      )}
                      {p.contrato !== null && <div>Contrato {brl(p.contrato)}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </Secao>

            {/* EXPORTAR */}
            <Secao titulo="Exportar">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={imprimir}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold"
                  style={{ background: C.vermelho, color: "var(--primary-foreground)" }}
                >
                  <Printer className="size-4" /> PDF — proposta ao investidor
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTexto({
                      titulo: "WhatsApp",
                      corpo: textoBts(
                        e,
                        r,
                        { contexto: contextoTexto, data: hoje, titulo: tituloDoc, subtitulo: subDoc },
                        true,
                        rTk,
                      ),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
                  style={{ borderColor: C.linha, color: C.texto }}
                >
                  <MessageCircle className="size-4" /> WhatsApp
                </button>
                <button
                  type="button"
                  onClick={baixarImagem}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
                  style={{ borderColor: C.linha, color: C.texto }}
                >
                  <ImageIcon className="size-4" /> Imagem PNG
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTexto({
                      titulo: "Notas / texto",
                      corpo: textoBts(
                        e,
                        r,
                        { contexto: contextoTexto, data: hoje, titulo: tituloDoc, subtitulo: subDoc },
                        false,
                        rTk,
                      ),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
                  style={{ borderColor: C.linha, color: C.texto }}
                >
                  <FileText className="size-4" /> Notas / texto
                </button>

              </div>
              <p className="mt-2 text-[11px]" style={{ color: C.apoio }}>
                No iPhone, toque em compartilhar na folha de imprimir e escolha "Salvar em PDF".
              </p>

              {/* o que vai na proposta — blocos gravados na opção; PDF, WhatsApp, PNG e texto obedecem */}
              <button
                type="button"
                onClick={() => setPersonalizarAberto((v) => !v)}
                className="mt-3 text-[12px] font-semibold"
                style={{ color: blocosLigados < blocosAtivos.length ? C.ambar : C.texto }}
              >
                {personalizarAberto
                  ? "Ocultar personalização da proposta"
                  : `Personalizar proposta (${blocosLigados} de ${blocosAtivos.length} blocos)`}
              </button>
              {personalizarAberto && (
                <div className="mt-3">
                  <div className="text-[11px] mb-2" style={{ color: C.apoio }}>
                    Vale para PDF, WhatsApp, PNG e texto; fica gravado nesta opção.
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {BLOCOS_DOCUMENTO.map((b) => {
                      const aplica = b.chave !== "fotos" || temFotos;
                      return (
                        <label
                          key={b.chave}
                          className="flex items-center gap-2 rounded-lg border px-3 py-2"
                          style={{ background: C.cartao, borderColor: C.linha, opacity: aplica ? 1 : 0.5 }}
                        >
                          <input
                            type="checkbox"
                            checked={aplica ? doc[b.chave] : false}
                            disabled={!aplica}
                            onChange={(ev) => setBloco(b.chave, ev.target.checked)}
                            className="size-4 accent-[var(--primary)]"
                          />
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold">{b.rotulo}</span>
                            <span className="block text-[11px]" style={{ color: C.apoio }}>
                              {aplica ? b.dica : "sem foto anexada nesta opção"}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </Secao>

            {/* SALVAR COMO PROJETO */}
            {!editando && (
              <Secao titulo="Guardar">
                {salvarNome === null ? (
                  <button
                    type="button"
                    onClick={() => setSalvarNome("")}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold"
                    style={{ background: C.vermelho, color: "var(--primary-foreground)" }}
                  >
                    <FolderOpen className="size-4" /> Salvar como projeto
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      autoFocus
                      value={salvarNome}
                      onChange={(ev) => setSalvarNome(ev.target.value)}
                      placeholder="Nome do projeto"
                      className="flex-1 min-w-[180px] rounded-lg border px-3 py-2 text-[13px] outline-none"
                      style={{ background: C.cartao, borderColor: C.linha, color: C.texto }}
                    />
                    <button
                      type="button"
                      disabled={!salvarNome.trim() || criarProjeto.isPending}
                      onClick={() => criarProjeto.mutate(salvarNome.trim())}
                      className="rounded-lg px-3 py-2 text-[12px] font-semibold disabled:opacity-50"
                      style={{ background: C.vermelho, color: "var(--primary-foreground)" }}
                    >
                      Criar
                    </button>
                    <button
                      type="button"
                      onClick={() => setSalvarNome(null)}
                      className="rounded-lg border px-3 py-2 text-[12px] font-semibold"
                      style={{ borderColor: C.linha, color: C.apoio }}
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </Secao>
            )}
          </>
        )}
      </main>

      <AlertDialog
        open={removerTerreno !== null}
        onOpenChange={(o) => !o && setRemoverTerreno(null)}
      >
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover terreno {(removerTerreno ?? 0) + 1}?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const t = removerTerreno === null ? null : tr.lista[removerTerreno];
                const desc = t
                  ? `${num(t.area)} m² · ${brl(t.valor)}${t.endereco.trim() ? ` · ${t.endereco.trim()}` : ""}`
                  : "";
                return `${desc ? `${desc}. ` : ""}A área e o valor deste terreno saem da conta e da proposta.`;
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removerTerreno !== null) remTerreno(removerTerreno);
                setRemoverTerreno(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!apagar} onOpenChange={(o) => !o && setApagar(null)}>
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar projeto?</AlertDialogTitle>
            <AlertDialogDescription>
              "{apagar?.nome}" e todas as suas opções serão apagados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => apagar && apagarProjeto.mutate(apagar.id)}>
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!apagarOpcao} onOpenChange={(o) => !o && setApagarOpcao(null)}>
        <AlertDialogContent className="m4-marca m4-tema">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar opção?</AlertDialogTitle>
            <AlertDialogDescription>
              "{apagarOpcao?.nome}" será removida deste projeto. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const p = abertoQ.data ?? null;
                const alvo = apagarOpcao;
                setApagarOpcao(null);
                if (!p || !alvo) return;
                salvarData.mutate({
                  id: p.id,
                  aplicar: (d) => ({ ...d, opcoes: d.opcoes.filter((o) => o.id !== alvo.id) }),
                });
              }}

            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <TextoCopiavelSheet
        aberto={!!texto}
        titulo={texto?.titulo ?? ""}
        texto={texto?.corpo ?? ""}
        onFechar={() => setTexto(null)}
      />

      <BtsPngPreviewDialog
        aberto={previaPng}
        aoFechar={() => setPreviaPng(false)}
        e={e}
        r={r}
        rTk={rTk}
        titulo={tituloDoc}
        subtitulo={subDoc}
      />
      <BtsPropostaPrint e={e} r={r} rTk={rTk} titulo={tituloDoc} subtitulo={subDoc} />
    </div>
  );
}

/* ---------- projetos ---------- */

function ProjetosArea({
  projetos,
  carregando,
  erro,
  aberto,
  abrirProjeto,
  voltar,
  renomearProjeto,
  pedirApagar,
  salvarData,
  abrirOpcao,
  pedirApagarOpcao,
}: {
  projetos: BtsProjeto[];
  carregando: boolean;
  erro: boolean;
  aberto: BtsProjeto | null;
  abrirProjeto: (id: string) => void;
  voltar: () => void;
  renomearProjeto: (id: string, nome: string) => void;
  pedirApagar: (p: BtsProjeto) => void;
  salvarData: (id: string, aplicar: (d: BtsProjetoData) => BtsProjetoData) => void;
  abrirOpcao: (p: BtsProjeto, o: BtsOpcao) => void;
  pedirApagarOpcao: (o: BtsOpcao) => void;
}) {
  if (aberto) {
    return (
      <VisaoProjeto
        projeto={aberto}
        voltar={voltar}
        renomearProjeto={renomearProjeto}
        salvarData={salvarData}
        abrirOpcao={abrirOpcao}
        pedirApagarOpcao={pedirApagarOpcao}
      />
    );
  }

  if (carregando) {
    return (
      <div className="text-[13px]" style={{ color: C.apoio }}>
        Carregando…
      </div>
    );
  }

  if (erro) {
    return (
      <Secao titulo="Projetos">
        <p className="text-[13px]" style={{ color: C.vermelho }}>
          Não foi possível carregar os projetos.
        </p>
      </Secao>
    );
  }

  if (!projetos.length) {
    return (
      <Secao titulo="Projetos">
        <p className="text-[13px]" style={{ color: C.apoio }}>
          Nenhum projeto ainda. Faça um cálculo avulso e toque em Salvar como projeto.
        </p>
      </Secao>
    );
  }

  return (
    <div className="space-y-3">
      {projetos.map((p) => (
        <LinhaProjeto
          key={p.id}
          p={p}
          abrirProjeto={abrirProjeto}
          renomearProjeto={renomearProjeto}
          pedirApagar={pedirApagar}
        />
      ))}
    </div>
  );

}

function LinhaProjeto({
  p,
  abrirProjeto,
  renomearProjeto,
  pedirApagar,
}: {
  p: BtsProjeto;
  abrirProjeto: (id: string) => void;
  renomearProjeto: (id: string, nome: string) => void;
  pedirApagar: (p: BtsProjeto) => void;
}) {
  const [renomeando, setRenomeando] = useState(false);
  return (
    <CartaoClicavel
      fundo={C.painel}
      onAbrir={() => {
        if (!renomeando) abrirProjeto(p.id);
      }}
      menu={
        <BotaoMais>
          <DropdownMenuItem onSelect={() => setRenomeando(true)}>
            <Pencil className="size-4" /> Renomear
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => pedirApagar(p)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="size-4" /> Excluir
          </DropdownMenuItem>
        </BotaoMais>
      }
    >
      <NomeEditavel
        nome={p.nome}
        onSalvar={(v) => renomearProjeto(p.id, v)}
        className="font-display font-bold text-[14px] min-w-0"
        editandoExterno={renomeando}
        onEditandoChange={setRenomeando}
      />
      <div className="text-[11px] mt-1.5" style={{ color: C.apoio }}>
        {p.data.opcoes.length} {p.data.opcoes.length === 1 ? "opção" : "opções"} · atualizado em{" "}
        {dataCurta(p.updated_at)}
      </div>
    </CartaoClicavel>
  );
}

/* ---------- comparação entre opções ---------- */

const C_OURO = "#C99A2E";

/** "0,70" -> "0,7" · "8,00" -> "8" */
const semZeros = (s: string) =>
  s.includes(",") ? s.replace(/0+$/, "").replace(/,$/, "") : s;

type Cel = {
  /** valor real usado na comparação (número em % para taxas, R$ para dinheiro) */
  k: number | string | null;
  texto: string;
  /** valor cheio mostrado no tooltip */
  dica?: string;
};

type LinhaCmp = { label: string; tipo: "brl" | "pp" | "texto"; cels: Cel[] };

const celBrl = (v: number | null): Cel => ({ k: v, texto: v === null ? "—" : brl(v) });

/** v vem em pontos percentuais (0,6971 = 0,6971%) */
const celPct = (v: number | null, sufixo: string): Cel =>
  v === null
    ? { k: null, texto: "—" }
    : { k: v, texto: `${semZeros(num(v, 2))}%`, dica: `${num(v, 4)}%${sufixo}` };

const celTexto = (t: string): Cel => ({ k: t, texto: t });

const cmpKey = (tipo: LinhaCmp["tipo"], v: number | string | null): number | string | null => {
  if (tipo === "texto" || v === null || typeof v !== "number") return v;
  if (tipo === "brl") return Math.round(seguro(v));
  return Math.round(seguro(v) * 10000) / 10000;
};

function deltaTexto(tipo: LinhaCmp["tipo"], v: number | string | null, base: number | string | null) {
  if (tipo === "texto" || typeof v !== "number" || typeof base !== "number") return "difere de A";
  const vr = cmpKey(tipo, v) as number;
  const br = cmpKey(tipo, base) as number;
  const d = vr - br;
  if (d === 0) return "";
  const sinal = d > 0 ? "+" : "−";
  return tipo === "brl"
    ? `${sinal}${brl(Math.abs(d))} vs A`
    : `${sinal}${semZeros(num(Math.abs(d), 3))} p.p.`;
}

/** Número enxuto com o valor cheio no hover (e no toque). */
function NumeroDica({ texto, dica, cor }: { texto: string; dica?: string; cor: string }) {
  const [aberto, setAberto] = useState(false);
  if (!dica) return <span style={{ color: cor }}>{texto}</span>;
  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        onMouseEnter={() => setAberto(true)}
        onMouseLeave={() => setAberto(false)}
        className="tabular-nums font-semibold"
        style={{ color: cor, borderBottom: `1px dotted ${C.apoio}` }}
      >
        {texto}
      </button>
      {aberto && (
        <span
          className="absolute right-0 bottom-full z-20 mb-1 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium shadow-lg"
          style={{ background: C.cartao, borderColor: C.linha, color: C.texto }}
        >
          {dica}
        </span>
      )}
    </span>
  );
}

function BlocoCmp({
  titulo,
  cor,
  linhas,
  opcoes,
  soDif,
}: {
  titulo: string;
  cor: string;
  linhas: LinhaCmp[];
  opcoes: BtsOpcao[];
  soDif: boolean;
}) {
  /** referência = primeira opção que TEM valor naquela linha (nulls são estruturais) */
  const refDe = (l: LinhaCmp) => l.cels.find((c) => c.k !== null) ?? null;

  const visiveis = linhas.filter((l) => {
    if (!soDif) return true;
    const ref = refDe(l);
    if (!ref) return false;
    const baseK = cmpKey(l.tipo, ref.k);
    return l.cels.some((c) => c.k !== null && cmpKey(l.tipo, c.k) !== baseK);
  });
  if (!visiveis.length) return null;
  return (
    <div className="min-w-full">
      <div
        className="text-[10px] uppercase tracking-[0.18em] font-bold pt-3 pb-1"
        style={{ color: cor }}
      >
        {titulo}
      </div>
      <table className="w-full text-[12px] border-collapse table-fixed">
        <colgroup>
          <col style={{ width: "34%" }} />
          {opcoes.map((o) => (
            <col key={o.id} />
          ))}
        </colgroup>
        <tbody>
          {visiveis.map((l) => {
            const base = refDe(l);
            const baseK = base ? cmpKey(l.tipo, base.k) : null;
            return (
              <tr key={l.label} style={{ borderTop: `1px solid ${C.linha}` }}>
                <td className="py-2 pr-3 align-top" style={{ color: C.apoio }}>
                  {l.label}
                </td>
                {l.cels.map((c, i) => {
                  const nulo = c.k === null;
                  const difere = !nulo && c !== base && cmpKey(l.tipo, c.k) !== baseK;
                  const corCel = nulo ? C.apoio : difere ? C.ambar : C.texto;
                  return (
                    <td
                      key={opcoes[i]!.id}
                      className="py-2 pl-3 text-right align-top tabular-nums font-semibold"
                    >
                      <NumeroDica texto={c.texto} dica={nulo ? undefined : c.dica} cor={corCel} />
                      {difere && (
                        <div className="mt-0.5 text-[10px] font-medium" style={{ color: C.apoio }}>
                          {deltaTexto(l.tipo, c.k, base?.k ?? null)}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}



function VisaoProjeto({
  projeto,
  voltar,
  renomearProjeto,
  salvarData,
  abrirOpcao,
  pedirApagarOpcao,
}: {
  projeto: BtsProjeto;
  voltar: () => void;
  renomearProjeto: (id: string, nome: string) => void;
  salvarData: (id: string, aplicar: (d: BtsProjetoData) => BtsProjetoData) => void;
  abrirOpcao: (p: BtsProjeto, o: BtsOpcao) => void;
  pedirApagarOpcao: (o: BtsOpcao) => void;
}) {
  const opcoes = projeto.data.opcoes;
  const calc = useMemo(
    () =>
      opcoes.map((o) => {
        const d = normalizeEntrada(o.data);
        return { o: { ...o, data: d }, r: calcularPrimario(d), rTk: calcularSecundario(d) };
      }),
    [opcoes],
  );
  const [soDif, setSoDif] = useState(false);

  const cen = useMemo(
    () =>
      calc.map(({ o, r, rTk }) => {
        const tk = primarioEhTk(o.data);
        return { d: o.data, shell: tk ? null : r, turnkey: tk ? r : rTk };
      }),
    [calc],
  );
  const temAlgumTk = cen.some((c) => c.turnkey !== null);
  const temAlgumShell = cen.some((c) => c.shell !== null);
  const umPlayerEmTodas = cen.every((c) => c.d.players.length === 1);

  const taxaCen = (res: BtsResultado | null): number | null => {
    if (!res) return null;
    if (res.players.length === 1) return res.players[0]!.taxa;
    return res.yieldMensal === null ? null : res.yieldMensal * 100;
  };
  const retornoCen = (res: BtsResultado | null): number | null => {
    if (!res) return null;
    if (res.players.length === 1) return res.players[0]!.retornoAno * 100;
    return res.capComposto === null ? null : res.capComposto * 100;
  };

  const linhasShell: LinhaCmp[] = [
    { label: "Investimento", tipo: "brl", cels: cen.map((c) => celBrl(c.shell?.invTotal ?? null)) },
    {
      label: umPlayerEmTodas ? "Taxa mensal" : "Yield médio",
      tipo: "pp",
      cels: cen.map((c) => celPct(taxaCen(c.shell), " a.m.")),
    },
    { label: "Aluguel/mês", tipo: "brl", cels: cen.map((c) => celBrl(c.shell?.aluTotal ?? null)) },
    {
      label: "Aluguel/m²",
      tipo: "brl",
      cels: cen.map((c) => celBrl(c.shell?.precoM2Total ?? null)),
    },
    {
      label: umPlayerEmTodas ? "Retorno ao ano" : "Retorno médio ao ano",
      tipo: "pp",
      cels: cen.map((c) => celPct(retornoCen(c.shell), " ao ano")),
    },
    { label: "Contrato", tipo: "brl", cels: cen.map((c) => celBrl(c.shell?.contrato ?? null)) },
  ];

  const linhasTk: LinhaCmp[] = [
    {
      label: "Investimento",
      tipo: "brl",
      cels: cen.map((c) => celBrl(c.turnkey?.invTotal ?? null)),
    },
    {
      label: umPlayerEmTodas ? "Taxa mensal" : "Yield médio",
      tipo: "pp",
      cels: cen.map((c) => celPct(taxaCen(c.turnkey), " a.m.")),
    },
    { label: "Aluguel/mês", tipo: "brl", cels: cen.map((c) => celBrl(c.turnkey?.aluTotal ?? null)) },
    { label: "Contrato", tipo: "brl", cels: cen.map((c) => celBrl(c.turnkey?.contrato ?? null)) },
  ];

  const linhasGeral: LinhaCmp[] = [
    {
      label: "Entrega",
      tipo: "texto",
      cels: cen.map((c) =>
        celTexto(
          c.shell && c.turnkey ? "Os dois" : c.turnkey ? "Turn Key" : "Shell",
        ),
      ),
    },
    {
      label: "Prazo",
      tipo: "texto",
      cels: cen.map((c) =>
        celTexto(c.d.prazoMeses > 0 ? `${num(c.d.prazoMeses)} meses` : "—"),
      ),
    },
    {
      label: "Terreno",
      tipo: "texto",
      cels: cen.map((c) =>
        resumoTerrenos(c.d).soProprio
          ? celTexto("Imóvel próprio")
          : resumoTerrenos(c.d).misto
            ? celTexto(`${brl(resumoTerrenos(c.d).valorComprar)} a comprar + imóvel próprio`)
            : celBrl(resumoTerrenos(c.d).valorTotal),
      ),
    },
    {
      label: "Players",
      tipo: "texto",
      cels: cen.map((c) =>
        celTexto(
          c.d.players.length === 1
            ? `${c.d.players[0]!.nome} · ${num(c.d.players[0]!.construcao)} m²`
            : c.d.players.map((p) => p.nome).join(", "),
        ),
      ),
    },
  ];


  const duplicar = (o: BtsOpcao) => {
    salvarData(projeto.id, (d) => ({
      ...d,
      opcoes: [
        ...d.opcoes,
        { id: novoId(), nome: proximoNomeOpcao(d.opcoes), data: clonarEntrada(o.data) },
      ],
    }));
  };

  const renomearOpcao = (id: string, nome: string) => {
    salvarData(projeto.id, (d) => ({
      ...d,
      opcoes: d.opcoes.map((o) => (o.id === id ? { ...o, nome } : o)),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={voltar}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold"
          style={{ borderColor: C.linha, color: C.apoio }}
        >
          <ArrowLeft className="size-4" /> Projetos
        </button>
        <NomeEditavel
          nome={projeto.nome}
          onSalvar={(v) => renomearProjeto(projeto.id, v)}
          className="font-display font-extrabold text-[16px] min-w-0"
        />
      </div>

      <Secao titulo="Opções">
        <div className="space-y-3">
          {calc.map(({ o, r, rTk }) => (
            <LinhaOpcao
              key={o.id}
              o={o}
              r={r}
              rTk={rTk}
              podeExcluir={opcoes.length > 1}
              abrir={() => abrirOpcao(projeto, o)}
              renomear={(v) => renomearOpcao(o.id, v)}
              duplicar={() => duplicar(o)}
              excluir={() => pedirApagarOpcao(o)}
            />
          ))}
        </div>
      </Secao>


      {opcoes.length > 1 && (
        <Secao
          titulo="Comparação"
          acao={
            <label className="flex items-center gap-2 text-[11px]" style={{ color: C.apoio }}>
              Só diferenças
              <Switch checked={soDif} onCheckedChange={setSoDif} />
            </label>
          }
        >
          <div className="overflow-x-auto">
            <div style={{ minWidth: 160 + opcoes.length * 130 }}>
              <table className="w-full text-[12px] border-collapse table-fixed">
                <colgroup>
                  <col style={{ width: "34%" }} />
                  {opcoes.map((o) => (
                    <col key={o.id} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th className="text-left font-semibold py-2 pr-3" style={{ color: C.apoio }} />
                    {opcoes.map((o) => (
                      <th
                        key={o.id}
                        className="text-right align-bottom break-words font-display font-bold py-2 pl-3 text-[11px]"
                      >
                        {o.nome}
                      </th>
                    ))}
                  </tr>
                </thead>
              </table>
              {temAlgumShell && (
                <BlocoCmp
                  titulo="Entrega Shell"
                  cor={C.vermelho}
                  linhas={linhasShell}
                  opcoes={opcoes}
                  soDif={soDif}
                />
              )}
              {temAlgumTk && (
                <BlocoCmp
                  titulo="Entrega Turn Key"
                  cor={C_OURO}
                  linhas={linhasTk}
                  opcoes={opcoes}
                  soDif={soDif}
                />
              )}
              <BlocoCmp
                titulo="Geral"
                cor={C.apoio}
                linhas={linhasGeral}
                opcoes={opcoes}
                soDif={soDif}
              />
            </div>
          </div>
          <div className="mt-3 text-[11px] flex items-center gap-1.5" style={{ color: C.apoio }}>
            <span className="size-2 rounded-full" style={{ background: C.ambar }} /> âmbar = difere
            da Opção A
          </div>
        </Secao>
      )}

    </div>
  );
}

function LinhaOpcao({
  o,
  r,
  rTk,
  podeExcluir,
  abrir,
  renomear,
  duplicar,
  excluir,
}: {
  o: BtsOpcao;
  r: BtsResultado;
  rTk?: BtsResultado | null;
  podeExcluir: boolean;
  abrir: () => void;
  renomear: (v: string) => void;
  duplicar: () => void;
  excluir: () => void;
}) {
  const [renomeando, setRenomeando] = useState(false);
  const ativos = cenariosAtivos(o.data);
  const base = `${brl(r.invTotal)} · ${brl(r.aluTotal)}/mês · ${pct(r.capComposto, 1)} a.a.`;
  return (
    <CartaoClicavel
      fundo={C.cartao}
      onAbrir={() => {
        if (!renomeando) abrir();
      }}
      menu={
        <BotaoMais>
          <DropdownMenuItem onSelect={() => setRenomeando(true)}>
            <Pencil className="size-4" /> Renomear
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicar()}>
            <Copy className="size-4" /> Duplicar
          </DropdownMenuItem>
          {podeExcluir && (
            <DropdownMenuItem
              onSelect={() => excluir()}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="size-4" /> Excluir
            </DropdownMenuItem>
          )}
        </BotaoMais>
      }
    >
      <NomeEditavel
        nome={o.nome}
        onSalvar={renomear}
        className="font-display font-bold text-[14px] min-w-0"
        editandoExterno={renomeando}
        onEditandoChange={setRenomeando}
      />
      <div className="text-[11px] mt-1.5" style={{ color: C.apoio }}>
        {ativos.shell && ativos.turnkey
          ? `${base} · TK ${brl(rTk?.aluTotal ?? 0)}/mês`
          : ativos.turnkey
            ? `Turn Key · ${base}`
            : base}
      </div>
    </CartaoClicavel>
  );
}
