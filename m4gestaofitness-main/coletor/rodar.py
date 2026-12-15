"""Ponto de entrada.  python3 -m coletor.rodar redes [--rede slug ...] --saida <pasta>   (da raiz do repo)

Por enquanto grava as planilhas no formato de ~/Downloads/estudo-ponto-bases/concorrencia/<rede>.csv (separador «|»),
para testar no Mac com a carga atual. A gravação direta no banco do M4 (com o histórico) entra no passo seguinte.
"""
import argparse
import csv
import datetime as dt
import importlib
import os
import pkgutil
import sys
import traceback

from . import redes as pacote_redes
from .base import CAMPOS, Bloqueado, Http, texto_planos
from .conferir import conferir
from . import gravar as gravacao


def slugs_disponiveis() -> list[str]:
    return sorted(m.name.replace("_", "-") for m in pkgutil.iter_modules(pacote_redes.__path__) if not m.name.startswith("_"))


def contar_anterior(arq: str) -> int | None:
    if not os.path.exists(arq):
        return None
    with open(arq, newline="") as f:
        return max(0, sum(1 for _ in f) - 1)


def rodar_redes(slugs: list[str], saida: str | None, destino: str | None = None) -> int:
    """Coleta cada rede, CONFERE e grava: planilha em `saida` (teste) e/ou no banco `destino` («local» ou «producao»)."""
    if saida:
        os.makedirs(saida, exist_ok=True)
    hoje = dt.date.today().isoformat()
    falhas = 0
    for slug in slugs:
        arq = os.path.join(saida, f"{slug}.csv") if saida else None
        mod = importlib.import_module(f"coletor.redes.{slug.replace('-', '_')}")
        http = Http(getattr(mod, "PAUSA_S", None) or Http().pausa_s)
        try:
            lista = mod.coletar(http)
        except Bloqueado as e:
            print(f"[{slug}] BLOQUEADO ({e}) — fica o último dado", file=sys.stderr)
            falhas += 1
            continue
        except Exception:
            print(f"[{slug}] FALHOU — fica o último dado\n{traceback.format_exc(limit=3)}", file=sys.stderr)
            falhas += 1
            continue
        try:
            anterior = gravacao.ativas(destino, mod.REDE) if destino else (contar_anterior(arq) if arq else None)
        except Exception as e:
            print(f"[{slug}] FALHOU ao ler o banco ({e}) — nada gravado", file=sys.stderr)
            falhas += 1
            continue
        ok, motivo = conferir(lista, anterior or None, getattr(mod, "TOLERA_SEM_CIDADE", 0.1))
        if not ok:
            print(f"[{slug}] RECUSADA: {motivo} — fica o último dado", file=sys.stderr)
            falhas += 1
            continue
        if destino:
            try:
                r = gravacao.gravar(destino, mod.REDE, lista, hoje)
                print(f"[{slug}] banco {destino}: {r}")
                if mod.REDE == "Gaviões":   # preço do Start vem do termômetro (conferência mensal assistida)
                    sql = f"select regiao_concorrencia_precos_gavioes('{hoje}')"
                    print(f"[{slug}] preços do Start aplicados: {gravacao._psql(destino, ['-c', sql])}")
            except Exception as e:
                print(f"[{slug}] FALHOU ao gravar ({e}) — fica o último dado", file=sys.stderr)
                falhas += 1
                continue
        if not arq:
            print(f"[{slug}] {len(lista)} unidades · {http.pedidos} pedidos")
            continue
        tmp = arq + ".novo"
        with open(tmp, "w", newline="") as f:
            w = csv.writer(f, delimiter="|", lineterminator="\n")
            w.writerow(CAMPOS)
            for u in lista:
                u = dict(u, rede=u.get("rede") or mod.REDE, coletado_em=u.get("coletado_em") or hoje)
                u["planos"] = texto_planos(u["planos"]) if isinstance(u.get("planos"), list) else (u.get("planos") or "")
                w.writerow(["" if u.get(c) is None else str(u[c]).replace("|", "/").replace("\n", " ") for c in CAMPOS])
        os.replace(tmp, arq)
        print(f"[{slug}] {len(lista)} unidades · {http.pedidos} pedidos → {arq}")
    return falhas


def rodar_totalpass(dados: str, limite: int | None, destino: str | None = None) -> int:
    from . import totalpass
    try:
        r = totalpass.coletar(Http(totalpass.PAUSA_S), dados, limite_det=limite)
    except Bloqueado as e:
        print(f"[totalpass] BLOQUEADO ({e}) — fica o último dado", file=sys.stderr)
        return 1
    except Exception:
        print(f"[totalpass] FALHOU — fica o último dado\n{traceback.format_exc(limit=3)}", file=sys.stderr)
        return 1
    print(f"[totalpass] {r}")
    if destino:
        from .aplicar_totalpass import aplicar
        try:
            print(f"[totalpass] banco {destino}: {aplicar(destino, r['csv'])}")
        except Exception as e:
            print(f"[totalpass] FALHOU ao aplicar no banco ({e}) — fica o último dado", file=sys.stderr)
            return 1
    return 0


def rodar_wellhub(dados: str, limite: int | None, destino: str | None = None) -> int:
    from . import wellhub
    try:
        r = wellhub.coletar(Http(wellhub.PAUSA_S), dados, limite_det=limite)
    except Bloqueado as e:
        print(f"[wellhub] BLOQUEADO ({e}) — fica o último dado", file=sys.stderr)
        return 1
    except Exception:
        print(f"[wellhub] FALHOU — fica o último dado\n{traceback.format_exc(limit=3)}", file=sys.stderr)
        return 1
    print(f"[wellhub] { {k: v for k, v in r.items() if k != 'sairam_de_rede'} } · de rede que saíram: {len(r['sairam_de_rede'])}")
    if destino:
        from .aplicar_wellhub import aplicar
        try:
            print(f"[wellhub] banco {destino}: {aplicar(destino, r['csv'], r['sairam_de_rede'])}")
        except Exception as e:
            print(f"[wellhub] FALHOU ao aplicar no banco ({e}) — fica o último dado", file=sys.stderr)
            return 1
    return 0


DADOS_PADRAO = os.environ.get("COLETOR_DADOS", os.path.expanduser("~/Downloads/estudo-ponto-bases/coletor"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("tarefa", choices=["redes", "totalpass", "wellhub"])
    ap.add_argument("--dados", default=DADOS_PADRAO, help="pasta do estado do coletor (no Fly, o disco)")
    ap.add_argument("--limite", type=int, help="totalpass: no máximo N páginas de academia (teste)")
    ap.add_argument("--rede", nargs="*", help="slugs (padrão: todas). Disponíveis: " + ", ".join(slugs_disponiveis()))
    ap.add_argument("--saida", help="pasta para as planilhas de teste")
    ap.add_argument("--gravar", choices=["local", "producao"], help="grava no banco com o histórico (entrou / saiu / mudou)")
    a = ap.parse_args()
    if a.tarefa == "wellhub":
        sys.exit(rodar_wellhub(a.dados, a.limite, a.gravar))
    if a.tarefa == "totalpass":
        sys.exit(rodar_totalpass(a.dados, a.limite, a.gravar))
    if not a.saida and not a.gravar:
        ap.error("diga --saida e/ou --gravar")
    falhas = rodar_redes(a.rede or slugs_disponiveis(), a.saida, a.gravar)
    sys.exit(1 if falhas else 0)


if __name__ == "__main__":
    main()
