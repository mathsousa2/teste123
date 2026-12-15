import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useUnidadesDoQR } from "@/lib/care/unidadesDoQR";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { paginarCare } from "@/lib/care/paginar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  LABEL_MODE_INFO,
  LABEL_PALETTES,
  type LabelColorMode,
} from "@/lib/care/labelColors";
import {
  downloadLabelsZip,
  labelNameNeedsFix,
  printLabelSheet,
  qrUrlForCode,
  renderLabelCanvas,
  truncateLabelName,
  useLabelFontsReady,
} from "@/components/care/MachineQrLabel";
import { FileArchive, Printer, QrCode } from "lucide-react";


const FLOOR_LABELS: Record<string, string> = {
  terreo: "Térreo",
  subsolo: "Subsolo",
  mezanino: "Mezanino",
  piso1: "1º piso",
  piso2: "2º piso",
};

const SECTOR_LABELS: Record<string, string> = {
  musculacao: "Musculação",
  cardio: "Cardio",
  peso_livre: "Peso livre",
};

const machineCode = (unitCode: string, seq: number | null) =>
  seq == null ? unitCode : `${unitCode}${String(seq).padStart(3, "0")}`;

type Row = {
  id: string;
  seq: number;
  code: string;
  name: string;
  labelName: string;
  labelNameRaw: string | null;
  floor: string | null;
  sector: string | null;
  brandId: string | null;
  brandName: string;
};


export function EtiquetasPanel({ unitId }: { unitId: string | null }) {
  // Código curto da unidade no QR (opção B, 13/12/2026); sem ele, a etiqueta sai na forma antiga.
  const unidadesQR = useUnidadesDoQR();
  const codigoQr = (unidadesQR.data ?? []).find((u) => u.care_unit_id === unitId)?.codigo_qr ?? null;
  const unitQ = useQuery({
    enabled: !!unitId,
    queryKey: ["care", "etiquetas", "unit", unitId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("care_units")
        .select("id, code, name")
        .eq("id", unitId!)
        .maybeSingle();
      if (error) throw error;
      return data as { id: string; code: string; name: string } | null;
    },
  });

  const rowsQ = useQuery({
    enabled: !!unitId,
    queryKey: ["care", "etiquetas", "rows", unitId],
    queryFn: async () => {
      const [machinesData, productsData, brandsData] = await Promise.all([
        paginarCare<any>(() =>
          (supabase as any)
            .from("care_machines")
            .select("id, product_id, seq_number, map_floor")
            .eq("unit_id", unitId!),
        ),
        paginarCare<any>(() =>
          (supabase as any)
            .from("care_products")
            .select("id, name, label_name, sector, brand_id"),
        ),
        paginarCare<any>(() => (supabase as any).from("care_brands").select("id, name")),
      ]);
      const productById = new Map<string, any>(
        (productsData ?? []).map((p: any) => [p.id, p]),
      );
      const brandById = new Map<string, any>(
        (brandsData ?? []).map((b: any) => [b.id, b]),
      );
      const unitCode = unitQ.data?.code ?? "";
      const rows: Row[] = (machinesData ?? [])
        .filter((m: any) => m.seq_number != null)
        .sort((a: any, b: any) => a.seq_number - b.seq_number)
        .map((m: any) => {
          const p = productById.get(m.product_id);
          const b = p?.brand_id ? brandById.get(p.brand_id) : null;
          const code = machineCode(unitCode, m.seq_number);
          return {
            id: m.id,
            seq: m.seq_number,
            code,
            name: p?.name ?? code,
            labelName: (p?.label_name?.trim?.() || p?.name) ?? code,
            labelNameRaw: p?.label_name ?? null,

            floor: m.map_floor ?? null,
            sector: p?.sector ?? null,
            brandId: p?.brand_id ?? null,
            brandName: b?.name ?? "—",
          };
        });
      return rows;
    },
  });

  const rows: Row[] = rowsQ.data ?? [];
  const fontsReady = useLabelFontsReady();

  const [floor, setFloor] = useState<string>("all");
  const [onlyCut, setOnlyCut] = useState(false);

  const [sector, setSector] = useState<string>("all");
  const [brand, setBrand] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dest, setDest] = useState<"interno" | "grafica">("interno");
  const [processo, setProcesso] = useState<"cmyk" | "pantone">("cmyk");
  const [omitSpec, setOmitSpec] = useState(false);
  const mode: LabelColorMode = dest === "interno" ? "rgb" : processo;

  const floors = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => { if (r.floor) set.add(r.floor); });
    return Array.from(set);
  }, [rows]);
  const sectors = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => { if (r.sector) set.add(r.sector); });
    return Array.from(set);
  }, [rows]);
  const brands = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => { if (r.brandId) map.set(r.brandId, r.brandName); });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows]);

  const needsFixIds = useMemo(() => {
    void fontsReady;
    const set = new Set<string>();
    rows.forEach((r) => {
      if (labelNameNeedsFix(r.name, r.labelNameRaw)) set.add(r.id);
    });
    return set;
  }, [rows, fontsReady]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyCut && !needsFixIds.has(r.id)) return false;
      if (floor !== "all" && r.floor !== floor) return false;
      if (sector !== "all" && r.sector !== sector) return false;
      if (brand !== "all" && r.brandId !== brand) return false;
      if (s && !r.code.toLowerCase().includes(s) && !r.name.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [rows, floor, sector, brand, search, onlyCut, needsFixIds]);


  const selectAllFiltered = () => {
    const next = new Set(selected);
    filtered.forEach((r) => next.add(r.id));
    setSelected(next);
  };
  const clearSel = () => setSelected(new Set());

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const previewRow: Row | null = useMemo(() => {
    if (selected.size > 0) {
      const first = filtered.find((r) => selected.has(r.id)) ?? rows.find((r) => selected.has(r.id));
      if (first) return first;
    }
    return filtered[0] ?? rows[0] ?? null;
  }, [selected, filtered, rows]);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!previewRow) { setPreviewUrl(null); return; }
    (async () => {
      try {
        const qr = await QRCode.toDataURL(qrUrlForCode(previewRow.code, codigoQr), {
          margin: 1, width: 400, errorCorrectionLevel: "M",
        });
        const canvas = await renderLabelCanvas(
          previewRow.code, previewRow.labelName, qr, 12, LABEL_PALETTES[mode], 0,
        );
        if (alive) setPreviewUrl(canvas.toDataURL("image/png"));
      } catch {
        if (alive) setPreviewUrl(null);
      }
    })();
    return () => { alive = false; };
  }, [previewRow?.code, previewRow?.labelName, mode, codigoQr]);

  const unitCode = unitQ.data?.code ?? "";
  const unitName = unitQ.data?.name ?? "";
  const buildItems = (list: Row[]) => list.map((r) => ({ code: r.code, name: r.labelName }));

  const runExport = (items: { code: string; name: string }[]) => {
    if (!unitCode) return;
    void downloadLabelsZip({
      items,
      unitCode,
      unitName,
      dest,
      mode,
      includeSpec: !omitSpec,
      codigoQr,
    });
  };
  const exportSelected = () => {
    runExport(buildItems(rows.filter((r) => selected.has(r.id))));
  };
  const exportAll = () => {
    runExport(buildItems(rows));
  };
  const printA4 = () => {
    void printLabelSheet(buildItems(filtered.length ? filtered : rows), codigoQr);
  };

  if (!unitId) {
    return <div className="text-sm text-muted-foreground">Selecione uma unidade para gerar etiquetas.</div>;
  }
  if (rowsQ.isLoading) {
    return <div className="text-sm text-muted-foreground">Carregando máquinas…</div>;
  }

  const info = LABEL_MODE_INFO[mode];

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Esquerda: seleção */}
      <section className="rounded-lg border border-border p-3 space-y-3 min-w-0">
        <div className="grid grid-cols-2 gap-2">
          <select
            className="h-9 rounded-md border border-border bg-background px-2 text-sm"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
          >
            <option value="all">Todos os andares</option>
            {floors.map((f) => (
              <option key={f} value={f}>{FLOOR_LABELS[f] ?? f}</option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-border bg-background px-2 text-sm"
            value={sector}
            onChange={(e) => setSector(e.target.value)}
          >
            <option value="all">Todos os setores</option>
            {sectors.map((s) => (
              <option key={s} value={s}>{SECTOR_LABELS[s] ?? s}</option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-border bg-background px-2 text-sm col-span-2"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          >
            <option value="all">Todas as marcas</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <Input
            className="col-span-2"
            placeholder="Buscar por código ou nome…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {needsFixIds.size > 0 && (
          <div
            className="flex items-start gap-3 rounded-md border p-2.5"
            style={{ background: "color-mix(in srgb, var(--primary) 12%, transparent)", borderColor: "color-mix(in srgb, var(--primary) 45%, transparent)" }}
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">
                {needsFixIds.size} máquina{needsFixIds.size > 1 ? "s" : ""} com o nome cortado na etiqueta
              </div>
              <div className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                O nome do catálogo não cabe nos 55 mm e nenhum apelido foi definido. A etiqueta vai sair com reticências.
              </div>
            </div>
            <Button size="sm" variant="outline" className="flex-shrink-0" onClick={() => setOnlyCut((v) => !v)}>
              {onlyCut ? "Ver todas" : "Ver só essas"}
            </Button>
          </div>
        )}

        <ScrollArea className="h-[380px] rounded-md border border-border">
          <ul className="divide-y divide-border">
            {filtered.map((r) => {
              const on = selected.has(r.id);
              const cuts = needsFixIds.has(r.id);
              return (
                <li
                  key={r.id}
                  className={cn(
                    "flex items-center gap-2 px-2 py-1.5 text-sm",
                    on && "bg-accent/40",
                  )}
                >
                  <Checkbox checked={on} onCheckedChange={() => toggle(r.id)} />
                  <span className="font-mono text-xs w-16 flex-shrink-0">{r.code}</span>
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  {cuts && (
                    <span
                      className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold flex-shrink-0"
                      style={{ background: "color-mix(in srgb, var(--primary) 13%, transparent)", color: "var(--primary-tinta)" }}
                      title={`Vai sair impresso: ${truncateLabelName(r.name)}`}
                    >
                      corta
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground flex-shrink-0">
                    {r.floor ? (FLOOR_LABELS[r.floor] ?? r.floor) : "—"}
                  </span>

                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-3 py-6 text-sm text-muted-foreground text-center">
                Nenhuma máquina encontrada com esses filtros.
              </li>
            )}
          </ul>
        </ScrollArea>

        <div className="flex items-center gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={selectAllFiltered} disabled={filtered.length === 0}>
            Selecionar todas (filtradas)
          </Button>
          <Button size="sm" variant="ghost" onClick={clearSel} disabled={selected.size === 0}>
            Limpar seleção
          </Button>
          <span className="text-xs text-muted-foreground ml-auto">
            {selected.size} de {rows.length} selecionadas
          </span>
        </div>
      </section>

      {/* Direita: exportação */}
      <section className="rounded-lg border border-border p-3 space-y-3 min-w-0">
        <div>
          <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">Para onde vai?</div>
          <div className="grid grid-cols-2 gap-2">
            {([
              { key: "interno" as const, t: "Uso interno", d: "Conferir na tela, mandar no WhatsApp, imprimir na impressora da academia." },
              { key: "grafica" as const, t: "Para a gráfica", d: "Arquivo de produção, com sangria e especificação." },
            ]).map((o) => {
              const on = dest === o.key;
              return (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => setDest(o.key)}
                  className={cn(
                    "text-left rounded-md border p-2.5 transition",
                    on ? "border-primary bg-primary/10" : "border-border hover:border-foreground/30",
                  )}
                >
                  <div className="text-sm font-semibold">{o.t}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{o.d}</div>
                </button>
              );
            })}
          </div>

          {dest === "grafica" && (
            <div className="mt-2 ml-4 border-l-2 border-primary/40 pl-3 animate-in fade-in slide-in-from-top-1 duration-200">
              <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">Qual processo?</div>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { key: "cmyk" as const, t: "CMYK", d: "Impressão digital. Faz dados variáveis." },
                  { key: "pantone" as const, t: "Pantone", d: "Tinta especial. Confirmar se faz dados variáveis." },
                ]).map((o) => {
                  const on = processo === o.key;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setProcesso(o.key)}
                      className={cn(
                        "text-left rounded-md border p-2.5 transition",
                        on ? "border-primary bg-primary/10" : "border-border hover:border-foreground/30",
                      )}
                    >
                      <div className="text-sm font-semibold">{o.t}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{o.d}</div>
                    </button>
                  );
                })}
              </div>

              <label className="mt-2 flex items-start gap-2 cursor-pointer">
                <Checkbox
                  className="mt-0.5"
                  checked={omitSpec}
                  onCheckedChange={(v) => setOmitSpec(v === true)}
                />
                <span>
                  <span className="text-xs">Não incluir a especificação</span>
                  <span className="block text-[10.5px] text-muted-foreground leading-snug">
                    Marque só no reenvio para a mesma gráfica, que já recebeu a especificação.
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="mt-2 rounded-md border border-border bg-muted/30 p-2.5">
            <div className="text-sm font-semibold">{info.resumo}</div>
            <ul className="mt-1 text-xs text-muted-foreground space-y-0.5 list-disc pl-4">
              {info.specs.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        </div>


        <div>
          <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">Prévia</div>
          <div className="flex items-start gap-3">
            <div className="rounded-md border border-border bg-neutral-950 p-2 flex items-center justify-center" style={{ width: 200 }}>
              {previewUrl ? (
                <img src={previewUrl} alt="Prévia" style={{ width: 180 }} />
              ) : (
                <div className="text-[11px] text-muted-foreground py-6">Gerando…</div>
              )}
            </div>
            {previewRow && (
              <div className="text-xs text-muted-foreground pt-1">
                Prévia · <span className="font-mono">{previewRow.code}</span> · {info.titulo}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button onClick={exportSelected} disabled={selected.size === 0}>
            <FileArchive className="size-4 mr-1.5" /> Baixar selecionadas (ZIP)
          </Button>
          <Button variant="outline" onClick={exportAll} disabled={rows.length === 0}>
            <FileArchive className="size-4 mr-1.5" /> Baixar todas (ZIP)
          </Button>
          <Button variant="ghost" onClick={printA4} disabled={rows.length === 0}>
            <Printer className="size-4 mr-1.5" /> Folha A4 para conferência
          </Button>
          <p className="text-[11px] text-muted-foreground">
            <QrCode className="size-3 inline mr-1" /> 9 por página, para conferir antes de mandar à gráfica.
          </p>
        </div>

        {dest === "grafica" && (
          <p className="text-[11px] text-muted-foreground border-t border-border pt-2">
            Sai em PDF de 61 × 86 mm com sangria de 3 mm e marcas de corte, mais a especificação. A cor final é responsabilidade da gráfica — peça prova impressa no vinil antes da tiragem.
          </p>
        )}
      </section>
    </div>
  );
}
