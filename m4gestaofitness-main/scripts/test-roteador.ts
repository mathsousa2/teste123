/**
 * Regressão do ROTEADOR do Orion.
 *
 *   bun run test:roteador
 *
 * >>> CUIDADO: CADA EXECUÇÃO COMPLETA GASTA DINHEIRO REAL DA CONTA DA OPENAI. <<<
 * São ~180 chamadas por rodada completa (ordem de grandeza: alguns dólares em
 * tokens de entrada, mesmo com cache). NÃO rode por reflexo, nem "só para
 * conferir": por padrão o script só chama a API para casos NOVOS, ALTERADOS ou
 * quando o prompt do roteador mudou (hash guardado em scripts/roteador.baseline.json).
 * Se nada mudou, ele termina em zero chamadas.
 *
 * Forçar a rodada completa (custa dinheiro): ROTEADOR_FORCAR=1 bun run test:roteador
 *
 * Roda o roteador DE VERDADE (mesmo prompt, mesmo modelo, mesmo catálogo)
 * contra os casos de `src/lib/finance/ia/__tests__/roteador.cases.ts`,
 * imprime uma tabela de acertos/erros e sai com código 1 se algum falhar.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  CASOS,
  CTX_TESTE,
  type CasoRoteador,
  type EsperaArg,
  type EsperaEscalar,
} from "../src/lib/finance/ia/__tests__/roteador.cases";
import { montarInstrucoesRoteador, textoDeMemoria } from "../src/lib/finance/ia/prompt";
import { escolherFerramenta } from "../src/lib/finance/ia/gateway.server";
import { specsPara, limparTextoDeUsuario } from "../src/lib/finance/ia/tools";

const CONCORRENCIA = 4;

/** Medição: troca o motor do roteador só nesta execução. Vazio = padrão do código. */
const MODELO_TESTE = process.env["MODELO_ROTEADOR_TESTE"] || undefined;
/** Fumaça: roda só N casos (índices ou filtro por texto separados por "|"). */
const FILTRO = process.env["CASOS_FILTRO"] || "";
/** Força a rodada completa, ignorando o baseline (gasta dinheiro). */
const FORCAR = !!process.env["ROTEADOR_FORCAR"] || process.argv.includes("--forcar");

const ARQ_BASELINE = new URL("./roteador.baseline.json", import.meta.url).pathname;

interface Baseline {
  promptHash: string;
  modelo: string;
  atualizadoEm: string;
  casos: Record<string, { promptHash: string; casoHash: string; decisao: string }>;
}

const USO_TOTAL = { entrada: 0, cache: 0, saida: 0 };

function sha(v: string) {
  return createHash("sha256").update(v).digest("hex").slice(0, 16);
}

/** Prompt do roteador montado (catálogo + alvos + regras), sem memória e com contexto fixo. */
function promptCanonico() {
  const specs = specsPara("admin");
  return montarInstrucoesRoteador({
    catalogo: specs.map((t) => `- ${t.nome}${t.argumentos}: ${t.descricao}`).join("\n"),
    memoria: "",
    contexto: { ...CTX_TESTE, hoje: "2026-07-15" },
  });
}

function lerBaseline(): Baseline | null {
  if (!existsSync(ARQ_BASELINE)) return null;
  try {
    return JSON.parse(readFileSync(ARQ_BASELINE, "utf8")) as Baseline;
  } catch {
    return null;
  }
}

function confereEscalar(k: string, v: EsperaEscalar, atual: unknown) {
  if (v instanceof RegExp) {
    if (typeof atual !== "string" || !v.test(atual)) return `${k}="${String(atual)}" ≠ ${v}`;
  } else if (typeof v === "number") {
    if (Number(atual) !== v) return `${k}=${String(atual)} ≠ ${v}`;
  } else if (typeof v === "boolean") {
    if (atual !== v) return `${k}=${String(atual)} ≠ ${String(v)}`;
  } else if (String(atual) !== v) {
    return `${k}="${String(atual)}" ≠ "${v}"`;
  }
  return "";
}

function confereArgs(
  esperado: Record<string, EsperaArg> | undefined,
  recebido: Record<string, unknown>,
) {
  if (!esperado) return { ok: true, motivo: "" };
  for (const [k, v] of Object.entries(esperado)) {
    const atual = recebido[k];
    if (Array.isArray(v)) {
      // lista de objetos (aportes/faixas): confere item a item, campo a campo
      if (!Array.isArray(atual) || atual.length < v.length) {
        return { ok: false, motivo: `${k}=${JSON.stringify(atual)} não tem ${v.length} item(ns)` };
      }
      for (let i = 0; i < v.length; i++) {
        const item = (atual[i] ?? {}) as Record<string, unknown>;
        for (const [ck, cv] of Object.entries(v[i])) {
          const erro = confereEscalar(`${k}[${i}].${ck}`, cv, item[ck]);
          if (erro) return { ok: false, motivo: erro };
        }
      }
      continue;
    }
    const erro = confereEscalar(k, v, atual);
    if (erro) return { ok: false, motivo: erro };
  }
  return { ok: true, motivo: "" };
}

async function rodar(caso: CasoRoteador) {
  const specs = specsPara("admin");
  const instrucoes = montarInstrucoesRoteador({
    catalogo: specs.map((t) => `- ${t.nome}${t.argumentos}: ${t.descricao}`).join("\n"),
    memoria: textoDeMemoria(caso.historico ?? [], limparTextoDeUsuario),
    contexto: { ...CTX_TESTE, hoje: "2026-07-15" },
  });
  const escolha = await escolherFerramenta(
    instrucoes,
    caso.pergunta,
    (u) => {
      if (u) {
        USO_TOTAL.entrada += u.entrada;
        USO_TOTAL.cache += u.cache;
        USO_TOTAL.saida += u.saida;
      }
    },
    MODELO_TESTE,
  );
  const primeira = escolha.chamadas[0] ?? null;
  const ferramenta = primeira?.ferramenta ?? null;
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(primeira?.argumentos || "{}") as Record<string, unknown>;
  } catch {
    /* argumentos inválidos = objeto vazio */
  }

  if (caso.espera.tipo && escolha.tipo !== caso.espera.tipo) {
    return { ok: false, detalhe: `tipo="${escolha.tipo}", esperava "${caso.espera.tipo}"` };
  }
  if (caso.espera.ferramenta === null) {
    return ferramenta === null
      ? { ok: true, detalhe: `sem ferramenta (tipo=${escolha.tipo})` }
      : { ok: false, detalhe: `escolheu ${ferramenta}, esperava nenhuma` };
  }
  const aceitas = [caso.espera.ferramenta, ...(caso.espera.alternativas ?? [])];
  if (ferramenta && aceitas.includes(ferramenta) && ferramenta !== caso.espera.ferramenta) {
    return { ok: true, detalhe: `${ferramenta} (alternativa aceita)` };
  }
  if (ferramenta !== caso.espera.ferramenta) {
    return {
      ok: false,
      detalhe: `escolheu ${ferramenta ?? "nenhuma"}, esperava ${caso.espera.ferramenta}`,
    };
  }
  const a = confereArgs(caso.espera.args, args);
  if (!a.ok) return { ok: false, detalhe: `${ferramenta} — ${a.motivo}` };
  if (caso.espera.segunda) {
    const seg = escolha.chamadas[1] ?? null;
    if (!seg)
      return {
        ok: false,
        detalhe: `só uma chamada; esperava também ${caso.espera.segunda.ferramenta}`,
      };
    if (seg.ferramenta !== caso.espera.segunda.ferramenta) {
      return {
        ok: false,
        detalhe: `2ª chamada ${seg.ferramenta}, esperava ${caso.espera.segunda.ferramenta}`,
      };
    }
    let args2: Record<string, unknown> = {};
    try {
      args2 = JSON.parse(seg.argumentos || "{}") as Record<string, unknown>;
    } catch {
      /* vazio */
    }
    const b = confereArgs(caso.espera.segunda.args, args2);
    if (!b.ok) return { ok: false, detalhe: `2ª chamada — ${b.motivo}` };
    return { ok: true, detalhe: `${ferramenta} x2` };
  }
  return a.ok
    ? { ok: true, detalhe: ferramenta }
    : { ok: false, detalhe: `${ferramenta} — ${a.motivo}` };
}

async function main() {
  if (!process.env["OPENAI_API_KEY"]) {
    console.error("OPENAI_API_KEY não está no ambiente — o roteador não pode ser testado.");
    process.exit(1);
  }
  const promptHash = sha(promptCanonico());
  const modelo = MODELO_TESTE ?? "(padrão do código)";
  const baseline = lerBaseline();
  const baseValida = baseline && baseline.modelo === modelo ? baseline : null;

  const selecionados = FILTRO
    ? CASOS.filter((c) => FILTRO.split("|").some((f) => c.pergunta.includes(f)))
    : CASOS;

  const hashDe = (c: CasoRoteador) => sha(JSON.stringify(c));
  // A mesma pergunta pode aparecer duas vezes com históricos diferentes: a chave leva o hash.
  const chaveDe = (c: CasoRoteador) => `${c.pergunta} :: ${hashDe(c)}`;

  const casos =
    FORCAR || FILTRO
      ? selecionados
      : selecionados.filter((c) => {
          const g = baseValida?.casos[chaveDe(c)];
          return !(g && g.promptHash === promptHash && g.casoHash === hashDe(c));
        });

  const pulados = selecionados.length - casos.length;
  console.log(`modelo do roteador: ${modelo} — prompt ${promptHash}`);
  if (!casos.length) {
    console.log(
      `nada mudou: ${pulados} caso(s) já aprovados com este prompt. Zero chamadas à OpenAI.`,
    );
    console.log("Para rodar tudo mesmo assim: ROTEADOR_FORCAR=1 bun run test:roteador");
    return;
  }
  console.log(
    `${casos.length} caso(s) a rodar${pulados ? `, ${pulados} pulado(s) pelo baseline` : ""} — chamadas pagas à OpenAI.\n`,
  );

  const resultados: { caso: CasoRoteador; ok: boolean; detalhe: string }[] = [];
  for (let i = 0; i < casos.length; i += CONCORRENCIA) {
    const lote = casos.slice(i, i + CONCORRENCIA);
    const saidas = await Promise.all(
      lote.map(async (c) => {
        try {
          const r = await rodar(c);
          return { caso: c, ...r };
        } catch (e) {
          return {
            caso: c,
            ok: false,
            detalhe: `erro: ${e instanceof Error ? e.message : String(e)}`,
          };
        }
      }),
    );
    for (const s of saidas) {
      resultados.push(s);
      console.log(
        `${s.ok ? "  ok  " : " FALHA"} | ${s.caso.pergunta.padEnd(60).slice(0, 60)} | ${s.detalhe}`,
      );
    }
  }
  console.log(
    `\nconsumo: entrada=${USO_TOTAL.entrada} cache=${USO_TOTAL.cache} saida=${USO_TOTAL.saida}`,
  );
  const falhas = resultados.filter((r) => !r.ok);
  console.log(
    `\n${resultados.length - falhas.length}/${resultados.length} casos rodados passaram${pulados ? ` (+${pulados} pulados)` : ""}.`,
  );

  // Guarda só o que passou: caso que falhou continua chamando a API na próxima vez.
  if (!FILTRO || FORCAR) {
    const casosGravados: Baseline["casos"] = {};
    if (baseValida) {
      for (const [k, v] of Object.entries(baseValida.casos)) {
        if (
          v.promptHash === promptHash &&
          CASOS.some((c) => chaveDe(c) === k && hashDe(c) === v.casoHash)
        ) {
          casosGravados[k] = v;
        }
      }
    }
    for (const r of resultados) {
      if (!r.ok) continue;
      casosGravados[chaveDe(r.caso)] = { promptHash, casoHash: hashDe(r.caso), decisao: r.detalhe };
    }
    const novo: Baseline = {
      promptHash,
      modelo,
      atualizadoEm: new Date().toISOString(),
      casos: Object.fromEntries(
        Object.entries(casosGravados).sort(([a], [b]) => a.localeCompare(b)),
      ),
    };
    writeFileSync(ARQ_BASELINE, `${JSON.stringify(novo, null, 2)}\n`);
    console.log(
      `baseline atualizado: ${Object.keys(novo.casos).length} caso(s) aprovados em ${ARQ_BASELINE}`,
    );
  }

  if (falhas.length) {
    console.log("\nFalhas:");
    for (const f of falhas) console.log(`- "${f.caso.pergunta}" → ${f.detalhe}`);
    process.exit(1);
  }
}

void main();
