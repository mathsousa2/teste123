"""Grava uma rede no banco pela função regiao_concorrencia_gravar_rede (histórico: entrou / saiu / mudou).

Destino: «local» (banco regiao do Mac, para testar) ou «producao» (DB_URL do ambiente — no Fly, segredo; no Mac,
~/.config/m4/supabase-db.env). A DB_URL nunca é impressa. Na produção, mede banco + WAL antes (o mesmo limite de
scripts/regiao/atualizar/comum.sh: para acima de 70% do disco).
"""
import json
import os
import re
import subprocess
import tempfile

# o mesmo critério de scripts/regiao/carregar_concorrencia.py: preço de referência = menor plano de MUSCULAÇÃO aberto ao público
FORA_DO_PRECO = re.compile(
    r"day ?pass|di[áa]ria|cr[ée]dito di[áa]rio|avulso|acesso|student|estudante|master|nata[çc][ãa]o|aqua|pilates|jud[ôo]|jiu|"
    r"programa|manh[ãa]|noite|parcial|duo|fisio|personal|vip|infantil|kids|baby|hyrox|ironbike|recovery|shape|polos|"
    r"d[ée]bito autom[áa]tico - perman", re.I)
DISCO_GB = float(os.environ.get("DISCO_GB", "12"))
USO_MAX = 0.70
OCULTA = re.compile(r"postgres(ql)?://\S+")


def preco_min(planos: list | None):
    vals = [p["valor"] for p in planos or [] if p.get("valor") is not None and not FORA_DO_PRECO.search(p.get("nome") or "")]
    return min(vals) if vals else None


def _alvo(destino: str) -> list[str]:
    if destino == "local":
        return ["psql", "-h", "localhost", "-d", os.environ.get("REGIAO_DB", "regiao")]
    url = os.environ.get("DB_URL")
    if not url:
        arq = os.path.expanduser("~/.config/m4/supabase-db.env")
        if os.path.exists(arq):
            for linha in open(arq):
                if linha.startswith("DB_URL="):
                    url = linha.split("=", 1)[1].strip().strip('"').strip("'")
    if not url:
        raise RuntimeError("DB_URL ausente (segredo do Fly ou ~/.config/m4/supabase-db.env)")
    return ["psql", url]


def _psql(destino: str, args: list[str]) -> str:
    r = subprocess.run(_alvo(destino) + ["-v", "ON_ERROR_STOP=1", "-Atq"] + args, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("psql falhou: " + OCULTA.sub("<oculto>", r.stderr.strip())[:400])
    return r.stdout.strip()


def disco_ok(destino: str) -> tuple[bool, str]:
    if destino == "local":
        return True, "local"
    v = _psql(destino, ["-c", "select round((pg_database_size(current_database()) + (select sum(size) from pg_ls_waldir()))/1024.0^3, 2)"
                              " || '|' || current_setting('default_transaction_read_only')"])
    tot, ro = v.split("|")
    if ro != "off":
        return False, "banco em somente leitura"
    if float(tot) >= DISCO_GB * USO_MAX:
        return False, f"banco+WAL {tot} GB passou de {int(USO_MAX * 100)}% de {DISCO_GB:g} GB"
    return True, f"{tot} GB"


def ativas(destino: str, rede: str) -> int:
    """Quantas unidades da rede estão valendo no banco — a base da conferência («caiu de X para Y»)."""
    return int(_psql(destino, ["-c", f"select count(*) from regiao_concorrente where rede = '{rede.replace(chr(39), chr(39) * 2)}' and status <> 'saiu'"]) or 0)


def gravar(destino: str, rede: str, lista: list[dict], hoje: str) -> dict:
    ok, motivo = disco_ok(destino)
    if not ok:
        raise RuntimeError(f"PAROU antes de gravar: {motivo}")
    dados = []
    for u in lista:
        planos = u.get("planos") if isinstance(u.get("planos"), list) else None
        dados.append({k: u.get(k) for k in ("unidade", "endereco", "bairro", "cidade", "uf", "cep", "lat", "lon", "status", "matricula", "url")}
                     | {"planos": planos or None, "preco_min": preco_min(planos)})
    with tempfile.TemporaryDirectory() as d:
        arq = os.path.join(d, "unidades.json")
        with open(arq, "w") as f:
            json.dump(dados, f, ensure_ascii=False)
        sql = os.path.join(d, "gravar.sql")
        with open(sql, "w") as f:
            f.write("\\set dados `cat " + arq + "`\n"
                    "select regiao_concorrencia_gravar_rede(:'rede', :'dados'::jsonb, :'hoje'::date);\n")
        saida = _psql(destino, ["-v", f"rede={rede}", "-v", f"hoje={hoje}", "-f", sql])
    return json.loads(saida.splitlines()[-1])
