"""Les Cinq Gym — rede de 1 unidade (+1 em breve). Não há API: a página /unidades/ (WordPress) traz os endereços
escritos à mão, cada um depois de «Endereço:» (a futura, depois de «Em Breve – Endereço:»). O site não publica preços
nem agregadores: planos = None. Os nomes da coleta anterior (feita à mão) são mantidos por rua em NOMES, para o banco
casar rede + unidade + cidade; rua nova vira «<bairro> (<rua>)»."""
import html as html_mod
import re

from ..base import unidade

REDE = "Les Cinq Gym"
URL = "https://lescinqgym.com.br/unidades/"
NOMES = {"alameda lorena": "Jardins (Alameda Lorena)", "faria lima": "Itaim Bibi (B32, Faria Lima)"}


def _linhas(pagina: str) -> list[str]:
    s = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", "", pagina, flags=re.S)
    s = html_mod.unescape(re.sub(r"<[^>]+>", "\n", s))
    return [re.sub(r"\s+", " ", x).strip() for x in s.split("\n") if x.strip()]


def coletar(http) -> list[dict]:
    linhas = _linhas(http.get(URL))
    lista = []
    for i, l in enumerate(linhas[:-1]):
        m = re.fullmatch(r"(Em breve\s*[–-]\s*)?Endereço:", l, re.I)
        if not m:
            continue
        end = linhas[i + 1].rstrip(".")
        # «Alameda Lorena, 1004 – Jardins, São Paulo – SP, 01424-004»
        p = re.match(r"(?P<rua>.+?)\s+[–-]\s+(?P<bairro>[^,]+),\s*(?P<cidade>[^–,]+?)\s+[–-]\s+(?P<uf>[A-Z]{2})"
                     r"(?:,\s*(?P<cep>\d{5}-?\d{3}))?", end)
        if not p:
            raise RuntimeError(f"endereço em formato novo: {end!r}")
        rua = re.sub(r",\s*\d.*$", "", p["rua"]).strip()
        nome = next((v for k, v in NOMES.items() if k in end.lower()), f"{p['bairro'].strip()} ({rua})")
        cep = p["cep"]
        lista.append(unidade(rede=REDE, unidade=nome, endereco=end, bairro=p["bairro"].strip(), cidade=p["cidade"].strip(),
                             uf=p["uf"], cep=(cep[:5] + "-" + cep[-3:]) if cep else None,
                             status="em breve" if m.group(1) else "ativa", planos=None, url=URL))
    if not lista:
        raise RuntimeError("nenhum «Endereço:» na página de unidades (o site mudou?)")
    return lista
