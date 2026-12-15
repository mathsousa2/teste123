// As APIs do Google dos conectores do app (06/12): Contatos (People), Tarefas,
// Gmail, Drive e Planilhas — por `fetch`, com o token da conta da PESSOA
// (`pedirGoogle`). Sem SDK, como a agenda.
//
// Ler é feito na hora. Escrever (criar tarefa, mandar e-mail, mexer em
// planilha) só é chamado por `nucleo.ts` depois do «sim».

import { pedirGoogle } from "./google.server";
import type {
  ArquivoDrive,
  ContatoGoogle,
  EmailCompleto,
  EmailResumo,
  PlanilhaLida,
  ServicosGoogle,
  TarefaGoogle,
} from "./ferramentas-google";
import { montarEmailCru, textoDoCorpoGmail } from "./ferramentas-google";

const PEOPLE = "https://people.googleapis.com/v1";
const TASKS = "https://tasks.googleapis.com/tasks/v1";
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";
const DRIVE = "https://www.googleapis.com/drive/v3";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

const LIMITE_TEXTO = 8_000;
const LIMITE_BYTES_ARQUIVO = 1_000_000;

/** O People pede uma busca vazia antes («warmup»), para atualizar o cache. Uma por conta a cada 10 min. */
const aquecidas = new Map<string, number>();

const enc = encodeURIComponent;

/** Aspas e barra escapadas para a busca do Drive (`name contains '…'`). */
export function escaparBuscaDrive(t: string): string {
  return t.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function cabecalho(msg: any, nome: string): string {
  const h = ((msg?.payload?.headers ?? []) as any[]).find(
    (x) => String(x?.name).toLowerCase() === nome.toLowerCase(),
  );
  return h?.value ? String(h.value) : "";
}

export function servicosGoogle(conta: string): ServicosGoogle {
  const g = (metodo: string, url: string, corpo?: unknown, texto = false) =>
    pedirGoogle(conta, metodo, url, corpo, texto);

  return {
    async buscarContatos(busca) {
      const mascara = "names,emailAddresses,phoneNumbers,organizations";
      if ((aquecidas.get(conta) ?? 0) < Date.now() - 10 * 60_000) {
        await g("GET", `${PEOPLE}/people:searchContacts?query=&readMask=names`).catch(() => null);
        aquecidas.set(conta, Date.now());
      }
      const json = await g(
        "GET",
        `${PEOPLE}/people:searchContacts?query=${enc(busca)}&pageSize=10&readMask=${mascara}`,
      );
      return ((json?.results ?? []) as any[]).map((r): ContatoGoogle => {
        const p = r?.person ?? {};
        return {
          nome: String(p.names?.[0]?.displayName ?? ""),
          emails: ((p.emailAddresses ?? []) as any[]).map((e) => String(e.value)).filter(Boolean),
          telefones: ((p.phoneNumbers ?? []) as any[])
            .map((t) => String(t.canonicalForm ?? t.value))
            .filter(Boolean),
          empresa: p.organizations?.[0]?.name ? String(p.organizations[0].name) : null,
        };
      });
    },

    async listarTarefas() {
      const listas = await g("GET", `${TASKS}/users/@me/lists?maxResults=10`);
      const todas: TarefaGoogle[] = [];
      for (const l of ((listas?.items ?? []) as any[]).slice(0, 5)) {
        const json = await g(
          "GET",
          `${TASKS}/lists/${enc(l.id)}/tasks?showCompleted=false&showHidden=false&maxResults=50`,
        );
        for (const t of (json?.items ?? []) as any[]) {
          if (!t?.title) continue;
          todas.push({
            lista: String(l.title ?? ""),
            titulo: String(t.title),
            data: t.due ? String(t.due).slice(0, 10) : null,
            notas: t.notes ? String(t.notes).slice(0, 300) : null,
          });
        }
      }
      return todas;
    },

    async criarTarefa(t) {
      await g("POST", `${TASKS}/lists/@default/tasks`, {
        title: t.titulo,
        notes: t.notas ?? undefined,
        // A API de Tarefas só usa a DATA do `due` (a hora é descartada).
        due: t.data ? `${t.data}T00:00:00.000Z` : undefined,
      });
    },

    async buscarEmails(consulta, max) {
      const lista = await g("GET", `${GMAIL}/messages?maxResults=${max}&q=${enc(consulta)}`);
      const res: EmailResumo[] = [];
      for (const m of (lista?.messages ?? []) as any[]) {
        const msg = await g(
          "GET",
          `${GMAIL}/messages/${enc(m.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        );
        res.push({
          id: String(msg.id),
          de: cabecalho(msg, "From"),
          assunto: cabecalho(msg, "Subject"),
          data: cabecalho(msg, "Date"),
          trecho: String(msg.snippet ?? ""),
          naoLido: ((msg.labelIds ?? []) as string[]).includes("UNREAD"),
        });
      }
      return res;
    },

    async lerEmail(id) {
      let msg: any;
      try {
        msg = await g("GET", `${GMAIL}/messages/${enc(id)}?format=full`);
      } catch (e: any) {
        if (e?.status === 404 || e?.status === 400) return null;
        throw e;
      }
      const email: EmailCompleto = {
        id: String(msg.id),
        threadId: String(msg.threadId),
        messageId: cabecalho(msg, "Message-ID") || null,
        de: cabecalho(msg, "From"),
        para: cabecalho(msg, "To"),
        assunto: cabecalho(msg, "Subject"),
        data: cabecalho(msg, "Date"),
        texto: textoDoCorpoGmail(msg.payload).slice(0, LIMITE_TEXTO),
      };
      return email;
    },

    async enviarEmail(e) {
      const raw = montarEmailCru(e);
      const json = await g("POST", `${GMAIL}/messages/send`, {
        raw,
        ...(e.responderA ? { threadId: e.responderA.threadId } : {}),
      });
      return { id: String(json?.id ?? "") };
    },

    async buscarArquivos(busca) {
      const b = escaparBuscaDrive(busca);
      const q = `(name contains '${b}' or fullText contains '${b}') and trashed = false`;
      const campos = "files(id,name,mimeType,modifiedTime,webViewLink)";
      const json = await g(
        "GET",
        `${DRIVE}/files?q=${enc(q)}&pageSize=10&fields=${enc(campos)}&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      );
      return ((json?.files ?? []) as any[]).map(
        (f): ArquivoDrive => ({
          id: String(f.id),
          nome: String(f.name ?? ""),
          tipo: String(f.mimeType ?? ""),
          alterado: f.modifiedTime ? String(f.modifiedTime).slice(0, 10) : null,
          link: f.webViewLink ? String(f.webViewLink) : null,
        }),
      );
    },

    async lerArquivo(id) {
      const meta = await g(
        "GET",
        `${DRIVE}/files/${enc(id)}?fields=id,name,mimeType,size,webViewLink&supportsAllDrives=true`,
      );
      const tipo = String(meta?.mimeType ?? "");
      const base = {
        nome: String(meta?.name ?? ""),
        tipo,
        link: meta?.webViewLink ? String(meta.webViewLink) : null,
      };
      const exportar: Record<string, string> = {
        "application/vnd.google-apps.document": "text/plain",
        "application/vnd.google-apps.presentation": "text/plain",
        "application/vnd.google-apps.spreadsheet": "text/csv",
      };
      let texto: string | null = null;
      if (exportar[tipo]) {
        texto = String(
          await g(
            "GET",
            `${DRIVE}/files/${enc(id)}/export?mimeType=${enc(exportar[tipo])}`,
            undefined,
            true,
          ),
        );
      } else if (
        (tipo.startsWith("text/") || tipo === "application/json") &&
        Number(meta?.size ?? 0) <= LIMITE_BYTES_ARQUIVO
      ) {
        texto = String(
          await g(
            "GET",
            `${DRIVE}/files/${enc(id)}?alt=media&supportsAllDrives=true`,
            undefined,
            true,
          ),
        );
      }
      return { ...base, texto: texto == null ? null : texto.slice(0, LIMITE_TEXTO) };
    },

    async lerPlanilha(id, intervalo) {
      const meta = await g(
        "GET",
        `${SHEETS}/${enc(id)}?fields=${enc("properties.title,sheets.properties.title")}`,
      );
      const abas = ((meta?.sheets ?? []) as any[])
        .map((s) => String(s?.properties?.title ?? ""))
        .filter(Boolean);
      const faixa = intervalo ?? (abas[0] ? `'${abas[0].replace(/'/g, "''")}'!A1:Z200` : "A1:Z200");
      const json = await g("GET", `${SHEETS}/${enc(id)}/values/${enc(faixa)}`);
      const linhas = ((json?.values ?? []) as any[][])
        .slice(0, 200)
        .map((l) => l.slice(0, 26).map((c) => String(c ?? "")));
      const r: PlanilhaLida = {
        titulo: String(meta?.properties?.title ?? ""),
        abas,
        intervalo: String(json?.range ?? faixa),
        linhas,
      };
      return r;
    },

    async escreverPlanilha(p) {
      const q = "valueInputOption=USER_ENTERED";
      const url =
        p.modo === "acrescentar"
          ? `${SHEETS}/${enc(p.planilhaId)}/values/${enc(p.intervalo)}:append?${q}&insertDataOption=INSERT_ROWS`
          : `${SHEETS}/${enc(p.planilhaId)}/values/${enc(p.intervalo)}?${q}`;
      const json = await g(p.modo === "acrescentar" ? "POST" : "PUT", url, { values: p.linhas });
      return {
        intervalo: String(json?.updates?.updatedRange ?? json?.updatedRange ?? p.intervalo),
      };
    },
  };
}
