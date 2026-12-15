"""Selfit — API pública do próprio site (a mesma que a página «Academias» usa): /unidades/listar?take=500, todas as
unidades numa resposta só, com endereço, posição, pré-venda/inauguração e a tabela de preços mês a mês de cada plano."""
import re

from ..base import unidade

REDE = "Selfit"
SITE = "https://www.selfitacademias.com.br"
TAKE = 500
URL = SITE + "/unidades/listar?take={take}&page={pagina}"


def _txt(s):
    s = re.sub(r"\s+", " ", (s or "").replace("\xa0", " ")).strip()
    return s if s and s.lower() not in ("null", "none") else None


def _cep(u: dict):
    for fonte in (u.get("zip_code"), *(re.findall(r"CEP[:.]?\s*([\d.\-]{8,10})", u.get("website_address") or ""))):
        d = re.sub(r"\D", "", fonte or "")
        if len(d) == 8:
            return f"{d[:5]}-{d[5:]}"
    return None


def _valor_plano(p: dict):
    """(cheio, promo): os valores mês a mês; o cheio é o do último mês informado, a promo é o 1º mês se for menor."""
    vals = [p.get(f"month_{i:02d}_value") for i in range(1, 13)]
    vals = [float(v) for v in vals if v is not None]
    if not vals:
        return None, None
    cheio = vals[-1]
    promo = vals[0] if vals[0] < cheio else None
    return cheio, promo


def _planos(u: dict) -> list[dict]:
    ativos = [p for p in u.get("plans") or [] if p.get("active") and p.get("name") != "day_use"]
    # O site mostra LEGACY + PLUS onde há LEGACY; nas outras, os planos mensais ativos (PLUS, INFINITY, LIGHT, MEGA PLUS).
    if any(p.get("name") == "legacy" for p in ativos):
        ativos = [p for p in ativos if p.get("name") in ("legacy", "plus")]
    out = []
    for p in ativos:
        cheio, promo = _valor_plano(p)
        out.append({"nome": "PLANO " + (p.get("name") or "").replace("_", " ").upper(), "valor": cheio, "promo": promo})
    return out


def _status(u: dict) -> str:
    if u.get("pre_sale"):
        return "pré-venda"
    if u.get("pre_opening") or u.get("under_construction"):
        return "em breve"
    return "ativa"


def coletar(http) -> list[dict]:
    lista, vistos, pagina = [], set(), 1
    while True:
        d = http.json(URL.format(take=TAKE, pagina=pagina))
        for u in d.get("data") or []:
            if u.get("id") in vistos or u.get("active") is False:
                continue
            vistos.add(u.get("id"))
            rua = ", ".join(x for x in (_txt(u.get("address")), _txt(u.get("number"))) if x)
            if _txt(u.get("complement")):
                rua += " - " + _txt(u["complement"])
            lista.append(unidade(
                rede=REDE, unidade=_txt(u.get("name")), endereco=rua or None, bairro=_txt(u.get("sector")),
                # mesmo «title()» da coleta anterior (o banco casa por rede + unidade + cidade)
                cidade=(u.get("city") or "").strip().title() or None, uf=_txt(u.get("uf")), cep=_cep(u),
                lat=float(u["latitude"]) if u.get("latitude") is not None else None,
                lon=float(u["longitude"]) if u.get("longitude") is not None else None,
                status=_status(u), planos=_planos(u),
                url=SITE + u["url"] if u.get("url") else None,
            ))
        paginas = d.get("pages") or 1
        if pagina >= paginas:
            break
        pagina += 1
        if pagina > 50:  # trava de segurança contra paginação em laço
            raise RuntimeError("paginação da Selfit passou de 50")
    return lista
