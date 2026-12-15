"""TotalPass — diretório oficial das academias parceiras de SP (totalpass.com/br/academias/sp/).

Todo dia:
  1. lê a LISTA inteira (~80 páginas de 200): quem entrou (slug novo) e quem saiu (sumiu da lista em 2 dias seguidos);
  2. lê a PÁGINA de cada academia nova e de 1/14 das antigas (as lidas há mais tempo) — assim cada academia é relida a
     cada ~2 semanas sem bater no site 15 mil vezes por dia;
  3. escreve totalpass_sp.csv (as ativas) no formato que scripts/regiao/casar_totalpass.py já lê.
O estado fica em <dados>/totalpass/ (no Fly, no disco do coletor): diretorio.json e detalhe.jsonl.

Regras: uma página por vez, pausa de 1,75 s; 403/429 = PARA e mantém o último dado (nunca contornar).
Lista que vier muito menor que a anterior (site mudou) é recusada.
"""
import datetime as dt
import html
import json
import math
import os
import re

from .base import Bloqueado

BASE = "https://totalpass.com"
# estados cujo diretório é lido (ampliar para o Brasil = pôr as siglas aqui ou no ambiente: COLETOR_UFS="sp,rj,mg")
UFS = [u.strip().lower() for u in os.environ.get("COLETOR_UFS", "sp").split(",") if u.strip()]
PAUSA_S = 1.75
FRACAO_DIA = 14          # cada academia relida a cada ~14 dias
FALTAS_PARA_SAIR = 2     # dias seguidos fora da lista
QUEDA_MAX = 0.10         # lista 10% menor de uma vez = suspeita (o diretório varia pouco por dia)
CABECALHO = "nome|slug|url|endereco|bairro|cidade|uf|plano_minimo|modalidades|coletado_em|cep|lat|lon|http"


def _limpa(s):
    return re.sub(r"\s+", " ", (s or "").replace("|", "/")).strip()


def listar(http) -> dict:
    """slug -> nome, lendo a lista inteira de cada estado de UFS."""
    vistos = {}
    for uf in UFS:
        _listar_uf(http, uf, vistos)
    return vistos


def _listar_uf(http, uf: str, vistos: dict):
    pagina = 1
    while True:
        corpo = http.get(f"{BASE}/br/academias/{uf}/?page={pagina}")
        itens = re.findall(r'<li><a class="[^"]*" href="/br/academias/([^"/]+)/">(.*?)</a></li>', corpo)
        novos = 0
        for slug, nome in itens:
            if slug not in vistos:
                vistos[slug] = html.unescape(nome).strip()
                novos += 1
        if not itens or not novos:
            break
        pagina += 1
        if pagina > 300:
            raise RuntimeError(f"lista do TotalPass ({uf}) passou de 300 páginas (paginação em laço?)")


def ler_pagina(corpo: str) -> dict:
    """Endereço, cidade, CEP, posição (dados estruturados da página), plano mínimo e modalidades."""
    ld = None
    for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', corpo, flags=re.S):
        try:
            j = json.loads(m)
        except ValueError:
            continue
        if isinstance(j, dict) and (j.get("@type") in ("LocalBusiness", "SportsActivityLocation", "HealthClub", "ExerciseGym") or "address" in j):
            ld = j
            break
    r = {}
    h = re.search(r"<header><h1[^>]*>(.*?)</h1><p[^>]*>(.*?)</p>", corpo, flags=re.S)
    r["endereco"] = _limpa(html.unescape(re.sub("<[^>]+>", "", h.group(2)))) if h else ""
    pm = re.search(r"A partir do plano\s*(?:<!-- -->)?\s*(TP\s*(?:\d+\s*\+?|[A-Za-z]+))", corpo)
    pl = pm.group(1).strip() if pm else ""
    r["plano"] = re.sub(r"\s+", "", pl) if re.search(r"\d", pl) else re.sub(r"\s+", " ", pl)
    mods = []
    sec = re.search(r">Modalidades</h2>(.*?)</section>", corpo, flags=re.S)
    if sec:
        for x in re.findall(r'<p class="font-medium">(.*?)</p>', sec.group(1), flags=re.S):
            x = _limpa(html.unescape(re.sub("<[^>]+>", "", x)))
            if x and x not in mods:
                mods.append(x)
    r["modalidades"] = "; ".join(mods)
    cidade = uf = cep = bairro = ""
    lat = lon = ""
    if ld:
        a = ld.get("address") or {}
        cidade, uf, cep = a.get("addressLocality") or "", a.get("addressRegion") or "", str(a.get("postalCode") or "")
        g = ld.get("geo") or {}
        lat, lon = g.get("latitude", ""), g.get("longitude", "")
        partes = [p.strip() for p in (a.get("streetAddress") or "").split(",")]
        if len(partes) >= 4 and partes[-2] == cidade:
            c = partes[-3]
            if c and not re.fullmatch(r"(\d+[A-Za-z]?|s/?n|S/?N|sn|SN)", c) and c != partes[0]:
                bairro = c
    r.update(cidade=_limpa(cidade), uf=_limpa(uf), cep=_limpa(cep), lat=lat, lon=lon, bairro=_limpa(bairro))
    return r


class Estado:
    def __init__(self, pasta: str):
        self.pasta = os.path.join(pasta, "totalpass")
        os.makedirs(self.pasta, exist_ok=True)
        self.arq_dir = os.path.join(self.pasta, "diretorio.json")
        self.arq_det = os.path.join(self.pasta, "detalhe.jsonl")
        self.dir = json.load(open(self.arq_dir)) if os.path.exists(self.arq_dir) else {}
        self.det = {}
        if os.path.exists(self.arq_det):
            for l in open(self.arq_det):
                r = json.loads(l)
                self.det[r["slug"]] = r      # a última linha de cada slug vale

    def ativos(self):
        return {s: v for s, v in self.dir.items() if not v.get("saiu_em")}

    def salvar(self):
        tmp = self.arq_dir + ".novo"
        json.dump(self.dir, open(tmp, "w"), ensure_ascii=False)
        os.replace(tmp, self.arq_dir)
        # compacta o detalhe (uma linha por slug)
        tmp = self.arq_det + ".novo"
        with open(tmp, "w") as f:
            for r in self.det.values():
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        os.replace(tmp, self.arq_det)


def coletar(http, pasta: str, hoje: str | None = None, limite_det: int | None = None) -> dict:
    """Roda o dia. Devolve um resumo; levanta RuntimeError/Bloqueado sem estragar o estado salvo."""
    hoje = hoje or dt.date.today().isoformat()
    est = Estado(pasta)
    antes = len(est.ativos())
    lista = listar(http)
    if antes and len(lista) < (1 - QUEDA_MAX) * antes:
        raise RuntimeError(f"lista do TotalPass caiu de {antes} para {len(lista)} de uma vez — recusada, fica a anterior")
    entraram, sairam, voltaram = [], [], []
    for slug, nome in lista.items():
        v = est.dir.get(slug)
        if not v:
            est.dir[slug] = {"nome": nome, "primeira_vez": hoje, "visto_em": hoje, "faltou": 0}
            entraram.append(slug)
        else:
            if v.get("saiu_em"):
                voltaram.append(slug)
            v.update(nome=nome, visto_em=hoje, faltou=0, falta_em=None, saiu_em=None)
    for slug, v in est.dir.items():
        if slug in lista or v.get("saiu_em") or v.get("falta_em") == hoje:
            continue
        v["faltou"] = v.get("faltou", 0) + 1
        v["falta_em"] = hoje
        if v["faltou"] >= FALTAS_PARA_SAIR:
            v["saiu_em"] = hoje
            sairam.append(slug)
    est.salvar()

    # páginas: novas, sem leitura boa, e 1/14 das mais antigas
    ativos = est.ativos()
    cota = limite_det if limite_det is not None else math.ceil(len(ativos) / FRACAO_DIA)
    sem = [s for s in ativos if s not in est.det or (est.det[s].get("http") == 200 and not est.det[s].get("plano"))]
    velhos = sorted((s for s in ativos if s in est.det and s not in sem), key=lambda s: est.det[s].get("lido_em") or "")
    fila = sem + velhos[: max(0, cota - len(sem))] if limite_det is None else (sem + velhos)[:cota]
    lidas = 0
    try:
        for slug in fila:
            try:
                corpo = http.get(f"{BASE}/br/academias/{slug}/")
                r = ler_pagina(corpo) | {"http": 200}
            except Bloqueado:
                raise
            except Exception as e:
                code = getattr(e, "code", None)
                if code == 404:
                    r = {"http": 404}
                else:
                    raise
            est.det[slug] = r | {"slug": slug, "lido_em": hoje}
            lidas += 1
            if lidas % 50 == 0:
                est.salvar()
    finally:
        est.salvar()
    escrever_csv(est, os.path.join(est.pasta, "totalpass_sp.csv"))
    return {"lista": len(lista), "entraram": len(entraram), "sairam": len(sairam), "voltaram": len(voltaram), "paginas_lidas": lidas,
            "fila": len(fila), "csv": os.path.join(est.pasta, "totalpass_sp.csv")}


def escrever_csv(est: Estado, arq: str):
    tmp = arq + ".novo"
    with open(tmp, "w") as f:
        f.write(CABECALHO + "\n")
        for slug, v in est.ativos().items():
            d = est.det.get(slug) or {}
            url = f"{BASE}/br/academias/{slug}/"
            f.write("|".join([_limpa(v["nome"]), slug, url, d.get("endereco", ""), d.get("bairro", ""), d.get("cidade", ""), d.get("uf", ""),
                              d.get("plano", ""), d.get("modalidades", ""), d.get("lido_em", ""), d.get("cep", ""), str(d.get("lat", "")),
                              str(d.get("lon", "")), str(d.get("http", ""))]) + "\n")
    os.replace(tmp, arq)


def semear(pasta: str, csv_antigo: str, data: str):
    """Primeira vez: usa a leitura inteira de 27/11/2026 (15.698 academias) como estado inicial, para não reler tudo."""
    import csv
    est = Estado(pasta)
    for t in csv.DictReader(open(csv_antigo), delimiter="|"):
        est.dir.setdefault(t["slug"], {"nome": t["nome"], "primeira_vez": data, "visto_em": data, "faltou": 0})
        if t["slug"] not in est.det:
            est.det[t["slug"]] = {"slug": t["slug"], "endereco": t["endereco"], "bairro": t["bairro"], "cidade": t["cidade"], "uf": t["uf"],
                                  "plano": t["plano_minimo"], "modalidades": t["modalidades"], "cep": t["cep"], "lat": t["lat"], "lon": t["lon"],
                                  "http": int(t["http"]) if (t.get("http") or "").isdigit() else None, "lido_em": data}
    est.salvar()
    return len(est.dir)
