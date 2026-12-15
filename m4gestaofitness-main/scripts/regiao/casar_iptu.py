#!/usr/bin/env python3
"""Porte pelo IPTU por ENDEREÇO: casa cada concorrente da capital com o cadastro do IPTU (arquivo IPTU_<ano>.csv da
Prefeitura, «;», UTF-8) por CEP + número do imóvel. A posição no mapa das redes é aproximada e caía no lote vizinho,
no terreno vazio ou no hipermercado inteiro (Rio das Pedras, 27/11/2026) — por isso o casamento é pelo endereço.

Grava em regiao_concorrente (banco LOCAL) as colunas iptu_*:
  iptu_area  = soma da área construída de todos os contribuintes no mesmo CEP + número
  iptu_unid  = quantos contribuintes (unidades) há nesse endereço — mais de 1 = prédio/galeria, a área não é só da academia
  iptu_pav   = maior número de pavimentos
  iptu_uso   = tipos de uso no endereço («Loja», «Escritório»…)
Sem CEP ou sem número no endereço, ou endereço fora do cadastro: fica nulo («não sei»).
Uso: python3 -I casar_iptu.py ~/Downloads/iptu-2026/IPTU_2026.csv   (depois de carregar_concorrencia.py; antes de atualizar/concorrencia.sh)
"""
import csv, re, subprocess, sys, unicodedata
from collections import defaultdict

ARQ = sys.argv[1]
BANCO = "regiao"


def psql(sql, entrada=None):
    r = subprocess.run(["psql", "-h", "localhost", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", sql], capture_output=True, text=True, input=entrada)
    if r.returncode:
        sys.exit(f"psql falhou: {r.stderr.strip()[:400]}")
    return r.stdout


def cep_de(*txts):
    for t in txts:
        m = re.search(r"\b(\d{5})-?(\d{3})\b", t or "")
        if m:
            return m.group(1) + m.group(2)
    return None


def numero_de(end):
    """«Avenida Rio das Pedras, 1600» → 1600; «R Ibitirama, 1.825, …» → 1825; «s/n» → None."""
    m = re.search(r",\s*(?:n[ºo°.]*\s*)?(\d{1,3}(?:\.\d{3})*|\d+)\b", end or "", re.I)
    return int(m.group(1).replace(".", "")) if m else None


TIPO = {"AV", "AVENIDA", "R", "RUA", "AL", "ALAMEDA", "PRACA", "PCA", "PC", "EST", "ESTRADA", "TV", "TRAVESSA", "VIA", "LGO", "LARGO", "ROD", "RODOVIA", "VD", "VIADUTO"}
TITULO = {"DR", "DOUTOR", "PROF", "PROFESSOR", "VER", "VEREADOR", "CEL", "CORONEL", "GAL", "GENERAL", "ENG", "ENGENHEIRO", "PE", "PADRE",
          "S", "SAO", "STA", "SANTA", "STO", "SANTO", "D", "DOM", "DONA", "PRES", "PRESIDENTE", "MAL", "MARECHAL", "DEP", "DEPUTADO", "SEN",
          "SENADOR", "CAP", "CAPITAO", "TEN", "TENENTE", "CONS", "CONSELHEIRO", "BRIG", "BRIGADEIRO", "MAJ", "MAJOR", "DES", "DESEMBARGADOR",
          "MIN", "MINISTRO", "GOV", "GOVERNADOR", "ALM", "ALMIRANTE", "DE", "DA", "DO", "DAS", "DOS", "E"}


def rua_de(txt):
    """«Avenida Rio das Pedras, 1600» e «AV  RIO DAS PEDRAS» → «RIO PEDRAS» (sem tipo, título, acento e conectivo)."""
    t = unicodedata.normalize("NFKD", (txt or "").split(",")[0]).encode("ascii", "ignore").decode().upper()
    toks = [x for x in re.split(r"[^A-Z0-9]+", t) if x]
    if toks and toks[0] in TIPO:
        toks = toks[1:]
    return " ".join(x for x in toks if x not in TITULO) or None


psql("alter table regiao_concorrente add column if not exists iptu_area numeric, add column if not exists iptu_unid int, "
     "add column if not exists iptu_pav int, add column if not exists iptu_uso text")
linhas = psql("select id, coalesce(cep,''), coalesce(endereco,''), coalesce(cidade,'') from regiao_concorrente where status = 'ativa'").splitlines()
alvo = {}  # (cep, numero) -> [ids]
alvo_rua = {}  # (rua normalizada, numero) -> [(id, 4 primeiros dígitos do CEP)] — o CEP do site da rede às vezes difere do IPTU
capital = 0
for l in linhas:
    i, cep, end, cid = l.split("|", 3)
    if not (re.match(r"(?i)^s.o paulo", cid) or re.search(r"(?i)s.o paulo\s*-\s*sp", end)):
        continue
    capital += 1
    c, n = cep_de(cep, end), numero_de(end)
    if c and n:
        alvo.setdefault((c, n), []).append(int(i))
        r = rua_de(end)
        if r:
            alvo_rua.setdefault((r, n), []).append((int(i), c[:4]))
print(f"concorrentes ativos na capital: {capital}; com CEP e número: {sum(len(v) for v in alvo.values())}")

ceps = {c for c, _ in alvo}
numeros_rua = {n for _, n in alvo_rua}
soma = defaultdict(lambda: {"area": 0.0, "unid": 0, "pav": 0, "uso": set()})
soma_rua = defaultdict(lambda: {"area": 0.0, "unid": 0, "pav": 0, "uso": set()})


def somar(s, row):
    try:
        s["area"] += float(row[15] or 0)
    except ValueError:
        pass
    s["unid"] += 1
    try:
        s["pav"] = max(s["pav"], int(row[20] or 0))
    except ValueError:
        pass
    if row[22].strip():
        s["uso"].add(row[22].strip())
with open(ARQ, newline="", encoding="utf-8", errors="replace") as f:
    r = csv.reader(f, delimiter=";")
    next(r)
    for row in r:
        if len(row) < 24:
            continue
        try:
            n = int(row[7])
        except ValueError:
            continue
        c = re.sub(r"\D", "", row[11])
        if (c, n) in alvo:
            somar(soma[(c, n)], row)
        if n in numeros_rua:
            r = rua_de(row[6])
            if (r, n) in alvo_rua:
                somar(soma_rua[(r, n, c[:4])], row)

NULO = "\\N"
tsv = []
pelo_cep = set()
for k, ids in alvo.items():
    s = soma.get(k)
    for i in ids:
        if s:
            pelo_cep.add(i)
            pav = str(s["pav"]) if s["pav"] else NULO
            uso = ", ".join(sorted(s["uso"]))[:200] or NULO
            tsv.append("\t".join([str(i), str(round(s["area"])), str(s["unid"]), pav, uso]))
print(f"casados por CEP + número: {len(tsv)}")
# 2º: rua + número (mesmo começo de CEP) para quem não casou pelo CEP
n_rua = 0
for (r, n), lst in alvo_rua.items():
    for i, c4 in lst:
        s = soma_rua.get((r, n, c4))
        if i in pelo_cep or not s:
            continue
        pav = str(s["pav"]) if s["pav"] else NULO
        uso = ", ".join(sorted(s["uso"]))[:200] or NULO
        tsv.append("\t".join([str(i), str(round(s["area"])), str(s["unid"]), pav, uso]))
        n_rua += 1
print(f"casados por rua + número: {n_rua}")
psql("update regiao_concorrente set iptu_area = null, iptu_unid = null, iptu_pav = null, iptu_uso = null")
import os, tempfile
with tempfile.TemporaryDirectory() as d:
    arq = os.path.join(d, "iptu.tsv")
    with open(arq, "w") as f:
        f.write("\n".join(tsv) + "\n")
    with open(os.path.join(d, "carga.sql"), "w") as f:
        f.write("create temp table t (id bigint, a numeric, u int, p int, uso text);\n"
                f"\\copy t from '{arq}'\n"
                "update regiao_concorrente k set iptu_area = t.a, iptu_unid = t.u, iptu_pav = t.p, iptu_uso = t.uso from t where k.id = t.id;\n")
    r = subprocess.run(["psql", "-h", "localhost", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-q", "-f", os.path.join(d, "carga.sql")], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"psql falhou: {r.stderr.strip()[:400]}")
print(psql("select count(*) filter (where iptu_unid = 1 and iptu_area >= 1401), count(*) filter (where iptu_unid = 1 and iptu_area between 1000 and 1400), "
           "count(*) filter (where iptu_unid > 1), count(*) filter (where iptu_unid = 1 and iptu_area > 6000) from regiao_concorrente where status = 'ativa'"))
