import { ChevronDown } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Props = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  wrapperClassName?: string;
  size?: "sm" | "md";
};

export const NativeSelect = forwardRef<HTMLSelectElement, Props>(function NativeSelect(
  { className, wrapperClassName, size = "md", children, ...props },
  ref,
) {
  const sizes =
    size === "sm"
      ? "h-8 pl-2.5 pr-7 text-xs"
      : "h-9 pl-3 pr-8 text-sm";
  return (
    <div className={cn("relative inline-block w-full", wrapperClassName)}>
      <select
        ref={ref}
        {...props}
        className={cn(
          "appearance-none w-full bg-surface text-foreground border border-border rounded-md",
          "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60",
          "hover:border-foreground/30 transition-colors cursor-pointer",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          sizes,
          className,
        )}
        style={{ WebkitAppearance: "none", MozAppearance: "none", ...(props.style || {}) }}
      >
        {children}
      </select>
      <ChevronDown
        className={cn(
          "pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground",
          size === "sm" ? "size-3" : "size-3.5",
        )}
      />
    </div>
  );
});
