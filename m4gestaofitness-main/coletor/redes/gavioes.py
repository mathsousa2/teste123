"""Gaviões — também é concorrência (indireta: outra unidade da marca disputa o mesmo aluno; decisão do Gustavo, 27/11/2026).

Fonte: site oficial academiagavioes.com.br/unidades (lista) e /unidades/item/<slug> (nome no título, endereço escrito
pelo franqueado — cada um de um jeito: «Av. X, 1793 - Bairro - São Paulo - SP - 03453-100», «Rua Y, 432 - Bairro, Maceió - AL,
57048-740», às vezes sem cidade). A posição vem do endereço (a carga só localiza pelo endereço em SP).
Os PREÇOS (Start) ficam fora daqui: o sistema de matrícula (evo-totem) bloqueia acesso sem navegador — não se contorna;
vêm da conferência mensal assistida (atualizar/precos_gavioes.sh). A gravação mantém o último preço quando este não traz.
"""
import html
import re
import sys

from ..base import unidade

REDE = "Gaviões"
BASE = "https://www.academiagavioes.com.br"
UFS = {"AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR",
       "RS", "SC", "SE", "SP", "TO"}
# Página sem cidade escrita: a cidade fica em branco (não se adivinha — «cearacati» é Aracati, «vila-galvao» é Guarulhos).
# A sigla no começo do slug, quando é de estado, diz a UF (cealdeota → CE). A conferência tolera algumas sem cidade.
TOLERA_SEM_CIDADE = 0.35


def _texto(corpo: str) -> str:
    corpo = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", corpo, flags=re.S | re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", corpo)))


def ler_endereco(bloco: str) -> dict:
    """«Av. Rio das Pedras, 1793 - Jardim Aricanduva - São Paulo - SP - 03453-100» → partes. O que não estiver escrito fica None."""
    bloco = re.sub(r"^.*\bMatricule-se\s+", "", bloco)        # o menu da página às vezes vem colado
    cep = re.search(r"(\d{5})-?(\d{3})", bloco)
    sem_cep = re.sub(r"[,\s-]*\d{5}-?\d{3}\s*$", "", bloco).strip(" ,-")
    partes = [p.strip() for p in re.split(r"\s+-\s+|,\s+(?=[A-Za-zÀ-ú])", sem_cep) if p.strip() and p.strip().lower() != "brasil"]
    if partes and re.search(r"\s([A-Z]{2})$", partes[-1]) and partes[-1][-2:] in UFS and partes[-1].upper() != partes[-1][-2:]:
        partes[-1:] = [partes[-1][:-3].strip(), partes[-1][-2:]]   # «São Paulo SP» → «São Paulo», «SP»
    uf = cidade = bairro = None
    if partes and partes[-1].upper() in UFS:
        uf = partes.pop().upper()
        cidade = partes.pop() if len(partes) >= 2 else None
    # rua (+ número) é o começo; o que sobra antes da cidade é o bairro
    rua = partes[0] if partes else None
    if len(partes) >= 2 and re.fullmatch(r"\d+[A-Za-z]?(?:-\d+)?|S/?N", partes[1], re.I):
        rua = f"{partes[0]}, {partes[1]}"
        resto = partes[2:]
    else:
        resto = partes[1:]
    bairro = resto[-1] if resto else None
    return {"endereco": rua, "bairro": bairro.title() if bairro else None, "cidade": cidade.title() if cidade else None, "uf": uf,
            "cep": f"{cep.group(1)}-{cep.group(2)}" if cep else None}


def coletar(http) -> list[dict]:
    lista = http.get(f"{BASE}/unidades/")
    slugs = sorted(set(re.findall(r'href="/unidades/item/([^"/?#]+)"', lista)))
    if len(slugs) < 50:
        raise RuntimeError(f"lista de unidades veio com só {len(slugs)} (formato mudou?)")
    out = []
    for s in slugs:
        corpo = http.get(f"{BASE}/unidades/item/{s}")
        t = re.search(r"<title>\s*(.*?)\s*-\s*Academia Gavi", corpo, flags=re.S | re.I)
        nome = html.unescape(t.group(1)).strip() if t else s
        txt = _texto(corpo.split("Matriz:")[0])   # o rodapé tem o endereço da matriz e da franqueadora — fica de fora
        m = re.search(r"Matricule-se\s+(?!Grade)(.*?)\s+Modalidades nessa unidade", txt)
        e = ler_endereco(m.group(1)) if m else {}
        sigla = s[:2].upper()
        if not e.get("uf") and sigla in UFS:
            e["uf"] = sigla
        if not m:
            print(f"[gavioes] sem bloco de endereço na página: {s}", file=sys.stderr)
        status = "em breve" if re.search(r"em breve", nome, re.I) else "pré-venda" if re.search(r"pr[ée]-?venda", nome, re.I) else "ativa"
        out.append(unidade(rede=REDE, unidade=nome, status=status, url=f"{BASE}/unidades/item/{s}", planos=None,
                           **{k: e.get(k) for k in ("endereco", "bairro", "cidade", "uf", "cep")}))
    return out
