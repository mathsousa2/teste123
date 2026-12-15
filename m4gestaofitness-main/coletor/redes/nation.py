"""Nation CT — a página inicial nationct.com lista as unidades (cartão «Nation CT | <unidade>» com o link de compra e a
seção «Unidade / <nome> / Endereço»). Dois tipos de link de compra:
  • checkout.nationct.com/<dns>/<idFilial>/site/oportunidade (EVO/W12): planos e endereço pela API do checkout (_evo.py);
  • compras.nationct.com/<marca>/<sigla>/<id>/plans (Next.js): unidade e planos no JSON «__NEXT_DATA__» da página.
Status: data de inauguração do EVO no futuro = «pré-venda» (o selo «Pré-venda» do site ficou velho na Anália Franco,
inaugurada em 21/06/2025 segundo o EVO); compras com operationalStatus ≠ open = «em breve».
Planos: só mensais (Day Pass/«passe diário» fica de fora)."""
import datetime as dt
import html as html_mod
import json
import re

from ..base import unidade
from ._evo import Sessao

REDE = "Nation CT"
BASE = "https://nationct.com/"


def _linhas(pagina: str) -> list[str]:
    s = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", "", pagina, flags=re.S)
    s = re.sub(r'<a [^>]*href="\s*([^"]*?)\s*"[^>]*>', lambda m: "\n[A " + m.group(1) + "]\n", s)
    s = html_mod.unescape(re.sub(r"<[^>]+>", "\n", s))
    return [x for x in (re.sub(r"[\s‍]+", " ", y).strip() for y in s.split("\n")) if x]


def _enderecos_do_site(linhas: list[str]) -> dict[str, str]:
    out = {}
    for i, l in enumerate(linhas):
        if l == "Endereço" and i + 1 < len(linhas):
            nome = next((linhas[j] for j in range(i - 1, max(i - 4, 0), -1)
                         if not linhas[j].startswith("[A ") and linhas[j] not in ("Pré-venda", "Unidade")), None)
            if nome:
                out[nome] = linhas[i + 1]
    return out


def _do_checkout(http, dns: str, id_filial: str, nome: str, end_site: str | None, hoje: str) -> dict:
    s = Sessao(http, dns, id_filial)
    e = s.endereco()
    inaug = s.inaugurada(hoje)
    end = end_site or ", ".join(x for x in (e["rua"], e["numero"]) if x) or None
    c = re.search(r"(\d{5})-?(\d{3})", end_site or "")      # o CEP escrito no site vale mais que o cadastro do EVO
    cep = f"{c.group(1)}-{c.group(2)}" if c else e["cep"]
    return unidade(rede=REDE, unidade=nome, endereco=end, bairro=e["bairro"], cidade=e["cidade"], uf=e["uf"], cep=cep,
                   status="pré-venda" if inaug is False else "ativa", planos=s.planos(),
                   url=f"https://checkout.nationct.com/{dns}/{id_filial}/site/oportunidade")


def _do_compras(http, url: str) -> dict:
    pagina = http.get(url)
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', pagina, re.S)
    if not m:
        raise RuntimeError(f"{url}: sem __NEXT_DATA__")
    pp = json.loads(m.group(1))["props"]["pageProps"]
    u = pp.get("unit") or {}
    if not u:
        raise RuntimeError(f"{url}: unidade não encontrada ({pp.get('status')})")
    nomes = ((pp.get("translations") or {}).get("plans") or {}).get("names") or {}
    planos = []
    for p in pp.get("plans") or []:
        chave = p.get("plan") or ""
        if "pass" in chave:            # daily_pass / passe_diario
            continue
        preco = (p.get("membership") or {}).get("price")
        if preco is not None:
            planos.append({"nome": nomes.get(chave, chave), "valor": float(preco), "promo": None})
    return unidade(rede=REDE, unidade=(u.get("name") or "").strip(), endereco=u.get("address"), cidade=u.get("city"),
                   uf=u.get("state"), lat=u.get("latitude"), lon=u.get("longitude"),
                   status="ativa" if u.get("operationalStatus") == "open" else "em breve", planos=planos, url=url)


def coletar(http) -> list[dict]:
    hoje = dt.date.today().isoformat()
    linhas = _linhas(http.get(BASE))
    enderecos = _enderecos_do_site(linhas)
    lista, vistos = [], set()
    for i, l in enumerate(linhas):
        m = re.match(r"\[A (https://checkout\.nationct\.com/([a-z0-9]+)/(\d+)/site/oportunidade)\]$", l)
        if m and m.group(3) not in vistos:
            titulo = next((linhas[j] for j in range(i - 1, max(i - 12, -1), -1) if linhas[j].startswith("Nation CT |")), None)
            if not titulo:
                continue
            vistos.add(m.group(3))
            nome = titulo.split("|", 1)[1].strip()
            lista.append(_do_checkout(http, m.group(2), m.group(3), nome, enderecos.get(nome), hoje))
        m = re.match(r"\[A (https://compras\.nationct\.com/[a-z]+/[A-Z0-9]+/\d+/plans)\]$", l)
        if m and m.group(1) not in vistos:
            vistos.add(m.group(1))
            lista.append(_do_compras(http, m.group(1)))
    if not lista:
        raise RuntimeError("nenhum link de compra de unidade na página inicial (o site mudou?)")
    return lista
