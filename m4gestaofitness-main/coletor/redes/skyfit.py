"""SkyFit — API pública do próprio site (a mesma que a página de matrícula usa): api.skyfitacademia.com/api/v1/site/units
(lista inteira numa resposta, com endereço e posição) + /site/plans?branchId=N por unidade (nome do plano no site, valor
e meses). Um pedido de planos por unidade: ~390 pedidos, ~10 min com a pausa."""
import re

from ..base import unidade

REDE = "SkyFit"
API = "https://api.skyfitacademia.com/api/v1/site"
SITE = "https://skyfitacademia.com"


def _txt(s):
    s = re.sub(r"\s+", " ", (s or "").replace("\xa0", " ")).strip()
    return s if s and s.lower() not in ("null", "none") else None


def _cep(s):
    d = re.sub(r"\D", "", s or "")
    return f"{d[:5]}-{d[5:]}" if len(d) == 8 else None


def _planos(lista) -> list[dict]:
    out = []
    for p in lista or []:
        if p.get("isAvulsa"):
            continue
        meses = int(p.get("months") or 1) or 1
        valor = p.get("value")
        mensal = round(float(valor) / meses, 2) if valor is not None else None
        promo = p.get("valuePromotionalPeriod")
        promo = round(float(promo), 2) if promo and mensal is not None and float(promo) < mensal else None
        nome = _txt(p.get("siteDisplayName")) or _txt(p.get("name")) or "plano"
        out.append({"nome": nome.upper(), "valor": mensal, "promo": promo})
    return out


def coletar(http) -> list[dict]:
    unidades = http.json(f"{API}/units")
    if not isinstance(unidades, list):
        raise RuntimeError("formato inesperado em /site/units")
    lista, vistos = [], set()
    for u in unidades:
        if u.get("id") in vistos:
            continue
        vistos.add(u.get("id"))
        planos = _planos(http.json(f"{API}/plans?branchId={u['branchId']}")) if u.get("hasPlans") and u.get("branchId") else []
        lista.append(unidade(
            # o nome é o «name» da API, como na coleta anterior (o banco casa por rede + unidade + cidade)
            rede=REDE, unidade=_txt(u.get("name")) or _txt(u.get("tradeName")), endereco=_txt(u.get("street")),
            bairro=_txt(u.get("neighborhood")), cidade=_txt(u.get("city")), uf=_txt(u.get("state")), cep=_cep(u.get("zipCode")),
            lat=float(u["latitude"]) if u.get("latitude") is not None else None,
            lon=float(u["longitude"]) if u.get("longitude") is not None else None,
            status="ativa",  # a API não diz se a unidade está em obra / pré-venda
            planos=planos,
            url=f"{SITE}/matricula?unidade={u['id']}" if u.get("id") else None,
        ))
    return lista
