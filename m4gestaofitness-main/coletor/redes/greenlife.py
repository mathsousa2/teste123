"""Greenlife (CE + SP) — site WordPress sem API de unidades: a página inicial lista os cartões (link /unidade/<slug>/,
nome, endereço curto) e cada página de unidade tem o mapa do Google embutido com o endereço completo (bairro, cidade,
UF, CEP) e a posição (!3d lat / !2d lon). O site NÃO publica preços (CT Greenlife só em imagem): planos = None.
Cidade: ~16 unidades de Fortaleza só escrevem «Rua X, 123» (nem a página nem o mapa dizem a cidade). Nesses casos a
cidade fica «Fortaleza - CE» SÓ se o ponto do mapa da própria página cair dentro do retângulo do município (FORTALEZA);
fora dele fica None. Posição repetida entre duas unidades (o site copiou o mapa de uma na outra) é descartada."""
import html as html_mod
import re
import urllib.parse

from ..base import unidade

REDE = "Greenlife"
BASE = "https://greenlifeacademias.com.br/"

CARTAO = re.compile(r'<a href="(https://greenlifeacademias\.com\.br/unidade/[^"/]+/)" class="box-unidade">.*?'
                    r'<div class="detalhes">\s*<h3>(.*?)</h3>.*?class="[^"]*endereco[^"]*">.*?<p>(.*?)</p>', re.S)


def _limpo(s: str) -> str:
    return re.sub(r"\s+", " ", html_mod.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()


def _mapa(pagina: str) -> dict:
    m = re.search(r'<iframe[^>]+src="https://www\.google\.com/maps/embed\?pb=([^"]+)"', pagina)
    if not m:
        return {}
    pb = html_mod.unescape(m.group(1))
    out = {}
    la, lo = re.search(r"!3d(-?\d+\.\d+)", pb), re.search(r"!2d(-?\d+\.\d+)", pb)
    if la and lo:
        out["lat"], out["lon"] = float(la.group(1)), float(lo.group(1))
    s = re.search(r"!2s([^!]+)", pb)
    if s:
        out.update(_partes(urllib.parse.unquote(s.group(1)).replace("+", " ")))
    return out


def _partes(end: str) -> dict:
    """«Rua X, 10 - Bairro, Cidade - UF, 00000-000» (ou «… Cidade/UF») → bairro, cidade, uf, cep."""
    out = {}
    c = re.search(r"(\d{5})-?(\d{3})", end)
    if c:
        out["cep"] = f"{c.group(1)}-{c.group(2)}"
    m = re.search(r"(?:-\s*([^,\-–]+?)\s*,\s*)?([^,\-–/]+?)\s*(?:-|/)\s*([A-Z]{2})\b(?:,|$|\s)", end)
    if m:
        out["cidade"], out["uf"] = re.sub(r"^[\d\s,]+", "", m.group(2)).strip(), m.group(3)
        if m.group(1):
            out["bairro"] = m.group(1).strip()
    else:
        m = re.search(r"\s-\s*([^,\-–]+?)\s*,\s*([^\d,\-–]+)$", end)   # «… - Centro, Maranguape» (sem UF)
        if m:
            out["bairro"], out["cidade"] = m.group(1).strip(), m.group(2).strip()
    return out


FORTALEZA = (-3.894, -3.692, -38.637, -38.401)   # lat mín, lat máx, lon mín, lon máx (retângulo do município)
CEARA = (-7.9, -2.7, -41.5, -37.2)                # retângulo do estado: só para a UF quando o endereço não a diz


def _dentro(caixa, lat, lon) -> bool:
    return lat is not None and lon is not None and caixa[0] <= lat <= caixa[1] and caixa[2] <= lon <= caixa[3]


def coletar(http) -> list[dict]:
    cartoes, vistos = [], set()
    for url, nome, endereco in CARTAO.findall(http.get(BASE)):
        if url not in vistos:
            vistos.add(url)
            cartoes.append((url, _limpo(nome), _limpo(endereco)))
    if not cartoes:
        raise RuntimeError("nenhum cartão de unidade na página inicial (o site mudou?)")
    lista = []
    for url, nome, endereco in cartoes:
        info = _partes(endereco)
        mapa = _mapa(http.get(url))
        for k, v in mapa.items():
            info.setdefault(k, v)
        if not info.get("cidade") and _dentro(FORTALEZA, info.get("lat"), info.get("lon")):
            info["cidade"], info["uf"] = "Fortaleza", "CE"
        if info.get("cidade") and not info.get("uf") and _dentro(CEARA, info.get("lat"), info.get("lon")):
            info["uf"] = "CE"
        lista.append(unidade(rede=REDE, unidade=nome, endereco=endereco or None, bairro=info.get("bairro"),
                             cidade=info.get("cidade"), uf=info.get("uf"), cep=info.get("cep"),
                             lat=info.get("lat"), lon=info.get("lon"), status="ativa", planos=None, url=url))
    pos = {}
    for u in lista:
        if u["lat"] is not None:
            pos.setdefault((u["lat"], u["lon"]), []).append(u)
    for repetidas in pos.values():
        if len(repetidas) > 1:
            for u in repetidas:
                u["lat"] = u["lon"] = None
    return lista
