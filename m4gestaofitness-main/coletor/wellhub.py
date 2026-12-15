"""Wellhub — lista oficial de parceiros do Brasil (sitemap público, robots.txt permite) + página de cada parceiro de rede.

Todo dia (2 pedidos): a lista inteira do Brasil (~49 mil) → quem entrou e quem saiu do Wellhub.
Páginas: só as das REDES que acompanhamos (nome da rede no endereço da página; ~1.500) — novas no dia e 1/14 das antigas.
Da página: nome, endereço (rua sem número), cidade, UF, CEP e «A partir do plano X». A página NÃO traz posição: o casamento
com as unidades usa o 2º passe de scripts/regiao/casar_totalpass.py (CEP, nome + cidade, única da rede na cidade).
Escreve wellhub_br.csv no MESMO formato do totalpass_sp.csv. Regras: um pedido por vez, pausa; 403/429 = para.
"""
import datetime as dt
import html
import json
import math
import os
import re

BASE = "https://wellhub.com"
INDICE = f"{BASE}/sitemap_partners.xml"   # índice: aponta os arquivos de cada país (pt_br = Brasil)
PAUSA_S = 1.75
FRACAO_DIA = 14
FALTAS_PARA_SAIR = 2
QUEDA_MAX = 0.10
CABECALHO = "nome|slug|url|endereco|bairro|cidade|uf|plano_minimo|modalidades|coletado_em|cep|lat|lon|http"
# redes acompanhadas, pelo endereço da página (o mesmo conjunto de casar_totalpass.TOK)
REDES = re.compile(r"smart-?fit|blue-?fit|panobianco|sky-?fit|selfit|ultra-academia|allp|pratique|body-?tech|bio-?ritmo|nation|"
                   r"green-?life|simple-gym|silva-?gym|cinq|evolve|iron-?berg|ctrc|gavioes")


def _limpa(s):
    return re.sub(r"\s+", " ", (s or "").replace("|", "/")).strip()


def listar(http) -> dict:
    """slug -> url de todos os parceiros do Brasil."""
    out = {}
    arquivos = re.findall(r"<loc>([^<]+_pt_br\.xml)</loc>", http.get(INDICE))
    if not arquivos:
        raise RuntimeError("índice do Wellhub sem arquivos do Brasil (formato mudou?)")
    for sm in arquivos:
        xml = http.get(sm)
        for url in re.findall(r"<loc>([^<]+/pt-br/search/partners/[^<]+)</loc>", xml):
            slug = url.rstrip("/").rsplit("/", 1)[-1]
            out[slug] = html.unescape(url)
    return out


def ler_pagina(corpo: str) -> dict:
    r = {"endereco": "", "bairro": "", "cidade": "", "uf": "", "cep": "", "nome": ""}
    for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', corpo, flags=re.S):
        try:
            j = json.loads(m)
        except ValueError:
            continue
        if isinstance(j, dict) and "address" in j:
            a = j.get("address") or {}
            r.update(nome=_limpa(j.get("name")), endereco=_limpa(a.get("streetAddress")), cidade=_limpa(a.get("addressLocality")),
                     uf=_limpa(a.get("addressRegion")), cep=_limpa(str(a.get("postalCode") or "")))
            break
    pm = re.search(r"A partir do plano\s*(?:<!-- -->)?\s*([A-Za-z]+\+?)", corpo)
    r["plano"] = pm.group(1) if pm else ""
    return r


class Estado:
    def __init__(self, pasta: str):
        self.pasta = os.path.join(pasta, "wellhub")
        os.makedirs(self.pasta, exist_ok=True)
        self.arq_dir, self.arq_det = os.path.join(self.pasta, "diretorio.json"), os.path.join(self.pasta, "detalhe.jsonl")
        self.dir = json.load(open(self.arq_dir)) if os.path.exists(self.arq_dir) else {}
        self.det = {}
        if os.path.exists(self.arq_det):
            for l in open(self.arq_det):
                r = json.loads(l)
                self.det[r["slug"]] = r

    def ativos(self):
        return {s: v for s, v in self.dir.items() if not v.get("saiu_em")}

    def salvar(self):
        tmp = self.arq_dir + ".novo"
        json.dump(self.dir, open(tmp, "w"), ensure_ascii=False)
        os.replace(tmp, self.arq_dir)
        tmp = self.arq_det + ".novo"
        with open(tmp, "w") as f:
            for r in self.det.values():
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        os.replace(tmp, self.arq_det)


def coletar(http, pasta: str, hoje: str | None = None, limite_det: int | None = None) -> dict:
    hoje = hoje or dt.date.today().isoformat()
    est = Estado(pasta)
    antes = len(est.ativos())
    lista = listar(http)
    if antes and len(lista) < (1 - QUEDA_MAX) * antes:
        raise RuntimeError(f"lista do Wellhub caiu de {antes} para {len(lista)} de uma vez — recusada, fica a anterior")
    entraram, sairam = [], []
    for slug, url in lista.items():
        v = est.dir.get(slug)
        if not v:
            est.dir[slug] = {"url": url, "primeira_vez": hoje if antes else None, "visto_em": hoje, "faltou": 0}
            if antes:
                entraram.append(slug)
        else:
            v.update(url=url, visto_em=hoje, faltou=0, falta_em=None, saiu_em=None)
    for slug, v in est.dir.items():
        if slug in lista or v.get("saiu_em") or v.get("falta_em") == hoje:
            continue
        v["faltou"] = v.get("faltou", 0) + 1
        v["falta_em"] = hoje
        if v["faltou"] >= FALTAS_PARA_SAIR:
            v["saiu_em"] = hoje
            sairam.append(slug)
    est.salvar()

    alvo = [s for s in est.ativos() if REDES.search(s)]
    cota = limite_det if limite_det is not None else math.ceil(len(alvo) / FRACAO_DIA)
    sem = [s for s in alvo if s not in est.det]
    velhos = sorted((s for s in alvo if s in est.det), key=lambda s: est.det[s].get("lido_em") or "")
    fila = (sem + velhos)[:cota] if limite_det is not None else sem + velhos[: max(0, cota - len(sem))]
    lidas = 0
    try:
        for slug in fila:
            try:
                r = ler_pagina(http.get(est.dir[slug]["url"])) | {"http": 200}
            except Exception as e:
                if getattr(e, "code", None) in (404, 410):
                    r = {"http": e.code}
                else:
                    raise
            est.det[slug] = r | {"slug": slug, "lido_em": hoje}
            lidas += 1
            if lidas % 50 == 0:
                est.salvar()
    finally:
        est.salvar()
    arq = os.path.join(est.pasta, "wellhub_br.csv")
    escrever_csv(est, arq)
    saidas_rede = [est.dir[s]["url"] for s in sairam if REDES.search(s)]
    return {"lista": len(lista), "entraram": len(entraram), "sairam": len(sairam), "sairam_de_rede": saidas_rede,
            "paginas_de_rede": len(alvo), "paginas_lidas": lidas, "csv": arq}


def escrever_csv(est: Estado, arq: str):
    tmp = arq + ".novo"
    with open(tmp, "w") as f:
        f.write(CABECALHO + "\n")
        for slug, v in est.ativos().items():
            d = est.det.get(slug)
            if not d:
                continue   # só entra no casamento quem tem a página lida
            f.write("|".join([d.get("nome") or slug, slug, v["url"], d.get("endereco", ""), d.get("bairro", ""), d.get("cidade", ""),
                              d.get("uf", ""), d.get("plano", ""), "", d.get("lido_em", ""), d.get("cep", ""), "", "", str(d.get("http", ""))]) + "\n")
    os.replace(tmp, arq)
