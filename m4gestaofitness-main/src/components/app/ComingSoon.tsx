import { Construction } from "lucide-react";

export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24">
      <div className="size-12 rounded-full bg-primary/10 grid place-items-center text-primary mb-4">
        <Construction className="size-6" />
      </div>
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-md">
        Esta seção será entregue na <span className="text-foreground font-medium">{phase}</span> do projeto.
      </p>
    </div>
  );
}
