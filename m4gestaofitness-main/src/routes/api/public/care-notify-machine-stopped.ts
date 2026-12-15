// Public webhook called by the database trigger `trg_care_machine_notify_stopped_*`
// via pg_net when a `care_machines` row transitions into status 'parado'.
//
// - Auth: shared bearer secret (`CARE_WEBHOOK_SECRET`).
// - Recipients: unit-level Care roles (gerente_unidade, lider, tecnico) plus all
//   gerente_geral (unit_id nulo), deduped.
// - Filter: users with `profiles.phone` receive WhatsApp. Phone verification
//   (`phone_verified_at`) is required only when OTP verification is enabled.
//   Only accounts with status 'approved' and not archived receive the message.
// - Idempotency: `care_wa_sent (user_id, kind, event_key)` unique key.
// - Never throws to the caller: pg_net is fire-and-forget; we always return 200.

import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import { sendWhatsAppTemplateRich } from "@/lib/messaging/whatsapp.server";

// Source of truth: src/lib/care/phone-verification.functions.ts
// PHONE_CODE_VERIFICATION_ENABLED. We mirror it here (rather than import) to
// avoid pulling createServerFn/requireSupabaseAuth machinery into this API route.
// When the Meta authentication template is approved and verification is turned
// on there, flip this to true so the recipient filter re-requires phone_verified_at.
const PHONE_CODE_VERIFICATION_ENABLED = false;

const TEMPLATE_NAME = "m4_maquina_parada";
const TEMPLATE_LANG = "pt_BR";
const KIND = "machine_stopped";
const BANNER_URL =
  "https://m4gestaofitness.com.br/wa/maquina-parada-banner.png";

function verifyAuth(req: Request): boolean {
  const expected = process.env.CARE_WEBHOOK_SECRET;
  if (!expected) return false;
  const header = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!m) return false;
  const got = Buffer.from(m[1]);
  const exp = Buffer.from(expected);
  if (got.length !== exp.length) return false;
  return timingSafeEqual(got, exp);
}

export const Route = createFileRoute("/api/public/care-notify-machine-stopped")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!verifyAuth(request)) {
          return new Response("unauthorized", { status: 401 });
        }
        let payload: { machine_id?: string; event_key?: string };
        try {
          payload = (await request.json()) as any;
        } catch {
          return new Response("bad request", { status: 400 });
        }
        const machineId = payload?.machine_id;
        if (!machineId) return new Response("missing machine_id", { status: 400 });

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const admin = supabaseAdmin as any;

          // 1) Machine + unit + product
          const { data: machine, error: mErr } = await admin
            .from("care_machines")
            .select("id, seq_number, unit_id, product_id, status, updated_at")
            .eq("id", machineId)
            .maybeSingle();
          if (mErr || !machine) {
            console.error("[wa-stopped] machine lookup failed", mErr);
            return new Response("ok", { status: 200 });
          }
          if (machine.status !== "parado") {
            // status flipped back before we got here
            return new Response("ok", { status: 200 });
          }

          // Stable event key: prefer the one from the trigger; when absent,
          // derive from machine state (not the clock) so retries dedupe.
          const eventKey =
            payload?.event_key ||
            `${machineId}:${machine.updated_at ?? "sem-data"}`;


          const [{ data: unit }, { data: product }] = await Promise.all([
            admin.from("care_units").select("id, code, name").eq("id", machine.unit_id).maybeSingle(),
            admin.from("care_products").select("id, name").eq("id", machine.product_id).maybeSingle(),
          ]);

          const unitName = unit?.name ?? "—";
          const unitCode = (unit?.code ?? "UN").toUpperCase();
          const seq = String(machine.seq_number ?? 0).padStart(3, "0");
          const machineCode = `${unitCode}-MAQ-${seq}`;
          const productName = product?.name ?? "—";

          // 2) Reporter: most recent occurrence for this machine, open/in-progress
          let reporterName = "—";
          const { data: occ } = await admin
            .from("care_occurrences")
            .select("reported_by")
            .eq("machine_id", machineId)
            .is("deleted_at", null)
            .in("status", ["aberta", "avaliacao", "execucao"])
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          const reporterId: string | null = occ?.reported_by ?? null;
          if (reporterId) {
            const { data: prof } = await admin
              .from("profiles")
              .select("display_name")
              .eq("id", reporterId)
              .maybeSingle();
            if (prof?.display_name) reporterName = prof.display_name;
          }

          // 3) Recipients: unit-level Care roles (gerente_unidade, lider, tecnico)
          //    plus all gerente_geral (unit_id nulo), deduped.
          const userIds = new Set<string>();
          const [unitRolesRes, ggRolesRes] = await Promise.all([
            admin
              .from("care_user_roles")
              .select("user_id")
              .eq("unit_id", machine.unit_id)
              .in("role", ["gerente_unidade", "lider", "tecnico"]),
            admin
              .from("care_user_roles")
              .select("user_id")
              .eq("role", "gerente_geral"),
          ]);
          (unitRolesRes.data ?? []).forEach((r: any) => r?.user_id && userIds.add(r.user_id));
          (ggRolesRes.data ?? []).forEach((r: any) => r?.user_id && userIds.add(r.user_id));
          if (userIds.size === 0) return new Response("ok", { status: 200 });

          // 4) Filter: phone required; phone_verified_at only when OTP verification is enabled;
          //    only accounts with status 'approved' and not archived receive the message
          //    (the admin key bypasses RLS, so RLS blocks on pending/denied/archived don't apply here).
          const ids = [...userIds];
          const { data: profs } = await admin
            .from("profiles")
            .select("id, phone, phone_verified_at, status, archived_at")
            .in("id", ids);
          const eligible = (profs ?? []).filter(
            (p: any) =>
              p?.phone &&
              (!PHONE_CODE_VERIFICATION_ENABLED || p?.phone_verified_at) &&
              p?.status === "approved" &&
              !p?.archived_at,
          ) as Array<{ id: string; phone: string }>;
          if (eligible.length === 0) return new Response("ok", { status: 200 });

          // 5) Idempotency check
          const { data: already } = await admin
            .from("care_wa_sent")
            .select("user_id")
            .eq("kind", KIND)
            .eq("event_key", eventKey)
            .in(
              "user_id",
              eligible.map((e) => e.id),
            );
          const done = new Set<string>((already ?? []).map((r: any) => r.user_id));
          const toSend = eligible.filter((e) => !done.has(e.id));

          // 6) Send + record per user
          // NEW template shape: header image + body ({{1}}=unit, {{2}}=product,
          // {{3}}=seq "015", {{4}}=reporter) + URL button suffix = full code.
          const bodyParams = [unitName, productName, seq, reporterName];
          await Promise.all(
            toSend.map(async (u) => {
              const digits = String(u.phone || "").replace(/\D+/g, "");
              try {
                const res = await sendWhatsAppTemplateRich(
                  u.phone,
                  TEMPLATE_NAME,
                  TEMPLATE_LANG,
                  {
                    headerImageUrl: BANNER_URL,
                    bodyParams,
                    urlButtonParam: machineCode,
                  },
                );
                // Debug log: always record raw Meta response per recipient
                try {
                  await admin.from("care_wa_debug").insert({
                    context: "machine_stopped",
                    phone: digits,
                    http_status: (res as any).status ?? null,
                    ok: res.ok,
                    response: (res as any).body ?? null,
                  });
                } catch (dbgErr) {
                  console.error("[wa-stopped] debug log failed", dbgErr);
                }
                if (!res.ok) {
                  console.error("[wa-stopped] send failed", { user_id: u.id, error: res.error });
                  return; // don't mark as sent so retry is possible on next transition
                }
                const ins = await admin.from("care_wa_sent").insert({
                  machine_id: machineId,
                  user_id: u.id,
                  kind: KIND,
                  event_key: eventKey,
                });
                if (ins.error && ins.error.code !== "23505") {
                  console.error("[wa-stopped] mark sent failed", ins.error);
                }
              } catch (e) {
                console.error("[wa-stopped] per-user error", e);
                try {
                  await admin.from("care_wa_debug").insert({
                    context: "machine_stopped",
                    phone: digits,
                    http_status: null,
                    ok: false,
                    response: { exception: String(e) },
                  });
                } catch {}
              }
            }),
          );

          return new Response("ok", { status: 200 });
        } catch (e) {
          console.error("[wa-stopped] handler error", e);
          // still 200 to avoid pg_net retries hammering us; failure is logged
          return new Response("ok", { status: 200 });
        }
      },
    },
  },
});
