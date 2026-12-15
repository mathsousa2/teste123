import { useCallback, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { usePatioFoto } from "@/components/tools/patio/PatioFotos";
import type { Linha } from "@/lib/tools/patioAnalise";
import { baixarPng, type CabecalhoExport } from "@/lib/tools/patioExport";
import { getModoLogo } from "@/lib/marcas/modoLogo";
import { prefExportCodigo } from "@/lib/preferencias";

const TETO_ESPERA_MS = 6000;
const INTERVALO_MS = 150;

/** Pede e guarda as URLs assinadas das fotos, sem desenhar nada na tela. */
function ColetorFotos({
  linhas,
  onUrl,
}: {
  linhas: Linha[];
  onUrl: (chave: string, url: string) => void;
}) {
  return (
    <>
      {linhas.map((l) => (
        <UmaFoto
          key={l.item.equip_id}
          chave={l.item.equip_id}
          valor={l.equip?.photo_url ?? null}
          onUrl={onUrl}
        />
      ))}
    </>
  );
}

function UmaFoto({
  chave,
  valor,
  onUrl,
}: {
  chave: string;
  valor: string | null;
  onUrl: (chave: string, url: string) => void;
}) {
  const url = usePatioFoto(valor);
  useEffect(() => {
    if (url) onUrl(chave, url);
  }, [url, chave, onUrl]);
  return null;
}

/**
 * PNG do pátio COM as fotos. As URLs do bucket privado são assinadas em lote e
 * chegam de forma assíncrona: o `coletor` (renderize-o na tela) as solicita e
 * guarda, e `exportarPng` espera até 6 s por elas antes de desenhar.
 */
export function usePngComFotos(
  linhasConhecidas: Linha[],
  linhasOrfas: Linha[],
  cabecalho: CabecalhoExport,
) {
  const fotosRef = useRef<Map<string, string>>(new Map());
  const registrarFoto = useCallback((chave: string, url: string) => {
    fotosRef.current.set(chave, url);
  }, []);

  const linhasComFoto = useMemo(
    () => linhasConhecidas.filter((l) => !!l.equip?.photo_url),
    [linhasConhecidas],
  );

  const exportarPng = useCallback(async () => {
    const inicio = Date.now();
    // além das URLs deste lote, respeitamos as fotos ainda pendentes na tela
    const aindaPendente = () =>
      linhasComFoto.some((l) => !fotosRef.current.get(l.item.equip_id)) ||
      (typeof document !== "undefined" &&
        document.querySelectorAll('[data-foto="pendente"]').length > 0);

    while (Date.now() - inicio < TETO_ESPERA_MS && aindaPendente()) {
      await new Promise((r) => setTimeout(r, INTERVALO_MS));
    }
    await baixarPng(
      linhasConhecidas,
      cabecalho,
      linhasOrfas,
      (msg) => toast.error(msg),
      (l: Linha) => fotosRef.current.get(l.item.equip_id) ?? null,
      getModoLogo(),
      prefExportCodigo.get(),
    );
  }, [linhasComFoto, linhasConhecidas, linhasOrfas, cabecalho]);

  const coletor = <ColetorFotos linhas={linhasComFoto} onUrl={registrarFoto} />;

  return { coletor, exportarPng };
}
