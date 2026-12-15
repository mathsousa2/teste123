// O que chega da Meta (WhatsApp Cloud API) no webhook do assessor.
//
// A Meta assina o corpo CRU com o App Secret: `X-Hub-Signature-256: sha256=<hex>`.
// Sem assinatura válida o webhook recusa — nunca aceita sem verificar.

import { createHmac, timingSafeEqual } from "node:crypto";

export function assinaturaMetaValida(
  appSecret: string,
  corpoCru: string,
  cabecalho: string | null,
): boolean {
  if (!appSecret || !cabecalho) return false;
  const m = /^sha256=([0-9a-f]{64})$/i.exec(cabecalho.trim());
  if (!m) return false;
  const esperado = createHmac("sha256", appSecret).update(corpoCru, "utf8").digest();
  const recebido = Buffer.from(m[1], "hex");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export function soDigitos(telefone: string): string {
  return String(telefone ?? "").replace(/\D+/g, "");
}

/**
 * As formas sob as quais um celular brasileiro pode aparecer.
 *
 * ⚠️ A Meta entrega o `from` de muitos celulares do Brasil SEM o nono dígito
 * (55 + DDD + 8 dígitos), conforme o número foi registrado no WhatsApp. Quem
 * cadastrou "5511999998888" pode chegar como "551199998888". As duas formas
 * são a mesma pessoa.
 */
export function variantesTelefone(digitos: string): string[] {
  const d = soDigitos(digitos);
  if (d.startsWith("55") && d.length === 13 && d[4] === "9") {
    return [d, d.slice(0, 4) + d.slice(5)];
  }
  if (d.startsWith("55") && d.length === 12 && /[6-9]/.test(d[4])) {
    return [d, d.slice(0, 4) + "9" + d.slice(4)];
  }
  return [d];
}

export type MensagemRecebida = {
  /** id da Meta (`wamid.…`): a chave contra reentrega. */
  wamid: string;
  /** `from` exatamente como veio — é para ele que se responde. */
  de: string;
  /** "text", "button", "interactive", "audio", "image"… */
  tipo: string;
  /** O texto lido; `null` quando o tipo não tem texto (áudio, imagem…). */
  texto: string | null;
  /** Áudio: o id da mídia na Meta (baixa-se em dois passos) e o tipo informado. */
  midia: { id: string; mimeType: string | null } | null;
  instante: Date | null;
  /** O id do botão tocado (resposta a uma mensagem com botões, ou o payload do botão de um template). */
  botaoId?: string | null;
  /** O(s) cartão(ões) de contato compartilhado(s), já separados — o texto é o mesmo, para a IA ler. */
  cartoes?: Cartao[];
  /** A localização mandada pelo 📎 (o texto também a descreve, para a IA ler). */
  localizacao?: { latitude: number; longitude: number; nome: string | null; endereco: string | null };
  /** 08/12: a mensagem que a pessoa citou ao responder (deslizar → responder), pelo `wamid`. */
  respondeA?: string | null;
};

/** Um cartão de contato do WhatsApp, só com o que o Matheus IV usa: nome, telefones e e-mails. */
export type Cartao = { nome: string; telefones: string[]; emails: string[] };

/** Os cartões de uma mensagem do tipo `contacts`. Foto, endereço, aniversário e empresa ficam de fora. */
export function lerCartoes(contatos: unknown): Cartao[] {
  const lista = Array.isArray(contatos) ? contatos : [];
  return lista
    .map((c: any): Cartao => ({
      nome: String(c?.name?.formatted_name ?? [c?.name?.first_name, c?.name?.last_name].filter(Boolean).join(" ")).trim(),
      telefones: (Array.isArray(c?.phones) ? c.phones : [])
        .map((f: any) => String(f?.phone ?? (f?.wa_id ? `+${f.wa_id}` : "")).trim())
        .filter(Boolean),
      emails: (Array.isArray(c?.emails) ? c.emails : []).map((e: any) => String(e?.email ?? "").trim()).filter(Boolean),
    }))
    .filter((c) => c.nome || c.telefones.length || c.emails.length);
}

/**
 * O cartão de contato compartilhado no WhatsApp, em texto: «Cartão de contato:
 * João Silva, telefone +55 11 99999-8888». É assim que o dono passa ao Matheus IV o
 * número de uma pessoa de fora do M4, sem digitar.
 */
export function textoDoCartao(contatos: unknown): string | null {
  const partes = lerCartoes(contatos).map(
    (c) =>
      `${c.nome || "sem nome"}${c.telefones.length ? `, telefone ${c.telefones.join(" / ")}` : ", sem telefone"}` +
      (c.emails.length ? `, e-mail ${c.emails.join(" / ")}` : ""),
  );
  return partes.length ? `Cartão de contato: ${partes.join("; ")}` : null;
}

/**
 * Extrai as mensagens destinadas ao número do assessor. Mensagens de outros
 * números do mesmo app (o do Care, por exemplo) e os avisos de status
 * (entregue, lido) ficam de fora.
 */
export function extrairMensagens(payload: unknown, phoneNumberId: string): MensagemRecebida[] {
  const out: MensagemRecebida[] = [];
  const p = payload as any;
  if (!p || p.object !== "whatsapp_business_account" || !Array.isArray(p.entry)) return out;
  for (const entry of p.entry) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      if (change?.field !== "messages") continue;
      const value = change.value ?? {};
      if (String(value?.metadata?.phone_number_id ?? "") !== phoneNumberId) continue;
      for (const msg of Array.isArray(value.messages) ? value.messages : []) {
        if (!msg?.id || !msg?.from) continue;
        const tipo = String(msg.type ?? "desconhecido");
        let texto: string | null = null;
        if (tipo === "text") texto = msg.text?.body ?? null;
        else if (tipo === "button") texto = msg.button?.text ?? null;
        else if (tipo === "interactive") {
          texto = msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title ?? null;
        } else if (tipo === "contacts") texto = textoDoCartao(msg.contacts);
        const lat = Number(msg.location?.latitude);
        const lng = Number(msg.location?.longitude);
        const localizacao =
          tipo === "location" && Number.isFinite(lat) && Number.isFinite(lng)
            ? { latitude: lat, longitude: lng, nome: msg.location?.name ? String(msg.location.name) : null, endereco: msg.location?.address ? String(msg.location.address) : null }
            : null;
        if (localizacao) {
          const d = [localizacao.nome, localizacao.endereco].filter(Boolean).join(" — ");
          texto = `📍 Localização: ${d || `${lat.toFixed(6)},${lng.toFixed(6)}`}`;
        }
        const cartoes = tipo === "contacts" ? lerCartoes(msg.contacts) : [];
        const botaoId =
          tipo === "interactive"
            ? (msg.interactive?.button_reply?.id ?? msg.interactive?.list_reply?.id ?? null)
            : tipo === "button"
              ? (msg.button?.payload ?? null)
              : null;
        const ts = Number(msg.timestamp);
        const midia =
          tipo === "audio" && msg.audio?.id
            ? { id: String(msg.audio.id), mimeType: msg.audio.mime_type ? String(msg.audio.mime_type) : null }
            : null;
        out.push({
          wamid: String(msg.id),
          de: soDigitos(String(msg.from)),
          tipo,
          texto: typeof texto === "string" && texto.trim() !== "" ? texto : null,
          midia,
          instante: Number.isFinite(ts) && ts > 0 ? new Date(ts * 1000) : null,
          botaoId: typeof botaoId === "string" && botaoId ? botaoId : null,
          ...(cartoes.length ? { cartoes } : {}),
          ...(localizacao ? { localizacao } : {}),
          ...(msg.context?.id ? { respondeA: String(msg.context.id) } : {}),
        });
      }
    }
  }
  return out;
}
