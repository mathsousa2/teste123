"""Silva Gym — a página /bio (Next.js) recebe a lista inteira de unidades como JSON no payload do servidor
(self.__next_f): [{"name","city","state","status":"open|soon","pre","nova","address"}]. O site não publica preços
(«planos divulgados na pré-matrícula»): planos = None. Status: open = ativa; soon + pre = pré-venda; soon = em breve."""
import json
import re

from ..base import unidade
from ._evo import UF

REDE = "Silva Gym"
URL = "https://www.silvagym.com.br/bio"


def _payload(pagina: str) -> str:
    return "".join(json.loads(m.group(1)) for m in re.finditer(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', pagina))


def coletar(http) -> list[dict]:
    s = _payload(http.get(URL))
    i = s.find('"units":[')
    if i < 0:
        raise RuntimeError("lista «units» não encontrada no payload da página (o site mudou?)")
    unidades, _ = json.JSONDecoder().raw_decode(s, i + len('"units":'))
    lista = []
    for u in unidades:
        end = (u.get("address") or "").strip() or None
        bairro = None
        if end:
            ult = re.split(r"\s+-\s+|,\s*", end)[-1].strip()
            if ult and not re.search(r"\d|loja|bloco|sala", ult, re.I) and ult != end:
                bairro = ult
        st = u.get("status")
        status = "ativa" if st == "open" else ("pré-venda" if u.get("pre") else "em breve")
        estado = (u.get("state") or "").strip()
        lista.append(unidade(rede=REDE, unidade=(u.get("name") or "").strip(), endereco=end, bairro=bairro,
                             cidade=(u.get("city") or "").strip() or None,
                             uf=UF.get(estado.lower(), estado if re.fullmatch(r"[A-Z]{2}", estado) else None),
                             status=status, planos=None, url=URL))
    if not lista:
        raise RuntimeError("lista de unidades vazia")
    return lista
