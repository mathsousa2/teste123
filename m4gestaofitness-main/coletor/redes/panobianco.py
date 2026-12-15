"""Panobianco — as duas fontes públicas que o próprio site usa:
- lista: função `units-json` (Supabase da Panobianco) chamada pela página «Academias» (www.panobiancoacademia.com.br/academias),
  com nome, endereço, posição, pré-venda e o código EVO de cada unidade;
- planos: o checkout oficial (checkout.panobiancoacademia.com.br/?id=N) lê /api/app/public/site/dados/N — um pedido por unidade.
Unidade que «ainda não vende planos online» vem com planos vazios (None), nunca inventados."""
import datetime as dt
import re
import urllib.error

from ..base import Bloqueado, unidade

REDE = "Panobianco"
LISTA = "https://havowcqyoaeotzzqgcfp.supabase.co/functions/v1/units-json?limit=9999"
DADOS = "https://checkout.panobiancoacademia.com.br/api/app/public/site/dados/{id}"
PAGINA = "https://www.panobiancoacademia.com.br/academias/{slug}"
CHECKOUT = "https://checkout.panobiancoacademia.com.br/?id={id}"
MAX_UNIDADES = 3000  # trava de segurança


def _limpo(s) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()


def _planos(d: dict) -> tuple[list[dict] | None, str | None]:
    planos, matricula = [], None
    for p in d.get("planos") or []:
        if not p.get("valor"):
            continue  # R$ 0: aula experimental / acesso Wellhub, não é mensalidade
        # promo_valor 0 = «2º mês grátis»: não é preço de mensalidade, fica sem promo (o cheio continua certo)
        promo = p.get("promo_valor") if p.get("promo_meses") and (p.get("promo_valor") or 0) > 0 else None
        planos.append({"nome": _limpo(p.get("nome")).upper() or None, "valor": float(p["valor"]),
                       "promo": float(promo) if promo is not None else None})
        for r in p.get("resumo") or []:
            if matricula is None and "matr" in (r.get("rotulo") or "").lower():
                matricula = f"{_limpo(r.get('rotulo'))}: {_limpo(r.get('valor'))}"
    return (planos or None), matricula


def coletar(http) -> list[dict]:
    lista_api = http.json(LISTA)
    if not isinstance(lista_api, list):
        lista_api = lista_api.get("items") or lista_api.get("data") or []
    if len(lista_api) > MAX_UNIDADES:
        raise RuntimeError(f"units-json trouxe {len(lista_api)} unidades (trava {MAX_UNIDADES})")
    hoje = dt.date.today().isoformat()
    lista, vistos = [], set()
    for u in lista_api:
        chave = u.get("id") or u.get("evo_id")
        if chave in vistos:
            continue
        vistos.add(chave)
        evo = u.get("evo_id")
        planos = matricula = None
        if evo:
            try:
                planos, matricula = _planos(http.json(DADOS.format(id=evo)))
            except Bloqueado:
                raise
            except (urllib.error.URLError, ValueError, TimeoutError):
                planos = None  # checkout da unidade fora do ar: sem preço, sem inventar
        if u.get("is_presale") is True or "prevenda" in (u.get("search_terms") or []):
            status = "pré-venda"
        elif u.get("opening_date") and str(u["opening_date"])[:10] > hoje:
            status = "em breve"
        else:
            status = "ativa"
        rua = ", ".join(x for x in (_limpo(u.get("address")), _limpo(u.get("number"))) if x)
        cep = re.sub(r"\D", "", u.get("zip") or "")
        urls = [PAGINA.format(slug=u["slug"])] if u.get("slug") else []
        if evo:
            urls.append(CHECKOUT.format(id=evo))
        lista.append(unidade(
            rede=REDE, unidade=_limpo(u.get("name")),
            endereco=rua or None, bairro=_limpo(u.get("neighborhood")) or None,
            cidade=_limpo(u.get("city")) or None, uf=_limpo(u.get("state")) or None,
            cep=f"{cep[:5]}-{cep[5:]}" if len(cep) == 8 else None,
            lat=float(u["lat"]) if isinstance(u.get("lat"), (int, float)) else None,
            lon=float(u["lng"]) if isinstance(u.get("lng"), (int, float)) else None,
            status=status, planos=planos, matricula=matricula,
            url=" + ".join(urls) or None,
        ))
    return lista
