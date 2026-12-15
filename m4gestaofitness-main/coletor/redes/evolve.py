"""Evolve (Centro-Oeste) — site em Framer, páginas já renderizadas no servidor.
/unidades: cartões com slug, latitude, longitude e nome. /unidades/<slug>: nome + endereço no topo e, no CMS embutido
da página, a lista de planos da unidade como JSON ([{"name","price","promoPrice","adesao","fidelidade",...}]).
Cidade: o site só escreve a cidade no NOME quando não é Brasília («EVOLVE - ANÁPOLIS - GO»); sem sufixo = DF/Brasília
(rede do DF). Os apelidos do nome (LEM, Águas Lindas…) viram o nome oficial do município pela tabela APELIDOS."""
import html as html_mod
import json
import re

from ..base import unidade

REDE = "Evolve"
BASE = "https://www.academiaevolve.com.br"
APELIDOS = {"LEM": "Luís Eduardo Magalhães", "ÁGUAS LINDAS": "Águas Lindas de Goiás", "GOIANIA": "Goiânia",
            "VALPARAÍSO (SHOPPING SUL)": "Valparaíso de Goiás", "VALPARAÍSO": "Valparaíso de Goiás"}


def _textos(pagina: str) -> list[str]:
    achados = re.findall(r'<(?:p|h\d)[^>]*class="framer-text[^"]*"[^>]*>(.*?)</(?:p|h\d)>', pagina, re.S)
    return [html_mod.unescape(re.sub(r"<[^>]+>", "", x)).strip() for x in achados]


def _cartoes(pagina: str) -> list[tuple[str, float, float, str]]:
    """Sequência slug, lat, lon, nome repetida em cada cartão."""
    t, out, vistos = _textos(pagina), [], set()
    num = re.compile(r"^-?\d{1,2}\.\d+$")
    for i in range(len(t) - 3):
        slug, lat, lon, nome = t[i:i + 4]
        if re.fullmatch(r"[a-z0-9-]+", slug) and num.match(lat) and num.match(lon) and nome.upper().startswith("EVOLVE"):
            if slug not in vistos:
                vistos.add(slug)
                out.append((slug, float(lat), float(lon), nome))
    return out


def _cidade_uf(nome: str) -> tuple[str, str]:
    partes = [p.strip() for p in nome.split(" - ")]
    if len(partes) >= 3 and re.fullmatch(r"[A-Z]{2}", partes[-1]):
        meio = " - ".join(partes[1:-1])
        return APELIDOS.get(meio.upper(), meio.title().replace(" De ", " de ").replace(" Do ", " do ")), partes[-1]
    return "Brasília", "DF"


def _planos(pagina: str, nome: str) -> tuple[list[dict], str | None]:
    # registro do CMS serializado: …"string","<NOME>",{"type":6,…},"[{\"name\":…}]"
    i = pagina.find('"string",' + json.dumps(nome, ensure_ascii=False))
    if i < 0:
        return [], None
    m = re.match(r'"string",(?:"(?:[^"\\]|\\.)*"),\{[^{}]*\},"(\[(?:[^"\\]|\\.)*\])"', pagina[i:i + 20000])
    if not m:
        return [], None
    try:
        brutos = json.loads(json.loads(f'"{m.group(1)}"'))
    except ValueError:
        return [], None
    planos, adesoes = [], []
    for p in brutos if isinstance(brutos, list) else []:
        if not isinstance(p, dict) or p.get("price") is None:
            continue
        planos.append({"nome": p.get("name"), "valor": float(p["price"]),
                       "promo": float(p["promoPrice"]) if p.get("promoPrice") is not None else None})
        if p.get("adesao") is not None:
            adesoes.append(f"{p.get('name')} R$ {float(p['adesao']):.2f}".replace(".", ","))
        elif any("sem adesão" in str(f).lower() for f in p.get("features") or []):
            adesoes.append(f"{p.get('name')} grátis")
    return planos, (" / ".join(adesoes) or None)


def _cep(s: str) -> str | None:
    m = re.search(r"(\d{5})-?(\d{3})", s or "")
    return f"{m.group(1)}-{m.group(2)}" if m else None


def coletar(http) -> list[dict]:
    cartoes = _cartoes(http.get(f"{BASE}/unidades"))
    if not cartoes:
        raise RuntimeError("nenhuma unidade em /unidades (o site mudou?)")
    lista = []
    for slug, lat, lon, nome in cartoes:
        pagina = http.get(f"{BASE}/unidades/{slug}")
        t = _textos(pagina)
        endereco = None
        if nome in t:
            k = t.index(nome) + 1
            if k < len(t) and t[k] and t[k] != nome:
                endereco = t[k]
        cidade, uf = _cidade_uf(nome)
        bairro = None
        if endereco and " - " in endereco:
            bairro = re.sub(r",?\s*\d{5}-?\d{3}.*$", "", endereco.rpartition(" - ")[2]).strip(" ,") or None
        if bairro and re.fullmatch(r"[A-Z]{2}", bairro):  # «St. Central - Gama, Brasília - DF»
            bairro = None
        if not bairro and uf == "DF":
            bairro = re.sub(r"\s+II$", "", nome.split(" - ", 1)[-1]).title()
        planos, matricula = _planos(pagina, nome)
        em_breve = any("INAUGURAÇÃO EM BREVE" in x.upper() for x in t)
        lista.append(unidade(
            rede=REDE, unidade=nome, endereco=endereco, bairro=bairro, cidade=cidade, uf=uf, cep=_cep(endereco or ""),
            lat=lat, lon=lon, status="em breve" if em_breve else "ativa", planos=planos, matricula=matricula,
            url=f"{BASE}/unidades/{slug}",
        ))
    return lista
