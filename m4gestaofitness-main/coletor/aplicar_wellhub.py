"""Aplica o Wellhub da semana: casa as páginas de parceiro com as unidades das redes (casar_totalpass.py, que serve para
qualquer diretório no mesmo formato) e chama regiao_concorrencia_aplicar_wellhub(chave, sairam, hoje)."""
import csv
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile

from .gravar import _alvo, _psql, disco_ok

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAS_UFS = "ac,al,am,ap,ba,ce,df,es,go,ma,mg,ms,mt,pa,pb,pe,pi,pr,rj,rn,ro,rr,rs,sc,se,sp,to"


def aplicar(destino: str, csv_wh: str, sairam_urls: list[str], hoje: str | None = None) -> dict:
    hoje = hoje or dt.date.today().isoformat()
    ok, motivo = disco_ok(destino)
    if not ok:
        raise RuntimeError(f"PAROU antes de gravar: {motivo}")
    with tempfile.TemporaryDirectory() as d:
        chave_arq = os.path.join(d, "chave.csv")
        env = dict(os.environ, CASAR_UFS=TODAS_UFS)   # a lista do Wellhub é do Brasil inteiro
        if destino == "producao":
            env["CASAR_DB_URL"] = _alvo("producao")[1]
        r = subprocess.run([sys.executable, "-I", os.path.join(RAIZ, "scripts/regiao/casar_totalpass.py"), csv_wh, chave_arq],
                           capture_output=True, text=True, env=env)
        if r.returncode:
            raise RuntimeError("casar (wellhub) falhou: " + re.sub(r"postgres(ql)?://\S+", "<oculto>", r.stderr)[-400:])
        chave = list(csv.DictReader(open(chave_arq), delimiter="|"))
        arq = os.path.join(d, "dados.json")
        json.dump({"chave": chave, "sairam": sairam_urls}, open(arq, "w"), ensure_ascii=False)
        sql = os.path.join(d, "aplicar.sql")
        open(sql, "w").write("\\set dados `cat " + arq + "`\n"
                             "select regiao_concorrencia_aplicar_wellhub((:'dados'::jsonb)->'chave', (:'dados'::jsonb)->'sairam', :'hoje'::date);\n")
        saida = _psql(destino, ["-v", f"hoje={hoje}", "-f", sql])
    return json.loads(saida.splitlines()[-1]) | {"chave": len(chave)}
