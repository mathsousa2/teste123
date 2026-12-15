import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { X, Upload, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { NativeSelect } from "@/components/app/NativeSelect";
import { LegalMark } from "@/components/legal/LegalMark";
import { ACORDO_ACENTO, ACORDO_BOTAO, ACORDO_COR_TEXTO } from "@/lib/legal/marca";
import { buscarCadeiaVivaPorExtra } from "@/lib/legal/contratosQuery";
import { listEstadoPorExtra } from "@/lib/legal/contratos.functions";
import { fichaDaSubcategoria, type SubcategoriaAcordo } from "@/lib/legal/categorias";
import {
  blocoEstadoCadeia, caminhoDaCadeia, textoAreaSoltar, caminhoDocumento, caminhoPesquisavel, expiraEmISO, linkLeituraValido, SEGUNDOS_LINK_LEITURA, ehConflitoOrdem, ehDuplicado, ehViolacaoUnica, fichaComPendencia, fmtBytes,
  mensagemSePrincipalDuplicado, mensagemSePosicaoDuplicada, papelPadrao, podeEnviar, podeEnviarArquivo, proximaOrdemDe, recusaDoArquivo, sha256Hex,
  PERFIL_FICHA, PAPEL_LABEL, POSICOES, POSICAO_LABEL, TIPOS_IMOVEL, TIPO_IMOVEL_LABEL,
  type EstadoContrato, type PapelDoc, type PerfilContrato, type PosicaoContrato, type TipoImovel,
} from "@/lib/legal/upload";

interface Escolhido {
  uid: number;
  file: File;
  papel: PapelDoc;
  /** null enquanto o SHA-256 está sendo calculado. */
  sha: string | null;
  /** já existe na cadeia — fica visível na lista, mas não é enviado. */
  duplicado: boolean;
  /** o SHA-256 não pôde ser calculado — fica visível, mas nunca é enviado. */
  erroSha?: boolean;
}

let proximoUid = 1;

/**
 * Para onde o documento vai — tudo o que o painel precisa saber, e nada além.
 *
 * Antes isto se chamava `CadastroResumo` e era, literalmente, um cadastro do
 * Finance: `extraId` obrigatório e a categoria deduzida do `kind`. Isso deixava
 * o painel incapaz de abrir do lado do M4 Acordo, onde a cadeia pode não ter
 * cadastro nenhum — franquia, imóvel próprio, unidade sem lançamento.
 *
 * ⭐ A regra do projeto: o que muda entre os dois lados vira CAMPO, não `if`
 * dentro do componente.
 */
export interface DestinoDaCadeia {
  /** A unidade. Existe dos dois lados — do Finance vem do cadastro, do Legal vem da URL. */
  unitId: string;
  /** O nome da unidade, para o cabeçalho e para as mensagens de erro. */
  unidade: string;
  /**
   * A categoria da cadeia. `null` quando quem chamou não soube dizer — hoje é
   * o caso do `kind` do Finance que não casa com nenhuma categoria. O painel
   * já sabe se defender disso e continua se defendendo do mesmo jeito.
   */
  perfil: PerfilContrato | null;
  /**
   * A subcategoria do Acordo (0198), quando quem chamou é a árvore do Acordo. Com ela a ficha sai da subcategoria
   * (genérica quando o tipo não tem ficha própria) e o contrato é gravado com ela — inclusive SEM tipo de leitura,
   * quando a subcategoria ainda não tem leitor (0199). Do Finance não vem: o gatilho deduz do perfil.
   */
  subcategoria?: SubcategoriaAcordo;
  /**
   * O cadastro do Finance, quando existe. 🔴 `null` numa cadeia avulsa — e é
   * este `null` que desliga a busca da cadeia viva e o crachá de estado, porque
   * os dois são indexados por `extra_id` e sem ele não há o que procurar.
   * ⚠️ «Não tem cadastro» é diferente de «não achei o cadastro»: o primeiro é
   * `null` aqui; o segundo seria uma falha, e falha não vira `null`.
   */
  extraId: string | null;
  /**
   * O imóvel da unidade a que o contrato novo fica ligado (`legal_contratos.imovel_id`, 0207) — vem da linha
   * do imóvel na Locação/IPTU do Acordo. Ausente = o contrato nasce sem imóvel, como antes.
   */
  imovel?: { id: string; nome: string; uso: string };
  /** O título da cadeia. Do Finance é o `label` do cadastro. */
  titulo: string;
  /** A segunda linha do cabeçalho. Vazia quando não há cadastro para resumir. */
  vigencia: string;
  /** A terceira. Vazia pelo mesmo motivo. */
  valor: string;
  /**
   * A cadeia onde gravar, quando quem chamou já sabe qual é — a tela da ficha
   * sabe, porque o id está na URL. Com ele o painel NÃO procura e NÃO cria:
   * acrescenta documento à cadeia que recebeu.
   *
   * 🔴 É o que faltava para uma cadeia avulsa poder receber um segundo
   * documento. Sem `extra_id` o painel sempre inseria outra cadeia.
   */
  contratoId?: string | null;
}

/**
 * Primeira fatia: guarda o documento e põe na fila. Não lê nada — quem lê é o
 * worker externo, que procura `legal_documentos.ocr_status = 'pendente'`.
 */
export function ImportarContratoPanel({
  destino, onClose, onEnviado,
}: {
  destino: DestinoDaCadeia;
  onClose: () => void;
  onEnviado: () => void;
}) {
  const [arquivos, setArquivos] = useState<Escolhido[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [temContratoVivo, setTemContratoVivo] = useState(false);
  const [cadeiaTemPrincipal, setCadeiaTemPrincipal] = useState(false);
  const [conferindoCadeia, setConferindoCadeia] = useState(true);
  const [confirmouSemPrincipal, setConfirmouSemPrincipal] = useState(false);
  const [estadoCadeia, setEstadoCadeia] = useState<EstadoContrato | null>(null);
  const [docsNaCadeia, setDocsNaCadeia] = useState(0);
  const [posicao, setPosicao] = useState<PosicaoContrato | "">("");
  // Vindo de um imóvel, o tipo já sai dele (academia/estacionamento); o resto continua escolha da pessoa.
  const [tipo, setTipo] = useState<TipoImovel | "">(
    destino.imovel && (TIPOS_IMOVEL as readonly string[]).includes(destino.imovel.uso) ? (destino.imovel.uso as TipoImovel) : "",
  );
  const [descricao, setDescricao] = useState("");
  const [titulo, setTitulo] = useState("");
  const shasDaCadeia = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const fetchEstados = useServerFn(listEstadoPorExtra);

  // A categoria vem pronta de quem chamou: o Finance deduz do `kind`, o Legal
  // pergunta. O painel não decide mais isso.
  const perfil = destino.perfil;
  /**
   * A cadeia não tem cadastro do Finance. Não é um modo do painel — é a
   * leitura de um campo que o L80 já criou como `string | null`. Tudo que muda
   * abaixo muda por causa DESTE valor, e está escrito aqui em cima para poder
   * ser lido de uma vez.
   */
  const semCadastro = destino.extraId === null;
  /** Qual dos três caminhos este painel vai usar para achar a cadeia. */
  const caminho = caminhoDaCadeia(destino);
  const ficha = destino.subcategoria ? fichaDaSubcategoria(destino.subcategoria) : perfil ? PERFIL_FICHA[perfil] : null;
  /**
   * A ficha usada pelas regras de papel. Sem categoria o painel não aceita
   * arquivo nem envia, então este valor existe para o TypeScript e nenhum
   * caminho de tela o alcança.
   */
  const fichaPapeis = ficha ?? PERFIL_FICHA.locacao;

  useEffect(() => {
    let cancelado = false;
    setConferindoCadeia(true);
    setTemContratoVivo(false);
    setCadeiaTemPrincipal(false);
    setEstadoCadeia(null);
    setDocsNaCadeia(0);
    setArquivos([]);
    setConfirmouSemPrincipal(false);
    setPosicao("");
    setTipo("");
    setDescricao("");
    setTitulo("");
    shasDaCadeia.current = new Set();
    (async () => {
      // Sem cadastro não há cadeia viva a encontrar nem crachá de estado: os
      // dois são indexados por `extra_id`. Toda cadeia avulsa nasce nova.
      // A cadeia veio pronta: não há o que procurar. Carrega os documentos dela
      // para o hash de duplicata e para o papel padrão, e `vivo: true` faz o
      // painel parar de perguntar classificação — a cadeia já foi classificada
      // quando nasceu.
      // ⚠️ `estado: null` de propósito: o crachá de estado é indexado por
      // `extra_id`, e uma cadeia avulsa não tem nenhum.
      if (caminho === "dada") {
        const docsRes = await supabase
          .from("legal_documentos")
          .select("papel, sha256, principal")
          .eq("contrato_id", destino.contratoId!);
        if (docsRes.error) throw new Error(docsRes.error.message);
        const docs = (docsRes.data ?? []) as Array<{ papel: string; sha256: string | null; principal: boolean }>;
        return { vivo: true, principal: docs.some((d) => d.principal), docs, estado: null };
      }
      if (semCadastro) {
        return { vivo: false, principal: false, docs: [] as Array<{ papel: string; sha256: string | null; principal: boolean }>, estado: null };
      }
      const cadeia = await buscarCadeiaVivaPorExtra(supabase, destino.extraId!);
      if (!cadeia?.id) return { vivo: false, principal: false, docs: [] as Array<{ papel: string; sha256: string | null; principal: boolean }>, estado: null };
      const [docsRes, estados] = await Promise.all([
        supabase.from("legal_documentos").select("papel, sha256, principal").eq("contrato_id", cadeia.id),
        fetchEstados({ data: { unitId: destino.unitId } }).catch(() => ({}) as Record<string, EstadoContrato>),
      ]);
      if (docsRes.error) throw new Error(docsRes.error.message);
      const docs = (docsRes.data ?? []) as Array<{ papel: string; sha256: string | null; principal: boolean }>;
      return {
        vivo: true,
        principal: docs.some((d) => d.principal),
        docs,
        estado: (estados as Record<string, EstadoContrato>)[destino.extraId!] ?? null,
      };
    })()
      .then(({ vivo, principal, docs, estado }) => {
        if (cancelado) return;
        setTemContratoVivo(vivo);
        setCadeiaTemPrincipal(principal);
        setDocsNaCadeia(docs.length);
        setEstadoCadeia(estado);
        shasDaCadeia.current = new Set(docs.map((d) => d.sha256).filter((x): x is string => !!x));
      })
      .catch((e) => {
        if (!cancelado) {
          setTemContratoVivo(false);
          setCadeiaTemPrincipal(false);
          setEstadoCadeia(null);
          toast.error(e instanceof Error ? `Falha ao conferir a cadeia existente: ${e.message}` : "Falha ao conferir a cadeia existente");
        }
      })
      .finally(() => {
        if (!cancelado) setConferindoCadeia(false);
      });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destino.extraId, destino.unitId, destino.contratoId, caminho, semCadastro]);

  function adicionar(lista: FileList | File[]) {
    if (conferindoCadeia) return;
    const novos: Escolhido[] = [];
    for (const file of Array.from(lista)) {
      const recusa = recusaDoArquivo(file);
      if (recusa) {
        toast.error(`${file.name}: ${recusa}`);
        continue;
      }
      novos.push({
        uid: proximoUid++,
        file,
        papel: papelPadrao(arquivos.length + novos.length, temContratoVivo, fichaPapeis),
        sha: null,
        duplicado: false,
      });
    }
    if (!novos.length) return;
    setArquivos((prev) => [...prev, ...novos]);
    void conferirSha(novos);
  }

  /**
   * Calcula o SHA-256 assim que o arquivo entra na lista e compara com o que a
   * cadeia já tem. Um arquivo por vez, com folga entre eles: 86 MB travariam a
   * tela se tudo fosse calculado de uma vez.
   */
  async function conferirSha(novos: Escolhido[]) {
    for (const item of novos) {
      try {
        const sha = await sha256Hex(await item.file.arrayBuffer());
        const duplicado = shasDaCadeia.current.has(sha);
        setArquivos((prev) => prev.map((x) => (x.uid === item.uid ? { ...x, sha, duplicado } : x)));
      } catch {
        // Sem hash não há como conferir duplicata nem preencher a coluna:
        // o arquivo fica na lista, marcado, e fora do envio.
        setArquivos((prev) => prev.map((x) => (x.uid === item.uid ? { ...x, sha: null, duplicado: false, erroSha: true } : x)));
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /** Depois do envio: liga ou desliga `pendencias.sem_contrato_principal`. */
  async function gravarPendencia(contratoId: string, semPrincipal: boolean) {
    const { data, error } = await supabase
      .from("legal_contratos")
      .select("ficha")
      .eq("id", contratoId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const ficha = fichaComPendencia(data?.ficha, semPrincipal);
    const up = await supabase.from("legal_contratos").update({ ficha: ficha as never }).eq("id", contratoId);
    if (up.error) throw new Error(up.error.message);
  }

  async function buscarOuCriarContrato(): Promise<{ id: string; criadoAgora: boolean }> {
    // 🔴 `criadoAgora: false` é o que impede o rollback de apagar uma cadeia
    // que já existia. Os dois `delete` do `enviar()` só rodam quando este
    // valor é `true`.
    if (caminho === "dada") return { id: destino.contratoId!, criadoAgora: false };

    // Cadeia avulsa nunca reaproveita: não há `extra_id` por onde procurar.
    if (!semCadastro) {
      const existente = await buscarCadeiaVivaPorExtra(supabase, destino.extraId!);
      if (existente?.id) return { id: existente.id, criadoAgora: false };
    }

    const { data: contrato, error } = await supabase
      .from("legal_contratos")
      .insert({
        unit_id: destino.unitId,
        extra_id: destino.extraId,
        perfil: destino.subcategoria ? perfil : perfil!,
        ...(destino.subcategoria ? { subcategoria: destino.subcategoria.key } : {}),
        posicao: ficha && ficha.usaPosicao ? (posicao as PosicaoContrato) : null,
        tipo: ficha && ficha.usaTipo ? (tipo as TipoImovel) : null,
        descricao: ficha && ficha.usaTipo && tipo === "outro" ? descricao.trim() : null,
        status: "recebido",
        titulo: semCadastro ? titulo.trim() : destino.titulo,
        // A coluna ainda não está nos tipos gerados (0207).
        ...(destino.imovel ? ({ imovel_id: destino.imovel.id } as unknown as Record<string, never>) : {}),
      })
      .select("id")
      .single();

    if (!error) return { id: contrato.id, criadoAgora: true };
    const erroPosicao = mensagemSePosicaoDuplicada(
      error,
      posicao ? POSICAO_LABEL[posicao] : "",
      ficha ? ficha.label : "",
      destino.unidade,
    );
    if (erroPosicao) throw new Error(erroPosicao);
    if (!ehViolacaoUnica(error)) throw new Error(error.message);

    // Sem cadastro não há segunda cadeia a encontrar: o erro sobe como está.
    if (!semCadastro) {
      const criadaPorOutroEnvio = await buscarCadeiaVivaPorExtra(supabase, destino.extraId!);
      if (criadaPorOutroEnvio?.id) return { id: criadaPorOutroEnvio.id, criadoAgora: false };
    }
    throw new Error(error.message);
  }

  async function proximaOrdem(contratoId: string): Promise<number> {
    const { data: ultimoDoc, error } = await supabase
      .from("legal_documentos")
      .select("ordem")
      .eq("contrato_id", contratoId)
      .order("ordem", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return proximaOrdemDe(ultimoDoc?.ordem);
  }

  function mover(i: number, delta: number) {
    setArquivos((prev) => {
      const j = i + delta;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      const [item] = copia.splice(i, 1);
      copia.splice(j, 0, item);
      return copia;
    });
  }

  async function enviar() {
    const enviaveis = arquivos.filter(podeEnviarArquivo);
    const semPrincipal = !cadeiaTemPrincipal && !podeEnviar(enviaveis.map((a) => a.papel), fichaPapeis.papelPrincipal);
    if (enviaveis.length === 0 || conferindoCadeia) return;
    if (semPrincipal && !confirmouSemPrincipal) return;
    setEnviando(true);
    let subidos: string[] = [];
    const documentosInseridos: string[] = [];
    const papeisInseridos: PapelDoc[] = [];
    let contratoId: string | null = null;
    let contratoCriadoAgora = false;
    let duplicados = 0;
    let inseridos = 0;
    try {
      const contrato = await buscarOuCriarContrato();
      contratoId = contrato.id;
      contratoCriadoAgora = contrato.criadoAgora;

      let ordemBase = await proximaOrdem(contratoId);

      for (let i = 0; i < enviaveis.length; i++) {
        const { file, papel } = enviaveis[i];
        const sha = enviaveis[i].sha!;

        const { data: repetido, error: erroRepetido } = await supabase
          .from("legal_documentos")
          .select("id")
          .eq("contrato_id", contratoId)
          .eq("sha256", sha)
          .maybeSingle();
        if (erroRepetido) throw new Error(`${file.name}: ${erroRepetido.message}`);
        if (repetido?.id) {
          duplicados++;
          toast.error(`${file.name}: Este arquivo já foi enviado`);
          continue;
        }

        let gravado = false;
        for (let tentativa = 0; tentativa < 2 && !gravado; tentativa++) {
          const ordem = ordemBase;
          const path = caminhoDocumento(contratoId, ordem, file.name);
          const up = await supabase.storage
            .from("legal-contratos")
            .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
          if (up.error) throw new Error(`${file.name}: ${up.error.message}`);
          subidos.push(path);

          // upload → link → insert. O worker pergunta a fila a cada 30s: um
          // documento gravado sem link é lido por ele e falha na hora.
          const { data: assinado, error: erroUrl } = await supabase.storage
            .from("legal-contratos")
            .createSignedUrl(path, SEGUNDOS_LINK_LEITURA);
          if (erroUrl || !linkLeituraValido(assinado?.signedUrl)) {
            const rm = await supabase.storage.from("legal-contratos").remove([path]);
            if (!rm.error) subidos = subidos.filter((p) => p !== path);
            throw new Error(`${file.name}: não consegui gerar o link de leitura`);
          }

          // Leitor v2: link de ENVIO para a cópia pesquisável que o leitor monta. Falhar aqui
          // não impede o envio — o leitor só não guarda a cópia (e diz isso no log dele).
          const destinoPesq = caminhoPesquisavel(path);
          const envio = await supabase.storage
            .from("legal-contratos")
            .createSignedUploadUrl(destinoPesq, { upsert: true });

          const ins = await supabase.from("legal_documentos").insert({
            contrato_id: contratoId,
            papel,
            principal: papel === fichaPapeis.papelPrincipal,
            ordem,
            nome_arquivo: file.name,
            storage_path: path,
            bytes: file.size,
            sha256: sha,
            ocr_status: "pendente",
            url_leitura: assinado!.signedUrl,
            url_expira_em: expiraEmISO(),
            url_envio_pesquisavel: envio.data?.signedUrl ?? null,
            caminho_pesquisavel: envio.data?.signedUrl ? destinoPesq : null,
          }).select("id").single();

          if (ins.error) {
            const rm = await supabase.storage.from("legal-contratos").remove([path]);
            const arquivoSolto = !!rm.error;
            if (!arquivoSolto) subidos = subidos.filter((p) => p !== path);
            // O erro original do banco é a mensagem principal; a falha do
            // rollback entra como acréscimo, nunca no lugar dela.
            const comRollback = (base: string) =>
              arquivoSolto
                ? `${base}. Além disso, não consegui desfazer o upload — há um arquivo solto no armazenamento.`
                : base;

            if (ehDuplicado(ins.error)) {
              duplicados++;
              toast.error(comRollback(`${file.name}: Este arquivo já foi enviado`));
              gravado = true;
              continue;
            }

            if (tentativa === 0 && ehConflitoOrdem(ins.error)) {
              ordemBase = await proximaOrdem(contratoId);
              continue;
            }

            const erroContratoPrincipal = mensagemSePrincipalDuplicado(ins.error, fichaPapeis);
            if (erroContratoPrincipal) throw new Error(comRollback(erroContratoPrincipal));

            throw new Error(comRollback(`${file.name}: ${ins.error.message}`));
          }
          documentosInseridos.push(ins.data.id);
          papeisInseridos.push(papel);
          inseridos++;
          ordemBase = ordem + 1;
          gravado = true;
        }
      }

      if (inseridos === 0) {
        const rollbackErros: string[] = [];
        if (contratoCriadoAgora && contratoId) {
          const del = await supabase.from("legal_contratos").delete().eq("id", contratoId);
          if (del.error) rollbackErros.push(`contrato: ${del.error.message}`);
        }
        const msg = duplicados === 1 ? "Este arquivo já foi enviado" : "Todos os arquivos já foram enviados";
        toast.error(`${msg}.${rollbackErros.length ? ` Falha ao desfazer: ${rollbackErros.join("; ")}` : ""}`);
        return;
      }

      setTemContratoVivo(true);

      // Cadeia sem o documento principal da categoria fica marcada; a chegada
      // dele limpa a pendência.
      const inseriuPrincipal = podeEnviar(papeisInseridos, fichaPapeis.papelPrincipal);
      try {
        if (inseriuPrincipal && !cadeiaTemPrincipal) await gravarPendencia(contratoId, false);
        else if (!cadeiaTemPrincipal) await gravarPendencia(contratoId, true);
      } catch (e) {
        toast.warning(`Documentos enviados, mas não consegui atualizar a situação da cadeia: ${e instanceof Error ? e.message : "falha"}`);
      }
      if (inseriuPrincipal) setCadeiaTemPrincipal(true);

      toast.success(
        `${inseridos} ${inseridos === 1 ? "documento" : "documentos"} na fila. A leitura roda em segundo plano — leva cerca de 20 segundos por página, e avisamos quando terminar. Você pode fechar a tela.`,
      );
      if (duplicados) toast.info(`${duplicados} ${duplicados === 1 ? "arquivo repetido foi ignorado" : "arquivos repetidos foram ignorados"}.`);
      onEnviado();
      onClose();
    } catch (e) {
      const rollbackErros: string[] = [];
      if (subidos.length) {
        const rm = await supabase.storage.from("legal-contratos").remove(subidos);
        if (rm.error) rollbackErros.push(`arquivos: ${rm.error.message}`);
      }
      if (documentosInseridos.length) {
        const delDocs = await supabase.from("legal_documentos").delete().in("id", documentosInseridos);
        if (delDocs.error) rollbackErros.push(`documentos: ${delDocs.error.message}`);
      }
      if (contratoCriadoAgora && contratoId) {
        const delContrato = await supabase.from("legal_contratos").delete().eq("id", contratoId);
        if (delContrato.error) rollbackErros.push(`contrato: ${delContrato.error.message}`);
      }
      toast.error(
        `Nada foi enviado. ${e instanceof Error ? e.message : "Falha no envio"}${rollbackErros.length ? ` Falha ao desfazer: ${rollbackErros.join("; ")}` : ""}`,
      );
    } finally {
      setEnviando(false);
    }
  }

  const perguntaClassificacao = !!ficha && !temContratoVivo && !conferindoCadeia;
  const faltaPosicao = perguntaClassificacao && ficha!.usaPosicao && !posicao;
  const faltaTipo = perguntaClassificacao && ficha!.usaTipo && !tipo;
  const faltaDescricao = perguntaClassificacao && ficha!.usaTipo && tipo === "outro" && descricao.trim().length < 3;
  const faltaTitulo = perguntaClassificacao && semCadastro && titulo.trim().length < 3;
  const fichaIncompleta = faltaTitulo || faltaPosicao || faltaTipo || faltaDescricao;

  const enviaveis = arquivos.filter(podeEnviarArquivo);
  const conferindoArquivo = arquivos.some((a) => a.sha === null && !a.erroSha);
  const semEnviaveis = arquivos.length > 0 && !conferindoArquivo && enviaveis.length === 0;
  const temDuplicadoBloqueado = arquivos.some((a) => a.duplicado);
  const temErroShaBloqueado = arquivos.some((a) => a.erroSha);
  const mensagemSemEnviaveis = semEnviaveis
    ? temDuplicadoBloqueado && !temErroShaBloqueado
      ? "todos os arquivos já foram enviados"
      : temErroShaBloqueado && !temDuplicadoBloqueado
        ? "não consegui conferir nenhum dos arquivos — tente de novo"
        : "nenhum arquivo pode ser enviado"
    : null;
  const temPapelContrato = podeEnviar(enviaveis.map((a) => a.papel), fichaPapeis.papelPrincipal);
  const ficaraSemPrincipal = enviaveis.length > 0 && !cadeiaTemPrincipal && !temPapelContrato;
  const podeEscolherArquivo = !conferindoCadeia && !enviando && !!ficha;
  const bloco = temContratoVivo ? blocoEstadoCadeia(estadoCadeia, docsNaCadeia) : null;
  const liberado = enviaveis.length > 0 && !enviando && !conferindoCadeia && !conferindoArquivo
    && !!ficha && !fichaIncompleta
    && (!ficaraSemPrincipal || confirmouSemPrincipal);

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <LegalMark size={26} />
          <h3 className="font-display text-base font-semibold">
            Enviar documento · via <span className="m4-cor-modulo" style={ACORDO_COR_TEXTO}>M4 Acordo</span>
          </h3>
        </div>
        <button onClick={onClose} className="p-1.5 rounded hover:bg-accent"><X className="size-4" /></button>
      </div>

      <div className="rounded-lg border border-border bg-background px-3 py-2 text-[12px] space-y-0.5">
        {/* «Cadeia nova» só faz sentido enquanto ela ainda não existe. Numa
            cadeia dada o nome vem pronto de quem chamou. */}
        <div className="font-medium">
          {caminho === "nova" ? (titulo.trim() || "Cadeia nova") : destino.titulo}
        </div>
        <div className="text-muted-foreground">
          {destino.unidade}
          {destino.imovel && <> · imóvel {destino.imovel.nome}</>}
          {destino.vigencia && <> · {destino.vigencia}</>}
          {destino.valor && <> · <span className="font-mono text-foreground">{destino.valor}</span></>}
          {ficha && <> · {ficha.label}</>}
        </div>
      </div>

      {!ficha && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning">
          Este tipo de cadastro ainda não tem categoria no M4 Acordo.
        </div>
      )}

      {perguntaClassificacao && (semCadastro || ficha!.usaPosicao || ficha!.usaTipo) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {semCadastro && (
            <label className="space-y-1 text-[11px] text-muted-foreground sm:col-span-2">
              <span>Título</span>
              <input
                value={titulo}
                onChange={(ev) => setTitulo(ev.target.value)}
                placeholder="como esta cadeia se chama"
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
              />
            </label>
          )}
          {ficha!.usaPosicao && (
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Posição</span>
              <NativeSelect
                value={posicao}
                onChange={(ev) => setPosicao(ev.target.value as PosicaoContrato | "")}
                size="sm"
              >
                <option value="">escolha…</option>
                {POSICOES.map((p) => (
                  <option key={p} value={p}>{POSICAO_LABEL[p]}</option>
                ))}
              </NativeSelect>
            </label>
          )}
          {ficha!.usaTipo && (
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Tipo do imóvel</span>
              <NativeSelect
                value={tipo}
                onChange={(ev) => setTipo(ev.target.value as TipoImovel | "")}
                size="sm"
              >
                <option value="">escolha…</option>
                {TIPOS_IMOVEL.map((t) => (
                  <option key={t} value={t}>{TIPO_IMOVEL_LABEL[t]}</option>
                ))}
              </NativeSelect>
            </label>
          )}
          {ficha!.usaTipo && tipo === "outro" && (
            <label className="space-y-1 text-[11px] text-muted-foreground sm:col-span-2">
              <span>Descrição</span>
              <input
                value={descricao}
                onChange={(ev) => setDescricao(ev.target.value)}
                placeholder="o que é este imóvel"
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
              />
            </label>
          )}
        </div>
      )}

      {bloco && (
        <div
          className="m4-cor-modulo rounded-lg border border-border bg-muted px-3 py-2 text-[12px] space-y-0.5"
          style={ACORDO_COR_TEXTO}
        >
          <div className="font-medium">{bloco.titulo}</div>
          <div className="flex flex-wrap items-center gap-1.5 opacity-90">
            {bloco.detalhe && <span>{bloco.detalhe}</span>}
            {bloco.detalhe && bloco.comLink && <span aria-hidden>·</span>}
            {bloco.comLink && (
              <Link to="/acordo/contratos" className="underline underline-offset-2">abrir no M4 Acordo</Link>
            )}
          </div>
        </div>
      )}

      <div
        onDragOver={(ev) => { ev.preventDefault(); if (podeEscolherArquivo) setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(ev) => { ev.preventDefault(); setArrastando(false); if (podeEscolherArquivo) adicionar(ev.dataTransfer.files); }}
        onClick={() => { if (podeEscolherArquivo) inputRef.current?.click(); }}
        aria-disabled={!podeEscolherArquivo}
        className={`rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground ${podeEscolherArquivo ? "cursor-pointer hover:bg-accent/30" : "cursor-not-allowed opacity-60"}${arrastando && podeEscolherArquivo ? " m4-cor-modulo" : ""}`}
        style={arrastando && podeEscolherArquivo ? { ...ACORDO_COR_TEXTO, borderColor: ACORDO_ACENTO } : undefined}
      >
        <Upload className="size-5 mx-auto mb-1.5" />
        {conferindoCadeia ? "conferindo se este cadastro já tem contrato…" : textoAreaSoltar(temContratoVivo)}
        <div className="text-[11px] mt-1 opacity-80">PDF, JPG ou PNG · até 100 MB por arquivo</div>
        <input
          ref={inputRef} type="file" multiple accept="application/pdf,image/jpeg,image/png"
          className="hidden" disabled={!podeEscolherArquivo}
          onChange={(ev) => { if (ev.target.files) adicionar(ev.target.files); ev.target.value = ""; }}
        />
      </div>

      {arquivos.length > 0 && (
        <div className="rounded-lg border border-border divide-y divide-border/40" aria-live="polite">
          {arquivos.map((a, i) => (
            <div key={a.uid} className="flex items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] truncate">{a.file.name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {a.sha === null && !a.erroSha ? "conferindo…" : fmtBytes(a.file.size)}
                  {a.duplicado && <span className="ml-2 text-warning">já enviado</span>}
                  {a.erroSha && <span className="ml-2 text-warning">não consegui conferir este arquivo</span>}
                </div>
              </div>
              <NativeSelect
                value={a.papel}
                onChange={(ev) => {
                  const papel = ev.target.value as PapelDoc;
                  setArquivos((prev) => prev.map((x) => (x.uid === a.uid ? { ...x, papel } : x)));
                }}
                size="sm"
                wrapperClassName="w-[110px]"

              >
                {fichaPapeis.papeis.map((p) => (
                  <option key={p} value={p}>{PAPEL_LABEL[p]}</option>
                ))}
              </NativeSelect>
              <button onClick={() => mover(i, -1)} disabled={i === 0} title="Subir"
                className="p-1 rounded hover:bg-accent disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
              <button onClick={() => mover(i, 1)} disabled={i === arquivos.length - 1} title="Descer"
                className="p-1 rounded hover:bg-accent disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
              <button onClick={() => setArquivos((prev) => prev.filter((x) => x.uid !== a.uid))} title="Remover"
                className="p-1 rounded hover:bg-accent text-warning"><Trash2 className="size-3.5" /></button>
            </div>
          ))}
        </div>
      )}

      {ficaraSemPrincipal && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 space-y-2">
          <div className="text-[11px] text-warning">
            Nenhum arquivo marcado como {PAPEL_LABEL[fichaPapeis.papelPrincipal]}. A cadeia vai ficar registrada como{" "}
            <span className="font-medium">sem documento principal</span> até ele ser enviado.
          </div>
          <label className="flex items-center gap-2 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmouSemPrincipal}
              onChange={(ev) => setConfirmouSemPrincipal(ev.target.checked)}
              className="size-3.5 accent-[var(--primary)]"
            />
            Enviar assim mesmo
          </label>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {mensagemSemEnviaveis && (
          <span className="text-[11px] text-warning mr-auto">{mensagemSemEnviaveis}</span>
        )}
        <button onClick={onClose} className="px-3 py-1.5 text-xs rounded-md border border-border hover:bg-accent">Cancelar</button>
        <button
          onClick={() => void enviar()} disabled={!liberado}
          className="px-3 py-1.5 text-xs font-medium rounded-md disabled:opacity-40"
          style={ACORDO_BOTAO}
        >
          {enviando ? "Enviando…" : "Enviar para leitura"}
        </button>
      </div>
    </div>
  );
}
