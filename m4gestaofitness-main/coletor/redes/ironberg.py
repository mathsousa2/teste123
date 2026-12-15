"""IronBerg — www.ironberg.com.br (HTML estático) lista as unidades no menu «UNIDADES» (nome + link) e nos cartões
«NOSSAS UNIDADES» (endereço; «EM BREVE»). Cada unidade com subdomínio próprio (alphaville.ironberg.com.br,
aguasclaras.ironbergbrasilia.com.br…) é um portal com API pública de planos — a mesma que a página /planos usa:
/api/public/portal/plans?team_id=<teamId da página>. Brasília (ironbergbrasilia.com.br) abre em duas unidades.
Unidade sem subdomínio (maringa.html…) não publica preço.
Planos: só os mensais (recorrentes «/mês»); diária (DAY PASS) fica de fora porque `valor` é preço por mês.
Status: «EM BREVE» no cartão/página ou portal sem nenhum plano = «em breve»; todos os planos com is_pre_launch = «pré-venda».
Cidade: a do endereço; quando o endereço não traz (Tatuapé, Rio, Brasília/DF), vem de CIDADE_DO_NOME ou do próprio nome."""
import difflib
import html as html_mod
import re
import urllib.parse

from ..base import unidade

REDE = "IronBerg"
BASE = "https://www.ironberg.com.br/"
CIDADE_DO_NOME = {"Alphaville": "Barueri", "Tatuapé": "São Paulo", "São Caetano": "São Caetano do Sul", "Brasília": "Brasília"}


def _linhas(pagina: str) -> list[str]:
    s = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", "", pagina, flags=re.S)
    s = re.sub(r'<a [^>]*href="\s*([^"]*?)\s*"[^>]*>', lambda m: "\n[A " + m.group(1) + "]\n", s)
    s = html_mod.unescape(re.sub(r"<[^>]+>", "\n", s))
    return [re.sub(r"\s+", " ", x).strip() for x in s.split("\n") if x.strip()]


def _chave(link: str) -> str:
    u = urllib.parse.urlsplit(urllib.parse.urljoin(BASE, link.strip()))
    return (u.netloc + u.path).rstrip("/").lower()


def _menu(linhas: list[str]) -> list[tuple[str, str]]:
    """Pares (nome, link) entre o primeiro «UNIDADES» e «PLANOS»."""
    try:
        i = linhas.index("UNIDADES")
        fim = linhas.index("PLANOS", i)
    except ValueError:
        return []
    out = []
    for k in range(i + 1, fim - 1):
        if linhas[k].startswith("[A ") and not linhas[k + 1].startswith("[A "):
            out.append((linhas[k + 1], linhas[k][3:-1]))
    return out


def _cartoes(linhas: list[str]) -> dict[str, tuple[str, bool]]:
    """link → (endereço, em breve?) dos cartões «UNIDADE X»."""
    out = {}
    for k, l in enumerate(linhas):
        if not re.match(r"UNIDADE [A-ZÀ-Ú]", l):
            continue
        partes, j = [], k + 1
        while j < len(linhas) and not linhas[j].startswith("[A ") and j - k < 6:
            partes.append(linhas[j].rstrip(","))
            j += 1
        if j < len(linhas) and linhas[j].startswith("[A "):
            end = ", ".join(partes)
            out[_chave(linhas[j][3:-1])] = (end, end.strip().upper() == "EM BREVE")
    return out


def _endereco(end: str, nome: str) -> dict:
    out = {}
    c = re.search(r"(\d{5})-?(\d{3})", end)
    if c:
        out["cep"] = f"{c.group(1)}-{c.group(2)}"
    sem_cep = re.sub(r",?\s*(CEP\s*)?\d{5}-?\d{3}", "", end).strip(" ,-")
    m = re.search(r"([A-Z]{2})$", sem_cep)
    if m:
        out["uf"] = m.group(1)
        antes = sem_cep[:m.start()].strip(" -,")
        traco = [p.strip(" ,") for p in re.split(r"\s+-\s+", antes) if p.strip(" ,")]
        if len(traco) >= 3:                                   # «Rua, 9 - Bairro - Cidade - UF»
            out["bairro"], out["cidade"] = traco[-2], traco[-1]
        elif len(traco) == 2:                                 # «Rua, 9 - Bairro, Cidade - UF» ou «Rua, 9 - Bairro - UF»
            if "," in traco[-1]:
                b, _, c = traco[-1].rpartition(",")
                out["bairro"], out["cidade"] = b.strip(), c.strip()
            else:
                out["bairro"] = traco[-1]
        else:                                                 # «Rua, 9, Cidade - UF»
            ultimo = antes.rpartition(",")[2].strip()
            if ultimo and not re.search(r"\d", ultimo):
                out["cidade"] = ultimo
        if out.get("uf") == "DF" and out.get("cidade"):       # DF é um município só: o que veio é a região
            out["bairro"], out["cidade"] = out["cidade"], "Brasília"
    cid = out.get("cidade")
    if cid and "/" in cid and difflib.SequenceMatcher(None, cid.split("/")[0].lower(), nome.lower()).ratio() > 0.8:
        out["cidade"] = nome + cid[cid.index("/"):]          # «Soracaba/Votorantim» (erro de digitação do site)
    elif cid and cid != nome and difflib.SequenceMatcher(None, cid.lower(), nome.lower()).ratio() > 0.85:
        out["cidade"] = nome
    if not out.get("cidade"):
        base = nome.split(" - ")[0]
        out["cidade"] = "Brasília" if out.get("uf") == "DF" else CIDADE_DO_NOME.get(base, base)
    return out


def _planos_portal(http, link: str) -> tuple[list[dict] | None, str | None, bool]:
    """(planos mensais, nota de matrícula, todos em pré-venda?). None = portal sem teamId."""
    pagina = http.get(link)
    m = re.search(r'teamId\\?"\s*:\s*\\?"([0-9a-f-]{36})', pagina)
    if not m:
        return None, None, False
    host = urllib.parse.urlsplit(link).netloc
    brutos = http.json(f"https://{host}/api/public/portal/plans?team_id={m.group(1)}")
    brutos = brutos if isinstance(brutos, list) else (brutos or {}).get("plans") or []
    planos, notas = [], []
    pre = bool(brutos) and all(p.get("is_pre_launch") for p in brutos)
    for p in brutos:
        if p.get("price_cents") is None or (p.get("period") or "").strip() != "/mês":
            continue
        cheio = p["price_cents"] / 100
        d = p.get("embedded_discount") or {}
        final = d.get("finalPriceCents")
        promo = final / 100 if final is not None and final < p["price_cents"] else None
        planos.append({"nome": (p.get("name") or "").strip(), "valor": cheio, "promo": promo})
        if p.get("enrollment_fee_note"):
            notas.append(f"{(p.get('name') or '').strip()}: {p['enrollment_fee_note']}".replace("\xa0", " "))
    return planos, ("; ".join(dict.fromkeys(notas)) or None), pre


def coletar(http) -> list[dict]:
    linhas = _linhas(http.get(BASE))
    menu, cartoes = _menu(linhas), _cartoes(linhas)
    if not menu:
        raise RuntimeError("menu UNIDADES não encontrado (o site mudou?)")
    lista = []

    def montar(nome, link, endereco, em_breve):
        url = urllib.parse.urljoin(BASE, link)
        host = urllib.parse.urlsplit(url).netloc
        planos, matricula, pre = None, None, False
        if host.endswith(".ironberg.com.br") and host != "www.ironberg.com.br" or host.endswith(".ironbergbrasilia.com.br"):
            planos, matricula, pre = _planos_portal(http, url)
            if planos is not None and not planos and not pre:
                em_breve = True
        else:
            pagina = http.get(url)
            if re.search(r"\bem breve\b", re.sub(r"<[^>]+>", " ", pagina), re.I):
                em_breve = True
        info = _endereco(endereco, nome) if endereco else {"cidade": CIDADE_DO_NOME.get(nome.split(" - ")[0], nome.split(" - ")[0])}
        if nome.startswith("Brasília"):
            info.update(cidade="Brasília", uf="DF")
        lista.append(unidade(rede=REDE, unidade=nome, endereco=endereco or None, bairro=info.get("bairro"),
                             cidade=info.get("cidade"), uf=info.get("uf"), cep=info.get("cep"),
                             status="pré-venda" if pre else ("em breve" if em_breve else "ativa"),
                             planos=planos, matricula=matricula, url=url))

    for nome, link in menu:
        end, em_breve = cartoes.get(_chave(link), ("", False))
        if em_breve:
            end = ""
        if urllib.parse.urlsplit(urllib.parse.urljoin(BASE, link)).netloc == "ironbergbrasilia.com.br":
            sub = _linhas(http.get(urllib.parse.urljoin(BASE, link)))
            achou = False
            for k, l in enumerate(sub):
                m = re.match(r"\[A (https://[a-z]+\.ironbergbrasilia\.com\.br/?)\]$", l)
                if not m or k < 2:
                    continue
                achou = True
                sub_nome = sub[k - 2]
                montar(f"{nome} - {sub_nome}", m.group(1), end if sub_nome in end else "", False)
            if achou:
                continue
        montar(nome, link, end, em_breve)
    return lista
