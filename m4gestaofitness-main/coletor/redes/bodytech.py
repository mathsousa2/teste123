"""Bodytech — a API pública do próprio site (www.bodytech.com.br/novo-portal/api), a mesma das páginas «Academias» e «Matrícula»:
- lista: /evo/searchUnit (todas as unidades, com endereço e posição);
- planos: /evo/listPlans?take=50&skip=N&idBranch=X&active=true, paginada de 50 em 50 como o site faz (alguns pedidos por unidade).
Planos = displayName do EVO (sem baby/kids/jiu-jitsu/BT Pass), em três formas: débito recorrente (DCC), mensal sem fidelidade
e anual (valor total ÷ 12). Unidade sem horário publicado e com venda = pré-venda (foi o caso de São José dos Campos em 27/11)."""
import collections
import re

from ..base import unidade

REDE = "Bodytech"
API = "https://www.bodytech.com.br/novo-portal/api"
LISTA = API + "/evo/searchUnit"
PLANOS = API + "/evo/listPlans?take=50&skip={skip}&idBranch={id}&active=true"
PAGINA = "https://www.bodytech.com.br/pt/academias/{id}"
MAX_PAGINAS = 40  # trava de segurança contra paginação em laço (40×50 planos por unidade)
FORA = ("BABY", "KIDS", "JIU JITSU", "JIU-JITSU", "BT PASS", "BIANUAL")


def _brl(v: float) -> str:
    return f"R$ {v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _todos_planos(http, id_branch) -> list[dict]:
    out, skip = [], 0
    for _ in range(MAX_PAGINAS):
        d = (http.json(PLANOS.format(skip=skip, id=id_branch)) or {}).get("data") or {}
        bloco = d.get("list") or []
        out.extend(bloco)
        skip += 50
        if not bloco or len(out) >= (d.get("qtde") or 0):
            return out
    raise RuntimeError(f"listPlans passou de {MAX_PAGINAS} páginas na unidade {id_branch}")


def _planos(brutos: list[dict]) -> tuple[list[dict], str | None]:
    planos, vistos, taxas = [], set(), collections.Counter()
    for p in brutos:
        nome_evo = (p.get("nameMembership") or "").upper()
        dn = re.sub(r"\s+", " ", (p.get("displayName") or "").replace('"', "")).strip().upper()
        if not dn or p.get("inactive") or any(f in nome_evo for f in FORA) or p.get("value") is None:
            continue
        valor = float(p["value"])
        if p.get("membershipType") == "Monthly recurrence" or "DÉBITO" in nome_evo:
            forma, mensal = "DCC/recorrente", valor
        elif p.get("durationType") == "Months" and p.get("duration") == 1:
            forma, mensal = "mensal sem fidelidade", valor
        elif p.get("durationType") == "Months" and p.get("duration") == 12:
            forma, mensal = "anual, por mês", round(valor / 12, 2)
        else:
            continue  # trimestral/semestral ficam de fora (o mês sai dos três acima)
        nome = f"{dn} ({forma})"
        if nome in vistos:
            continue
        vistos.add(nome)
        planos.append({"nome": nome, "valor": mensal, "promo": None})
        taxa = (p.get("additionalService") or {}).get("value")
        if taxa:
            taxas[float(taxa)] += 1
    matricula = _brl(taxas.most_common(1)[0][0]) if taxas else None
    return planos, matricula


def coletar(http) -> list[dict]:
    lista_api = (http.json(LISTA) or {}).get("data") or []
    lista, vistos = [], set()
    for u in lista_api:
        idb = u.get("idBranch")
        if idb is None or idb in vistos:
            continue
        vistos.add(idb)
        planos, matricula = _planos(_todos_planos(http, idb))
        if not u.get("businessHours"):
            status = "pré-venda" if planos else "em breve"
        else:
            status = "ativa"
        nome = re.sub(r"^\s*bodytech\s*-?\s*", "", u.get("name") or "", flags=re.I).strip()
        rua = ", ".join(x for x in ((u.get("address") or "").strip(), (u.get("number") or "").strip()) if x)
        bairro, cidade, uf = (u.get("neighborhood") or "").strip(), (u.get("city") or "").strip(), (u.get("stateShort") or "").strip()
        endereco = rua + (f" - {bairro}" if bairro else "") + (f", {cidade}" if cidade else "") + (f" - {uf}" if uf else "")
        cep = re.sub(r"\D", "", u.get("zipCode") or "")
        lista.append(unidade(
            rede=REDE, unidade=nome, endereco=endereco or None, bairro=bairro or None, cidade=cidade or None, uf=uf or None,
            cep=f"{cep[:5]}-{cep[5:]}" if len(cep) == 8 else None,
            lat=float(u["latitude"]) if u.get("latitude") is not None else None,
            lon=float(u["longitude"]) if u.get("longitude") is not None else None,
            status=status, planos=planos or None, matricula=matricula,
            url=PAGINA.format(id=idb),
        ))
    return lista
