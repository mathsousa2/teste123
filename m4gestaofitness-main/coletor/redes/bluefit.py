"""Bluefit — API pública (Xano) que o próprio site usa: a lista de unidades da página «Academias»
(api:DYXo6VdR/unidades?page=N, 6 por página, com nextPage) e a página de cada unidade (api:dW0iy1K_/unidade?slug=…,
com endereço, posição e os planos «de X por Y»). Um pedido por unidade: ~280 pedidos, ~7 min com a pausa."""
import re
import urllib.parse

from ..base import unidade

REDE = "Bluefit"
XANO = "https://x5ps-wz9s-zww5.b2.xano.io"
LISTA = XANO + "/api:DYXo6VdR/unidades?userLat=&userLng=&slugToHide=&aula_id=&page={pagina}"
UNIDADE = XANO + "/api:dW0iy1K_/unidade?slug={slug}"
SITE = "https://www.bluefit.com.br/academia/"


def _txt(s):
    s = re.sub(r"\s+", " ", str(s if s is not None else "").replace("\xa0", " ")).strip()
    return s if s and s.lower() not in ("null", "none") else None


def _cep(s):
    d = re.sub(r"\D", "", s or "")
    return f"{d[:5]}-{d[5:]}" if len(d) == 8 else None


def _num(s):
    m = re.search(r"\d+(?:[.,]\d+)?", s or "")
    return float(m.group(0).replace(",", ".")) if m else None


def _planos(lista) -> list[dict]:
    out = []
    for p in sorted(lista or [], key=lambda p: p.get("order") or 0):
        atual = p.get("totalValue")
        atual = float(atual) if atual is not None else None
        # «de 139.90 por» = preço cheio; totalValue = o que se paga agora (1º mês, ou 0 em «Pague em 2027»)
        cheio = _num(p.get("promotionalValueCompleteDescription"))
        if cheio is not None:
            out.append({"nome": _txt(p.get("name")) or "plano", "valor": cheio,
                        "promo": atual if atual is not None and atual < cheio else None})
        else:
            out.append({"nome": _txt(p.get("name")) or "plano", "valor": atual, "promo": None})
    return out


def _status(nome: str) -> str:
    n = (nome or "").lower()
    if "pré-venda" in n or "pre-venda" in n or "pré venda" in n:
        return "pré-venda"
    if "em breve" in n or "inaugura em" in n:
        return "em breve"
    return "ativa"


def coletar(http) -> list[dict]:
    slugs, pagina = [], 1
    while pagina:
        d = http.json(LISTA.format(pagina=pagina))
        for u in d.get("unidades") or []:
            if u.get("slug") and u["slug"] not in slugs:
                slugs.append(u["slug"])
        prox = d.get("nextPage")
        pagina = prox if prox and prox > pagina else None
        if pagina and pagina > 200:  # trava de segurança contra paginação em laço
            raise RuntimeError("paginação da Bluefit passou de 200")
    lista = []
    for slug in slugs:
        u = (http.json(UNIDADE.format(slug=urllib.parse.quote(slug))) or {}).get("unidade") or {}
        if not u or u.get("status") is False:
            continue
        e = u.get("endereco") or {}
        pos = ((e.get("lat_long") or {}).get("data")) or {}
        cid = e.get("cidade") or {}
        rua = ", ".join(x for x in (_txt(e.get("rua")), _txt(e.get("numero"))) if x)
        if _txt(e.get("complemento")):
            rua += " - " + _txt(e["complemento"])
        lista.append(unidade(
            rede=REDE, unidade=_txt(u.get("nome")), endereco=rua or None, bairro=_txt(e.get("bairro")),
            cidade=_txt(cid.get("nome")), uf=_txt((cid.get("estado") or {}).get("nome")), cep=_cep(e.get("cep")),
            lat=float(pos["lat"]) if pos.get("lat") is not None else None,
            lon=float(pos["lng"]) if pos.get("lng") is not None else None,
            status=_status(u.get("nome")), planos=_planos(u.get("planos")),
            url=SITE + slug,
        ))
    return lista
