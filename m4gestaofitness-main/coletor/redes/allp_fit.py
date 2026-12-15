"""Allp Fit — API pública do próprio site: api-prod-backoffice.allpfit.com.br/units?limit=500 (lista inteira numa resposta,
com endereço, posição, pré-venda e os três planos TOP TO ALL / ALLP PREMIUM / ALLP START por unidade)."""
import re

from ..base import unidade

REDE = "Allp Fit"
URL = "https://api-prod-backoffice.allpfit.com.br/units?limit=500"
SITE = "https://allpfit.com.br/unidades/"
PLANOS = (("topToAll", "TOP TO ALL"), ("allpPremium", "ALLP PREMIUM"), ("allpStart", "ALLP START"))


def _txt(s):
    s = re.sub(r"\s+", " ", str(s if s is not None else "").replace("\xa0", " ")).strip()
    return s if s and s.lower() not in ("null", "none") else None


def _cep(s):
    d = re.sub(r"\D", "", s or "")
    return f"{d[:5]}-{d[5:]}" if len(d) == 8 else None


def _planos(u: dict) -> list[dict]:
    out = []
    for chave, nome in PLANOS:
        p = u.get(chave) or {}
        antigo, atual = p.get("oldPrice") or None, p.get("currentPrice") or None
        if antigo is None and atual is None:
            continue
        if antigo is not None and atual is not None and atual < antigo:
            out.append({"nome": nome, "valor": float(antigo), "promo": float(atual)})
        else:
            out.append({"nome": nome, "valor": float(atual if atual is not None else antigo), "promo": None})
    return out


def coletar(http) -> list[dict]:
    d = http.json(URL)
    if not isinstance(d, list):
        raise RuntimeError("formato inesperado em /units")
    if len(d) >= 500:  # a fonte não pagina: se encher o limite, faltariam unidades
        raise RuntimeError("a Allp Fit devolveu 500 unidades (limite): aumentar o limit ou paginar")
    lista, vistos = [], set()
    for u in d:
        if u.get("_id") in vistos or u.get("inactive"):
            continue
        vistos.add(u.get("_id"))
        e = u.get("address") or {}
        rua = ", ".join(x for x in (_txt(e.get("street")), _txt(e.get("number"))) if x)
        lista.append(unidade(
            rede=REDE, unidade=_txt(u.get("name")), endereco=rua or None, bairro=_txt(e.get("neighborhood")),
            cidade=_txt(e.get("city")), uf=_txt(e.get("state")), cep=_cep(e.get("zip")),
            lat=float(u["latitude"]) if u.get("latitude") not in (None, "") else None,
            lon=float(u["longitude"]) if u.get("longitude") not in (None, "") else None,
            status="pré-venda" if u.get("preSale") else "ativa",
            planos=_planos(u),
            url=SITE + u["slug"] if u.get("slug") else None,
        ))
    return lista
