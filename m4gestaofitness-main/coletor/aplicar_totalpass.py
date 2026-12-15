"""Aplica o TotalPass do dia no banco, com histórico:
  1. casa o diretório com as unidades das redes (scripts/regiao/casar_totalpass.py, lendo as redes do banco de destino);
  2. monta as «outras» academias (fora das redes) com as mesmas regras de scripts/regiao/carregar_totalpass_outras.py;
  3. chama regiao_concorrencia_aplicar_totalpass(chave, outras, hoje).
"""
import csv
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile

from .gravar import _alvo, _psql, disco_ok
from .totalpass import UFS

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _nomes_existentes(destino: str) -> tuple[dict, set]:
    """url -> unidade das outras academias já no banco; e o conjunto (nome, cidade) em uso."""
    out = _psql(destino, ["-F", "\t", "-c", "select url, unidade, coalesce(cidade, '') from regiao_concorrente where rede = 'independente'"])
    por_url, usados = {}, set()
    for l in out.splitlines():
        url, un, cid = l.split("\t")
        por_url[url] = un
        usados.add((un.lower(), cid.lower()))
    return por_url, usados


def aplicar(destino: str, csv_tp: str, hoje: str | None = None) -> dict:
    hoje = hoje or dt.date.today().isoformat()
    ok, motivo = disco_ok(destino)
    if not ok:
        raise RuntimeError(f"PAROU antes de gravar: {motivo}")
    with tempfile.TemporaryDirectory() as d:
        chave_arq = os.path.join(d, "chave.csv")
        env = dict(os.environ)
        if destino == "producao":
            env["CASAR_DB_URL"] = _alvo("producao")[1]
        env["CASAR_UFS"] = ",".join(UFS)   # «fora do diretório» = «não aceita» só nos estados cujo diretório foi lido
        r = subprocess.run([sys.executable, "-I", os.path.join(RAIZ, "scripts/regiao/casar_totalpass.py"), csv_tp, chave_arq],
                           capture_output=True, text=True, env=env)
        if r.returncode:
            raise RuntimeError("casar_totalpass falhou: " + re.sub(r"postgres(ql)?://\S+", "<oculto>", r.stderr)[-400:])
        chave = list(csv.DictReader(open(chave_arq), delimiter="|"))

        casadas = {c["url"] for c in chave if c["status"] == "aceita"}
        por_url, usados = _nomes_existentes(destino)
        outras = []
        for t in csv.DictReader(open(csv_tp), delimiter="|"):
            if t["url"] in casadas or t["http"] != "200":
                continue
            try:
                lat, lon = float(t["lat"]), float(t["lon"])
            except ValueError:
                continue
            if not (-34 < lat < 6 and -74 < lon < -32) or (t["uf"] or "sp").lower() not in UFS:  # fora do Brasil / do estado lido = errada
                continue
            nome, cid = t["nome"].strip(), t["cidade"].strip()
            if t["url"] in por_url:
                nome = por_url[t["url"]]                    # quem já existe mantém o nome
            else:
                base, n = nome, 1
                while (nome.lower(), cid.lower()) in usados:  # mesmo nome na mesma cidade: unidades diferentes
                    n += 1
                    nome = f"{base} ({n})"
                usados.add((nome.lower(), cid.lower()))
            outras.append({"unidade": nome, "endereco": t["endereco"], "bairro": t["bairro"] or None, "cidade": cid, "uf": t["uf"] or "SP",
                           "cep": t["cep"] or None, "lat": lat, "lon": lon, "plano": t["plano_minimo"] or None,
                           "modalidades": t["modalidades"] or None, "url": t["url"]})

        arq = os.path.join(d, "dados.json")
        json.dump({"chave": chave, "outras": outras}, open(arq, "w"), ensure_ascii=False)
        sql = os.path.join(d, "aplicar.sql")
        open(sql, "w").write("\\set dados `cat " + arq + "`\n"
                             "select regiao_concorrencia_aplicar_totalpass((:'dados'::jsonb)->'chave', (:'dados'::jsonb)->'outras', :'hoje'::date);\n")
        saida = _psql(destino, ["-v", f"hoje={hoje}", "-f", sql])
    return json.loads(saida.splitlines()[-1]) | {"chave": len(chave), "casadas": len(casadas)}
