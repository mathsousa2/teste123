import { toast } from "sonner";
import { Check, FileText, Image as ImageIcon, MessageCircle, Printer, Table } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Linha } from "@/lib/tools/patioAnalise";
import {
  baixarCsv,
  baixarPng,
  copiar,
  textoSimples,
  textoWhatsapp,
  descricaoRecorte,
  type CabecalhoExport,
} from "@/lib/tools/patioExport";
import type { OpcaoMarca } from "@/components/tools/patio/useRecorteExport";
import { LogoMarca, temLogo } from "@/components/marca/LogoMarca";
import { useLogosMarcas } from "@/lib/marcas/useLogosMarcas";
import { ESPACO_CHIP, MODOS_LOGO } from "@/lib/marcas/logos";
import { useModoLogo } from "@/lib/marcas/modoLogo";
import { prefExportCodigo } from "@/lib/preferencias";

/** Folha de exportação: cinco saídas, todas respeitando o filtro ativo. */
export function ExportarSheet({
  open,
  onOpenChange,
  linhas,
  orfas,
  cab,
  onPdf,
  onPng,
  marcas = [],
  onMarcas,
  opcoesMarca = [],
  buscaAtiva = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  linhas: Linha[];
  orfas: Linha[];
  cab: CabecalhoExport;
  onPdf: () => void;
  /** Quando a tela sabe resolver as fotos, ela mesma gera o PNG. */
  onPng?: () => void;
  /** Só para avisar: a busca da tela nunca recorta a exportação. */
  buscaAtiva?: boolean;
  /** Recorte por marca, válido só para a exportação. */
  marcas?: string[];
  onMarcas?: (v: string[]) => void;
  opcoesMarca?: OpcaoMarca[];
}) {
  const fechar = () => onOpenChange(false);
  const [modoLogo, setModoLogo] = useModoLogo();
  const [codigo, setCodigo] = prefExportCodigo.use();
  useLogosMarcas();

  const acoes = [
    {
      icone: Printer,
      titulo: "PDF",
      texto: "Abre a impressão do navegador, pronto para salvar em PDF.",
      onClick: () => {
        fechar();
        onPdf();
      },
    },
    {
      icone: MessageCircle,
      titulo: "WhatsApp",
      texto: "Copia o texto com negrito, pronto para colar.",
      onClick: async () => {
        const ok = await copiar(textoWhatsapp(linhas, cab, orfas));
        toast[ok ? "success" : "error"](ok ? "Texto copiado." : "Não deu para copiar.");
        fechar();
      },
    },
    {
      icone: FileText,
      titulo: "Texto simples",
      texto: "O mesmo conteúdo em colunas alinhadas.",
      onClick: async () => {
        const ok = await copiar(textoSimples(linhas, cab, orfas));
        toast[ok ? "success" : "error"](ok ? "Texto copiado." : "Não deu para copiar.");
        fechar();
      },
    },
    {
      icone: Table,
      titulo: "Planilha CSV",
      texto: "Abre certo no Numbers e no Excel em português.",
      onClick: () => {
        baixarCsv(linhas, cab, orfas);
        fechar();
      },
    },
    {
      icone: ImageIcon,
      titulo: "Imagem PNG",
      texto: "A lista desenhada, com as fotos das máquinas.",
      onClick: () => {
        if (onPng) onPng();
        else void baixarPng(linhas, cab, orfas, (msg) => toast.error(msg), undefined, modoLogo, codigo);
        fechar();
      },
    },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="m4-marca m4-tema max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Exportar</SheetTitle>
          <SheetDescription>
            {descricaoRecorte(cab)}
            {buscaAtiva && " A busca da tela não entra na exportação."}
          </SheetDescription>
        </SheetHeader>

        {onMarcas && opcoesMarca.length > 0 && (
          <section className="mt-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
              Marca
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip rotulo="Todas" ativo={marcas.length === 0} onClick={() => onMarcas([])} />
              {opcoesMarca.map((o) => {
                const ativo = marcas.includes(o.valor);
                return (
                  <Chip
                    key={o.valor}
                    marca={o.valor}
                    rotulo={o.rotulo}
                    qtd={o.qtd}
                    ativo={ativo}
                    onClick={() =>
                      onMarcas(ativo ? marcas.filter((m) => m !== o.valor) : [...marcas, o.valor])
                    }
                  />
                );
              })}
            </div>
          </section>
        )}
        <section className="mt-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
            Marcas no PDF e na imagem
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Como as marcas saem">
            {MODOS_LOGO.map((m) => {
              const ativo = modoLogo === m.valor;
              return (
                <button
                  key={m.valor}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => setModoLogo(m.valor)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    ativo ? "border-primary bg-primary/10" : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                    {ativo && <Check className="size-3.5 text-primary" />}
                    {m.rotulo}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{m.texto}</div>
                </button>
              );
            })}
          </div>
        </section>
        <section className="mt-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
            Código no PDF e na imagem
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Código">
            {(
              [
                ["destaque", "Em destaque", "Na frente, em negrito. Para o fabricante."],
                ["discreto", "Discreto", "Pequeno, embaixo do nome. Para apresentar."],
              ] as const
            ).map(([v, rotulo, texto]) => {
              const ativo = codigo === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => setCodigo(v)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    ativo ? "border-primary bg-primary/10" : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                    {ativo && <Check className="size-3.5 text-primary" />}
                    {rotulo}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{texto}</div>
                </button>
              );
            })}
          </div>
        </section>
        <div className="mt-4 space-y-2">
          {acoes.map((a) => (
            <button
              key={a.titulo}
              type="button"
              onClick={a.onClick}
              className="w-full text-left rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3 hover:bg-accent transition-colors"
            >
              <a.icone className="size-5 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[13px]">{a.titulo}</div>
                <div className="text-[11px] text-muted-foreground">{a.texto}</div>
              </div>
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Chip({
  rotulo,
  marca,
  qtd,
  ativo,
  onClick,
}: {
  rotulo: string;
  /** com logo cadastrado, o botão mostra o logo no lugar do nome */
  marca?: string;
  qtd?: number;
  ativo: boolean;
  onClick: () => void;
}) {
  const logo = !!marca && temLogo(marca);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      title={logo ? rotulo : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
        logo
          ? ativo
            ? "border-primary ring-1 ring-primary bg-card text-foreground"
            : "border-border bg-card text-muted-foreground hover:text-foreground"
          : ativo
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      {ativo && <Check className={`size-3.5 ${logo ? "text-primary" : ""}`} />}
      {logo ? <LogoMarca marca={marca!} espaco={ESPACO_CHIP} /> : rotulo}
      {qtd != null && <span className="opacity-70 tabular-nums">{qtd}</span>}
    </button>
  );
}
