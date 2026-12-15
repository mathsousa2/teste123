import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { imoveisParaContas } from "@/lib/m4/imoveis.functions";

/**
 * Locação e IPTU do Contas escolhem o imóvel cadastrado na página da unidade (0207; Gustavo 10/12:
 * «o imóvel é cadastrado da página da unidade e já reflete no contas»). O nome do imóvel vira o rótulo.
 *
 * Três situações, e a tela distingue (§3): a lista falhou → «não sei», texto livre continua;
 * a unidade não tem imóvel → «não tem», texto livre + onde cadastrar; tem → escolher.
 */
export function EscolhaImovel({
  unitId,
  imovelId,
  rotulo,
  onEscolher,
  placeholder,
}: {
  unitId: string;
  imovelId: string | null;
  rotulo: string;
  onEscolher: (imovelId: string | null, nome: string) => void;
  placeholder?: string;
}) {
  const ler = useServerFn(imoveisParaContas);
  const q = useQuery({ queryKey: ["imoveisParaContas", unitId], queryFn: () => ler({ data: { unitId } }), enabled: !!unitId, retry: false, staleTime: 0 });
  const classe = "w-full bg-surface border border-border rounded-md px-3 py-2 text-sm";
  const livre = (
    <input type="text" value={rotulo} onChange={(e) => onEscolher(null, e.target.value)} placeholder={placeholder} className={classe} />
  );

  if (q.isLoading) return <input type="text" value={rotulo} disabled className={classe} aria-busy="true" />;
  if (q.isError || !q.data)
    return (
      <div className="space-y-1">
        {livre}
        <p className="text-[11px] text-muted-foreground">Não consegui ler os imóveis da unidade; o nome fica como escrito.</p>
      </div>
    );
  if (q.data.length === 0)
    return (
      <div className="space-y-1">
        {livre}
        <p className="text-[11px] text-muted-foreground">
          Esta unidade não tem imóvel cadastrado. Cadastre em{" "}
          <Link to="/configuracoes" search={{ item: "unidades" } as never} className="underline font-semibold text-foreground">
            Configurações › Unidades › Imóveis
          </Link>
          .
        </p>
      </div>
    );

  const atual = imovelId && q.data.some((i) => i.id === imovelId) ? imovelId : "";
  return (
    <select
      value={atual}
      onChange={(e) => {
        const i = q.data.find((x) => x.id === e.target.value);
        if (i) onEscolher(i.id, i.nome);
      }}
      className={classe}
    >
      <option value="" disabled>
        {rotulo && !atual ? `${rotulo} — escolha o imóvel` : "Escolha o imóvel"}
      </option>
      {q.data.map((i) => (
        <option key={i.id} value={i.id}>
          {i.nome}
        </option>
      ))}
    </select>
  );
}
