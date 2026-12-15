"""Roteiro do dia do coletor (no Fly, a máquina liga uma vez por dia e roda isto; depois desliga).

  todo dia ........ cada rede (unidades, status e preços) e o TotalPass (lista + 1/14 das páginas)
  segunda-feira ... Wellhub (lista oficial do Brasil + páginas das redes)
Cada tarefa roda separada (uma rede que falha não derruba as outras) e fica registrada em regiao_coleta_execucao
(o que rodou, se deu certo, o resumo e o erro) — base do aviso de falha e do resumo semanal.

  python3 -m coletor.agenda [--destino producao|local] [--hoje AAAA-MM-DD] [--so redes|totalpass|wellhub]
"""
import argparse
import datetime as dt
import json
import os
import subprocess
import sys
import time

from . import gravar as gravacao
from .rodar import DADOS_PADRAO, slugs_disponiveis

OCULTA = gravacao.OCULTA


def _registrar(destino: str, tarefa: str, inicio: float, ok: bool, saida: str, erro: str):
    resumo = {"saida": OCULTA.sub("<oculto>", saida)[-2000:], "segundos": round(time.time() - inicio)}
    sql = ("insert into regiao_coleta_execucao (tarefa, inicio, fim, ok, resumo, erro) values ("
           f"{_lit(tarefa)}, to_timestamp({inicio}), now(), {'true' if ok else 'false'}, {_lit(json.dumps(resumo, ensure_ascii=False))}::jsonb, "
           f"{_lit(OCULTA.sub('<oculto>', erro)[-2000:]) if erro else 'null'})")
    try:
        gravacao._psql(destino, ["-c", sql])
    except Exception as e:   # não poder registrar não pode derrubar a coleta
        print(f"[agenda] não registrou {tarefa}: {e}", file=sys.stderr)


def _lit(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def _rodar(destino: str, tarefa: str, args: list[str]) -> bool:
    inicio = time.time()
    p = subprocess.run([sys.executable, "-u", "-m", "coletor.rodar", *args, "--gravar", destino], capture_output=True, text=True,
                       cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ok = p.returncode == 0
    _registrar(destino, tarefa, inicio, ok, p.stdout, p.stderr if not ok else "")
    print(f"[agenda] {tarefa}: {'ok' if ok else 'FALHOU'}")
    return ok


def _semear():
    """1ª vez no Fly: o disco /dados está vazio → copia a semente da imagem (estado lido no Mac)."""
    import shutil
    semente = "/app/semente"
    for sub in ("totalpass", "wellhub"):
        destino = os.path.join(DADOS_PADRAO, sub)
        if os.path.isdir(os.path.join(semente, sub)) and not os.path.isdir(destino):
            shutil.copytree(os.path.join(semente, sub), destino)
            print(f"[agenda] semente copiada: {sub}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--destino", default=os.environ.get("COLETOR_DESTINO", "producao"), choices=["producao", "local"])
    ap.add_argument("--hoje", default=dt.date.today().isoformat())
    ap.add_argument("--so", choices=["redes", "totalpass", "wellhub"])
    a = ap.parse_args()
    hoje = dt.date.fromisoformat(a.hoje)
    _semear()
    falhas = 0
    if a.so in (None, "redes"):
        for slug in slugs_disponiveis():
            falhas += not _rodar(a.destino, f"redes:{slug}", ["redes", "--rede", slug])
    if a.so in (None, "totalpass"):
        falhas += not _rodar(a.destino, "totalpass", ["totalpass", "--dados", DADOS_PADRAO])
    if a.so == "wellhub" or (a.so is None and hoje.weekday() == 0):
        falhas += not _rodar(a.destino, "wellhub", ["wellhub", "--dados", DADOS_PADRAO])
    print(f"[agenda] {hoje}: {falhas} falha(s)")
    sys.exit(1 if falhas else 0)


if __name__ == "__main__":
    main()
