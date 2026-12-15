"""Peças comuns dos coletores: HTTP educado (uma requisição por vez, com pausa) e o formato de uma unidade."""
import json
import time
import urllib.error
import urllib.request

PAUSA_S = 1.5          # entre requisições ao mesmo site
TEMPO_LIMITE_S = 30
# Identificação honesta do programa (não se passa por navegador). Sem dado pessoal.
AGENTE = "M4-coletor-concorrencia/1.0"

# Formato de uma unidade de rede (o mesmo das planilhas de ~/Downloads/estudo-ponto-bases/concorrencia/<rede>.csv)
CAMPOS = ["rede", "unidade", "endereco", "bairro", "cidade", "uf", "cep", "lat", "lon", "status", "planos", "matricula",
          "wellhub", "totalpass", "url", "coletado_em"]


class Bloqueado(Exception):
    """O site recusou (403/429/captcha). NÃO tentar contornar: a rede fica com o último dado e o coletor avisa."""


class Http:
    def __init__(self, pausa_s: float = PAUSA_S):
        self.pausa_s = pausa_s
        self._ultima = 0.0
        self.pedidos = 0

    def _esperar(self):
        falta = self.pausa_s - (time.monotonic() - self._ultima)
        if falta > 0:
            time.sleep(falta)
        self._ultima = time.monotonic()

    def get(self, url: str, cabecalhos: dict | None = None) -> str:
        self._esperar()
        req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": "application/json, text/html;q=0.9", **(cabecalhos or {})})
        try:
            with urllib.request.urlopen(req, timeout=TEMPO_LIMITE_S) as r:
                self.pedidos += 1
                return r.read().decode(r.headers.get_content_charset() or "utf-8", errors="replace")
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 429):
                raise Bloqueado(f"{e.code} em {url}") from e
            raise

    def json(self, url: str, cabecalhos: dict | None = None):
        return json.loads(self.get(url, cabecalhos))


def unidade(**k) -> dict:
    """Uma unidade no formato comum; o que não veio fica None."""
    u = {c: k.get(c) for c in CAMPOS}
    u["status"] = u["status"] or "ativa"
    return u


def texto_planos(planos: list | None) -> str:
    """[{"nome": "FIT", "valor": 119.9, "promo": 99}] → «FIT R$ 119,90 (promo 1º mês R$ 99,00)» separados por « / »
    (o formato que carregar_concorrencia.py lê)."""
    def brl(v):
        return f"R$ {v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    out = []
    for p in planos or []:
        if p.get("valor") is None:
            continue
        s = f"{p.get('nome') or 'plano'} {brl(float(p['valor']))}"
        if p.get("promo") is not None:
            s += f" (promo {brl(float(p['promo']))})"
        out.append(s)
    return " / ".join(out)
