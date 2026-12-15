// Estudo de ponto — no servidor. As funções regiao_* do banco só aceitam service_role
// (revogadas de anon/authenticated); quem entrou chega a elas por aqui.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { EnderecoAchado, Estudo } from "./estudoPonto";

// Área coberta: o estado de São Paulo (retângulo que o contém; regiao_estudo recusa o que cair fora).
const LAT = { min: -25.4, max: -19.7 };
const LON = { min: -53.2, max: -44.1 };

export const buscarEndereco = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ texto: z.string().trim().min(3).max(160) }).parse(i))
  .handler(async ({ data }): Promise<EnderecoAchado[]> => {
    // Grande SP: cadastro do IPTU (capital) + CNEFE endereço a endereço; resto do estado: CNEFE compacto, uma linha por rua (0158)
    const [gsp, estado] = await Promise.all([
      (supabaseAdmin as any).rpc("regiao_buscar_endereco", { texto: data.texto }),
      (supabaseAdmin as any).rpc("regiao_buscar_rua", { texto: data.texto }),
    ]);
    if (gsp.error) throw new Error(`Busca de endereço falhou: ${gsp.error.message}`);
    if (estado.error) throw new Error(`Busca de endereço falhou: ${estado.error.message}`);
    // as duas listas pela semelhança do nome; no empate, a que tem o NÚMERO digitado (exato > interpolado) e só então a Grande SP
    // primeiro (a ordem de cada lista é mantida). Sem o número, «av ipanema 5045» de Sorocaba ficava atrás de 8 «Ipanema» da Grande SP.
    const num = Number(/^.*?[\s,]+(\d{1,6})(?:\s|$)/.exec(data.texto)?.[1] ?? NaN);
    const temNumero = (e: EnderecoAchado) => (e.numero === num ? (e.aproximado ? 1 : 2) : 0);
    const todos = [...((gsp.data ?? []) as EnderecoAchado[]), ...((estado.data ?? []) as EnderecoAchado[])];
    return todos
      .map((e, i) => ({ e, i }))
      .sort((a, b) => b.e.semelhanca - a.e.semelhanca || temNumero(b.e) - temNumero(a.e) || a.i - b.i)
      .slice(0, 8)
      .map((x) => x.e);
  });

export const estudoDePonto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        lat: z.number().min(LAT.min).max(LAT.max),
        lon: z.number().min(LON.min).max(LON.max),
        tipo: z.enum(["raio", "pe", "carro"]),
        valor: z.number().int().min(1).max(5000),
      })
      .parse(i),
  )
  .handler(async ({ data }): Promise<Estudo> => {
    const [estudo, distrito] = await Promise.all([
      (supabaseAdmin as any).rpc("regiao_estudo", data),
      (supabaseAdmin as any).rpc("regiao_distrito_ponto", { lat: data.lat, lon: data.lon }),
    ]);
    if (estudo.error) throw new Error(`Estudo falhou: ${estudo.error.message}`);
    if (!estudo.data) throw new Error("Estudo voltou vazio.");
    // distrito é complemento: se falhar, fica null («não sei») e o relatório omite a seção, sem derrubar o estudo
    if (distrito.error) console.error("regiao_distrito_ponto falhou:", distrito.error.message);
    return { ...(estudo.data as Estudo), distrito: distrito.error ? null : ((distrito.data as Estudo["distrito"]) ?? null) };
  });

// ── Busca por NOME de lugar (Google Places, API New) ─────────────────────────
// Fica desligada até existir GOOGLE_PLACES_SERVER_KEY na Vercel (Secret; chave de servidor restrita à Places API).
// Regras do Google: nada do Google é guardado, e nome/endereço do Google só aparecem na LISTA da busca, com a marca
// «Google». O estudo, o mapa (OpenStreetMap) e o PDF usam o NOSSO endereço do cadastro mais perto (regiao_endereco_proximo).
export type LugarGoogle = { nome: string; tipo: string | null; endereco_google: string | null; endereco: EnderecoAchado | null };

const PLACES = "https://places.googleapis.com/v1/places";
// retângulo do estado de São Paulo, o mesmo limite que o estudo aceita
const RETANGULO_SP = { rectangle: { low: { latitude: LAT.min, longitude: LON.min }, high: { latitude: LAT.max, longitude: LON.max } } };

async function places(caminho: string, corpo: unknown, campos: string): Promise<any[] | null> {
  const chave = process.env.GOOGLE_PLACES_SERVER_KEY?.trim();
  if (!chave) return null; // null = busca por nome desligada (sem chave), não «nenhum resultado»
  const resp = await fetch(`${PLACES}:${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": chave, "X-Goog-FieldMask": campos },
    body: JSON.stringify(corpo),
  });
  if (!resp.ok) throw new Error(`Google Places respondeu ${resp.status}`);
  return ((await resp.json()) as { places?: any[] }).places ?? [];
}

async function enderecoProximo(lat: number, lon: number): Promise<EnderecoAchado | null> {
  const { data, error } = await (supabaseAdmin as any).rpc("regiao_endereco_proximo", { lat, lon });
  if (error) throw new Error(`Endereço mais próximo falhou: ${error.message}`);
  return ((data ?? [])[0] as EnderecoAchado) ?? null;
}

/** Lugares pelo nome («gavioes rio das pedras»). `null` = desligado (sem chave). */
export const buscarLugares = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ texto: z.string().trim().min(3).max(160) }).parse(i))
  .handler(async ({ data }): Promise<LugarGoogle[] | null> => {
    const lista = await places(
      "searchText",
      { textQuery: data.texto, languageCode: "pt-BR", regionCode: "BR", maxResultCount: 5, locationRestriction: RETANGULO_SP },
      "places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName",
    );
    if (lista == null) return null;
    return Promise.all(
      lista
        .filter((p) => p.location)
        .map(async (p) => ({
          nome: p.displayName?.text ?? "",
          tipo: p.primaryTypeDisplayName?.text ?? null,
          endereco_google: p.formattedAddress ?? null,
          endereco: await enderecoProximo(p.location.latitude, p.location.longitude),
        })),
    );
  });

/** «Também nesse endereço»: estabelecimentos do Google a até 30 m do ponto. `null` = desligado (sem chave). */
export const lugaresNoEndereco = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lat: z.number().min(LAT.min).max(LAT.max), lon: z.number().min(LON.min).max(LON.max) }).parse(i))
  .handler(async ({ data }): Promise<{ nome: string; tipo: string | null }[] | null> => {
    const lista = await places(
      "searchNearby",
      {
        languageCode: "pt-BR", regionCode: "BR", maxResultCount: 5, rankPreference: "DISTANCE",
        locationRestriction: { circle: { center: { latitude: data.lat, longitude: data.lon }, radius: 30 } },
      },
      "places.displayName,places.primaryTypeDisplayName",
    );
    return lista == null ? null : lista.map((p) => ({ nome: p.displayName?.text ?? "", tipo: p.primaryTypeDisplayName?.text ?? null }));
  });

/** Concorrência no raio do ponto (redes + parceiras de agregadores; aceite por unidade). Dado INTERNO. null = não sei. */
export const concorrenciaPonto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lat: z.number().min(-34).max(6), lon: z.number().min(-74).max(-32), raio: z.number().int().min(300).max(5000) }).parse(i))
  .handler(async ({ data }): Promise<import("./estudoPonto").Concorrencia | null> => {
    const { data: c, error } = await (supabaseAdmin as any).rpc("regiao_concorrencia", { p_lat: data.lat, p_lon: data.lon, p_raio: data.raio });
    if (error) throw new Error(`Concorrência falhou: ${error.message}`);
    return (c ?? null) as import("./estudoPonto").Concorrencia | null;
  });

/** Como chegar: a pé e de carro, pelas ruas, do ponto até cada concorrente do raio (chave = id). Dado INTERNO. null = não sei. */
export const concorrenciaRotas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ lat: z.number().min(-34).max(6), lon: z.number().min(-74).max(-32), raio: z.number().int().min(300).max(5000) }).parse(i))
  .handler(async ({ data }): Promise<Record<string, import("./estudoPonto").RotaConcorrente> | null> => {
    const { data: r, error } = await (supabaseAdmin as any).rpc("regiao_concorrencia_rotas", { p_lat: data.lat, p_lon: data.lon, p_raio: data.raio });
    if (error) throw new Error(`Como chegar falhou: ${error.message}`);
    return (r ?? null) as Record<string, import("./estudoPonto").RotaConcorrente> | null;
  });

/** Termômetro Gaviões: unidades reais (perfil da região + ativos, check-ins e ticket = Start mensal). Dado INTERNO — só o servidor lê a tabela. */
export const termometroGavioes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<import("./estudoPonto").LinhaTermometro[]> => {
    const { data, error } = await (supabaseAdmin as any)
      .from("regiao_termometro").select("unidade, endereco, municipio, lat, lon, perfil, ativos, checkins, periodo, start_mensal, start_tipo, precos_em");
    if (error) throw new Error(`Termômetro falhou: ${error.message}`);
    return (data ?? []) as import("./estudoPonto").LinhaTermometro[];
  });

/** Termômetro de marcas: perfil da região de cada unidade de rede da Grande SP (regiao_marca_unidade). Dado INTERNO — só o servidor lê. */
export const termometroMarcasDados = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ unidades: import("./termometroMarcas").UnidadeMarca[]; testes: Record<string, import("./termometroMarcas").TesteMarca> }> => {
    const [u, t] = await Promise.all([
      (supabaseAdmin as any).from("regiao_marca_unidade").select("id, rede, unidade, lat, lon, preco_min, corporativa, perfil"),
      (supabaseAdmin as any).from("regiao_marca_teste").select("rede, separacao, mediana, acima70, n"),
    ]);
    if (u.error) throw new Error(`Termômetro de marcas falhou: ${u.error.message}`);
    if (t.error) throw new Error(`Teste do termômetro de marcas falhou: ${t.error.message}`);
    return {
      unidades: ((u.data ?? []) as any[]).map((x) => ({ ...x, preco_min: x.preco_min == null ? null : Number(x.preco_min) })),
      testes: Object.fromEntries(((t.data ?? []) as any[]).map((x) => [x.rede, { separacao: x.separacao, mediana: x.mediana, acima70: x.acima70, n: x.n }])),
    };
  });
