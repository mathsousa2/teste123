"""Smart Fit — API pública do próprio site (a mesma que a página «Academias» usa): /academias.json?uf=XX&page=N,
8 unidades por página, com endereço, posição, aberta ou não e os preços FIT / SMART / BLACK por unidade.
Modelo para os outros coletores."""
import re

from ..base import unidade

REDE = "Smart Fit"
UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
       "RO", "RR", "RS", "SC", "SE", "SP", "TO"]
URL = "https://www.smartfit.com.br/academias.json?uf={uf}&page={pagina}"


def _planos(prices: dict) -> list[dict]:
    out = []
    for nome in ("fit", "smart", "black"):
        p = (prices or {}).get(nome)
        if not p:
            continue
        cheio = p.get("original_price_no_format") or p.get("value")
        promo = p.get("value") if p.get("value") is not None and cheio is not None and p["value"] < cheio else None
        out.append({"nome": nome.upper(), "valor": cheio, "promo": promo})
    return out


def _endereco(a: dict) -> dict:
    linha1 = (a.get("first_line") or "").strip().rstrip(".")
    rua, _, bairro = linha1.rpartition(" - ") if " - " in linha1 else (linha1, "", "")
    m = re.match(r"\s*(.*?),\s*([A-Z]{2})\s*-\s*(\d{5})-?(\d{3})", a.get("second_line") or "")
    pos = a.get("position") or {}
    return {
        "endereco": rua.strip() or None, "bairro": bairro.strip() or None,
        "cidade": m.group(1) if m else None, "uf": m.group(2) if m else None, "cep": f"{m.group(3)}-{m.group(4)}" if m else None,
        "lat": float(pos["latitude"]) if pos.get("latitude") else None, "lon": float(pos["longitude"]) if pos.get("longitude") else None,
    }


def coletar(http) -> list[dict]:
    lista, vistos = [], set()
    for uf in UFS:
        pagina = 1
        while pagina:
            d = http.json(URL.format(uf=uf, pagina=pagina))
            for l in d.get("locations") or []:
                if l.get("id") in vistos or l.get("is_digital"):
                    continue
                vistos.add(l.get("id"))
                lista.append(unidade(
                    rede=REDE, unidade=(l.get("name") or "").strip(), **_endereco(l.get("address") or {}),
                    status="ativa" if l.get("opened") else "em breve",
                    planos=_planos(l.get("prices") or {}),
                    url=f"https://www.smartfit.com.br/academias/{l.get('permalink')}" if l.get("permalink") else None,
                ))
            pagina = d.get("next_page")
            if pagina and pagina > 400:  # trava de segurança contra paginação em laço
                raise RuntimeError(f"paginação passou de 400 em {uf}")
    return lista
