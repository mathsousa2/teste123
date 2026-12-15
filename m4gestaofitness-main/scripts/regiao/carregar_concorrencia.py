#!/usr/bin/env python3
"""Carrega no banco LOCAL (regiao) as planilhas de concorrência coletadas no Chrome
(~/Downloads/estudo-ponto-bases/concorrencia/<rede>.csv, separador «|»):
  rede|unidade|endereco|bairro|cidade|uf|cep|lat|lon|status|planos|matricula|wellhub|totalpass|url|coletado_em

- planos: «PLANO A R$ 119,90 / PLANO B R$ 149,90 (promo 1º mês R$ 99)» → jsonb [{nome, valor, promo}] e preco_min (preço cheio).
- wellhub/totalpass: texto livre da coleta → status aceita | nao_aceita | nao_sei + plano. Vazio = nao_sei (nunca «não aceita»).
- sem lat/lon: localiza pelo endereço no CNEFE local (regiao_buscar_endereco, só Grande SP); senão fica sem geom (não entra no raio).
Uso: python3 carregar_concorrencia.py [pasta]   — imprime o resumo; grava em regiao_concorrente (upsert por rede+unidade+cidade).
O envio ao Supabase é outro passo (migration ou comum.sh:enviar), com o disco medido antes.
"""
import csv, glob, json, os, re, subprocess, sys

PASTA = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Downloads/estudo-ponto-bases/concorrencia")


def num(s):
    s = (s or "").strip().replace("R$", "").replace(" ", "")
    if not s:
        return None
    s = s.replace(".", "").replace(",", ".") if "," in s else s
    try:
        return float(s)
    except ValueError:
        return None


def planos(txt):
    out = []
    for parte in [p.strip() for p in (txt or "").split(" / ") if p.strip()]:
        m = re.search(r"R\$\s*([\d.]+(?:,\d{1,2})?)", parte)
        if not m:
            continue
        promo = re.search(r"promo[^R]*R\$\s*([\d.]+(?:,\d{1,2})?)", parte, re.I)
        nome = parte[: m.start()].strip(" -–:")
        out.append({"nome": nome, "valor": num(m.group(1)), "promo": num(promo.group(1)) if promo else None})
    return out


def agregador(txt):
    t = (txt or "").strip()
    tl = t.lower()
    if not t:
        return "nao_sei", None, None
    if re.search(r"n[ãa]o aceita|nao_aceita|não atende|sem parceria", tl):
        return "nao_aceita", None, t
    if re.search(r"gen[ée]rico|rede declara", tl):  # frase da rede, não da unidade → não sei
        return "nao_sei", None, t
    if re.search(r"aceita|parceir|sim|ok", tl) or re.search(r"basic|silver|gold|platinum|diamond|\btp\s*\d", tl):
        m = re.search(r"(basic\+?|silver\+?|gold\+?|platinum\+?|diamond\+?|starter|tp\s*\d\+?)", tl)
        plano = m.group(1).upper().replace(" ", "") if m else None
        if plano and not plano.startswith("TP"):
            plano = plano.capitalize()
        return "aceita", plano, t
    return "nao_sei", None, t


FORA_DO_PRECO = re.compile(
    r"day ?pass|di[áa]ria|cr[ée]dito di[áa]rio|avulso|acesso|student|estudante|master|nata[çc][ãa]o|aqua|pilates|jud[ôo]|jiu|"
    r"programa|manh[ãa]|noite|parcial|duo|fisio|personal|vip|infantil|kids|baby|hyrox|ironbike|recovery|shape|polos|"
    r"d[ée]bito autom[áa]tico - perman", re.I)
CORPORATIVA = re.compile(r"santander|bradesco|porto seguro|corporativ", re.I)

BANCO = os.environ.get("REGIAO_DB", "regiao")


def psql(sql=None, arquivo=None):
    cmd = ["psql", "-h", "localhost", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-Atq"]
    cmd += ["-f", arquivo] if arquivo else ["-c", sql]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"psql falhou: {r.stderr.strip()[:500]}")
    return r.stdout.strip()


def localizar(endereco, cidade):
    if not endereco:
        return None
    q = f"{endereco} {cidade or ''}".replace("'", "''")
    r = psql(f"select lat || ' ' || lon from regiao_buscar_endereco('{q}') limit 1")
    return tuple(map(float, r.split())) if r else None


linhas, resumo = [], {}
for arq in sorted(glob.glob(os.path.join(PASTA, "*.csv"))):
    with open(arq, newline="") as f:
        for r in csv.DictReader(f, delimiter="|"):
            if not (r.get("rede") and r.get("unidade")):
                continue
            pl = planos(r.get("planos"))
            # preço de referência = menor plano de MUSCULAÇÃO aberto ao público (inclui anual cobrado por mês); a lista inteira fica em planos
            precos = [p["valor"] for p in pl if p["valor"] and not FORA_DO_PRECO.search(p["nome"] or "")]
            ws, wp, wf = agregador(r.get("wellhub"))
            ts, tp, tf = agregador(r.get("totalpass"))
            lat, lon, por = num(r.get("lat")), num(r.get("lon")), "site"
            if lat is None or lon is None or not (-34 < lat < 6 and -74 < lon < -32):
                loc = localizar(r.get("endereco"), r.get("cidade"))
                lat, lon, por = (loc[0], loc[1], "endereco") if loc else (None, None, None)
            st = (r.get("status") or "ativa").strip().lower()
            st = "em_breve" if "breve" in st else "pre_venda" if "pr" in st and "venda" in st else "ativa"
            if CORPORATIVA.search(r["unidade"]):
                st = "corporativa"  # unidade dentro de empresa: não é concorrente de rua

            linhas.append(dict(rede=r["rede"].strip(), unidade=r["unidade"].strip(), endereco=r.get("endereco"), bairro=r.get("bairro"),
                               cidade=r.get("cidade"), uf=r.get("uf"), cep=re.sub(r"\D", "", r.get("cep") or "") or None,
                               lat=lat, lon=lon, localizado_por=por, status=st, planos=json.dumps(pl) if pl else None,
                               preco_min=min(precos) if precos else None, matricula=num(r.get("matricula")),
                               wellhub_status=ws, wellhub_plano=wp, wellhub_fonte=wf, totalpass_status=ts, totalpass_plano=tp,
                               totalpass_fonte=tf, url=r.get("url"), coletado_em=(r.get("coletado_em") or "2026-11-27")[:10]))
            s = resumo.setdefault(r["rede"].strip(), {"unid": 0, "com_preco": 0, "com_geom": 0, "wellhub_aceita": 0, "totalpass_aceita": 0})
            s["unid"] += 1; s["com_preco"] += bool(precos); s["com_geom"] += lat is not None
            s["wellhub_aceita"] += ws == "aceita"; s["totalpass_aceita"] += ts == "aceita"

cols = ["rede", "unidade", "endereco", "bairro", "cidade", "uf", "cep", "localizado_por", "status", "planos", "preco_min", "matricula",
        "wellhub_status", "wellhub_plano", "wellhub_fonte", "totalpass_status", "totalpass_plano", "totalpass_fonte", "url", "coletado_em", "lat", "lon"]
tmp = os.path.join(PASTA, ".carga.tsv")
with open(tmp, "w", newline="") as f:
    w = csv.writer(f, delimiter="\t", quoting=csv.QUOTE_MINIMAL, lineterminator="\n")
    for l in linhas:
        w.writerow(["\\N" if l[c] is None else str(l[c]).replace("\t", " ").replace("\n", " ") for c in cols])
psql(arquivo=os.path.join(os.path.dirname(os.path.abspath(__file__)), "sql", "concorrencia.sql"))
tipo = lambda c: "float8" if c in ("lat", "lon") else "numeric" if c in ("preco_min", "matricula") else "date" if c == "coletado_em" else "jsonb" if c == "planos" else "text"
base = cols[:-2]
carga = f"""set search_path = public, extensions;
create temp table t ({', '.join(f'{c} {tipo(c)}' for c in cols)});
\\copy t from '{tmp}' csv delimiter E'\\t' null '\\N'
insert into regiao_concorrente ({', '.join(base)}, geom)
  select distinct on (rede, unidade, cidade) {', '.join(base)}, case when lat is not null then st_setsrid(st_point(lon, lat), 4326) end
  from t order by rede, unidade, cidade
on conflict (rede, unidade, cidade) do update set {', '.join(f'{c} = excluded.{c}' for c in base if c not in ('rede', 'unidade', 'cidade'))}, geom = excluded.geom;
"""
with open(tmp + ".sql", "w") as f:
    f.write(carga)
psql(arquivo=tmp + ".sql")
os.remove(tmp + ".sql")
os.remove(tmp)

# Resultados dos DIRETÓRIOS dos agregadores (agregadores/<wellhub|totalpass>_*_chave.csv: rede|unidade|cidade|status|plano|url|obs).
# «aceita» = página do parceiro achada e casada pelo endereço. «duvida» fica «não sei» com anotação; «nao_encontrada» vira
# «não aceita» só no TotalPass (lista inteira de SP lida), no Wellhub continua «não sei». Informação explícita anterior (página da unidade ou do Gustavo) não é sobrescrita por «não sei».
for arq in sorted(glob.glob(os.path.join(PASTA, "agregadores", "*_chave.csv"))):
    ag = os.path.basename(arq).split("_")[0]
    if ag not in ("wellhub", "totalpass"):
        continue
    with open(arq + ".sql", "w") as f:
        f.write(f"""set search_path = public, extensions;
create temp table a (rede text, unidade text, cidade text, status text, plano text, url text, obs text);
\\copy a from '{arq}' csv delimiter '|' header
update regiao_concorrente k set {ag}_status = 'aceita', {ag}_plano = nullif(a.plano, ''), {ag}_fonte = 'diretório: ' || a.url
  from a where a.status = 'aceita' and k.rede = a.rede and k.unidade = a.unidade and coalesce(k.cidade, '') = a.cidade and k.{ag}_status <> 'nao_aceita';
update regiao_concorrente k set {ag}_fonte = 'diretório: dúvida — ' || coalesce(a.obs, '')
  from a where a.status = 'duvida' and k.rede = a.rede and k.unidade = a.unidade and coalesce(k.cidade, '') = a.cidade and k.{ag}_status = 'nao_sei';
-- TotalPass: a lista INTEIRA de SP foi lida (e conferida por CEP, rua e nº, nome e vizinhança) → unidade de SP fora dela = não aceita.
-- Wellhub: a busca foi por unidade, não a lista inteira → «não encontrada» continua «não sei», só com a anotação.
update regiao_concorrente k set {ag}_status = case when '{ag}' = 'totalpass' then 'nao_aceita' else k.{ag}_status end,
  {ag}_fonte = case when '{ag}' = 'totalpass' then 'fora do diretório TotalPass de SP (lista inteira lida em 27/11)' else 'diretório: não encontrada (27/11)' end
  from a where a.status = 'nao_encontrada' and k.rede = a.rede and k.unidade = a.unidade and coalesce(k.cidade, '') = a.cidade and k.{ag}_status = 'nao_sei';
""")
    psql(arquivo=arq + ".sql")
    os.remove(arq + ".sql")
    print("agregador aplicado:", os.path.basename(arq))
print(json.dumps(resumo, ensure_ascii=False, indent=1))
print("total", len(linhas))
