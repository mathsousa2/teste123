"""Bio Ritmo — o site (Next.js) traz os dados no JSON embutido «__NEXT_DATA__» das próprias páginas:
/unidades lista todas (nome, endereço, posição, slug) e /unidades/<slug> traz os planos da unidade (preço mensal)."""
import json
import re
import urllib.parse

from ..base import unidade

REDE = "Bio Ritmo"
BASE = "https://www.bioritmo.com.br"


def _next_data(html: str) -> dict:
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html, re.S)
    if not m:
        raise RuntimeError("página sem __NEXT_DATA__ (o site mudou?)")
    return json.loads(m.group(1))["props"]["pageProps"]


def _cep(s: str | None) -> str | None:
    m = re.search(r"(\d{5})-?(\d{3})", s or "")
    return f"{m.group(1)}-{m.group(2)}" if m else None


def _rua_bairro_cidade(end: str) -> tuple[str | None, str | None, str | None]:
    """«Rua X, 950 - Tatuapé, São Paulo» / «Av. Y, 1380 - Pina - Recife» → (rua, bairro, cidade)."""
    end = (end or "").strip().rstrip(",")
    if " - " not in end:
        return end or None, None, None
    rua, _, resto = end.partition(" - ")
    partes = [p.strip() for p in re.split(r",| - ", resto) if p.strip()]
    if len(partes) < 2:
        return end, None, None
    bairro = re.sub(r"^(piso|andar|sala|loja|bloco)\b[^-]*-\s*", "", partes[-2], flags=re.I).strip()
    return rua.strip(), bairro or None, partes[-1]


def _do_mapa(embed: str | None) -> tuple[str | None, str | None]:
    """Cidade e UF do endereço escrito no mapa do Google embutido na página («…, São Paulo - SP, 04703-002»)."""
    m = re.search(r"!2s([^!\"]+)", embed or "")
    if not m:
        return None, None
    txt = urllib.parse.unquote(m.group(1)).replace("+", " ")
    m = re.search(r",\s*([^,]+?)\s*-\s*([A-Z]{2})\b", txt)
    return (m.group(1).strip(), m.group(2)) if m else (None, None)


def _brl(v) -> str:
    return f"R$ {float(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _planos(planos: list) -> tuple[list[dict], str | None, bool]:
    out, matriculas, nao_inaugurado = [], set(), bool(planos)
    for p in planos or []:
        if p.get("price") is None:
            continue
        cheio = float(p["price"])
        promo = None
        d = p.get("discount") or {}
        if d.get("amount"):
            if (d.get("kind") or "").lower().startswith("perc"):
                promo = round(cheio * (1 - float(d["amount"]) / 100), 2)
            elif (d.get("kind") or "").lower() in ("value", "fixed", "amount", "valor"):
                promo = round(cheio - float(d["amount"]), 2)
        out.append({"nome": (p.get("displayName") or p.get("name") or "").strip(), "valor": cheio, "promo": promo})
        ii = p.get("initialInvestment") or {}
        if ii.get("itemFinalPrice") is not None:
            matriculas.add(float(ii["itemFinalPrice"]))
        nao_inaugurado = nao_inaugurado and bool(p.get("notInaugurated"))
    return out, (_brl(matriculas.pop()) if len(matriculas) == 1 else None), nao_inaugurado


def coletar(http) -> list[dict]:
    locais = _next_data(http.get(f"{BASE}/unidades")).get("locations") or []
    if not locais:
        raise RuntimeError("nenhuma unidade em /unidades")
    lista = []
    for l in locais:
        a = l.get("attributes") or {}
        slug = a.get("slug")
        rua, bairro, cidade = _rua_bairro_cidade(a.get("Endereco") or "")
        comp = a.get("Complemento") or ""
        muf = re.match(r"\s*([A-Z]{2})\b", comp)
        uf = muf.group(1) if muf else None
        planos, matricula, nao_inaug = [], None, False
        if slug:
            pp = _next_data(http.get(f"{BASE}/unidades/{slug}"))
            planos, matricula, nao_inaug = _planos(pp.get("plans") or [])
            if not cidade or not uf:
                c2, uf2 = _do_mapa(((pp.get("unitFiltered") or {}).get("attributes") or {}).get("embedMap"))
                cidade, uf = cidade or c2, uf or uf2
        if not uf:  # a sigla da unidade traz a UF na 4ª-5ª letra (BBR SP CTAT01, BBR PA CUMA01)
            sig = re.match(r"BBR([A-Z]{2})", ((pp.get("unitFiltered") or {}).get("attributes") or {}).get("Acronimo") or "") if slug else None
            uf = sig.group(1) if sig else None
        if not cidade:  # último recurso: o nome da unidade traz a cidade («Shopping Iguatemi - São José do Rio Preto»)
            nome = a.get("Nome") or ""
            cidade = nome.rpartition(" - ")[2].strip() if " - " in nome else None
        endereco = (a.get("Endereco") or "").strip()
        if comp.strip():
            endereco = f"{endereco} - {comp.strip()}"
        lista.append(unidade(
            rede=REDE, unidade=(a.get("Nome") or "").strip(), endereco=endereco or None, bairro=bairro, cidade=cidade,
            uf=uf, cep=_cep(comp), lat=float(a["latitude"]) if a.get("latitude") is not None else None,
            lon=float(a["longitude"]) if a.get("longitude") is not None else None,
            status="em breve" if nao_inaug else "ativa", planos=planos, matricula=matricula,
            url=f"{BASE}/unidades/{slug}" if slug else None,
        ))
    return lista
