import type { CSSProperties } from "react";
import { useRouterState } from "@tanstack/react-router";

import { SimboloM4 } from "@/components/marca/MarcaM4";
import { MODULES, moduleForPath, type ModuleDef, type ModuleKey } from "@/lib/modules/registry";

/**
 * Marca do módulo em que a pessoa está. Nenhuma tela escreve cor, nome ou
 * ícone à mão: tudo sai da ficha em `src/lib/modules/registry.ts`. Fora de
 * qualquer módulo, cai na marca da M4.
 *
 * Rebranding interno (08/12/2026): o ícone é o do kit final — o símbolo da
 * submarca (o M com o símbolo do módulo encaixado, `submarca.simbolo`) em
 * creme, sobre o quadrado na cor viva (`cores.iconeFundo`). Manual
 * 3.6: sem sombra, contorno, brilho ou gradiente.
 */
export function useCurrentModule(forced?: ModuleKey | null): ModuleDef | null {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (forced) return MODULES[forced];
  return moduleForPath(pathname);
}

/** O símbolo do módulo numa cor só (máscara do SVG do kit). */
export function SimboloModulo({
  module,
  size = 24,
  color,
  className,
}: {
  module: ModuleDef;
  size?: number;
  /** Padrão: o creme do ícone (`cores.iconeSimbolo`). `currentColor` herda do texto. */
  color?: string;
  className?: string;
}) {
  const url = `url("${module.submarca.simbolo}")`;
  return (
    <span
      aria-hidden
      className={className}
      style={{
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: color ?? module.cores.iconeSimbolo,
        WebkitMaskImage: url,
        maskImage: url,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
      }}
    />
  );
}

export function ModuleIcon({
  module,
  size = 56,
  discreta = false,
}: {
  module: ModuleDef | null;
  size?: number;
  /** Sem o quadrado: o símbolo em cinza (estado «nada guardado»). */
  discreta?: boolean;
}) {
  if (!module) {
    return (
      <span
        className="inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), background: "#0F2E3D" }}
      >
        <span style={{ width: size * 0.62, display: "block" }}>
          <SimboloM4 m="#F4F1EA" quatro="#90D67C" className="block w-full h-auto" />
        </span>
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={module.name}
      className="inline-flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.22),
        background: discreta ? "transparent" : module.cores.iconeFundo,
        border: discreta ? "1px solid var(--border)" : undefined,
      }}
    >
      <SimboloModulo
        module={module}
        size={Math.round(size * 0.66)}
        color={discreta ? "var(--muted-foreground)" : undefined}
      />
    </span>
  );
}

/**
 * «M4 Contas»: o nome na cor do módulo. A cor muda com a Aparência — a tinta
 * (escura) no claro e o tom clareado no escuro — pela classe `.m4-cor-modulo`
 * do area.css, que lê as duas variáveis abaixo.
 */
export function estiloCorModulo(module: ModuleDef): CSSProperties {
  return {
    ["--cor-claro" as string]: module.cores.tinta,
    ["--cor-escuro" as string]: module.cores.acentoEscuro,
  } as CSSProperties;
}

export function ModuleWordmark({
  module,
  className = "font-display text-base font-extrabold tracking-tight",
}: {
  module: ModuleDef | null;
  className?: string;
}) {
  if (!module) {
    return (
      <span className={className}>
        M4 <span style={{ opacity: 0.7 }}>Gestão Fitness</span>
      </span>
    );
  }
  return (
    <span className={className}>
      M4{" "}
      <span className="m4-cor-modulo" style={estiloCorModulo(module)}>
        {module.short}
      </span>
    </span>
  );
}

/** Ícone + nome + subtítulo do módulo, em coluna ou linha. */
export function ModuleMark({
  moduleKey,
  size = 56,
  layout = "row",
  nameClassName,
}: {
  moduleKey?: ModuleKey | null;
  size?: number;
  layout?: "row" | "column";
  nameClassName?: string;
}) {
  const module = useCurrentModule(moduleKey ?? null);
  const subtitle = module?.subtitle ?? "GESTÃO FITNESS";
  return (
    <div
      className={
        layout === "row"
          ? "flex items-center gap-3"
          : "flex flex-col items-center gap-4 text-center"
      }
    >
      <ModuleIcon module={module} size={size} />
      <div className={layout === "row" ? "leading-tight" : "leading-tight text-center"}>
        <ModuleWordmark
          module={module}
          className={nameClassName ?? "font-display text-base font-extrabold tracking-tight"}
        />
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {subtitle}
        </div>
      </div>
    </div>
  );
}
