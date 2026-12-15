#!/usr/bin/env python3
"""Carrega no banco LOCAL (regiao) as OUTRAS academias do diretório TotalPass de SP — as que não são unidade de rede casada —
como rede = 'independente' em regiao_concorrente (aceite TotalPass + plano mínimo + modalidades). Recarrega do zero a cada vez.
Uso: python3 -I carregar_totalpass_outras.py [totalpass_sp.csv] [totalpass_redes_sp_chave.csv]  — depois: atualizar/concorrencia.sh
"""
import csv, os, re, subprocess, sys, tempfile
GAVIOES = re.compile(r"gavi[õo]es", re.I)
AG = os.path.expanduser("~/Downloads/estudo-ponto-bases/concorrencia/agregadores/")
ARQ = sys.argv[1] if len(sys.argv) > 1 else AG + "totalpass_sp.csv"
CHAVE = sys.argv[2] if len(sys.argv) > 2 else AG + "totalpass_redes_sp_chave.csv"
BANCO = os.environ.get("REGIAO_DB", "regiao")
casadas = {r["url"] for r in csv.DictReader(open(CHAVE), delimiter="|") if r["status"] == "aceita"}
vistos, linhas = {}, []
for t in csv.DictReader(open(ARQ), delimiter="|"):
    if t["url"] in casadas or t["http"] != "200" or GAVIOES.search(t["nome"]):
        continue  # a própria rede Gaviões já está no termômetro
    try:
        lat, lon = float(t["lat"]), float(t["lon"])
    except ValueError:
        continue
    if not (-26 < lat < -19 and -54 < lon < -44):  # fora do estado de SP = coordenada errada
        continue
    nome, cid = t["nome"].strip(), t["cidade"].strip()
    k = (nome.lower(), cid.lower())
    vistos[k] = vistos.get(k, 0) + 1
    if vistos[k] > 1:
        nome = f"{nome} ({vistos[k]})"  # mesmo nome na mesma cidade: unidades diferentes
    linhas.append([nome, t["endereco"], t["bairro"], cid, t["uf"] or "SP", t["cep"], lat, lon, t["plano_minimo"] or None,
                   f"diretório: {t['url']}", t["modalidades"] or None, t["url"], t["coletado_em"] or "2026-11-27"])
with tempfile.NamedTemporaryFile("w", suffix=".tsv", delete=False, newline="") as f:
    w = csv.writer(f, delimiter="\t", lineterminator="\n")
    for l in linhas:
        w.writerow(["\\N" if v is None or v == "" else str(v).replace("\t", " ") for v in l])
    tsv = f.name
sql = f"""set search_path = public, extensions;
create temp table t (unidade text, endereco text, bairro text, cidade text, uf text, cep text, lat float8, lon float8, plano text, fonte text, modalidades text, url text, coletado_em date);
\\copy t from '{tsv}' csv delimiter E'\\t' null '\\N'
delete from regiao_concorrente where rede = 'independente';
insert into regiao_concorrente (rede, unidade, endereco, bairro, cidade, uf, cep, geom, localizado_por, status, totalpass_status, totalpass_plano, totalpass_fonte, modalidades, url, coletado_em)
  select distinct on (unidade, cidade) 'independente', unidade, endereco, bairro, cidade, uf, cep, st_setsrid(st_point(lon, lat), 4326), 'totalpass', 'ativa', 'aceita', plano, fonte, modalidades, url, coletado_em
  from t order by unidade, cidade;
select count(*) || ' outras academias com TotalPass carregadas' from regiao_concorrente where rede = 'independente';
"""
r = subprocess.run(["psql", "-h", "localhost", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-Atq"], input=sql, capture_output=True, text=True)
os.remove(tsv)
sys.exit(r.stderr) if r.returncode else print(r.stdout.strip())
