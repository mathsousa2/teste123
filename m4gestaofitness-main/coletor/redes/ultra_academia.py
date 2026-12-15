"""Ultra Academia — o próprio site (ultraacademia.com.br, sistema ControlGym), em HTML:
- lista: index.php?AC=Unidades (todos os cards: nome, endereço, bairro/cidade/UF, CEP; «EM BREVE» = sem link de matrícula);
- planos: index.php?AC=Produtos&a1=N, um pedido por unidade aberta (nome do plano, «DE R$ X» = cheio, valor do card = promo
  quando o rótulo diz «Na Primeira Mensalidade»).
O site não expõe lat/lon (a carga localiza pelo endereço)."""
import html
import re

from ..base import unidade

REDE = "Ultra Academia"
BASE = "https://ultraacademia.com.br/"
LISTA = BASE + "index.php?AC=Unidades"
PRODUTOS = BASE + "index.php?AC=Produtos&a1={id}"
MAX_UNIDADES = 1000  # trava de segurança


def _txt(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def _num(s: str) -> float | None:
    m = re.search(r"(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})", s or "")
    return float(m.group(1).replace(".", "") + "." + m.group(2)) if m else None


def _cards(pagina: str) -> list[dict]:
    out = []
    for b in pagina.split('<div class="card-body">')[1:]:
        b = b.split('<div class="card py-3"')[0]
        campos = [_txt(x) for x in re.findall(r"<(?:h5|p)\b[^>]*>(.*?)</(?:h5|p)>", b, re.S)]
        if not campos or not campos[0]:
            continue
        m = re.search(r"AC=Produtos&(?:amp;)?a1=(\w+)", b)
        linha2 = campos[2] if len(campos) > 2 else ""
        mb = re.match(r"(?:(.*),\s*)?(.+?)\s*-\s*([A-Z]{2})\s*$", linha2)
        cep = next((re.sub(r"\D", "", c) for c in campos if c.lower().startswith("cep")), "")
        out.append({
            "unidade": campos[0], "endereco": campos[1] if len(campos) > 1 else None,
            "bairro": (mb.group(1) or "").strip() or None if mb else None,
            "cidade": mb.group(2).strip() if mb else None, "uf": mb.group(3) if mb else None,
            "cep": f"{cep[:5]}-{cep[5:]}" if len(cep) == 8 else None,
            "id": m.group(1) if m else None, "em_breve": "EM BREVE" in _txt(b).upper(),
        })
    return out


def _planos(pagina: str) -> tuple[list[dict] | None, str | None]:
    pagina = pagina.split("Outros planos dispon")[0]
    planos, taxa = [], []
    for b in re.split(r"cardProd0[12]_Title", pagina)[1:]:  # cardProd01 = card comum, cardProd02 = «mais vantajoso»
        nome = _txt(b.split("</span>")[0].split(">", 1)[-1]).upper()
        b = re.sub(r'<table style="margin-top:25px;">.*?</table>', "", b, flags=re.S)  # tabela de benefícios
        de = re.search(r'class="rotulo_x0[^"]*"[^>]*>([^<]*)<', b)
        p1 = re.search(r'class="valor_produto_p1[^"]*"[^>]*>([^<]*)<', b)
        p2 = re.search(r'class="valor_produto_p2[^"]*"[^>]*>([^<]*)<', b)
        rot = re.search(r'class="rotulo_x00[^"]*"[^>]*>([^<]*)<', b)
        card = _num((p1.group(1).strip() if p1 else "") + (p2.group(1).strip() if p2 else ""))
        cheio = _num(html.unescape(de.group(1))) if de else None
        primeira = rot and "primeira" in rot.group(1).lower()
        if cheio is not None:
            valor, promo = cheio, card if card is not None and card < cheio else None
        elif card is not None and not primeira:
            valor, promo = card, None
        else:
            continue  # só o preço da 1ª mensalidade, sem o cheio: não inventa
        if not nome:
            continue
        planos.append({"nome": nome, "valor": valor, "promo": promo})
        desc = re.search(r'class="descricao_produto[^"]*"[^>]*>(.*?)</span>', b, re.S)
        if desc and "taxa zero" in _txt(desc.group(1)).lower():
            taxa.append(f"{nome}: Taxa Zero")
    return (planos or None), (" / ".join(taxa) or None)


def coletar(http) -> list[dict]:
    cards = _cards(http.get(LISTA))
    if len(cards) > MAX_UNIDADES:
        raise RuntimeError(f"{len(cards)} cards na lista (trava {MAX_UNIDADES})")
    lista, vistos = [], set()
    for c in cards:
        chave = c["id"] or (c["unidade"], c["cep"])
        if chave in vistos:
            continue
        vistos.add(chave)
        planos = matricula = None
        if c["id"]:
            planos, matricula = _planos(http.get(PRODUTOS.format(id=c["id"])))
        lista.append(unidade(
            rede=REDE, unidade=c["unidade"], endereco=c["endereco"], bairro=c["bairro"], cidade=c["cidade"], uf=c["uf"],
            cep=c["cep"], status="em breve" if (c["em_breve"] or not c["id"]) else "ativa",
            planos=planos, matricula=matricula,
            url=PRODUTOS.format(id=c["id"]) if c["id"] else LISTA,
        ))
    return lista
