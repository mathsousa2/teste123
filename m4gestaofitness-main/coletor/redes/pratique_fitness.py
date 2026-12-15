"""Pratique Fitness — a API pública do próprio site (pratiquefitness.com.br/wp-json/pratique/v1/unidades), a mesma que a página
de cada unidade (/unidade/<slug>) lê e que alimenta o script#unit-data de /unidades-pratique/. UM pedido traz todas.
Só Brasil (a rede tem unidades na Argentina e nos EUA, em outra moeda).

Planos: a fonte pública traz só a mensalidade «a partir de» (`preco`, e `preco_de` quando há preço riscado). O detalhe por plano
(PLUS SLIM + Nutri etc.) mora no sistema da Tecace (pratique.tecace.com.br), que não é lido aqui.
Status: `tarja` «pre»/«breve» (o campo `pre_venda` é legado e sujo — o próprio site avisa e não usa)."""
import re

from ..base import unidade

REDE = "Pratique Fitness"
API = "https://pratiquefitness.com.br/wp-json/pratique/v1/unidades"
PAGINA = "https://pratiquefitness.com.br/unidade/{slug}"
MAX_UNIDADES = 2000  # trava de segurança


def _limpo(s) -> str:
    return re.sub(r"\s+", " ", str(s or "")).replace("|", "/").strip()


def _num(s) -> float | None:
    m = re.search(r"(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})", str(s or ""))
    return float(m.group(1).replace(".", "") + "." + m.group(2)) if m else None


def _endereco(end: str) -> dict:
    """«R. X, 100 - Bairro, Cidade - UF, Brasil» (com variações) → partes. Cidade incerta fica None."""
    s = _limpo(end).rstrip(".")
    cep = None
    m = re.search(r",?\s*(\d{5})-?(\d{3})\s*$", s)
    if m:
        cep, s = f"{m.group(1)}-{m.group(2)}", s[:m.start()]
    s = re.sub(r",\s*Brasil\s*$", "", s, flags=re.I).strip()
    m = (re.search(r"^(.*?)\s*(?:[-–,]\s*)?\b([A-Z]{2})$", s)
         or re.search(r"^(.*?)\s*(?:[-–,]\s*)?\b([A-Z]{2})\s*,\s*[^,]*$", s))  # «… - MG, Betim»
    if not m:
        return {"endereco": s or None, "bairro": None, "cidade": None, "uf": None, "cep": cep, "_ambiguo": None}
    cab, uf = m.group(1).strip(" ,-–"), m.group(2)
    partes = [p.strip() for p in re.split(r"\s+[-–]\s+", cab) if p.strip()] or [cab]
    if len(partes) > 2 and re.fullmatch(r"\d+\w?", partes[1]):  # «R. Araticum – 200 – Bairro…»
        partes = [f"{partes[0]}, {partes[1]}"] + partes[2:]
    rua, bairro, cidade, ambiguo = partes[0], None, None, None
    ult = partes[-1] if len(partes) > 1 else None
    if ult and ("," in ult or ". " in ult):
        bairro, _, cidade = ult.rpartition("," if "," in ult else ". ")
        bairro, cidade = bairro.strip() or None, cidade.strip()
    elif ult and len(partes) > 2:
        bairro, cidade = partes[-2], ult
    elif ult:
        ambiguo = ult          # «Rua X, 10 - Centro Biguaçu - SC»: bairro e cidade grudados
    elif "," in rua:
        pedacos = [p.strip() for p in rua.split(",")]
        if len(pedacos) >= 3:
            rua, cidade = ", ".join(pedacos[:-1]), pedacos[-1]
    return {"endereco": rua, "bairro": bairro, "cidade": cidade, "uf": uf, "cep": cep, "_ambiguo": ambiguo}


def coletar(http) -> list[dict]:
    dados = http.json(API)
    if isinstance(dados, dict):
        dados = dados.get("units") or []
    if len(dados) > MAX_UNIDADES:
        raise RuntimeError(f"{len(dados)} unidades na API (trava {MAX_UNIDADES})")
    br = [u for u in dados if (u.get("pais") or "BR") == "BR"]
    partes = {id(u): _endereco(u.get("end")) for u in br}
    cidades = {p["cidade"] for p in partes.values() if p["cidade"]}
    lista, vistos = [], set()
    for u in br:
        if u.get("id") in vistos:
            continue
        vistos.add(u.get("id"))
        p = dict(partes[id(u)])
        amb = p.pop("_ambiguo")
        if amb:  # resolve «Centro Biguaçu» com as cidades que as outras unidades deram sem dúvida
            cid = max((c for c in cidades if amb == c or amb.endswith(" " + c)), key=len, default=None)
            if cid:
                p["cidade"], p["bairro"] = cid, amb[: -len(cid)].strip() or None
            else:
                p["endereco"] = _limpo(u.get("end"))  # inteiro: a carga localiza pelo endereço
        preco, preco_de = _num(u.get("preco")), _num(u.get("preco_de"))
        planos = None
        if preco is not None:
            cheio = preco_de if preco_de and preco_de > preco else preco
            planos = [{"nome": "MENSALIDADE (a partir de)", "valor": cheio, "promo": preco if cheio != preco else None}]
        tarja = (u.get("tarja") or "").lower()
        status = "pré-venda" if tarja == "pre" else "em breve" if (tarja == "breve" or u.get("em_breve")) else "ativa"
        url = re.sub(r"\?.*$", "", u.get("url") or "")
        if not url or "whatsapp" in url:
            url = PAGINA.format(slug=u["slug"]) if u.get("slug") else None
        lista.append(unidade(
            rede=REDE, unidade=_limpo(u.get("nome")).title(), **p,
            lat=float(u["lat"]) if isinstance(u.get("lat"), (int, float)) and u["lat"] else None,
            lon=float(u["lng"]) if isinstance(u.get("lng"), (int, float)) and u["lng"] else None,
            status=status, planos=planos, url=url,
        ))
    return lista
