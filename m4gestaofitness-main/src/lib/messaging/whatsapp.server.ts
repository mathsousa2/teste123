// Server-only WhatsApp sender via Meta Cloud API (Graph API).
// Generic transport: not tied to Care. Any module (Care, Finance, ...) can
// import it. Never import from client code — the `.server.ts` extension
// blocks it.
//
// IMPORTANT: Free-form text messages (`sendWhatsAppText`) only work inside
// the 24h customer-service window (after the user has messaged us). To
// INITIATE a conversation you MUST use an approved template via
// `sendWhatsAppTemplate`.

export type SendResult =
  | { ok: true; status?: number; body?: any }
  | { ok: false; error: string; status?: number; body?: any };

const GRAPH_VERSION = "v21.0";

/**
 * Which of our numbers sends. Omitted = the default number (Care, ...).
 * The assessor has its own number in the same WhatsApp Business Account, so
 * the same token sends from both.
 */
export type SendFrom = {
  phoneNumberId?: string;
  /** Reply quoting this incoming message (`context.message_id`). */
  replyTo?: string;
};

function getConfig(from?: SendFrom):
  | { ok: true; token: string; phoneNumberId: string }
  | { ok: false; error: string } {
  const token = process.env.META_WA_TOKEN;
  const phoneNumberId = from?.phoneNumberId ?? process.env.META_WA_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.error("[whatsapp] missing META_WA_* secrets");
    return { ok: false, error: "whatsapp_not_configured" };
  }
  return { ok: true, token, phoneNumberId };
}

export type MediaResult =
  | { ok: true; bytes: Uint8Array; mimeType: string | null }
  | { ok: false; error: string };

/**
 * Download a media file a user sent us (voice note, image...). Two steps, both
 * with the bearer token: GET /{media-id} returns a short-lived URL (~5 min) and
 * the size; GET that URL returns the bytes. Only the token is needed — media
 * ids are per WhatsApp Business Account, not per phone number.
 */
export async function downloadWhatsAppMedia(
  mediaId: string,
  maxBytes = 16 * 1024 * 1024,
): Promise<MediaResult> {
  const token = process.env.META_WA_TOKEN;
  if (!token) return { ok: false, error: "whatsapp_not_configured" };
  const auth = { Authorization: `Bearer ${token}` };
  try {
    const metaRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(mediaId)}`,
      { headers: auth },
    );
    const meta: any = await metaRes.json().catch(() => null);
    if (!metaRes.ok || !meta?.url) {
      return { ok: false, error: `media_lookup_${metaRes.status}` };
    }
    if (Number(meta.file_size) > maxBytes) return { ok: false, error: "media_too_large" };
    const fileRes = await fetch(meta.url, { headers: auth });
    if (!fileRes.ok) return { ok: false, error: `media_download_${fileRes.status}` };
    const bytes = new Uint8Array(await fileRes.arrayBuffer());
    if (bytes.length > maxBytes) return { ok: false, error: "media_too_large" };
    return { ok: true, bytes, mimeType: meta.mime_type ?? fileRes.headers.get("content-type") };
  } catch (e) {
    console.error("[whatsapp] media download failed", e);
    return { ok: false, error: "network_error" };
  }
}

function toDigits(phoneE164: string): string {
  return String(phoneE164 || "").replace(/\D+/g, "");
}

async function postGraph(body: unknown, from?: SendFrom): Promise<SendResult> {
  const cfg = getConfig(from);
  if (!cfg.ok) return { ok: false, error: cfg.error };
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${cfg.phoneNumberId}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify(from?.replyTo && body && typeof body === "object" ? { ...(body as object), context: { message_id: from.replyTo } } : body),
    });
    // Always try to parse the response body as JSON (fall back to text)
    let parsed: any = null;
    const raw = await res.text().catch(() => "");
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { raw };
      }
    }
    if (!res.ok) {
      const e = parsed?.error ?? {};
      const detail = `code=${e.code ?? "?"} subcode=${e.error_subcode ?? "?"} type=${e.type ?? "?"} msg=${String(e.message ?? "").slice(0, 300)}`;
      console.error("[whatsapp] graph error", res.status, detail);
      return { ok: false, error: `graph_${res.status}`, status: res.status, body: parsed };
    }
    return { ok: true, status: res.status, body: parsed };
  } catch (e) {
    console.error("[whatsapp] fetch failed", e);
    return { ok: false, error: "network_error" };
  }
}

/**
 * Send an approved WhatsApp template. Required to INITIATE a conversation
 * (outside the 24h window).
 *
 * @param phoneE164 phone in E.164 (e.g. "+5511999998888"); non-digits stripped.
 * @param templateName Meta-approved template name.
 * @param languageCode BCP-47 language tag as registered on the template (e.g. "pt_BR").
 * @param bodyParams Positional text params for the template body ({{1}}, {{2}}...).
 *                    If empty, the `components` array is omitted entirely.
 */
export async function sendWhatsAppTemplate(
  phoneE164: string,
  templateName: string,
  languageCode: string,
  bodyParams: string[] = [],
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };

  const template: Record<string, unknown> = {
    name: templateName,
    language: { code: languageCode },
  };
  if (bodyParams.length > 0) {
    template.components = [
      {
        type: "body",
        parameters: bodyParams.map((text) => ({ type: "text", text })),
      },
    ];
  }
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "template",
      template,
    },
    from,
  );
}

/**
 * Send an approved WhatsApp AUTHENTICATION template (Meta "Authentication"
 * category, with the built-in "copy code" button).
 *
 * Difference vs `sendWhatsAppTemplate`:
 * - `sendWhatsAppTemplate` = Utility / Marketing categories. Only body params.
 * - `sendWhatsAppAuthTemplate` = Authentication category. Meta requires the
 *    code to appear TWICE: once in the body ({{1}}) and once in the copy-code
 *    button component. `sub_type` is "url" and `index` is the string "0"
 *    (Meta's documented format for the copy-code button).
 */
export async function sendWhatsAppAuthTemplate(
  phoneE164: string,
  templateName: string,
  languageCode: string,
  code: string,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };

  return postGraph({
    messaging_product: "whatsapp",
    to: digits,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        {
          type: "body",
          parameters: [{ type: "text", text: code }],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: code }],
        },
      ],
    },
  });
}

/**
 * Mark an incoming message as read AND show «typing…» to the sender (Cloud
 * API typing indicator). WhatsApp hides it when we reply or after ~25 s.
 * Best effort: a failure only means no indicator.
 */
export async function sendWhatsAppTyping(messageId: string, from?: SendFrom): Promise<SendResult> {
  if (!messageId) return { ok: false, error: "message_id_missing" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      status: "read",
      message_id: messageId,
      typing_indicator: { type: "text" },
    },
    from,
  );
}

/** React to an incoming message with an emoji (only inside the 24h window). */
export async function sendWhatsAppReaction(phoneE164: string, messageId: string, emoji: string, from?: SendFrom): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    { messaging_product: "whatsapp", recipient_type: "individual", to: digits, type: "reaction", reaction: { message_id: messageId, emoji } },
    { phoneNumberId: from?.phoneNumberId },
  );
}

/** A text with ONE button that opens a URL (interactive `cta_url`; label ≤ 20 chars, body ≤ 1024). */
export async function sendWhatsAppCtaUrl(
  phoneE164: string,
  body: string,
  label: string,
  url: string,
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: digits,
      type: "interactive",
      interactive: {
        type: "cta_url",
        body: { text: body.slice(0, 1024) },
        action: { name: "cta_url", parameters: { display_text: label.slice(0, 20), url } },
      },
    },
    from,
  );
}

/** A map pin (the phone offers to open it in Maps, Google Maps or Waze). */
export async function sendWhatsAppLocation(
  phoneE164: string,
  loc: { latitude: number; longitude: number; name?: string; address?: string },
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph({ messaging_product: "whatsapp", recipient_type: "individual", to: digits, type: "location", location: loc }, from);
}

/**
 * A document (PDF, spreadsheet…) by public or signed link — Meta downloads it
 * from `link` and shows `filename`. Only inside the 24h window.
 */
export async function sendWhatsAppDocument(
  phoneE164: string,
  doc: { link: string; filename: string; caption?: string },
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph({ messaging_product: "whatsapp", recipient_type: "individual", to: digits, type: "document", document: doc }, from);
}

/** An image (PNG/JPEG) by public or signed link. Only inside the 24h window. */
export async function sendWhatsAppImage(
  phoneE164: string,
  img: { link: string; caption?: string },
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph({ messaging_product: "whatsapp", recipient_type: "individual", to: digits, type: "image", image: img }, from);
}

/**
 * Send a free-form WhatsApp text message.
 *
 * NOTE: Only works within the 24h customer-service window (i.e. after the
 * user has messaged our number). To INITIATE contact use
 * `sendWhatsAppTemplate` with an approved template.
 */
export async function sendWhatsAppText(
  phoneE164: string,
  message: string,
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "text",
      text: { body: message },
    },
    from,
  );
}

/**
 * Send an approved WhatsApp template that includes an IMAGE header, a body
 * with positional text params, and a URL button whose dynamic URL suffix is
 * a single text param.
 *
 * Shape (Meta WhatsApp Cloud API):
 *   components: [
 *     { type: "header", parameters: [{ type: "image", image: { link } }] },
 *     { type: "body",   parameters: [{ type: "text", text }...] },
 *     { type: "button", sub_type: "url", index: "0",
 *       parameters: [{ type: "text", text: urlSuffix }] },
 *   ]
 *
 * Any of the three components can be omitted by passing null/empty.
 */
export async function sendWhatsAppTemplateRich(
  phoneE164: string,
  templateName: string,
  languageCode: string,
  opts: {
    headerImageUrl?: string | null;
    bodyParams?: string[];
    urlButtonParam?: string | null;
  },
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };

  const components: Array<Record<string, unknown>> = [];
  if (opts.headerImageUrl) {
    components.push({
      type: "header",
      parameters: [{ type: "image", image: { link: opts.headerImageUrl } }],
    });
  }
  if (opts.bodyParams && opts.bodyParams.length > 0) {
    components.push({
      type: "body",
      parameters: opts.bodyParams.map((text) => ({ type: "text", text })),
    });
  }
  if (opts.urlButtonParam) {
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: opts.urlButtonParam }],
    });
  }

  const template: Record<string, unknown> = {
    name: templateName,
    language: { code: languageCode },
  };
  if (components.length > 0) template.components = components;

  return postGraph({
    messaging_product: "whatsapp",
    to: digits,
    type: "template",
    template,
  });
}

/**
 * Send an interactive message with up to 3 reply buttons (free-form: only
 * within the 24h window). Button titles are capped at 20 characters by Meta.
 */
export async function sendWhatsAppButtons(
  phoneE164: string,
  body: string,
  buttons: { id: string; title: string }[],
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: body.slice(0, 1024) },
        action: {
          buttons: buttons.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) } })),
        },
      },
    },
    from,
  );
}

/**
 * Send an interactive LIST message (free-form: only within the 24h window):
 * one button opens a sheet with up to 10 rows. Meta caps: button 20 chars,
 * row title 24, row description 72, section title 24. The tapped row comes
 * back as `interactive.list_reply.id`.
 */
export async function sendWhatsAppList(
  phoneE164: string,
  body: string,
  button: string,
  sections: { title: string; rows: { id: string; title: string; description?: string }[] }[],
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: body.slice(0, 1024) },
        action: {
          button: button.slice(0, 20),
          sections: sections.map((s) => ({
            title: s.title.slice(0, 24),
            rows: s.rows.slice(0, 10).map((r) => ({
              id: r.id.slice(0, 200),
              title: r.title.slice(0, 24),
              ...(r.description ? { description: r.description.slice(0, 72) } : {}),
            })),
          })),
        },
      },
    },
    from,
  );
}

/**
 * Send an approved template whose buttons are QUICK REPLIES, setting each
 * button's payload at send time (Meta returns it as `button.payload` when
 * tapped). `payloads[i]` goes to the template's button i, in order.
 */
export async function sendWhatsAppTemplateQuickReplies(
  phoneE164: string,
  templateName: string,
  languageCode: string,
  bodyParams: string[],
  payloads: string[],
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  const components: Array<Record<string, unknown>> = [];
  if (bodyParams.length > 0) components.push({ type: "body", parameters: bodyParams.map((text) => ({ type: "text", text })) });
  payloads.forEach((payload, i) =>
    components.push({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload }] }),
  );
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "template",
      template: { name: templateName, language: { code: languageCode }, components },
    },
    from,
  );
}

/**
 * Send an approved template whose buttons are URL buttons with a dynamic
 * suffix: `urlSuffixes[i]` is appended by Meta to button i's fixed base URL
 * (the template's `{{1}}`). Pass the suffix already URL-encoded.
 */
export async function sendWhatsAppTemplateUrlButtons(
  phoneE164: string,
  templateName: string,
  languageCode: string,
  bodyParams: string[],
  urlSuffixes: string[],
  from?: SendFrom,
): Promise<SendResult> {
  const digits = toDigits(phoneE164);
  if (!digits) return { ok: false, error: "phone_invalid" };
  return postGraph(
    {
      messaging_product: "whatsapp",
      to: digits,
      type: "template",
      template: { name: templateName, language: { code: languageCode }, components: componentesComUrl(bodyParams, urlSuffixes) },
    },
    from,
  );
}

/** The `components` of a template send with body params and URL-button suffixes (pure; tested). */
export function componentesComUrl(bodyParams: string[], urlSuffixes: string[]): Array<Record<string, unknown>> {
  const components: Array<Record<string, unknown>> = [];
  if (bodyParams.length > 0) components.push({ type: "body", parameters: bodyParams.map((text) => ({ type: "text", text })) });
  urlSuffixes.forEach((text, i) => components.push({ type: "button", sub_type: "url", index: String(i), parameters: [{ type: "text", text }] }));
  return components;
}

/** The phone number shown to users for a phone number id (e.g. "+55 11 99999-8888"), or null. */
export async function getWhatsAppDisplayNumber(from?: SendFrom): Promise<string | null> {
  const cfg = getConfig(from);
  if (!cfg.ok) return null;
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(cfg.phoneNumberId)}?fields=display_phone_number`,
      { headers: { Authorization: `Bearer ${cfg.token}` } },
    );
    if (!res.ok) return null;
    const j: any = await res.json().catch(() => null);
    return j?.display_phone_number ? String(j.display_phone_number) : null;
  } catch {
    return null;
  }
}
